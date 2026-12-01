import React from 'react';
import { Play, Settings, User, Wrench } from 'lucide-react';

interface TitleScreenProps {
  bestScore: number;
  missionsCompleted: number;
  onPlay: () => void;
  onOpenCharacter: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestScore,
  missionsCompleted,
  onPlay,
  onOpenCharacter,
  onOpenGarage,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Left-third contrast scrim over live 3D highway scene */}
      <div
        className="absolute inset-y-0 left-0 w-full md:w-[540px]"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,13,16,0.92) 0%, rgba(11,13,16,0.72) 68%, rgba(11,13,16,0) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col justify-center flex-1 px-8 md:px-14 max-w-md pointer-events-auto">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="mb-3">
          <svg
            viewBox="0 0 360 88"
            className="w-72 md:w-84 h-auto"
            role="img"
            aria-label="DEAD MILE"
          >
            <path
              d="M4 12 L344 12 L354 22 L354 76 L14 76 L4 66 Z"
              fill="#15181d"
              stroke="#d97706"
              strokeWidth="2.5"
            />
            <path d="M12 18 L348 18" stroke="#3f4650" strokeWidth="1" />
            <path d="M12 70 L348 70" stroke="#3f4650" strokeWidth="1" />
            <text
              x="24"
              y="58"
              fill="#f3efe6"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="5"
            >
              DEAD MILE
            </text>
            <rect x="296" y="26" width="40" height="36" fill="#d97706" />
            <text
              x="316"
              y="51"
              textAnchor="middle"
              fill="#0f1216"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
              fontSize="18"
            >
              09
            </text>
          </svg>
        </div>

        <p className="text-sm md:text-base text-[#b8b5ad] leading-relaxed mb-6">
          Drive Highway 9, scavenge supplies at Red Rock Fuel, fight through the infected, and reach the evacuation checkpoint.
        </p>

        {bestScore > 0 && (
          <div className="flex items-center gap-4 text-xs text-[#9ea3ab] font-mono-num mb-6">
            <span>Best Score: {bestScore}</span>
            <span aria-hidden="true">·</span>
            <span>Runs Cleared: {missionsCompleted}</span>
          </div>
        )}

        <div className="flex flex-col gap-3 w-full max-w-xs">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="flex items-center justify-center gap-3 px-6 py-3.5 bg-[#d97706] hover:bg-[#ea8c1b] text-[#0d0f12] font-display font-bold text-lg tracking-wider uppercase rounded transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenCharacter}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#181c22] hover:bg-[#222831] text-[#e8e6e1] border border-[#323842] text-sm font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <User className="w-4 h-4 text-[#d97706]" />
              <span>Character</span>
            </button>

            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#181c22] hover:bg-[#222831] text-[#e8e6e1] border border-[#323842] text-sm font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-[#d97706]" />
              <span>Garage</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#13161b] hover:bg-[#1b2028] text-[#c7c5be] border border-[#282d35] text-sm font-medium rounded transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Single flat bottom control hint */}
      <div className="relative z-10 px-8 md:px-14 pb-5 text-xs text-[#9a9ea6] font-mono-num">
        WASD Move or Drive · Mouse Drag Aim &amp; Fire · E Enter or Loot · V Switch Camera · R Reload · Esc Pause
      </div>
    </div>
  );
};
