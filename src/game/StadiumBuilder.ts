import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GraphicsQuality, TeamData, TimeOfDay, WeatherCondition } from '../types/rugby';
import {
  createFlagTexture,
  createJumboScreenState,
  createPitchSurfaceMaps,
  createRoofFasciaSponsorTexture,
  createRugbyPitchTexture,
  createSkyDomeTexture,
  createSponsorHoardingTexture,
  createTunnelBannerTexture,
  JumboScreenState,
} from './Textures';

export type StadiumArchetype = 'national_bowl' | 'sports_club' | 'school_college';

export interface StadiumResources {
  group: THREE.Group;
  hoardingTexture: THREE.CanvasTexture;
  jumboScreen: JumboScreenState;
  crowdMesh: THREE.InstancedMesh;
  crowdHeadMesh: THREE.InstancedMesh;
  crowdFlagMesh: THREE.InstancedMesh;
  crowdUniforms: {
    uCrowdState: { value: THREE.Vector4 };
  };
  crowdBaseMatrices: THREE.Matrix4[];
  crowdCount: number;
  rainLines: THREE.LineSegments | null;
  rainPoints: THREE.Points | null;
  confettiPoints: THREE.Points | null;
  confettiVelocities: Float32Array | null;
  flags: THREE.Mesh[];
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  dispose: () => void;
}

function resolveStadiumArchetype(homeTeam: TeamData): StadiumArchetype {
  if (homeTeam.tier === 'school') return 'school_college';
  if (homeTeam.tier === 'club' || homeTeam.tier === 'pro') return 'sports_club';
  return 'national_bowl';
}

function prepForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (!nonIdx.getAttribute('normal')) {
    nonIdx.computeVertexNormals();
  }
  if (!nonIdx.getAttribute('uv')) {
    const count = nonIdx.getAttribute('position').count;
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIdx;
}

function buildCrowdGeometries(): {
  bodyGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  flagGeo: THREE.BufferGeometry;
} {
  // Seated / standing spectator torso + legs + raised forearm silhouette (origin at feet/seat y=0)
  const leftLeg = new THREE.BoxGeometry(0.14, 0.42, 0.16);
  leftLeg.translate(-0.1, 0.21, 0);
  const rightLeg = new THREE.BoxGeometry(0.14, 0.42, 0.16);
  rightLeg.translate(0.1, 0.21, 0);
  const torso = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  torso.translate(0, 0.7, 0);
  const leftArm = new THREE.BoxGeometry(0.11, 0.42, 0.12);
  leftArm.rotateZ(0.24);
  leftArm.translate(-0.27, 0.76, 0.04);
  const rightArm = new THREE.BoxGeometry(0.11, 0.46, 0.12);
  rightArm.rotateZ(-0.28);
  rightArm.translate(0.27, 0.82, 0.06);

  const bodyGeo = mergeGeometries(
    [leftLeg, rightLeg, torso, leftArm, rightArm].map(prepForMerge),
    false
  );

  // Distinct sculpted head + cap/hair crown (positioned at y=1.12 above spectator base)
  const cranium = new THREE.SphereGeometry(0.145, 7, 6);
  cranium.scale(0.92, 1.08, 0.96);
  cranium.translate(0, 1.13, 0);
  const capCrown = new THREE.CylinderGeometry(0.135, 0.148, 0.11, 7);
  capCrown.translate(0, 1.22, -0.01);
  const headGeo = mergeGeometries([cranium, capCrown].map(prepForMerge), false);

  // Supporter waving flag on thin pole
  const pole = new THREE.CylinderGeometry(0.018, 0.022, 1.45, 5);
  pole.translate(0, 1.4, 0.12);
  const cloth = new THREE.PlaneGeometry(0.75, 0.48, 3, 1);
  cloth.translate(0.39, 1.88, 0.12);
  const flagGeo = mergeGeometries([pole, cloth].map(prepForMerge), false);

  return { bodyGeo, headGeo, flagGeo };
}

function injectCrowdAnimationShader(
  mat: THREE.MeshStandardMaterial,
  crowdUniforms: { uCrowdState: { value: THREE.Vector4 } },
  mode: 'spectator' | 'flag'
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCrowdState = crowdUniforms.uCrowdState;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aPhase;
        uniform vec4 uCrowdState;`
      )
      .replace(
        '#include <begin_vertex>',
        mode === 'spectator'
          ? `#include <begin_vertex>
            float cTime = uCrowdState.x;
            float cTry = uCrowdState.y;
            float cTackle = uCrowdState.z;
            float cWave = uCrowdState.w;
            float topMask = clamp(position.y / 1.1, 0.0, 1.0);
            float sway = sin(cTime * 2.1 + aPhase.x) * 0.032 * topMask;
            float jumpFreq = mix(3.4, 10.5, clamp(cTry + cTackle * 0.7, 0.0, 1.0));
            float waveSurge = max(0.0, sin(cTime * 4.5 + aPhase.y)) * cWave * 0.24;
            float bounce = abs(sin(cTime * jumpFreq + aPhase.x * 1.37));
            float jumpLift = (0.04 + cTry * 0.42 * aPhase.z + cTackle * 0.24 * aPhase.z + waveSurge) * bounce;
            transformed.x += sway;
            transformed.y += jumpLift;`
          : `#include <begin_vertex>
            float fTime = uCrowdState.x;
            float fExcite = max(uCrowdState.y, uCrowdState.z * 0.8);
            float fMask = clamp((position.y - 1.2) / 0.9, 0.0, 1.0);
            float fSpeed = mix(4.2, 11.5, fExcite);
            transformed.z += sin(fTime * fSpeed + aPhase.x + position.x * 4.5) * (0.09 + fExcite * 0.14) * fMask;
            transformed.x += cos(fTime * 3.2 + aPhase.y) * (0.05 + fExcite * 0.12) * fMask;
            transformed.y += abs(sin(fTime * fSpeed + aPhase.x)) * fExcite * 0.36;`
      );
  };
  mat.customProgramCacheKey = () => `crowd_${mode}_v1`;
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
  const archetype = resolveStadiumArchetype(homeTeam);
  const isWet = options.weather === 'rain';

  // Lighting & Sky atmosphere by time of day & weather
  const skyColors: Record<
    TimeOfDay,
    {
      bg: number;
      fog: number;
      key: number;
      keyInt: number;
      skyHemi: number;
      groundHemi: number;
      hemiInt: number;
      sunPos: [number, number, number];
    }
  > = {
    day: {
      bg: options.weather === 'overcast' || isWet ? 0x677987 : 0x74b5e8,
      fog: options.weather === 'overcast' || isWet ? 0x677987 : 0x99caf0,
      key: options.weather === 'clear' ? 0xfff5dc : 0xdde7ef,
      keyInt: isWet ? 1.18 : options.weather === 'overcast' ? 1.35 : 1.85,
      skyHemi: 0xb2dcff,
      groundHemi: 0x26482a,
      hemiInt: 0.78,
      sunPos: [52, 76, 38],
    },
    dusk: {
      bg: 0x252a45,
      fog: options.weather === 'clear' ? 0x4b3f5e : 0x2e354a,
      key: 0xffb878,
      keyInt: 1.55,
      skyHemi: 0x717cb8,
      groundHemi: 0x1a2c1e,
      hemiInt: 0.68,
      sunPos: [68, 34, 48],
    },
    night: {
      bg: 0x070e19,
      fog: 0x0a1322,
      key: 0xeef5ff,
      keyInt: 1.72,
      skyHemi: 0x324774,
      groundHemi: 0x112217,
      hemiInt: 0.62,
      sunPos: [44, 68, 34],
    },
  };

  const atm = skyColors[options.timeOfDay];
  scene.background = new THREE.Color(atm.bg);
  scene.fog = new THREE.FogExp2(atm.fog, isWet ? 0.0036 : 0.0021);

  // Atmospheric Gradient Sky Dome (replaces flat solid sky)
  const skyDomeTex = createSkyDomeTexture(options.timeOfDay, options.weather);
  const skyDomeGeo = new THREE.SphereGeometry(300, 32, 20);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyDomeTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  group.add(skyDome);
  disposables.push(skyDomeTex, skyDomeGeo, skyDomeMat);

  const hemiLight = new THREE.HemisphereLight(atm.skyHemi, atm.groundHemi, atm.hemiInt);
  hemiLight.position.set(0, 65, 0);
  group.add(hemiLight);

  const shadowsActive = true;
  const shadowSize = 2048;

  const keyLight = new THREE.DirectionalLight(atm.key, atm.keyInt);
  keyLight.position.set(...atm.sunPos);
  keyLight.castShadow = shadowsActive;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.radius = 2.4;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 205;
  keyLight.shadow.camera.left = -78;
  keyLight.shadow.camera.right = 78;
  keyLight.shadow.camera.top = 78;
  keyLight.shadow.camera.bottom = -78;
  keyLight.shadow.bias = -0.00045;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);

  // Opposite fill/rim light for crisp floodlit player separation
  const rimLight = new THREE.DirectionalLight(
    options.timeOfDay === 'dusk' ? 0x9db4e8 : 0xdceafe,
    options.timeOfDay === 'night' ? 0.78 : 0.52
  );
  rimLight.position.set(-55, 48, -42);
  group.add(rimLight);

  // Exterior horizon ground plane
  const outerGroundGeo = new THREE.CircleGeometry(360, 48);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: isWet ? 0x102815 : 0x16381c,
    roughness: isWet ? 0.58 : 0.92,
    metalness: 0,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = shadowsActive;
  group.add(outerGround);
  disposables.push(outerGroundGeo, outerGroundMat);

  // Stadium pitch apron (surrounding lush turf margin around 70x120 pitch)
  const apronGeo = new THREE.PlaneGeometry(94, 146);
  const apronMat = new THREE.MeshStandardMaterial({
    color: isWet ? 0x165220 : 0x1e6629,
    roughness: isWet ? 0.36 : 0.84,
    metalness: isWet ? 0.14 : 0.02,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = shadowsActive;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // Main Regulation Rugby Union Pitch (70m wide X by 120m long Z) with PBR surface maps
  const pitchTex = createRugbyPitchTexture(options.maxAnisotropy, true);
  const surfaceMaps = createPitchSurfaceMaps(options.maxAnisotropy, isWet);
  const pitchGeo = new THREE.PlaneGeometry(70, 120);
  const shinyNightTurf = options.timeOfDay !== 'day';
  const pitchMat = new THREE.MeshPhysicalMaterial({
    map: pitchTex,
    roughnessMap: surfaceMaps.roughnessMap,
    bumpMap: surfaceMaps.bumpMap,
    bumpScale: 0.045,
    roughness: isWet ? 0.42 : shinyNightTurf ? 0.55 : 0.82,
    metalness: isWet ? 0.08 : 0.01,
    clearcoat: isWet ? 0.72 : 0,
    clearcoatRoughness: isWet ? 0.16 : 0.5,
  });
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = shadowsActive;
  group.add(pitchMesh);
  disposables.push(pitchTex, surfaceMaps.roughnessMap, surfaceMaps.bumpMap, pitchGeo, pitchMat);

  // Rugby Goalposts at Z = -50 and Z = +50 (5.6m width, 3.0m crossbar, 10.8m tapered uprights)
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.5,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: homeTeam.homeKit.primary,
    roughness: 0.52,
  });
  const padAccentMat = new THREE.MeshStandardMaterial({
    color: '#D6AA45',
    roughness: 0.42,
    metalness: 0.25,
  });
  disposables.push(postMat, padMat, padAccentMat);

  const uprightGeo = new THREE.CylinderGeometry(0.075, 0.1, 10.8, 12);
  const crossbarGeo = new THREE.CylinderGeometry(0.075, 0.075, 5.6, 12);
  const baseCollarGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12);
  const padGeo = new THREE.CylinderGeometry(0.25, 0.27, 2.0, 14);
  const padBandGeo = new THREE.CylinderGeometry(0.258, 0.258, 0.36, 14);
  const ribbonGeo = new THREE.PlaneGeometry(0.48, 0.15);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide });
  disposables.push(uprightGeo, crossbarGeo, baseCollarGeo, padGeo, padBandGeo, ribbonGeo, ribbonMat);

  for (const endZ of [-50, 50]) {
    const postGroup = new THREE.Group();
    postGroup.position.set(0, 0, endZ);

    for (const sideX of [-2.8, 2.8]) {
      const upright = new THREE.Mesh(uprightGeo, postMat);
      upright.position.set(sideX, 5.4, 0);
      upright.castShadow = true;

      const collar = new THREE.Mesh(baseCollarGeo, padAccentMat);
      collar.position.set(sideX, 0.06, 0);

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(sideX, 1.0, 0);
      pad.castShadow = true;

      const band = new THREE.Mesh(padBandGeo, padAccentMat);
      band.position.set(sideX, 1.24, 0);

      const topRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      topRibbon.position.set(sideX + 0.24, 10.68, 0);

      postGroup.add(upright, collar, pad, band, topRibbon);
    }

    const crossbar = new THREE.Mesh(crossbarGeo, postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 3.0, 0);
    crossbar.castShadow = true;
    postGroup.add(crossbar);

    group.add(postGroup);
  }

  // Corner Flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.028, 0.032, 1.5, 8);
  const cornerFlagGeo = new THREE.PlaneGeometry(0.46, 0.3);
  const cornerFlagMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  disposables.push(flagPoleGeo, cornerFlagGeo, cornerFlagMat);

  const flags: THREE.Mesh[] = [];
  for (const fx of [-35.2, 35.2]) {
    for (const fz of [-50, 50]) {
      const pole = new THREE.Mesh(flagPoleGeo, postMat);
      pole.position.set(fx, 0.75, fz);
      const cloth = new THREE.Mesh(cornerFlagGeo, cornerFlagMat);
      cloth.position.set(fx + (fx < 0 ? -0.22 : 0.22), 1.32, fz);
      group.add(pole, cloth);
      flags.push(cloth);
    }
  }

  // Perimeter LED Sponsor Hoardings (all 7 sponsors) with dark protective housing
  const hoardingTexture = createSponsorHoardingTexture(options.maxAnisotropy);
  hoardingTexture.repeat.set(3, 1);
  const hoardingMat = new THREE.MeshStandardMaterial({
    map: hoardingTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: hoardingTexture,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.26 : 0.68,
    roughness: 0.3,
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

  // Detailed Sideline Technical Areas & Glazed Dugout Shelters (West touchline)
  const techZoneGeo = new THREE.PlaneGeometry(3.2, 14);
  const techZoneMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.24, depthWrite: false });
  const dugoutBackGeo = new THREE.BoxGeometry(0.18, 2.1, 9.8);
  const dugoutRoofGeo = new THREE.BoxGeometry(2.3, 0.14, 10.0);
  const dugoutSideGeo = new THREE.BoxGeometry(2.2, 2.0, 0.14);
  const dugoutGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2419,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  const benchSeatGeo = new THREE.BoxGeometry(0.68, 0.52, 8.6);
  const benchSeatMat = new THREE.MeshStandardMaterial({ color: homeTeam.homeKit.primary, roughness: 0.52 });
  const coolerGeo = new THREE.BoxGeometry(0.55, 0.45, 0.75);
  const coolerMat = new THREE.MeshStandardMaterial({ color: '#D6AA45', roughness: 0.4 });
  disposables.push(
    techZoneGeo,
    techZoneMat,
    dugoutBackGeo,
    dugoutRoofGeo,
    dugoutSideGeo,
    dugoutGlassMat,
    benchSeatGeo,
    benchSeatMat,
    coolerGeo,
    coolerMat
  );

  for (const [idxBench, tz] of ([-17, 17] as const).entries()) {
    const zone = new THREE.Mesh(techZoneGeo, techZoneMat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(-37.2, 0.015, tz);

    const backWall = new THREE.Mesh(dugoutBackGeo, dugoutGlassMat);
    backWall.position.set(-40.1, 1.05, tz);
    const roof = new THREE.Mesh(dugoutRoofGeo, idxBench === 0 ? benchSeatMat : hoardingTrimMat);
    roof.position.set(-39.05, 2.15, tz);
    roof.castShadow = true;
    const endN = new THREE.Mesh(dugoutSideGeo, dugoutGlassMat);
    endN.position.set(-39.05, 1.0, tz - 4.9);
    const endS = new THREE.Mesh(dugoutSideGeo, dugoutGlassMat);
    endS.position.set(-39.05, 1.0, tz + 4.9);

    const seat = new THREE.Mesh(benchSeatGeo, idxBench === 0 ? benchSeatMat : hoardingTrimMat);
    seat.position.set(-38.9, 0.28, tz);
    const cooler = new THREE.Mesh(coolerGeo, coolerMat);
    cooler.position.set(-37.8, 0.23, tz + (idxBench === 0 ? 4.8 : -4.8));

    group.add(zone, backWall, roof, endN, endS, seat, cooler);
  }

  // Shared Architectural Materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x37433f, roughness: 0.88 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x242e2b, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: archetype === 'school_college' ? 0x2b241d : 0x1a2621,
    roughness: 0.42,
    metalness: 0.55,
  });
  const roofTopMat = new THREE.MeshStandardMaterial({
    color:
      archetype === 'sports_club'
        ? 0x1a472e
        : archetype === 'school_college'
        ? 0x5c2c24
        : 0x1c2823,
    roughness: 0.48,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: homeTeam.homeKit.primary,
    roughness: 0.5,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#D6AA45',
    roughness: 0.38,
    metalness: 0.4,
  });
  const vipGlassMat = new THREE.MeshStandardMaterial({
    color: options.timeOfDay === 'day' ? 0x1e3a4c : 0xfcd34d,
    emissive: new THREE.Color(options.timeOfDay === 'day' ? 0x0c1921 : 0xf59e0b),
    emissiveIntensity: options.timeOfDay === 'day' ? 0.15 : 0.65,
    roughness: 0.18,
    metalness: 0.6,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c3f2e, roughness: 0.86 });

  const fasciaTex = createRoofFasciaSponsorTexture(
    homeTeam.shortName,
    homeTeam.homeKit.primary,
    options.maxAnisotropy
  );
  fasciaTex.repeat.set(2, 1);
  const fasciaMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: fasciaTex,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.18 : 0.45,
    roughness: 0.35,
  });

  const tunnelBannerTex = createTunnelBannerTexture(
    homeTeam.shortName,
    homeTeam.homeKit.primary,
    options.maxAnisotropy
  );
  const tunnelBannerMat = new THREE.MeshStandardMaterial({
    map: tunnelBannerTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tunnelBannerTex,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.25 : 0.6,
    roughness: 0.35,
  });

  disposables.push(
    concreteMat,
    concreteDarkMat,
    steelMat,
    roofTopMat,
    trimMat,
    goldTrimMat,
    vipGlassMat,
    brickMat,
    fasciaTex,
    fasciaMat,
    tunnelBannerTex,
    tunnelBannerMat
  );

  // Build Grandstands per Venue Archetype
  const buildStand = (cfg: {
    length: number;
    depth: number;
    tiers: number;
    posX: number;
    posZ: number;
    rotY: number;
    hasTunnel: boolean;
    hasVipBoxes: boolean;
    hasMediaGantry: boolean;
    hasRoof: boolean;
    isPavilion: boolean;
    hasUpperDeck: boolean;
  }) => {
    const stand = new THREE.Group();
    stand.position.set(cfg.posX, 0, cfg.posZ);
    stand.rotation.y = cfg.rotY;

    const stepD = cfg.depth / cfg.tiers;
    const stepH = 1.55;
    for (let t = 0; t < cfg.tiers; t++) {
      const stepGeo = new THREE.BoxGeometry(cfg.length, stepH, stepD + 0.15);
      const step = new THREE.Mesh(
        stepGeo,
        t % 3 === 0 ? concreteMat : t % 3 === 1 ? concreteDarkMat : trimMat
      );
      step.position.set(0, stepH * 0.5 + t * stepH, -(t * stepD));
      step.receiveShadow = true;
      step.castShadow = true;
      stand.add(step);
      disposables.push(stepGeo);
    }

    // Rear concourse wall & concrete aisles
    const topDeckY = cfg.tiers * stepH;
    const rearWallGeo = new THREE.BoxGeometry(cfg.length + 1, topDeckY + 4.5, 1.4);
    const rearWall = new THREE.Mesh(
      rearWallGeo,
      cfg.isPavilion && archetype === 'school_college' ? brickMat : concreteDarkMat
    );
    rearWall.position.set(0, (topDeckY + 4.5) * 0.5, -cfg.depth - 0.6);
    rearWall.castShadow = true;
    stand.add(rearWall);
    disposables.push(rearWallGeo);

    // Glazed VIP Hospitality Boxes across middle/upper concourse
    if (cfg.hasVipBoxes) {
      const vipFrameGeo = new THREE.BoxGeometry(cfg.length * 0.68, 3.2, 4.2);
      const vipFrame = new THREE.Mesh(vipFrameGeo, concreteDarkMat);
      vipFrame.position.set(0, topDeckY + 1.6, -cfg.depth * 0.85);
      const vipWindowGeo = new THREE.BoxGeometry(cfg.length * 0.66, 2.2, 0.25);
      const vipWindow = new THREE.Mesh(vipWindowGeo, vipGlassMat);
      vipWindow.position.set(0, topDeckY + 1.7, -cfg.depth * 0.85 + 2.15);
      stand.add(vipFrame, vipWindow);
      disposables.push(vipFrameGeo, vipWindowGeo);
    }

    // Elevated Broadcast TV / Media Commentary Gantry
    if (cfg.hasMediaGantry) {
      const gantryGeo = new THREE.BoxGeometry(24, 3.6, 5.2);
      const gantry = new THREE.Mesh(gantryGeo, steelMat);
      gantry.position.set(0, topDeckY + 5.6, -cfg.depth * 0.72);
      const gantryGlassGeo = new THREE.BoxGeometry(22.4, 2.2, 0.24);
      const gantryGlass = new THREE.Mesh(gantryGlassGeo, vipGlassMat);
      gantryGlass.position.set(0, topDeckY + 5.6, -cfg.depth * 0.72 + 2.65);
      stand.add(gantry, gantryGlass);
      disposables.push(gantryGeo, gantryGlassGeo);
    }

    // Secondary Upper Cantilever Tier (National Sports Stadium & Test arenas)
    let roofHeight = topDeckY + 6.2;
    if (cfg.hasUpperDeck) {
      const upperTiers = 4;
      const upperBaseY = topDeckY + 3.6;
      for (let ut = 0; ut < upperTiers; ut++) {
        const uGeo = new THREE.BoxGeometry(cfg.length * 0.96, 1.4, 2.2);
        const uStep = new THREE.Mesh(uGeo, ut % 2 === 0 ? concreteMat : trimMat);
        uStep.position.set(0, upperBaseY + ut * 1.4, -cfg.depth * 0.55 - ut * 2.1);
        uStep.castShadow = true;
        stand.add(uStep);
        disposables.push(uGeo);
      }
      roofHeight = upperBaseY + upperTiers * 1.4 + 5.8;
    }

    // Roof Canopy & Sponsor Fascia
    if (cfg.hasRoof) {
      const roofLen = cfg.isPavilion ? cfg.length * 0.74 : cfg.length + 4;
      const roofDepth = cfg.depth * 1.18;
      if (cfg.isPavilion) {
        // Sloped club / heritage school gabled pavilion roof
        const roofGeo = new THREE.BoxGeometry(roofLen, 0.55, roofDepth);
        const roof = new THREE.Mesh(roofGeo, roofTopMat);
        roof.position.set(0, roofHeight, -cfg.depth * 0.45);
        roof.rotation.x = 0.16;
        roof.castShadow = true;
        const gableGeo = new THREE.ConeGeometry(8.5, 4.2, 4);
        const gable = new THREE.Mesh(gableGeo, trimMat);
        gable.rotation.y = Math.PI / 4;
        gable.position.set(0, roofHeight + 2.1, -cfg.depth * 0.35);
        stand.add(roof, gable);
        disposables.push(roofGeo, gableGeo);
      } else {
        const roofGeo = new THREE.BoxGeometry(roofLen, 0.65, roofDepth);
        const roof = new THREE.Mesh(roofGeo, roofTopMat);
        roof.position.set(0, roofHeight, -cfg.depth * 0.42);
        roof.rotation.x = 0.08;
        roof.castShadow = true;
        stand.add(roof);
        disposables.push(roofGeo);
      }

      // Sponsor fascia strip on leading edge of roof
      const fasciaGeo = new THREE.BoxGeometry(roofLen, 1.25, 0.35);
      const fascia = new THREE.Mesh(fasciaGeo, fasciaMat);
      fascia.position.set(0, roofHeight - 0.65, -cfg.depth * 0.42 + roofDepth * 0.48);
      stand.add(fascia);
      disposables.push(fasciaGeo);

      // Under-roof floodlight bar (for night/dusk ambiance)
      if (options.timeOfDay !== 'day') {
        const lightBarGeo = new THREE.BoxGeometry(roofLen * 0.85, 0.25, 0.35);
        const lightBarMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
        const lightBar = new THREE.Mesh(lightBarGeo, lightBarMat);
        lightBar.position.set(0, roofHeight - 0.5, -cfg.depth * 0.42 + roofDepth * 0.4);
        stand.add(lightBar);
        disposables.push(lightBarGeo, lightBarMat);
      }

      // Structural pillars & cantilever trusses
      const pillarH = roofHeight + 0.4;
      const pillarGeo = new THREE.CylinderGeometry(0.28, 0.36, pillarH, 8);
      const trussGeo = new THREE.BoxGeometry(0.42, 0.65, roofDepth * 0.85);
      disposables.push(pillarGeo, trussGeo);
      const span = roofLen * 0.44;
      for (let px = -span; px <= span; px += Math.max(18, span * 0.45)) {
        const pillar = new THREE.Mesh(pillarGeo, steelMat);
        pillar.position.set(px, pillarH * 0.5, -cfg.depth * 0.92);
        const truss = new THREE.Mesh(trussGeo, goldTrimMat);
        truss.position.set(px, roofHeight - 0.55, -cfg.depth * 0.44);
        stand.add(pillar, truss);
      }
    }

    // Player Tunnel & Branded Dressing Room Entrance
    if (cfg.hasTunnel) {
      const tunnelArchGeo = new THREE.BoxGeometry(7.2, 4.2, 6.5);
      const tunnelVoidMat = new THREE.MeshStandardMaterial({ color: 0x050806, roughness: 0.95 });
      const tunnelVoid = new THREE.Mesh(tunnelArchGeo, tunnelVoidMat);
      tunnelVoid.position.set(0, 2.1, 1.5);

      const tunnelFrameGeo = new THREE.BoxGeometry(8.6, 5.1, 1.2);
      const tunnelFrame = new THREE.Mesh(tunnelFrameGeo, trimMat);
      tunnelFrame.position.set(0, 2.55, 4.3);

      const bannerPlaneGeo = new THREE.PlaneGeometry(8.0, 1.75);
      const bannerPlane = new THREE.Mesh(bannerPlaneGeo, tunnelBannerMat);
      bannerPlane.position.set(0, 4.3, 4.95);

      stand.add(tunnelVoid, tunnelFrame, bannerPlane);
      disposables.push(tunnelArchGeo, tunnelVoidMat, tunnelFrameGeo, bannerPlaneGeo);
    }

    group.add(stand);
  };

  if (archetype === 'national_bowl') {
    buildStand({
      length: 136,
      depth: 19,
      tiers: 7,
      posX: -56,
      posZ: 0,
      rotY: Math.PI / 2,
      hasTunnel: true,
      hasVipBoxes: true,
      hasMediaGantry: true,
      hasRoof: true,
      isPavilion: false,
      hasUpperDeck: true,
    });
    buildStand({
      length: 136,
      depth: 19,
      tiers: 7,
      posX: 56,
      posZ: 0,
      rotY: -Math.PI / 2,
      hasTunnel: false,
      hasVipBoxes: true,
      hasMediaGantry: false,
      hasRoof: true,
      isPavilion: false,
      hasUpperDeck: true,
    });
    buildStand({
      length: 88,
      depth: 16,
      tiers: 6,
      posX: 0,
      posZ: -78,
      rotY: 0,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: true,
      isPavilion: false,
      hasUpperDeck: false,
    });
    buildStand({
      length: 88,
      depth: 16,
      tiers: 6,
      posX: 0,
      posZ: 78,
      rotY: Math.PI,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: true,
      isPavilion: false,
      hasUpperDeck: false,
    });
  } else if (archetype === 'sports_club') {
    // Classic Harare Sports Club / Club Rugby Pavilion + Grass/Concrete Banks
    buildStand({
      length: 132,
      depth: 18,
      tiers: 7,
      posX: -56,
      posZ: 0,
      rotY: Math.PI / 2,
      hasTunnel: true,
      hasVipBoxes: true,
      hasMediaGantry: true,
      hasRoof: true,
      isPavilion: true,
      hasUpperDeck: false,
    });
    buildStand({
      length: 132,
      depth: 17,
      tiers: 6,
      posX: 56,
      posZ: 0,
      rotY: -Math.PI / 2,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: true,
      isPavilion: false,
      hasUpperDeck: false,
    });
    buildStand({
      length: 86,
      depth: 15,
      tiers: 5,
      posX: 0,
      posZ: -78,
      rotY: 0,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: false,
      isPavilion: false,
      hasUpperDeck: false,
    });
    buildStand({
      length: 86,
      depth: 15,
      tiers: 5,
      posX: 0,
      posZ: 78,
      rotY: Math.PI,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: false,
      isPavilion: false,
      hasUpperDeck: false,
    });
  } else {
    // Zimbabwe School College Pavilion + Sunlit College Stands
    buildStand({
      length: 130,
      depth: 17,
      tiers: 6,
      posX: -55,
      posZ: 0,
      rotY: Math.PI / 2,
      hasTunnel: true,
      hasVipBoxes: true,
      hasMediaGantry: false,
      hasRoof: true,
      isPavilion: true,
      hasUpperDeck: false,
    });
    buildStand({
      length: 130,
      depth: 16,
      tiers: 5,
      posX: 55,
      posZ: 0,
      rotY: -Math.PI / 2,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: false,
      isPavilion: false,
      hasUpperDeck: false,
    });
    buildStand({
      length: 84,
      depth: 14,
      tiers: 5,
      posX: 0,
      posZ: -77,
      rotY: 0,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: false,
      isPavilion: false,
      hasUpperDeck: false,
    });
    buildStand({
      length: 84,
      depth: 14,
      tiers: 5,
      posX: 0,
      posZ: 77,
      rotY: Math.PI,
      hasTunnel: false,
      hasVipBoxes: false,
      hasMediaGantry: false,
      hasRoof: false,
      isPavilion: false,
      hasUpperDeck: false,
    });
  }

  // Zimbabwe Jacaranda & Cypress Perimeter Trees (for School & Sports Club grounds)
  if (archetype !== 'national_bowl') {
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 4.5, 6);
    const canopyGeo = new THREE.IcosahedronGeometry(3.4, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.92 });
    const greenLeafMat = new THREE.MeshStandardMaterial({ color: 0x1b5224, roughness: 0.85 });
    const jacarandaMat = new THREE.MeshStandardMaterial({ color: 0x6d4aa6, roughness: 0.85 });
    disposables.push(trunkGeo, canopyGeo, trunkMat, greenLeafMat, jacarandaMat);

    const treeCoords: Array<[number, number, boolean]> = [
      [-68, -88, true],
      [-45, -94, false],
      [45, -94, true],
      [68, -88, false],
      [-68, 88, false],
      [-45, 94, true],
      [45, 94, false],
      [68, 88, true],
      [-80, -35, true],
      [-80, 35, false],
      [80, -35, false],
      [80, 35, true],
    ];
    for (const [tx, tz, isJacaranda] of treeCoords) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, 2.25, tz);
      const canopy = new THREE.Mesh(canopyGeo, isJacaranda ? jacarandaMat : greenLeafMat);
      canopy.position.set(tx, 5.8, tz);
      canopy.scale.set(1.15, 0.92, 1.15);
      canopy.castShadow = true;
      group.add(trunk, canopy);
    }
  }

  // North Stand Live Electronic Jumbo Broadcast Stadium Screen
  const jumboScreen = createJumboScreenState(
    homeTeam.code,
    homeTeam.homeKit.primary,
    awayTeam.code,
    awayTeam.homeKit.primary,
    homeTeam.stadiumName,
    options.maxAnisotropy
  );
  const jumboFrameGeo = new THREE.BoxGeometry(24, 9.2, 1.3);
  const jumboFaceGeo = new THREE.PlaneGeometry(22.4, 8.2);
  const jumboPillarGeo = new THREE.CylinderGeometry(0.45, 0.55, 19, 8);
  const jumboMat = new THREE.MeshStandardMaterial({
    map: jumboScreen.texture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: jumboScreen.texture,
    emissiveIntensity: options.timeOfDay === 'day' ? 0.36 : 0.78,
    roughness: 0.22,
  });
  const jumboY = archetype === 'national_bowl' ? 21.5 : 18.8;
  const jumboFrame = new THREE.Mesh(jumboFrameGeo, steelMat);
  jumboFrame.position.set(0, jumboY, -73.2);
  const jumboFace = new THREE.Mesh(jumboFaceGeo, jumboMat);
  jumboFace.position.set(0, jumboY, -72.5);
  const jumboLeftLeg = new THREE.Mesh(jumboPillarGeo, steelMat);
  jumboLeftLeg.position.set(-8.5, jumboY * 0.5, -73.4);
  const jumboRightLeg = new THREE.Mesh(jumboPillarGeo, steelMat);
  jumboRightLeg.position.set(8.5, jumboY * 0.5, -73.4);
  group.add(jumboFrame, jumboFace, jumboLeftLeg, jumboRightLeg);
  disposables.push(jumboScreen.texture, jumboFrameGeo, jumboFaceGeo, jumboPillarGeo, jumboMat);

  // 4 Structural Floodlight Towers + Warm Stadium Beams & Halos
  const towerMainGeo = new THREE.CylinderGeometry(0.5, 0.95, 38, 10);
  const towerBraceGeo = new THREE.BoxGeometry(2.4, 0.25, 2.4);
  const headFrameGeo = new THREE.BoxGeometry(7.8, 3.8, 0.9);
  const lampPanelGeo = new THREE.BoxGeometry(7.2, 3.2, 0.25);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: options.timeOfDay === 'day' ? 0xe2e8f0 : 0xfffef2,
  });
  disposables.push(towerMainGeo, towerBraceGeo, headFrameGeo, lampPanelGeo, bulbMat);

  const showFloodGlow = options.timeOfDay !== 'day';
  let haloGeo: THREE.CircleGeometry | null = null;
  let haloMat: THREE.MeshBasicMaterial | null = null;
  let outerHaloGeo: THREE.CircleGeometry | null = null;
  let outerHaloMat: THREE.MeshBasicMaterial | null = null;
  let beamGeo: THREE.ConeGeometry | null = null;
  let beamMat: THREE.MeshBasicMaterial | null = null;

  if (showFloodGlow) {
    haloGeo = new THREE.CircleGeometry(7.6, 24);
    haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff8d6,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    outerHaloGeo = new THREE.CircleGeometry(13.5, 24);
    outerHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.17,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    beamGeo = new THREE.ConeGeometry(21, 46, 16, 1, true);
    beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(haloGeo, haloMat, outerHaloGeo, outerHaloMat, beamGeo, beamMat);
  }

  for (const [tx, tz] of [
    [-59, -75],
    [59, -75],
    [-59, 75],
    [59, 75],
  ]) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(tx, 0, tz);
    const pole = new THREE.Mesh(towerMainGeo, steelMat);
    pole.position.y = 19;
    towerGroup.add(pole);

    for (const braceY of [12, 22, 32]) {
      const brace = new THREE.Mesh(towerBraceGeo, goldTrimMat);
      brace.position.y = braceY;
      towerGroup.add(brace);
    }

    const headPivot = new THREE.Group();
    headPivot.position.y = 38.4;
    headPivot.lookAt(-tx, 0, -tz);
    const headFrame = new THREE.Mesh(headFrameGeo, steelMat);
    const lampPanel = new THREE.Mesh(lampPanelGeo, bulbMat);
    lampPanel.position.z = 0.45;
    headPivot.add(headFrame, lampPanel);

    if (showFloodGlow && haloGeo && haloMat && outerHaloGeo && outerHaloMat && beamGeo && beamMat) {
      const innerHalo = new THREE.Mesh(haloGeo, haloMat);
      innerHalo.position.set(0, 0, 0.9);
      const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);
      outerHalo.position.set(0, 0, 1.0);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(0, 0, 23);
      headPivot.add(innerHalo, outerHalo, beam);
    }

    towerGroup.add(headPivot);
    group.add(towerGroup);
  }

  if (options.timeOfDay !== 'day') {
    const floodIntensity = options.timeOfDay === 'night' ? 1.35 : 0.72;
    const floodFill = new THREE.PointLight(0xfff4d6, floodIntensity, 260, 0.35);
    floodFill.position.set(0, 44, 0);
    group.add(floodFill);
  }

  // National & Club Flags on Roof Canopies & Stadium Corners
  const homeFlagTex = createFlagTexture(homeTeam.flagColors, homeTeam.code, options.maxAnisotropy);
  const awayFlagTex = createFlagTexture(awayTeam.flagColors, awayTeam.code, options.maxAnisotropy);
  const homeFlagMat = new THREE.MeshStandardMaterial({
    map: homeFlagTex,
    side: THREE.DoubleSide,
    roughness: 0.58,
  });
  const awayFlagMat = new THREE.MeshStandardMaterial({
    map: awayFlagTex,
    side: THREE.DoubleSide,
    roughness: 0.58,
  });
  const bigFlagGeo = new THREE.PlaneGeometry(5.8, 3.5, 8, 2);
  const bigPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 9.5, 8);
  disposables.push(homeFlagTex, awayFlagTex, homeFlagMat, awayFlagMat, bigFlagGeo, bigPoleGeo);

  const roofFlagY = archetype === 'national_bowl' ? 23.0 : 17.5;
  const flagPositions: Array<{ x: number; y: number; z: number; mat: THREE.Material; rotY: number }> = [
    { x: -47, y: roofFlagY, z: -56, mat: homeFlagMat, rotY: 0 },
    { x: -47, y: roofFlagY, z: -28, mat: homeFlagMat, rotY: 0 },
    { x: -47, y: roofFlagY, z: 0, mat: homeFlagMat, rotY: 0 },
    { x: -47, y: roofFlagY, z: 28, mat: homeFlagMat, rotY: 0 },
    { x: -47, y: roofFlagY, z: 56, mat: homeFlagMat, rotY: 0 },
    { x: 47, y: roofFlagY, z: -56, mat: awayFlagMat, rotY: Math.PI },
    { x: 47, y: roofFlagY, z: -28, mat: awayFlagMat, rotY: Math.PI },
    { x: 47, y: roofFlagY, z: 0, mat: awayFlagMat, rotY: Math.PI },
    { x: 47, y: roofFlagY, z: 28, mat: awayFlagMat, rotY: Math.PI },
    { x: 47, y: roofFlagY, z: 56, mat: awayFlagMat, rotY: Math.PI },
    { x: -24, y: 15.5, z: -69, mat: homeFlagMat, rotY: Math.PI / 2 },
    { x: 0, y: 15.5, z: -69, mat: homeFlagMat, rotY: Math.PI / 2 },
    { x: 24, y: 15.5, z: -69, mat: awayFlagMat, rotY: Math.PI / 2 },
    { x: -24, y: 15.5, z: 69, mat: homeFlagMat, rotY: -Math.PI / 2 },
    { x: 0, y: 15.5, z: 69, mat: awayFlagMat, rotY: -Math.PI / 2 },
    { x: 24, y: 15.5, z: 69, mat: awayFlagMat, rotY: -Math.PI / 2 },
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

  // Diverse Multi-Part GPU-Animated Spectators + Heads + Supporter Stand Flags
  const crowdCount = 4600;
  const flagCrowdMax = 280;
  const crowdUniforms = {
    uCrowdState: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  const { bodyGeo, headGeo, flagGeo } = buildCrowdGeometries();

  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
  const standFlagMat = new THREE.MeshStandardMaterial({
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  injectCrowdAnimationShader(bodyMat, crowdUniforms, 'spectator');
  injectCrowdAnimationShader(headMat, crowdUniforms, 'spectator');
  injectCrowdAnimationShader(standFlagMat, crowdUniforms, 'flag');

  const crowdMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, crowdCount);
  const crowdHeadMesh = new THREE.InstancedMesh(headGeo, headMat, crowdCount);
  const crowdFlagMesh = new THREE.InstancedMesh(flagGeo, standFlagMat, flagCrowdMax);
  crowdMesh.frustumCulled = false;
  crowdHeadMesh.frustumCulled = false;
  crowdFlagMesh.frustumCulled = false;
  disposables.push(bodyGeo, headGeo, flagGeo, bodyMat, headMat, standFlagMat);

  const specPhaseArray = new Float32Array(crowdCount * 3);
  const flagPhaseArray = new Float32Array(flagCrowdMax * 3);

  const crowdBaseMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const outfitPalette = [
    new THREE.Color(homeTeam.homeKit.primary),
    new THREE.Color(homeTeam.homeKit.secondary),
    new THREE.Color('#123D2A'), // Zimbabwe Green
    new THREE.Color('#D6AA45'), // Championship Gold
    new THREE.Color('#F8FAFC'), // Crisp White
    new THREE.Color('#C62828'), // Crimson Red
    new THREE.Color('#1E293B'), // Charcoal Jacket
    new THREE.Color('#1D4ED8'), // Denim/Blue Jacket
    new THREE.Color(awayTeam.homeKit.primary),
    new THREE.Color(awayTeam.homeKit.secondary),
  ];

  const headPalette = [
    new THREE.Color('#3D2317'),
    new THREE.Color('#4A2C1D'),
    new THREE.Color('#5D3723'),
    new THREE.Color('#7F4F32'),
    new THREE.Color('#C58C65'),
    new THREE.Color('#E2B495'),
    new THREE.Color(homeTeam.homeKit.primary), // Supporter Cap
    new THREE.Color('#D6AA45'), // Gold Cap
  ];

  let idx = 0;
  let flagIdx = 0;
  let crowdSeed = 9001;
  const crand = () => {
    crowdSeed = (crowdSeed * 16807) % 2147483647;
    return (crowdSeed - 1) / 2147483646;
  };

  const placeStandGrid = (
    rows: number,
    cols: number,
    genPos: (r: number, c: number) => { x: number; y: number; z: number; rotY: number },
    homeBias: number
  ) => {
    for (let r = 0; r < rows && idx < crowdCount; r++) {
      for (let c = 0; c < cols && idx < crowdCount; c++) {
        // Leave realistic concrete stair aisles every ~22 seats
        if (c % 24 === 12) continue;

        const p = genPos(r, c);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY + (crand() - 0.5) * 0.28, 0);
        const sx = 0.88 + crand() * 0.28;
        const sy = 0.88 + crand() * 0.26;
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();

        crowdMesh.setMatrixAt(idx, dummy.matrix);
        crowdHeadMesh.setMatrixAt(idx, dummy.matrix);
        crowdBaseMatrices.push(dummy.matrix.clone());

        // Diverse clothing colors weighted by home/away sections
        const rnd = crand();
        let outfitCol: THREE.Color;
        if (rnd < homeBias * 0.42) outfitCol = outfitPalette[0];
        else if (rnd < homeBias * 0.62) outfitCol = outfitPalette[2];
        else if (rnd < homeBias * 0.78) outfitCol = outfitPalette[3];
        else if (rnd < homeBias * 0.92) outfitCol = outfitPalette[4];
        else if (rnd < homeBias + 0.14) outfitCol = outfitPalette[6 + Math.floor(crand() * 2)];
        else outfitCol = outfitPalette[8 + (crand() > 0.7 ? 1 : 0)];
        crowdMesh.setColorAt(idx, outfitCol);

        // Diverse skin tones & supporter caps
        const hrnd = crand();
        const headCol =
          hrnd < 0.82
            ? headPalette[Math.floor(crand() * 6)]
            : headPalette[6 + Math.floor(crand() * 2)];
        crowdHeadMesh.setColorAt(idx, headCol);

        // Per-instance wave/jump animation phase
        const ix3 = idx * 3;
        specPhaseArray[ix3] = crand() * Math.PI * 2;
        specPhaseArray[ix3 + 1] = p.z * 0.14 + p.x * 0.08;
        specPhaseArray[ix3 + 2] = 0.65 + crand() * 0.7;

        // Scatter waving flags across middle/upper rows
        if (flagIdx < flagCrowdMax && r >= 1 && crand() < 0.068) {
          crowdFlagMesh.setMatrixAt(flagIdx, dummy.matrix);
          const fcol =
            rnd < homeBias
              ? crand() < 0.5
                ? outfitPalette[0]
                : outfitPalette[3]
              : outfitPalette[8];
          crowdFlagMesh.setColorAt(flagIdx, fcol);
          const fix3 = flagIdx * 3;
          flagPhaseArray[fix3] = crand() * Math.PI * 2;
          flagPhaseArray[fix3 + 1] = p.z * 0.14;
          flagPhaseArray[fix3 + 2] = 1.0;
          flagIdx++;
        }

        idx++;
      }
    }
  };

  const sideCols = 174;
  const endCols = 114;

  // West Main Stand lower tiers
  placeStandGrid(
    7,
    sideCols,
    (r, c) => ({
      x: -47.4 - r * 2.45 + (crand() - 0.5) * 0.3,
      y: 1.55 + r * 1.55,
      z: -62 + (c / Math.max(1, sideCols - 1)) * 124 + (crand() - 0.5) * 0.35,
      rotY: Math.PI / 2,
    }),
    0.74
  );
  // East Stand lower tiers
  placeStandGrid(
    7,
    sideCols,
    (r, c) => ({
      x: 47.4 + r * 2.45 + (crand() - 0.5) * 0.3,
      y: 1.55 + r * 1.55,
      z: -62 + (c / Math.max(1, sideCols - 1)) * 124 + (crand() - 0.5) * 0.35,
      rotY: -Math.PI / 2,
    }),
    0.6
  );
  // North End Stand
  placeStandGrid(
    6,
    endCols,
    (r, c) => ({
      x: -39 + (c / Math.max(1, endCols - 1)) * 78 + (crand() - 0.5) * 0.35,
      y: 1.55 + r * 1.55,
      z: -70.4 - r * 2.35 + (crand() - 0.5) * 0.3,
      rotY: 0,
    }),
    0.68
  );
  // South End Stand
  placeStandGrid(
    6,
    endCols,
    (r, c) => ({
      x: -39 + (c / Math.max(1, endCols - 1)) * 78 + (crand() - 0.5) * 0.35,
      y: 1.55 + r * 1.55,
      z: 70.4 + r * 2.35 + (crand() - 0.5) * 0.3,
      rotY: Math.PI,
    }),
    0.34
  );
  // National Bowl Upper Deck Fans
  if (archetype === 'national_bowl') {
    placeStandGrid(
      4,
      118,
      (r, c) => ({
        x: -66.5 - r * 2.1 + (crand() - 0.5) * 0.3,
        y: 14.4 + r * 1.4,
        z: -58 + (c / 117) * 116,
        rotY: Math.PI / 2,
      }),
      0.72
    );
    placeStandGrid(
      4,
      118,
      (r, c) => ({
        x: 66.5 + r * 2.1 + (crand() - 0.5) * 0.3,
        y: 14.4 + r * 1.4,
        z: -58 + (c / 117) * 116,
        rotY: -Math.PI / 2,
      }),
      0.58
    );
  }

  crowdMesh.count = idx;
  crowdHeadMesh.count = idx;
  crowdFlagMesh.count = flagIdx;

  bodyGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(specPhaseArray, 3));
  headGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(specPhaseArray, 3));
  flagGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(flagPhaseArray, 3));

  crowdMesh.instanceMatrix.needsUpdate = true;
  crowdHeadMesh.instanceMatrix.needsUpdate = true;
  crowdFlagMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  if (crowdHeadMesh.instanceColor) crowdHeadMesh.instanceColor.needsUpdate = true;
  if (crowdFlagMesh.instanceColor) crowdFlagMesh.instanceColor.needsUpdate = true;

  crowdMesh.computeBoundingSphere();
  crowdHeadMesh.computeBoundingSphere();
  crowdFlagMesh.computeBoundingSphere();

  group.add(crowdMesh, crowdHeadMesh, crowdFlagMesh);

  // Weather: Crisp Falling Rain Streaks (diagonal motion trails instead of static square dots)
  let rainLines: THREE.LineSegments | null = null;
  if (isWet) {
    const rainCount = 950;
    const positions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 115;
      const ry = Math.random() * 46;
      const rz = (Math.random() - 0.5) * 150;
      const i6 = i * 6;
      positions[i6] = rx;
      positions[i6 + 1] = ry;
      positions[i6 + 2] = rz;
      positions[i6 + 3] = rx - 0.14;
      positions[i6 + 4] = ry + 1.35;
      positions[i6 + 5] = rz - 0.1;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
    });
    rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    group.add(rainLines);
    disposables.push(rainGeo, rainMat);
  }

  // Try Confetti burst system
  const confettiCount = 360;
  const positions = new Float32Array(confettiCount * 3);
  const colors = new Float32Array(confettiCount * 3);
  const confettiVelocities = new Float32Array(confettiCount * 3);
  const palette = [
    new THREE.Color('#22C55E'),
    new THREE.Color('#D6AA45'),
    new THREE.Color('#FFFFFF'),
    new THREE.Color('#C62828'),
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
    size: 0.46,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
  });
  const confettiPoints = new THREE.Points(confGeo, confMat);
  confettiPoints.visible = false;
  confettiPoints.frustumCulled = false;
  group.add(confettiPoints);
  disposables.push(confGeo, confMat);

  scene.add(group);

  return {
    group,
    hoardingTexture,
    jumboScreen,
    crowdMesh,
    crowdHeadMesh,
    crowdFlagMesh,
    crowdUniforms,
    crowdBaseMatrices,
    crowdCount: idx,
    rainLines,
    rainPoints: null,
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
