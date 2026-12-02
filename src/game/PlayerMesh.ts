import * as THREE from 'three';
import { PlayerProfile, TeamKit } from '../types/rugby';
import { createJerseyFaceTextures } from './Textures';

export type PlayerAnimPose =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'sidestep'
  | 'fend'
  | 'dummy'
  | 'pass'
  | 'catch'
  | 'kick'
  | 'tackle'
  | 'tackled_ground'
  | 'ruck_bind'
  | 'scrum_bind'
  | 'lineout_jump'
  | 'lineout_throw'
  | 'try_dive'
  | 'celebrate';

export interface ArticulatedPlayerRig {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  ballAnchor: THREE.Group;
  selectionRing: THREE.Mesh;
  carrierMarker: THREE.Mesh;
  contactShadow: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

// Athletic V-tapered rugby torso (broad chest & shoulders, thick athletic waist)
function createAthleticTorsoGeometry(): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(0.50, 0.58, 0.28, 2, 4, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + 0.29) / 0.58;
    const widthFactor = 0.84 + t * 0.34 - (t > 0.85 ? (t - 0.85) * 0.42 : 0);
    const depthFactor = 0.90 + Math.sin(t * Math.PI * 0.85) * 0.26;
    pos.setX(i, x * widthFactor);
    pos.setZ(i, z * depthFactor);
  }
  geo.computeVertexNormals();
  return geo;
}

const sharedGeos = {
  head: new THREE.SphereGeometry(0.132, 16, 14),
  jaw: new THREE.BoxGeometry(0.138, 0.074, 0.118),
  ear: new THREE.SphereGeometry(0.032, 8, 8),
  neck: new THREE.CylinderGeometry(0.078, 0.106, 0.115, 10),
  trapRidge: new THREE.BoxGeometry(0.36, 0.095, 0.18),
  eyeWhite: new THREE.SphereGeometry(0.019, 8, 8),
  eyeIris: new THREE.SphereGeometry(0.011, 8, 8),
  brow: new THREE.BoxGeometry(0.044, 0.013, 0.022),
  noseBridge: new THREE.BoxGeometry(0.021, 0.042, 0.028),
  noseTip: new THREE.SphereGeometry(0.015, 8, 6),
  mouth: new THREE.BoxGeometry(0.052, 0.013, 0.022),
  goatee: new THREE.BoxGeometry(0.068, 0.048, 0.042),
  fullBeard: new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.42),
  torso: createAthleticTorsoGeometry(),
  chestPec: new THREE.SphereGeometry(0.148, 14, 12),
  shoulderCap: new THREE.SphereGeometry(0.116, 14, 12),
  bicepCap: new THREE.SphereGeometry(0.088, 12, 10),
  pelvis: new THREE.CylinderGeometry(0.185, 0.20, 0.21, 12),
  shortLeg: new THREE.CylinderGeometry(0.122, 0.108, 0.21, 10),
  sleeve: new THREE.CylinderGeometry(0.096, 0.080, 0.22, 12),
  forearm: new THREE.CapsuleGeometry(0.058, 0.20, 6, 10),
  hand: new THREE.SphereGeometry(0.052, 8, 8),
  thigh: new THREE.CapsuleGeometry(0.106, 0.26, 6, 12),
  quadBulge: new THREE.SphereGeometry(0.102, 10, 10),
  calf: new THREE.CapsuleGeometry(0.074, 0.26, 6, 12),
  calfMuscle: new THREE.SphereGeometry(0.078, 10, 8),
  boot: new THREE.CapsuleGeometry(0.054, 0.145, 6, 10),
  ring: new THREE.RingGeometry(0.58, 0.73, 28),
  carrierCone: new THREE.ConeGeometry(0.16, 0.30, 4),
  armband: new THREE.CylinderGeometry(0.098, 0.089, 0.055, 12),
  shadow: new THREE.CircleGeometry(0.52, 16),
};

const sharedShadowMat = new THREE.MeshBasicMaterial({
  color: 0x050a07,
  transparent: true,
  opacity: 0.4,
  depthWrite: false,
});

const sharedEyeWhiteMat = new THREE.MeshStandardMaterial({
  color: '#F8FAFC',
  roughness: 0.25,
});

const sharedIrisMat = new THREE.MeshStandardMaterial({
  color: '#17120E',
  roughness: 0.15,
});

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createHairMesh(
  style: PlayerProfile['appearance']['hairStyle'],
  hairMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  if (style === 'buzz') {
    const g = new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const cap = new THREE.Mesh(g, hairMat);
    cap.position.set(0, 0.015, -0.006);
    group.add(cap);
    disposables.push(g);
  } else if (style === 'fade') {
    const g = new THREE.CylinderGeometry(0.114, 0.128, 0.072, 12);
    const top = new THREE.Mesh(g, hairMat);
    top.position.set(0, 0.095, -0.008);
    group.add(top);
    disposables.push(g);
  } else if (style === 'afro') {
    const g = new THREE.SphereGeometry(0.156, 14, 12);
    const afro = new THREE.Mesh(g, hairMat);
    afro.position.set(0, 0.068, -0.042);
    group.add(afro);
    disposables.push(g);
  } else if (style === 'dreads') {
    const cg = new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const crown = new THREE.Mesh(cg, hairMat);
    crown.position.set(0, 0.032, -0.012);
    group.add(crown);
    const strandGeo = new THREE.CylinderGeometry(0.015, 0.013, 0.16, 6);
    disposables.push(cg, strandGeo);
    for (let i = 0; i < 8; i++) {
      const ang = Math.PI * 0.65 + (i / 7) * Math.PI * 0.7;
      const strand = new THREE.Mesh(strandGeo, hairMat);
      strand.position.set(Math.sin(ang) * 0.115, -0.035, -Math.abs(Math.cos(ang)) * 0.105 - 0.025);
      strand.rotation.x = 0.24;
      group.add(strand);
    }
  } else if (style === 'cornrows') {
    const ridgeGeo = new THREE.BoxGeometry(0.025, 0.03, 0.19);
    disposables.push(ridgeGeo);
    for (let i = -2; i <= 2; i++) {
      const ridge = new THREE.Mesh(ridgeGeo, hairMat);
      ridge.position.set(i * 0.036, 0.112, -0.018);
      group.add(ridge);
    }
  } else {
    const cg = new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const cap = new THREE.Mesh(cg, hairMat);
    cap.position.set(0, 0.024, -0.006);
    group.add(cap);
    const bandMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 });
    const bg = new THREE.TorusGeometry(0.131, 0.016, 6, 18);
    const band = new THREE.Mesh(bg, bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.056, -0.004);
    group.add(band);
    disposables.push(cg, bg, bandMat);
  }
  return group;
}

export function buildArticulatedPlayer(
  profile: PlayerProfile,
  kit: TeamKit,
  maxAnisotropy: number,
  isReferee = false
): ArticulatedPlayerRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  const contactShadow = new THREE.Mesh(sharedGeos.shadow, sharedShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#D6AA45',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  disposables.push(ringMat);
  const selectionRing = new THREE.Mesh(sharedGeos.ring, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  selectionRing.visible = false;
  root.add(selectionRing);

  const markerMat = new THREE.MeshBasicMaterial({
    color: '#D6AA45',
    transparent: true,
    opacity: 0.95,
  });
  disposables.push(markerMat);
  const carrierMarker = new THREE.Mesh(sharedGeos.carrierCone, markerMat);
  carrierMarker.rotation.x = Math.PI;
  carrierMarker.position.y = 2.48;
  carrierMarker.visible = false;
  root.add(carrierMarker);

  const bodyRoot = new THREE.Group();
  const hScale = profile.appearance.heightScale * 1.12;
  const isForward = !isReferee && profile.positionNumber <= 8;
  const bScale = isReferee
    ? 1.05
    : isForward
    ? THREE.MathUtils.clamp(profile.appearance.bulkScale * 1.16, 1.26, 1.54)
    : THREE.MathUtils.clamp(profile.appearance.bulkScale * 1.06, 0.96, 1.15);
  const depthScale = isForward ? bScale * 1.04 : bScale * 0.96;
  bodyRoot.scale.set(bScale, hScale, depthScale);
  root.add(bodyRoot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.appearance.skinTone,
    roughness: 0.42,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: profile.appearance.hairColor,
    roughness: 0.85,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: isReferee ? '#111827' : kit.socks,
    roughness: 0.72,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: profile.appearance.bootColor,
    roughness: 0.28,
    metalness: 0.3,
  });
  disposables.push(skinMat, hairMat, sockMat, bootMat);

  const tex = createJerseyFaceTextures(
    isReferee
      ? {
          primary: '#0EA5E9',
          secondary: '#0F172A',
          accent: '#FACC15',
          shorts: '#0F172A',
          socks: '#0F172A',
          collar: '#0F172A',
          pattern: 'solid',
        }
      : kit,
    isReferee ? 0 : profile.positionNumber,
    maxAnisotropy
  );
  disposables.push(
    tex.frontMap,
    tex.backMap,
    tex.sideMap,
    tex.sleeveLeftMap,
    tex.sleeveRightMap,
    tex.shortsMap
  );

  const jerseySideMat = new THREE.MeshStandardMaterial({ map: tex.sideMap, roughness: 0.58 });
  const jerseyFrontMat = new THREE.MeshStandardMaterial({ map: tex.frontMap, roughness: 0.58 });
  const jerseyBackMat = new THREE.MeshStandardMaterial({ map: tex.backMap, roughness: 0.58 });
  const sleeveLMat = new THREE.MeshStandardMaterial({ map: tex.sleeveLeftMap, roughness: 0.58 });
  const sleeveRMat = new THREE.MeshStandardMaterial({ map: tex.sleeveRightMap, roughness: 0.58 });
  const shortsMat = new THREE.MeshStandardMaterial({ map: tex.shortsMap, roughness: 0.64 });
  disposables.push(
    jerseySideMat,
    jerseyFrontMat,
    jerseyBackMat,
    sleeveLMat,
    sleeveRMat,
    shortsMat
  );

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  bodyRoot.add(hips);

  const pelvisMesh = new THREE.Mesh(sharedGeos.pelvis, shortsMat);
  pelvisMesh.scale.set(1.05, 1, 0.78);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const torsoMesh = new THREE.Mesh(sharedGeos.torso, [
    jerseySideMat,
    jerseySideMat,
    jerseySideMat,
    jerseySideMat,
    jerseyFrontMat,
    jerseyBackMat,
  ]);
  torsoMesh.position.y = 0.28;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  const leftPec = new THREE.Mesh(sharedGeos.chestPec, jerseySideMat);
  leftPec.scale.set(0.95, 0.85, 0.78);
  leftPec.position.set(0.11, 0.4, 0.085);
  const rightPec = new THREE.Mesh(sharedGeos.chestPec, jerseySideMat);
  rightPec.scale.set(0.95, 0.85, 0.78);
  rightPec.position.set(-0.11, 0.4, 0.085);

  const leftDeltoid = new THREE.Mesh(sharedGeos.shoulderCap, sleeveLMat);
  leftDeltoid.scale.set(1.08, 1.04, 1.08);
  leftDeltoid.position.set(0.27, 0.50, 0);
  const rightDeltoid = new THREE.Mesh(sharedGeos.shoulderCap, sleeveRMat);
  rightDeltoid.scale.set(1.08, 1.04, 1.08);
  rightDeltoid.position.set(-0.27, 0.50, 0);

  const traps = new THREE.Mesh(sharedGeos.trapRidge, jerseySideMat);
  traps.position.set(0, 0.54, -0.01);
  traps.scale.set(isForward ? 1.18 : 0.96, isForward ? 1.28 : 0.90, 1);
  torso.add(leftPec, rightPec, leftDeltoid, rightDeltoid, traps);

  const ballAnchor = new THREE.Group();
  ballAnchor.position.set(-0.22, 0.29, 0.14);
  torso.add(ballAnchor);

  const neckMesh = new THREE.Mesh(sharedGeos.neck, skinMat);
  neckMesh.position.y = 0.59;
  neckMesh.scale.set(isForward ? 1.16 : 0.92, 1, isForward ? 1.16 : 0.92);
  torso.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.71;
  torso.add(head);

  const headMesh = new THREE.Mesh(sharedGeos.head, skinMat);
  headMesh.scale.set(0.95, 1.03, 1.02);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Sculpted athletic jawline & chin
  const jawMesh = new THREE.Mesh(sharedGeos.jaw, skinMat);
  jawMesh.position.set(0, -0.074, 0.028);
  jawMesh.rotation.x = 0.14;
  head.add(jawMesh);

  // Left & Right Ears
  const leftEar = new THREE.Mesh(sharedGeos.ear, skinMat);
  leftEar.scale.set(0.38, 0.85, 0.56);
  leftEar.position.set(0.122, 0.0, -0.008);
  const rightEar = new THREE.Mesh(sharedGeos.ear, skinMat);
  rightEar.scale.set(0.38, 0.85, 0.56);
  rightEar.position.set(-0.122, 0.0, -0.008);
  head.add(leftEar, rightEar);

  // Eyes (Sclera + Dark Iris/Pupil)
  const leftEyeWhite = new THREE.Mesh(sharedGeos.eyeWhite, sharedEyeWhiteMat);
  leftEyeWhite.scale.set(1.12, 0.82, 0.72);
  leftEyeWhite.position.set(0.044, 0.018, 0.114);
  const rightEyeWhite = new THREE.Mesh(sharedGeos.eyeWhite, sharedEyeWhiteMat);
  rightEyeWhite.scale.set(1.12, 0.82, 0.72);
  rightEyeWhite.position.set(-0.044, 0.018, 0.114);

  const leftIris = new THREE.Mesh(sharedGeos.eyeIris, sharedIrisMat);
  leftIris.position.set(0.044, 0.018, 0.124);
  const rightIris = new THREE.Mesh(sharedGeos.eyeIris, sharedIrisMat);
  rightIris.position.set(-0.044, 0.018, 0.124);

  // Expressive Independent Eyebrows
  const leftBrow = new THREE.Mesh(sharedGeos.brow, hairMat);
  leftBrow.position.set(0.045, 0.044, 0.118);
  leftBrow.rotation.z = 0.08;
  const rightBrow = new THREE.Mesh(sharedGeos.brow, hairMat);
  rightBrow.position.set(-0.045, 0.044, 0.118);
  rightBrow.rotation.z = -0.08;

  // Sculpted Nose Bridge & Tip
  const noseBridge = new THREE.Mesh(sharedGeos.noseBridge, skinMat);
  noseBridge.position.set(0, -0.002, 0.126);
  noseBridge.rotation.x = -0.22;
  const noseTip = new THREE.Mesh(sharedGeos.noseTip, skinMat);
  noseTip.position.set(0, -0.019, 0.137);

  // Mouth / Lips tinted cleanly from player's skin tone
  const lipColor = new THREE.Color(profile.appearance.skinTone).multiplyScalar(0.68);
  const lipMat = new THREE.MeshStandardMaterial({ color: lipColor, roughness: 0.52 });
  disposables.push(lipMat);
  const mouth = new THREE.Mesh(sharedGeos.mouth, lipMat);
  mouth.position.set(0, -0.056, 0.115);

  head.add(
    leftEyeWhite,
    rightEyeWhite,
    leftIris,
    rightIris,
    leftBrow,
    rightBrow,
    noseBridge,
    noseTip,
    mouth
  );

  // Facial hair variety: honor explicit player creator choice, otherwise deterministic variety
  if (!isReferee) {
    const explicit = profile.appearance.facialHair;
    if (explicit === 'stubble') {
      const goatee = new THREE.Mesh(sharedGeos.goatee, hairMat);
      goatee.position.set(0, -0.088, 0.082);
      head.add(goatee);
    } else if (explicit === 'beard') {
      const beard = new THREE.Mesh(sharedGeos.fullBeard, hairMat);
      beard.scale.set(0.97, 1.02, 1.03);
      beard.position.set(0, -0.012, 0.004);
      head.add(beard);
    } else if (!explicit) {
      const fhRoll = hashString(profile.id) % 10;
      if (isForward ? fhRoll >= 5 && fhRoll <= 7 : fhRoll >= 7) {
        const goatee = new THREE.Mesh(sharedGeos.goatee, hairMat);
        goatee.position.set(0, -0.088, 0.082);
        head.add(goatee);
      } else if (isForward ? fhRoll >= 8 : fhRoll === 9) {
        const beard = new THREE.Mesh(sharedGeos.fullBeard, hairMat);
        beard.scale.set(0.97, 1.02, 1.03);
        beard.position.set(0, -0.012, 0.004);
        head.add(beard);
      }
    }
  }

  const hairGroup = createHairMesh(profile.appearance.hairStyle, hairMat, disposables);
  head.add(hairGroup);

  const buildArm = (side: -1 | 1, sleeveMat: THREE.Material) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 0.49, 0);
    const sleeve = new THREE.Mesh(sharedGeos.sleeve, sleeveMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    const bicep = new THREE.Mesh(sharedGeos.bicepCap, skinMat);
    bicep.position.set(0, -0.20, 0.014);
    bicep.scale.set(1.08, 1.32, 1.08);
    bicep.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    const forearm = new THREE.Mesh(sharedGeos.forearm, skinMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(sharedGeos.hand, skinMat);
    hand.position.set(0, -0.25, 0.01);
    elbow.add(forearm, hand);

    shoulder.add(sleeve, bicep, elbow);
    return { shoulder, elbow };
  };

  const leftArmBuilt = buildArm(1, sleeveLMat);
  const rightArmBuilt = buildArm(-1, sleeveRMat);
  // Team Captain (#8 pack leader / #9 skipper) gold armband on left sleeve
  if (!isReferee && profile.positionNumber === 8) {
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#D6AA45',
      roughness: 0.35,
      metalness: 0.2,
    });
    const captainBand = new THREE.Mesh(sharedGeos.armband, bandMat);
    captainBand.position.y = -0.175;
    leftArmBuilt.shoulder.add(captainBand);
    disposables.push(bandMat);
  }
  torso.add(leftArmBuilt.shoulder, rightArmBuilt.shoulder);

  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.115, -0.06, 0);

    const shortLeg = new THREE.Mesh(sharedGeos.shortLeg, shortsMat);
    shortLeg.position.y = -0.1;
    shortLeg.castShadow = true;

    const thigh = new THREE.Mesh(sharedGeos.thigh, skinMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;

    const quad = new THREE.Mesh(sharedGeos.quadBulge, skinMat);
    quad.position.set(0, -0.25, 0.032);
    quad.scale.set(0.96, 1.35, 0.92);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.43;

    const sock = new THREE.Mesh(sharedGeos.calf, sockMat);
    sock.position.y = -0.2;
    sock.castShadow = true;

    const calfMusc = new THREE.Mesh(sharedGeos.calfMuscle, sockMat);
    calfMusc.position.set(0, -0.13, -0.024);
    calfMusc.scale.set(0.95, 1.32, 0.92);

    const boot = new THREE.Mesh(sharedGeos.boot, bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.42, 0.055);
    boot.castShadow = true;

    kneePivot.add(sock, calfMusc, boot);
    hipPivot.add(shortLeg, thigh, quad, kneePivot);
    return { hipPivot, kneePivot };
  };

  const leftLegBuilt = buildLeg(1);
  const rightLegBuilt = buildLeg(-1);
  hips.add(leftLegBuilt.hipPivot, rightLegBuilt.hipPivot);

  return {
    root,
    bodyRoot,
    hips,
    torso,
    head,
    leftBrow,
    rightBrow,
    mouth,
    leftArm: leftArmBuilt.shoulder,
    rightArm: rightArmBuilt.shoulder,
    leftElbow: leftArmBuilt.elbow,
    rightElbow: rightArmBuilt.elbow,
    leftLeg: leftLegBuilt.hipPivot,
    rightLeg: rightLegBuilt.hipPivot,
    leftKnee: leftLegBuilt.kneePivot,
    rightKnee: rightLegBuilt.kneePivot,
    ballAnchor,
    selectionRing,
    carrierMarker,
    contactShadow,
    disposables,
  };
}

export function animatePlayerPose(
  rig: ArticulatedPlayerRig,
  pose: PlayerAnimPose,
  phase: number,
  hasBall: boolean,
  speedNorm: number,
  turnLean = 0,
  actionProgress = 0.5
): void {
  rig.bodyRoot.position.set(0, 0, 0);
  rig.bodyRoot.rotation.set(0, 0, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(0, 0, 0);
  rig.rightElbow.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.x = 0.12;
  rig.rightKnee.rotation.x = 0.12;
  rig.ballAnchor.position.set(-0.22, 0.29, 0.14);
  rig.ballAnchor.rotation.set(0.16, -0.22, 0.24);

  // Dynamic facial expression feedback per rugby action
  if (pose === 'try_dive' || pose === 'celebrate') {
    rig.leftBrow.position.y = 0.052;
    rig.rightBrow.position.y = 0.052;
    rig.leftBrow.rotation.z = -0.14;
    rig.rightBrow.rotation.z = 0.14;
    rig.mouth.scale.set(1.18, 2.05, 1);
  } else if (
    pose === 'tackle' ||
    pose === 'fend' ||
    pose === 'scrum_bind' ||
    pose === 'ruck_bind' ||
    pose === 'sprint'
  ) {
    rig.leftBrow.position.y = 0.039;
    rig.rightBrow.position.y = 0.039;
    rig.leftBrow.rotation.z = 0.22;
    rig.rightBrow.rotation.z = -0.22;
    rig.mouth.scale.set(1.12, 0.82, 1);
  } else {
    rig.leftBrow.position.y = 0.044;
    rig.rightBrow.position.y = 0.044;
    rig.leftBrow.rotation.z = 0.06;
    rig.rightBrow.rotation.z = -0.06;
    rig.mouth.scale.set(1, 0.92, 1);
  }

  if (pose === 'idle') {
    const breath = Math.sin(phase * 2.2) * 0.018;
    rig.torso.rotation.x = 0.09 + breath;
    rig.head.rotation.x = -0.05;
    if (hasBall) {
      // Natural one-arm rib tuck against right side while standing ready
      rig.rightArm.rotation.set(0.14, 0.08, -0.11);
      rig.rightElbow.rotation.set(-1.58, 0.16, 0.42);
      rig.leftArm.rotation.set(0.18, 0, 0.18);
      rig.leftElbow.rotation.set(-0.62, 0, 0);
      rig.ballAnchor.position.set(-0.23, 0.27, 0.13);
      rig.ballAnchor.rotation.set(0.30, 0.05, 0.18);
    } else {
      rig.leftArm.rotation.set(0.14, 0, 0.16);
      rig.rightArm.rotation.set(0.14, 0, -0.16);
      rig.leftElbow.rotation.set(-0.35, 0, 0);
      rig.rightElbow.rotation.set(-0.35, 0, 0);
    }
    rig.leftLeg.rotation.set(-0.08, 0, 0.05);
    rig.rightLeg.rotation.set(0.08, 0, -0.05);
  } else if (
    pose === 'run' ||
    pose === 'sprint' ||
    pose === 'sidestep' ||
    pose === 'fend' ||
    pose === 'dummy'
  ) {
    const stride = Math.sin(phase);
    const cosStride = Math.cos(phase);
    const amp =
      pose === 'sprint' || pose === 'sidestep'
        ? 1.18
        : 0.86 * Math.max(0.52, speedNorm);
    const lean =
      pose === 'sprint'
        ? 0.40
        : pose === 'fend'
        ? 0.28
        : 0.22 * Math.max(0.38, speedNorm);
    rig.bodyRoot.position.y =
      Math.abs(cosStride) * (pose === 'sprint' ? 0.13 : 0.075 * Math.max(0.4, speedNorm));
    rig.bodyRoot.rotation.z = THREE.MathUtils.clamp(-turnLean * 0.65, -0.28, 0.28);
    rig.hips.rotation.y = stride * 0.14 * (pose === 'sprint' ? 1.25 : 0.85);
    rig.torso.rotation.x = lean;
    rig.torso.rotation.z =
      pose === 'sidestep'
        ? Math.sin(phase * 2.4) * 0.46
        : THREE.MathUtils.clamp(-turnLean * 0.35, -0.2, 0.2);
    rig.torso.rotation.y =
      pose === 'dummy' ? Math.sin(phase * 2.8) * 0.92 : -stride * 0.14;
    rig.head.rotation.x = -lean * 0.55;

    rig.leftLeg.rotation.x = stride * amp;
    rig.rightLeg.rotation.x = -stride * amp;
    rig.leftKnee.rotation.x = Math.max(0.1, -stride * 1.02 + 0.46);
    rig.rightKnee.rotation.x = Math.max(0.1, stride * 1.02 + 0.46);

    if (pose === 'fend') {
      // Right arm clamps ball tightly into ribs; left arm thrusts forward in stiff-arm fend
      rig.rightArm.rotation.set(0.14, 0.08, -0.10);
      rig.rightElbow.rotation.set(-1.66, 0.15, 0.44);
      rig.leftArm.rotation.set(-1.56, 0.18, 0.24);
      rig.leftElbow.rotation.set(-0.08, 0, 0);
      rig.ballAnchor.position.set(-0.23, 0.28, 0.14);
      rig.ballAnchor.rotation.set(0.28, 0.06, 0.18);
    } else if (pose === 'dummy') {
      rig.leftArm.rotation.set(-0.55, 0.35, 0.28);
      rig.leftElbow.rotation.set(-1.12, 0, -0.45);
      rig.rightArm.rotation.set(-0.48, -0.35, -0.22);
      rig.rightElbow.rotation.set(-1.12, 0, 0.52);
      rig.ballAnchor.position.set(-0.14, 0.33, 0.24);
      rig.ballAnchor.rotation.set(0.45, 0.25, 0.22);
    } else if (hasBall) {
      if (pose === 'sprint' || pose === 'sidestep') {
        // Ball clamped securely in right arm crook while free left arm pumps dynamically
        rig.rightArm.rotation.set(0.14 - stride * 0.08, 0.08, -0.10);
        rig.rightElbow.rotation.set(-1.68, 0.15, 0.44);
        rig.leftArm.rotation.set(-0.36 - stride * 0.88, 0, 0.18);
        rig.leftElbow.rotation.set(-1.28, 0, 0);
        rig.ballAnchor.position.set(-0.23, 0.28, 0.14);
        rig.ballAnchor.rotation.set(0.28, 0.06, 0.18);
      } else {
        // Athletic high-chest rugby carry: right arm hugs ball tight to ribs/pec, left arm pumps cleanly
        const bob = stride * 0.07;
        rig.rightArm.rotation.set(0.12 - bob, 0.12, -0.12);
        rig.rightElbow.rotation.set(-1.62, 0.18, 0.48);
        rig.leftArm.rotation.set(-0.28 - stride * 0.48, -0.18, 0.16);
        rig.leftElbow.rotation.set(-1.32, -0.14, -0.48);
        rig.ballAnchor.position.set(-0.18, 0.30, 0.18);
        rig.ballAnchor.rotation.set(0.36, -0.18, 0.22);
      }
    } else {
      // Natural bent-elbow athletic running swing
      rig.leftArm.rotation.set(-stride * amp * 0.84, 0, 0.18);
      rig.rightArm.rotation.set(stride * amp * 0.84, 0, -0.18);
      rig.leftElbow.rotation.set(-1.18, 0, 0);
      rig.rightElbow.rotation.set(-1.18, 0, 0);
    }
  } else if (pose === 'pass') {
    const swing = Math.sin(actionProgress * Math.PI);
    const stride = Math.sin(phase);
    const runAmp = speedNorm > 0.14 ? 0.88 * Math.max(0.45, speedNorm) : 0;
    rig.bodyRoot.position.y = speedNorm > 0.14 ? Math.abs(Math.cos(phase)) * 0.07 : 0;
    rig.torso.rotation.y = 0.62 * swing;
    rig.torso.rotation.x = 0.22;
    rig.hips.rotation.y = 0.24 * swing;
    rig.leftArm.rotation.set(-0.78, 0.52 * swing, 0.35);
    rig.rightArm.rotation.set(-0.78, -0.52 * swing, -0.35);
    rig.leftElbow.rotation.set(-0.75, 0, -0.28);
    rig.rightElbow.rotation.set(-0.75, 0, 0.28);
    if (runAmp > 0) {
      rig.leftLeg.rotation.x = stride * runAmp;
      rig.rightLeg.rotation.x = -stride * runAmp;
      rig.leftKnee.rotation.x = Math.max(0.1, -stride * 0.92 + 0.42);
      rig.rightKnee.rotation.x = Math.max(0.1, stride * 0.92 + 0.42);
    } else {
      rig.leftLeg.rotation.x = 0.34;
      rig.rightLeg.rotation.x = -0.34;
      rig.leftKnee.rotation.x = 0.28;
    }
  } else if (pose === 'catch') {
    const reach = Math.sin(actionProgress * Math.PI);
    const stride = Math.sin(phase);
    const isMoving = speedNorm > 0.14;
    const runAmp = isMoving ? 0.92 * Math.max(0.5, speedNorm) : 0;
    rig.bodyRoot.position.y = isMoving
      ? Math.abs(Math.cos(phase)) * 0.08 + 0.04 * reach
      : 0.08 * reach;
    rig.torso.rotation.x = isMoving ? 0.24 : 0.14;
    rig.head.rotation.x = -0.18;
    // Hands angled inward catching the sides of the rugby ball into chest while keeping stride!
    rig.leftArm.rotation.set(-0.88 - 0.22 * reach, -0.18, 0.22);
    rig.rightArm.rotation.set(-0.88 - 0.22 * reach, 0.18, -0.22);
    rig.leftElbow.rotation.set(-0.92, -0.22, -0.58);
    rig.rightElbow.rotation.set(-0.92, 0.22, 0.58);
    rig.ballAnchor.position.set(-0.08, 0.34, 0.22);
    rig.ballAnchor.rotation.set(-0.18, 0.12, 0.20);
    if (runAmp > 0) {
      rig.leftLeg.rotation.x = stride * runAmp;
      rig.rightLeg.rotation.x = -stride * runAmp;
      rig.leftKnee.rotation.x = Math.max(0.1, -stride * 0.96 + 0.44);
      rig.rightKnee.rotation.x = Math.max(0.1, stride * 0.96 + 0.44);
    } else {
      rig.leftLeg.rotation.x = 0.22;
      rig.rightLeg.rotation.x = -0.22;
      rig.leftKnee.rotation.x = 0.36;
      rig.rightKnee.rotation.x = 0.36;
    }
  } else if (pose === 'kick') {
    const follow = THREE.MathUtils.clamp(actionProgress * 1.4, 0, 1);
    rig.torso.rotation.x = -0.18 * follow;
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(0.45, -1.35, follow);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(0.95, 0.08, follow);
    rig.leftLeg.rotation.x = 0.28;
    rig.leftArm.rotation.set(-0.58, 0, 0.68);
    rig.rightArm.rotation.set(0.38, 0, -0.38);
    rig.leftElbow.rotation.set(-0.55, 0, 0);
    rig.rightElbow.rotation.set(-0.55, 0, 0);
  } else if (pose === 'tackle') {
    // Clear horizontal rugby shoulder dive & wrap around waist/legs
    rig.bodyRoot.position.set(0, 0.34, -0.35);
    rig.bodyRoot.rotation.x = 1.24;
    rig.head.rotation.x = -0.56;
    rig.torso.rotation.x = 0.14;
    rig.leftArm.rotation.set(-1.32, -0.48, 0.38);
    rig.rightArm.rotation.set(-1.32, 0.48, -0.38);
    rig.leftElbow.rotation.set(-0.78, 0, -0.45);
    rig.rightElbow.rotation.set(-0.78, 0, 0.45);
    rig.leftLeg.rotation.x = -0.26;
    rig.rightLeg.rotation.x = 0.22;
    rig.leftKnee.rotation.x = 0.28;
    rig.rightKnee.rotation.x = 0.42;
  } else if (pose === 'tackled_ground') {
    // Tackled player lies flat on the grass with knees slightly flexed and arms placing the ball back
    rig.bodyRoot.position.set(0, 0.19, -0.82);
    rig.bodyRoot.rotation.x = Math.PI * 0.5;
    rig.torso.rotation.x = 0.04;
    rig.head.rotation.x = -0.22;
    rig.leftArm.rotation.set(-2.35, 0, 0.24);
    rig.rightArm.rotation.set(-2.35, 0, -0.24);
    rig.leftElbow.rotation.set(-0.35, 0, 0);
    rig.rightElbow.rotation.set(-0.35, 0, 0);
    rig.leftLeg.rotation.x = 0.14;
    rig.rightLeg.rotation.x = -0.10;
    rig.leftKnee.rotation.x = 0.26;
    rig.rightKnee.rotation.x = 0.18;
    rig.ballAnchor.position.set(0, 0.32, 0.28);
  } else if (pose === 'ruck_bind' || pose === 'scrum_bind') {
    const drive = Math.sin(phase * 1.35) * 0.09;
    rig.bodyRoot.position.y = -0.14;
    rig.torso.rotation.x = (pose === 'scrum_bind' ? 1.18 : 1.02) + drive;
    rig.head.rotation.x = -0.68;
    rig.leftArm.rotation.set(-1.02, 0, 0.26);
    rig.rightArm.rotation.set(-1.02, 0, -0.26);
    rig.leftElbow.rotation.set(-0.75, 0, 0);
    rig.rightElbow.rotation.set(-0.75, 0, 0);
    rig.leftLeg.rotation.x = -0.62 + drive * 1.4;
    rig.rightLeg.rotation.x = 0.42 - drive * 1.4;
    rig.leftKnee.rotation.x = 0.72;
    rig.rightKnee.rotation.x = 0.54;
  } else if (pose === 'lineout_jump') {
    rig.bodyRoot.position.y = 1.18;
    rig.leftArm.rotation.set(-2.78, 0, 0.14);
    rig.rightArm.rotation.set(-2.78, 0, -0.14);
    rig.leftElbow.rotation.set(-0.18, 0, 0);
    rig.rightElbow.rotation.set(-0.18, 0, 0);
    rig.leftLeg.rotation.x = 0.08;
    rig.rightLeg.rotation.x = 0.14;
  } else if (pose === 'lineout_throw') {
    const cock = Math.sin(phase * 1.4) * 0.38;
    rig.torso.rotation.x = -0.22 + cock * 0.5;
    rig.leftArm.rotation.set(-2.35 + cock, 0, 0.14);
    rig.rightArm.rotation.set(-2.35 + cock, 0, -0.14);
    rig.leftElbow.rotation.set(-0.62, 0, -0.24);
    rig.rightElbow.rotation.set(-0.62, 0, 0.24);
    rig.leftLeg.rotation.x = 0.24;
    rig.rightLeg.rotation.x = -0.24;
  } else if (pose === 'try_dive') {
    rig.bodyRoot.position.y = 0.62;
    rig.bodyRoot.rotation.x = 1.4;
    rig.head.rotation.x = -0.55;
    rig.leftArm.rotation.set(-2.15, 0, 0.10);
    rig.rightArm.rotation.set(-2.15, 0, -0.10);
    rig.leftElbow.rotation.set(-0.18, 0, -0.32);
    rig.rightElbow.rotation.set(-0.18, 0, 0.32);
    rig.ballAnchor.position.set(0, 0.72, 0.46);
    rig.ballAnchor.rotation.set(1.05, 0, 0);
    rig.leftLeg.rotation.x = -0.18;
    rig.rightLeg.rotation.x = 0.12;
  } else if (pose === 'celebrate') {
    const bounce = Math.abs(Math.sin(phase * 3.8)) * 0.34;
    rig.bodyRoot.position.y = bounce;
    rig.leftArm.rotation.set(-2.55 + Math.sin(phase * 4) * 0.28, 0, 0.42);
    rig.rightArm.rotation.set(-2.55 - Math.sin(phase * 4) * 0.28, 0, -0.42);
    rig.leftElbow.rotation.set(-0.28, 0, 0);
    rig.rightElbow.rotation.set(-0.28, 0, 0);
    rig.torso.rotation.x = -0.12;
    rig.leftLeg.rotation.x = Math.sin(phase * 3.8) * 0.24;
    rig.rightLeg.rotation.x = -Math.sin(phase * 3.8) * 0.24;
  }
}
