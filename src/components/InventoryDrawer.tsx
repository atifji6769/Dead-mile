import React from 'react';
import { X } from 'lucide-react';
import type { InventoryState } from '../game/core/types';

interface InventoryDrawerProps {
  inventory: InventoryState;
  money: number;
  inVehicle: boolean;
  onUseMedkit: () => void;
  onRefuelTruck: () => void;
  onRepairTruck: () => void;
  onClose: () => void;
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  inventory,
  money,
  inVehicle,
  onUseMedkit,
  onRefuelTruck,
  onRepairTruck,
  onClose,
}) => {
  const slots = [
    { label: '9mm Pistol Ammo', count: inventory.pistolAmmo, unit: 'rds', cat: 'Ammunition' },
    { label: '7.62mm Rifle Ammo', count: inventory.rifleAmmo, unit: 'rds', cat: 'Ammunition' },
    { label: 'Turret Belt Ammo', count: inventory.turretAmmo, unit: 'rds', cat: 'Vehicle Ammo' },
    { label: 'Fuel Canisters', count: inventory.fuelCans, unit: 'cans', cat: 'Fuel', action: onRefuelTruck, actionLabel: 'Refuel' },
    { label: 'Repair Kits', count: inventory.repairKits, unit: 'kits', cat: 'Repair', action: onRepairTruck, actionLabel: 'Repair' },
    { label: 'Field Medkits', count: inventory.medkits, unit: 'kits', cat: 'Supplies', action: onUseMedkit, actionLabel: 'Heal' },
    { label: 'Salvage Scrap', count: inventory.scrapMaterials, unit: 'pcs', cat: 'Materials' },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b0e]/75 p-4">
      <div className="w-full max-w-md bg-[#12161b] border border-[#2f3642] rounded-md p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#242a34]">
          <div>
            <h2 className="font-display font-bold text-lg text-[#f3efe6] uppercase tracking-wide">
              Survivor Pack
            </h2>
            <p className="text-xs text-[#9ea3ab] font-mono-num">
              Currency: ${money} · {inVehicle ? 'In Vehicle' : 'On Foot'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="w-9 h-9 rounded bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-[#c7c5be] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#1f252e]">
          {slots.map((slot) => (
            <div key={slot.label} className="flex items-center justify-between py-2.5 gap-3">
              <div>
                <div className="text-sm font-medium text-[#e8e6e1]">{slot.label}</div>
                <div className="text-xs text-[#8f959f]">{slot.cat}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-sm font-bold text-[#f59e0b]">
                  {slot.count} {slot.unit}
                </span>
                {slot.action && (
                  <button
                    type="button"
                    disabled={slot.count <= 0}
                    onClick={slot.action}
                    className="px-2.5 py-1 rounded bg-[#222831] hover:bg-[#d97706] hover:text-[#0d0f12] disabled:opacity-35 text-xs font-medium text-[#e8e6e1] transition-colors cursor-pointer"
                  >
                    {slot.actionLabel}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
