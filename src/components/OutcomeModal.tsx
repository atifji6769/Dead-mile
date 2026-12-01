import React from 'react';
import type { HudSnapshot } from '../game/core/types';

interface OutcomeModalProps {
  outcome: 'victory' | 'defeat';
  summary: NonNullable<HudSnapshot['endSummary']>;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  outcome,
  summary,
  onPlayAgain,
  onMainMenu,
}) => {
  const isVictory = outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b0e]/85 p-4">
      <div className="w-full max-w-md bg-[#12161b] border border-[#2f3642] rounded-md p-6 shadow-2xl">
        <div
          className={`text-xs font-mono-num uppercase tracking-wider mb-1 ${
            isVictory ? 'text-[#4ade80]' : 'text-[#ef4444]'
          }`}
        >
          {isVictory ? 'Checkpoint Reached' : 'Survivor Down'}
        </div>
        <h2 className="font-display font-bold text-3xl text-[#f3efe6] uppercase tracking-wide mb-2">
          {isVictory ? 'Dead Mile Cleared' : 'Lost on Highway 9'}
        </h2>
        <p className="text-sm text-[#9ea3ab] mb-5">{summary.cause}</p>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-[#171b22] border border-[#252b35] rounded p-3">
            <div className="text-[11px] text-[#8f959f] uppercase">Score · Best</div>
            <div className="font-mono-num text-lg font-bold text-[#f59e0b]">
              {summary.score} · {summary.bestScore}
            </div>
          </div>
          <div className="bg-[#171b22] border border-[#252b35] rounded p-3">
            <div className="text-[11px] text-[#8f959f] uppercase">Clear Time</div>
            <div className="font-mono-num text-lg font-bold text-[#f3efe6]">
              {summary.elapsedSeconds}s
            </div>
          </div>
          <div className="bg-[#171b22] border border-[#252b35] rounded p-3">
            <div className="text-[11px] text-[#8f959f] uppercase">Infected Defeated</div>
            <div className="font-mono-num text-lg font-bold text-[#f3efe6]">
              {summary.zombiesEliminated}
            </div>
          </div>
          <div className="bg-[#171b22] border border-[#252b35] rounded p-3">
            <div className="text-[11px] text-[#8f959f] uppercase">Containers Looted</div>
            <div className="font-mono-num text-lg font-bold text-[#f3efe6]">
              {summary.lootCollected}
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 bg-[#d97706] hover:bg-[#ea8c1b] text-[#0d0f12] font-display font-bold uppercase tracking-wider rounded cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex-1 py-2.5 bg-[#191e26] hover:bg-[#232a35] border border-[#2d3440] text-sm font-medium text-[#e8e6e1] rounded cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
