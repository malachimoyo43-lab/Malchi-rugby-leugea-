import * as THREE from 'three';
import { GraphicsQuality, TeamData, TimeOfDay, WeatherCondition } from '../types/rugby';
import {
  createFlagTexture,
  createJumboScreenTexture,
  createRugbyPitchTexture,
  createSponsorHoardingTexture,
} from './Textures';

export interface StadiumResources {
  group: THREE.Group;
  hoardingTexture: THREE.CanvasTexture;
  crowdMesh: THREE.InstancedMesh;
  crowdBaseMatrices: THREE.Matrix4[];
  crowdCount: number;
  rainPoints: THREE.Points | null;
  confettiPoints: THREE.Points | null;
  confettiVelocities: Float32Array | null;
  flags: THREE.Mesh[];
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  dispose: () => void;
}

export function buildRugbyStadium(
  scene: THREE.Scene,
  homeTeam: TeamData,
  awayTeam: TeamData,
  options: {
    maxAnisotropy: number;
    crowdQuality: 'low' | 'high';
    quality: GraphicsQuality;
    timeOfDay: TimeOfDay;
    weather: WeatherCondition;
    shadows: boolean;
  }
): StadiumResources {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  // Lighting & Sky atmosphere by time of day & weather
  const skyColors: Record<TimeOfDay, { bg: number; fog: number; key: number; keyInt: number; skyHemi: number; groundHemi: number; hemiInt: number }> = {
    day: {
      bg: options.weather === 'overcast' || options.weather === 'rain' ? 0x6b7f8c : 0x72b4e8,
      fog: options.weather === 'overcast' || options.weather === 'rain' ? 0x6b7f8c : 0x8cc3eb,
      key: 0xfff3d6,
      keyInt: options.weather === 'rain' ? 1.2 : 1.75,
      skyHemi: 0xaad8ff,
      groundHemi: 0x26482a,
      hemiInt: 0.72,
    },
    dusk: {
      bg: 0x1b2438,
      fog: 0x1b2438,
      key: 0xffc78a,
      keyInt: 1.5,
      skyHemi: 0x5c72a6,
      groundHemi: 0x182b1e,
      hemiInt: 0.65,
    },
    night: {
      bg: 0x09111d,
      fog: 0x09111d,
      key: 0xeaf2ff,
      keyInt: 1.65,
      skyHemi: 0x2f436e,
      groundHemi: 0x122417,
      hemiInt: 0.58,
    },
  };

  const atm = skyColors[options.timeOfDay];
  scene.background = new THREE.Color(atm.bg);
  scene.fog = new THREE.FogExp2(atm.fog, options.weather === 'rain' ? 0.0042 : 0.0024);

  const hemiLight = new THREE.HemisphereLight(atm.skyHemi, atm.groundHemi, atm.hemiInt);
  hemiLight.position.set(0, 60, 0);
  group.add(hemiLight);

  const isLow = options.quality === 'low';
  const isHighOrUltra = options.quality === 'high' || options.quality === 'ultra';
  const isUltra = options.quality === 'ultra';
  const shadowsActive = options.shadows && !isLow;
  const shadowSize = isHighOrUltra ? 2048 : 1024;

  const keyLight = new THREE.DirectionalLight(atm.key, atm.keyInt);
  keyLight.position.set(48, 72, 36);
  keyLight.castShadow = shadowsActive;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.radius = isHighOrUltra ? 2.5 : 1.5;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 190;
  keyLight.shadow.camera.left = -75;
  keyLight.shadow.camera.right = 75;
  keyLight.shadow.camera.top = 75;
  keyLight.shadow.camera.bottom = -75;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);

  // Subtle opposite fill/rim light for floodlit crispness
  const rimLight = new THREE.DirectionalLight(
    0xdceafe,
    options.timeOfDay === 'night' && isHighOrUltra ? 0.68 : 0.48
  );
  rimLight.position.set(-55, 48, -40);
  group.add(rimLight);

  // Exterior horizon ground plane (natural earth/grass surround so never floating in void)
  const outerGroundGeo = new THREE.CircleGeometry(360, 48);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x1d4726,
    roughness: 0.92,
    metalness: 0,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = shadowsActive;
  group.add(outerGround);
  disposables.push(outerGroundGeo, outerGroundMat);

  // Stadium pitch apron (surrounding lush bright turf margin around 70x120 pitch)
  const apronGeo = new THREE.PlaneGeometry(92, 144);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x227c37,
    roughness: 0.85,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = shadowsActive;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // Main Regulation Rugby Union Pitch (70m wide X by 120m long Z)
  const pitchTex = createRugbyPitchTexture(options.maxAnisotropy, !isLow);
  const pitchGeo = new THREE.PlaneGeometry(70, 120);
  const shinyNightTurf = isHighOrUltra && options.timeOfDay === 'night';
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: options.weather === 'rain' ? 0.30 : shinyNightTurf ? 0.36 : 0.78,
    metalness: options.weather === 'rain' || shinyNightTurf ? 0.12 : 0.02,
  });
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = shadowsActive;
  group.add(pitchMesh);
  disposables.push(pitchTex, pitchGeo, pitchMat);

  // Rugby Goalposts at Z = -50 and Z = +50
  // Standard width between uprights: 5.6m (x = ±2.8), crossbar at y = 3.0m, post height = 10.5m
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.45,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: homeTeam.homeKit.primary,
    roughness: 0.55,
  });
  const padAccentMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    roughness: 0.5,
  });
  disposables.push(postMat, padMat, padAccentMat);

  const uprightGeo = new THREE.CylinderGeometry(0.085, 0.1, 10.8, 12);
  const crossbarGeo = new THREE.CylinderGeometry(0.08, 0.08, 5.6, 12);
  const padGeo = new THREE.CylinderGeometry(0.25, 0.26, 1.95, 14);
  const padBandGeo = new THREE.CylinderGeometry(0.256, 0.256, 0.38, 14);
  const ribbonGeo = new THREE.PlaneGeometry(0.42, 0.14);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide });
  disposables.push(uprightGeo, crossbarGeo, padGeo, padBandGeo, ribbonGeo, ribbonMat);

  for (const endZ of [-50, 50]) {
    const postGroup = new THREE.Group();
    postGroup.position.set(0, 0, endZ);

    for (const sideX of [-2.8, 2.8]) {
      const upright = new THREE.Mesh(uprightGeo, postMat);
      upright.position.set(sideX, 5.4, 0);
      upright.castShadow = true;

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(sideX, 0.975, 0);
      pad.castShadow = true;

      const band = new THREE.Mesh(padBandGeo, padAccentMat);
      band.position.set(sideX, 1.18, 0);

      const topRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      topRibbon.position.set(sideX + 0.22, 10.65, 0);

      postGroup.add(upright, pad, band, topRibbon);
    }

    const crossbar = new THREE.Mesh(crossbarGeo, postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 3.0, 0);
    crossbar.castShadow = true;
    postGroup.add(crossbar);

    group.add(postGroup);
  }

  // Corner Flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8);
  const cornerFlagGeo = new THREE.PlaneGeometry(0.45, 0.3);
  const cornerFlagMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    side: THREE.DoubleSide,
    roughness: 0.6,
  });
  disposables.push(flagPoleGeo, cornerFlagGeo, cornerFlagMat);

  for (const fx of [-35.2, 35.2]) {
    for (const fz of [-50, 50]) {
      const pole = new THREE.Mesh(flagPoleGeo, postMat);
      pole.position.set(fx, 0.75, fz);
      const cloth = new THREE.Mesh(cornerFlagGeo, cornerFlagMat);
      cloth.position.set(fx + 0.22, 1.32, fz);
      group.add(pole, cloth);
    }
  }

  // Perimeter LED Sponsor Hoardings (cycling all 7 official sponsors) with dark protective housing
  const hoardingTexture = createSponsorHoardingTexture(options.maxAnisotropy);
  hoardingTexture.repeat.set(3, 1);
  const hoardingMat = new THREE.MeshStandardMaterial({
    map: hoardingTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: hoardingTexture,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.22 : 0.62,
    roughness: 0.32,
  });
  const hoardingTrimMat = new THREE.MeshStandardMaterial({ color: 0x0b120e, roughness: 0.5, metalness: 0.4 });
  disposables.push(hoardingTexture, hoardingMat, hoardingTrimMat);

  const sideBoardGeo = new THREE.BoxGeometry(0.6, 1.3, 128);
  const endBoardGeo = new THREE.BoxGeometry(80, 1.3, 0.6);
  const sideCapGeo = new THREE.BoxGeometry(0.74, 0.14, 128.4);
  const endCapGeo = new THREE.BoxGeometry(80.4, 0.14, 0.74);
  disposables.push(sideBoardGeo, endBoardGeo, sideCapGeo, endCapGeo);

  const leftBoard = new THREE.Mesh(sideBoardGeo, hoardingMat);
  leftBoard.position.set(-41, 0.65, 0);
  const rightBoard = new THREE.Mesh(sideBoardGeo, hoardingMat);
  rightBoard.position.set(41, 0.65, 0);
  const northBoard = new THREE.Mesh(endBoardGeo, hoardingMat);
  northBoard.position.set(0, 0.65, -66);
  const southBoard = new THREE.Mesh(endBoardGeo, hoardingMat);
  southBoard.position.set(0, 0.65, 66);

  const leftCap = new THREE.Mesh(sideCapGeo, hoardingTrimMat);
  leftCap.position.set(-41, 1.34, 0);
  const rightCap = new THREE.Mesh(sideCapGeo, hoardingTrimMat);
  rightCap.position.set(41, 1.34, 0);
  const northCap = new THREE.Mesh(endCapGeo, hoardingTrimMat);
  northCap.position.set(0, 1.34, -66);
  const southCap = new THREE.Mesh(endCapGeo, hoardingTrimMat);
  southCap.position.set(0, 1.34, 66);
  group.add(leftBoard, rightBoard, northBoard, southBoard, leftCap, rightCap, northCap, southCap);

  // Sideline Technical Areas & Substitutes Dugout Shelters (West touchline)
  const techZoneGeo = new THREE.PlaneGeometry(3.2, 14);
  const techZoneMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.22, depthWrite: false });
  const benchFrameGeo = new THREE.BoxGeometry(2.2, 2.2, 9.5);
  const benchGlassMat = new THREE.MeshStandardMaterial({ color: 0x0b1611, roughness: 0.35, metalness: 0.35 });
  const benchSeatGeo = new THREE.BoxGeometry(0.7, 0.55, 8.6);
  const benchSeatMat = new THREE.MeshStandardMaterial({ color: homeTeam.homeKit.primary, roughness: 0.55 });
  disposables.push(techZoneGeo, techZoneMat, benchFrameGeo, benchGlassMat, benchSeatGeo, benchSeatMat);

  for (const tz of [-16, 16]) {
    const zone = new THREE.Mesh(techZoneGeo, techZoneMat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(-37.2, 0.015, tz);

    const shelter = new THREE.Mesh(benchFrameGeo, benchGlassMat);
    shelter.position.set(-39.2, 1.1, tz);
    shelter.castShadow = true;

    const seat = new THREE.Mesh(benchSeatGeo, benchSeatMat);
    seat.position.set(-38.5, 0.3, tz);

    group.add(zone, shelter, seat);
  }

  // Stadium Grandstands, Roof Canopies & Player Tunnel
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x33413d, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1e2924,
    roughness: 0.45,
    metalness: 0.5,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: homeTeam.homeKit.primary,
    roughness: 0.5,
  });
  disposables.push(concreteMat, roofMat, trimMat);

  const buildStand = (
    length: number,
    depth: number,
    tiers: number,
    posX: number,
    posZ: number,
    rotY: number,
    hasTunnel: boolean
  ) => {
    const stand = new THREE.Group();
    stand.position.set(posX, 0, posZ);
    stand.rotation.y = rotY;

    for (let t = 0; t < tiers; t++) {
      const stepH = 1.6;
      const stepGeo = new THREE.BoxGeometry(length, stepH, depth / tiers);
      const step = new THREE.Mesh(stepGeo, t % 2 === 0 ? concreteMat : trimMat);
      step.position.set(0, stepH * 0.5 + t * stepH, -(t * (depth / tiers)));
      step.receiveShadow = true;
      step.castShadow = true;
      stand.add(step);
      disposables.push(stepGeo);
    }

    // Roof canopy
    const roofGeo = new THREE.BoxGeometry(length + 4, 0.6, depth * 1.15);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, tiers * 1.6 + 5.5, -depth * 0.42);
    roof.rotation.x = 0.08;
    roof.castShadow = true;
    stand.add(roof);
    disposables.push(roofGeo);

    // Structural pillars
    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, tiers * 1.6 + 5.8, 8);
    disposables.push(pillarGeo);
    for (let px = -length * 0.45; px <= length * 0.45; px += length * 0.3) {
      const pillar = new THREE.Mesh(pillarGeo, roofMat);
      pillar.position.set(px, (tiers * 1.6 + 5.8) * 0.5, -depth * 0.9);
      stand.add(pillar);
    }

    // Player Tunnel & Dressing Room Entrance on main West Stand
    if (hasTunnel) {
      const tunnelArchGeo = new THREE.BoxGeometry(7.2, 4.2, 6.5);
      const tunnelVoidMat = new THREE.MeshStandardMaterial({ color: 0x050806, roughness: 0.95 });
      const tunnelVoid = new THREE.Mesh(tunnelArchGeo, tunnelVoidMat);
      tunnelVoid.position.set(0, 2.1, 1.5);
      const tunnelFrameGeo = new THREE.BoxGeometry(8.4, 4.8, 1.2);
      const tunnelFrame = new THREE.Mesh(tunnelFrameGeo, trimMat);
      tunnelFrame.position.set(0, 2.4, 4.3);
      stand.add(tunnelVoid, tunnelFrame);
      disposables.push(tunnelArchGeo, tunnelVoidMat, tunnelFrameGeo);
    }

    group.add(stand);
  };

  buildStand(134, 18, 7, -56, 0, Math.PI / 2, true); // West Main Stand with Tunnel
  buildStand(134, 18, 7, 56, 0, -Math.PI / 2, false); // East Stand
  buildStand(86, 15, 6, 0, -78, 0, false); // North End Stand
  buildStand(86, 15, 6, 0, 78, Math.PI, false); // South End Stand

  // North Stand Jumbo Broadcast Stadium Screen
  const jumboTex = createJumboScreenTexture(
    homeTeam.code,
    homeTeam.homeKit.primary,
    awayTeam.code,
    awayTeam.homeKit.primary,
    homeTeam.stadiumName,
    options.maxAnisotropy
  );
  const jumboFrameGeo = new THREE.BoxGeometry(22, 8.6, 1.2);
  const jumboFaceGeo = new THREE.PlaneGeometry(20.6, 7.6);
  const jumboMat = new THREE.MeshStandardMaterial({
    map: jumboTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: jumboTex,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.35 : 0.72,
    roughness: 0.25,
  });
  const jumboFrame = new THREE.Mesh(jumboFrameGeo, roofMat);
  jumboFrame.position.set(0, 19.2, -73);
  const jumboFace = new THREE.Mesh(jumboFaceGeo, jumboMat);
  jumboFace.position.set(0, 19.2, -72.35);
  group.add(jumboFrame, jumboFace);
  disposables.push(jumboTex, jumboFrameGeo, jumboFaceGeo, jumboMat);

  // 4 Floodlight Towers + Warm Stadium Beam & Halo Glow at Dusk/Night
  const towerGeo = new THREE.CylinderGeometry(0.55, 0.95, 36, 10);
  const headGeo = new THREE.BoxGeometry(6.8, 3.3, 1.1);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: options.timeOfDay === 'day' ? 0xdbeafe : 0xfffef0,
  });
  disposables.push(towerGeo, headGeo, bulbMat);

  const showFloodGlow = options.timeOfDay !== 'day' && isHighOrUltra;
  let haloGeo: THREE.CircleGeometry | null = null;
  let haloMat: THREE.MeshBasicMaterial | null = null;
  let outerHaloGeo: THREE.CircleGeometry | null = null;
  let outerHaloMat: THREE.MeshBasicMaterial | null = null;
  let beamGeo: THREE.ConeGeometry | null = null;
  let beamMat: THREE.MeshBasicMaterial | null = null;

  if (showFloodGlow) {
    haloGeo = new THREE.CircleGeometry(6.8, 24);
    haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff8d6,
      transparent: true,
      opacity: isUltra ? 0.42 : 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    outerHaloGeo = new THREE.CircleGeometry(isUltra ? 13.5 : 10.2, 24);
    outerHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: isUltra ? 0.18 : 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    beamGeo = new THREE.ConeGeometry(isUltra ? 20 : 16, 42, 16, 1, true);
    beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: isUltra ? 0.085 : 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(haloGeo, haloMat, outerHaloGeo, outerHaloMat, beamGeo, beamMat);
  }

  for (const [tx, tz] of [
    [-58, -74],
    [58, -74],
    [-58, 74],
    [58, 74],
  ]) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(tx, 0, tz);
    const pole = new THREE.Mesh(towerGeo, roofMat);
    pole.position.y = 18;
    const lampHead = new THREE.Mesh(headGeo, bulbMat);
    lampHead.position.y = 36.2;
    lampHead.lookAt(-tx, 0, -tz);
    towerGroup.add(pole, lampHead);

    if (showFloodGlow && haloGeo && haloMat && outerHaloGeo && outerHaloMat && beamGeo && beamMat) {
      const innerHalo = new THREE.Mesh(haloGeo, haloMat);
      innerHalo.position.set(0, 0, 0.8);
      const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);
      outerHalo.position.set(0, 0, 0.9);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(0, 0, 21.5);
      lampHead.add(innerHalo, outerHalo, beam);
    }

    group.add(towerGroup);
  }

  if (options.timeOfDay !== 'day') {
    const floodIntensity =
      options.timeOfDay === 'night' ? (isUltra ? 1.25 : isHighOrUltra ? 1.05 : 0.85) : isUltra ? 0.65 : 0.45;
    const floodFill = new THREE.PointLight(0xfff4d6, floodIntensity, 240, 0.35);
    floodFill.position.set(0, 42, 0);
    group.add(floodFill);
  }

  // National Flags on Roof Canopies & Stadium Corners (skipped on Low mode for fast mobile FPS)
  const flags: THREE.Mesh[] = [];
  if (!isLow) {
    const homeFlagTex = createFlagTexture(homeTeam.flagColors, homeTeam.code, options.maxAnisotropy);
    const awayFlagTex = createFlagTexture(awayTeam.flagColors, awayTeam.code, options.maxAnisotropy);
    const homeFlagMat = new THREE.MeshStandardMaterial({
      map: homeFlagTex,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const awayFlagMat = new THREE.MeshStandardMaterial({
      map: awayFlagTex,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const bigFlagGeo = new THREE.PlaneGeometry(5.8, 3.5, 8, 2);
    const bigPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 9.5, 8);
    disposables.push(homeFlagTex, awayFlagTex, homeFlagMat, awayFlagMat, bigFlagGeo, bigPoleGeo);

    const flagPositions: Array<{ x: number; y: number; z: number; mat: THREE.Material; rotY: number }> = [
      { x: -46, y: 17.5, z: -56, mat: homeFlagMat, rotY: 0 },
      { x: -46, y: 17.5, z: -28, mat: homeFlagMat, rotY: 0 },
      { x: -46, y: 17.5, z: 0, mat: homeFlagMat, rotY: 0 },
      { x: -46, y: 17.5, z: 28, mat: homeFlagMat, rotY: 0 },
      { x: -46, y: 17.5, z: 56, mat: homeFlagMat, rotY: 0 },
      { x: 46, y: 17.5, z: -56, mat: awayFlagMat, rotY: Math.PI },
      { x: 46, y: 17.5, z: -28, mat: awayFlagMat, rotY: Math.PI },
      { x: 46, y: 17.5, z: 0, mat: awayFlagMat, rotY: Math.PI },
      { x: 46, y: 17.5, z: 28, mat: awayFlagMat, rotY: Math.PI },
      { x: 46, y: 17.5, z: 56, mat: awayFlagMat, rotY: Math.PI },
      { x: -24, y: 16, z: -69, mat: homeFlagMat, rotY: Math.PI / 2 },
      { x: 0, y: 16, z: -69, mat: homeFlagMat, rotY: Math.PI / 2 },
      { x: 24, y: 16, z: -69, mat: awayFlagMat, rotY: Math.PI / 2 },
      { x: -24, y: 16, z: 69, mat: homeFlagMat, rotY: -Math.PI / 2 },
      { x: 0, y: 16, z: 69, mat: awayFlagMat, rotY: -Math.PI / 2 },
      { x: 24, y: 16, z: 69, mat: awayFlagMat, rotY: -Math.PI / 2 },
    ];

    for (const fp of flagPositions) {
      const pole = new THREE.Mesh(bigPoleGeo, postMat);
      pole.position.set(fp.x, fp.y, fp.z);
      const flagMesh = new THREE.Mesh(bigFlagGeo, fp.mat);
      flagMesh.position.set(
        fp.x + Math.cos(fp.rotY) * 2.9,
        fp.y + 3.0,
        fp.z - Math.sin(fp.rotY) * 2.9
      );
      flagMesh.rotation.y = fp.rotY;
      group.add(pole, flagMesh);
      flags.push(flagMesh);
    }
  }

  // Colourful Instanced Crowd (unlit bright BasicMaterial so fans NEVER render as black blobs)
  const crowdCount = isLow ? 1200 : options.crowdQuality === 'low' ? 1800 : isHighOrUltra ? 3800 : 2400;
  const specGeo = new THREE.CapsuleGeometry(0.29, 0.72, 4, 6);
  const specMat = new THREE.MeshBasicMaterial();
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdCount);
  crowdMesh.frustumCulled = false;
  disposables.push(specGeo, specMat);

  const crowdBaseMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const fanPalette = [
    new THREE.Color('#16A34A'), // Vibrant Zimbabwe Green
    new THREE.Color('#FACC15'), // Bright Gold
    new THREE.Color('#F8FAFC'), // Crisp White
    new THREE.Color('#EF4444'), // Red
    new THREE.Color(homeTeam.homeKit.primary),
    new THREE.Color(awayTeam.homeKit.primary),
  ];

  let idx = 0;
  const placeStandGrid = (
    rows: number,
    cols: number,
    genPos: (r: number, c: number) => { x: number; y: number; z: number; rotY: number },
    homeBias: number
  ) => {
    for (let r = 0; r < rows && idx < crowdCount; r++) {
      for (let c = 0; c < cols && idx < crowdCount; c++) {
        const p = genPos(r, c);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        const s = 0.88 + Math.random() * 0.26;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(idx, dummy.matrix);
        crowdBaseMatrices.push(dummy.matrix.clone());

        const rnd = Math.random();
        const col =
          rnd < homeBias * 0.45
            ? fanPalette[0]
            : rnd < homeBias * 0.75
            ? fanPalette[1]
            : rnd < homeBias
            ? fanPalette[2]
            : rnd < homeBias + 0.18
            ? fanPalette[3]
            : rnd < homeBias + 0.3
            ? fanPalette[4]
            : fanPalette[5];
        crowdMesh.setColorAt(idx, col);
        idx++;
      }
    }
  };

  const sideCols = isLow ? 55 : options.crowdQuality === 'high' ? 170 : 90;
  const endCols = isLow ? 36 : options.crowdQuality === 'high' ? 110 : 54;

  // West Main Stand (7 tiers packed)
  placeStandGrid(
    7,
    sideCols,
    (r, c) => ({
      x: -47.8 - r * 2.45 + (Math.random() - 0.5) * 0.35,
      y: 2.1 + r * 1.6,
      z: -62 + (c / Math.max(1, sideCols - 1)) * 124 + (Math.random() - 0.5) * 0.4,
      rotY: Math.PI / 2,
    }),
    0.72
  );
  // East Stand (7 tiers packed)
  placeStandGrid(
    7,
    sideCols,
    (r, c) => ({
      x: 47.8 + r * 2.45 + (Math.random() - 0.5) * 0.35,
      y: 2.1 + r * 1.6,
      z: -62 + (c / Math.max(1, sideCols - 1)) * 124 + (Math.random() - 0.5) * 0.4,
      rotY: -Math.PI / 2,
    }),
    0.58
  );
  // North End Stand (6 tiers packed)
  placeStandGrid(
    6,
    endCols,
    (r, c) => ({
      x: -39 + (c / Math.max(1, endCols - 1)) * 78 + (Math.random() - 0.5) * 0.4,
      y: 2.1 + r * 1.6,
      z: -70.8 - r * 2.35 + (Math.random() - 0.5) * 0.35,
      rotY: 0,
    }),
    0.68
  );
  // South End Stand (6 tiers packed)
  placeStandGrid(
    6,
    endCols,
    (r, c) => ({
      x: -39 + (c / Math.max(1, endCols - 1)) * 78 + (Math.random() - 0.5) * 0.4,
      y: 2.1 + r * 1.6,
      z: 70.8 + r * 2.35 + (Math.random() - 0.5) * 0.35,
      rotY: Math.PI,
    }),
    0.35
  );

  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  // Weather: Rain particle field
  let rainPoints: THREE.Points | null = null;
  if (options.weather === 'rain') {
    const rainCount = isLow ? 380 : 900;
    const positions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 110;
      positions[i * 3 + 1] = Math.random() * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 150;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.18,
      transparent: true,
      opacity: 0.55,
    });
    rainPoints = new THREE.Points(rainGeo, rainMat);
    group.add(rainPoints);
    disposables.push(rainGeo, rainMat);
  }

  // Try Confetti burst system (High & Ultra modes)
  let confettiPoints: THREE.Points | null = null;
  let confettiVelocities: Float32Array | null = null;
  if (isHighOrUltra) {
    const confettiCount = 340;
    const positions = new Float32Array(confettiCount * 3);
    const colors = new Float32Array(confettiCount * 3);
    confettiVelocities = new Float32Array(confettiCount * 3);
    const palette = [
      new THREE.Color('#22C55E'),
      new THREE.Color('#FACC15'),
      new THREE.Color('#FFFFFF'),
      new THREE.Color('#EF4444'),
    ];
    for (let i = 0; i < confettiCount; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -20;
      positions[i * 3 + 2] = 0;
      const col = palette[i % palette.length];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const confGeo = new THREE.BufferGeometry();
    confGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    confGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const confMat = new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
    });
    confettiPoints = new THREE.Points(confGeo, confMat);
    confettiPoints.visible = false;
    confettiPoints.frustumCulled = false;
    group.add(confettiPoints);
    disposables.push(confGeo, confMat);
  }

  scene.add(group);

  return {
    group,
    hoardingTexture,
    crowdMesh,
    crowdBaseMatrices,
    crowdCount: idx,
    rainPoints,
    confettiPoints,
    confettiVelocities,
    flags,
    keyLight,
    hemiLight,
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
