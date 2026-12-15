import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  BiomeId,
  BodyPartId,
  BossKind,
  DietMorphType,
  GrowthStage,
  OpticalFilterMode,
  PredatorKind,
  StolenTraitId,
  ThreatTier,
  WorldFeatureKind,
} from './types';

export interface View3DEntityPrey {
  id: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  shiny: boolean;
  traitId: StolenTraitId | 'krill';
}

export interface View3DPredator {
  id: number;
  kind: PredatorKind;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hitFlash: number;
  puffed: boolean;
  paralyzed: boolean;
  latched: boolean;
  fleeing: boolean;
  threatTier?: ThreatTier;
}

export interface View3DBoss {
  kind: BossKind;
  x: number;
  y: number;
  radius: number;
  hitFlash: number;
  lureX: number;
  lureY: number;
}

export interface View3DFeature {
  id: number;
  kind: WorldFeatureKind;
  x: number;
  y: number;
  radius: number;
  color: string;
  bleached: boolean;
  active: boolean;
}

export interface View3DProjectile {
  x: number;
  y: number;
  color: string;
  radius: number;
}

export interface View3DRival {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  primaryColor: string;
  secondaryColor: string;
  isCrown: boolean;
  hitFlash: number;
}

export interface View3DBaitball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface View3DSyncState {
  time: number;
  dt: number;
  px: number;
  py: number;
  pvx: number;
  pvy: number;
  pAngle: number;
  dashTimer: number;
  chompAnim: number;
  radulaOut: number;
  isLatched: boolean;
  feverActive: boolean;
  nearestPreyAngle: number;
  playerColor: string;
  secondaryColor: string;
  depthNorm: number;
  sunIntensity: number;
  biome: BiomeId;
  opticalFilter: OpticalFilterMode;
  mouseOffsetX: number; // -1..1 from screen center
  mouseOffsetY: number; // -1..1 from screen center
  sensitivity: number;
  invertPitch: boolean;
  growthStage: GrowthStage;
  evolvedParts: BodyPartId[];
  dietMorph: DietMorphType;
  prey: View3DEntityPrey[];
  predators: View3DPredator[];
  boss: View3DBoss | null;
  features: View3DFeature[];
  projectiles: View3DProjectile[];
  rivals?: View3DRival[];
  baitballs?: View3DBaitball[];
  playerHasCrown?: boolean;
  sunbeamXs: number[];
}

export const WORLD_SCALE_3D = 0.1;

function hashZ(id: number, span = 18): number {
  const s = Math.sin(id * 12.9898 + 78.233) * 43758.5453;
  const f = s - Math.floor(s);
  return (f * 2 - 1) * span;
}

export class OrganismView3D {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private fog: THREE.FogExp2;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl = false;
  private contextLost = false;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private bioLight: THREE.PointLight;
  private lureLight: THREE.PointLight;
  private headSpotLight: THREE.SpotLight;
  private headSpotTarget: THREE.Object3D;

  // First-person organism anatomy attached to camera
  private headRig: THREE.Group;
  private leftRhino: THREE.Group;
  private rightRhino: THREE.Group;
  private leftOral: THREE.Mesh;
  private rightOral: THREE.Mesh;
  private radulaMesh: THREE.Mesh;
  private leftCerasTip: THREE.Mesh;
  private rightCerasTip: THREE.Mesh;
  private snoutMesh: THREE.Mesh;
  private mantisClubL: THREE.Mesh;
  private mantisClubR: THREE.Mesh;
  private anglerLureGroup: THREE.Group;
  private mandibleL: THREE.Mesh;
  private mandibleR: THREE.Mesh;
  private dorsalCrestGroup: THREE.Group;
  private sawfishMesh: THREE.Mesh;
  private hammerBarMesh: THREE.Mesh;
  private cloakGroup: THREE.Group;
  private crownBadge: THREE.Mesh;
  private surfacePlane: THREE.Mesh;
  private surfaceMat: THREE.ShaderMaterial;
  private seabedPlane: THREE.Mesh;
  private sandTexture: THREE.CanvasTexture;

  // Camera steering state
  public yaw = 0; // 0 = looking along +X
  public pitch = -0.05;
  public pz = 0;
  private camRoll = 0;
  private smoothX = 0;
  private smoothY = 0;

  // Instanced meshes (zero per-frame alloc)
  private plankMesh: THREE.InstancedMesh;
  private dashBubblesMesh: THREE.InstancedMesh;
  private projMesh: THREE.InstancedMesh;
  private baitMesh: THREE.InstancedMesh;
  private sunShaftMesh: THREE.InstancedMesh;
  private plankSeeds: Float32Array;
  private plankCount = 320;
  private dashBubbleSeeds: Float32Array;

  // Dynamic pooled entity groups keyed by entity id
  private predatorGroups = new Map<number, THREE.Group>();
  private preyGroups = new Map<number, THREE.Group>();
  private featureGroups = new Map<number, THREE.Group>();
  private rivalGroups = new Map<string, THREE.Group>();
  private bossGroup: THREE.Group | null = null;
  private bossKindBuilt: BossKind | null = null;

  // Cached shared geometries & materials
  private geoSphere = new THREE.SphereGeometry(1, 14, 12);
  private geoLowSphere = new THREE.SphereGeometry(1, 10, 8);
  private geoCone = new THREE.ConeGeometry(0.45, 1.4, 8);
  private geoCyl = new THREE.CylinderGeometry(0.45, 0.55, 1.2, 8);
  private geoBox = new THREE.BoxGeometry(1.1, 1.1, 1.1);
  private geoRing = new THREE.TorusGeometry(0.75, 0.14, 8, 16);

  private matShell = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35, metalness: 0.1 });
  private matBody = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.05 });
  private matGlow = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  private matEye = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.6 });
  private matCoral = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.65 });
  private matKelp = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55, side: THREE.DoubleSide });
  private matRock = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Reusable math scratchpad
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();
  private tmpColor = new THREE.Color();
  private tmpForward = new THREE.Vector3();
  private tmpTarget = new THREE.Vector3();

  private onContextLostBound = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private onContextRestoredBound = () => {
    this.contextLost = false;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x052838, 0.016);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x052838);

    this.camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.15, 220);

    try {
      const glProbe = canvas.getContext('webgl2') || canvas.getContext('webgl');
      const dbg = glProbe?.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg && glProbe ? String(glProbe.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      this.isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererStr);

      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(2, window.devicePixelRatio || 1));

      if (!this.isSoftwareGl) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.pmremTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        this.scene.environment = this.pmremTarget.texture;
        pmrem.dispose();
      }

      canvas.addEventListener('webglcontextlost', this.onContextLostBound);
      canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    } catch {
      this.renderer = null;
    }

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0x67e8f9, 0x031120, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xbaf2ff, 1.85);
    this.sunLight.position.set(18, 90, 25);
    this.scene.add(this.sunLight);

    this.bioLight = new THREE.PointLight(0x22d3ee, 2.6, 36, 1.5);
    this.scene.add(this.bioLight);

    this.lureLight = new THREE.PointLight(0x67e8f9, 0, 55, 1.4);
    this.scene.add(this.lureLight);

    // Bioluminescent organism brow headlamp for Twilight/Abyss visibility
    this.headSpotLight = new THREE.SpotLight(0x67e8f9, 3.2, 75, Math.PI * 0.28, 0.55, 1.3);
    this.headSpotTarget = new THREE.Object3D();
    this.headSpotTarget.position.set(0, 0, -18);
    this.camera.add(this.headSpotLight);
    this.camera.add(this.headSpotTarget);
    this.headSpotLight.target = this.headSpotTarget;

    // Overhead Snell's Window water surface plane with animated wave & solar shimmer shader
    const surfGeo = new THREE.PlaneGeometry(540, 140);
    this.surfaceMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        u_time: { value: 0 },
        u_sun: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float u_time;
        uniform float u_sun;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float wave1 = sin(p.x * 28.0 + u_time * 2.1 + cos(p.y * 18.0 - u_time * 1.6));
          float wave2 = cos(p.y * 22.0 - u_time * 1.9 + sin(p.x * 24.0 + u_time * 1.3));
          float caustic = pow(max(0.0, 0.5 + 0.25 * (wave1 + wave2)), 3.2);
          float snell = smoothstep(0.95, 0.22, length(p * vec2(0.75, 1.25)));
          vec3 col = mix(vec3(0.06, 0.32, 0.48), vec3(0.55, 0.92, 1.0), snell * 0.72 + caustic * 0.45);
          float alpha = (0.14 + snell * 0.34 + caustic * 0.18) * max(0.25, u_sun);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.surfacePlane = new THREE.Mesh(surfGeo, this.surfaceMat);
    this.surfacePlane.rotation.x = Math.PI / 2;
    this.surfacePlane.position.set(170, 0.5, 0);
    this.scene.add(this.surfacePlane);

    // Procedural sand-ripple seabed floor canvas texture (zero external image files)
    const sandCanvas = document.createElement('canvas');
    sandCanvas.width = 256;
    sandCanvas.height = 256;
    const sCtx = sandCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#0c2738';
      sCtx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 8) {
        sCtx.strokeStyle = y % 16 === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.34)';
        sCtx.lineWidth = 3;
        sCtx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4 + y * 0.12) * 4;
          if (x === 0) sCtx.moveTo(x, wy);
          else sCtx.lineTo(x, wy);
        }
        sCtx.stroke();
      }
    }
    this.sandTexture = new THREE.CanvasTexture(sandCanvas);
    this.sandTexture.colorSpace = THREE.SRGBColorSpace;
    this.sandTexture.wrapS = THREE.RepeatWrapping;
    this.sandTexture.wrapT = THREE.RepeatWrapping;
    this.sandTexture.repeat.set(18, 8);
    if (this.renderer && !this.isSoftwareGl) {
      this.sandTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    }
    const seabedGeo = new THREE.PlaneGeometry(540, 140);
    const seabedMat = new THREE.MeshStandardMaterial({
      map: this.sandTexture,
      roughness: 0.88,
      metalness: 0.04,
      color: 0x164e63,
    });
    this.seabedPlane = new THREE.Mesh(seabedGeo, seabedMat);
    this.seabedPlane.rotation.x = -Math.PI / 2;
    this.seabedPlane.position.set(170, -242, 0);
    this.scene.add(this.seabedPlane);

    // First-person organism anatomy mounted on camera
    this.headRig = new THREE.Group();
    this.leftRhino = new THREE.Group();
    this.rightRhino = new THREE.Group();

    const rhinoMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      transparent: true,
      opacity: 0.88,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfacc15,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    const buildRhino = (group: THREE.Group, sign: number) => {
      const stalk = new THREE.Mesh(this.geoCone, rhinoMat);
      stalk.scale.set(0.11, 0.34, 0.11);
      stalk.position.set(0, 0.18, 0);
      group.add(stalk);
      for (let i = 0; i < 3; i++) {
        const lamella = new THREE.Mesh(this.geoRing, tipMat);
        lamella.scale.set(0.065 - i * 0.012, 0.065 - i * 0.012, 0.05);
        lamella.rotation.x = Math.PI / 2;
        lamella.position.set(0, 0.16 + i * 0.06, 0);
        group.add(lamella);
      }
      group.position.set(sign * 0.38, -0.34, -0.78);
      group.rotation.set(-0.35, 0, -sign * 0.32);
    };
    buildRhino(this.leftRhino, -1);
    buildRhino(this.rightRhino, 1);
    this.headRig.add(this.leftRhino, this.rightRhino);

    // Oral tentacles (lower-left & lower-right periphery)
    const oralMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    this.leftOral = new THREE.Mesh(this.geoCone, oralMat);
    this.leftOral.scale.set(0.08, 0.32, 0.08);
    this.leftOral.position.set(-0.26, -0.44, -0.68);
    this.leftOral.rotation.set(1.15, 0, 0.38);

    this.rightOral = new THREE.Mesh(this.geoCone, oralMat);
    this.rightOral.scale.set(0.08, 0.32, 0.08);
    this.rightOral.position.set(0.26, -0.44, -0.68);
    this.rightOral.rotation.set(1.15, 0, -0.38);
    this.headRig.add(this.leftOral, this.rightOral);

    // Eversible radula chomp bulb
    const radMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    this.radulaMesh = new THREE.Mesh(this.geoLowSphere, radMat);
    this.radulaMesh.position.set(0, -0.42, -0.52);
    this.radulaMesh.scale.setScalar(0.001);
    this.headRig.add(this.radulaMesh);

    // Peripheral front cerata tips
    this.leftCerasTip = new THREE.Mesh(this.geoCone, rhinoMat.clone());
    this.leftCerasTip.scale.set(0.14, 0.42, 0.14);
    this.leftCerasTip.position.set(-0.74, -0.32, -0.66);
    this.leftCerasTip.rotation.set(-0.2, 0, 0.55);

    this.rightCerasTip = new THREE.Mesh(this.geoCone, rhinoMat.clone());
    this.rightCerasTip.scale.set(0.14, 0.42, 0.14);
    this.rightCerasTip.position.set(0.74, -0.32, -0.66);
    this.rightCerasTip.rotation.set(-0.2, 0, -0.55);
    this.headRig.add(this.leftCerasTip, this.rightCerasTip);

    // Evolved Body Parts visible in 1st-Person Organism Eye View
    const goldSnoutMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.snoutMesh = new THREE.Mesh(this.geoCone, goldSnoutMat);
    this.snoutMesh.scale.set(0.11, 0.52, 0.11);
    this.snoutMesh.rotation.x = -Math.PI / 2;
    this.snoutMesh.position.set(0, -0.31, -0.96);
    this.snoutMesh.visible = false;

    const clubMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    this.mantisClubL = new THREE.Mesh(this.geoLowSphere, clubMat);
    this.mantisClubL.scale.set(0.12, 0.12, 0.24);
    this.mantisClubL.position.set(-0.46, -0.36, -0.78);
    this.mantisClubL.visible = false;
    this.mantisClubR = new THREE.Mesh(this.geoLowSphere, clubMat);
    this.mantisClubR.scale.set(0.12, 0.12, 0.24);
    this.mantisClubR.position.set(0.46, -0.36, -0.78);
    this.mantisClubR.visible = false;

    this.anglerLureGroup = new THREE.Group();
    const lureStalk = new THREE.Mesh(this.geoCyl, rhinoMat);
    lureStalk.scale.set(0.03, 0.36, 0.03);
    lureStalk.position.set(0, 0.18, -0.15);
    lureStalk.rotation.x = -0.85;
    const lureBulbMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    });
    const lureBulb = new THREE.Mesh(this.geoLowSphere, lureBulbMat);
    lureBulb.scale.setScalar(0.09);
    lureBulb.position.set(0, 0.26, -0.35);
    this.anglerLureGroup.add(lureStalk, lureBulb);
    this.anglerLureGroup.position.set(0, 0.28, -0.58);
    this.anglerLureGroup.visible = false;

    const jawMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.3,
    });
    this.mandibleL = new THREE.Mesh(this.geoCone, jawMat);
    this.mandibleL.scale.set(0.08, 0.36, 0.08);
    this.mandibleL.position.set(-0.22, -0.38, -0.82);
    this.mandibleL.rotation.set(1.3, 0, -0.42);
    this.mandibleL.visible = false;
    this.mandibleR = new THREE.Mesh(this.geoCone, jawMat);
    this.mandibleR.scale.set(0.08, 0.36, 0.08);
    this.mandibleR.position.set(0.22, -0.38, -0.82);
    this.mandibleR.rotation.set(1.3, 0, 0.42);
    this.mandibleR.visible = false;

    this.dorsalCrestGroup = new THREE.Group();
    const crestMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      transparent: true,
      opacity: 0.86,
    });
    for (const s of [-1, 1]) {
      const crest = new THREE.Mesh(this.geoCone, crestMat);
      crest.scale.set(0.14, 0.46, 0.08);
      crest.position.set(s * 0.68, -0.14, -0.56);
      crest.rotation.set(-0.2, 0, -s * 0.72);
      this.dorsalCrestGroup.add(crest);
    }
    this.dorsalCrestGroup.visible = false;

    const sawMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.5,
    });
    this.sawfishMesh = new THREE.Mesh(this.geoBox, sawMat);
    this.sawfishMesh.scale.set(0.08, 0.03, 0.72);
    this.sawfishMesh.position.set(0, -0.32, -1.08);
    this.sawfishMesh.visible = false;

    this.hammerBarMesh = new THREE.Mesh(this.geoBox, rhinoMat);
    this.hammerBarMesh.scale.set(0.95, 0.08, 0.14);
    this.hammerBarMesh.position.set(0, -0.22, -0.78);
    this.hammerBarMesh.visible = false;

    this.cloakGroup = new THREE.Group();
    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x581c87,
      emissive: 0xbe123c,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(this.geoCone, cloakMat);
      wing.scale.set(0.26, 0.65, 0.05);
      wing.position.set(s * 0.62, -0.38, -0.58);
      wing.rotation.set(0.6, 0, -s * 1.1);
      this.cloakGroup.add(wing);
    }
    this.cloakGroup.visible = false;

    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.6,
    });
    this.crownBadge = new THREE.Mesh(this.geoRing, crownMat);
    this.crownBadge.scale.setScalar(0.18);
    this.crownBadge.rotation.x = Math.PI / 2;
    this.crownBadge.position.set(0, 0.42, -0.82);
    this.crownBadge.visible = false;

    this.headRig.add(
      this.snoutMesh,
      this.mantisClubL,
      this.mantisClubR,
      this.anglerLureGroup,
      this.mandibleL,
      this.mandibleR,
      this.dorsalCrestGroup,
      this.sawfishMesh,
      this.hammerBarMesh,
      this.cloakGroup,
      this.crownBadge
    );

    this.camera.add(this.headRig);
    this.scene.add(this.camera);

    // Instanced Plankton Marine Snow
    if (this.isSoftwareGl) this.plankCount = 120;
    const plankMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.65 });
    this.plankMesh = new THREE.InstancedMesh(this.geoLowSphere, plankMat, this.plankCount);
    this.plankMesh.frustumCulled = false;
    this.plankSeeds = new Float32Array(this.plankCount * 4);
    for (let i = 0; i < this.plankCount; i++) {
      this.plankSeeds[i * 4 + 0] = (Math.random() - 0.5) * 70;
      this.plankSeeds[i * 4 + 1] = (Math.random() - 0.5) * 50;
      this.plankSeeds[i * 4 + 2] = (Math.random() - 0.5) * 60;
      this.plankSeeds[i * 4 + 3] = 0.04 + Math.random() * 0.08;
    }
    this.scene.add(this.plankMesh);

    // Instanced Projectiles (up to 160)
    const projMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.projMesh = new THREE.InstancedMesh(this.geoLowSphere, projMat, 160);
    this.projMesh.frustumCulled = false;
    this.projMesh.count = 0;
    this.scene.add(this.projMesh);

    // Instanced Silver-Cyan Boid Baitball Schools (up to 64)
    const baitMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.baitMesh = new THREE.InstancedMesh(this.geoLowSphere, baitMat, 64);
    this.baitMesh.frustumCulled = false;
    this.baitMesh.count = 0;
    this.scene.add(this.baitMesh);

    // Instanced Sunbeam Shafts
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sunShaftMesh = new THREE.InstancedMesh(this.geoCyl, shaftMat, 20);
    this.sunShaftMesh.frustumCulled = false;
    this.sunShaftMesh.count = 0;
    this.scene.add(this.sunShaftMesh);

    // Instanced High-Speed Dash Bubble Streaks attached around camera corridor
    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.58,
    });
    this.dashBubblesMesh = new THREE.InstancedMesh(this.geoLowSphere, bubbleMat, 48);
    this.dashBubblesMesh.frustumCulled = false;
    this.dashBubblesMesh.count = 0;
    this.dashBubbleSeeds = new Float32Array(48 * 3);
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.6 + Math.random() * 4.5;
      this.dashBubbleSeeds[i * 3 + 0] = Math.cos(a) * r;
      this.dashBubbleSeeds[i * 3 + 1] = Math.sin(a) * r;
      this.dashBubbleSeeds[i * 3 + 2] = Math.random() * 24;
    }
    this.camera.add(this.dashBubblesMesh);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = Math.max(0.5, width / Math.max(1, height));
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setSize(width, height, false);
    }
  }

  resetCameraToWorldAngle(angle2d: number, px: number, py: number): void {
    // Map 2D angle (0 = +X, +PI/2 = +Y downward) -> 3D yaw & pitch
    this.yaw = Math.cos(angle2d) >= 0 ? 0 : Math.PI;
    this.pitch = Math.max(-0.95, Math.min(0.95, -Math.sin(angle2d) * 0.75));
    this.pz = 0;
    this.smoothX = px * WORLD_SCALE_3D;
    this.smoothY = -py * WORLD_SCALE_3D;
  }

  // Computes effortless 2D world swim direction + lateral Z step from WASD & camera gaze
  computeSwimDelta(forwardInput: number, strafeInput: number, dt: number): { wx: number; wy: number } {
    // Exact camera YXZ Euler forward vector for rotation.y = yaw - PI/2, rotation.x = pitch:
    // fx = cos(yaw)*cos(pitch), fy = sin(pitch), fz = -sin(yaw)*cos(pitch)
    const cosP = Math.cos(this.pitch);
    const fx = Math.cos(this.yaw) * cosP;
    const fy = Math.sin(this.pitch); // +Y in 3D is UP, so -fy in 2D Y
    const fz = -Math.sin(this.yaw) * cosP;

    // Camera right vector = forward x worldUp(0,1,0)
    const rx = Math.sin(this.yaw);
    const rz = Math.cos(this.yaw);

    const vx3 = fx * forwardInput + rx * strafeInput * 0.75;
    const vy3 = fy * forwardInput;
    const vz3 = fz * forwardInput + rz * strafeInput * 0.75;

    // Gentle Z corridor keep-inside so player remains aligned with prey plane [-14..14]
    this.pz += vz3 * 22 * dt;
    this.pz = Math.max(-14, Math.min(14, this.pz));

    // Return normalized 2D world direction (note 2D +y is downward!)
    const wx = vx3;
    const wy = -vy3;
    const mag = Math.hypot(wx, wy);
    if (mag > 0.001) {
      return { wx: wx / Math.max(0.65, mag), wy: wy / Math.max(0.65, mag) };
    }
    return { wx: 0, wy: 0 };
  }

  getLookAngle2D(): number {
    const cosP = Math.cos(this.pitch);
    const fx = Math.cos(this.yaw) * cosP;
    const fy = -Math.sin(this.pitch);
    return Math.atan2(fy, fx);
  }

  private buildPredatorGroup(kind: PredatorKind): THREE.Group {
    const g = new THREE.Group();
    const colHex: Record<PredatorKind, number> = {
      crab: 0xef4444,
      pufferfish: 0xfacc15,
      moray_eel: 0x84cc16,
      lionfish: 0xfb7185,
      triggerfish: 0x38bdf8,
      mantis_shrimp: 0xc084fc,
      barracuda: 0x94a3b8,
      sea_turtle: 0x10b981,
      navanax: 0x312e81,
      nemesis: 0xf43f5e,
    };
    const bodyMat = this.matShell.clone();
    bodyMat.color.setHex(colHex[kind]);
    g.userData.bodyMat = bodyMat;

    if (kind === 'crab') {
      const carapace = new THREE.Mesh(this.geoLowSphere, bodyMat);
      carapace.scale.set(1.25, 0.55, 1.0);
      g.add(carapace);
      for (const s of [-1, 1]) {
        const claw = new THREE.Mesh(this.geoLowSphere, bodyMat);
        claw.scale.set(0.55, 0.35, 0.42);
        claw.position.set(1.15, 0.05, s * 0.72);
        g.add(claw);
        const eye = new THREE.Mesh(this.geoLowSphere, this.matEye);
        eye.scale.setScalar(0.14);
        eye.position.set(0.85, 0.42, s * 0.36);
        g.add(eye);
      }
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1;
        const idx = i % 3;
        const leg = new THREE.Mesh(this.geoCyl, bodyMat);
        leg.scale.set(0.12, 0.75, 0.12);
        leg.position.set(-0.4 + idx * 0.45, -0.25, side * 1.15);
        leg.rotation.x = side * 0.9;
        g.add(leg);
      }
    } else if (kind === 'lionfish' || kind === 'pufferfish') {
      const body = new THREE.Mesh(this.geoLowSphere, bodyMat);
      body.scale.set(kind === 'pufferfish' ? 1.0 : 1.25, 0.9, 0.9);
      g.add(body);
      const spineGroup = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const sp = new THREE.Mesh(this.geoCone, this.matGlow);
        const a = (i / 10) * Math.PI * 2;
        sp.scale.set(0.12, 0.95, 0.12);
        sp.position.set(Math.cos(a) * 1.0, Math.sin(a) * 0.95, 0);
        sp.rotation.z = a - Math.PI / 2;
        spineGroup.add(sp);
      }
      g.userData.spineGroup = spineGroup;
      g.add(spineGroup);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.geoLowSphere, this.matEye);
        eye.scale.setScalar(0.18);
        eye.position.set(0.75, 0.28, s * 0.45);
        g.add(eye);
      }
    } else if (kind === 'moray_eel' || kind === 'barracuda') {
      const segs: THREE.Mesh[] = [];
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(this.geoLowSphere, bodyMat);
        const sc = 1.0 - s * 0.14;
        seg.scale.set(sc * 0.95, sc * 0.55, sc * 0.55);
        seg.position.set(0.9 - s * 0.7, 0, 0);
        g.add(seg);
        segs.push(seg);
      }
      g.userData.swimSegs = segs;
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.geoLowSphere, this.matGlow);
        eye.scale.setScalar(0.14);
        eye.position.set(1.15, 0.22, s * 0.34);
        g.add(eye);
      }
    } else if (kind === 'sea_turtle') {
      const shell = new THREE.Mesh(this.geoLowSphere, bodyMat);
      shell.scale.set(1.35, 0.55, 1.15);
      g.add(shell);
      const head = new THREE.Mesh(this.geoLowSphere, bodyMat);
      head.scale.set(0.45, 0.32, 0.34);
      head.position.set(1.45, 0.1, 0);
      g.add(head);
      for (const s of [-1, 1]) {
        const flipper = new THREE.Mesh(this.geoBox, bodyMat);
        flipper.scale.set(0.45, 0.12, 1.1);
        flipper.position.set(0.45, -0.05, s * 1.3);
        flipper.rotation.y = s * 0.35;
        g.add(flipper);
      }
    } else {
      const body = new THREE.Mesh(this.geoLowSphere, bodyMat);
      body.scale.set(1.25, 0.68, 0.72);
      g.add(body);
      const tail = new THREE.Mesh(this.geoCone, bodyMat);
      tail.scale.set(0.45, 0.8, 0.18);
      tail.position.set(-1.35, 0, 0);
      tail.rotation.z = Math.PI / 2;
      g.add(tail);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.geoLowSphere, this.matGlow);
        eye.scale.setScalar(0.16);
        eye.position.set(0.95, 0.22, s * 0.36);
        g.add(eye);
      }
    }

    // Paralyzed halo ring
    const halo = new THREE.Mesh(this.geoRing, this.matGlow);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.3;
    halo.visible = false;
    g.userData.halo = halo;
    g.add(halo);

    // Food-chain threat aura ring beneath predator
    const threatMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.68,
    });
    const threatRing = new THREE.Mesh(this.geoRing, threatMat);
    threatRing.rotation.x = Math.PI / 2;
    threatRing.position.y = -0.85;
    threatRing.scale.setScalar(1.85);
    g.userData.threatRing = threatRing;
    g.userData.threatMat = threatMat;
    g.add(threatRing);

    return g;
  }

  private buildPreyGroup(p: View3DEntityPrey): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({
      color: p.color,
      emissive: p.color,
      emissiveIntensity: p.shiny ? 1.45 : 0.72,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.76,
    });

    const bell = new THREE.Mesh(this.geoLowSphere, mat);
    bell.scale.set(0.88, 0.72, 0.88);
    g.add(bell);
    g.userData.bell = bell;

    const gonadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const gonad = new THREE.Mesh(this.geoLowSphere, gonadMat);
      gonad.scale.setScalar(0.16);
      gonad.position.set(Math.cos(a) * 0.26, 0.14, Math.sin(a) * 0.26);
      g.add(gonad);

      const tent = new THREE.Mesh(this.geoCone, mat);
      tent.scale.set(0.12, 0.98, 0.12);
      tent.position.set(Math.cos(a) * 0.38, -0.75, Math.sin(a) * 0.38);
      tent.rotation.x = Math.PI;
      g.add(tent);
    }

    // Cyan/Green swallow-whole indicator ring
    const swallowMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.55,
    });
    const swallowRing = new THREE.Mesh(this.geoRing, swallowMat);
    swallowRing.rotation.x = Math.PI / 2;
    swallowRing.position.y = -0.75;
    swallowRing.scale.setScalar(1.45);
    g.add(swallowRing);

    return g;
  }

  private buildFeatureGroup(f: View3DFeature): THREE.Group {
    const g = new THREE.Group();
    if (f.kind === 'kelp_forest') {
      for (let i = -2; i <= 2; i++) {
        const blade = new THREE.Mesh(this.geoCone, this.matKelp);
        blade.scale.set(0.55, 6.2, 0.16);
        blade.position.set(i * 1.4, 3.2, (i % 2) * 1.1);
        g.add(blade);
      }
    } else if (f.kind === 'brain_coral' || f.kind === 'staghorn' || f.kind === 'hollow_sponge') {
      const cMat = this.matCoral.clone();
      cMat.color.set(f.bleached ? '#cbd5e1' : f.color);
      const dome = new THREE.Mesh(this.geoLowSphere, cMat);
      dome.scale.set(1.2, f.kind === 'staghorn' ? 1.8 : 0.85, 1.2);
      g.add(dome);
      if (f.kind === 'staghorn') {
        for (let b = 0; b < 4; b++) {
          const branch = new THREE.Mesh(this.geoCone, cMat);
          branch.scale.set(0.32, 1.6, 0.32);
          branch.position.set(Math.cos(b * 1.5) * 0.8, 1.2, Math.sin(b * 1.5) * 0.8);
          branch.rotation.z = (b % 2 === 0 ? 1 : -1) * 0.45;
          g.add(branch);
        }
      }
    } else if (f.kind === 'thermal_vent' || f.kind === 'white_smoker') {
      const vent = new THREE.Mesh(this.geoCone, this.matRock);
      vent.scale.set(1.4, 2.5, 1.4);
      g.add(vent);
      const plumeMat = this.matGlow.clone();
      plumeMat.color.set(f.kind === 'thermal_vent' ? '#f97316' : '#e2e8f0');
      plumeMat.emissive.set(f.kind === 'thermal_vent' ? '#f97316' : '#94a3b8');
      const plume = new THREE.Mesh(this.geoLowSphere, plumeMat);
      plume.scale.set(0.8, 1.2, 0.8);
      plume.position.y = 2.0;
      g.add(plume);
    } else {
      const rock = new THREE.Mesh(this.geoBox, this.matRock);
      rock.scale.set(1.3, 1.1, 1.3);
      g.add(rock);
    }
    return g;
  }

  private buildRivalGroup(r: View3DRival): THREE.Group {
    const g = new THREE.Group();
    const pMat = this.matBody.clone();
    pMat.color.set(r.primaryColor);
    const sMat = this.matGlow.clone();
    sMat.color.set(r.secondaryColor);
    sMat.emissive.set(r.secondaryColor);
    sMat.emissiveIntensity = 0.65;
    g.userData.pMat = pMat;

    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(this.geoLowSphere, i % 2 === 0 ? pMat : sMat);
      const sc = 1.0 - i * 0.16;
      seg.scale.set(sc * 1.15, sc * 0.58, sc * 0.65);
      seg.position.set(0.9 - i * 0.68, 0, 0);
      g.add(seg);
    }
    for (const side of [-1, 1]) {
      const rh = new THREE.Mesh(this.geoCone, sMat);
      rh.scale.set(0.12, 0.55, 0.12);
      rh.position.set(1.15, 0.42, side * 0.34);
      rh.rotation.x = side * 0.35;
      g.add(rh);
    }
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 1.25,
      metalness: 0.5,
      roughness: 0.2,
    });
    const crown = new THREE.Mesh(this.geoRing, crownMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.25;
    crown.scale.setScalar(0.85);
    crown.visible = r.isCrown;
    g.userData.crown = crown;
    g.add(crown);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const crownBeam = new THREE.Mesh(this.geoCyl, beamMat);
    crownBeam.scale.set(0.45, 22, 0.45);
    crownBeam.position.y = 12;
    crownBeam.visible = r.isCrown;
    g.userData.crownBeam = crownBeam;
    g.add(crownBeam);
    return g;
  }

  private buildBossGroup(kind: BossKind): THREE.Group {
    const g = new THREE.Group();
    const coreMat = this.matGlow.clone();
    coreMat.color.setHex(kind === 'goliath_box_jelly' ? 0x2dd4bf : kind === 'abyssal_angler' ? 0x312e81 : 0xbe123c);
    coreMat.emissive.setHex(kind === 'goliath_box_jelly' ? 0x14b8a6 : 0x881337);
    coreMat.emissiveIntensity = 0.85;
    g.userData.coreMat = coreMat;

    const core = new THREE.Mesh(kind === 'goliath_box_jelly' ? this.geoBox : this.geoSphere, coreMat);
    core.scale.setScalar(1.0);
    g.add(core);

    const arms = kind === 'crown_titan' ? 14 : 8;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      const arm = new THREE.Mesh(this.geoCone, coreMat);
      arm.scale.set(0.24, 1.85, 0.24);
      arm.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
      arm.rotation.z = a - Math.PI / 2;
      g.add(arm);
    }
    return g;
  }

  render(state: View3DSyncState): { targetedLabel: string | null; targetedKind: string | null } {
    if (!this.renderer || this.contextLost) return { targetedLabel: null, targetedKind: null };

    // Smooth cursor steering in First-Person Organism Eye Perspective (with gentle center deadzone)
    const dead = 0.14;
    const mx = Math.abs(state.mouseOffsetX) > dead ? (state.mouseOffsetX - Math.sign(state.mouseOffsetX) * dead) / (1 - dead) : 0;
    const my = Math.abs(state.mouseOffsetY) > dead ? (state.mouseOffsetY - Math.sign(state.mouseOffsetY) * dead) / (1 - dead) : 0;
    const pitchSign = state.invertPitch ? 1 : -1;

    this.yaw -= mx * state.dt * 2.1 * state.sensitivity;
    this.pitch = Math.max(-1.05, Math.min(1.05, this.pitch + my * pitchSign * state.dt * 1.65 * state.sensitivity));

    // Smooth camera position matching world coordinates + organic swim bob
    const targetX = state.px * WORLD_SCALE_3D;
    const targetY = -state.py * WORLD_SCALE_3D;
    this.smoothX = THREE.MathUtils.damp(this.smoothX, targetX, 16, state.dt);
    this.smoothY = THREE.MathUtils.damp(this.smoothY, targetY, 16, state.dt);

    const speed = Math.hypot(state.pvx, state.pvy);
    const bobY = Math.sin(state.time * 5.2) * (0.04 + Math.min(0.08, speed * 0.0002));
    this.camera.position.set(this.smoothX, this.smoothY + bobY, this.pz);

    // Dynamic velocity roll & FOV surge during Jet Dash
    const targetRoll = -mx * 0.18;
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 9, state.dt);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw - Math.PI / 2; // Three.js -Z forward -> map yaw=0 to +X!
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = this.camRoll;

    const targetFov = 74 + Math.min(16, speed * 0.025) + (state.dashTimer > 0 ? 12 : 0) + (state.isLatched ? 8 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, state.dt);
      this.camera.updateProjectionMatrix();
    }

    // Animate 1st-person rhinophores, oral tentacles, radula & cerata tips
    const rhinoCol = this.tmpColor.set(
      state.feverActive && Math.sin(state.time * 22) > 0 ? '#fb7185' : state.playerColor
    );
    const twitchL = Math.sin(state.time * 7.5) * 0.08 + Math.sin(state.nearestPreyAngle) * 0.14;
    const twitchR = Math.cos(state.time * 7.5) * 0.08 + Math.sin(state.nearestPreyAngle) * 0.14;
    this.leftRhino.rotation.set(-0.32 + twitchL * 0.4, 0, 0.34 + twitchL);
    this.rightRhino.rotation.set(-0.32 + twitchR * 0.4, 0, -0.34 + twitchR);

    const chomp = Math.max(state.chompAnim, state.radulaOut);
    this.leftOral.position.z = -0.68 - chomp * 0.25;
    this.rightOral.position.z = -0.68 - chomp * 0.25;
    this.leftOral.rotation.z = 0.38 - chomp * 0.35;
    this.rightOral.rotation.z = -0.38 + chomp * 0.35;
    this.radulaMesh.scale.setScalar(chomp > 0.05 ? 0.16 * chomp : 0.001);
    this.radulaMesh.position.z = -0.58 - chomp * 0.42;

    const cerasMatL = this.leftCerasTip.material as THREE.MeshStandardMaterial;
    const cerasMatR = this.rightCerasTip.material as THREE.MeshStandardMaterial;
    cerasMatL.color.copy(rhinoCol);
    cerasMatL.emissive.copy(rhinoCol);
    cerasMatR.color.set(state.secondaryColor);
    cerasMatR.emissive.set(state.secondaryColor);

    // Toggle & animate evolved physical body parts in 1st-person peripheral vision
    const parts = new Set(state.evolvedParts);
    const stageScale = 0.82 + state.growthStage * 0.14;
    this.leftCerasTip.scale.set(0.14 * stageScale, 0.42 * stageScale, 0.14 * stageScale);
    this.rightCerasTip.scale.set(0.14 * stageScale, 0.42 * stageScale, 0.14 * stageScale);

    this.snoutMesh.visible = parts.has('harpoon_snout');
    const hasClubs = parts.has('mantis_clubs');
    this.mantisClubL.visible = hasClubs;
    this.mantisClubR.visible = hasClubs;
    if (hasClubs) {
      const punch = state.dashTimer > 0 ? -0.38 : 0;
      this.mantisClubL.position.z = -0.78 + punch;
      this.mantisClubR.position.z = -0.78 + punch;
    }

    const hasLure = parts.has('angler_lure');
    this.anglerLureGroup.visible = hasLure;
    if (hasLure) {
      this.anglerLureGroup.position.y = 0.28 + Math.sin(state.time * 4.2) * 0.04;
      this.anglerLureGroup.rotation.z = Math.sin(state.time * 2.8) * 0.1;
    }

    const hasJaws = parts.has('vampire_mandibles');
    this.mandibleL.visible = hasJaws;
    this.mandibleR.visible = hasJaws;
    if (hasJaws) {
      this.mandibleL.rotation.z = -0.42 + chomp * 0.48;
      this.mandibleR.rotation.z = 0.42 - chomp * 0.48;
    }

    this.dorsalCrestGroup.visible =
      parts.has('solar_wings') ||
      parts.has('urchin_fortress') ||
      parts.has('pelagic_sailfin') ||
      parts.has('sea_feather_plumes') ||
      state.growthStage >= 3;
    if (this.dorsalCrestGroup.visible) {
      const flare = parts.has('solar_wings') || parts.has('pelagic_sailfin') ? 1.25 : 1.0;
      this.dorsalCrestGroup.scale.set(flare, flare, 1);
    }

    this.sawfishMesh.visible = parts.has('sawfish_rostrum');
    this.hammerBarMesh.visible = parts.has('hammerhead_rhino');
    this.leftRhino.visible = !this.hammerBarMesh.visible;
    this.rightRhino.visible = !this.hammerBarMesh.visible;
    this.cloakGroup.visible = parts.has('vampire_cloak') || parts.has('puffer_belly');
    this.crownBadge.visible = !!state.playerHasCrown;
    if (this.crownBadge.visible) {
      this.crownBadge.position.y = 0.42 + Math.sin(state.time * 4.5) * 0.03;
      this.crownBadge.rotation.z = state.time * 0.9;
    }

    // Atmosphere & Fog color tuned to depth + UV filter
    const d = state.depthNorm;
    if (state.opticalFilter === 'uv_fluorescence') {
      this.fog.color.setRGB(0.03, 0.02, 0.09);
      this.fog.density = 0.022;
    } else if (state.opticalFilter === 'sem') {
      this.fog.color.setRGB(0.08, 0.09, 0.11);
      this.fog.density = 0.024;
    } else {
      const r = THREE.MathUtils.lerp(0.04, 0.008, d) * (0.4 + 0.6 * state.sunIntensity);
      const g = THREE.MathUtils.lerp(0.24, 0.018, d) * (0.45 + 0.55 * state.sunIntensity);
      const b = THREE.MathUtils.lerp(0.36, 0.055, d) * (0.5 + 0.5 * state.sunIntensity);
      this.fog.color.setRGB(r, g, b);
      this.fog.density = THREE.MathUtils.lerp(0.014, 0.03, d);
    }
    (this.scene.background as THREE.Color).copy(this.fog.color);
    this.sunLight.intensity = Math.max(0.15, (1 - d * 0.88) * 1.9 * state.sunIntensity);
    this.hemiLight.intensity = Math.max(0.28, (1 - d * 0.75) * 1.0);
    this.bioLight.position.copy(this.camera.position);
    this.bioLight.color.copy(state.growthStage >= 5 ? this.tmpColor.setHex(0xfde047) : rhinoCol);
    this.bioLight.intensity = 2.2 + d * 2.2 + (state.growthStage >= 5 ? 1.4 : 0);
    this.headSpotLight.intensity = 1.6 + d * 4.2 + (state.opticalFilter === 'uv_fluorescence' ? 1.5 : 0);
    this.headSpotLight.color.copy(state.opticalFilter === 'uv_fluorescence' ? this.tmpColor.setHex(0xa855f7) : rhinoCol);

    // Update surface plane centered in X over player + animate wave shader
    this.surfacePlane.position.x = this.smoothX;
    this.surfacePlane.position.z = this.pz;
    this.seabedPlane.position.x = this.smoothX;
    this.seabedPlane.position.z = this.pz;
    this.surfaceMat.uniforms.u_time.value = state.time;
    this.surfaceMat.uniforms.u_sun.value = state.sunIntensity;

    // Update high-speed dash bubble streaks around camera local corridor
    if (state.dashTimer > 0 || speed > 360) {
      this.dashBubblesMesh.count = 48;
      for (let i = 0; i < 48; i++) {
        const bx = this.dashBubbleSeeds[i * 3 + 0];
        const by = this.dashBubbleSeeds[i * 3 + 1];
        const bzOffset = (this.dashBubbleSeeds[i * 3 + 2] - ((state.time * 42) % 24) + 24) % 24;
        this.tmpPos.set(bx, by, -(bzOffset + 1.4));
        this.tmpQuat.identity();
        this.tmpScale.set(0.05, 0.05, 0.28);
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.dashBubblesMesh.setMatrixAt(i, this.tmpMat);
      }
      this.dashBubblesMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.dashBubblesMesh.count = 0;
    }

    // Update instanced marine snow around camera
    for (let i = 0; i < this.plankCount; i++) {
      const bx = this.plankSeeds[i * 4 + 0];
      const by = this.plankSeeds[i * 4 + 1] + ((state.time * 0.8 + i) % 24) - 12;
      const bz = this.plankSeeds[i * 4 + 2];
      const sc = this.plankSeeds[i * 4 + 3];
      this.tmpPos.set(
        this.smoothX + (((bx - this.smoothX * 0.2) % 70 + 70) % 70 - 35),
        this.smoothY + (((by - this.smoothY * 0.2) % 50 + 50) % 50 - 25),
        this.pz + (((bz - this.pz * 0.2) % 60 + 60) % 60 - 30)
      );
      this.tmpQuat.identity();
      this.tmpScale.setScalar(sc);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.plankMesh.setMatrixAt(i, this.tmpMat);
    }
    this.plankMesh.instanceMatrix.needsUpdate = true;

    // Update Sunbeam Shafts
    const sbCount = Math.min(20, state.sunbeamXs.length);
    this.sunShaftMesh.count = sbCount;
    for (let i = 0; i < sbCount; i++) {
      this.tmpPos.set(state.sunbeamXs[i] * WORLD_SCALE_3D, -62, hashZ(i + 9, 10));
      this.tmpQuat.setFromAxisAngle(this.tmpForward.set(0, 0, 1), 0.12);
      this.tmpScale.set(6.5, 115, 6.5);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.sunShaftMesh.setMatrixAt(i, this.tmpMat);
    }
    this.sunShaftMesh.instanceMatrix.needsUpdate = true;

    // Sync Features nearby camera
    const activeFeatureIds = new Set<number>();
    for (const f of state.features) {
      const dx = f.x * WORLD_SCALE_3D - this.smoothX;
      const dy = -f.y * WORLD_SCALE_3D - this.smoothY;
      if (dx * dx + dy * dy > 140 * 140) continue;
      activeFeatureIds.add(f.id);
      let fg = this.featureGroups.get(f.id);
      if (!fg) {
        fg = this.buildFeatureGroup(f);
        this.featureGroups.set(f.id, fg);
        this.scene.add(fg);
      }
      const fz = hashZ(f.id, 15);
      fg.position.set(f.x * WORLD_SCALE_3D, -f.y * WORLD_SCALE_3D, fz);
      fg.scale.setScalar(Math.max(1.2, f.radius * WORLD_SCALE_3D * 0.65));
      if (f.kind === 'kelp_forest') {
        fg.rotation.z = Math.sin(state.time * 1.4 + f.id) * 0.12;
      }
    }
    for (const [id, fg] of this.featureGroups) {
      if (!activeFeatureIds.has(id)) {
        this.scene.remove(fg);
        this.disposeGroupMaterials(fg);
        this.featureGroups.delete(id);
      }
    }

    // Track closest entity in center gaze reticle
    this.camera.getWorldDirection(this.tmpForward);
    let bestTargetScore = 0.88; // dot product threshold
    let targetedLabel: string | null = null;
    let targetedKind: string | null = null;

    // Sync Prey
    const activePreyIds = new Set<number>();
    for (const p of state.prey) {
      const px3 = p.x * WORLD_SCALE_3D;
      const py3 = -p.y * WORLD_SCALE_3D;
      const dx = px3 - this.smoothX;
      const dy = py3 - this.smoothY;
      if (dx * dx + dy * dy > 120 * 120) continue;
      activePreyIds.add(p.id);

      let pg = this.preyGroups.get(p.id);
      if (!pg) {
        pg = this.buildPreyGroup(p);
        this.preyGroups.set(p.id, pg);
        this.scene.add(pg);
      }
      // Pull nearby prey gently toward player's Z lane so catching & hunting in 3D is effortless!
      const rawZ = hashZ(p.id, 8);
      const dist2d = Math.hypot(dx, dy);
      const zPull = Math.max(0, 1 - dist2d / 18);
      const pz3 = THREE.MathUtils.lerp(rawZ, this.pz, zPull);

      pg.position.set(px3, py3 + Math.sin(state.time * 3 + p.id) * 0.25, pz3);
      pg.scale.setScalar(Math.max(0.75, p.radius * WORLD_SCALE_3D * 0.95));
      pg.rotation.y = state.time * 0.9 + p.id;
      const bell = pg.userData.bell as THREE.Mesh | undefined;
      if (bell) {
        const pulse = 0.88 + 0.16 * Math.sin(state.time * 4.5 + p.id);
        bell.scale.set(0.88 * pulse, 0.72 / pulse, 0.88 * pulse);
      }

      this.tmpTarget.copy(pg.position).sub(this.camera.position).normalize();
      const dot = this.tmpForward.dot(this.tmpTarget);
      if (dot > bestTargetScore && dist2d < 60) {
        bestTargetScore = dot;
        targetedLabel = p.traitId === 'krill' ? 'Pelagic Krill' : p.traitId.replace(/_/g, ' ');
        targetedKind = 'prey';
      }
    }
    for (const [id, pg] of this.preyGroups) {
      if (!activePreyIds.has(id)) {
        this.scene.remove(pg);
        this.disposeGroupMaterials(pg);
        this.preyGroups.delete(id);
      }
    }

    // Sync Predators
    const activePredIds = new Set<number>();
    for (const pr of state.predators) {
      const px3 = pr.x * WORLD_SCALE_3D;
      const py3 = -pr.y * WORLD_SCALE_3D;
      const dx = px3 - this.smoothX;
      const dy = py3 - this.smoothY;
      if (dx * dx + dy * dy > 125 * 125) continue;
      activePredIds.add(pr.id);

      let prg = this.predatorGroups.get(pr.id);
      if (!prg) {
        prg = this.buildPredatorGroup(pr.kind);
        this.predatorGroups.set(pr.id, prg);
        this.scene.add(prg);
      }
      const dist2d = Math.hypot(dx, dy);
      const pz3 = THREE.MathUtils.lerp(hashZ(pr.id, 7), this.pz, Math.max(0, 1 - dist2d / 28));
      prg.position.set(px3, py3, pz3);
      prg.rotation.z = -pr.angle;
      const sc = Math.max(0.95, pr.radius * WORLD_SCALE_3D * 0.85) * (pr.puffed ? 1.35 : 1.0);
      prg.scale.setScalar(sc);

      const swimSegs = prg.userData.swimSegs as THREE.Mesh[] | undefined;
      if (swimSegs) {
        for (let si = 1; si < swimSegs.length; si++) {
          swimSegs[si].position.z = Math.sin(state.time * 8 - si * 0.85 + pr.id) * 0.24 * si;
        }
      }

      const bMat = prg.userData.bodyMat as THREE.MeshStandardMaterial | undefined;
      if (bMat) {
        bMat.emissive.setHex(pr.hitFlash > 0 ? 0xffffff : pr.fleeing ? 0xfbbf24 : 0x000000);
        bMat.emissiveIntensity = pr.hitFlash > 0 ? 1.4 : pr.fleeing ? 0.45 : 0;
      }
      const halo = prg.userData.halo as THREE.Mesh | undefined;
      if (halo) halo.visible = pr.paralyzed;
      const tMat = prg.userData.threatMat as THREE.MeshBasicMaterial | undefined;
      if (tMat) {
        if (pr.threatTier === 'swallow') {
          tMat.color.setHex(0x34d399);
          tMat.opacity = 0.65;
        } else if (pr.threatTier === 'apex') {
          tMat.color.setHex(0xf43f5e);
          tMat.opacity = 0.45 + 0.4 * Math.sin(state.time * 8);
        } else {
          tMat.color.setHex(0xfbbf24);
          tMat.opacity = 0.6;
        }
      }

      this.tmpTarget.copy(prg.position).sub(this.camera.position).normalize();
      const dot = this.tmpForward.dot(this.tmpTarget);
      if (dot > bestTargetScore && dist2d < 70) {
        bestTargetScore = dot;
        targetedLabel = pr.kind.replace(/_/g, ' ');
        targetedKind = 'predator';
      }
    }
    for (const [id, prg] of this.predatorGroups) {
      if (!activePredIds.has(id)) {
        this.scene.remove(prg);
        this.disposeGroupMaterials(prg);
        this.predatorGroups.delete(id);
      }
    }

    // Sync Boss
    if (state.boss) {
      if (!this.bossGroup || this.bossKindBuilt !== state.boss.kind) {
        if (this.bossGroup) {
          this.scene.remove(this.bossGroup);
          this.disposeGroupMaterials(this.bossGroup);
        }
        this.bossGroup = this.buildBossGroup(state.boss.kind);
        this.bossKindBuilt = state.boss.kind;
        this.scene.add(this.bossGroup);
      }
      this.bossGroup.position.set(state.boss.x * WORLD_SCALE_3D, -state.boss.y * WORLD_SCALE_3D, this.pz);
      this.bossGroup.scale.setScalar(state.boss.radius * WORLD_SCALE_3D * 0.82);
      this.bossGroup.rotation.z = state.time * 0.45;
      const coreMat = this.bossGroup.userData.coreMat as THREE.MeshStandardMaterial | undefined;
      if (coreMat) {
        coreMat.emissiveIntensity = state.boss.hitFlash > 0 ? 2.2 : 0.85;
      }
      if (state.boss.kind === 'abyssal_angler') {
        this.lureLight.position.set(state.boss.lureX * WORLD_SCALE_3D, -state.boss.lureY * WORLD_SCALE_3D, this.pz);
        this.lureLight.intensity = 4.5;
      } else {
        this.lureLight.intensity = 0;
      }
    } else if (this.bossGroup) {
      this.scene.remove(this.bossGroup);
      this.disposeGroupMaterials(this.bossGroup);
      this.bossGroup = null;
      this.bossKindBuilt = null;
      this.lureLight.intensity = 0;
    }

    // Sync AI Rival Slugs & Crown Holders
    const activeRivalIds = new Set<string>();
    for (const r of state.rivals ?? []) {
      const rx3 = r.x * WORLD_SCALE_3D;
      const ry3 = -r.y * WORLD_SCALE_3D;
      const dx = rx3 - this.smoothX;
      const dy = ry3 - this.smoothY;
      if (dx * dx + dy * dy > 130 * 130) continue;
      activeRivalIds.add(r.id);

      let rg = this.rivalGroups.get(r.id);
      if (!rg) {
        rg = this.buildRivalGroup(r);
        this.rivalGroups.set(r.id, rg);
        this.scene.add(rg);
      }
      const dist2d = Math.hypot(dx, dy);
      const pz3 = THREE.MathUtils.lerp(0, this.pz, Math.max(0, 1 - dist2d / 28));
      rg.position.set(rx3, ry3, pz3);
      rg.rotation.z = -r.angle;
      rg.scale.setScalar(Math.max(1.0, r.radius * WORLD_SCALE_3D * 0.85));

      const crown = rg.userData.crown as THREE.Mesh | undefined;
      if (crown) {
        crown.visible = r.isCrown;
        crown.position.y = 1.25 + Math.sin(state.time * 4.5) * 0.12;
      }
      const crownBeam = rg.userData.crownBeam as THREE.Mesh | undefined;
      if (crownBeam) {
        crownBeam.visible = r.isCrown;
      }
      const pMat = rg.userData.pMat as THREE.MeshStandardMaterial | undefined;
      if (pMat) {
        pMat.emissive.setHex(r.hitFlash > 0 ? 0xffffff : 0x000000);
        pMat.emissiveIntensity = r.hitFlash > 0 ? 1.4 : 0;
      }

      this.tmpTarget.copy(rg.position).sub(this.camera.position).normalize();
      const dot = this.tmpForward.dot(this.tmpTarget);
      if (dot > bestTargetScore && dist2d < 70) {
        bestTargetScore = dot;
        targetedLabel = r.isCrown ? `👑 ${r.name}` : r.name;
        targetedKind = 'rival';
      }
    }
    for (const [id, rg] of this.rivalGroups) {
      if (!activeRivalIds.has(id)) {
        this.scene.remove(rg);
        this.disposeGroupMaterials(rg);
        this.rivalGroups.delete(id);
      }
    }

    // Sync Instanced Projectiles
    const pCount = Math.min(160, state.projectiles.length);
    this.projMesh.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const pr = state.projectiles[i];
      this.tmpPos.set(pr.x * WORLD_SCALE_3D, -pr.y * WORLD_SCALE_3D, this.pz);
      this.tmpQuat.identity();
      this.tmpScale.setScalar(Math.max(0.22, pr.radius * WORLD_SCALE_3D * 1.1));
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.projMesh.setMatrixAt(i, this.tmpMat);
      this.tmpColor.set(pr.color);
      this.projMesh.setColorAt(i, this.tmpColor);
    }
    this.projMesh.instanceMatrix.needsUpdate = true;
    if (this.projMesh.instanceColor) this.projMesh.instanceColor.needsUpdate = true;

    // Sync Instanced Baitball Fish
    const baitArr = state.baitballs ?? [];
    const bCount = Math.min(64, baitArr.length);
    this.baitMesh.count = bCount;
    for (let i = 0; i < bCount; i++) {
      const b = baitArr[i];
      this.tmpPos.set(b.x * WORLD_SCALE_3D, -b.y * WORLD_SCALE_3D, this.pz + Math.sin(i * 1.7) * 2.5);
      this.tmpQuat.setFromAxisAngle(this.tmpForward.set(0, 0, 1), -Math.atan2(b.vy, b.vx));
      this.tmpScale.set(0.45, 0.18, 0.18);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.baitMesh.setMatrixAt(i, this.tmpMat);
      this.tmpColor.set(b.color);
      this.baitMesh.setColorAt(i, this.tmpColor);
    }
    this.baitMesh.instanceMatrix.needsUpdate = true;
    if (this.baitMesh.instanceColor) this.baitMesh.instanceColor.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
    return { targetedLabel, targetedKind };
  }

  capturePng(): string | null {
    if (!this.renderer) return null;
    try {
      return this.canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  private disposeGroupMaterials(g: THREE.Group): void {
    const shared = new Set<THREE.Material>([
      this.matShell,
      this.matBody,
      this.matGlow,
      this.matEye,
      this.matCoral,
      this.matKelp,
      this.matRock,
    ]);
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!shared.has(m)) m.dispose();
        }
      }
    });
  }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });

    this.sandTexture.dispose();
    this.surfaceMat.dispose();
    this.pmremTarget?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
