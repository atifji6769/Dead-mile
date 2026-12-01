import React from 'react';
import { X } from 'lucide-react';
import type { GameSettings, GraphicsQuality } from '../game/core/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetSave,
  onClose,
}) => {
  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0e]/82 p-4">
      <div className="w-full max-w-md bg-[#12161b] border border-[#2f3642] rounded-md p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-[#232832]">
          <h2 className="font-display font-bold text-xl text-[#f3efe6] uppercase tracking-wide">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 rounded bg-[#1b2028] hover:bg-[#252c36] flex items-center justify-center text-[#c7c5be] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5 text-sm">
          <div>
            <div className="text-xs font-medium text-[#b8b5ad] mb-2">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q })}
                  className={`py-2 rounded text-xs uppercase font-medium border cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                      : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-[#e8e6e1] font-medium">Night Atmosphere</div>
              <div className="text-xs text-[#8f959f]">Darker fog with strong headlight beams</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...settings, nightMode: !settings.nightMode })}
              className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                settings.nightMode
                  ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12]'
                  : 'bg-[#171b21] border-[#2c323d] text-[#c7c5be]'
              }`}
            >
              {settings.nightMode ? 'Night' : 'Overcast'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#b8b5ad]">Master Volume</span>
              <span className="font-mono-num text-[#f59e0b]">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChange({ ...settings, masterVolume: Number(e.target.value) })}
              className="w-full accent-[#d97706]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#b8b5ad]">Camera Sensitivity</span>
              <span className="font-mono-num text-[#f59e0b]">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: Number(e.target.value) })}
              className="w-full accent-[#d97706]"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-[#b8b5ad] mb-2">Touch Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChange({ ...settings, showMobileControls: m })}
                  className={`py-1.5 rounded text-xs uppercase font-medium border cursor-pointer ${
                    settings.showMobileControls === m
                      ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                      : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#232832] flex items-center justify-between">
            <button
              type="button"
              onClick={onResetSave}
              className="text-xs text-[#ef4444] hover:underline cursor-pointer"
            >
              Reset Saved Progress
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#1b2028] hover:bg-[#262d38] border border-[#323842] rounded text-xs font-medium text-[#f3efe6] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
