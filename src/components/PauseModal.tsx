import React, { useState } from 'react';

interface PauseModalProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenSettings,
  onRestart,
  onMainMenu,
}) => {
  const [showControls, setShowControls] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b0e]/80 p-4">
      <div className="w-full max-w-sm bg-[#12161b] border border-[#2f3642] rounded-md p-6 shadow-2xl">
        <h2 className="font-display font-bold text-2xl text-[#f3efe6] uppercase tracking-wider mb-1">
          Paused
        </h2>
        <p className="text-xs text-[#9ea3ab] mb-5">Highway 9 survival run suspended</p>

        {showControls ? (
          <div className="space-y-2 text-xs text-[#d6d3cb] mb-5 bg-[#171b22] border border-[#262c36] rounded p-3.5 font-mono-num">
            <div className="flex justify-between"><span>Move / Drive</span><span className="text-[#f59e0b]">WASD / Arrows</span></div>
            <div className="flex justify-between"><span>Aim &amp; Look</span><span className="text-[#f59e0b]">Mouse Drag / Right Click</span></div>
            <div className="flex justify-between"><span>Fire / Melee / Turret</span><span className="text-[#f59e0b]">Left Click or F</span></div>
            <div className="flex justify-between"><span>Reload Weapon</span><span className="text-[#f59e0b]">R</span></div>
            <div className="flex justify-between"><span>Enter / Exit / Loot</span><span className="text-[#f59e0b]">E</span></div>
            <div className="flex justify-between"><span>Switch 1st / 3rd Cam</span><span className="text-[#f59e0b]">V</span></div>
            <div className="flex justify-between"><span>Select Weapons</span><span className="text-[#f59e0b]">1 · 2 · 3</span></div>
            <div className="flex justify-between"><span>Brake / Jump</span><span className="text-[#f59e0b]">Space</span></div>
            <div className="flex justify-between"><span>Headlights / Medkit</span><span className="text-[#f59e0b]">L / H</span></div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 bg-[#d97706] hover:bg-[#ea8c1b] text-[#0d0f12] font-display font-bold uppercase tracking-wider rounded cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className="w-full py-2.5 bg-[#191e26] hover:bg-[#232a35] border border-[#2d3440] text-sm font-medium text-[#e8e6e1] rounded cursor-pointer"
          >
            {showControls ? 'Hide Controls' : 'Controls'}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 bg-[#191e26] hover:bg-[#232a35] border border-[#2d3440] text-sm font-medium text-[#e8e6e1] rounded cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#191e26] hover:bg-[#232a35] border border-[#2d3440] text-sm font-medium text-[#e8e6e1] rounded cursor-pointer"
          >
            Restart Run
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 bg-[#13161b] hover:bg-[#1c2128] border border-[#272c35] text-sm font-medium text-[#b8b5ad] rounded cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
