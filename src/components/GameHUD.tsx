import React from 'react';
import {
  Backpack,
  Camera,
  Fuel,
  Heart,
  Lightbulb,
  Pause,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { MOUNTED_WEAPON_CONFIGS, WEAPON_CONFIGS } from '../game/core/config';
import type { HudSnapshot, MountedWeaponId, WeaponId } from '../game/core/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  mountedWeaponId: MountedWeaponId;
  showTouch?: boolean;
  onToggleCamera: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleInventory: () => void;
  onSelectWeapon: (w: WeaponId) => void;
  onInteract: () => void;
  onUseMedkit: () => void;
  onRefuelTruck: () => void;
  onRepairTruck: () => void;
  onToggleHeadlights: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  mountedWeaponId,
  showTouch = false,
  onToggleCamera,
  onTogglePause,
  onToggleMute,
  onToggleInventory,
  onSelectWeapon,
  onInteract,
  onUseMedkit,
  onRefuelTruck,
  onRepairTruck,
  onToggleHeadlights,
}) => {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.playerHp / hud.playerMaxHp) * 100)));
  const vehHpPct = Math.max(0, Math.min(100, Math.round((hud.vehicleHp / hud.vehicleMaxHp) * 100)));
  const fuelPct = Math.max(0, Math.min(100, Math.round((hud.fuel / hud.maxFuel) * 100)));

  const weaponCfg = WEAPON_CONFIGS[hud.activeWeapon];
  const turretCfg = MOUNTED_WEAPON_CONFIGS[mountedWeaponId];

  const objectiveText =
    hud.objective.stage === 'explore-station'
      ? `Scavenge Red Rock Fuel (${hud.objective.stationLootedCount}/${hud.objective.stationLootTarget}) or push north`
      : hud.objective.stage === 'return-to-truck'
        ? 'Return to your survival truck'
        : `Reach Highway 9 Evacuation (${hud.objective.distanceToExtraction}m)`;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Low-HP / Damage Vignette */}
      {hud.damageFlashTimer > 0 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px 28px rgba(185, 28, 28, 0.55)',
          }}
        />
      )}

      {/* Center Reticle & Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r="1.6" fill="#f3efe6" />
          <line x1="14" y1="3" x2="14" y2="9" stroke="#f3efe6" strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="14" y1="19" x2="14" y2="25" stroke="#f3efe6" strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="3" y1="14" x2="9" y2="14" stroke="#f3efe6" strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="19" y1="14" x2="25" y2="14" stroke="#f3efe6" strokeWidth="1.5" strokeOpacity="0.75" />
          {hud.hitMarkerTimer > 0 && (
            <g stroke="#f59e0b" strokeWidth="2">
              <line x1="6" y1="6" x2="10" y2="10" />
              <line x1="22" y1="6" x2="18" y2="10" />
              <line x1="6" y1="22" x2="10" y2="18" />
              <line x1="22" y1="22" x2="18" y2="18" />
            </g>
          )}
        </svg>
      </div>

      {/* Top Bar Perimeter Clusters */}
      <div className="flex items-start justify-between p-3 sm:p-4 md:p-5 gap-2 sm:gap-4">
        {/* Top-Left: Survivor & Truck Vitals */}
        <div className="pointer-events-auto bg-[#0f1216]/88 border border-[#2a303a] rounded px-3 py-2 sm:px-3.5 sm:py-2.5 w-46 sm:w-60 md:w-68 shadow-lg">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#c5c2ba] font-medium">Survivor HP</span>
            <span className="font-mono-num text-[#f3efe6] font-bold">{hud.playerHp}</span>
          </div>
          <div className="h-2 bg-[#1c2128] rounded-sm overflow-hidden mb-2">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${hpPct}%`,
                backgroundColor: hpPct < 30 ? '#dc2626' : '#d97706',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#c5c2ba] font-medium">Truck Armor · Fuel</span>
            <span className="font-mono-num text-[#9ec5ab]">
              {hud.vehicleHp} · {hud.fuel}L
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            <div className="h-1.5 bg-[#1c2128] rounded-sm overflow-hidden">
              <div className="h-full bg-[#4d8b6f]" style={{ width: `${vehHpPct}%` }} />
            </div>
            <div className="h-1.5 bg-[#1c2128] rounded-sm overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${fuelPct}%`,
                  backgroundColor: fuelPct < 22 ? '#dc2626' : '#eab308',
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1 border-t border-[#222730]">
            <span className="font-mono-num text-[#f59e0b] font-bold">${hud.money}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onUseMedkit}
                disabled={hud.inventory.medkits <= 0 || hud.playerHp >= hud.playerMaxHp}
                title="Use Medkit [H]"
                aria-label={`Use Medkit (${hud.inventory.medkits})`}
                className="px-1.5 py-0.5 rounded bg-[#1b2028] hover:bg-[#262d38] disabled:opacity-35 text-[#e8e6e1] flex items-center gap-1 text-[11px] font-mono-num cursor-pointer"
              >
                <Heart className="w-3 h-3 text-[#dc2626]" />
                <span>{hud.inventory.medkits}</span>
              </button>
              <button
                type="button"
                onClick={onRefuelTruck}
                disabled={hud.inventory.fuelCans <= 0 || hud.fuel >= hud.maxFuel}
                title="Refuel Truck"
                aria-label={`Refuel Truck (${hud.inventory.fuelCans})`}
                className="px-1.5 py-0.5 rounded bg-[#1b2028] hover:bg-[#262d38] disabled:opacity-35 text-[#e8e6e1] flex items-center gap-1 text-[11px] font-mono-num cursor-pointer"
              >
                <Fuel className="w-3 h-3 text-[#eab308]" />
                <span>{hud.inventory.fuelCans}</span>
              </button>
              <button
                type="button"
                onClick={onRepairTruck}
                disabled={hud.inventory.repairKits <= 0 || hud.vehicleHp >= hud.vehicleMaxHp}
                title="Repair Truck"
                aria-label={`Repair Truck (${hud.inventory.repairKits})`}
                className="px-1.5 py-0.5 rounded bg-[#1b2028] hover:bg-[#262d38] disabled:opacity-35 text-[#e8e6e1] flex items-center gap-1 text-[11px] font-mono-num cursor-pointer"
              >
                <Wrench className="w-3 h-3 text-[#60a5fa]" />
                <span>{hud.inventory.repairKits}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Top-Center: Objective Strip */}
        <div className="hidden md:flex flex-col items-center bg-[#0f1216]/85 border border-[#2a303a] rounded px-4 py-2 text-center">
          <div className="text-xs font-display font-bold tracking-wider uppercase text-[#f59e0b]">
            {objectiveText}
          </div>
          <div className="text-[11px] text-[#9ea3ab] font-mono-num mt-0.5">
            Score {hud.score} · Infected Defeated {hud.objective.zombiesEliminated} · Extraction {hud.objective.distanceToExtraction}m
          </div>
        </div>

        {/* Top-Right: Utility Icon Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            aria-label={`Switch Camera (${hud.cameraMode})`}
            title="Switch Camera [V]"
            className="h-10 px-3 bg-[#0f1216]/88 hover:bg-[#1b2028] border border-[#2a303a] rounded flex items-center gap-1.5 text-xs font-medium text-[#e8e6e1] cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-[#d97706]" />
            <span className="hidden sm:inline">{hud.cameraMode === 'third-person' ? '3rd' : '1st'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleInventory();
            }}
            aria-label="Open Inventory"
            title="Inventory [I]"
            className="h-10 w-10 bg-[#0f1216]/88 hover:bg-[#1b2028] border border-[#2a303a] rounded flex items-center justify-center text-[#e8e6e1] cursor-pointer"
          >
            <Backpack className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            title="Toggle Audio"
            className="h-10 w-10 bg-[#0f1216]/88 hover:bg-[#1b2028] border border-[#2a303a] rounded flex items-center justify-center text-[#e8e6e1] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#9ea3ab]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="Pause Game"
            title="Pause [Esc]"
            className="h-10 w-10 bg-[#0f1216]/88 hover:bg-[#1b2028] border border-[#2a303a] rounded flex items-center justify-center text-[#e8e6e1] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interaction Prompt */}
      {hud.interactionPrompt && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 pointer-events-auto ${
            showTouch ? 'top-28' : 'bottom-28'
          }`}
        >
          <button
            type="button"
            onClick={onInteract}
            className="px-4 py-2 bg-[#14181e]/95 hover:bg-[#1d232c] border border-[#d97706] rounded text-sm font-display font-bold tracking-wide text-[#f3efe6] shadow-lg cursor-pointer whitespace-nowrap"
          >
            {hud.interactionPrompt}
          </button>
        </div>
      )}

      {/* Bottom-Right: Weapon / Vehicle Readout */}
      <div
        className={`fixed right-3 md:right-5 pointer-events-auto flex flex-col items-end gap-2 ${
          showTouch ? 'bottom-38' : 'bottom-4 md:bottom-5'
        }`}
      >
        {hud.inVehicle ? (
          <div className="bg-[#0f1216]/88 border border-[#2a303a] rounded px-4 py-2.5 min-w-[230px]">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <div className="text-[11px] text-[#9ea3ab] uppercase tracking-wider">Speed</div>
                <div className="font-display font-bold text-2xl text-[#f3efe6] font-mono-num leading-none">
                  {hud.speedKmh} <span className="text-xs font-normal text-[#9ea3ab]">KM/H</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleHeadlights}
                aria-label="Toggle Headlights"
                className={`px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 cursor-pointer ${
                  hud.headlightsOn
                    ? 'bg-[#d97706]/20 border-[#d97706] text-[#fbbf24]'
                    : 'bg-[#1a1f27] border-[#2e3540] text-[#9ea3ab]'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Lights</span>
              </button>
            </div>
            <div className="mt-2 pt-2 border-t border-[#222730]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#c5c2ba]">{turretCfg.name}</span>
                <span className="font-mono-num text-[#f59e0b]">
                  {hud.inventory.turretAmmo} RDS {hud.turretOverheated ? '· OVERHEAT' : ''}
                </span>
              </div>
              <div className="h-1.5 bg-[#1c2128] rounded-sm overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(hud.turretHeat * 100)}%`,
                    backgroundColor: hud.turretOverheated ? '#dc2626' : '#f59e0b',
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#0f1216]/88 border border-[#2a303a] rounded px-3.5 py-2.5 min-w-[235px]">
            <div className="flex items-baseline justify-between gap-4 mb-2">
              <div>
                <div className="text-sm font-display font-bold text-[#f3efe6]">{weaponCfg.name}</div>
                <div className="text-[11px] text-[#9ea3ab]">{weaponCfg.role}</div>
              </div>
              <div className="font-mono-num text-xl font-bold text-[#f59e0b]">
                {weaponCfg.kind === 'melee'
                  ? 'MELEE'
                  : hud.isReloading
                    ? 'RELOAD'
                    : `${hud.magAmmo[hud.activeWeapon as 'pistol' | 'rifle']} / ${
                        hud.inventory[weaponCfg.ammoKey!]
                      }`}
              </div>
            </div>

            {hud.isReloading && (
              <div className="h-1 bg-[#1c2128] rounded-sm overflow-hidden mb-2">
                <div
                  className="h-full bg-[#f59e0b]"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {(['pistol', 'rifle', 'bat'] as WeaponId[]).map((w, i) => {
                const active = hud.activeWeapon === w;
                const label = w === 'pistol' ? '1 Pistol' : w === 'rifle' ? '2 Rifle' : '3 Bat';
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSelectWeapon(w)}
                    className={`px-2 py-1 rounded text-[11px] font-mono-num border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#d97706] border-[#d97706] text-[#0d0f12] font-bold'
                        : 'bg-[#171b21] border-[#2b313a] text-[#c7c5be] hover:bg-[#222831]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
