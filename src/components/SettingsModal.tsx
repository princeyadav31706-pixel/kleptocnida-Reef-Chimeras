import React, { useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { exportSaveString, importSaveString } from '../game/storage';
import type { LanguageCode, PersistentSaveData, QualityLevel, SettingsConfig } from '../game/types';

interface SettingsModalProps {
  settings: SettingsConfig;
  saveData: PersistentSaveData;
  onUpdateSettings: (next: SettingsConfig) => void;
  onImportSave: (data: PersistentSaveData) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  saveData,
  onUpdateSettings,
  onImportSave,
  onClose,
}) => {
  const [saveCode, setSaveCode] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const update = (patch: Partial<SettingsConfig>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  const handleExport = () => {
    const code = exportSaveString(saveData);
    setSaveCode(code);
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      setImportMsg('Save code copied to clipboard.');
    }
  };

  const handleImport = () => {
    const parsed = importSaveString(saveCode);
    if (!parsed) {
      setImportMsg('Invalid save code.');
      return;
    }
    onImportSave(parsed);
    setImportMsg('Save data imported successfully.');
  };

  const handleDownloadHtml = async () => {
    let htmlText = '';
    try {
      const res = await fetch('/kleptocnida-github.html', { cache: 'no-store' });
      if (res.ok) {
        const text = await res.text();
        if (text.length > 500_000 && !text.includes('src="/src/main.tsx"')) {
          htmlText = text;
        }
      }
    } catch {
      // Fallback to current standalone DOM clone
    }
    if (!htmlText) {
      const clone = document.documentElement.cloneNode(true) as HTMLElement;
      const rootEl = clone.querySelector('#root');
      if (rootEl) rootEl.innerHTML = '';
      htmlText = '<!doctype html>\n' + clone.outerHTML;
    }
    const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setImportMsg('Downloaded standalone index.html for GitHub!');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#071320] p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-100">Simulation Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Audio */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Audio & Adaptive Soundtrack</h3>
              <button
                onClick={() => update({ muted: !settings.muted })}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                {settings.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
                {settings.muted ? 'Muted' : 'Audio On'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="text-xs text-slate-400 space-y-1.5">
                <span className="flex justify-between">
                  <span>Master</span>
                  <span className="font-mono-tabular text-slate-200">{Math.round(settings.masterVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => update({ masterVolume: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="text-xs text-slate-400 space-y-1.5">
                <span className="flex justify-between">
                  <span>Music</span>
                  <span className="font-mono-tabular text-slate-200">{Math.round(settings.musicVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => update({ musicVolume: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="text-xs text-slate-400 space-y-1.5">
                <span className="flex justify-between">
                  <span>SFX</span>
                  <span className="font-mono-tabular text-slate-200">{Math.round(settings.sfxVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => update({ sfxVolume: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>
          </section>

          {/* Controls, 3D Organism View & Accessibility */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-800 pt-5">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Movement Input (2D)</label>
                <select
                  value={settings.movementMode}
                  onChange={(e) => update({ movementMode: e.target.value as SettingsConfig['movementMode'] })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="wasd">WASD Keys</option>
                  <option value="arrows">Arrow Keys</option>
                  <option value="mouse_follow">Mouse Cursor Follow</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Language</label>
                <select
                  value={settings.language}
                  onChange={(e) => update({ language: e.target.value as LanguageCode })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="es">Español (Spanish)</option>
                  <option value="ja">日本語 (Japanese)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Graphics Quality</label>
                <select
                  value={settings.quality}
                  onChange={(e) => update({ quality: e.target.value as QualityLevel })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="ultra">Ultra (Full WebGL2 + HDR Bloom)</option>
                  <option value="high">High (Balanced 60-120fps)</option>
                  <option value="battery">Battery Saver</option>
                </select>
              </div>
              <label className="block text-xs text-slate-300 space-y-1.5">
                <span className="flex justify-between">
                  <span>3D Eye Camera Sensitivity (V)</span>
                  <span className="font-mono-tabular text-cyan-300">{settings.cameraSensitivity3D.toFixed(1)}x</span>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.cameraSensitivity3D}
                  onChange={(e) => update({ cameraSensitivity3D: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Invert 3D Eye Pitch</span>
                <input
                  type="checkbox"
                  checked={settings.invertPitch3D}
                  onChange={(e) => update({ invertPitch3D: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>One-Hand .io Mouse Steer &amp; Sprint</span>
                <input
                  type="checkbox"
                  checked={settings.oneHandIoMode}
                  onChange={(e) => update({ oneHandIoMode: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Pull-to-Slingshot Touch Dash</span>
                <input
                  type="checkbox"
                  checked={settings.slingshotTouch}
                  onChange={(e) => update({ slingshotTouch: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Auto-Fire Primary</span>
                <input
                  type="checkbox"
                  checked={settings.autoFire}
                  onChange={(e) => update({ autoFire: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Smart Auto-Aim Assist</span>
                <input
                  type="checkbox"
                  checked={settings.autoAim}
                  onChange={(e) => update({ autoAim: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Auto-Evolve Best Mutation (No Pause)</span>
                <input
                  type="checkbox"
                  checked={settings.autoEvolve}
                  onChange={(e) => update({ autoEvolve: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Colorblind High-Contrast Outlines</span>
                <input
                  type="checkbox"
                  checked={settings.colorblindMode}
                  onChange={(e) => update({ colorblindMode: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Reduced Motion & Screen Shake</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => update({ reducedMotion: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Local 2P Co-op (Arrow Keys)</span>
                <input
                  type="checkbox"
                  checked={settings.coopEnabled}
                  onChange={(e) => update({ coopEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Research Mode (Science Lab &amp; Telemetry)</span>
                <input
                  type="checkbox"
                  checked={settings.researchMode}
                  onChange={(e) => update({ researchMode: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>ROV Oceanographic Telemetry</span>
                <input
                  type="checkbox"
                  checked={settings.rovTelemetry}
                  onChange={(e) => update({ rovTelemetry: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Fluid Velocity Vectors</span>
                <input
                  type="checkbox"
                  checked={settings.showFluidVectors}
                  onChange={(e) => update({ showFluidVectors: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between text-sm text-slate-300">
                <span>Minimal Diegetic HUD</span>
                <input
                  type="checkbox"
                  checked={settings.minimalHud}
                  onChange={(e) => update({ minimalHud: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            </div>
          </section>

          {/* Cloud-portable Save Export / Import */}
          <section className="border-t border-slate-800 pt-5 space-y-2">
            <h3 className="text-sm font-semibold text-slate-200">Portable Save Backup</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={saveCode}
                onChange={(e) => setSaveCode(e.target.value)}
                placeholder="Paste save code here to restore..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono-tabular text-slate-200"
              />
              <button
                onClick={handleExport}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                Export Code
              </button>
              <button
                onClick={handleImport}
                className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
              >
                Import
              </button>
            </div>
            {importMsg && <p className="text-xs text-cyan-300">{importMsg}</p>}
          </section>

          {/* Single-File HTML Export for GitHub Pages */}
          <section className="border-t border-slate-800 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-200">Standalone GitHub HTML Export</h3>
              <p className="text-xs text-slate-400">Downloads a self-contained index.html ready to upload directly to GitHub Pages.</p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadHtml()}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              Download index.html
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
