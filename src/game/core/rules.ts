import {
  createDefaultSaveData,
  MOUNTED_WEAPON_CONFIGS,
  OUTFIT_COLORS,
  SAVE_VERSION,
  UPGRADE_COSTS,
  VEHICLE_PAINTS,
  WEAPON_CONFIGS,
  ZOMBIE_SPECS,
} from './config';
import type {
  AABBCollider,
  InventoryState,
  LootContainerData,
  MountedWeaponId,
  SaveData,
  VehicleUpgrades,
  WeaponId,
  ZombieAIState,
  ZombieType,
} from './types';

/**
 * Pure simulation helper functions — deterministic and unit-tested via node:test.
 * Keeps gameplay math decoupled from Three.js scene objects so future multiplayer
 * can run identical validation and physics checks on an authoritative server.
 */

export interface VehicleKinematicsState {
  x: number;
  z: number;
  heading: number; // radians, 0 = -Z (forward down highway)
  speed: number; // m/s signed (negative = reverse)
  steerAngle: number; // radians
  fuel: number;
  maxFuel: number;
  hp: number;
  maxHp: number;
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1 (right) .. 1 (left)
  brake: boolean;
}

export function computeVehicleStats(upgrades: VehicleUpgrades) {
  const maxSpeed = 24 * (1 + (upgrades.engineLevel - 1) * 0.2);
  const accel = 16 * (1 + (upgrades.engineLevel - 1) * 0.22);
  const maxHp = 150 + (upgrades.armorLevel - 1) * 45;
  const maxFuel = 100 + (upgrades.fuelLevel - 1) * 30;
  const fuelBurnScale = 1 - (upgrades.fuelLevel - 1) * 0.14;
  const steerSpeed = 2.5 + (upgrades.handlingLevel - 1) * 0.35;
  const turretDamageScale = 1 + (upgrades.weaponLevel - 1) * 0.15;
  const turretCoolScale = 1 + (upgrades.weaponLevel - 1) * 0.25;
  return {
    maxSpeed,
    accel,
    maxHp,
    maxFuel,
    fuelBurnScale,
    steerSpeed,
    turretDamageScale,
    turretCoolScale,
  };
}

export function stepVehicleKinematics(
  state: VehicleKinematicsState,
  input: VehicleInput,
  upgrades: VehicleUpgrades,
  dt: number,
  colliders: readonly AABBCollider[],
): {
  wheelSpinDelta: number;
  collided: boolean;
  impactSpeed: number;
} {
  const stats = computeVehicleStats(upgrades);
  const hasFuel = state.fuel > 0.01 && state.hp > 0;

  let accelForce = 0;
  if (hasFuel) {
    if (input.throttle > 0) {
      accelForce = input.throttle * stats.accel;
    } else if (input.throttle < 0) {
      // Reverse or braking when moving forward
      accelForce = state.speed > 1.0 ? input.throttle * 28 : input.throttle * stats.accel * 0.65;
    }
  }

  if (input.brake) {
    const brakeSign = state.speed > 0 ? -1 : state.speed < 0 ? 1 : 0;
    const brakeDecel = 30 * dt;
    if (Math.abs(state.speed) <= brakeDecel) {
      state.speed = 0;
    } else {
      state.speed += brakeSign * brakeDecel;
    }
  } else {
    state.speed += accelForce * dt;
  }

  // Rolling drag
  const drag = Math.exp(-1.55 * dt);
  if (Math.abs(input.throttle) < 0.05 && !input.brake) {
    state.speed *= drag;
  } else {
    state.speed *= Math.exp(-0.28 * dt);
  }

  const maxRev = -10.5;
  state.speed = Math.max(maxRev, Math.min(stats.maxSpeed, state.speed));
  if (Math.abs(state.speed) < 0.04 && Math.abs(input.throttle) < 0.05) {
    state.speed = 0;
  }

  // Smooth steering
  const targetSteer = input.steer * 0.56;
  const steerLerp = 1 - Math.exp(-9 * dt);
  state.steerAngle += (targetSteer - state.steerAngle) * steerLerp;

  // Turn rate scales smoothly with forward/reverse speed
  const speedRatio = Math.min(1, Math.abs(state.speed) / 4.5);
  const dirSign = state.speed >= 0 ? 1 : -1;
  state.heading += state.steerAngle * stats.steerSpeed * speedRatio * dirSign * dt;

  // Forward vector: heading=0 points toward -Z
  const fx = -Math.sin(state.heading);
  const fz = -Math.cos(state.heading);

  const prevX = state.x;
  const prevZ = state.z;
  const nextX = prevX + fx * state.speed * dt;
  const nextZ = prevZ + fz * state.speed * dt;

  // Vehicle bounding radius (~2.15m)
  const radius = 2.05;
  const resolved = resolveCircleWorldCollisions(nextX, nextZ, radius, colliders);
  state.x = resolved.x;
  state.z = resolved.z;

  let impactSpeed = 0;
  if (resolved.collided) {
    impactSpeed = Math.abs(state.speed);
    if (impactSpeed > 6) {
      const armorMitigation = 1 - (upgrades.armorLevel - 1) * 0.2;
      const dmg = (impactSpeed - 5) * 1.4 * armorMitigation;
      state.hp = Math.max(0, state.hp - dmg);
    }
    state.speed *= 0.25;
  }

  // Fuel consumption proportional to throttle & speed
  if (hasFuel && (Math.abs(input.throttle) > 0.05 || Math.abs(state.speed) > 0.4)) {
    const burn = (0.35 + Math.abs(state.speed) * 0.045) * stats.fuelBurnScale * dt;
    state.fuel = Math.max(0, state.fuel - burn);
  }

  const wheelRadius = 0.46;
  const distMoved = state.speed * dt;
  return {
    wheelSpinDelta: distMoved / wheelRadius,
    collided: resolved.collided,
    impactSpeed,
  };
}

export function resolveCircleWorldCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: readonly AABBCollider[],
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Center is inside AABB: push out along minimum penetration axis
        const penLeft = Math.abs(rx - c.minX);
        const penRight = Math.abs(c.maxX - rx);
        const penTop = Math.abs(rz - c.minZ);
        const penBottom = Math.abs(c.maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) rx = c.minX - radius;
        else if (minPen === penRight) rx = c.maxX + radius;
        else if (minPen === penTop) rz = c.minZ - radius;
        else rz = c.maxZ + radius;
      }
    }
  }

  // Clamp to world playable corridor
  rx = Math.max(-68, Math.min(68, rx));
  rz = Math.max(-225, Math.min(45, rz));

  return { x: rx, z: rz, collided };
}

/**
 * Finds a safe exit point beside the vehicle (driver left, passenger right, rear, front)
 * that does not overlap any solid world obstacle or fall out of bounds.
 */
export function findSafeVehicleExitPosition(
  vehX: number,
  vehZ: number,
  vehHeading: number,
  colliders: readonly AABBCollider[],
): { x: number; z: number } | null {
  // Right vector for heading=0 (-Z forward) is +X: (cos(h), -sin(h))
  const rightX = Math.cos(vehHeading);
  const rightZ = -Math.sin(vehHeading);
  const fwdX = -Math.sin(vehHeading);
  const fwdZ = -Math.cos(vehHeading);

  const offsets = [
    { dx: -rightX * 2.25, dz: -rightZ * 2.25 }, // Driver side (left)
    { dx: rightX * 2.25, dz: rightZ * 2.25 }, // Passenger side (right)
    { dx: -fwdX * 3.4, dz: -fwdZ * 3.4 }, // Behind tailgate
    { dx: fwdX * 3.5, dz: fwdZ * 3.5 }, // In front of bumper
  ];

  const playerRadius = 0.55;
  for (const off of offsets) {
    const tx = vehX + off.dx;
    const tz = vehZ + off.dz;
    if (tx < -66 || tx > 66 || tz < -222 || tz > 43) continue;
    const check = resolveCircleWorldCollisions(tx, tz, playerRadius, colliders);
    if (!check.collided) {
      return { x: tx, z: tz };
    }
  }
  return null;
}

export interface CombatWeaponRuntime {
  activeWeapon: WeaponId;
  magAmmo: Record<'pistol' | 'rifle', number>;
  cooldownTimer: number;
  reloadTimer: number;
  isReloading: boolean;
  meleeSwingTimer: number;
  meleeHitApplied: boolean;
}

export function createInitialWeaponRuntime(): CombatWeaponRuntime {
  return {
    activeWeapon: 'pistol',
    magAmmo: {
      pistol: WEAPON_CONFIGS.pistol.magCapacity,
      rifle: WEAPON_CONFIGS.rifle.magCapacity,
    },
    cooldownTimer: 0,
    reloadTimer: 0,
    isReloading: false,
    meleeSwingTimer: 0,
    meleeHitApplied: false,
  };
}

export function tryFireOnFootWeapon(
  rt: CombatWeaponRuntime,
): { fired: boolean; kind: 'firearm' | 'melee' | 'empty' | 'busy' } {
  if (rt.isReloading || rt.cooldownTimer > 0) {
    return { fired: false, kind: 'busy' };
  }
  const cfg = WEAPON_CONFIGS[rt.activeWeapon];
  if (cfg.kind === 'melee') {
    rt.cooldownTimer = cfg.fireInterval;
    rt.meleeSwingTimer = 0.34;
    rt.meleeHitApplied = false;
    return { fired: true, kind: 'melee' };
  }
  const key = rt.activeWeapon as 'pistol' | 'rifle';
  if (rt.magAmmo[key] <= 0) {
    return { fired: false, kind: 'empty' };
  }
  rt.magAmmo[key] -= 1;
  rt.cooldownTimer = cfg.fireInterval;
  return { fired: true, kind: 'firearm' };
}

export function startReload(
  rt: CombatWeaponRuntime,
  inventory: InventoryState,
): boolean {
  if (rt.isReloading) return false;
  const cfg = WEAPON_CONFIGS[rt.activeWeapon];
  if (cfg.kind !== 'firearm' || !cfg.ammoKey) return false;
  const key = rt.activeWeapon as 'pistol' | 'rifle';
  if (rt.magAmmo[key] >= cfg.magCapacity) return false;
  if (inventory[cfg.ammoKey] <= 0) return false;
  rt.isReloading = true;
  rt.reloadTimer = cfg.reloadTime;
  return true;
}

export function stepWeaponTimers(
  rt: CombatWeaponRuntime,
  inventory: InventoryState,
  dt: number,
): { completedReload: boolean; meleeHitWindowActive: boolean } {
  rt.cooldownTimer = Math.max(0, rt.cooldownTimer - dt);
  let completedReload = false;

  if (rt.isReloading) {
    rt.reloadTimer -= dt;
    if (rt.reloadTimer <= 0) {
      rt.isReloading = false;
      rt.reloadTimer = 0;
      const cfg = WEAPON_CONFIGS[rt.activeWeapon];
      if (cfg.kind === 'firearm' && cfg.ammoKey) {
        const key = rt.activeWeapon as 'pistol' | 'rifle';
        const needed = cfg.magCapacity - rt.magAmmo[key];
        const available = inventory[cfg.ammoKey];
        const loaded = Math.min(needed, available);
        rt.magAmmo[key] += loaded;
        inventory[cfg.ammoKey] -= loaded;
        completedReload = loaded > 0;
      }
    }
  }

  let meleeHitWindowActive = false;
  if (rt.meleeSwingTimer > 0) {
    rt.meleeSwingTimer = Math.max(0, rt.meleeSwingTimer - dt);
    // Active hit frame is in the middle of the swing, and only fires ONCE per swing
    if (rt.meleeSwingTimer <= 0.24 && rt.meleeSwingTimer >= 0.08 && !rt.meleeHitApplied) {
      meleeHitWindowActive = true;
    }
  }

  return { completedReload, meleeHitWindowActive };
}

export interface TurretRuntime {
  heat: number;
  overheated: boolean;
  cooldownTimer: number;
  fireCooldown: number;
}

export function stepTurret(
  turret: TurretRuntime,
  weaponId: MountedWeaponId,
  firing: boolean,
  inventory: InventoryState,
  upgrades: VehicleUpgrades,
  dt: number,
): { fired: boolean; damage: number } {
  const cfg = MOUNTED_WEAPON_CONFIGS[weaponId];
  const stats = computeVehicleStats(upgrades);
  turret.fireCooldown = Math.max(0, turret.fireCooldown - dt);

  if (turret.overheated) {
    turret.cooldownTimer -= dt;
    turret.heat = Math.max(0, turret.heat - cfg.coolRate * stats.turretCoolScale * 1.2 * dt);
    if (turret.cooldownTimer <= 0) {
      turret.overheated = false;
      turret.heat = Math.min(turret.heat, 0.25);
    }
    return { fired: false, damage: 0 };
  }

  if (firing && turret.fireCooldown <= 0 && inventory.turretAmmo > 0) {
    inventory.turretAmmo -= 1;
    turret.fireCooldown = cfg.fireInterval;
    turret.heat = Math.min(1, turret.heat + cfg.heatPerShot / stats.turretCoolScale);
    if (turret.heat >= 1) {
      turret.overheated = true;
      turret.cooldownTimer = cfg.overheatCooldown;
    }
    return { fired: true, damage: Math.round(cfg.damage * stats.turretDamageScale) };
  }

  if (!firing) {
    turret.heat = Math.max(0, turret.heat - cfg.coolRate * stats.turretCoolScale * dt);
  }
  return { fired: false, damage: 0 };
}

export interface ZombieSimState {
  id: string;
  type: ZombieType;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  facing: number;
  hp: number;
  aiState: ZombieAIState;
  stateTimer: number;
  wanderAngle: number;
  deadTimer: number;
  hitFlashTimer: number;
}

export function stepZombieAI(
  z: ZombieSimState,
  targetX: number,
  targetZ: number,
  targetInVehicle: boolean,
  canClaimAttackToken: boolean,
  dt: number,
): {
  attackPlayerDmg: number;
  attackVehicleDmg: number;
  startedWindup: boolean;
} {
  const spec = ZOMBIE_SPECS[z.type];
  z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);

  if (z.aiState === 'dead') {
    z.deadTimer += dt;
    return { attackPlayerDmg: 0, attackVehicleDmg: 0, startedWindup: false };
  }

  const dx = targetX - z.x;
  const dz = targetZ - z.z;
  const dist = Math.hypot(dx, dz);

  // Brute threatens vehicles up close; walkers/runners focus on player (and weakly tap parked truck)
  const effectiveAttackRange = targetInVehicle ? spec.attackRange + 1.35 : spec.attackRange;
  const detected = dist <= spec.detectRadius;

  let attackPlayerDmg = 0;
  let attackVehicleDmg = 0;
  let startedWindup = false;

  if (z.aiState === 'windup') {
    z.stateTimer -= dt;
    z.facing = Math.atan2(dx, dz);
    if (z.stateTimer <= 0) {
      z.aiState = 'attack';
      z.stateTimer = spec.attackCooldown;
      if (dist <= effectiveAttackRange + 0.6) {
        if (targetInVehicle) {
          attackVehicleDmg = spec.vehicleDamage;
        } else {
          attackPlayerDmg = spec.attackDamage;
        }
      }
    }
    return { attackPlayerDmg, attackVehicleDmg, startedWindup };
  }

  if (z.aiState === 'attack') {
    z.stateTimer -= dt;
    if (z.stateTimer <= 0) {
      z.aiState = detected ? 'chase' : 'wander';
    }
    return { attackPlayerDmg, attackVehicleDmg, startedWindup };
  }

  if (detected) {
    z.aiState = 'chase';
    z.facing = Math.atan2(dx, dz);
    if (dist <= effectiveAttackRange && canClaimAttackToken) {
      z.aiState = 'windup';
      z.stateTimer = spec.windupDuration;
      startedWindup = true;
    } else if (dist > effectiveAttackRange * 0.78) {
      const nx = dx / Math.max(0.001, dist);
      const nz = dz / Math.max(0.001, dist);
      // Runner weaves slightly for distinct movement silhouette
      const lateral = z.type === 'runner' ? Math.sin(z.stateTimer * 5.2 + z.homeX) * 0.22 : 0;
      z.x += (nx - nz * lateral) * spec.speed * dt;
      z.z += (nz + nx * lateral) * spec.speed * dt;
      z.stateTimer += dt;
    }
  } else {
    // Wander / idle near home
    z.stateTimer -= dt;
    if (z.stateTimer <= 0) {
      if (z.aiState === 'idle') {
        z.aiState = 'wander';
        z.stateTimer = 1.8 + ((Math.abs(z.homeX * 7 + z.homeZ * 13) % 10) / 10) * 2.0;
        z.wanderAngle = (z.wanderAngle + 2.1) % (Math.PI * 2);
      } else {
        z.aiState = 'idle';
        z.stateTimer = 1.4;
      }
    }
    if (z.aiState === 'wander') {
      const homeDx = z.homeX - z.x;
      const homeDz = z.homeZ - z.z;
      const homeDist = Math.hypot(homeDx, homeDz);
      if (homeDist > 7) {
        z.wanderAngle = Math.atan2(homeDx, homeDz);
      }
      z.facing = z.wanderAngle;
      z.x += Math.sin(z.wanderAngle) * spec.speed * 0.35 * dt;
      z.z += Math.cos(z.wanderAngle) * spec.speed * 0.35 * dt;
    }
  }

  return { attackPlayerDmg, attackVehicleDmg, startedWindup };
}

export function applyLootToInventory(
  inv: InventoryState,
  loot: LootContainerData['rewards'],
): { moneyAdded: number } {
  if (loot.pistolAmmo) inv.pistolAmmo += loot.pistolAmmo;
  if (loot.rifleAmmo) inv.rifleAmmo += loot.rifleAmmo;
  if (loot.turretAmmo) inv.turretAmmo += loot.turretAmmo;
  if (loot.fuelCans) inv.fuelCans += loot.fuelCans;
  if (loot.repairKits) inv.repairKits += loot.repairKits;
  if (loot.medkits) inv.medkits += loot.medkits;
  if (loot.scrapMaterials) inv.scrapMaterials += loot.scrapMaterials;
  return { moneyAdded: loot.money ?? 0 };
}

export function tryPurchaseUpgrade(
  save: SaveData,
  key: keyof VehicleUpgrades,
): { ok: boolean; reason?: string } {
  const current = save.upgrades[key];
  if (current >= 3) {
    return { ok: false, reason: 'Already at max level' };
  }
  const cost = UPGRADE_COSTS[key][current - 1];
  if (save.money < cost) {
    return { ok: false, reason: 'Insufficient funds' };
  }
  save.money -= cost;
  save.upgrades[key] = current + 1;
  return { ok: true };
}

export function validateSaveData(raw: unknown): SaveData {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<SaveData>;
  if (obj.version !== SAVE_VERSION) return fallback;

  const validOutfitColors = new Set(OUTFIT_COLORS.map((c) => c.hex));
  const validPaints = new Set(VEHICLE_PAINTS.map((c) => c.hex));

  const clampNum = (v: unknown, min: number, max: number, def: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;

  return {
    version: SAVE_VERSION,
    money: Math.round(clampNum(obj.money, 0, 999999, fallback.money)),
    character: {
      outfit:
        obj.character?.outfit === 'jacket' ||
        obj.character?.outfit === 'vest' ||
        obj.character?.outfit === 'hoodie'
          ? obj.character.outfit
          : fallback.character.outfit,
      headwear:
        obj.character?.headwear === 'none' ||
        obj.character?.headwear === 'cap' ||
        obj.character?.headwear === 'beanie' ||
        obj.character?.headwear === 'helmet'
          ? obj.character.headwear
          : fallback.character.headwear,
      backpack:
        obj.character?.backpack === 'tactical' ||
        obj.character?.backpack === 'hiking' ||
        obj.character?.backpack === 'compact'
          ? obj.character.backpack
          : fallback.character.backpack,
      outfitColor: validOutfitColors.has(obj.character?.outfitColor ?? '')
        ? obj.character!.outfitColor
        : fallback.character.outfitColor,
      pantsColor: typeof obj.character?.pantsColor === 'string' ? obj.character.pantsColor : fallback.character.pantsColor,
      packColor: typeof obj.character?.packColor === 'string' ? obj.character.packColor : fallback.character.packColor,
      skinTone: typeof obj.character?.skinTone === 'string' ? obj.character.skinTone : fallback.character.skinTone,
    },
    vehicle: {
      paintColor: validPaints.has(obj.vehicle?.paintColor ?? '')
        ? obj.vehicle!.paintColor
        : fallback.vehicle.paintColor,
      accentColor:
        typeof obj.vehicle?.accentColor === 'string'
          ? obj.vehicle.accentColor
          : fallback.vehicle.accentColor,
      wheelStyle:
        obj.vehicle?.wheelStyle === 'standard' ||
        obj.vehicle?.wheelStyle === 'offroad' ||
        obj.vehicle?.wheelStyle === 'armored'
          ? obj.vehicle.wheelStyle
          : fallback.vehicle.wheelStyle,
      armorStyle:
        obj.vehicle?.armorStyle === 'none' ||
        obj.vehicle?.armorStyle === 'bullbar' ||
        obj.vehicle?.armorStyle === 'cage'
          ? obj.vehicle.armorStyle
          : fallback.vehicle.armorStyle,
      mountedWeapon:
        obj.vehicle?.mountedWeapon === 'mg_light' ||
        obj.vehicle?.mountedWeapon === 'mg_heavy' ||
        obj.vehicle?.mountedWeapon === 'mg_twin'
          ? obj.vehicle.mountedWeapon
          : fallback.vehicle.mountedWeapon,
    },
    upgrades: {
      engineLevel: Math.round(clampNum(obj.upgrades?.engineLevel, 1, 3, 1)),
      armorLevel: Math.round(clampNum(obj.upgrades?.armorLevel, 1, 3, 1)),
      fuelLevel: Math.round(clampNum(obj.upgrades?.fuelLevel, 1, 3, 1)),
      handlingLevel: Math.round(clampNum(obj.upgrades?.handlingLevel, 1, 3, 1)),
      weaponLevel: Math.round(clampNum(obj.upgrades?.weaponLevel, 1, 3, 1)),
    },
    inventory: {
      pistolAmmo: Math.round(clampNum(obj.inventory?.pistolAmmo, 0, 999, fallback.inventory.pistolAmmo)),
      rifleAmmo: Math.round(clampNum(obj.inventory?.rifleAmmo, 0, 999, fallback.inventory.rifleAmmo)),
      turretAmmo: Math.round(clampNum(obj.inventory?.turretAmmo, 0, 9999, fallback.inventory.turretAmmo)),
      fuelCans: Math.round(clampNum(obj.inventory?.fuelCans, 0, 99, fallback.inventory.fuelCans)),
      repairKits: Math.round(clampNum(obj.inventory?.repairKits, 0, 99, fallback.inventory.repairKits)),
      medkits: Math.round(clampNum(obj.inventory?.medkits, 0, 99, fallback.inventory.medkits)),
      scrapMaterials: Math.round(
        clampNum(obj.inventory?.scrapMaterials, 0, 999, fallback.inventory.scrapMaterials),
      ),
    },
    settings: {
      graphicsQuality:
        obj.settings?.graphicsQuality === 'low' ||
        obj.settings?.graphicsQuality === 'medium' ||
        obj.settings?.graphicsQuality === 'high'
          ? obj.settings.graphicsQuality
          : fallback.settings.graphicsQuality,
      mouseSensitivity: clampNum(obj.settings?.mouseSensitivity, 0.3, 2.5, fallback.settings.mouseSensitivity),
      masterVolume: clampNum(obj.settings?.masterVolume, 0, 1, fallback.settings.masterVolume),
      muted: typeof obj.settings?.muted === 'boolean' ? obj.settings.muted : fallback.settings.muted,
      nightMode: typeof obj.settings?.nightMode === 'boolean' ? obj.settings.nightMode : fallback.settings.nightMode,
      showMobileControls:
        obj.settings?.showMobileControls === 'auto' ||
        obj.settings?.showMobileControls === 'on' ||
        obj.settings?.showMobileControls === 'off'
          ? obj.settings.showMobileControls
          : fallback.settings.showMobileControls,
    },
    stats: {
      bestScore: Math.round(clampNum(obj.stats?.bestScore, 0, 9999999, 0)),
      missionsCompleted: Math.round(clampNum(obj.stats?.missionsCompleted, 0, 9999, 0)),
      zombiesDefeated: Math.round(clampNum(obj.stats?.zombiesDefeated, 0, 999999, 0)),
    },
  };
}
