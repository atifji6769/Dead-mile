/**
 * DEAD MILE — Core Domain Types
 *
 * Multiplayer Architecture Note:
 * All state interfaces here are intentionally serializable and separated from Three.js
 * scene objects so a future authoritative server (2-4 player co-op) can own:
 * - Player positions, health, and active inventory
 * - Vehicle transform, velocity, fuel, health, and mounted turret ownership
 * - Zombie AI states, targets, and HP
 * - Loot container claims and currency/upgrade transactions
 */

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'customise-character'
  | 'customise-vehicle'
  | 'gameover';

export type CameraMode = 'third-person' | 'first-person';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type WeaponId = 'pistol' | 'rifle' | 'bat';

export type MountedWeaponId = 'mg_light' | 'mg_heavy' | 'mg_twin';

export type OutfitStyle = 'jacket' | 'vest' | 'hoodie';
export type HeadwearStyle = 'none' | 'cap' | 'beanie' | 'helmet';
export type BackpackStyle = 'tactical' | 'hiking' | 'compact';

export interface CharacterCustomisation {
  outfit: OutfitStyle;
  headwear: HeadwearStyle;
  backpack: BackpackStyle;
  outfitColor: string;
  pantsColor: string;
  packColor: string;
  skinTone: string;
}

export type WheelStyle = 'standard' | 'offroad' | 'armored';
export type ArmorStyle = 'none' | 'bullbar' | 'cage';

export interface VehicleCustomisation {
  paintColor: string;
  accentColor: string;
  wheelStyle: WheelStyle;
  armorStyle: ArmorStyle;
  mountedWeapon: MountedWeaponId;
}

export interface VehicleUpgrades {
  engineLevel: number; // 1-3: top speed & acceleration
  armorLevel: number; // 1-3: max HP & collision resistance
  fuelLevel: number; // 1-3: max fuel & efficiency
  handlingLevel: number; // 1-3: steering responsiveness & grip
  weaponLevel: number; // 1-3: turret cooling & ammo capacity
}

export type InventoryCategory = 'ammo' | 'fuel' | 'repair' | 'materials' | 'supplies';

export interface InventoryState {
  pistolAmmo: number; // reserve rounds
  rifleAmmo: number; // reserve rounds
  turretAmmo: number; // reserve rounds for mounted MG
  fuelCans: number; // portable fuel canisters (+35% vehicle fuel each)
  repairKits: number; // portable repair kits (+35 vehicle HP each)
  medkits: number; // survivor medkits (+45 player HP each)
  scrapMaterials: number; // upgrade salvage
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  mouseSensitivity: number; // 0.4 - 2.0
  masterVolume: number; // 0.0 - 1.0
  muted: boolean;
  nightMode: boolean; // overcast dusk vs dark night with headlights
  showMobileControls: 'auto' | 'on' | 'off';
}

export interface SaveData {
  version: number;
  money: number;
  character: CharacterCustomisation;
  vehicle: VehicleCustomisation;
  upgrades: VehicleUpgrades;
  inventory: InventoryState;
  settings: GameSettings;
  stats: {
    bestScore: number;
    missionsCompleted: number;
    zombiesDefeated: number;
  };
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  role: string;
  kind: 'firearm' | 'melee';
  damage: number;
  fireInterval: number; // seconds between shots/swings
  magCapacity: number;
  reloadTime: number;
  range: number;
  spread: number;
  recoilKick: number;
  ammoKey?: 'pistolAmmo' | 'rifleAmmo';
}

export interface MountedWeaponConfig {
  id: MountedWeaponId;
  name: string;
  category: 'machine-gun' | 'shotgun-turret' | 'grenade-launcher' | 'heavy-cannon';
  damage: number;
  fireInterval: number;
  heatPerShot: number;
  coolRate: number;
  overheatCooldown: number;
  range: number;
  spread: number;
  barrelCount: 1 | 2;
}

export type ZombieType = 'walker' | 'runner' | 'brute';
export type ZombieAIState = 'idle' | 'wander' | 'chase' | 'windup' | 'attack' | 'dead';

export interface ZombieSpec {
  type: ZombieType;
  label: string;
  maxHp: number;
  speed: number;
  detectRadius: number;
  attackRange: number;
  attackDamage: number;
  vehicleDamage: number;
  windupDuration: number;
  attackCooldown: number;
  hitRadius: number;
  scoreValue: number;
  moneyReward: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  blocksCamera?: boolean;
  destructible?: boolean;
}

export interface LootContainerData {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  category: InventoryCategory;
  collected: boolean;
  rewards: {
    pistolAmmo?: number;
    rifleAmmo?: number;
    turretAmmo?: number;
    fuelCans?: number;
    repairKits?: number;
    medkits?: number;
    scrapMaterials?: number;
    money?: number;
  };
}

export interface ObjectiveState {
  stage: 'explore-station' | 'return-to-truck' | 'reach-extraction' | 'completed';
  stationLootedCount: number;
  stationLootTarget: number;
  zombiesEliminated: number;
  distanceToExtraction: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  cameraMode: CameraMode;
  inVehicle: boolean;
  playerHp: number;
  playerMaxHp: number;
  stamina: number;
  vehicleHp: number;
  vehicleMaxHp: number;
  fuel: number;
  maxFuel: number;
  speedKmh: number;
  headlightsOn: boolean;
  activeWeapon: WeaponId;
  magAmmo: Record<'pistol' | 'rifle', number>;
  isReloading: boolean;
  reloadProgress: number;
  turretHeat: number;
  turretOverheated: boolean;
  inventory: InventoryState;
  money: number;
  score: number;
  interactionPrompt: string | null;
  objective: ObjectiveState;
  hitMarkerTimer: number;
  damageFlashTimer: number;
  outcome: 'none' | 'victory' | 'defeat';
  endSummary: {
    score: number;
    bestScore: number;
    zombiesEliminated: number;
    lootCollected: number;
    elapsedSeconds: number;
    cause: string;
  } | null;
}
