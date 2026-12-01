import * as THREE from 'three';
import type { CharacterCustomisation, WeaponId } from '../core/types';
import type { ProceduralTextureSet } from './textures';

export interface SurvivorRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weaponAnchor: THREE.Group;
  muzzleFlash: THREE.Mesh;
  contactShadow: THREE.Mesh;
  rebuildCustomisation: (custom: CharacterCustomisation) => void;
  setActiveWeapon: (weapon: WeaponId) => void;
  setFirstPersonHideBody: (fp: boolean) => void;
}

export function buildSurvivorRig(
  initialCustom: CharacterCustomisation,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): SurvivorRig {
  const root = new THREE.Group();
  root.name = 'SurvivorRig';

  const shadowGeo = new THREE.CircleGeometry(0.58, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.skinTone),
    roughness: 0.78,
    metalness: 0.02,
  });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.outfitColor),
    roughness: 0.82,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.pantsColor),
    roughness: 0.88,
    metalness: 0.02,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.packColor),
    roughness: 0.85,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.72,
    metalness: 0.12,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x261f1b,
    roughness: 0.9,
    metalness: 0.02,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3035,
    roughness: 0.36,
    metalness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7b5333,
    roughness: 0.74,
    metalness: 0.05,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.6,
    transparent: true,
    opacity: 0.72,
  });

  // Hips / Pelvis
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), pantsMat);
  pelvisMesh.castShadow = !isSoftwareGl;
  hips.add(pelvisMesh);

  // Legs (hip pivot at y=0.88)
  function createLeg(xOffset: number): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(xOffset, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.18), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = !isSoftwareGl;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.16), pantsMat);
    shin.position.y = -0.56;
    shin.castShadow = !isSoftwareGl;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), bootMat);
    boot.position.set(0, -0.76, -0.04);
    boot.castShadow = !isSoftwareGl;
    leg.add(thigh, shin, boot);
    return leg;
  }

  const legL = createLeg(-0.11);
  const legR = createLeg(0.11);
  hips.add(legL, legR);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);

  const outfitGroup = new THREE.Group();
  torso.add(outfitGroup);

  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 0.26, 0.2);
  torso.add(backpackGroup);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 8), skinMat);
  neck.position.y = 0.04;
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.25), skinMat);
  cranium.position.y = 0.2;
  cranium.castShadow = !isSoftwareGl;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.08, 0.24), hairMat);
  hair.position.set(0, 0.3, 0.01);

  // Eyes / brow detail so face reads clearly
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), hairMat);
  brow.position.set(0, 0.24, -0.13);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  [-0.05, 0.05].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.02), eyeMat);
    eye.position.set(ex, 0.21, -0.13);
    head.add(eye);
  });
  head.add(neck, cranium, hair, brow);

  const headwearGroup = new THREE.Group();
  head.add(headwearGroup);

  // Arms
  function createArm(xOffset: number): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 0.44, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.14), outfitMat);
    upper.position.y = -0.12;
    upper.castShadow = !isSoftwareGl;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.12), outfitMat);
    fore.position.y = -0.38;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.1), skinMat);
    hand.position.y = -0.54;
    arm.add(upper, fore, hand);
    return arm;
  }

  const armL = createArm(-0.29);
  const armR = createArm(0.29);
  torso.add(armL, armR);

  // Weapon Anchor on Right Hand
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0, -0.54, -0.08);
  armR.add(weaponAnchor);

  // Build 3 weapon models
  const pistolGroup = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.24), gunMetalMat);
  pSlide.position.set(0, 0.03, -0.1);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.07), bootMat);
  pGrip.position.set(0, -0.04, -0.01);
  pistolGroup.add(pSlide, pGrip);

  const rifleGroup = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.44), gunMetalMat);
  rBody.position.set(0, 0.03, -0.16);
  const rBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.34, 8).rotateX(Math.PI / 2),
    gunMetalMat,
  );
  rBarrel.position.set(0, 0.045, -0.52);
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.22), woodMat);
  rStock.position.set(0, 0.01, 0.14);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.07), gunMetalMat);
  rMag.position.set(0, -0.06, -0.2);
  rMag.rotation.x = 0.25;
  rifleGroup.add(rBody, rBarrel, rStock, rMag);

  const batGroup = new THREE.Group();
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 8), woodMat);
  batHandle.position.set(0, 0.12, 0);
  const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.022, 0.56, 10), woodMat);
  batBarrel.position.set(0, 0.52, 0);
  const batBand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10), gunMetalMat);
  batBand.position.set(0, 0.68, 0);
  batGroup.add(batHandle, batBarrel, batBand);
  batGroup.rotation.x = -Math.PI / 2.4;

  weaponAnchor.add(pistolGroup, rifleGroup, batGroup);

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.2, 6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.92 }),
  );
  muzzleFlash.visible = false;
  weaponAnchor.add(muzzleFlash);

  function setActiveWeapon(weapon: WeaponId) {
    pistolGroup.visible = weapon === 'pistol';
    rifleGroup.visible = weapon === 'rifle';
    batGroup.visible = weapon === 'bat';
    muzzleFlash.position.set(0, 0.04, weapon === 'rifle' ? -0.78 : -0.32);
  }

  function rebuildCustomisation(custom: CharacterCustomisation) {
    skinMat.color.set(custom.skinTone);
    outfitMat.color.set(custom.outfitColor);
    pantsMat.color.set(custom.pantsColor);
    packMat.color.set(custom.packColor);

    while (outfitGroup.children.length > 0) outfitGroup.remove(outfitGroup.children[0]);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), outfitMat);
    chest.position.y = 0.25;
    chest.castShadow = !isSoftwareGl;
    outfitGroup.add(chest);

    if (custom.outfit === 'vest') {
      const tacVest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.29), packMat);
      tacVest.position.y = 0.27;
      outfitGroup.add(tacVest);
    } else if (custom.outfit === 'hoodie') {
      const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), outfitMat);
      hoodCollar.position.set(0, 0.48, 0.08);
      outfitGroup.add(hoodCollar);
    } else {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.28), bootMat);
      lapel.position.y = 0.44;
      outfitGroup.add(lapel);
    }

    while (headwearGroup.children.length > 0) headwearGroup.remove(headwearGroup.children[0]);
    hair.visible = custom.headwear === 'none';
    if (custom.headwear === 'cap') {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.27), outfitMat);
      crown.position.y = 0.34;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.14), outfitMat);
      brim.position.set(0, 0.3, -0.18);
      headwearGroup.add(crown, brim);
    } else if (custom.headwear === 'beanie') {
      const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.155, 0.14, 10), packMat);
      beanie.position.y = 0.35;
      headwearGroup.add(beanie);
    } else if (custom.headwear === 'helmet') {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), gunMetalMat);
      helmet.position.y = 0.28;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), visorMat);
      visor.position.set(0, 0.24, -0.14);
      headwearGroup.add(helmet, visor);
    }

    while (backpackGroup.children.length > 0) backpackGroup.remove(backpackGroup.children[0]);
    if (custom.backpack === 'tactical') {
      const mainPack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.18), packMat);
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), bootMat);
      pouch.position.set(0, -0.08, 0.1);
      backpackGroup.add(mainPack, pouch);
    } else if (custom.backpack === 'hiking') {
      const tallPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.2), packMat);
      tallPack.position.y = 0.06;
      const bedroll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.36, 8).rotateZ(Math.PI / 2),
        outfitMat,
      );
      bedroll.position.y = 0.36;
      backpackGroup.add(tallPack, bedroll);
    } else {
      const compact = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.12), packMat);
      backpackGroup.add(compact);
    }
  }

  function setFirstPersonHideBody(fp: boolean) {
    head.visible = !fp;
    outfitGroup.visible = !fp;
    backpackGroup.visible = !fp;
    pelvisMesh.visible = !fp;
    legL.visible = !fp;
    legR.visible = !fp;
    armL.visible = !fp;
  }

  rebuildCustomisation(initialCustom);
  setActiveWeapon('pistol');

  return {
    root,
    hips,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    weaponAnchor,
    muzzleFlash,
    contactShadow,
    rebuildCustomisation,
    setActiveWeapon,
    setFirstPersonHideBody,
  };
}

export function animateSurvivorRig(
  rig: SurvivorRig,
  params: {
    gaitDistance: number;
    moveSpeed: number;
    aiming: boolean;
    recoil: number;
    meleeSwingTimer: number;
    isReloading: boolean;
    activeWeapon: WeaponId;
    time: number;
    firstPerson: boolean;
    relaxedShowcase?: boolean;
  },
): void {
  const {
    gaitDistance,
    moveSpeed,
    aiming,
    recoil,
    meleeSwingTimer,
    isReloading,
    activeWeapon,
    time,
    firstPerson,
    relaxedShowcase,
  } = params;

  if (firstPerson) {
    // First-person viewmodel pose relative to camera/root
    rig.hips.position.y = 0.88;
    rig.torso.rotation.set(0, 0, 0);
    rig.armR.position.set(0.24, 0.56, -0.24);
    const swingAngle = meleeSwingTimer > 0 ? Math.sin((meleeSwingTimer / 0.34) * Math.PI) * 1.4 : 0;
    const reloadDip = isReloading ? 0.55 : 0;
    const aimOffset = aiming ? -0.14 : 0;
    rig.armR.position.x = 0.24 + aimOffset;
    rig.armR.rotation.set(Math.PI / 2 - 0.15 + recoil * 1.8 - swingAngle - reloadDip, 0.08, -swingAngle * 0.5);
    return;
  }

  // Restore third-person arm position
  rig.armR.position.set(0.29, 0.44, 0);

  const speedFactor = Math.min(1, moveSpeed / 6.5);
  const stride = Math.sin(gaitDistance * 2.1) * 0.72 * speedFactor;
  const bob = Math.abs(Math.sin(gaitDistance * 2.1)) * 0.055 * speedFactor;
  const breath = Math.sin(time * 2.4) * 0.012;

  rig.hips.position.y = 0.88 + bob + breath;
  rig.legL.rotation.x = stride;
  rig.legR.rotation.x = -stride;

  rig.torso.rotation.x = speedFactor * 0.08;
  rig.armL.rotation.x = -stride * 0.75;

  if (meleeSwingTimer > 0) {
    const p = 1 - meleeSwingTimer / 0.34;
    const swing = Math.sin(p * Math.PI) * 1.85;
    rig.armR.rotation.set(Math.PI / 2 - 0.4 + swing, -0.35 + swing * 0.4, -0.4);
    rig.torso.rotation.y = (p - 0.5) * 0.5;
  } else if (isReloading) {
    rig.armR.rotation.set(Math.PI / 2 - 0.55, 0.35, 0);
    rig.armL.rotation.set(Math.PI / 2 - 0.5, -0.35, 0);
    rig.torso.rotation.y = 0;
  } else if (relaxedShowcase) {
    rig.armR.rotation.set(0.35, 0, -0.06);
    rig.armL.rotation.set(-0.08, 0, 0.06);
    rig.torso.rotation.y = 0;
  } else if (aiming || activeWeapon !== 'bat') {
    rig.armR.rotation.set(Math.PI / 2 - 0.12 + recoil * 1.6, 0, 0);
    if (activeWeapon === 'rifle' && aiming) {
      rig.armL.rotation.set(Math.PI / 2 - 0.18, -0.35, 0);
    }
    rig.torso.rotation.y = 0;
  } else {
    rig.armR.rotation.x = stride * 0.65;
    rig.armR.rotation.z = 0;
    rig.torso.rotation.y = 0;
  }
}
