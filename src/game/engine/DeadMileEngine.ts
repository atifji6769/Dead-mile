import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/soundEngine';
import {
  MOUNTED_WEAPON_CONFIGS,
  WEAPON_CONFIGS,
  ZOMBIE_SPECS,
} from '../core/config';
import {
  applyLootToInventory,
  computeVehicleStats,
  createInitialWeaponRuntime,
  findSafeVehicleExitPosition,
  resolveCircleWorldCollisions,
  startReload,
  stepTurret,
  stepVehicleKinematics,
  stepWeaponTimers,
  stepZombieAI,
  tryFireOnFootWeapon,
  type CombatWeaponRuntime,
  type TurretRuntime,
  type VehicleKinematicsState,
  type ZombieSimState,
} from '../core/rules';
import type {
  CameraMode,
  GamePhase,
  HudSnapshot,
  ObjectiveState,
  SaveData,
  WeaponId,
} from '../core/types';
import { animateSurvivorRig, buildSurvivorRig, type SurvivorRig } from '../render/survivorBuilder';
import { createProceduralTextureSet, type ProceduralTextureSet } from '../render/textures';
import { buildSurvivalTruck, type TruckRig } from '../render/truckBuilder';
import { buildDeadMileWorld, type BuiltWorld } from '../render/worldBuilder';
import { animateZombieRig, buildZombieRig, type ZombieRig } from '../render/zombieBuilder';

export interface VirtualInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  lookDeltaX: number;
  lookDeltaY: number;
  firing: boolean;
  aiming: boolean;
  sprinting: boolean;
  braking: boolean;
}

interface ActiveZombie {
  sim: ZombieSimState;
  rig: ZombieRig;
  seed: number;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface PooledTracer {
  active: boolean;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  life: number;
}

const PARTICLE_POOL_SIZE = 140;
const TRACER_POOL_SIZE = 28;

// Pre-allocated scratch math helpers (zero GC inside tick)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _scaleVec = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class DeadMileEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private sound = new SoundEngine();

  private world: BuiltWorld;
  private truck: TruckRig;
  private survivor: SurvivorRig;
  private zombies: ActiveZombie[] = [];

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private showcaseLight: THREE.PointLight;
  private envTex: THREE.Texture;

  private particleMesh: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  private tracerMesh: THREE.InstancedMesh;
  private tracers: PooledTracer[] = [];
  private tracerCursor = 0;

  // Simulation state
  private saveData: SaveData;
  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'third-person';
  private inVehicle = false;

  private playerPos = { x: -2.6, y: 0, z: 21.0 };
  private playerVelY = 0;
  private playerOnGround = true;
  private playerYaw = 0; // 0 = -Z
  private playerPitch = 0;
  private playerHp = 100;
  private playerMaxHp = 100;
  private stamina = 100;
  private gaitDistance = 0;
  private currentMoveSpeed = 0;

  private vehicleState: VehicleKinematicsState;
  private vehicleRoll = 0;
  private vehiclePitch = 0;
  private prevVehicleSpeed = 0;
  private headlightsOn = true;

  private weaponRuntime: CombatWeaponRuntime = createInitialWeaponRuntime();
  private turretRuntime: TurretRuntime = { heat: 0, overheated: false, cooldownTimer: 0, fireCooldown: 0 };
  private turretYawAngle = 0;
  private muzzleFlashTimer = 0;
  private turretMuzzleTimer = 0;
  private recoilAmount = 0;

  private score = 0;
  private zombiesEliminated = 0;
  private lootCollected = 0;
  private elapsedRunTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private hitMarkerTimer = 0;
  private damageFlashTimer = 0;
  private outcome: 'none' | 'victory' | 'defeat' = 'none';
  private endSummary: HudSnapshot['endSummary'] = null;
  private defeatDelayTimer = 0;
  private pendingDefeatCause = '';

  // Camera smoothing state
  private camPos = new THREE.Vector3(-2.6, 4.5, 29);
  private camLook = new THREE.Vector3(0, 1.5, 16);
  private showcaseOrbitYaw = 0.65;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    firing: false,
    aiming: false,
    sprinting: false,
    braking: false,
  };

  // Loop & callbacks
  private frameId = 0;
  private lastTime = 0;
  private simTime = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onSaveSync: (save: SaveData) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    onHudUpdate: (snap: HudSnapshot) => void,
    onSaveSync: (save: SaveData) => void,
  ) {
    this.container = container;
    this.saveData = structuredClone(initialSave);
    this.onHudUpdate = onHudUpdate;
    this.onSaveSync = onSaveSync;

    // Detect software WebGL cleanly via renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(width, height);
    this.applyQualitySettings();

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.12, 260);

    // Studio RoomEnvironment IBL so metals, glass, and vehicle paint reflect naturally
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    // Lighting rig: warm overcast break sun + cool hemisphere sky/ground fill + fog
    this.hemiLight = new THREE.HemisphereLight(0x8c9eb0, 0x3b352c, 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe0b8, 1.75);
    this.sunLight.position.set(32, 48, 22);
    this.sunLight.castShadow = !this.isSoftwareGl && this.saveData.settings.graphicsQuality !== 'low';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.showcaseLight = new THREE.PointLight(0xfff1dc, 0, 14, 1.4);
    this.scene.add(this.showcaseLight);

    this.textures = createProceduralTextureSet(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildDeadMileWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.truck = buildSurvivalTruck(this.saveData.vehicle, this.textures, this.isSoftwareGl);
    this.scene.add(this.truck.root);

    this.survivor = buildSurvivorRig(this.saveData.character, this.textures, this.isSoftwareGl);
    this.scene.add(this.survivor.root);

    // Pooled InstancedMesh Particles
    const partGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 0,
        color: new THREE.Color(0xffc857),
      });
      _m1.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _m1);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.scene.add(this.particleMesh);

    // Pooled InstancedMesh Bullet Tracers
    const tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1.35);
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });
    this.tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, TRACER_POOL_SIZE);
    this.tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tracerMesh.frustumCulled = false;
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      this.tracers.push({ active: false, x: 0, y: -50, z: 0, dx: 0, dy: 0, dz: -1, life: 0 });
      _m1.makeScale(0, 0, 0);
      this.tracerMesh.setMatrixAt(i, _m1);
    }
    this.scene.add(this.tracerMesh);

    const vehStats = computeVehicleStats(this.saveData.upgrades);
    this.vehicleState = {
      x: 0,
      z: 17,
      heading: 0,
      speed: 0,
      steerAngle: 0,
      fuel: vehStats.maxFuel,
      maxFuel: vehStats.maxFuel,
      hp: vehStats.maxHp,
      maxHp: vehStats.maxHp,
    };

    this.applyAtmosphereSettings();
    this.resetRunState();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindInputEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.updateCamera(0.016);
    this.renderer.render(this.scene, this.camera);
    this.renderer.domElement.dataset.frames = '1';
    this.emitHudSnapshot();
    this.scheduleNextFrame();
  }

  private applyQualitySettings(): void {
    const q = this.saveData.settings.graphicsQuality;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else {
      const ratioCap = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap));
      this.renderer.shadowMap.enabled = q !== 'low';
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  private applyAtmosphereSettings(): void {
    const night = this.saveData.settings.nightMode;
    const skyColor = night ? 0x0b0e14 : 0x3b424c;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, night ? 0.018 : 0.0115);

    this.hemiLight.intensity = night ? 0.34 : 0.95;
    this.hemiLight.color.setHex(night ? 0x2d3a54 : 0x9aa8b8);
    this.sunLight.intensity = night ? 0.45 : 1.75;
    this.sunLight.color.setHex(night ? 0x7fa2d1 : 0xffe0b8);
    this.renderer.toneMappingExposure = night ? 1.05 : 1.12;

    this.updateHeadlights();
  }

  private updateHeadlights(): void {
    const active = this.headlightsOn && this.vehicleState.hp > 0;
    const intensity = active ? (this.saveData.settings.nightMode ? 55 : 28) : 0;
    this.truck.headlightSpotL.intensity = intensity;
    this.truck.headlightSpotR.intensity = intensity;
    this.truck.headlightMat.emissiveIntensity = active ? 1.8 : 0.08;
  }

  public resetRunState(): void {
    const vehStats = computeVehicleStats(this.saveData.upgrades);
    this.inVehicle = false;
    this.playerPos = { x: -2.6, y: 0, z: 21.0 };
    this.playerVelY = 0;
    this.playerOnGround = true;
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.playerHp = 100;
    this.playerMaxHp = 100;
    this.stamina = 100;
    this.gaitDistance = 0;

    this.vehicleState = {
      x: 0,
      z: 17,
      heading: 0,
      speed: 0,
      steerAngle: 0,
      fuel: vehStats.maxFuel,
      maxFuel: vehStats.maxFuel,
      hp: vehStats.maxHp,
      maxHp: vehStats.maxHp,
    };
    this.headlightsOn = true;
    this.updateHeadlights();
    this.truck.setDamageWear(1);

    this.weaponRuntime = createInitialWeaponRuntime();
    this.survivor.setActiveWeapon(this.weaponRuntime.activeWeapon);
    this.survivor.setFirstPersonHideBody(false);
    this.survivor.root.visible = true;

    this.turretRuntime = { heat: 0, overheated: false, cooldownTimer: 0, fireCooldown: 0 };
    this.turretYawAngle = 0;
    this.score = 0;
    this.zombiesEliminated = 0;
    this.lootCollected = 0;
    this.elapsedRunTime = 0;
    this.outcome = 'none';
    this.endSummary = null;
    this.defeatDelayTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    // Reset loot containers
    for (const lv of this.world.lootVisuals) {
      lv.data.collected = false;
      lv.lid.rotation.x = 0;
      lv.beacon.visible = true;
    }

    // Rebuild zombie instances cleanly
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = this.world.zombieSpawns.map((sp, idx) => {
      const spec = ZOMBIE_SPECS[sp.type];
      const rig = buildZombieRig(sp.type, this.textures, this.isSoftwareGl);
      rig.root.position.set(sp.x, 0, sp.z);
      this.scene.add(rig.root);
      return {
        sim: {
          id: sp.id,
          type: sp.type,
          x: sp.x,
          z: sp.z,
          homeX: sp.x,
          homeZ: sp.z,
          facing: Math.PI,
          hp: spec.maxHp,
          aiState: 'idle',
          stateTimer: 0.4 + (idx % 4) * 0.35,
          wanderAngle: idx * 1.4,
          deadTimer: 0,
          hitFlashTimer: 0,
        },
        rig,
        seed: idx * 1.73,
      };
    });

    this.syncWorldTransforms();
    this.emitHudSnapshot();
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    document.body.dataset.state =
      nextPhase === 'playing'
        ? 'playing'
        : nextPhase === 'paused'
          ? 'paused'
          : nextPhase === 'gameover'
            ? 'gameover'
            : 'title';

    if (nextPhase !== 'playing') {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.sound.silenceLoops();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.sound.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.renderer.domElement.focus?.();
    }

    // Ensure survivor and truck are visible in customisation views
    if (nextPhase === 'customise-character') {
      this.survivor.root.visible = true;
      this.survivor.setFirstPersonHideBody(false);
      this.showcaseOrbitYaw = Math.PI - 0.55;
      this.syncWorldTransforms();
      this.updateCamera(10);
      this.renderer.render(this.scene, this.camera);
    } else if (nextPhase === 'customise-vehicle') {
      this.showcaseOrbitYaw = Math.PI - 0.65;
      this.syncWorldTransforms();
      this.updateCamera(10);
      this.renderer.render(this.scene, this.camera);
    } else if (nextPhase === 'title') {
      this.syncWorldTransforms();
      this.updateCamera(10);
      this.renderer.render(this.scene, this.camera);
    }
    this.emitHudSnapshot();
  }

  public startNewRun(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.resetRunState();
    this.setPhase('playing');
  }

  public updateSaveData(next: SaveData): void {
    this.saveData = structuredClone(next);
    this.sound.setVolume(this.saveData.settings.masterVolume, this.saveData.settings.muted);
    this.applyQualitySettings();
    this.applyAtmosphereSettings();

    this.survivor.rebuildCustomisation(this.saveData.character);
    this.truck.rebuildCustomisation(this.saveData.vehicle);

    const stats = computeVehicleStats(this.saveData.upgrades);
    const hpRatio = this.vehicleState.maxHp > 0 ? this.vehicleState.hp / this.vehicleState.maxHp : 1;
    const fuelRatio = this.vehicleState.maxFuel > 0 ? this.vehicleState.fuel / this.vehicleState.maxFuel : 1;
    this.vehicleState.maxHp = stats.maxHp;
    this.vehicleState.hp = Math.min(stats.maxHp, stats.maxHp * hpRatio);
    this.vehicleState.maxFuel = stats.maxFuel;
    this.vehicleState.fuel = Math.min(stats.maxFuel, stats.maxFuel * fuelRatio);

    this.syncWorldTransforms();
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    this.survivor.setFirstPersonHideBody(!this.inVehicle && this.cameraMode === 'first-person');
    this.sound.playUiClick();
    this.syncWorldTransforms();
    this.updateCamera(10);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  }

  public selectWeapon(w: WeaponId): void {
    if (this.inVehicle || this.weaponRuntime.activeWeapon === w) return;
    this.weaponRuntime.activeWeapon = w;
    this.weaponRuntime.isReloading = false;
    this.weaponRuntime.reloadTimer = 0;
    this.survivor.setActiveWeapon(w);
    this.sound.playUiClick();
    this.emitHudSnapshot();
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    if (this.inVehicle) {
      const safe = findSafeVehicleExitPosition(
        this.vehicleState.x,
        this.vehicleState.z,
        this.vehicleState.heading,
        this.world.colliders,
      );
      if (!safe) {
        return; // Blocked on all sides
      }
      this.inVehicle = false;
      this.vehicleState.speed *= 0.2;
      this.playerPos.x = safe.x;
      this.playerPos.z = safe.z;
      this.playerPos.y = 0;
      this.playerYaw = this.vehicleState.heading;
      this.survivor.root.visible = true;
      this.survivor.setFirstPersonHideBody(this.cameraMode === 'first-person');
      this.sound.silenceLoops();
      this.sound.playUiClick();
      this.syncWorldTransforms();
      this.updateCamera(10);
      this.renderer.render(this.scene, this.camera);
      this.emitHudSnapshot();
      return;
    }

    // Check nearby uncollected loot crate first
    for (const lv of this.world.lootVisuals) {
      if (lv.data.collected) continue;
      const d = Math.hypot(lv.data.x - this.playerPos.x, lv.data.z - this.playerPos.z);
      if (d <= 2.65) {
        lv.data.collected = true;
        lv.lid.rotation.x = -1.1;
        lv.beacon.visible = false;
        const { moneyAdded } = applyLootToInventory(this.saveData.inventory, lv.data.rewards);
        this.saveData.money += moneyAdded;
        this.score += 100;
        this.lootCollected += 1;
        this.sound.playLootPickup();
        this.spawnParticles(lv.data.x, 0.7, lv.data.z, 10, 0xfbbf24, 3.2);
        this.onSaveSync(structuredClone(this.saveData));
        this.renderer.render(this.scene, this.camera);
        this.emitHudSnapshot();
        return;
      }
    }

    // Check distance to truck to enter
    const distToTruck = Math.hypot(this.vehicleState.x - this.playerPos.x, this.vehicleState.z - this.playerPos.z);
    if (distToTruck <= 3.9) {
      this.inVehicle = true;
      this.playerYaw = 0;
      this.playerPitch = 0;
      this.survivor.root.visible = false;
      this.weaponRuntime.isReloading = false;
      this.sound.playUiClick();
      this.syncWorldTransforms();
      this.updateCamera(10);
      this.renderer.render(this.scene, this.camera);
      this.emitHudSnapshot();
    }
  }

  public useMedkit(): void {
    if (this.phase !== 'playing' || this.saveData.inventory.medkits <= 0 || this.playerHp >= this.playerMaxHp) {
      return;
    }
    this.saveData.inventory.medkits -= 1;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 45);
    this.sound.playLootPickup();
    this.onSaveSync(structuredClone(this.saveData));
    this.emitHudSnapshot();
  }

  public useFuelCanOnTruck(): void {
    if (this.phase !== 'playing' || this.saveData.inventory.fuelCans <= 0) return;
    if (this.vehicleState.fuel >= this.vehicleState.maxFuel - 0.5) return;
    const dist = Math.hypot(this.vehicleState.x - this.playerPos.x, this.vehicleState.z - this.playerPos.z);
    if (!this.inVehicle && dist > 4.5) return;
    this.saveData.inventory.fuelCans -= 1;
    this.vehicleState.fuel = Math.min(this.vehicleState.maxFuel, this.vehicleState.fuel + 38);
    this.sound.playLootPickup();
    this.onSaveSync(structuredClone(this.saveData));
    this.emitHudSnapshot();
  }

  public useRepairKitOnTruck(): void {
    if (this.phase !== 'playing' || this.saveData.inventory.repairKits <= 0) return;
    if (this.vehicleState.hp >= this.vehicleState.maxHp - 0.5) return;
    const dist = Math.hypot(this.vehicleState.x - this.playerPos.x, this.vehicleState.z - this.playerPos.z);
    if (!this.inVehicle && dist > 4.5) return;
    this.saveData.inventory.repairKits -= 1;
    this.vehicleState.hp = Math.min(this.vehicleState.maxHp, this.vehicleState.hp + 55);
    this.truck.setDamageWear(this.vehicleState.hp / this.vehicleState.maxHp);
    this.sound.playReload();
    this.onSaveSync(structuredClone(this.saveData));
    this.emitHudSnapshot();
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.updateHeadlights();
    this.sound.playUiClick();
    this.emitHudSnapshot();
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || this.inVehicle) return;
    if (startReload(this.weaponRuntime, this.saveData.inventory)) {
      this.sound.playReload();
      this.emitHudSnapshot();
    }
  }

  public setVirtualInput(patch: Partial<VirtualInputState>): void {
    Object.assign(this.virtualInput, patch);
  }

  public setShowcaseOrbit(deltaYaw: number): void {
    this.showcaseOrbitYaw += deltaYaw;
    this.updateCamera(10);
    this.renderer.render(this.scene, this.camera);
  }

  private bindInputEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.phase === 'playing') e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    const onBlur = () => {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.draggingLook = false;
    };

    const canvas = this.renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      this.sound.unlock();
      if (this.phase === 'customise-character' || this.phase === 'customise-vehicle') {
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        return;
      }
      if (this.phase !== 'playing') return;
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (e.button === 2) {
        this.mouseDownRight = true;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      const sens = 0.0036 * this.saveData.settings.mouseSensitivity;
      if (this.phase === 'customise-character' || this.phase === 'customise-vehicle') {
        if (this.draggingLook) {
          this.showcaseOrbitYaw -= (e.clientX - this.lastPointerX) * 0.01;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        }
        return;
      }
      if (this.phase !== 'playing') return;
      if (document.pointerLockElement === canvas) {
        this.playerYaw -= e.movementX * sens;
        this.playerPitch = Math.max(-0.55, Math.min(0.62, this.playerPitch - e.movementY * sens));
      } else if (this.draggingLook || this.mouseDownRight) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.playerYaw -= dx * sens;
        this.playerPitch = Math.max(-0.55, Math.min(0.62, this.playerPitch - dy * sens));
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 0) {
        this.mouseDownLeft = false;
        this.draggingLook = false;
      } else if (e.button === 2) {
        this.mouseDownRight = false;
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      if (this.phase === 'playing') e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);

    this.cleanupEvents = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    };
  }

  private cleanupEvents: () => void = () => {};

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
      polls++;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED && polls < 180) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 110);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.simTime += dt;

    // Handle one-shot key edges even in playing mode
    if (this.phase === 'playing') {
      if (this.justPressed.has('KeyE')) this.triggerInteract();
      if (this.justPressed.has('KeyV')) this.toggleCameraMode();
      if (this.justPressed.has('KeyR')) this.triggerReload();
      if (this.justPressed.has('KeyL')) this.toggleHeadlights();
      if (this.justPressed.has('KeyH')) this.useMedkit();
      if (this.justPressed.has('Digit1')) this.selectWeapon('pistol');
      if (this.justPressed.has('Digit2')) this.selectWeapon('rifle');
      if (this.justPressed.has('Digit3')) this.selectWeapon('bat');
    }
    this.justPressed.clear();

    // Update non-sim visual feedback timers
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.turretMuzzleTimer = Math.max(0, this.turretMuzzleTimer - dt);
    this.recoilAmount = Math.max(0, this.recoilAmount - dt * 0.25);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);

    this.truck.turretMuzzle.visible = this.turretMuzzleTimer > 0;
    this.survivor.muzzleFlash.visible = this.muzzleFlashTimer > 0;

    if (this.phase === 'playing') {
      if (this.defeatDelayTimer > 0) {
        this.defeatDelayTimer -= dt;
        if (this.defeatDelayTimer <= 0) {
          this.finishRun('defeat', this.pendingDefeatCause);
        }
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.elapsedRunTime += dt;
        this.stepGameplay(dt);
      }
    }

    this.stepParticlesAndTracers(dt);
    this.syncWorldTransforms();
    this.updateCamera(dt);

    // Move directional shadow box to follow active subject
    const focusX = this.inVehicle ? this.vehicleState.x : this.playerPos.x;
    const focusZ = this.inVehicle ? this.vehicleState.z : this.playerPos.z;
    this.sunLight.position.set(focusX + 26, 42, focusZ + 18);
    this.sunLight.target.position.set(focusX, 0, focusZ);

    // Pulse extraction beacon ring slightly
    const pulse = 1 + Math.sin(this.simTime * 3.2) * 0.08;
    this.world.beaconRing.scale.set(pulse, 1, pulse);

    this.renderer.render(this.scene, this.camera);
    this.renderer.domElement.dataset.frames = String(
      Number(this.renderer.domElement.dataset.frames || '0') + 1,
    );

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private stepGameplay(dt: number): void {
    // Apply virtual touch look deltas
    if (this.virtualInput.lookDeltaX !== 0 || this.virtualInput.lookDeltaY !== 0) {
      const sens = 0.0042 * this.saveData.settings.mouseSensitivity;
      this.playerYaw -= this.virtualInput.lookDeltaX * sens;
      this.playerPitch = Math.max(-0.55, Math.min(0.62, this.playerPitch - this.virtualInput.lookDeltaY * sens));
      this.virtualInput.lookDeltaX = 0;
      this.virtualInput.lookDeltaY = 0;
    }

    // 1. Update Vehicle or On-Foot Player
    if (this.inVehicle) {
      const throttle =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        this.virtualInput.moveY;
      const steer =
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        this.virtualInput.moveX;
      const brake = this.keys.has('Space') || this.virtualInput.braking;

      const clampedThrottle = Math.max(-1, Math.min(1, throttle));
      const clampedSteer = Math.max(-1, Math.min(1, steer));

      const res = stepVehicleKinematics(
        this.vehicleState,
        { throttle: clampedThrottle, steer: clampedSteer, brake },
        this.saveData.upgrades,
        dt,
        this.world.colliders,
      );

      // Suspension pitch/roll response
      const accelDiff = (this.vehicleState.speed - this.prevVehicleSpeed) / dt;
      this.prevVehicleSpeed = this.vehicleState.speed;
      const targetPitch = Math.max(-0.08, Math.min(0.08, -accelDiff * 0.0022));
      const targetRoll = Math.max(
        -0.1,
        Math.min(0.1, this.vehicleState.steerAngle * (this.vehicleState.speed / 16) * 0.18),
      );
      this.vehiclePitch += (targetPitch - this.vehiclePitch) * (1 - Math.exp(-8 * dt));
      this.vehicleRoll += (targetRoll - this.vehicleRoll) * (1 - Math.exp(-8 * dt));

      // Wheel rotation & steering visuals
      this.truck.wheels.flSteer.rotation.y = this.vehicleState.steerAngle;
      this.truck.wheels.frSteer.rotation.y = this.vehicleState.steerAngle;
      this.truck.wheels.flSpin.rotation.x -= res.wheelSpinDelta;
      this.truck.wheels.frSpin.rotation.x -= res.wheelSpinDelta;
      this.truck.wheels.rlSpin.rotation.x -= res.wheelSpinDelta;
      this.truck.wheels.rrSpin.rotation.x -= res.wheelSpinDelta;

      // Brake lights brighten on braking or reverse
      this.truck.brakeLightMat.emissiveIntensity = brake || clampedThrottle < -0.1 ? 2.4 : 0.45;

      if (res.impactSpeed > 6) {
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.sound.playImpact();
        this.truck.setDamageWear(this.vehicleState.hp / this.vehicleState.maxHp);
      }

      this.sound.updateVehicleAudio(true, this.vehicleState.speed, clampedThrottle, brake);

      // Keep player coordinates synced to vehicle cab
      this.playerPos.x = this.vehicleState.x;
      this.playerPos.z = this.vehicleState.z;

      // Turret aiming & firing (Left click or KeyF)
      const desiredTurretWorldYaw = this.vehicleState.heading + this.playerYaw;
      this.turretYawAngle = this.playerYaw;
      const turretFiring = this.mouseDownLeft || this.keys.has('KeyF') || this.virtualInput.firing;
      const tRes = stepTurret(
        this.turretRuntime,
        this.saveData.vehicle.mountedWeapon,
        turretFiring,
        this.saveData.inventory,
        this.saveData.upgrades,
        dt,
      );
      if (tRes.fired) {
        this.turretMuzzleTimer = 0.055;
        this.trauma = Math.min(1, this.trauma + 0.09);
        this.sound.playGunshot('turret');
        this.fireTurretShot(tRes.damage, desiredTurretWorldYaw);
      }

      // Vehicle ramming vs Zombies
      if (Math.abs(this.vehicleState.speed) > 4.5) {
        for (const z of this.zombies) {
          if (z.sim.aiState === 'dead') continue;
          const dist = Math.hypot(z.sim.x - this.vehicleState.x, z.sim.z - this.vehicleState.z);
          if (dist < 2.35) {
            const ramDmg = Math.abs(this.vehicleState.speed) * (z.sim.type === 'brute' ? 4.5 : 8.5);
            this.damageZombie(z, ramDmg, z.sim.x - this.vehicleState.x, z.sim.z - this.vehicleState.z, 3.8);
            this.vehicleState.speed *= 0.72;
            const vehHitDmg = z.sim.type === 'brute' ? 8 : 2;
            this.vehicleState.hp = Math.max(0, this.vehicleState.hp - vehHitDmg);
            this.truck.setDamageWear(this.vehicleState.hp / this.vehicleState.maxHp);
            this.sound.playImpact();
            this.hitstopTimer = 0.035;
          }
        }
      }
    } else {
      // On-Foot Movement
      this.sound.updateVehicleAudio(false, 0, 0, false);
      this.truck.brakeLightMat.emissiveIntensity = 0.2;

      const fwdInput =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        this.virtualInput.moveY;
      const strafeInput =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.virtualInput.moveX;

      const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprinting) && fwdInput > 0.1;
      const sprinting = wantSprint && this.stamina > 2;
      if (sprinting) {
        this.stamina = Math.max(0, this.stamina - 22 * dt);
      } else {
        this.stamina = Math.min(100, this.stamina + 16 * dt);
      }

      const aiming = this.mouseDownRight || this.keys.has('KeyQ') || this.virtualInput.aiming;
      const baseSpeed = aiming ? 3.3 : sprinting ? 7.6 : 4.9;

      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const rx = Math.cos(this.playerYaw);
      const rz = -Math.sin(this.playerYaw);

      let vx = fx * fwdInput + rx * strafeInput;
      let vz = fz * fwdInput + rz * strafeInput;
      const len = Math.hypot(vx, vz);
      if (len > 0.05) {
        vx = (vx / len) * baseSpeed;
        vz = (vz / len) * baseSpeed;
        this.currentMoveSpeed = baseSpeed;
        this.gaitDistance += baseSpeed * dt;
      } else {
        vx = 0;
        vz = 0;
        this.currentMoveSpeed = 0;
      }

      // Jump & gravity
      if (this.keys.has('Space') && this.playerOnGround) {
        this.playerVelY = 6.2;
        this.playerOnGround = false;
      }
      this.playerVelY -= 18 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
        this.playerOnGround = true;
      }

      // Resolve against world colliders + truck solid body
      const vehCollider = {
        id: 'truck_solid',
        minX: this.vehicleState.x - 1.35,
        maxX: this.vehicleState.x + 1.35,
        minZ: this.vehicleState.z - 2.35,
        maxZ: this.vehicleState.z + 2.35,
        height: 2.0,
      };
      const nextX = this.playerPos.x + vx * dt;
      const nextZ = this.playerPos.z + vz * dt;
      const resolved = resolveCircleWorldCollisions(nextX, nextZ, 0.52, [
        ...this.world.colliders,
        vehCollider,
      ]);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      // On-foot weapon timers & firing
      const wState = stepWeaponTimers(this.weaponRuntime, this.saveData.inventory, dt);
      if (wState.completedReload) {
        this.onSaveSync(structuredClone(this.saveData));
      }
      if (wState.meleeHitWindowActive) {
        this.performMeleeHitCheck();
        this.weaponRuntime.meleeHitApplied = true;
      }

      const wantFire = this.mouseDownLeft || this.keys.has('KeyF') || this.virtualInput.firing;
      if (wantFire) {
        const res = tryFireOnFootWeapon(this.weaponRuntime);
        if (res.fired) {
          if (res.kind === 'firearm') {
            const cfg = WEAPON_CONFIGS[this.weaponRuntime.activeWeapon];
            this.muzzleFlashTimer = 0.055;
            this.recoilAmount = Math.min(0.14, this.recoilAmount + cfg.recoilKick);
            this.trauma = Math.min(1, this.trauma + 0.08);
            this.sound.playGunshot(this.weaponRuntime.activeWeapon === 'rifle' ? 'rifle' : 'pistol');
            this.fireOnFootShot(cfg.damage, cfg.range, cfg.spread);
          } else if (res.kind === 'melee') {
            this.sound.playMeleeSwing(false);
          }
        } else if (res.kind === 'empty') {
          this.triggerReload();
        }
      }
    }

    // 2. Step Zombie AI (with Attack Token Pool <= 3 concurrent windups)
    const targetX = this.inVehicle ? this.vehicleState.x : this.playerPos.x;
    const targetZ = this.inVehicle ? this.vehicleState.z : this.playerPos.z;
    let activeAttackers = 0;
    for (const z of this.zombies) {
      if (z.sim.aiState === 'windup' || z.sim.aiState === 'attack') activeAttackers++;
    }

    for (const z of this.zombies) {
      const canClaim = activeAttackers < 3;
      const aiRes = stepZombieAI(z.sim, targetX, targetZ, this.inVehicle, canClaim, dt);
      if (aiRes.startedWindup) {
        activeAttackers++;
        this.sound.playZombieSound('groan', z.sim.type === 'brute');
      }
      if (aiRes.attackPlayerDmg > 0) {
        this.playerHp = Math.max(0, this.playerHp - aiRes.attackPlayerDmg);
        this.damageFlashTimer = 0.35;
        this.trauma = Math.min(1, this.trauma + 0.32);
        this.sound.playZombieSound('attack', z.sim.type === 'brute');
        if (this.playerHp <= 0 && this.defeatDelayTimer <= 0) {
          this.defeatDelayTimer = 0.55;
          this.pendingDefeatCause = `Defeated by ${ZOMBIE_SPECS[z.sim.type].label}`;
        }
      }
      if (aiRes.attackVehicleDmg > 0) {
        this.vehicleState.hp = Math.max(0, this.vehicleState.hp - aiRes.attackVehicleDmg);
        this.truck.setDamageWear(this.vehicleState.hp / this.vehicleState.maxHp);
        this.trauma = Math.min(1, this.trauma + 0.2);
        this.sound.playImpact();
      }

      // Keep living zombies out of solid walls
      if (z.sim.aiState !== 'dead') {
        const zRes = resolveCircleWorldCollisions(z.sim.x, z.sim.z, 0.55, this.world.colliders);
        z.sim.x = zRes.x;
        z.sim.z = zRes.z;
      }
    }

    // 3. Check Mission Objective Completion (Reach Extraction Point!)
    const ex = this.world.extractionPoint;
    const activeX = this.inVehicle ? this.vehicleState.x : this.playerPos.x;
    const activeZ = this.inVehicle ? this.vehicleState.z : this.playerPos.z;
    const distToEx = Math.hypot(activeX - ex.x, activeZ - ex.z);
    if (distToEx <= ex.radius) {
      this.finishRun('victory', 'Reached the Highway 9 Evacuation Checkpoint');
    }
  }

  private fireOnFootShot(damage: number, range: number, spread: number): void {
    const yaw = this.playerYaw + (Math.random() - 0.5) * spread;
    const pitch = this.playerPitch + (Math.random() - 0.5) * spread * 0.6;
    const ox = this.playerPos.x;
    const oy = this.playerPos.y + 1.48;
    const oz = this.playerPos.z;

    const dx = -Math.sin(yaw) * Math.cos(pitch);
    const dy = Math.sin(pitch);
    const dz = -Math.cos(yaw) * Math.cos(pitch);

    this.castBulletRay(ox, oy, oz, dx, dy, dz, range, damage);
  }

  private fireTurretShot(damage: number, worldYaw: number): void {
    const cfg = MOUNTED_WEAPON_CONFIGS[this.saveData.vehicle.mountedWeapon];
    const yaw = worldYaw + (Math.random() - 0.5) * cfg.spread;
    const pitch = this.playerPitch * 0.5 + (Math.random() - 0.5) * cfg.spread * 0.4;

    // Turret muzzle position in world space (bed is ~1.3m behind vehicle center, y=1.8m)
    const sinH = Math.sin(this.vehicleState.heading);
    const cosH = Math.cos(this.vehicleState.heading);
    const ox = this.vehicleState.x + sinH * 1.3;
    const oy = 1.92;
    const oz = this.vehicleState.z + cosH * 1.3;

    const dx = -Math.sin(yaw) * Math.cos(pitch);
    const dy = Math.sin(pitch);
    const dz = -Math.cos(yaw) * Math.cos(pitch);

    this.castBulletRay(ox, oy, oz, dx, dy, dz, cfg.range, damage);
  }

  private castBulletRay(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    range: number,
    damage: number,
  ): void {
    this.spawnTracer(ox + dx * 0.6, oy + dy * 0.6, oz + dz * 0.6, dx, dy, dz);

    let closestT = range;
    let hitZombie: ActiveZombie | null = null;

    // Ray vs Zombie cylinder/sphere check
    for (const z of this.zombies) {
      if (z.sim.aiState === 'dead') continue;
      const spec = ZOMBIE_SPECS[z.sim.type];
      const zCenterY = z.sim.type === 'brute' ? 1.25 : 0.95;
      const toZx = z.sim.x - ox;
      const toZy = zCenterY - oy;
      const toZz = z.sim.z - oz;
      const proj = toZx * dx + toZy * dy + toZz * dz;
      if (proj < 0 || proj > closestT) continue;
      const px = ox + dx * proj;
      const py = oy + dy * proj;
      const pz = oz + dz * proj;
      const horizDist = Math.hypot(px - z.sim.x, pz - z.sim.z);
      const vertDist = Math.abs(py - zCenterY);
      if (horizDist <= spec.hitRadius && vertDist <= (z.sim.type === 'brute' ? 1.35 : 0.95)) {
        closestT = proj;
        hitZombie = z;
      }
    }

    if (hitZombie) {
      const hx = ox + dx * closestT;
      const hy = oy + dy * closestT;
      const hz = oz + dz * closestT;
      this.spawnParticles(hx, hy, hz, 8, 0x8b2626, 3.4);
      this.damageZombie(hitZombie, damage, dx, dz, 0.7);
      this.hitMarkerTimer = 0.14;
    } else {
      const hx = ox + dx * Math.min(range, 28);
      const hy = Math.max(0.05, oy + dy * Math.min(range, 28));
      const hz = oz + dz * Math.min(range, 28);
      if (hy <= 0.12) {
        this.spawnParticles(hx, 0.08, hz, 4, 0x9ca3af, 2.2);
      }
    }
  }

  private performMeleeHitCheck(): void {
    const cfg = WEAPON_CONFIGS.bat;
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);
    let hitAny = false;

    for (const z of this.zombies) {
      if (z.sim.aiState === 'dead') continue;
      const dx = z.sim.x - this.playerPos.x;
      const dz = z.sim.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= cfg.range) {
        const dot = (dx * fx + dz * fz) / Math.max(0.001, dist);
        if (dot > 0.25) {
          this.damageZombie(z, cfg.damage, dx / Math.max(0.1, dist), dz / Math.max(0.1, dist), 2.4);
          this.spawnParticles(z.sim.x, 1.15, z.sim.z, 10, 0x8b2626, 3.8);
          hitAny = true;
        }
      }
    }

    if (hitAny) {
      this.sound.playMeleeSwing(true);
      this.hitMarkerTimer = 0.18;
      this.hitstopTimer = 0.045;
      this.trauma = Math.min(1, this.trauma + 0.22);
    }
  }

  private damageZombie(
    z: ActiveZombie,
    dmg: number,
    dirX: number,
    dirZ: number,
    knockback: number,
  ): void {
    z.sim.hp -= dmg;
    z.sim.hitFlashTimer = 0.08;
    const len = Math.hypot(dirX, dirZ) || 1;
    const kbScale = z.sim.type === 'brute' ? 0.35 : 1.0;
    z.sim.x += (dirX / len) * knockback * kbScale;
    z.sim.z += (dirZ / len) * knockback * kbScale;

    if (z.sim.hp <= 0) {
      z.sim.hp = 0;
      z.sim.aiState = 'dead';
      z.sim.deadTimer = 0;
      const spec = ZOMBIE_SPECS[z.sim.type];
      this.score += spec.scoreValue;
      this.saveData.money += spec.moneyReward;
      this.zombiesEliminated += 1;
      this.saveData.stats.zombiesDefeated += 1;
      this.spawnParticles(z.sim.x, 1.0, z.sim.z, 14, 0x5c2020, 4.2);
      this.sound.playZombieSound('hit', z.sim.type === 'brute');
    } else {
      this.sound.playZombieSound('hit', z.sim.type === 'brute');
    }
  }

  private finishRun(outcome: 'victory' | 'defeat', cause: string): void {
    this.outcome = outcome;
    if (outcome === 'victory') {
      this.score += 500;
      this.saveData.money += 150;
      this.saveData.stats.missionsCompleted += 1;
    }
    if (this.score > this.saveData.stats.bestScore) {
      this.saveData.stats.bestScore = this.score;
    }
    this.endSummary = {
      score: this.score,
      bestScore: this.saveData.stats.bestScore,
      zombiesEliminated: this.zombiesEliminated,
      lootCollected: this.lootCollected,
      elapsedSeconds: Math.round(this.elapsedRunTime),
      cause,
    };
    this.onSaveSync(structuredClone(this.saveData));
    this.setPhase('gameover');
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (Math.random() - 0.5) * speed * 2;
      p.vy = Math.random() * speed * 1.4;
      p.vz = (Math.random() - 0.5) * speed * 2;
      p.life = 0;
      p.maxLife = 0.25 + Math.random() * 0.25;
      p.scale = 0.7 + Math.random() * 0.9;
      p.color.setHex(colorHex);
    }
  }

  private spawnTracer(x: number, y: number, z: number, dx: number, dy: number, dz: number): void {
    const tr = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % TRACER_POOL_SIZE;
    tr.active = true;
    tr.x = x;
    tr.y = y;
    tr.z = z;
    tr.dx = dx;
    tr.dy = dy;
    tr.dz = dz;
    tr.life = 0.085;
  }

  private stepParticlesAndTracers(dt: number): void {
    let pDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      pDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _m1.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _m1);
        continue;
      }
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      _v1.set(p.x, p.y, p.z);
      _q1.identity();
      _scaleVec.set(s, s, s);
      _m1.compose(_v1, _q1, _scaleVec);
      this.particleMesh.setMatrixAt(i, _m1);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (pDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    let tDirty = false;
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tDirty = true;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        _m1.makeScale(0, 0, 0);
        this.tracerMesh.setMatrixAt(i, _m1);
        continue;
      }
      tr.x += tr.dx * 115 * dt;
      tr.y += tr.dy * 115 * dt;
      tr.z += tr.dz * 115 * dt;
      _v1.set(tr.x, tr.y, tr.z);
      _v2.set(tr.dx, tr.dy, tr.dz);
      _q1.setFromUnitVectors(_v3.set(0, 0, 1), _v2);
      _scaleVec.set(1, 1, 1);
      _m1.compose(_v1, _q1, _scaleVec);
      this.tracerMesh.setMatrixAt(i, _m1);
    }
    if (tDirty) {
      this.tracerMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private syncWorldTransforms(): void {
    // Truck
    this.truck.root.position.set(this.vehicleState.x, 0, this.vehicleState.z);
    this.truck.root.rotation.y = this.vehicleState.heading;
    this.truck.bodyPivot.rotation.x = this.vehiclePitch;
    this.truck.bodyPivot.rotation.z = this.vehicleRoll;
    this.truck.turretYaw.rotation.y = this.turretYawAngle;

    // Survivor
    this.survivor.root.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.survivor.root.rotation.y = this.playerYaw;
    const isFpOnFoot = !this.inVehicle && this.cameraMode === 'first-person' && this.phase === 'playing';
    animateSurvivorRig(this.survivor, {
      gaitDistance: this.gaitDistance,
      moveSpeed: this.currentMoveSpeed,
      aiming: this.mouseDownRight || this.keys.has('KeyQ') || this.virtualInput.aiming,
      recoil: this.recoilAmount,
      meleeSwingTimer: this.weaponRuntime.meleeSwingTimer,
      isReloading: this.weaponRuntime.isReloading,
      activeWeapon: this.weaponRuntime.activeWeapon,
      time: this.simTime,
      firstPerson: isFpOnFoot,
      relaxedShowcase: this.phase === 'customise-character',
    });

    // Zombies
    for (const z of this.zombies) {
      z.rig.root.position.set(z.sim.x, 0, z.sim.z);
      z.rig.root.rotation.y = z.sim.facing + Math.PI;
      animateZombieRig(
        z.rig,
        z.sim.type,
        z.sim.aiState,
        z.sim.stateTimer,
        z.sim.hitFlashTimer,
        z.sim.deadTimer,
        this.simTime,
        z.seed,
      );
    }

    // Loot beacons gentle bob
    for (let i = 0; i < this.world.lootVisuals.length; i++) {
      const lv = this.world.lootVisuals[i];
      if (!lv.data.collected) {
        lv.beacon.rotation.y = this.simTime * 1.8 + i;
        lv.beacon.position.y = 1.08 + Math.sin(this.simTime * 2.6 + i) * 0.08;
      }
    }
  }

  private updateCamera(dt: number): void {
    const dampK = 1 - Math.exp(-10 * dt);
    let desiredPosX = 0;
    let desiredPosY = 3;
    let desiredPosZ = 24;
    let desiredLookX = 0;
    let desiredLookY = 1.5;
    let desiredLookZ = 15;
    let targetFov = 66;

    if (this.phase === 'title') {
      this.showcaseLight.intensity = 0;
      // Live world showcase orbit framing the survival pickup truck & highway ahead
      const ang = Math.sin(this.simTime * 0.22) * 0.35 + 0.55;
      desiredPosX = this.vehicleState.x + Math.sin(ang) * 7.8;
      desiredPosY = 2.85 + Math.sin(this.simTime * 0.35) * 0.25;
      desiredPosZ = this.vehicleState.z + Math.cos(ang) * 7.2;
      desiredLookX = this.vehicleState.x - 0.8;
      desiredLookY = 1.35;
      desiredLookZ = this.vehicleState.z - 2.2;
    } else if (this.phase === 'customise-character') {
      const rightX = Math.cos(this.showcaseOrbitYaw);
      const rightZ = -Math.sin(this.showcaseOrbitYaw);
      desiredPosX = this.playerPos.x + Math.sin(this.showcaseOrbitYaw) * 2.45;
      desiredPosY = 1.35;
      desiredPosZ = this.playerPos.z + Math.cos(this.showcaseOrbitYaw) * 2.45;
      desiredLookX = this.playerPos.x - rightX * 0.42;
      desiredLookY = 1.04;
      desiredLookZ = this.playerPos.z - rightZ * 0.42;
      this.showcaseLight.position.set(desiredPosX, 2.2, desiredPosZ);
      this.showcaseLight.intensity = 2.8;
    } else if (this.phase === 'customise-vehicle') {
      const rightX = Math.cos(this.showcaseOrbitYaw);
      const rightZ = -Math.sin(this.showcaseOrbitYaw);
      desiredPosX = this.vehicleState.x + Math.sin(this.showcaseOrbitYaw) * 5.6;
      desiredPosY = 2.15;
      desiredPosZ = this.vehicleState.z + Math.cos(this.showcaseOrbitYaw) * 5.6;
      desiredLookX = this.vehicleState.x - rightX * 0.95;
      desiredLookY = 1.05;
      desiredLookZ = this.vehicleState.z - rightZ * 0.95;
      this.showcaseLight.position.set(desiredPosX, 3.2, desiredPosZ);
      this.showcaseLight.intensity = 3.5;
    } else if (this.inVehicle) {
      this.showcaseLight.intensity = 0;
      const sinH = Math.sin(this.vehicleState.heading);
      const cosH = Math.cos(this.vehicleState.heading);
      if (this.cameraMode === 'first-person') {
        // Inside driver cab looking over hood
        desiredPosX = this.vehicleState.x - cosH * 0.36 + sinH * 0.15;
        desiredPosY = 1.62 + this.vehiclePitch * 0.4;
        desiredPosZ = this.vehicleState.z + sinH * 0.36 + cosH * 0.15;
        const lookYaw = this.vehicleState.heading + this.playerYaw;
        desiredLookX = desiredPosX - Math.sin(lookYaw) * 14;
        desiredLookY = desiredPosY + Math.sin(this.playerPitch) * 10;
        desiredLookZ = desiredPosZ - Math.cos(lookYaw) * 14;
        targetFov = 74;
      } else {
        // Third-person chase camera
        const camYaw = this.vehicleState.heading + this.playerYaw;
        const dist = 7.6;
        desiredPosX = this.vehicleState.x + Math.sin(camYaw) * dist;
        desiredPosY = 3.25 - Math.sin(this.playerPitch) * 2.2;
        desiredPosZ = this.vehicleState.z + Math.cos(camYaw) * dist;
        desiredLookX = this.vehicleState.x - Math.sin(camYaw) * 5;
        desiredLookY = 1.45;
        desiredLookZ = this.vehicleState.z - Math.cos(camYaw) * 5;
        targetFov = 68 + Math.min(10, Math.abs(this.vehicleState.speed) * 0.4);
      }
    } else {
      this.showcaseLight.intensity = 0;
      // On-foot camera
      const eyeY = this.playerPos.y + 1.62;
      if (this.cameraMode === 'first-person') {
        desiredPosX = this.playerPos.x;
        desiredPosY = eyeY;
        desiredPosZ = this.playerPos.z;
        desiredLookX = desiredPosX - Math.sin(this.playerYaw) * 12;
        desiredLookY = eyeY + Math.sin(this.playerPitch) * 12;
        desiredLookZ = desiredPosZ - Math.cos(this.playerYaw) * 12;
        targetFov = this.mouseDownRight || this.keys.has('KeyQ') ? 54 : 72;
      } else {
        const aimZoom = this.mouseDownRight || this.keys.has('KeyQ') ? 2.4 : 3.85;
        const shoulderRight = 0.52;
        const rx = Math.cos(this.playerYaw) * shoulderRight;
        const rz = -Math.sin(this.playerYaw) * shoulderRight;
        desiredPosX = this.playerPos.x + Math.sin(this.playerYaw) * aimZoom + rx;
        desiredPosY = eyeY + 0.52 - Math.sin(this.playerPitch) * 1.4;
        desiredPosZ = this.playerPos.z + Math.cos(this.playerYaw) * aimZoom + rz;

        // Wall pull-in check against world AABBs
        const pulled = this.pullInCameraFromWalls(
          this.playerPos.x,
          eyeY,
          this.playerPos.z,
          desiredPosX,
          desiredPosY,
          desiredPosZ,
        );
        desiredPosX = pulled.x;
        desiredPosY = pulled.y;
        desiredPosZ = pulled.z;

        desiredLookX = this.playerPos.x - Math.sin(this.playerYaw) * 8 + rx * 0.5;
        desiredLookY = eyeY + Math.sin(this.playerPitch) * 6;
        desiredLookZ = this.playerPos.z - Math.cos(this.playerYaw) * 8 + rz * 0.5;
        targetFov = this.mouseDownRight || this.keys.has('KeyQ') ? 56 : 66;
      }
    }

    if (this.cameraMode === 'first-person' && this.phase === 'playing') {
      this.camPos.set(desiredPosX, desiredPosY, desiredPosZ);
      this.camLook.set(desiredLookX, desiredLookY, desiredLookZ);
    } else {
      this.camPos.lerp(_v1.set(desiredPosX, desiredPosY, desiredPosZ), dampK);
      this.camLook.lerp(_v2.set(desiredLookX, desiredLookY, desiredLookZ), dampK);
    }

    // Trauma camera shake
    const shake = this.trauma * this.trauma * 0.14;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    this.camera.position.set(this.camPos.x + sx, Math.max(0.45, this.camPos.y + sy), this.camPos.z);
    this.camera.lookAt(this.camLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * dampK;
      this.camera.updateProjectionMatrix();
    }
  }

  private pullInCameraFromWalls(
    ox: number,
    oy: number,
    oz: number,
    tx: number,
    ty: number,
    tz: number,
  ): { x: number; y: number; z: number } {
    _rayOrigin.set(ox, oy, oz);
    _rayDir.set(tx - ox, ty - oy, tz - oz);
    const maxDist = _rayDir.length();
    if (maxDist < 0.01) return { x: tx, y: ty, z: tz };
    _rayDir.divideScalar(maxDist);

    let bestT = maxDist;
    for (const c of this.world.colliders) {
      if (!c.blocksCamera) continue;
      // Slab intersection in XZ + Y height check
      const invX = Math.abs(_rayDir.x) > 1e-5 ? 1 / _rayDir.x : 1e6;
      const invZ = Math.abs(_rayDir.z) > 1e-5 ? 1 / _rayDir.z : 1e6;
      const t1 = (c.minX - ox) * invX;
      const t2 = (c.maxX - ox) * invX;
      const t3 = (c.minZ - oz) * invZ;
      const t4 = (c.maxZ - oz) * invZ;
      const tMin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
      const tMax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
      if (tMax >= 0 && tMin <= tMax && tMin > 0.2 && tMin < bestT) {
        const hitY = oy + _rayDir.y * tMin;
        if (hitY <= c.height + 0.2) {
          bestT = Math.max(0.65, tMin - 0.35);
        }
      }
    }

    return {
      x: ox + _rayDir.x * bestT,
      y: oy + _rayDir.y * bestT,
      z: oz + _rayDir.z * bestT,
    };
  }

  private getInteractionPrompt(): string | null {
    if (this.phase !== 'playing') return null;
    if (this.inVehicle) {
      return 'E · Exit Vehicle';
    }
    for (const lv of this.world.lootVisuals) {
      if (lv.data.collected) continue;
      const d = Math.hypot(lv.data.x - this.playerPos.x, lv.data.z - this.playerPos.z);
      if (d <= 2.65) {
        return `E · Loot ${lv.data.label}`;
      }
    }
    const distTruck = Math.hypot(this.vehicleState.x - this.playerPos.x, this.vehicleState.z - this.playerPos.z);
    if (distTruck <= 3.9) {
      return 'E · Enter Survival Truck';
    }
    return null;
  }

  private computeObjectiveState(): ObjectiveState {
    const stationLootIds = new Set(['loot_station_pump', 'loot_station_store_1', 'loot_station_store_2']);
    let stationLootedCount = 0;
    for (const lv of this.world.lootVisuals) {
      if (stationLootIds.has(lv.data.id) && lv.data.collected) {
        stationLootedCount++;
      }
    }

    const activeX = this.inVehicle ? this.vehicleState.x : this.playerPos.x;
    const activeZ = this.inVehicle ? this.vehicleState.z : this.playerPos.z;
    const distanceToExtraction = Math.round(
      Math.hypot(activeX - this.world.extractionPoint.x, activeZ - this.world.extractionPoint.z),
    );

    let stage: ObjectiveState['stage'] = 'explore-station';
    if (this.outcome === 'victory') {
      stage = 'completed';
    } else if (stationLootedCount >= 2 || activeZ < -95) {
      stage = this.inVehicle ? 'reach-extraction' : 'return-to-truck';
    }

    return {
      stage,
      stationLootedCount,
      stationLootTarget: 2,
      zombiesEliminated: this.zombiesEliminated,
      distanceToExtraction,
    };
  }

  private emitHudSnapshot(): void {
    const snap: HudSnapshot = {
      phase: this.phase,
      cameraMode: this.cameraMode,
      inVehicle: this.inVehicle,
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      stamina: Math.round(this.stamina),
      vehicleHp: Math.round(this.vehicleState.hp),
      vehicleMaxHp: this.vehicleState.maxHp,
      fuel: Math.round(this.vehicleState.fuel),
      maxFuel: this.vehicleState.maxFuel,
      speedKmh: Math.round(Math.abs(this.vehicleState.speed) * 3.6),
      headlightsOn: this.headlightsOn,
      activeWeapon: this.weaponRuntime.activeWeapon,
      magAmmo: { ...this.weaponRuntime.magAmmo },
      isReloading: this.weaponRuntime.isReloading,
      reloadProgress: this.weaponRuntime.isReloading
        ? 1 - this.weaponRuntime.reloadTimer / WEAPON_CONFIGS[this.weaponRuntime.activeWeapon].reloadTime
        : 0,
      turretHeat: this.turretRuntime.heat,
      turretOverheated: this.turretRuntime.overheated,
      inventory: { ...this.saveData.inventory },
      money: this.saveData.money,
      score: this.score,
      interactionPrompt: this.getInteractionPrompt(),
      objective: this.computeObjectiveState(),
      hitMarkerTimer: this.hitMarkerTimer,
      damageFlashTimer: this.damageFlashTimer,
      outcome: this.outcome,
      endSummary: this.endSummary,
    };
    this.onHudUpdate(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupEvents();
    this.resizeObserver.disconnect();
    this.sound.dispose();
    this.textures.dispose();
    this.envTex.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
