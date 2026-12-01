import React, { useState } from 'react';
import { ArrowLeft, RotateCw } from 'lucide-react';
import {
  MOUNTED_WEAPON_CONFIGS,
  UPGRADE_COSTS,
  UPGRADE_LABELS,
  VEHICLE_PAINTS,
} from '../game/core/config';
import type {
  ArmorStyle,
  MountedWeaponId,
  VehicleCustomisation,
  VehicleUpgrades,
  WheelStyle,
} from '../game/core/types';

interface GarageModalProps {
  vehicle: VehicleCustomisation;
  upgrades: VehicleUpgrades;
  money: number;
  onChangeVehicle: (next: VehicleCustomisation) => void;
  onBuyUpgrade: (key: keyof VehicleUpgrades) => void;
  onOrbit: (deltaYaw: number) => void;
  onBack: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  vehicle,
  upgrades,
  money,
  onChangeVehicle,
  onBuyUpgrade,
  onOrbit,
  onBack,
}) => {
  const [tab, setTab] = useState<'cosmetics' | 'upgrades'>('cosmetics');

  const wheels: { id: WheelStyle; label: string }[] = [
    { id: 'standard', label: 'Highway' },
    { id: 'offroad', label: 'Off-Road' },
    { id: 'armored', label: 'Armored' },
  ];
  const armors: { id: ArmorStyle; label: string }[] = [
    { id: 'none', label: 'Stock' },
    { id: 'bullbar', label: 'Bullbar' },
    { id: 'cage', label: 'Full Cage' },
  ];
  const turrets: MountedWeaponId[] = ['mg_light', 'mg_heavy', 'mg_twin'];
  const upgradeKeys: (keyof VehicleUpgrades)[] = [
    'engineLevel',
    'armorLevel',
    'fuelLevel',
    'handlingLevel',
    'weaponLevel',
  ];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex items-stretch">
      <div className="pointer-events-auto w-full max-w-sm bg-[#0f1216]/94 border-r border-[#2a303a] p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#232832]">
            <div>
              <h2 className="font-display font-bold text-xl text-[#f3efe6] uppercase tracking-wide">
                Vehicle Garage
              </h2>
              <p className="text-xs text-[#f59e0b] font-mono-num">Available Funds: ${money}</p>
            </div>
            <button
              type="button"
              onClick={() => onOrbit(0.65)}
              aria-label="Rotate Vehicle"
              className="w-9 h-9 rounded bg-[#1a1f26] hover:bg-[#252c36] flex items-center justify-center text-[#e8e6e1] cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Tab Bar */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#161a20] rounded mb-5">
            <button
              type="button"
              onClick={() => setTab('cosmetics')}
              className={`py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                tab === 'cosmetics'
                  ? 'bg-[#d97706] text-[#0d0f12] font-bold'
                  : 'text-[#b8b5ad] hover:text-white'
              }`}
            >
              Appearance &amp; Turret
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                tab === 'upgrades'
                  ? 'bg-[#d97706] text-[#0d0f12] font-bold'
                  : 'text-[#b8b5ad] hover:text-white'
              }`}
            >
              Upgrades
            </button>
          </div>

          {tab === 'cosmetics' ? (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-medium text-[#b8b5ad] mb-2">Body Paint</div>
                <div className="flex items-center gap-2.5">
                  {VEHICLE_PAINTS.map((p) => (
                    <button
                      key={p.hex}
                      type="button"
                      aria-label={`Paint ${p.name}`}
                      onClick={() => onChangeVehicle({ ...vehicle, paintColor: p.hex })}
                      className={`w-8 h-8 rounded border-2 cursor-pointer ${
                        vehicle.paintColor === p.hex ? 'border-[#fbbf24]' : 'border-[#2f3642]'
                      }`}
                      style={{ backgroundColor: p.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#b8b5ad] mb-2">Wheels &amp; Tyres</div>
                <div className="grid grid-cols-3 gap-2">
                  {wheels.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onChangeVehicle({ ...vehicle, wheelStyle: w.id })}
                      className={`px-2 py-2 rounded text-xs font-medium border cursor-pointer transition-colors ${
                        vehicle.wheelStyle === w.id
                          ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                          : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1] hover:bg-[#212730]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#b8b5ad] mb-2">Armour Kit</div>
                <div className="grid grid-cols-3 gap-2">
                  {armors.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onChangeVehicle({ ...vehicle, armorStyle: a.id })}
                      className={`px-2 py-2 rounded text-xs font-medium border cursor-pointer transition-colors ${
                        vehicle.armorStyle === a.id
                          ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                          : 'bg-[#171b21] border-[#2c323d] text-[#e8e6e1] hover:bg-[#212730]'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#b8b5ad] mb-2">Mounted Weapon</div>
                <div className="space-y-2">
                  {turrets.map((tid) => {
                    const cfg = MOUNTED_WEAPON_CONFIGS[tid];
                    const selected = vehicle.mountedWeapon === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => onChangeVehicle({ ...vehicle, mountedWeapon: tid })}
                        className={`w-full text-left px-3 py-2 rounded border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#d97706]/18 border-[#d97706] text-[#f3efe6]'
                            : 'bg-[#171b21] border-[#2c323d] text-[#c7c5be] hover:bg-[#20262f]'
                        }`}
                      >
                        <div className="text-xs font-bold">{cfg.name}</div>
                        <div className="text-[11px] text-[#9ea3ab] font-mono-num">
                          DMG {cfg.damage} · Range {cfg.range}m · Barrels {cfg.barrelCount}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {upgradeKeys.map((key) => {
                const lvl = upgrades[key];
                const maxed = lvl >= 3;
                const cost = maxed ? 0 : UPGRADE_COSTS[key][lvl - 1];
                const info = UPGRADE_LABELS[key];
                return (
                  <div
                    key={key}
                    className="bg-[#161a20] border border-[#282e38] rounded p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#f3efe6]">
                        {info.name} <span className="text-[#f59e0b] font-mono-num">Lv {lvl}/3</span>
                      </div>
                      <div className="text-[11px] text-[#9ea3ab]">{info.benefit}</div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || money < cost}
                      onClick={() => onBuyUpgrade(key)}
                      className="px-3 py-1.5 rounded bg-[#d97706] hover:bg-[#ea8c1b] disabled:bg-[#232832] disabled:text-[#6f7682] text-[#0d0f12] text-xs font-mono-num font-bold cursor-pointer shrink-0"
                    >
                      {maxed ? 'MAX' : `$${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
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
