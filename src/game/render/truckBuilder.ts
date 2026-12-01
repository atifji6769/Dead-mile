import * as THREE from 'three';
import type { MountedWeaponId, VehicleCustomisation } from '../core/types';
import type { ProceduralTextureSet } from './textures';

export interface TruckRig {
  root: THREE.Group;
  bodyPivot: THREE.Group; // Suspends chassis/cab/bed for pitch & roll
  wheels: {
    flSteer: THREE.Group;
    frSteer: THREE.Group;
    flSpin: THREE.Group;
    frSpin: THREE.Group;
    rlSpin: THREE.Group;
    rrSpin: THREE.Group;
  };
  turretYaw: THREE.Group;
  turretPitch: THREE.Group;
  turretMuzzle: THREE.Mesh;
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightSpotL: THREE.SpotLight;
  headlightSpotR: THREE.SpotLight;
  paintMaterials: THREE.MeshStandardMaterial[];
  contactShadow: THREE.Mesh;
  rebuildCustomisation: (custom: VehicleCustomisation) => void;
  setDamageWear: (hpRatio: number) => void;
}

export function buildSurvivalTruck(
  initialCustom: VehicleCustomisation,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): TruckRig {
  const root = new THREE.Group();
  root.name = 'SurvivalTruck';

  // Soft radial contact shadow under truck
  const shadowGeo = new THREE.PlaneGeometry(3.4, 6.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.62; // Axle / chassis base height
  root.add(bodyPivot);

  // Shared materials
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.85,
    metalness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x454a4f,
    roughness: 0.42,
    metalness: 0.82,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.015,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x17181a,
    roughness: 0.94,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8ea4b0,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.48,
  });
  const paintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.paintColor),
    roughness: 0.46,
    metalness: 0.48,
    bumpMap: textures.rustMetalBump,
    bumpScale: 0.008,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.accentColor),
    roughness: 0.5,
    metalness: 0.35,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffdf99,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    metalness: 0.1,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x8a1a1a,
    emissive: 0xdd2222,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.1,
  });

  // 1. Ladder Chassis & Suspension Axles
  const frameRailGeo = new THREE.BoxGeometry(0.14, 0.16, 4.75);
  [-0.62, 0.62].forEach((x) => {
    const rail = new THREE.Mesh(frameRailGeo, chassisDarkMat);
    rail.position.set(x, -0.04, 0);
    rail.castShadow = !isSoftwareGl;
    bodyPivot.add(rail);
  });

  const axleGeo = new THREE.CylinderGeometry(0.065, 0.065, 2.05, 10);
  axleGeo.rotateZ(Math.PI / 2);
  [-1.58, 1.48].forEach((z) => {
    const axle = new THREE.Mesh(axleGeo, chassisDarkMat);
    axle.position.set(0, -0.14, z);
    bodyPivot.add(axle);

    // Suspension coil springs
    [-0.72, 0.72].forEach((x) => {
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.28, 8), accentMat);
      spring.position.set(x, 0.02, z);
      bodyPivot.add(spring);
    });
  });

  // 2. Lower Tub / Hood / Bed Sculpted Bodywork
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.56, 1.45), paintMat);
  hood.position.set(0, 0.36, -1.62);
  hood.castShadow = !isSoftwareGl;
  hood.receiveShadow = true;
  bodyPivot.add(hood);

  // Sloped grille & radiator slats
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.1), chassisDarkMat);
  grille.position.set(0, 0.34, -2.36);
  bodyPivot.add(grille);

  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 1.15), paintMat);
  hoodBulge.position.set(0, 0.66, -1.58);
  bodyPivot.add(hoodBulge);

  // Cabin Lower + Roof + Pillars
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.62, 1.55), paintMat);
  cabLower.position.set(0, 0.38, -0.2);
  cabLower.castShadow = !isSoftwareGl;
  cabLower.receiveShadow = true;
  bodyPivot.add(cabLower);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 1.38), paintMat);
  cabRoof.position.set(0, 1.32, -0.14);
  cabRoof.castShadow = !isSoftwareGl;
  bodyPivot.add(cabRoof);

  // Windshield + Side Windows + Rear Glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 0.06), glassMat);
  windshield.position.set(0, 0.98, -0.84);
  windshield.rotation.x = -0.34;
  bodyPivot.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 0.06), glassMat);
  rearGlass.position.set(0, 0.98, 0.54);
  bodyPivot.add(rearGlass);

  [-0.95, 0.95].forEach((x) => {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 1.05), glassMat);
    sideWin.position.set(x, 0.98, -0.15);
    bodyPivot.add(sideWin);

    // A/B/C pillars
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.12), paintMat);
    aPillar.position.set(x, 0.98, -0.82);
    aPillar.rotation.x = -0.34;
    bodyPivot.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 0.14), paintMat);
    bPillar.position.set(x, 0.98, 0.52);
    bodyPivot.add(bPillar);

    // Side mirrors
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), chassisDarkMat);
    mirrorArm.position.set(x + (x > 0 ? 0.1 : -0.1), 0.78, -0.78);
    bodyPivot.add(mirrorArm);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.12), chassisDarkMat);
    mirrorHead.position.set(x + (x > 0 ? 0.2 : -0.2), 0.82, -0.78);
    bodyPivot.add(mirrorHead);

    // Door seam & handle accent
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), steelMat);
    doorHandle.position.set(x + (x > 0 ? 0.05 : -0.05), 0.56, 0.12);
    bodyPivot.add(doorHandle);
  });

  // Cargo Bed (walls + floor + tailgate)
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 1.85), chassisDarkMat);
  bedFloor.position.set(0, 0.18, 1.48);
  bedFloor.receiveShadow = true;
  bodyPivot.add(bedFloor);

  [-0.92, 0.92].forEach((x) => {
    const bedWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 1.88), paintMat);
    bedWall.position.set(x, 0.42, 1.48);
    bedWall.castShadow = !isSoftwareGl;
    bodyPivot.add(bedWall);
  });

  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.54, 0.12), paintMat);
  tailgate.position.set(0, 0.42, 2.38);
  tailgate.castShadow = !isSoftwareGl;
  bodyPivot.add(tailgate);

  // Accent stripe along sides
  [-1.0, 1.0].forEach((x) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 4.1), accentMat);
    stripe.position.set(x, 0.44, 0.05);
    bodyPivot.add(stripe);
  });

  // Front & Rear Heavy Bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.24), steelMat);
  frontBumper.position.set(0, 0.16, -2.42);
  frontBumper.castShadow = !isSoftwareGl;
  bodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.22, 0.2), steelMat);
  rearBumper.position.set(0, 0.16, 2.48);
  bodyPivot.add(rearBumper);

  // Headlights & Taillights
  [-0.72, 0.72].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightMat);
    hl.position.set(x, 0.42, -2.35);
    bodyPivot.add(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), brakeLightMat);
    bl.position.set(x, 0.45, 2.43);
    bodyPivot.add(bl);
  });

  // Headlight SpotLights (skip shadows on spotlights to stay well within GPU budget)
  const headlightSpotL = new THREE.SpotLight(0xfff0cc, 38, 52, Math.PI / 4.2, 0.45, 1.5);
  headlightSpotL.position.set(-0.72, 0.45, -2.42);
  const targetL = new THREE.Object3D();
  targetL.position.set(-1.1, -0.5, -18);
  bodyPivot.add(targetL);
  headlightSpotL.target = targetL;
  bodyPivot.add(headlightSpotL);

  const headlightSpotR = new THREE.SpotLight(0xfff0cc, 38, 52, Math.PI / 4.2, 0.45, 1.5);
  headlightSpotR.position.set(0.72, 0.45, -2.42);
  const targetR = new THREE.Object3D();
  targetR.position.set(1.1, -0.5, -18);
  bodyPivot.add(targetR);
  headlightSpotR.target = targetR;
  bodyPivot.add(headlightSpotR);

  // Roof Rack + Spare Jerrycan in bed
  const rackRailGeo = new THREE.BoxGeometry(0.06, 0.08, 1.2);
  [-0.78, 0.78].forEach((x) => {
    const r = new THREE.Mesh(rackRailGeo, chassisDarkMat);
    r.position.set(x, 1.4, -0.14);
    bodyPivot.add(r);
  });
  const jerryCan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.22), accentMat);
  jerryCan.position.set(-0.62, 0.44, 2.04);
  bodyPivot.add(jerryCan);

  // 3. Wheels Group (rebuilt when wheelStyle changes)
  const flSteer = new THREE.Group();
  flSteer.position.set(-1.02, 0.46, -1.58);
  const frSteer = new THREE.Group();
  frSteer.position.set(1.02, 0.46, -1.58);
  const flSpin = new THREE.Group();
  const frSpin = new THREE.Group();
  flSteer.add(flSpin);
  frSteer.add(frSpin);

  const rlSpin = new THREE.Group();
  rlSpin.position.set(-1.02, 0.46, 1.48);
  const rrSpin = new THREE.Group();
  rrSpin.position.set(1.02, 0.46, 1.48);

  root.add(flSteer, frSteer, rlSpin, rrSpin);

  function buildWheelMesh(style: VehicleCustomisation['wheelStyle'], isLeft: boolean): THREE.Group {
    const g = new THREE.Group();
    const radius = style === 'offroad' ? 0.48 : style === 'armored' ? 0.47 : 0.43;
    const width = style === 'offroad' ? 0.34 : 0.28;

    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = !isSoftwareGl;
    g.add(tire);

    // Metallic rim + hubcap
    const rimRadius = radius * 0.58;
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.02, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, steelMat);
    g.add(rim);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, width + 0.06, 8).rotateZ(Math.PI / 2),
      chassisDarkMat,
    );
    g.add(hub);

    if (style === 'offroad') {
      // Aggressive tread lugs
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, 0.04, 0.08), rubberMat);
        lug.position.set(0, Math.cos(ang) * radius, Math.sin(ang) * radius);
        lug.rotation.x = ang;
        g.add(lug);
      }
    } else if (style === 'armored') {
      // Outer spiked rim plate
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(rimRadius * 1.15, rimRadius * 1.15, 0.05, 8).rotateZ(Math.PI / 2),
        steelMat,
      );
      plate.position.x = isLeft ? -width * 0.52 : width * 0.52;
      g.add(plate);
    }

    return g;
  }

  // 4. Customisable Armor Group
  const armorGroup = new THREE.Group();
  bodyPivot.add(armorGroup);

  function rebuildArmor(style: VehicleCustomisation['armorStyle']) {
    while (armorGroup.children.length > 0) {
      armorGroup.remove(armorGroup.children[0]);
    }
    if (style === 'none') return;

    // Bullbar (present in both bullbar and cage)
    const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), steelMat);
    barL.position.set(-0.56, 0.44, -2.52);
    const barR = barL.clone();
    barR.position.x = 0.56;
    const topCross = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.32, 8).rotateZ(Math.PI / 2), steelMat);
    topCross.position.set(0, 0.7, -2.52);
    const midCross = topCross.clone();
    midCross.position.y = 0.44;
    const ramPlate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.08), steelMat);
    ramPlate.position.set(0, 0.14, -2.58);
    ramPlate.rotation.x = 0.28;
    armorGroup.add(barL, barR, topCross, midCross, ramPlate);

    if (style === 'cage') {
      // Windshield armor slats
      for (let sy = 0.82; sy <= 1.16; sy += 0.11) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.03, 0.04), steelMat);
        slat.position.set(0, sy, -0.92 + (sy - 0.82) * 0.34);
        armorGroup.add(slat);
      }
      // Side armored skirts
      [-1.04, 1.04].forEach((x) => {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 2.3), steelMat);
        skirt.position.set(x, 0.26, 0.05);
        armorGroup.add(skirt);
      });
    }
  }

  // 5. Mounted Weapon Turret Group
  const turretBase = new THREE.Group();
  turretBase.position.set(0, 0.26, 1.32);
  bodyPivot.add(turretBase);

  const turretPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.88, 10), steelMat);
  turretPost.position.y = 0.44;
  turretBase.add(turretPost);

  const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.07, 16), chassisDarkMat);
  turretRing.position.y = 0.04;
  turretBase.add(turretRing);

  const turretYaw = new THREE.Group();
  turretYaw.position.y = 0.92;
  turretBase.add(turretYaw);

  const turretPitch = new THREE.Group();
  turretYaw.add(turretPitch);

  const turretGunGroup = new THREE.Group();
  turretPitch.add(turretGunGroup);

  const muzzleGeo = new THREE.ConeGeometry(0.16, 0.46, 6);
  muzzleGeo.rotateX(-Math.PI / 2);
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xffc857,
    transparent: true,
    opacity: 0.95,
  });
  const turretMuzzle = new THREE.Mesh(muzzleGeo, muzzleMat);
  turretMuzzle.visible = false;
  turretPitch.add(turretMuzzle);

  function rebuildTurret(weaponId: MountedWeaponId) {
    while (turretGunGroup.children.length > 0) {
      turretGunGroup.remove(turretGunGroup.children[0]);
    }
    // Gun shield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.06), steelMat);
    shield.position.set(0, 0.08, -0.18);
    turretGunGroup.add(shield);

    // Ammo box
    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.3), accentMat);
    ammoBox.position.set(0.22, -0.02, 0.04);
    turretGunGroup.add(ammoBox);

    if (weaponId === 'mg_twin') {
      [-0.12, 0.12].forEach((bx) => {
        const rec = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.48), chassisDarkMat);
        rec.position.set(bx, 0.06, -0.08);
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.036, 0.85, 8).rotateX(Math.PI / 2),
          steelMat,
        );
        barrel.position.set(bx, 0.08, -0.62);
        turretGunGroup.add(rec, barrel);
      });
      turretMuzzle.position.set(0, 0.08, -1.18);
    } else if (weaponId === 'mg_heavy') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.62), chassisDarkMat);
      rec.position.set(0, 0.08, -0.08);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.052, 1.05, 10).rotateX(Math.PI / 2),
        steelMat,
      );
      barrel.position.set(0, 0.1, -0.78);
      const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.16), steelMat);
      muzzleBrake.position.set(0, 0.1, -1.28);
      turretGunGroup.add(rec, barrel, muzzleBrake);
      turretMuzzle.position.set(0, 0.1, -1.46);
    } else {
      // mg_light
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.5), chassisDarkMat);
      rec.position.set(0, 0.06, -0.06);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.038, 0.78, 8).rotateX(Math.PI / 2),
        steelMat,
      );
      barrel.position.set(0, 0.08, -0.62);
      turretGunGroup.add(rec, barrel);
      turretMuzzle.position.set(0, 0.08, -1.12);
    }
  }

  function rebuildCustomisation(custom: VehicleCustomisation) {
    paintMat.color.set(custom.paintColor);
    accentMat.color.set(custom.accentColor);

    [flSpin, frSpin, rlSpin, rrSpin].forEach((spinGrp, idx) => {
      while (spinGrp.children.length > 0) spinGrp.remove(spinGrp.children[0]);
      spinGrp.add(buildWheelMesh(custom.wheelStyle, idx % 2 === 0));
    });

    rebuildArmor(custom.armorStyle);
    rebuildTurret(custom.mountedWeapon);
  }

  function setDamageWear(hpRatio: number) {
    const wear = 1 - Math.max(0, Math.min(1, hpRatio));
    paintMat.roughness = 0.46 + wear * 0.42;
  }

  rebuildCustomisation(initialCustom);

  return {
    root,
    bodyPivot,
    wheels: { flSteer, frSteer, flSpin, frSpin, rlSpin, rrSpin },
    turretYaw,
    turretPitch,
    turretMuzzle,
    brakeLightMat,
    headlightMat,
    headlightSpotL,
    headlightSpotR,
    paintMaterials: [paintMat],
    contactShadow,
    rebuildCustomisation,
    setDamageWear,
  };
}
