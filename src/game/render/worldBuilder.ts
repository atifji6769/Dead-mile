import * as THREE from 'three';
import type { AABBCollider, LootContainerData, ZombieType } from '../core/types';
import type { ProceduralTextureSet } from './textures';

export interface LootVisual {
  data: LootContainerData;
  mesh: THREE.Group;
  lid: THREE.Mesh;
  beacon: THREE.Mesh;
}

export interface ZombieSpawnPoint {
  id: string;
  type: ZombieType;
  x: number;
  z: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: AABBCollider[];
  lootVisuals: LootVisual[];
  zombieSpawns: ZombieSpawnPoint[];
  extractionPoint: { x: number; z: number; radius: number };
  stationBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  beaconLight: THREE.PointLight;
  beaconRing: THREE.Mesh;
}

export function buildDeadMileWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const lootVisuals: LootVisual[] = [];

  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    height: number,
    blocksCamera = true,
  ) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      height,
      blocksCamera,
    });
  };

  // Materials
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dirtMap,
    bumpMap: textures.dirtBump,
    bumpScale: 0.08,
    roughness: 0.96,
    metalness: 0.02,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.05,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.05,
  });

  const rustMetalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.rustMetalMap,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.03,
    roughness: 0.65,
    metalness: 0.58,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f34,
    roughness: 0.52,
    metalness: 0.72,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x564332,
    roughness: 0.9,
    metalness: 0.02,
  });

  // 1. Continuous Wasteland Terrain (extends well past playable corridor to blend into horizon fog)
  const terrainGeo = new THREE.PlaneGeometry(340, 420);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrain = new THREE.Mesh(terrainGeo, groundMat);
  terrain.position.set(0, 0, -90);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Main Post-Apocalyptic Highway Asphalt (offset Y = 0.03 to prevent Z-fighting)
  const roadGeo = new THREE.PlaneGeometry(14.5, 290);
  roadGeo.rotateX(-Math.PI / 2);
  const road = new THREE.Mesh(roadGeo, asphaltMat);
  road.position.set(0, 0.03, -92);
  road.receiveShadow = true;
  group.add(road);

  // Gravel road shoulders + potholes / debris patches
  const potholeMat = new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.96 });
  [
    [-2.4, -14],
    [3.1, -38],
    [-1.2, -92],
    [2.8, -138],
    [-3.0, -168],
  ].forEach(([px, pz]) => {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.95, 10).rotateX(-Math.PI / 2), potholeMat);
    hole.position.set(px, 0.045, pz);
    group.add(hole);
  });

  // Helper: Concrete Jersey Barrier
  const barrierGeo = new THREE.BoxGeometry(3.2, 0.9, 0.65);
  function addBarrier(id: string, x: number, z: number, rotY = 0) {
    const mesh = new THREE.Mesh(barrierGeo, concreteMat);
    mesh.position.set(x, 0.45, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addCollider(id, x, z, 3.2 * cos + 0.65 * sin, 0.65 * cos + 3.2 * sin, 0.9, false);
  }

  // Highway edge barriers & damaged chicane barriers
  for (let bz = 26; bz >= -184; bz -= 18) {
    if (bz < -48 && bz > -88) {
      // Leave west shoulder open for Fuel Station turn-off
      addBarrier(`bar_r_${bz}`, 8.6, bz, 0.03);
    } else {
      addBarrier(`bar_l_${bz}`, -8.6, bz, -0.02);
      addBarrier(`bar_r_${bz}`, 8.6, bz, 0.02);
    }
  }
  // Damaged roadblock barriers creating tactical S-curve near checkpoint
  addBarrier('chk_bar_1', -3.2, -118, 0.28);
  addBarrier('chk_bar_2', 3.4, -124, -0.22);

  // 3. Abandoned Wrecked Cars & Overturned Bus (Composite multi-part groups)
  function addWreckedCar(
    id: string,
    x: number,
    z: number,
    rotY: number,
    colorHex: number,
    openDoor: boolean,
    overturned = false,
  ) {
    const car = new THREE.Group();
    car.position.set(x, overturned ? 0.85 : 0, z);
    car.rotation.y = rotY;
    if (overturned) car.rotation.z = Math.PI * 0.82;

    const carMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.78,
      metalness: 0.32,
      bumpMap: textures.rustMetalBump,
      bumpScale: 0.015,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.95 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 4.1), carMat);
    chassis.position.y = 0.56;
    chassis.castShadow = !isSoftwareGl;
    chassis.receiveShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 2.0), carMat);
    cabin.position.set(0, 1.12, 0.15);
    cabin.castShadow = !isSoftwareGl;
    car.add(chassis, cabin);

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateZ(Math.PI / 2);
    [
      [-0.9, -1.25],
      [0.9, -1.25],
      [-0.9, 1.25],
      [0.9, 1.25],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.36, wz);
      car.add(w);
    });

    if (openDoor) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.05), carMat);
      door.position.set(-1.26, 0.62, -0.2);
      door.rotation.y = 0.72;
      car.add(door);

      const poppedHood = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.1), carMat);
      poppedHood.position.set(0, 1.08, -1.45);
      poppedHood.rotation.x = 0.52;
      car.add(poppedHood);
    }

    group.add(car);
    addCollider(id, x, z, 2.3, 4.3, 1.5, false);
  }

  // Storytelling wrecks along highway
  addWreckedCar('wreck_sedan_1', -3.6, 2, 0.24, 0x5c362e, true, false);
  addWreckedCar('wreck_sedan_2', 4.1, -28, -0.42, 0x3b4856, false, false);
  addWreckedCar('wreck_overturned', -4.2, -96, 0.58, 0x6b6046, false, true);
  addWreckedCar('wreck_sedan_3', 3.8, -150, -0.18, 0x454d42, true, false);

  // Wrecked City Bus forming dramatic landmark & bottleneck at z = -42
  {
    const bus = new THREE.Group();
    bus.position.set(3.4, 0, -44);
    bus.rotation.y = -0.36;
    const busPaint = new THREE.MeshStandardMaterial({
      color: 0x8b6e32,
      roughness: 0.82,
      metalness: 0.25,
      bumpMap: textures.rustMetalBump,
      bumpScale: 0.02,
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.3, 8.6), busPaint);
    hull.position.y = 1.55;
    hull.castShadow = !isSoftwareGl;
    hull.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 8.2), rustMetalMat);
    roof.position.y = 2.75;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 7.6), darkSteelMat);
    winBand.position.y = 1.95;
    bus.add(hull, roof, winBand);
    group.add(bus);
    addCollider('wreck_bus', 3.4, -44, 3.8, 8.4, 2.8, true);
  }

  // 4. Outbreak Quarantine Warning Billboard (visible from spawn!)
  {
    const signGroup = new THREE.Group();
    signGroup.position.set(10.5, 0, -10);
    signGroup.rotation.y = -0.25;
    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 5.2, 8);
    const postL = new THREE.Mesh(postGeo, darkSteelMat);
    postL.position.set(-2.1, 2.6, 0);
    const postR = new THREE.Mesh(postGeo, darkSteelMat);
    postR.position.set(2.1, 2.6, 0);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.8, 0.18),
      new THREE.MeshStandardMaterial({
        map: textures.warningSignMap,
        roughness: 0.72,
        metalness: 0.15,
      }),
    );
    board.position.set(0, 4.1, 0);
    board.castShadow = !isSoftwareGl;
    signGroup.add(postL, postR, board);
    group.add(signGroup);
    addCollider('billboard_1', 10.5, -10, 5.4, 0.9, 5.0, true);
  }

  // 5. Explorable Abandoned Fuel Station ("RED ROCK FUEL") at West Side (x = -24, z = -68)
  const stationBounds = { minX: -38, maxX: -10, minZ: -86, maxZ: -50 };
  {
    // Concrete forecourt apron (Y = 0.04, slightly above terrain)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(28, 0.08, 36), concreteMat);
    pad.position.set(-24, 0.04, -68);
    pad.receiveShadow = true;
    group.add(pad);

    // Canopy Structure + Pillars + Weathered Sign
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 14.5), rustMetalMat);
    canopyRoof.position.set(-19, 4.7, -68);
    canopyRoof.castShadow = !isSoftwareGl;
    group.add(canopyRoof);

    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 1.15, 12.6),
      new THREE.MeshStandardMaterial({ map: textures.fuelSignMap, roughness: 0.6 }),
    );
    fascia.position.set(-13.2, 4.75, -68);
    group.add(fascia);

    [
      [-15.5, -62.5],
      [-15.5, -73.5],
      [-22.5, -62.5],
      [-22.5, -73.5],
    ].forEach(([px, pz], idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.5, 0.42), darkSteelMat);
      col.position.set(px, 2.25, pz);
      col.castShadow = !isSoftwareGl;
      group.add(col);
      addCollider(`canopy_col_${idx}`, px, pz, 0.55, 0.55, 4.5, true);
    });

    // Two Fuel Pump Islands
    const pumpRedMat = new THREE.MeshStandardMaterial({ color: 0x8e2c22, roughness: 0.55, metalness: 0.35 });
    [-65.5, -70.5].forEach((pz, idx) => {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 3.0), concreteMat);
      island.position.set(-19, 0.19, pz);
      const pumpBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.65, 1.15), pumpRedMat);
      pumpBody.position.set(-19, 1.08, pz);
      pumpBody.castShadow = !isSoftwareGl;
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.8), darkSteelMat);
      gauge.position.set(-19, 1.45, pz);
      group.add(island, pumpBody, gauge);
      addCollider(`fuel_pump_${idx}`, -19, pz, 1.5, 3.0, 2.0, false);
    });

    // Walkable Convenience Store / Garage Building (x = -33..-26, z = -76..-60)
    // Open doorway facing east toward pumps (x = -26, z = -68, gap 3.2m wide)
    const wallMat = concreteMat;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 16.4), rustMetalMat);
    bRoof.position.set(-30.5, 3.7, -68);
    bRoof.castShadow = !isSoftwareGl;
    group.add(bRoof);

    // Back wall (west)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.55, 16.0), wallMat);
    backWall.position.set(-34.4, 1.82, -68);
    backWall.castShadow = !isSoftwareGl;
    backWall.receiveShadow = true;
    group.add(backWall);
    addCollider('station_back', -34.4, -68, 0.5, 16.0, 3.6, true);

    // North & South side walls
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(8.0, 3.55, 0.4), wallMat);
    northWall.position.set(-30.5, 1.82, -75.8);
    northWall.castShadow = !isSoftwareGl;
    const southWall = northWall.clone();
    southWall.position.z = -60.2;
    group.add(northWall, southWall);
    addCollider('station_north', -30.5, -75.8, 8.0, 0.5, 3.6, true);
    addCollider('station_south', -30.5, -60.2, 8.0, 0.5, 3.6, true);

    // Front wall split around wide open doorway (z = -69.8..-66.2 open!)
    const frontWallN = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.55, 6.2), wallMat);
    frontWallN.position.set(-26.6, 1.82, -72.9);
    const frontWallS = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.55, 6.2), wallMat);
    frontWallS.position.set(-26.6, 1.82, -63.1);
    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 3.6), darkSteelMat);
    doorHeader.position.set(-26.6, 3.15, -68);
    group.add(frontWallN, frontWallS, doorHeader);
    addCollider('station_front_n', -26.6, -72.9, 0.5, 6.2, 3.6, true);
    addCollider('station_front_s', -26.6, -63.1, 0.5, 6.2, 3.6, true);

    // Interior Store Shelving, Counter & Oil Drums
    const shelfA = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 4.4), darkSteelMat);
    shelfA.position.set(-32.2, 1.0, -71.5);
    const shelfB = shelfA.clone();
    shelfB.position.z = -64.5;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 3.8), woodMat);
    counter.position.set(-29.2, 0.56, -63.4);
    group.add(shelfA, shelfB, counter);
    addCollider('shelf_a', -32.2, -71.5, 1.1, 4.4, 1.9, false);
    addCollider('shelf_b', -32.2, -64.5, 1.1, 4.4, 1.9, false);
    addCollider('counter', -29.2, -63.4, 1.0, 3.8, 1.1, false);

    // Rusted oil drums around station
    const drumGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.98, 12);
    [
      [-25.4, -61.2],
      [-25.2, -62.1],
      [-25.5, -74.6],
    ].forEach(([dx, dz], idx) => {
      const drum = new THREE.Mesh(drumGeo, idx === 1 ? pumpRedMat : rustMetalMat);
      drum.position.set(dx, 0.55, dz);
      drum.castShadow = !isSoftwareGl;
      group.add(drum);
      addCollider(`drum_${idx}`, dx, dz, 0.78, 0.78, 1.0, false);
    });

    // Subtle interior warm hanging bulb light so the store interior is readable
    const stationLight = new THREE.PointLight(0xffb86c, 16, 18, 1.5);
    stationLight.position.set(-30, 3.1, -68);
    group.add(stationLight);
  }

  // 6. Military Checkpoint & Extraction Zone Objective (z = -188)
  const extractionPoint = { x: 0, z: -188, radius: 7.5 };
  {
    const towerMat = darkSteelMat;
    [-9.5, 9.5].forEach((tx, idx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 0.6), towerMat);
      post.position.set(tx, 3.1, -190);
      post.castShadow = !isSoftwareGl;
      group.add(post);
      addCollider(`extract_post_${idx}`, tx, -190, 0.8, 0.8, 6.2, true);
    });
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(20, 1.1, 0.8), rustMetalMat);
    gantry.position.set(0, 6.1, -190);
    group.add(gantry);

    // Floodlights + glowing green/amber flare beacon so objective is visible down the highway
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.75 });
    const beaconRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.1, 32).rotateX(-Math.PI / 2), beaconMat);
    beaconRing.position.set(0, 0.07, -188);
    group.add(beaconRing);

    const beaconLight = new THREE.PointLight(0x4ade80, 26, 26, 1.5);
    beaconLight.position.set(0, 3.5, -188);
    group.add(beaconLight);

    // Guardhouse beside extraction
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.4), concreteMat);
    booth.position.set(-11.8, 1.4, -186);
    booth.castShadow = !isSoftwareGl;
    group.add(booth);
    addCollider('extract_booth', -11.8, -186, 3.5, 3.5, 2.8, true);

    // Add distant broken streetlights along highway
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
    const armGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
    for (let sz = 18; sz >= -180; sz -= 28) {
      const side = (sz / 28) % 2 === 0 ? -9.5 : 9.5;
      const pole = new THREE.Mesh(poleGeo, darkSteelMat);
      pole.position.set(side, 3.1, sz);
      const arm = new THREE.Mesh(armGeo, darkSteelMat);
      arm.position.set(side + (side < 0 ? 0.75 : -0.75), 6.1, sz);
      if (sz === -54 || sz === -110) pole.rotation.z = side < 0 ? -0.18 : 0.22; // Damaged leaning poles
      group.add(pole, arm);
    }

    // 7. Instanced Roadside Dead Trees & Rocks (performance-friendly!)
    const treeCount = 72;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 4.6, 6);
    trunkGeo.translate(0, 2.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.95 });
    const branchGeo = new THREE.ConeGeometry(1.35, 2.3, 7);
    branchGeo.translate(0, 3.2, 0);
    const upperBranchGeo = new THREE.ConeGeometry(0.92, 2.1, 7);
    upperBranchGeo.translate(0, 4.7, 0);
    const branchMat = new THREE.MeshStandardMaterial({ color: 0x323b2c, roughness: 0.92 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(branchGeo, branchMat, treeCount);
    const upperCrowns = new THREE.InstancedMesh(upperBranchGeo, branchMat, treeCount);
    trunks.castShadow = !isSoftwareGl;
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (16 + ((i * 19) % 38));
      const z = 34 - ((i * 23) % 245);
      // Keep Fuel Station clearing clear of trees
      if (x < -10 && x > -42 && z < -46 && z > -90) {
        dummy.position.set(x - 32, 0, z);
      } else {
        dummy.position.set(x, 0, z);
      }
      const s = 0.82 + ((i * 13) % 35) / 100;
      dummy.scale.set(s, s, s);
      dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      upperCrowns.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.24, 0.16, 0.2 + ((i * 7) % 12) / 100);
      crowns.setColorAt(i, tint);
      upperCrowns.setColorAt(i, tint);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    upperCrowns.computeBoundingSphere();
    group.add(trunks, crowns, upperCrowns);

    // Instanced Roadside Boulders / Natural Perimeter Ridges
    const rockCount = 54;
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x524c44, roughness: 0.94 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rx = side * (12.5 + ((i * 29) % 44));
      const rz = 32 - ((i * 17) % 245);
      if (rx < -9 && rx > -41 && rz < -48 && rz > -88) {
        dummy.position.set(rx - 30, 0.35, rz);
      } else {
        dummy.position.set(rx, 0.35, rz);
      }
      const s = 0.65 + ((i * 11) % 90) / 100;
      dummy.scale.set(s * 1.2, s * 0.75, s);
      dummy.rotation.set(i * 0.5, i * 1.1, 0);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.computeBoundingSphere();
    group.add(rocks);

    // 8. Loot Containers (Starting Crate, Highway Wreck Crate, & 4 Fuel Station Crates)
    const lootConfigs: LootContainerData[] = [
      {
        id: 'loot_start_cache',
        x: 5.2,
        y: 0,
        z: 11.5,
        label: 'Roadside Supply Cache',
        category: 'ammo',
        collected: false,
        rewards: { pistolAmmo: 16, rifleAmmo: 30, turretAmmo: 60, money: 45 },
      },
      {
        id: 'loot_bus_wreck',
        x: 0.2,
        y: 0,
        z: -42,
        label: 'Bus Wreckage Bag',
        category: 'supplies',
        collected: false,
        rewards: { medkits: 1, pistolAmmo: 12, scrapMaterials: 2, money: 55 },
      },
      {
        id: 'loot_station_pump',
        x: -17.4,
        y: 0.08,
        z: -68,
        label: 'Fuel Canister Pallet',
        category: 'fuel',
        collected: false,
        rewards: { fuelCans: 2, money: 50 },
      },
      {
        id: 'loot_station_store_1',
        x: -30.5,
        y: 0.08,
        z: -70.5,
        label: 'Store Supply Locker',
        category: 'ammo',
        collected: false,
        rewards: { rifleAmmo: 45, turretAmmo: 90, medkits: 1, money: 75 },
      },
      {
        id: 'loot_station_store_2',
        x: -30.8,
        y: 0.08,
        z: -64.8,
        label: 'Mechanic Repair Kit',
        category: 'repair',
        collected: false,
        rewards: { repairKits: 2, scrapMaterials: 4, money: 65 },
      },
      {
        id: 'loot_checkpoint_crate',
        x: -6.5,
        y: 0,
        z: -120,
        label: 'Military Ammo Trunk',
        category: 'ammo',
        collected: false,
        rewards: { turretAmmo: 120, rifleAmmo: 30, repairKits: 1, money: 90 },
      },
    ];

    const crateColors: Record<LootContainerData['category'], number> = {
      fuel: 0xb83728,
      ammo: 0x4b5c3b,
      repair: 0xc27d23,
      materials: 0x5c646d,
      supplies: 0x2f667a,
    };

    for (const cfg of lootConfigs) {
      const cg = new THREE.Group();
      cg.position.set(cfg.x, cfg.y, cfg.z);

      const boxMat = new THREE.MeshStandardMaterial({
        color: crateColors[cfg.category],
        roughness: 0.62,
        metalness: 0.35,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.65), boxMat);
      base.position.y = 0.28;
      base.castShadow = !isSoftwareGl;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.7), darkSteelMat);
      lid.position.y = 0.62;
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      beacon.position.y = 1.12;
      cg.add(base, lid, beacon);
      group.add(cg);

      lootVisuals.push({ data: cfg, mesh: cg, lid, beacon });
    }

    // 9. Zombie Spawns along Highway & Around Fuel Station
    const zombieSpawns: ZombieSpawnPoint[] = [
      // Early highway encounter (ahead of spawn, safe distance away)
      { id: 'z_w1', type: 'walker', x: -3.2, z: -12 },
      { id: 'z_w2', type: 'walker', x: 3.4, z: -20 },
      { id: 'z_r1', type: 'runner', x: -5.5, z: -34 },
      // Bus bottleneck
      { id: 'z_w3', type: 'walker', x: -2.0, z: -48 },
      // Fuel Station defenders
      { id: 'z_w4', type: 'walker', x: -16.5, z: -61 },
      { id: 'z_r2', type: 'runner', x: -22.0, z: -72 },
      { id: 'z_b1', type: 'brute', x: -25.0, z: -68 },
      { id: 'z_w5', type: 'walker', x: -31.0, z: -67.5 },
      // Checkpoint & final stretch
      { id: 'z_r3', type: 'runner', x: 1.5, z: -108 },
      { id: 'z_w6', type: 'walker', x: -4.2, z: -124 },
      { id: 'z_b2', type: 'brute', x: 2.5, z: -136 },
      { id: 'z_r4', type: 'runner', x: -2.8, z: -158 },
      { id: 'z_w7', type: 'walker', x: 4.0, z: -165 },
      { id: 'z_b3', type: 'brute', x: 0.0, z: -176 },
    ];

    return {
      group,
      colliders,
      lootVisuals,
      zombieSpawns,
      extractionPoint,
      stationBounds,
      beaconLight,
      beaconRing,
    };
  }
}
