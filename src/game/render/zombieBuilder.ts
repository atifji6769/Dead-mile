import * as THREE from 'three';
import type { ZombieAIState, ZombieType } from '../core/types';
import type { ProceduralTextureSet } from './textures';

export interface ZombieRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  telegraphMat: THREE.MeshStandardMaterial;
}

export function buildZombieRig(
  type: ZombieType,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): ZombieRig {
  const root = new THREE.Group();
  const isBrute = type === 'brute';
  const isRunner = type === 'runner';

  const shadowRadius = isBrute ? 0.92 : 0.56;
  const shadowGeo = new THREE.CircleGeometry(shadowRadius, 14);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.02;
  root.add(shadow);

  const skinColor = isBrute ? 0x5c6455 : isRunner ? 0x7e6d61 : 0x6f7c66;
  const clothColor = isBrute ? 0x8d5222 : isRunner ? 0x5f2626 : 0x3b4248;
  const pantsColor = isBrute ? 0x26292e : isRunner ? 0x222024 : 0x2b2d30;

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.88,
    metalness: 0.04,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: 0.9,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x62605c,
    roughness: 0.95,
    metalness: 0.1,
    bumpMap: textures.concreteBump,
    bumpScale: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isRunner ? 0xffb703 : isBrute ? 0xff4d4d : 0xc2d6a4,
    emissive: isRunner ? 0xff8800 : isBrute ? 0xd92626 : 0x6f8c4a,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });

  const body = new THREE.Group();
  const hipHeight = isBrute ? 1.15 : isRunner ? 0.88 : 0.85;
  body.position.y = hipHeight;
  root.add(body);

  const scaleW = isBrute ? 1.52 : isRunner ? 0.9 : 1.0;
  const scaleH = isBrute ? 1.38 : isRunner ? 0.98 : 1.0;

  // Legs
  function makeLeg(xOff: number): THREE.Group {
    const leg = new THREE.Group();
    leg.position.set(xOff * scaleW, 0, 0);
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.17 * scaleW, 0.44 * scaleH, 0.19 * scaleW),
      pantsMat,
    );
    thigh.position.y = -0.22 * scaleH;
    thigh.castShadow = !isSoftwareGl;
    const shin = new THREE.Mesh(
      new THREE.BoxGeometry(0.15 * scaleW, 0.4 * scaleH, 0.16 * scaleW),
      pantsMat,
    );
    shin.position.y = -0.62 * scaleH;
    leg.add(thigh, shin);
    return leg;
  }

  const legL = makeLeg(-0.12);
  const legR = makeLeg(0.12);
  body.add(legL, legR);

  // Torso
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.44 * scaleW, 0.56 * scaleH, 0.27 * scaleW),
    clothMat,
  );
  torsoMesh.position.y = 0.32 * scaleH;
  torsoMesh.castShadow = !isSoftwareGl;
  body.add(torsoMesh);

  // Distinct archetype silhouette features
  if (isBrute) {
    // Mutated asymmetric shoulder mass + rusted rebar concrete plate
    const hump = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.34), skinMat);
    hump.position.set(0.24, 0.68, -0.04);
    const armorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.12), concreteMat);
    armorSlab.position.set(-0.22, 0.62, -0.22);
    armorSlab.rotation.z = 0.18;
    const rebar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.58, 6).rotateZ(0.45),
      concreteMat,
    );
    rebar.position.set(0.32, 0.85, 0.05);
    body.add(hump, armorSlab, rebar);
  } else if (isRunner) {
    // Lean blood-stained torn vest & spinal hunch
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), skinMat);
    spine.position.set(0, 0.36, 0.14);
    spine.rotation.x = 0.3;
    body.add(spine);
  } else {
    // Walker torn jacket lapel + exposed rib smudge
    const tear = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.04), skinMat);
    tear.position.set(-0.08, 0.32, -0.13);
    body.add(tear);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.66 * scaleH, isRunner ? -0.1 : -0.03);
  body.add(head);

  const cranium = new THREE.Mesh(
    new THREE.BoxGeometry(0.25 * scaleW, 0.27 * scaleH, 0.26 * scaleW),
    skinMat,
  );
  cranium.position.y = 0.14 * scaleH;
  cranium.castShadow = !isSoftwareGl;
  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.19 * scaleW, 0.09 * scaleH, 0.2 * scaleW),
    skinMat,
  );
  jaw.position.set(0, 0.01 * scaleH, -0.02);
  head.add(cranium, jaw);

  [-0.055 * scaleW, 0.055 * scaleW].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, 0.03), eyeMat);
    eye.position.set(ex, 0.16 * scaleH, -0.135 * scaleW);
    head.add(eye);
  });

  // Arms
  function makeArm(xOff: number): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(xOff * scaleW, 0.56 * scaleH, 0);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.13 * scaleW, 0.3 * scaleH, 0.14 * scaleW),
      clothMat,
    );
    upper.position.y = -0.13 * scaleH;
    upper.castShadow = !isSoftwareGl;
    const fore = new THREE.Mesh(
      new THREE.BoxGeometry(0.12 * scaleW, 0.32 * scaleH, 0.12 * scaleW),
      skinMat,
    );
    fore.position.y = -0.4 * scaleH;
    arm.add(upper, fore);
    return arm;
  }

  const armL = makeArm(-0.31);
  const armR = makeArm(0.31);
  body.add(armL, armR);

  const flashMaterials = [skinMat, clothMat, pantsMat];
  const baseColors = flashMaterials.map((m) => m.color.clone());

  return {
    root,
    body,
    head,
    armL,
    armR,
    legL,
    legR,
    flashMaterials,
    baseColors,
    telegraphMat: eyeMat,
  };
}

export function animateZombieRig(
  rig: ZombieRig,
  type: ZombieType,
  aiState: ZombieAIState,
  stateTimer: number,
  hitFlashTimer: number,
  deadTimer: number,
  time: number,
  seed: number,
): void {
  // White/red hit flash feedback
  const flashing = hitFlashTimer > 0;
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const mat = rig.flashMaterials[i];
    if (flashing) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.65;
    } else if (aiState === 'windup') {
      mat.emissive.setHex(0xcc2222);
      mat.emissiveIntensity = 0.32;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  if (aiState === 'dead') {
    const fallProgress = Math.min(1, deadTimer / 0.38);
    rig.body.rotation.x = -fallProgress * (Math.PI * 0.48);
    rig.body.position.y = (type === 'brute' ? 1.15 : 0.86) * (1 - fallProgress * 0.82);
    return;
  }

  const baseY = type === 'brute' ? 1.15 : type === 'runner' ? 0.88 : 0.85;
  rig.body.position.y = baseY;

  if (aiState === 'windup') {
    // Clear visual windup telegraph (raise arms overhead, lean back)
    rig.body.rotation.x = -0.22;
    rig.armL.rotation.x = 2.4;
    rig.armR.rotation.x = 2.4;
    rig.telegraphMat.emissiveIntensity = 2.8;
    return;
  }

  rig.telegraphMat.emissiveIntensity = 1.4;

  if (aiState === 'attack') {
    const slam = Math.sin(Math.min(1, stateTimer) * Math.PI);
    rig.body.rotation.x = 0.45 * slam;
    rig.armL.rotation.x = 0.9 - slam * 1.2;
    rig.armR.rotation.x = 0.9 - slam * 1.2;
    return;
  }

  if (aiState === 'chase' || aiState === 'wander') {
    const speedFreq = type === 'runner' ? 12.5 : type === 'brute' ? 5.2 : 4.2;
    const mult = aiState === 'wander' ? 0.5 : 1.0;
    const phase = time * speedFreq * mult + seed;
    const stride = Math.sin(phase) * (type === 'runner' ? 0.95 : 0.62);

    rig.legL.rotation.x = stride;
    rig.legR.rotation.x = -stride;
    rig.body.rotation.x = type === 'runner' ? 0.34 : type === 'brute' ? 0.14 : 0.18;
    rig.body.rotation.z = type === 'walker' ? Math.sin(phase * 0.5) * 0.12 : Math.sin(phase) * 0.06;

    if (type === 'runner') {
      rig.armL.rotation.x = 1.1 + Math.cos(phase) * 0.65;
      rig.armR.rotation.x = 1.1 - Math.cos(phase) * 0.65;
    } else {
      // Outstretched zombie reach
      rig.armL.rotation.x = 1.35 + Math.sin(phase) * 0.18;
      rig.armR.rotation.x = 1.28 - Math.sin(phase) * 0.18;
    }
    rig.head.rotation.z = Math.sin(phase * 0.5) * 0.14;
  } else {
    // Idle twitch
    rig.body.rotation.x = 0.12;
    rig.body.rotation.z = Math.sin(time * 1.3 + seed) * 0.05;
    rig.legL.rotation.x = 0;
    rig.legR.rotation.x = 0;
    rig.armL.rotation.x = 0.35 + Math.sin(time * 1.8 + seed) * 0.08;
    rig.armR.rotation.x = 0.42 - Math.sin(time * 1.5 + seed) * 0.08;
  }
}
