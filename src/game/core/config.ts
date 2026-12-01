import type {
  CharacterCustomisation,
  GameSettings,
  InventoryState,
  MountedWeaponConfig,
  MountedWeaponId,
  SaveData,
  VehicleCustomisation,
  VehicleUpgrades,
  WeaponConfig,
  WeaponId,
  ZombieSpec,
  ZombieType,
} from './types';

export const SAVE_VERSION = 1;

export const DEFAULT_CHARACTER: CharacterCustomisation = {
  outfit: 'jacket',
  headwear: 'cap',
  backpack: 'tactical',
  outfitColor: '#3f4a3c',
  pantsColor: '#2a2e35',
  packColor: '#5c4d3c',
  skinTone: '#c99778',
};

export const DEFAULT_VEHICLE: VehicleCustomisation = {
  paintColor: '#4c5749',
  accentColor: '#c97a2b',
  wheelStyle: 'offroad',
  armorStyle: 'bullbar',
  mountedWeapon: 'mg_light',
};

export const DEFAULT_UPGRADES: VehicleUpgrades = {
  engineLevel: 1,
  armorLevel: 1,
  fuelLevel: 1,
  handlingLevel: 1,
  weaponLevel: 1,
};

export const DEFAULT_INVENTORY: InventoryState = {
  pistolAmmo: 48,
  rifleAmmo: 90,
  turretAmmo: 180,
  fuelCans: 1,
  repairKits: 1,
  medkits: 2,
  scrapMaterials: 4,
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  mouseSensitivity: 1.0,
  masterVolume: 0.7,
  muted: false,
  nightMode: false,
  showMobileControls: 'auto',
};

export function createDefaultSaveData(): SaveData {
  return {
    version: SAVE_VERSION,
    money: 250,
    character: { ...DEFAULT_CHARACTER },
    vehicle: { ...DEFAULT_VEHICLE },
    upgrades: { ...DEFAULT_UPGRADES },
    inventory: { ...DEFAULT_INVENTORY },
    settings: { ...DEFAULT_SETTINGS },
    stats: {
      bestScore: 0,
      missionsCompleted: 0,
      zombiesDefeated: 0,
    },
  };
}

export const WEAPON_CONFIGS: Record<WeaponId, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    name: 'M9 Sidearm',
    role: 'Accurate Backup',
    kind: 'firearm',
    damage: 34,
    fireInterval: 0.24,
    magCapacity: 12,
    reloadTime: 1.25,
    range: 55,
    spread: 0.015,
    recoilKick: 0.035,
    ammoKey: 'pistolAmmo',
  },
  rifle: {
    id: 'rifle',
    name: 'AK-74 Carbine',
    role: 'Rapid Auto',
    kind: 'firearm',
    damage: 26,
    fireInterval: 0.115,
    magCapacity: 30,
    reloadTime: 1.85,
    range: 75,
    spread: 0.032,
    recoilKick: 0.028,
    ammoKey: 'rifleAmmo',
  },
  bat: {
    id: 'bat',
    name: 'Spiked Bat',
    role: 'Heavy Melee',
    kind: 'melee',
    damage: 58,
    fireInterval: 0.56,
    magCapacity: 0,
    reloadTime: 0,
    range: 2.75,
    spread: 0,
    recoilKick: 0,
  },
};

export const MOUNTED_WEAPON_CONFIGS: Record<MountedWeaponId, MountedWeaponConfig> = {
  mg_light: {
    id: 'mg_light',
    name: 'M249 Pintle MG',
    category: 'machine-gun',
    damage: 24,
    fireInterval: 0.1,
    heatPerShot: 0.035,
    coolRate: 0.28,
    overheatCooldown: 2.2,
    range: 95,
    spread: 0.026,
    barrelCount: 1,
  },
  mg_heavy: {
    id: 'mg_heavy',
    name: 'M2 .50 Heavy',
    category: 'machine-gun',
    damage: 42,
    fireInterval: 0.15,
    heatPerShot: 0.055,
    coolRate: 0.25,
    overheatCooldown: 2.5,
    range: 110,
    spread: 0.018,
    barrelCount: 1,
  },
  mg_twin: {
    id: 'mg_twin',
    name: 'Twin Vulcan Rig',
    category: 'machine-gun',
    damage: 20,
    fireInterval: 0.065,
    heatPerShot: 0.026,
    coolRate: 0.3,
    overheatCooldown: 2.3,
    range: 90,
    spread: 0.038,
    barrelCount: 2,
  },
};

export const ZOMBIE_SPECS: Record<ZombieType, ZombieSpec> = {
  walker: {
    type: 'walker',
    label: 'Walker',
    maxHp: 75,
    speed: 2.1,
    detectRadius: 22,
    attackRange: 1.75,
    attackDamage: 12,
    vehicleDamage: 4,
    windupDuration: 0.45,
    attackCooldown: 1.1,
    hitRadius: 0.55,
    scoreValue: 50,
    moneyReward: 15,
  },
  runner: {
    type: 'runner',
    label: 'Runner',
    maxHp: 58,
    speed: 5.5,
    detectRadius: 28,
    attackRange: 1.65,
    attackDamage: 15,
    vehicleDamage: 5,
    windupDuration: 0.32,
    attackCooldown: 0.8,
    hitRadius: 0.5,
    scoreValue: 85,
    moneyReward: 25,
  },
  brute: {
    type: 'brute',
    label: 'Brute',
    maxHp: 240,
    speed: 2.65,
    detectRadius: 26,
    attackRange: 2.35,
    attackDamage: 26,
    vehicleDamage: 18,
    windupDuration: 0.65,
    attackCooldown: 1.45,
    hitRadius: 0.85,
    scoreValue: 200,
    moneyReward: 65,
  },
};

export const OUTFIT_COLORS = [
  { name: 'Olive Drab', hex: '#3f4a3c' },
  { name: 'Rust Tan', hex: '#6f4e37' },
  { name: 'Charcoal', hex: '#2e3238' },
  { name: 'Slate Navy', hex: '#2f3f4f' },
  { name: 'Hazard Ochre', hex: '#8f6524' },
];

export const VEHICLE_PAINTS = [
  { name: 'Wasteland Olive', hex: '#4c5749' },
  { name: 'Oxide Red', hex: '#6d3129' },
  { name: 'Desert Sand', hex: '#8c7a5b' },
  { name: 'Gunmetal', hex: '#363b42' },
  { name: 'Salvage Blue', hex: '#344c5e' },
];

export const UPGRADE_COSTS: Record<keyof VehicleUpgrades, [number, number]> = {
  engineLevel: [120, 240],
  armorLevel: [140, 260],
  fuelLevel: [100, 200],
  handlingLevel: [110, 220],
  weaponLevel: [150, 300],
};

export const UPGRADE_LABELS: Record<
  keyof VehicleUpgrades,
  { name: string; benefit: string }
> = {
  engineLevel: { name: 'V8 Supercharger', benefit: '+22% top speed & torque' },
  armorLevel: { name: 'Welded Plating', benefit: '+35 max vehicle HP & ram resistance' },
  fuelLevel: { name: 'Auxiliary Tank', benefit: '+30% fuel capacity & economy' },
  handlingLevel: { name: 'Off-Road Suspension', benefit: '+20% steering grip & stability' },
  weaponLevel: { name: 'Liquid-Cooled Mount', benefit: '+25% turret cooling & +15% damage' },
};
