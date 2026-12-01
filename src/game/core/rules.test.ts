import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSaveData, DEFAULT_UPGRADES } from './config';
import {
  applyLootToInventory,
  createInitialWeaponRuntime,
  findSafeVehicleExitPosition,
  startReload,
  stepTurret,
  stepVehicleKinematics,
  stepWeaponTimers,
  stepZombieAI,
  tryFireOnFootWeapon,
  tryPurchaseUpgrade,
  validateSaveData,
  type ZombieSimState,
} from './rules';
import type { AABBCollider } from './types';

test('vehicle accelerates, steers, consumes fuel, and stops on zero fuel', () => {
  const veh = {
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    steerAngle: 0,
    fuel: 100,
    maxFuel: 100,
    hp: 150,
    maxHp: 150,
  };
  for (let i = 0; i < 40; i++) {
    stepVehicleKinematics(veh, { throttle: 1, steer: 0.5, brake: false }, DEFAULT_UPGRADES, 0.05, []);
  }
  assert.ok(veh.speed > 5, 'vehicle should accelerate');
  assert.ok(veh.z < -2, 'vehicle should move forward along -Z');
  assert.ok(veh.heading > 0.1, 'vehicle should steer');
  assert.ok(veh.fuel < 100, 'fuel should decrease while driving');

  veh.fuel = 0;
  veh.speed = 0;
  stepVehicleKinematics(veh, { throttle: 1, steer: 0, brake: false }, DEFAULT_UPGRADES, 0.05, []);
  assert.equal(veh.speed, 0, 'vehicle cannot accelerate with empty fuel');
});

test('safe exit position avoids obstacles and returns null when boxed in', () => {
  const wallLeft: AABBCollider = {
    id: 'wall_l',
    minX: -4,
    maxX: -1,
    minZ: -5,
    maxZ: 5,
    height: 3,
  };
  const exit = findSafeVehicleExitPosition(0, 0, 0, [wallLeft]);
  assert.ok(exit !== null);
  assert.ok(exit!.x > 1, 'should pick passenger side when driver side is blocked');

  const boxed: AABBCollider[] = [
    { id: 'box', minX: -6, maxX: 6, minZ: -6, maxZ: 6, height: 3 },
  ];
  const blockedExit = findSafeVehicleExitPosition(0, 0, 0, boxed);
  assert.equal(blockedExit, null, 'should prevent exiting inside a solid obstacle');
});

test('firearms consume ammo, reload from inventory, and melee hits once per swing', () => {
  const rt = createInitialWeaponRuntime();
  const inv = { ...createDefaultSaveData().inventory, pistolAmmo: 24 };

  const shot = tryFireOnFootWeapon(rt);
  assert.equal(shot.fired, true);
  assert.equal(rt.magAmmo.pistol, 11);

  assert.equal(startReload(rt, inv), true);
  for (let i = 0; i < 30; i++) {
    stepWeaponTimers(rt, inv, 0.05);
  }
  assert.equal(rt.magAmmo.pistol, 12);
  assert.equal(inv.pistolAmmo, 23);

  rt.activeWeapon = 'bat';
  rt.cooldownTimer = 0;
  const swing = tryFireOnFootWeapon(rt);
  assert.equal(swing.kind, 'melee');

  let hitFrames = 0;
  for (let i = 0; i < 12; i++) {
    const res = stepWeaponTimers(rt, inv, 0.04);
    if (res.meleeHitWindowActive) {
      hitFrames++;
      rt.meleeHitApplied = true;
    }
  }
  assert.equal(hitFrames, 1, 'melee swing must trigger hit detection at most once per swing');
});

test('mounted turret consumes ammo, heats up, overheats, and cools down', () => {
  const inv = { ...createDefaultSaveData().inventory, turretAmmo: 100 };
  const turret = { heat: 0, overheated: false, cooldownTimer: 0, fireCooldown: 0 };

  let shots = 0;
  let everOverheated = false;
  for (let i = 0; i < 45; i++) {
    const r = stepTurret(turret, 'mg_heavy', true, inv, DEFAULT_UPGRADES, 0.1);
    if (r.fired) shots++;
    if (turret.overheated) {
      everOverheated = true;
      break;
    }
  }
  assert.ok(shots > 10);
  assert.ok(inv.turretAmmo < 100);
  assert.equal(everOverheated, true);

  for (let i = 0; i < 40; i++) {
    stepTurret(turret, 'mg_heavy', false, inv, DEFAULT_UPGRADES, 0.1);
  }
  assert.equal(turret.overheated, false);
});

test('zombie AI detects, winds up, and attacks player or parked vehicle', () => {
  const z: ZombieSimState = {
    id: 'z1',
    type: 'brute',
    x: 0,
    z: 0,
    homeX: 0,
    homeZ: 0,
    facing: 0,
    hp: 240,
    aiState: 'idle',
    stateTimer: 0.5,
    wanderAngle: 0,
    deadTimer: 0,
    hitFlashTimer: 0,
  };

  // Detect and approach target from 8m away
  for (let i = 0; i < 30; i++) {
    stepZombieAI(z, 0, 8.0, true, true, 0.1);
  }
  assert.ok(z.z > 2.0, 'zombie should chase target');

  // Step until windup completes and hits vehicle
  let vehDmg = 0;
  for (let i = 0; i < 30; i++) {
    const res = stepZombieAI(z, 0, z.z + 1.5, true, true, 0.1);
    vehDmg += res.attackVehicleDmg;
  }
  assert.ok(vehDmg > 0, 'brute should damage parked vehicle');
});

test('loot, upgrades, and corrupted save recovery behave safely', () => {
  const save = createDefaultSaveData();
  save.money = 300;
  applyLootToInventory(save.inventory, { fuelCans: 2, pistolAmmo: 12 });
  assert.equal(save.inventory.fuelCans, 3);
  assert.equal(save.inventory.pistolAmmo, 60);

  const upg = tryPurchaseUpgrade(save, 'engineLevel');
  assert.equal(upg.ok, true);
  assert.equal(save.upgrades.engineLevel, 2);
  assert.equal(save.money, 180);

  const recovered = validateSaveData({ version: 999, money: -500 });
  assert.equal(recovered.version, 1);
  assert.equal(recovered.money, 250);
});
