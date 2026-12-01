import React from 'react';
import { ArrowLeft, RotateCw } from 'lucide-react';
import { OUTFIT_COLORS } from '../game/core/config';
import type {
  BackpackStyle,
  CharacterCustomisation,
  HeadwearStyle,
  OutfitStyle,
} from '../game/core/types';

interface CharacterModalProps {
  character: CharacterCustomisation;
  onChange: (next: CharacterCustomisation) => void;
  onOrbit: (deltaYaw: number) => void;
  onBack: () => void;
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  character,
  onChange,
  onOrbit,
  onBack,
}) => {
  const outfits: { id: OutfitStyle; label: string }[] = [
    { id: 'jacket', label: 'Field Jacket' },
    { id: 'vest', label: 'Tactical Vest' },
    { id: 'hoodie', label: 'Hoodie' },
  ];
  const headwears: { id: HeadwearStyle; label: string }[] = [
    { id: 'none', label: 'None' },
    { id: 'cap', label: 'Patrol Cap' },
    { id: 'beanie', label: 'Knit Beanie' },
    { id: 'helmet', label: 'Riot Helmet' },
  ];
  const backpacks: { id: BackpackStyle; label: string }[] = [
    { id: 'tactical', label: 'Tactical Pack' },
    { id: 'hiking', label: 'Expedition' },
    { id: 'compact', label: 'Compact Sling' },
  ];
  const packColors = ['#5c4d3c', '#2d333b', '#4d5d44', '#69362b'];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex items-stretch">
      <div className="pointer-events-auto w-full max-w-sm bg-[#0f1216]/94 border-r border-[#2a303a] p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#232832]">
            <div>
              <h2 className="font-display font-bold text-xl text-[#f3efe6] uppercase tracking-wide">
                Survivor Gear
              </h2>
              <p className="text-xs text-[#9ea3ab]">Drag on the 3D view to inspect</p>
            </div>
            <button
              type="button"
              onClick={() => onOrbit(0.65)}
              aria-label="Rotate Survivor"
              className="w-9 h-9 rounded bg-[#1a1f26] hover:bg-[#252c36] flex items-center justify-center text-[#e8e6e1] cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-5">
            <div>
              <div className="text-xs font-medium text-[#b8b5ad] mb-2">Outfit</div>
              <div className="grid grid-cols-3 gap-2">
                {outfits.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onChange({ ...character, outfit: o.id })}
                    className={`px-2.5 py-2 rounded text-xs font-medium border cursor-pointer transition-colors ${
                      character.outfit === o.id
                        ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                        : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1] hover:bg-[#212730]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#b8b5ad] mb-2">Outfit Colour</div>
              <div className="flex items-center gap-2.5">
                {OUTFIT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={`Outfit color ${c.name}`}
                    onClick={() => onChange({ ...character, outfitColor: c.hex })}
                    className={`w-8 h-8 rounded border-2 cursor-pointer ${
                      character.outfitColor === c.hex ? 'border-[#fbbf24]' : 'border-[#2f3642]'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#b8b5ad] mb-2">Headwear</div>
              <div className="grid grid-cols-2 gap-2">
                {headwears.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onChange({ ...character, headwear: h.id })}
                    className={`px-3 py-2 rounded text-xs font-medium border cursor-pointer transition-colors ${
                      character.headwear === h.id
                        ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                        : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1] hover:bg-[#212730]'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#b8b5ad] mb-2">Backpack</div>
              <div className="grid grid-cols-3 gap-2">
                {backpacks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChange({ ...character, backpack: b.id })}
                    className={`px-2 py-2 rounded text-xs font-medium border cursor-pointer transition-colors ${
                      character.backpack === b.id
                        ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                        : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1] hover:bg-[#212730]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#b8b5ad] mb-2">Pack Finish</div>
              <div className="flex items-center gap-2.5">
                {packColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Pack color ${hex}`}
                    onClick={() => onChange({ ...character, packColor: hex })}
                    className={`w-8 h-8 rounded border-2 cursor-pointer ${
                      character.packColor === hex ? 'border-[#fbbf24]' : 'border-[#2f3642]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="mt-6 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1b2028] hover:bg-[#252c37] border border-[#323842] rounded text-sm font-medium text-[#f3efe6] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Save &amp; Return</span>
        </button>
      </div>
    </div>
  );
};
