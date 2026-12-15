import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CodexModal } from './components/CodexModal';
import { EvolutionModal } from './components/EvolutionModal';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/engine';
import { TRANSLATIONS } from './game/i18n';
import { GENE_BANK_PERKS } from './game/species';
import { decodeSeedHash, loadSaveData, persistSaveData } from './game/storage';
import type {
  AscensionModifierId,
  BodyPartId,
  DifficultyTier,
  EvolutionUpgradeDef,
  GameMode,
  GameScreenState,
  HudSnapshot,
  OpticalFilterMode,
  PersistentSaveData,
  RunStats,
  SavedSlugSeed,
  SettingsConfig,
  StartingSpeciesId,
} from './game/types';

export default function App() {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [saveData, setSaveData] = useState<PersistentSaveData>(() => loadSaveData());
  const [sharedSeedInfo, setSharedSeedInfo] = useState<{ seed: number; species: StartingSpeciesId } | null>(() => {
    const parsed = decodeSeedHash(window.location.hash);
    return parsed ? { seed: parsed.seed, species: parsed.species } : null;
  });

  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [kioskActive, setKioskActive] = useState(false);
  const [selectedSpecies, setSelectedSpecies] = useState<StartingSpeciesId>(
    () => sharedSeedInfo?.species ?? 'glaucus'
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyTier>('coral_reef');
  const [selectedMode, setSelectedMode] = useState<GameMode>('standard');

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [draftChoices, setDraftChoices] = useState<EvolutionUpgradeDef[]>([]);
  const [gameOverInfo, setGameOverInfo] = useState<{ stats: RunStats; seed: number } | null>(null);

  const [showCodex, setShowCodex] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const updateSave = useCallback((updater: (prev: PersistentSaveData) => PersistentSaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Initialize simulation engine once across 2D, WebGL2 Compositor, and 3D Eye View canvases
  useEffect(() => {
    if (!canvas2dRef.current || !glCanvasRef.current || !canvas3dRef.current) return;
    const engine = new GameEngine(
      canvas2dRef.current,
      glCanvasRef.current,
      canvas3dRef.current,
      saveData.settings,
      saveData,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onEvolutionDraft: (choices) => {
          setDraftChoices(choices);
          setScreen('EVOLUTION_DRAFT');
        },
        onGameOver: (stats, seed) => {
          setGameOverInfo({ stats, seed });
          setScreen('GAME_OVER');
        },
        onPauseRequest: () => {
          setScreen((prev) => {
            if (prev === 'PLAYING') {
              engine.setPaused(true);
              return 'PAUSED';
            }
            if (prev === 'PAUSED') {
              engine.setPaused(false);
              return 'PLAYING';
            }
            return prev;
          });
        },
        onUnlockProgress: (fn) => updateSave(fn),
      }
    );
    engine.resize(window.innerWidth, window.innerHeight);
    engine.startLoop();
    engineRef.current = engine;

    // Immediate "Drop-In" First Impression on brand-new visitor load
    if (!saveData.instantDropInDone && !sharedSeedInfo) {
      updateSave((prev) => ({ ...prev, instantDropInDone: true }));
      setScreen('PLAYING');
      engine.startRun('glaucus', 'standard', 'tidepool', 777101);
    }

    const onResize = () => engine.resize(window.innerWidth, window.innerHeight);
    const onBlur = () => {
      setScreen((prev) => {
        if (prev === 'PLAYING') {
          engine.setPaused(true);
          return 'PAUSED';
        }
        return prev;
      });
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      engine.stopLoop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync settings changes to engine
  useEffect(() => {
    engineRef.current?.updateSettings(saveData.settings, saveData);
  }, [saveData]);

  // Global keyboard & pointer shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      if (e.code === 'KeyM') {
        updateSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, muted: !prev.settings.muted },
        }));
        return;
      }
      if (e.code === 'KeyC' && screen === 'TITLE_MENU' && !kioskActive) {
        setShowCodex((v) => !v);
        return;
      }
      if (e.code === 'Escape') {
        if (kioskActive) {
          setKioskActive(false);
          engineRef.current?.setKioskMode(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (showCodex) {
          setShowCodex(false);
          return;
        }
      }
      if ((e.code === 'KeyR' || e.code === 'Space') && screen === 'GAME_OVER') {
        e.preventDefault();
        handleStartRun();
        return;
      }
      engineRef.current?.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => engineRef.current?.handleKeyUp(e.code);
    const onMouseMove = (e: MouseEvent) => engineRef.current?.handleMouseMove(e.clientX, e.clientY);
    const onMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button, input, select, a, label')) return;
      engineRef.current?.handleMouseDown(e.button);
    };
    const onMouseUp = (e: MouseEvent) => engineRef.current?.handleMouseUp(e.button);
    const onContext = (e: MouseEvent) => {
      if (screen === 'PLAYING') e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContext);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContext);
    };
  }, [screen, kioskActive, showCodex, showSettings, updateSave]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStartRun = (
    customSeed?: number,
    overrideSpecies?: StartingSpeciesId,
    overrideMode?: GameMode
  ) => {
    const sp = overrideSpecies ?? selectedSpecies;
    const runMode = overrideMode ?? selectedMode;
    const seedToUse = customSeed ?? sharedSeedInfo?.seed;
    setKioskActive(false);
    setGameOverInfo(null);
    setShowCodex(false);
    setShowSettings(false);
    setScreen('PLAYING');
    engineRef.current?.startRun(sp, runMode, selectedDifficulty, seedToUse);
  };

  const handleDiveSanctuary = () => {
    setSelectedMode('pacifist');
    handleStartRun(10042, selectedSpecies, 'pacifist');
  };

  const handleToggleAscension = (id: AscensionModifierId) => {
    updateSave((prev) => {
      const exists = prev.activeAscension.includes(id);
      return {
        ...prev,
        activeAscension: exists
          ? prev.activeAscension.filter((x) => x !== id)
          : [...prev.activeAscension, id],
      };
    });
  };

  const handleSelectPalette = (paletteId: string, cost: number) => {
    updateSave((prev) => {
      const already = prev.unlockedPalettes.includes(paletteId) || cost === 0;
      if (!already && prev.dnaCurrency < cost) return prev;
      return {
        ...prev,
        dnaCurrency: already ? prev.dnaCurrency : prev.dnaCurrency - cost,
        unlockedPalettes: already
          ? prev.unlockedPalettes
          : [...prev.unlockedPalettes, paletteId],
        selectedPalette: paletteId,
      };
    });
  };

  const handleSelectStarterPart = (partId: BodyPartId | '') => {
    updateSave((prev) => ({
      ...prev,
      starterPartId: partId,
    }));
  };

  const handleStartKioskMode = () => {
    setShowCodex(false);
    setShowSettings(false);
    setKioskActive(true);
    engineRef.current?.setKioskMode(true);
  };

  const handleExitKioskMode = () => {
    setKioskActive(false);
    engineRef.current?.setKioskMode(false);
  };

  const handleCaptureComposite = () => {
    const dataUrl = engineRef.current?.captureCompositePng();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `kleptocnida_capture_${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleUpdateSettings = (next: SettingsConfig) => {
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const handleBuyGenePerk = (perkId: string) => {
    const perk = GENE_BANK_PERKS.find((p) => p.id === perkId);
    if (!perk) return;
    updateSave((prev) => {
      const curLvl = prev.geneLevels[perkId] ?? 0;
      const cost = perk.cost * (curLvl + 1);
      if (curLvl >= perk.maxLevel || prev.dnaCurrency < cost) return prev;
      return {
        ...prev,
        dnaCurrency: prev.dnaCurrency - cost,
        geneLevels: { ...prev.geneLevels, [perkId]: curLvl + 1 },
      };
    });
  };

  const handleAnswerQuiz = (questionId: string, dnaReward: number) => {
    updateSave((prev) => {
      if (prev.answeredQuizIds.includes(questionId)) return prev;
      return {
        ...prev,
        dnaCurrency: prev.dnaCurrency + dnaReward,
        answeredQuizIds: [...prev.answeredQuizIds, questionId],
      };
    });
  };

  const handleReplaySeed = (seedItem: SavedSlugSeed) => {
    setSelectedSpecies(seedItem.species);
    handleStartRun(seedItem.seed, seedItem.species);
  };

  const handleSaveHybridSeed = (hybrid: SavedSlugSeed) => {
    updateSave((prev) => ({
      ...prev,
      reefGallery: [hybrid, ...prev.reefGallery].slice(0, 14),
    }));
  };

  const getSpectrumData = useCallback((target: Uint8Array) => {
    engineRef.current?.getSpectrumData(target);
  }, []);

  const t = TRANSLATIONS[saveData.settings.language];
  const showHud =
    hud &&
    (kioskActive || screen === 'PLAYING' || screen === 'PAUSED' || screen === 'EVOLUTION_DRAFT');

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030b16]">
      {/* WebGL2 Unified Caustic, HDR Bloom & Volumetric Compositor Layer */}
      <canvas ref={glCanvasRef} className="fixed inset-0 w-full h-full block" />
      {/* High-DPI 2D Simulation & Morphology Source/Fallback Layer */}
      <canvas ref={canvas2dRef} className="fixed inset-0 w-full h-full block" />
      {/* Three.js 3D First-Person Organism Eye Perspective Layer (Press V) */}
      <canvas ref={canvas3dRef} className="fixed inset-0 w-full h-full block" style={{ display: 'none' }} />

      {screen === 'TITLE_MENU' && !kioskActive && (
        <TitleScreen
          saveData={saveData}
          language={saveData.settings.language}
          selectedSpecies={selectedSpecies}
          selectedDifficulty={selectedDifficulty}
          selectedMode={selectedMode}
          sharedSeedInfo={sharedSeedInfo}
          onClearSharedSeed={() => {
            setSharedSeedInfo(null);
            if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
          }}
          onSelectSpecies={setSelectedSpecies}
          onSelectDifficulty={setSelectedDifficulty}
          onSelectMode={setSelectedMode}
          onSelectPalette={handleSelectPalette}
          onSelectStarterPart={handleSelectStarterPart}
          onToggleAscension={handleToggleAscension}
          onStartRun={() => handleStartRun()}
          onDiveSanctuary={handleDiveSanctuary}
          onStartKioskMode={handleStartKioskMode}
          onOpenCodex={() => setShowCodex(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {showHud && hud && (
        <GameHUD
          hud={hud}
          mode={selectedMode}
          language={saveData.settings.language}
          paused={screen === 'PAUSED'}
          muted={saveData.settings.muted}
          rovTelemetry={saveData.settings.rovTelemetry}
          minimalHud={saveData.settings.minimalHud}
          slingshotTouch={saveData.settings.slingshotTouch}
          onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
          onToggleSlotLock={(idx) => engineRef.current?.toggleSlotLock(idx)}
          onOverdrive={() => engineRef.current?.triggerOverdrive()}
          onSiphon={() => engineRef.current?.triggerSiphonBeam()}
          onChimera={() => engineRef.current?.triggerChimeraUltimate()}
          onDash={() => engineRef.current?.triggerDash()}
          onSmartSpecial={() => engineRef.current?.triggerSmartSpecialAction()}
          onToggleResearchMode={() => {
            const next = !saveData.settings.researchMode;
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, researchMode: next },
            }));
            engineRef.current?.setResearchMode(next);
          }}
          onToggleAutoFire={() => {
            const next = !saveData.settings.autoFire;
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, autoFire: next },
            }));
            engineRef.current?.toggleAutoFire();
          }}
          onToggleAutoEvolve={() => {
            const next = !saveData.settings.autoEvolve;
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, autoEvolve: next },
            }));
            engineRef.current?.toggleAutoEvolve();
          }}
          onToggle3D={() => engineRef.current?.toggle3DView()}
          onToggleLatch={() => engineRef.current?.tryToggleLatch()}
          onToggleChemo={() => engineRef.current?.setChemoOverlay(!hud.chemoOverlay)}
          onToggleFluorometer={() => engineRef.current?.setFluorometerActive(!hud.fluorometerActive)}
          onToggleQuadrat={() => engineRef.current?.setQuadratMode(!hud.quadratMode)}
          onSetChemistry={(ph, ox) => engineRef.current?.setWaterChemistry(ph, ox)}
          onSetAperture={(val) => engineRef.current?.setApertureBlur(val)}
          onPauseToggle={() => {
            if (screen === 'PLAYING') {
              engineRef.current?.setPaused(true);
              setScreen('PAUSED');
            } else if (screen === 'PAUSED') {
              engineRef.current?.setPaused(false);
              setScreen('PLAYING');
            }
          }}
          onPhotoModeToggle={() => engineRef.current?.togglePhotoMode()}
          onSetOpticalFilter={(mode: OpticalFilterMode) => engineRef.current?.setOpticalFilter(mode)}
          onSetTimeScale={(scale: number) => engineRef.current?.setTimeScale(scale)}
          onCaptureComposite={handleCaptureComposite}
          onExitKioskMode={handleExitKioskMode}
          getSpectrumData={getSpectrumData}
          onOpenSettings={() => setShowSettings(true)}
          onToggleMute={() =>
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, muted: !prev.settings.muted },
            }))
          }
          onMainMenu={() => {
            setKioskActive(false);
            setScreen('TITLE_MENU');
            engineRef.current?.startDemo();
          }}
          onLabSpawnPrey={(id, shiny) => engineRef.current?.labSpawnPrey(id, shiny)}
          onLabSpawnBoss={(kind) => engineRef.current?.labSpawnBoss(kind)}
          onTouchMove={(x, y, a) => engineRef.current?.setTouchMove(x, y, a)}
          onTouchAim={(x, y, a) => engineRef.current?.setTouchAim(x, y, a)}
        />
      )}

      {screen === 'EVOLUTION_DRAFT' && hud && (
        <EvolutionModal
          choices={draftChoices}
          level={hud.level}
          growthStage={hud.growthStage}
          evolvedParts={hud.evolvedParts}
          colors={hud.colors}
          dietMorph={hud.dietMorph}
          title={t.evolutionDraft}
          subtitle={t.chooseMutation}
          onSelect={(upgradeId) => {
            engineRef.current?.applyEvolutionUpgrade(upgradeId);
            setScreen('PLAYING');
          }}
          onReroll={() => {
            const next = engineRef.current?.rerollEvolutionChoices();
            if (next) setDraftChoices(next);
          }}
          onAutoPickBest={() => {
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, autoEvolve: true },
            }));
            engineRef.current?.autoPickAndEnableAutoEvolve(draftChoices);
            setScreen('PLAYING');
          }}
        />
      )}

      {screen === 'GAME_OVER' && gameOverInfo && hud && (
        <GameOverModal
          stats={gameOverInfo.stats}
          seed={gameOverInfo.seed}
          speciesId={hud.speciesId}
          colors={hud.colors}
          slots={hud.slots}
          evolvedParts={hud.evolvedParts}
          growthStage={hud.growthStage}
          highlightFrames={engineRef.current?.getHighlightFrames() ?? []}
          quadratVouchers={hud.quadratVouchers}
          shannonIndex={hud.shannonIndex}
          onQuickRestart={() => handleStartRun()}
          onMainMenu={() => {
            setGameOverInfo(null);
            setScreen('TITLE_MENU');
            engineRef.current?.startDemo();
          }}
          onSaveSeed={(entry) =>
            updateSave((prev) => ({
              ...prev,
              reefGallery: [entry, ...prev.reefGallery].slice(0, 14),
            }))
          }
        />
      )}

      {showCodex && (
        <CodexModal
          saveData={saveData}
          onBuyGenePerk={handleBuyGenePerk}
          onReplaySeed={handleReplaySeed}
          onSaveHybridSeed={handleSaveHybridSeed}
          onAnswerQuiz={handleAnswerQuiz}
          onClose={() => setShowCodex(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={saveData.settings}
          saveData={saveData}
          onUpdateSettings={handleUpdateSettings}
          onImportSave={(data) => updateSave(() => data)}
          onClose={() => setShowSettings(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
