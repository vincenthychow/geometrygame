import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getRequiredTiles, getWorld, resolveAssetUrl } from '../data/stages.js';
import { sfx } from './sound.js';

const GRAVITY = -32;
const JUMP_VEL = 13.4;
const AUTO_RUN_SPEED = 7.4;
const SLOW_RUN_SPEED = 3.2;
const STRAFE_SPEED = 11.2;
const MAX_HP = 100;
const MAX_HINTS = 3;
const PATH_WIDTH = 15.2;
const CHUNK_LEN = 16;
const SLICE_LEN = 2.0;

// Boss Arena constants
const BOSS_MAX_HP = 500;
const ARENA_HALF_W = 11.2;
const ARENA_MIN_Z = -14.2;
const ARENA_MAX_Z = 12.2;
const ARENA_PLAYER_MAX_X = 10.0;
const ARENA_PLAYER_MIN_Z = -5.6;
const ARENA_PLAYER_MAX_Z = 11.0;
const ARENA_MOVE_SPEED = 10.8;
const BOSS_BASE_Z = -10.0;
const BOSS_DIST_MIN = 4.8;
const BOSS_DIST_MAX = 20.6;

function normalizeSealTerm(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[-_\s]+/g, ' ');
}

function pointInPolygon2D(px, pz, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1];
    const xj = pts[j][0], zj = pts[j][1];
    const intersect = (zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function clipPolygonToRect(pts, minX, maxX, minZ, maxZ) {
  const clipEdge = (poly, isInside, intersect) => {
    if (!poly.length) return [];
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const curr = poly[i];
      const prev = poly[(i + poly.length - 1) % poly.length];
      const currIn = isInside(curr);
      const prevIn = isInside(prev);
      if (currIn) {
        if (!prevIn) out.push(intersect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(intersect(prev, curr));
      }
    }
    return out;
  };

  let res = pts;
  res = clipEdge(
    res,
    (p) => p[0] >= minX,
    (a, b) => {
      const t = (minX - a[0]) / (b[0] - a[0] || 1e-9);
      return [minX, a[1] + t * (b[1] - a[1])];
    }
  );
  res = clipEdge(
    res,
    (p) => p[0] <= maxX,
    (a, b) => {
      const t = (maxX - a[0]) / (b[0] - a[0] || 1e-9);
      return [maxX, a[1] + t * (b[1] - a[1])];
    }
  );
  res = clipEdge(
    res,
    (p) => p[1] >= minZ,
    (a, b) => {
      const t = (minZ - a[1]) / (b[1] - a[1] || 1e-9);
      return [a[0] + t * (b[0] - a[0]), minZ];
    }
  );
  res = clipEdge(
    res,
    (p) => p[1] <= maxZ,
    (a, b) => {
      const t = (maxZ - a[1]) / (b[1] - a[1] || 1e-9);
      return [a[0] + t * (b[0] - a[0]), maxZ];
    }
  );

  // Deduplicate near-identical consecutive vertices for clean ShapeGeometry triangulation
  const clean = [];
  for (const p of res) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-3) {
      clean.push(p);
    }
  }
  if (clean.length > 1) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-3) {
      clean.pop();
    }
  }
  return clean.length >= 3 ? clean : pts;
}

// Smooth winding & gently hilly path functions
function pathCenterX(z) {
  return Math.sin(z * 0.042) * 4.5 + Math.sin(z * 0.018) * 2.2;
}

function pathSurfaceY(z) {
  return Math.sin(z * 0.052) * 1.1 + Math.cos(z * 0.025) * 0.55;
}

function pathSlopeX(z) {
  return 0.042 * 4.5 * Math.cos(z * 0.042) + 0.018 * 2.2 * Math.cos(z * 0.018);
}

function createToonGradient() {
  const data = new Uint8Array([
    90, 90, 90, 255,
    155, 155, 155, 255,
    215, 215, 215, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export class GameEngine {
  constructor(container, callbacks) {
    this.container = container;
    this.cb = callbacks; // { onHudUpdate, onToast, onClear, onGameOver }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 320);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.container.appendChild(this.renderer.domElement);

    // Post-processing with selective bloom (threshold 0.96 so only HDR magic glows!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.34,
      0.38,
      0.96
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.clock = new THREE.Clock();
    this.textureLoader = new THREE.TextureLoader();
    this.letterTexCache = new Map();
    this.spriteTexCache = new Map();
    this.backdropTexCache = new Map();
    this.toonMap = createToonGradient();

    // Input state
    this.keys = {};
    this.pointerShooting = false;
    this.jumpBuffer = 0;
    this.shootCooldown = 0;
    this.castAnimTimer = 0;
    this.strafeLean = 0;
    this.playerBoltColor = new THREE.Color(0.55, 1.82, 2.0);

    // Game state & phase machine: 'runner' | 'boss_transition' | 'boss_fight' | 'boss_seal_prompt' | 'boss_sealing_anim'
    this.active = false;
    this.phase = 'runner';
    this.celebrating = false;
    this.celebrationTimer = 0;
    this.celebrationBurstDone = false;
    this.celebrationRings = [];
    this.pendingClearPayload = null;
    this.bossTransitionTimer = 0;
    this.bossArenaGroup = null;
    this.boss = null;
    this.bossBolts = [];
    this.bossAoeZones = [];
    this.healCarriers = [];
    this.arenaHealthDrops = [];
    this.healCarrierTimer = 8.5;
    this.bossSealRings = [];
    this.bossSealingTimer = 0;
    this.bossSealingBurstDone = false;
    this.bossStaggerRing = null;
    this.lastHudShotsAtDist = -1;
    this.stage = null;
    this.world = null;
    this.requiredTiles = [];
    this.collectedMask = [];
    this.hp = MAX_HP;
    this.enemyLevel = 1;
    this.wrongCount = 0;
    this.hintsUsed = 0;
    this.killsSinceCorrectDrop = 0;
    this.invulnTimer = 0;
    this.elapsed = 0;
    this.screenShake = 0;

    // Endless chunk streaming state
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);
    this.chunks = [];
    this.nextChunkZ = 6;
    this.chunkIndex = 0;

    this.skyGroup = null;
    this.ambientParticles = [];
    this.traps = [];
    this.enemies = [];
    this.playerBolts = [];
    this.enemyBolts = [];
    this.shockwaves = [];
    this.lobProjectiles = [];
    this.letterDrops = [];
    this.healthDrops = [];
    this.particles = [];
    this.sealGroup = null;
    this.sealRing = null;

    // Player state (road-relative laneX + world Y & Z)
    this.player = null;
    this.playerShadow = null;
    this.playerLaneX = 0;
    this.playerPos = new THREE.Vector3(0, 0.5, 2.0);
    this.playerVel = new THREE.Vector3(0, 0, 0);
    this.grounded = false;
    this.wasGrounded = false;
    this.coyoteTimer = 0;

    this.setupLights();
    this.buildPlayer();
    this.bindEvents();
    this.animate();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfff6ea, 0x62728a, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff6e5, 1.25);
    this.dirLight.position.set(-18, 30, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 120;
    const d = 34;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88d8ff, 0.45);
    this.rimLight.position.set(16, 12, -20);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);
  }

  buildPlayer() {
    const g = new THREE.Group();

    const toon = (color, extra = {}) =>
      new THREE.MeshToonMaterial({ color, gradientMap: this.toonMap, ...extra });

    const purpleHoodMat = toon(0x6b3fa0, { side: THREE.DoubleSide });
    const purpleMantleMat = toon(0x5b348e, { side: THREE.DoubleSide });
    const tealTunicMat = toon(0x1e8f8a);
    const tealTrimMat = toon(0x28bdb8);
    const pantsMat = toon(0x2e3045);
    const leatherMat = toon(0x7c4a2d);
    const leatherDarkMat = toon(0x5c341d);
    const brassMat = toon(0xd9aa4c);
    const skinMat = toon(0xf4cfa8);
    const hairMat = toon(0x8c5228);

    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 1.85, 2.0),
      toneMapped: false,
    });
    const violetGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.55, 0.72, 1.95),
      toneMapped: false,
    });

    // ---- Smooth geometry helpers ----
    // Lathe from a spline-smoothed [radius, y] profile (bottom -> top)
    const smoothLathe = (profile, radialSegs = 48, samples = 28) => {
      const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
      return new THREE.LatheGeometry(curve.getPoints(samples), radialSegs);
    };
    // Tube along a curve whose radius tapers from r0 to r1
    const taperedTube = (points, r0, r1, tubular = 32, radial = 20) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geo = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i <= tubular; i++) {
        const t = i / tubular;
        const center = curve.getPointAt(t);
        const r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, 0.85));
        for (let j = 0; j <= radial; j++) {
          const idx = i * (radial + 1) + j;
          v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };
    const ring = (radius, tube, arc = Math.PI * 2) =>
      new THREE.TorusGeometry(radius, tube, 12, 56, arc);
    const shade = (mesh) => {
      mesh.castShadow = true;
      return mesh;
    };

    this.mageBody = new THREE.Group();
    g.add(this.mageBody);

    // ---- Legs & tall cuffed brown leather boots ----
    const makeLeg = (side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.68, 0);

      const pants = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.2, 10, 20), pantsMat));
      pants.position.y = -0.13;
      leg.add(pants);

      const bootShaft = shade(
        new THREE.Mesh(
          smoothLathe([
            [0.082, -0.6],
            [0.09, -0.5],
            [0.096, -0.38],
            [0.104, -0.27],
          ], 32, 14),
          leatherMat
        )
      );
      leg.add(bootShaft);

      const bootCuff = shade(new THREE.Mesh(ring(0.108, 0.032), leatherDarkMat));
      bootCuff.rotation.x = Math.PI / 2;
      bootCuff.scale.set(1, 1, 1.5);
      bootCuff.position.y = -0.26;
      leg.add(bootCuff);

      const foot = shade(new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 18), leatherMat));
      foot.scale.set(0.92, 0.62, 1.5);
      foot.position.set(0, -0.615, -0.06);
      leg.add(foot);

      return leg;
    };

    this.leftLeg = makeLeg(-1);
    this.rightLeg = makeLeg(1);
    this.mageBody.add(this.leftLeg, this.rightLeg);

    // ---- One-piece smoothly flared teal tunic ----
    const tunic = shade(
      new THREE.Mesh(
        smoothLathe([
          [0.418, 0.56],
          [0.4, 0.64],
          [0.355, 0.76],
          [0.316, 0.88],
          [0.304, 0.97],
          [0.3, 1.1],
          [0.286, 1.24],
          [0.24, 1.34],
          [0.14, 1.41],
          [0.05, 1.44],
        ]),
        tealTunicMat
      )
    );
    this.mageBody.add(tunic);

    const tunicHem = shade(new THREE.Mesh(ring(0.41, 0.034), purpleHoodMat));
    tunicHem.rotation.x = Math.PI / 2;
    tunicHem.scale.set(1, 1, 1.25);
    tunicHem.position.y = 0.575;
    this.mageBody.add(tunicHem);

    // ---- Rounded leather belt, buckle & fluttering belt tail ----
    const belt = shade(new THREE.Mesh(ring(0.298, 0.045), leatherMat));
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 1, 1.05);
    belt.position.y = 0.9;
    this.mageBody.add(belt);

    const beltBuckle = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.1, 0.05, 4, 0.018), brassMat);
    beltBuckle.position.set(0, 0.9, -0.335);
    this.mageBody.add(beltBuckle);

    this.beltTail = new THREE.Group();
    this.beltTail.position.set(-0.26, 0.88, 0.16);
    this.beltTail.rotation.set(-0.45, 0, -0.52);
    const beltStrap = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.4, 0.022, 3, 0.01), leatherMat);
    beltStrap.position.y = -0.2;
    const beltTip = new THREE.Mesh(new RoundedBoxGeometry(0.064, 0.046, 0.026, 3, 0.012), brassMat);
    beltTip.position.y = -0.4;
    this.beltTail.add(beltStrap, beltTip);
    this.mageBody.add(this.beltTail);

    // ---- Cross-body satchel strap (curved tube hugging the back) & rounded satchel ----
    const satchelStrap = shade(
      new THREE.Mesh(
        taperedTube(
          [
            new THREE.Vector3(-0.24, 1.36, 0.12),
            new THREE.Vector3(-0.14, 1.26, 0.27),
            new THREE.Vector3(0.0, 1.1, 0.315),
            new THREE.Vector3(0.12, 0.96, 0.34),
          ],
          0.026,
          0.026,
          32,
          12
        ),
        leatherDarkMat
      )
    );
    satchelStrap.scale.set(1, 1, 1);
    this.mageBody.add(satchelStrap);

    const satchel = new THREE.Group();
    satchel.position.set(0.14, 0.84, 0.33);
    satchel.rotation.set(0.08, 0.1, -0.08);
    const bagBody = shade(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.3, 0.16, 5, 0.06), leatherMat));
    const bagFlap = new THREE.Mesh(new RoundedBoxGeometry(0.352, 0.15, 0.172, 5, 0.05), leatherDarkMat);
    bagFlap.position.set(0, 0.085, 0.006);
    const bagStrap = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.22, 0.18, 3, 0.02), leatherDarkMat);
    bagStrap.position.set(0, 0.02, 0.006);
    const bagBuckle = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.075, 0.036, 4, 0.014), brassMat);
    bagBuckle.position.set(0, 0.0, 0.095);
    satchel.add(bagBody, bagFlap, bagStrap, bagBuckle);
    this.mageBody.add(satchel);

    // ---- Rounded purple shoulder mantle with teal trim ----
    const shoulderMantle = shade(
      new THREE.Mesh(
        smoothLathe([
          [0.425, 1.22],
          [0.405, 1.29],
          [0.35, 1.355],
          [0.27, 1.405],
          [0.2, 1.43],
        ]),
        purpleMantleMat
      )
    );
    shoulderMantle.scale.set(1.06, 1.0, 0.96);
    this.mageBody.add(shoulderMantle);

    const mantleEdgeTrim = new THREE.Mesh(ring(0.425, 0.024), tealTrimMat);
    mantleEdgeTrim.rotation.x = Math.PI / 2;
    mantleEdgeTrim.scale.set(1.06, 0.96, 1.0);
    mantleEdgeTrim.position.y = 1.22;
    this.mageBody.add(mantleEdgeTrim);

    // ---- Short curved back capelet (wraps around the shoulders) ----
    this.cape = new THREE.Group();
    this.cape.position.set(0, 1.36, 0.0);
    this.cape.rotation.x = -0.26;

    const capeArc = 1.9;
    const capeMesh = shade(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.415, 0.3, 40, 6, true, -capeArc / 2, capeArc),
        purpleMantleMat
      )
    );
    capeMesh.position.y = -0.15;
    capeMesh.scale.set(1.04, 1, 0.98);

    const capeTrimGeo = ring(0.415, 0.022, capeArc);
    capeTrimGeo.rotateX(Math.PI / 2);
    capeTrimGeo.rotateY(capeArc / 2 - Math.PI / 2);
    const capeTrim = new THREE.Mesh(capeTrimGeo, tealTrimMat);
    capeTrim.position.y = -0.3;
    capeTrim.scale.set(1.04, 1, 0.98);
    this.cape.add(capeMesh, capeTrim);
    this.mageBody.add(this.cape);

    // ---- Head, hair peek & smooth pointed purple hood ----
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.56, 0);

    const head = shade(new THREE.Mesh(new THREE.SphereGeometry(0.24, 36, 28), skinMat));
    this.headGroup.add(head);

    const hairPeek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), hairMat);
    hairPeek.scale.set(0.6, 1.25, 0.85);
    hairPeek.position.set(0.2, 0.0, -0.08);
    hairPeek.rotation.z = -0.5;
    this.headGroup.add(hairPeek);

    const hood = shade(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.78),
        purpleHoodMat
      )
    );
    hood.position.set(0, 0.03, 0.03);
    hood.rotation.x = 0.26;
    this.headGroup.add(hood);

    const hoodCollarTrim = new THREE.Mesh(ring(0.29, 0.026), tealTrimMat);
    hoodCollarTrim.rotation.x = Math.PI / 2 + 0.18;
    hoodCollarTrim.position.set(0, -0.15, 0.02);
    this.headGroup.add(hoodCollarTrim);

    // Smooth curved, tapering hood tail flowing back & down
    this.hoodTip = new THREE.Group();
    this.hoodTip.position.set(0, 0.1, 0.12);
    this.hoodTip.rotation.x = -0.15;
    const tipTube = shade(
      new THREE.Mesh(
        taperedTube(
          [
            new THREE.Vector3(0, 0.0, 0.0),
            new THREE.Vector3(0, 0.03, 0.17),
            new THREE.Vector3(0, -0.04, 0.32),
            new THREE.Vector3(0, -0.17, 0.4),
          ],
          0.17,
          0.012,
          40,
          24
        ),
        purpleHoodMat
      )
    );
    this.hoodTip.add(tipTube);
    this.headGroup.add(this.hoodTip);

    this.mageBody.add(this.headGroup);

    // ---- Arms: puffed teal sleeve, purple cuff, bare forearm, leather bracer & glove ----
    const buildArmChain = () => {
      const chain = new THREE.Group();
      const sleeve = shade(new THREE.Mesh(new THREE.SphereGeometry(0.108, 24, 18), tealTunicMat));
      sleeve.scale.set(1, 1.15, 1);
      sleeve.position.y = -0.06;
      const cuff = new THREE.Mesh(ring(0.084, 0.022), purpleHoodMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.15;
      const forearm = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.12, 8, 16), skinMat));
      forearm.position.y = -0.24;
      const bracer = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.069, 0.05, 8, 18), leatherDarkMat));
      bracer.position.y = -0.32;
      const glove = shade(new THREE.Mesh(new THREE.SphereGeometry(0.074, 20, 16), leatherMat));
      glove.scale.set(1, 1.08, 0.95);
      glove.position.y = -0.4;
      chain.add(sleeve, cuff, forearm, bracer, glove);
      return chain;
    };

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.36, 1.27, 0);
    this.leftArm.add(buildArmChain());
    this.mageBody.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.36, 1.27, -0.02);
    const rChain = buildArmChain();
    rChain.rotation.set(0.85, 0, -0.22);
    rChain.updateMatrix();
    this.rightArm.add(rChain);
    const gloveTip = new THREE.Vector3(0, -0.4, 0).applyMatrix4(rChain.matrix);

    // ---- Ornate cyan-lavender crystal wand (right hand) ----
    this.wandGroup = new THREE.Group();
    this.wandGroup.position.copy(gloveTip);
    this.wandGroup.rotation.set(-0.92, 0, -0.28);

    const wandHandle = shade(
      new THREE.Mesh(
        smoothLathe([
          [0.034, -0.21],
          [0.03, -0.1],
          [0.028, 0.05],
          [0.033, 0.2],
        ], 20, 12),
        purpleHoodMat
      )
    );
    const pommelRing = new THREE.Mesh(ring(0.036, 0.014), brassMat);
    pommelRing.rotation.x = Math.PI / 2;
    pommelRing.position.y = -0.2;
    const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), violetGlowMat);
    pommelGem.scale.set(0.85, 1.35, 0.85);
    pommelGem.position.y = -0.26;
    const guardCollar = new THREE.Mesh(
      smoothLathe([
        [0.034, 0.18],
        [0.05, 0.21],
        [0.08, 0.24],
        [0.07, 0.265],
      ], 24, 10),
      brassMat
    );
    const guardWings = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.06, 0.055, 4, 0.026), purpleHoodMat);
    guardWings.position.y = 0.25;

    this.wandCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), cyanGlowMat);
    this.wandCrystal.scale.set(0.75, 2.0, 0.75);
    this.wandCrystal.position.y = 0.46;

    const crystalBaseShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), violetGlowMat);
    crystalBaseShard.scale.set(0.8, 1.1, 0.8);
    crystalBaseShard.position.y = 0.31;

    this.wandHalo = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 10, 48), cyanGlowMat);
    this.wandHalo.position.y = 0.44;
    this.wandHalo.rotation.x = Math.PI / 3;

    this.wandGroup.add(
      wandHandle,
      pommelRing,
      pommelGem,
      guardCollar,
      guardWings,
      this.wandCrystal,
      crystalBaseShard,
      this.wandHalo
    );
    this.rightArm.add(this.wandGroup);
    this.mageBody.add(this.rightArm);

    g.scale.setScalar(0.68);
    this.player = g;
    this.scene.add(this.player);

    const shadowGeo = new THREE.CircleGeometry(0.42, 40);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x13192a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerShadow);
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (
        this.phase === 'boss_seal_prompt' ||
        (document.activeElement && document.activeElement.tagName === 'INPUT')
      ) {
        return;
      }
      this.keys[e.code] = true;
      if (this.phase === 'runner') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.triggerJump();
        } else if (e.code === 'KeyJ' || e.code === 'KeyF') {
          e.preventDefault();
          this.triggerShoot();
        } else if (e.code === 'KeyH') {
          e.preventDefault();
          this.triggerHint();
        }
      } else if (this.phase === 'boss_fight') {
        if (
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'Space'
        ) {
          e.preventDefault();
        }
        if (e.code === 'KeyJ' || e.code === 'KeyF') {
          e.preventDefault();
          this.triggerShoot();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      this.pointerShooting = false;
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (this.phase !== 'runner' && this.phase !== 'boss_fight') return;
      if (e.button === 0) {
        this.pointerShooting = true;
        this.triggerShoot();
      }
    });

    window.addEventListener('pointerup', () => {
      this.pointerShooting = false;
    });
  }

  triggerJump() {
    if (!this.active || this.phase !== 'runner') return;
    this.jumpBuffer = 0.14;
  }

  /**
   * Playable character ONLY aims straight ahead along the path (or straight Up in Boss Arena)!
   */
  triggerShoot() {
    if (!this.active || this.shootCooldown > 0) return;
    if (this.phase !== 'runner' && this.phase !== 'boss_fight') return;
    this.shootCooldown = 0.2;
    this.castAnimTimer = 0.22;
    sfx.shoot();

    const boltMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshBasicMaterial({
        color: this.playerBoltColor.clone(),
        toneMapped: false,
      })
    );

    if (this.phase === 'boss_fight') {
      const startX = this.playerPos.x + 0.18;
      const startZ = this.playerPos.z - 0.65;
      boltMesh.position.set(startX, 0.85, startZ);
      this.stageGroup.add(boltMesh);

      const distToBoss = this.boss
        ? Math.hypot(this.playerPos.x - this.boss.x, this.playerPos.z - this.boss.z)
        : BOSS_DIST_MAX;
      const distU = THREE.MathUtils.clamp(
        (distToBoss - BOSS_DIST_MIN) / (BOSS_DIST_MAX - BOSS_DIST_MIN),
        0,
        1
      );

      this.playerBolts.push({
        mesh: boltMesh,
        arena: true,
        x: startX,
        y: 0.85,
        z: startZ,
        speedZ: 34,
        life: 1.4,
        distU,
      });
      return;
    }

    const startZ = this.playerPos.z - 0.6;
    const relY = Math.max(0.75, this.playerPos.y - pathSurfaceY(this.playerPos.z) + 0.72);
    boltMesh.position.set(pathCenterX(startZ) + this.playerLaneX + 0.24, pathSurfaceY(startZ) + relY, startZ);
    this.stageGroup.add(boltMesh);

    this.playerBolts.push({
      mesh: boltMesh,
      arena: false,
      laneX: this.playerLaneX + 0.24,
      relY,
      z: startZ,
      speedZ: 34,
      life: 1.5,
    });
  }

  revealAllOfLetter(char) {
    let count = 0;
    for (let i = 0; i < this.requiredTiles.length; i++) {
      if (!this.collectedMask[i] && this.requiredTiles[i] === char) {
        this.collectedMask[i] = true;
        count += 1;
      }
    }
    return count;
  }

  triggerHint() {
    if (!this.active || this.phase !== 'runner') return;
    if (this.hintsUsed >= MAX_HINTS) {
      sfx.wrong();
      this.cb.onToast(`Maximum ${MAX_HINTS} hints used for this stage!`, 'bad');
      return;
    }
    const nextIdx = this.collectedMask.findIndex((done) => !done);
    if (nextIdx === -1) return;

    const revealed = this.requiredTiles[nextIdx];
    const count = this.revealAllOfLetter(revealed);
    this.hintsUsed += 1;
    this.enemyLevel += 3;
    sfx.hint();

    this.spawnSealBeam(this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)));
    this.applyEnemyStrengthVisuals();
    const mult = count > 1 ? ` (×${count})` : '';
    const left = Math.max(0, MAX_HINTS - this.hintsUsed);
    this.cb.onToast(`HINT: Revealed "${revealed}"${mult} (${left}/${MAX_HINTS} left) — Enemies +3 Lv!`, 'bad');
    this.emitHud();

    if (this.isAllCollected()) {
      this.enterBossTransition();
    }
  }

  isAllCollected() {
    return this.collectedMask.length > 0 && this.collectedMask.every(Boolean);
  }

  getCollectedCount() {
    return this.collectedMask.filter(Boolean).length;
  }

  resolveTextureSource(path) {
    const inlineMap = typeof window !== 'undefined' && window.__STANDALONE_TEXTURES__;
    if (inlineMap && inlineMap[path]) {
      return inlineMap[path];
    }
    return resolveAssetUrl(path);
  }

  getSpriteTexture(path) {
    if (this.spriteTexCache.has(path)) return this.spriteTexCache.get(path);
    const tex = this.textureLoader.load(this.resolveTextureSource(path));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    this.spriteTexCache.set(path, tex);
    return tex;
  }

  getBackdropTexture(path) {
    if (this.backdropTexCache.has(path)) return this.backdropTexCache.get(path);
    const tex = this.textureLoader.load(this.resolveTextureSource(path));
    tex.colorSpace = THREE.SRGBColorSpace;
    this.backdropTexCache.set(path, tex);
    return tex;
  }

  loadStage(stage) {
    this.stage = stage;
    this.world = getWorld(stage.worldId);
    this.requiredTiles = getRequiredTiles(stage.target);
    this.collectedMask = this.requiredTiles.map(() => false);
    this.hp = MAX_HP;
    this.enemyLevel = 1;
    this.wrongCount = 0;
    this.hintsUsed = 0;
    this.killsSinceCorrectDrop = 0;
    this.invulnTimer = 0;
    this.elapsed = 0;
    this.screenShake = 0;
    this.phase = 'runner';
    this.celebrating = false;
    this.celebrationTimer = 0;
    this.celebrationBurstDone = false;
    this.celebrationRings = [];
    this.pendingClearPayload = null;
    this.bossTransitionTimer = 0;
    this.bossArenaGroup = null;
    this.boss = null;
    this.bossBolts = [];
    this.bossAoeZones = [];
    this.healCarriers = [];
    this.arenaHealthDrops = [];
    this.healCarrierTimer = 8.5;
    this.bossSealRings = [];
    this.bossSealingTimer = 0;
    this.bossSealingBurstDone = false;
    this.bossStaggerRing = null;
    this.lastHudShotsAtDist = -1;
    this.keys = {};
    this.pointerShooting = false;
    this.jumpBuffer = 0;
    this.shootCooldown = 0;
    this.castAnimTimer = 0;
    this.strafeLean = 0;
    this.mageBody.position.set(0, 0, 0);
    this.mageBody.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);

    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.chunks = [];
    this.nextChunkZ = 6;
    this.chunkIndex = 0;
    this.ambientParticles = [];
    this.traps = [];
    this.enemies = [];
    this.playerBolts = [];
    this.enemyBolts = [];
    this.shockwaves = [];
    this.lobProjectiles = [];
    this.letterDrops = [];
    this.healthDrops = [];
    this.particles = [];

    this.scene.background = new THREE.Color(this.world.skyMid);
    this.scene.fog = new THREE.Fog(new THREE.Color(this.world.fogColor), 58, 175);
    this.rimLight.color.set(this.world.glowColor);

    this.chunkMats = {
      stoneA: new THREE.MeshToonMaterial({ color: this.world.stoneColor, gradientMap: this.toonMap }),
      stoneB: new THREE.MeshToonMaterial({ color: this.world.stoneAltColor, gradientMap: this.toonMap }),
      body: new THREE.MeshToonMaterial({ color: this.world.platformBody, gradientMap: this.toonMap }),
      trim: new THREE.MeshToonMaterial({ color: this.world.platformTrim, gradientMap: this.toonMap }),
      grass: new THREE.MeshToonMaterial({ color: this.world.grassColor, gradientMap: this.toonMap }),
      pitGlow: new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.4, 0.35, 0.45),
        toneMapped: false,
      }),
      glowAccent: new THREE.MeshStandardMaterial({
        color: this.world.glowColor,
        emissive: this.world.glowColor,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    };

    this.buildSkyGroup();
    this.buildAmbientParticles();
    this.buildSealMonument();

    // Start cleanly on chunk 0
    this.playerLaneX = 0;
    const startZ = 2.0;
    this.playerPos.set(pathCenterX(startZ), pathSurfaceY(startZ) + 0.12, startZ);
    this.playerVel.set(0, 0, 0);
    this.grounded = true;
    this.wasGrounded = true;
    this.player.visible = true;
    this.player.position.copy(this.playerPos);
    this.player.rotation.y = Math.atan2(pathSlopeX(startZ), 1);

    for (let i = 0; i < 6; i++) {
      this.spawnNextChunk();
    }

    // Place initial camera cleanly
    this.camera.position.set(pathCenterX(startZ + 9), pathSurfaceY(startZ + 9) + 4.9, startZ + 9);
    this.camera.lookAt(pathCenterX(startZ - 8), pathSurfaceY(startZ - 8) + 1.35, startZ - 8);

    this.active = true;
    this.emitHud();
  }

  stop() {
    this.active = false;
    this.phase = 'runner';
    this.celebrating = false;
    this.pendingClearPayload = null;
    this.boss = null;
    this.bossArenaGroup = null;
    this.bossBolts = [];
    this.bossAoeZones = [];
    this.healCarriers = [];
    this.arenaHealthDrops = [];
    this.bossSealRings = [];
    this.bossStaggerRing = null;
    this.keys = {};
    this.pointerShooting = false;
  }

  // ==================== PAINTED PANORAMIC SKY & AMBIENT PARTICLES ====================
  buildSkyGroup() {
    const skyGroup = new THREE.Group();

    // 1. Gradient outer dome for upper/overhead/rear sky
    const domeGeo = new THREE.SphereGeometry(195, 24, 16);
    const pos = domeGeo.attributes.position;
    const colors = [];
    const cTop = new THREE.Color(this.world.skyTop);
    const cMid = new THREE.Color(this.world.skyMid);
    const cBot = new THREE.Color(this.world.skyBottom);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 195;
      if (ny >= 0) tmp.copy(cMid).lerp(cTop, Math.min(1, ny * 1.4));
      else tmp.copy(cMid).lerp(cBot, Math.min(1, -ny * 1.5));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const dome = new THREE.Mesh(
      domeGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
    );
    skyGroup.add(dome);

    // 2. Painted panoramic backdrop curved across the forward horizon (-Z)
    const tex = this.getBackdropTexture(this.world.backdrop);
    const cylGeo = new THREE.CylinderGeometry(146, 146, 94, 40, 1, true, Math.PI * 0.44, Math.PI * 1.12);
    // Flip U coordinate so the painting reads un-mirrored from inside the cylinder
    const uv = cylGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;

    const backdropMesh = new THREE.Mesh(
      cylGeo,
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
    backdropMesh.position.y = 4;
    skyGroup.add(backdropMesh);

    this.skyGroup = skyGroup;
    this.stageGroup.add(skyGroup);
  }

  buildAmbientParticles() {
    const pMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.world.particleColor).multiplyScalar(1.35),
      toneMapped: false,
    });
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      const zOff = -5 - Math.random() * 58;
      const xOff = (Math.random() - 0.5) * 30;
      const yOff = 0.5 + Math.random() * 11;
      m.position.set(pathCenterX(zOff) + xOff, pathSurfaceY(zOff) + yOff, zOff);
      this.stageGroup.add(m);
      this.ambientParticles.push({
        mesh: m,
        laneOff: xOff,
        relY: yOff,
        speedY: (this.world.theme === 'dragonfire-keep' ? 1.4 : this.world.theme === 'frost-citadel' ? -1.1 : 0.35) + (Math.random() - 0.5) * 0.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  // ==================== WINDING & HILLY ORGANIC CHUNK GENERATOR ====================
  spawnNextChunk() {
    const idx = this.chunkIndex++;
    const zMax = this.nextChunkZ;
    const zMin = zMax - CHUNK_LEN;
    this.nextChunkZ = zMin;

    const halfW = PATH_WIDTH / 2;
    const diff = this.stage.difficulty || 1;
    const chunkGroup = new THREE.Group();
    const slabs = [];
    const pits = [];
    const decorAnim = [];

    // Decide optional small carved pit in road-relative lane coordinates
    let pitSpec = null;
    if (idx > 0 && Math.random() < (diff <= 2 ? 0.72 : 0.86)) {
      const pitW = 3.1 + Math.random() * 0.7;
      // On chunk 1, keep center lane (0) safe so students have time to orient after stage start
      const laneChoices = idx === 1 ? [-4.0, 4.0] : [-3.8, 0, 3.8];
      const pitCx = laneChoices[Math.floor(Math.random() * laneChoices.length)] + (Math.random() - 0.5) * 0.6;
      const laneMin = Math.max(-halfW + 1.5, pitCx - pitW / 2);
      const laneMax = Math.min(halfW - 1.5, pitCx + pitW / 2);
      // Align pit cleanly to 2-slice window (4.0 units deep)
      const sliceStart = 2 + Math.floor(Math.random() * 3); // slice 2, 3, or 4
      const pzMax = zMax - sliceStart * SLICE_LEN;
      const pzMin = pzMax - SLICE_LEN * 2;
      pitSpec = { laneMin, laneMax, zMin: pzMin, zMax: pzMax };
      pits.push(pitSpec);
    }

    // Build 8 curvilinear slices along (pathCenterX, pathSurfaceY)
    const sliceCount = Math.round(CHUNK_LEN / SLICE_LEN);
    for (let s = 0; s < sliceCount; s++) {
      const szMax = zMax - s * SLICE_LEN;
      const szMin = szMax - SLICE_LEN;
      const szMid = (szMin + szMax) / 2;
      const cx = pathCenterX(szMid);
      const cy = pathSurfaceY(szMid);
      const yaw = Math.atan2(-pathSlopeX(szMid), -1);

      const hasPitHere = pitSpec && szMin < pitSpec.zMax && szMax > pitSpec.zMin;
      const spans = hasPitHere
        ? [
            [-halfW, pitSpec.laneMin],
            [pitSpec.laneMax, halfW],
          ]
        : [[-halfW, halfW]];

      for (const [lMin, lMax] of spans) {
        const w = lMax - lMin;
        if (w < 0.3) continue;
        const lMid = (lMin + lMax) / 2;

        // Walkable logic slab in road-relative lane coords
        slabs.push({ laneMin: lMin, laneMax: lMax, zMin: szMin, zMax: szMax });

        // Floating rocky/earthy under-hull following path curve
        const sliceObj = new THREE.Group();
        sliceObj.position.set(cx + lMid, cy, szMid);
        sliceObj.rotation.y = yaw;

        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.12, 1.55, SLICE_LEN + 0.35),
          this.chunkMats.body
        );
        hull.position.y = -0.82;
        hull.receiveShadow = true;
        sliceObj.add(hull);

        const underTaper = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.4, w * 0.72), 1.15, SLICE_LEN + 0.25),
          this.chunkMats.trim
        );
        underTaper.position.y = -1.95;
        sliceObj.add(underTaper);

        // Organic rounded cobblestone / crystal slab tiles across this span
        const tileStep = 1.85;
        const nTiles = Math.max(1, Math.round(w / tileStep));
        const actualStep = w / nTiles;
        for (let t = 0; t < nTiles; t++) {
          const lx = -w / 2 + actualStep * (t + 0.5);
          const r = Math.min(actualStep, SLICE_LEN) * 0.56;
          const stoneMat = (s + t) % 2 === 0 ? this.chunkMats.stoneA : this.chunkMats.stoneB;
          const stone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.24, 7), stoneMat);
          stone.position.set(lx, -0.02 + ((s * 3 + t) % 2) * 0.02, ((t % 2) - 0.5) * 0.12);
          stone.rotation.y = ((s + t) % 5) * 0.35;
          stone.receiveShadow = true;
          sliceObj.add(stone);
        }

        // Grassy / crystal / icy / lava-moss edge trim on outer edges
        if (lMin <= -halfW + 0.05) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.3, SLICE_LEN + 0.3), this.chunkMats.grass);
          edge.position.set(-w / 2 + 0.22, 0.05, 0);
          sliceObj.add(edge);
        }
        if (lMax >= halfW - 0.05) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.3, SLICE_LEN + 0.3), this.chunkMats.grass);
          edge.position.set(w / 2 - 0.22, 0.05, 0);
          sliceObj.add(edge);
        }

        chunkGroup.add(sliceObj);
      }

      // Crumbled glowing rim on pit slices
      if (hasPitHere) {
        const pw = pitSpec.laneMax - pitSpec.laneMin;
        const pMid = (pitSpec.laneMin + pitSpec.laneMax) / 2;
        const glowRim = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.2, 0.16, SLICE_LEN + 0.1), this.chunkMats.pitGlow);
        glowRim.position.set(cx + pMid, cy - 0.55, szMid);
        glowRim.rotation.y = yaw;
        chunkGroup.add(glowRim);

        // Jagged crumbled rock edge markers on left & right of pit
        for (const side of [-1, 1]) {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), this.chunkMats.trim);
          rock.position.set(cx + (side < 0 ? pitSpec.laneMin : pitSpec.laneMax), cy + 0.02, szMid);
          rock.rotation.set(s * 0.4, s * 0.7, side * 0.3);
          chunkGroup.add(rock);
        }
      }
    }

    // Add an arched stone bridge / overhead temple arch on some solid chunks
    if (!pitSpec && idx > 0 && idx % 2 === 0) {
      const archZ = (zMin + zMax) / 2;
      this.addPathArch(chunkGroup, pathCenterX(archZ), pathSurfaceY(archZ), archZ, Math.atan2(-pathSlopeX(archZ), -1));
    }

    // Add world-specific trap safely away from pits
    if (idx > 0 && (idx === 1 || Math.random() < 0.48 + diff * 0.04)) {
      const trapType = this.world.trapType || 'sun_spikes';
      let tz = zMin + 2.6;
      const isWide = trapType === 'arcane_beam' || trapType === 'ice_slider';

      if (isWide && pitSpec && tz >= pitSpec.zMin - 2.2 && tz <= pitSpec.zMax + 2.2) {
        tz = zMax - 1.6;
      }

      const tLane =
        trapType === 'briar_vine'
          ? (Math.random() - 0.5) * 6.0
          : (Math.random() - 0.5) * 8.4;

      const overlapsPit = pitSpec
        ? isWide
          ? tz >= pitSpec.zMin - 2.2 && tz <= pitSpec.zMax + 2.2
          : tLane >= pitSpec.laneMin - 2.0 &&
            tLane <= pitSpec.laneMax + 2.0 &&
            tz >= pitSpec.zMin - 2.0 &&
            tz <= pitSpec.zMax + 2.0
        : false;

      if (!overlapsPit) {
        if (trapType === 'sun_spikes') {
          this.addSunSpikeTrap(tLane, tz, Math.random() * 3.0);
        } else if (trapType === 'briar_vine') {
          this.addBriarVineTrap(tLane, tz, Math.random() * 3.0);
        } else if (trapType === 'arcane_beam') {
          this.addArcaneBeamTrap(0, tz, 9.6, 1.15 + diff * 0.08);
        } else if (trapType === 'ice_slider') {
          this.addIceSliderTrap(tz, Math.random() * Math.PI * 2, 1.55 + diff * 0.12);
        } else {
          this.addLavaGeyserTrap(tLane, tz, Math.random() * 3.4);
        }
      }
    }

    // Spawn fantasy enemies at half frequency (~0.825/chunk, at least 1 every 2 chunks)
    if (idx > 0) {
      const enemyCount = idx === 1 ? 1 : idx % 2 === 1 ? 1 : Math.random() < 0.65 ? 1 : 0;
      for (let e = 0; e < enemyCount; e++) {
        const eLane = (Math.random() - 0.5) * (PATH_WIDTH - 4.2);
        const ez = zMin + 2.8 + Math.random() * (CHUNK_LEN - 5.6);
        this.spawnEnemyAt(eLane, ez, pits);
      }
    }

    // Flanking fantasy props along curved road edges
    this.addChunkFantasyDecor(chunkGroup, decorAnim, idx, (zMin + zMax) / 2);

    this.stageGroup.add(chunkGroup);
    this.chunks.push({ group: chunkGroup, zMin, zMax, slabs, pits, decorAnim });
  }

  addPathArch(chunkGroup, cx, cy, cz, yaw) {
    const arch = new THREE.Group();
    arch.position.set(cx, cy, cz);
    arch.rotation.y = yaw;

    const half = PATH_WIDTH / 2 - 0.3;
    const pilGeo = new THREE.CylinderGeometry(0.42, 0.55, 5.2, 8);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pilGeo, this.chunkMats.stoneB);
      p.position.set(side * half, 2.5, 0);
      p.castShadow = true;
      arch.add(p);

      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), this.chunkMats.glowAccent);
      rune.position.set(side * half, 5.3, 0);
      arch.add(rune);

      // Decorative low bridge side rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 5.6), this.chunkMats.stoneA);
      rail.position.set(side * (half - 0.1), 0.35, 0);
      arch.add(rail);
    }

    const span = new THREE.Mesh(new THREE.TorusGeometry(half, 0.32, 8, 22, Math.PI), this.chunkMats.trim);
    span.position.y = 4.9;
    arch.add(span);

    chunkGroup.add(arch);
  }

  addChunkFantasyDecor(chunkGroup, decorAnim, idx, midZ) {
    const theme = this.world.theme;
    const cx = pathCenterX(midZ);
    const cy = pathSurfaceY(midZ);

    for (const side of [-1, 1]) {
      const z = midZ + (Math.random() - 0.5) * 4;
      const x = cx + side * (PATH_WIDTH / 2 + 4.8 + ((idx + (side > 0 ? 1 : 0)) % 3) * 2.8);

      // Cute wildflowers / tufts on the path border
      for (let f = 0; f < 2; f++) {
        const fz = midZ - 4 + f * 7;
        const fx = pathCenterX(fz) + side * (PATH_WIDTH / 2 - 0.45);
        const fy = pathSurfaceY(fz) + 0.18;
        const flower = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.22, 0),
          f % 2 === 0 ? this.chunkMats.grass : this.chunkMats.glowAccent
        );
        flower.position.set(fx, fy, fz);
        chunkGroup.add(flower);
      }

      if (theme === 'sky-temple') {
        const pil = new THREE.Group();
        pil.position.set(x, cy - 2.2 + (idx % 3) * 1.1, z);
        pil.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 8, 8), this.chunkMats.stoneA));
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 2.3), this.chunkMats.glowAccent);
        cap.position.y = 4.2;
        pil.add(cap);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.chunkMats.glowAccent);
        orb.position.y = 5.4;
        pil.add(orb);
        chunkGroup.add(pil);
        decorAnim.push({ mesh: orb, type: 'spin', speed: 1.5, baseY: 5.4, phase: idx });
      } else if (theme === 'crystal-grove') {
        if ((idx + (side > 0 ? 1 : 0)) % 2 === 0) {
          const crystalMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.3, 1.35, 1.15),
            toneMapped: false,
          });
          const grp = new THREE.Group();
          grp.position.set(x, cy - 1.5, z);
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.2, 6), crystalMat);
          c1.position.y = 3.1;
          c1.rotation.z = side * 0.14;
          grp.add(c1);
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.8, 6), this.chunkMats.glowAccent);
          c2.position.set(-side * 1.0, 1.9, 0.7);
          c2.rotation.z = -side * 0.28;
          grp.add(c2);
          chunkGroup.add(grp);
          decorAnim.push({ mesh: grp, type: 'bob', speed: 1.0, amp: 0.4, baseY: cy - 1.5, phase: idx });
        } else {
          const tree = new THREE.Group();
          tree.position.set(x, cy - 1.2, z);
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.7, 3.8, 7),
            new THREE.MeshToonMaterial({ color: 0x5c3d2e, gradientMap: this.toonMap })
          );
          trunk.position.y = 1.9;
          tree.add(trunk);
          const f1 = new THREE.Mesh(new THREE.ConeGeometry(2.3, 3.6, 7), this.chunkMats.grass);
          f1.position.y = 4.5;
          tree.add(f1);
          const f2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 7), this.chunkMats.glowAccent);
          f2.position.y = 6.5;
          tree.add(f2);
          chunkGroup.add(tree);
        }
      } else if (theme === 'starlight-spire') {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.2, 8, 20), this.chunkMats.glowAccent);
        r.position.set(x, cy + 2.4 + (idx % 3) * 1.4, z);
        chunkGroup.add(r);
        decorAnim.push({ mesh: r, type: 'spin', speed: 1.1, baseY: r.position.y, phase: idx });
      } else if (theme === 'frost-citadel') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 8.8 + (idx % 3) * 2.2, 5), this.chunkMats.stoneA);
        spire.position.set(x, cy + 1.2, z);
        chunkGroup.add(spire);
        decorAnim.push({ mesh: spire, type: 'bob', speed: 0.9, amp: 0.35, baseY: cy + 1.2, phase: idx });
      } else {
        const tower = new THREE.Group();
        tower.position.set(x, cy - 1.2, z);
        const body = new THREE.Mesh(new THREE.ConeGeometry(1.6, 9.5, 6), this.chunkMats.trim);
        body.position.y = 4;
        tower.add(body);
        const flame = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.85, 0),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.65, 0.22), toneMapped: false })
        );
        flame.position.y = 9.8;
        tower.add(flame);
        chunkGroup.add(tower);
        decorAnim.push({ mesh: flame, type: 'spin', speed: 2.2, baseY: 9.8, phase: idx });
      }
    }
  }

  isInsideAnyPit(laneX, z, margin = 0.8) {
    for (const c of this.chunks) {
      for (const p of c.pits) {
        if (laneX >= p.laneMin - margin && laneX <= p.laneMax + margin && z >= p.zMin - margin && z <= p.zMax + margin) {
          return true;
        }
      }
    }
    return false;
  }

  addSunSpikeTrap(laneX, z, phase) {
    const x = pathCenterX(z) + laneX;
    const y = pathSurfaceY(z) + 0.08;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const marbleMat = new THREE.MeshToonMaterial({ color: 0xf7efe1, gradientMap: this.toonMap });
    const goldMat = new THREE.MeshToonMaterial({ color: 0xffc83d, gradientMap: this.toonMap });
    const warnMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xe07a2f,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    });
    const spearMat = new THREE.MeshToonMaterial({ color: 0xffb703, gradientMap: this.toonMap });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.14, 18), marbleMat);
    group.add(base);

    const runeRing = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.38, 24), warnMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.08;
    group.add(runeRing);

    const sunCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 14), goldMat);
    group.add(sunCore);

    const spikes = new THREE.Group();
    const spearGeo = new THREE.ConeGeometry(0.15, 1.25, 6);
    // Center spear + 6 ring spears
    const centerSpear = new THREE.Mesh(spearGeo, spearMat);
    centerSpear.position.set(0, 0.62, 0);
    spikes.add(centerSpear);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const cone = new THREE.Mesh(spearGeo, spearMat);
      cone.position.set(Math.cos(a) * 0.72, 0.56, Math.sin(a) * 0.72);
      spikes.add(cone);
    }
    spikes.position.y = -1.1;
    group.add(spikes);

    this.stageGroup.add(group);
    this.traps.push({
      type: 'sun_spikes',
      group,
      laneX,
      x,
      y,
      z,
      phase,
      spikes,
      warnMat,
      active: false,
    });
  }

  addBriarVineTrap(laneX, z, phase) {
    const x = pathCenterX(z) + laneX;
    const y = pathSurfaceY(z) + 0.08;
    const yaw = Math.atan2(-pathSlopeX(z), -1);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;

    const halfW = 3.2;
    const budMat = new THREE.MeshToonMaterial({ color: 0x1e9e89, gradientMap: this.toonMap });
    const magentaMat = new THREE.MeshToonMaterial({ color: 0xe6399b, gradientMap: this.toonMap });
    const strandMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.4, 1.7, 1.5),
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });

    const buds = [];
    for (const side of [-1, 1]) {
      const bud = new THREE.Group();
      bud.position.set(side * halfW, 0, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.65, 7), budMat);
      base.position.y = 0.32;
      bud.add(base);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), magentaMat);
      bulb.position.y = 0.72;
      bud.add(bulb);
      group.add(bud);
      buds.push(bud);
    }

    const vineLen = halfW * 2 - 0.2;
    for (const yOff of [0.42, 0.62]) {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, vineLen, 8), magentaMat);
      vine.rotation.z = Math.PI / 2;
      vine.position.y = yOff;
      group.add(vine);
    }

    const thornGeo = new THREE.ConeGeometry(0.1, 0.32, 5);
    for (let k = 0; k < 8; k++) {
      const thorn = new THREE.Mesh(thornGeo, magentaMat);
      const tx = -2.4 + (k / 7) * 4.8;
      thorn.position.set(tx, 0.72, (k % 2 === 0 ? 1 : -1) * 0.1);
      thorn.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.35;
      group.add(thorn);
    }

    const energyStrand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, vineLen, 8), strandMat);
    energyStrand.rotation.z = Math.PI / 2;
    energyStrand.position.y = 0.52;
    group.add(energyStrand);

    this.stageGroup.add(group);
    this.traps.push({
      type: 'briar_vine',
      group,
      laneX,
      halfW,
      x,
      y,
      z,
      phase,
      buds,
      energyStrand,
      strandMat,
    });
  }

  addArcaneBeamTrap(laneX, z, length, speed) {
    const x = pathCenterX(z) + laneX;
    const y = pathSurfaceY(z) + 0.08;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const runeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.5, 0.45, 1.6),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const runeRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.04;
    group.add(runeRing);

    const obelisk = new THREE.Group();
    const crystalMat = new THREE.MeshToonMaterial({ color: 0x6b3fa0, gradientMap: this.toonMap });
    const goldMat = new THREE.MeshToonMaterial({ color: 0xffd166, gradientMap: this.toonMap });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.6, 6), crystalMat);
    body.position.y = 1.05;
    obelisk.add(body);

    const topTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 6), crystalMat);
    topTip.position.y = 2.15;
    obelisk.add(topTip);

    const botTip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.4, 6), crystalMat);
    botTip.rotation.x = Math.PI;
    botTip.position.y = 0.15;
    obelisk.add(botTip);

    for (const ry of [0.55, 1.55]) {
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 12), goldMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = ry;
      obelisk.add(trim);
    }
    group.add(obelisk);

    const beamGroup = new THREE.Group();
    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, length, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.75, 0.38, 1.45),
        toneMapped: false,
      })
    );
    outerBeam.rotation.z = Math.PI / 2;
    outerBeam.position.y = 0.56;
    beamGroup.add(outerBeam);

    const innerCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, length, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.0, 1.8, 0.9),
        toneMapped: false,
      })
    );
    innerCore.rotation.z = Math.PI / 2;
    innerCore.position.y = 0.56;
    beamGroup.add(innerCore);
    group.add(beamGroup);

    this.stageGroup.add(group);
    this.traps.push({
      type: 'arcane_beam',
      group,
      obelisk,
      beamGroup,
      x,
      y: y + 0.56,
      z,
      halfLen: length / 2,
      speed,
      angle: 0,
    });
  }

  addIceSliderTrap(z, phase, speed) {
    const x = pathCenterX(z);
    const y = pathSurfaceY(z) + 0.08;
    const yaw = Math.atan2(-pathSlopeX(z), -1);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;

    const grooveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 1.55, 1.9),
      toneMapped: false,
    });
    const railMat = new THREE.MeshToonMaterial({ color: 0x1f4b7a, gradientMap: this.toonMap });
    const iceMat = new THREE.MeshToonMaterial({ color: 0x56d8ff, gradientMap: this.toonMap });
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.6, 1.8, 2.0),
      toneMapped: false,
    });

    const groove = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.1, 0.68), grooveMat);
    groove.position.y = 0.02;
    group.add(groove);

    for (const rz of [-0.42, 0.42]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 0.18), railMat);
      rail.position.set(0, 0.06, rz);
      group.add(rail);
    }

    const slider = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, 1.45), iceMat);
    block.position.y = 0.7;
    block.castShadow = true;
    slider.add(block);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
    core.position.y = 0.7;
    slider.add(core);

    const spikeGeo = new THREE.ConeGeometry(0.18, 0.52, 5);
    for (const sx of [-0.85, 0.85]) {
      const sp = new THREE.Mesh(spikeGeo, iceMat);
      sp.position.set(sx, 0.7, 0);
      sp.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      slider.add(sp);
    }
    for (const sz of [-0.85, 0.85]) {
      const sp = new THREE.Mesh(spikeGeo, iceMat);
      sp.position.set(0, 0.7, sz);
      sp.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
      slider.add(sp);
    }
    for (const [tx, tz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
      const sp = new THREE.Mesh(spikeGeo, iceMat);
      sp.position.set(tx, 1.45, tz);
      slider.add(sp);
    }
    group.add(slider);

    this.stageGroup.add(group);
    this.traps.push({
      type: 'ice_slider',
      group,
      slider,
      x,
      y,
      z,
      phase,
      speed,
      curLane: 0,
      frostCooldown: 0,
    });
  }

  addLavaGeyserTrap(laneX, z, phase) {
    const x = pathCenterX(z) + laneX;
    const y = pathSurfaceY(z) + 0.08;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const obsidianMat = new THREE.MeshToonMaterial({ color: 0x2a1b24, gradientMap: this.toonMap });
    const warnMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff4500,
      emissiveIntensity: 0.7,
    });

    const crater = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.55, 0.42, 8), obsidianMat);
    crater.position.y = 0.18;
    group.add(crater);

    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), obsidianMat);
      chunk.position.set(Math.cos(a) * 1.12, 0.28, Math.sin(a) * 1.12);
      chunk.rotation.set(k, k * 0.7, 0);
      group.add(chunk);
    }

    const lavaPool = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.14, 12), warnMat);
    lavaPool.position.y = 0.36;
    group.add(lavaPool);

    const plume = new THREE.Group();
    plume.position.y = 0.15;

    const outerGeo = new THREE.CylinderGeometry(0.55, 0.92, 4.4, 10);
    outerGeo.translate(0, 2.2, 0);
    const outerPlume = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.9, 0.65, 0.15),
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      })
    );
    plume.add(outerPlume);

    const innerGeo = new THREE.CylinderGeometry(0.3, 0.56, 4.1, 8);
    innerGeo.translate(0, 2.05, 0);
    const innerPlume = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.0, 1.65, 0.45),
        toneMapped: false,
      })
    );
    plume.add(innerPlume);

    plume.scale.set(1, 0.04, 1);
    group.add(plume);

    this.stageGroup.add(group);
    this.traps.push({
      type: 'lava_geyser',
      group,
      laneX,
      x,
      y,
      z,
      phase,
      plume,
      warnMat,
      active: false,
    });
  }

  buildSealMonument() {
    const group = new THREE.Group();
    group.position.set(0, 6.0, -34);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 0.4, 0.45),
      toneMapped: false,
    });
    this.sealRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.34, 12, 36), ringMat);
    group.add(this.sealRing);

    const figTex = this.textureLoader.load(this.resolveTextureSource(this.stage.figure));
    figTex.colorSpace = THREE.SRGBColorSpace;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(3.15, 36),
      new THREE.MeshBasicMaterial({ map: figTex })
    );
    group.add(disc);

    const back = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 36),
      new THREE.MeshBasicMaterial({ color: 0x1f2a2e })
    );
    back.position.z = -0.06;
    back.rotation.y = Math.PI;
    group.add(back);

    this.sealGroup = group;
    this.stageGroup.add(group);
  }

  // ==================== 15 CUT-OUT FANTASY ENEMY SPRITES ====================
  chooseWorldEnemyConfig() {
    const list = this.world.enemies;
    const subStage = parseInt(this.stage.id.split('.')[1] || '1', 10);
    if (subStage <= 2) {
      const r = Math.random();
      if (r < 0.45) return list[0];
      if (r < 0.75) return list[1];
      return list[2];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  spawnEnemyAt(laneX, z, localPits = []) {
    const cfg = this.chooseWorldEnemyConfig();
    let sx = laneX;
    for (let tries = 0; tries < 6; tries++) {
      const bad = localPits.some(
        (p) => sx >= p.laneMin - 1.0 && sx <= p.laneMax + 1.0 && z >= p.zMin - 1.0 && z <= p.zMax + 1.0
      );
      if (!bad) break;
      sx = (Math.random() - 0.5) * (PATH_WIDTH - 4.0);
    }

    if (cfg.locus === 'edge_rooted') {
      sx = Math.random() < 0.5 ? -5.2 : 5.2;
    }

    const g = new THREE.Group();
    const spriteTex = this.getSpriteTexture(cfg.sprite);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: spriteTex,
      transparent: true,
      alphaTest: 0.06,
      side: THREE.DoubleSide,
    });
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.size, cfg.size), spriteMat);
    g.add(spriteMesh);

    // Glowing ground aura ring directly beneath the creature on the path surface
    const auraMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.world.glowColor).multiplyScalar(1.2),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 20), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    this.stageGroup.add(auraRing);

    const baseRelY =
      cfg.locus === 'turret'
        ? 0.25
        : cfg.locus === 'spiral' || cfg.locus === 'vdive'
          ? 2.4
          : cfg.locus === 'zigzag_roll'
            ? 0.92
            : 1.15;

    g.position.set(pathCenterX(z) + sx, pathSurfaceY(z) + baseRelY, z);
    auraRing.position.set(pathCenterX(z) + sx, pathSurfaceY(z) + 0.06, z);
    this.stageGroup.add(g);

    const maxHp = this.getEnemyMaxHp();
    const en = {
      cfg,
      mesh: g,
      spriteMesh,
      spriteMat,
      auraRing,
      auraMat,
      laneX: sx,
      baseLaneX: sx,
      relY: baseRelY,
      z,
      baseZ: z,
      hp: maxHp,
      maxHp,
      patrolDir: Math.random() < 0.5 ? 1 : -1,
      shootTimer: 1.9 + Math.random() * 2.3,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      hopTimer: 0.8 + Math.random() * 0.8,
      hopFromLane: sx,
      hopToLane: sx,
      hopActive: false,
      hopProgress: 0,
      blinkTimer: 1.6 + Math.random() * 1.2,
      burstLeft: 0,
      burstCooldown: 0,
      flashTimer: 0,
    };
    this.updateSingleEnemyVisual(en);
    this.enemies.push(en);
  }

  getEnemyMaxHp() {
    return Math.min(4, 1 + Math.floor((this.enemyLevel - 1) / 2));
  }

  updateSingleEnemyVisual(en) {
    const scale = Math.min(1.48, 1.0 + (this.enemyLevel - 1) * 0.07);
    en.mesh.scale.setScalar(scale);
    if (this.enemyLevel > 1) {
      const t = Math.min(1, (this.enemyLevel - 1) / 5);
      en.spriteMat.color.copy(new THREE.Color(0xffffff).lerp(new THREE.Color(0xff99a6), t));
      en.auraMat.color.copy(
        new THREE.Color(this.world.glowColor).lerp(new THREE.Color(0xff384c), t).multiplyScalar(1.3)
      );
    } else {
      en.spriteMat.color.set(0xffffff);
    }
  }

  applyEnemyStrengthVisuals() {
    const newMaxHp = this.getEnemyMaxHp();
    for (const en of this.enemies) {
      en.maxHp = newMaxHp;
      en.hp = Math.min(newMaxHp, en.hp + 1);
      this.updateSingleEnemyVisual(en);
      this.spawnBurst(en.mesh.position, 0xff5252, 8);
    }
  }

  getLetterTexture(char) {
    if (this.letterTexCache.has(char)) return this.letterTexCache.get(char);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#EFE9DC';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#1F2A2E';
    ctx.lineWidth = 18;
    ctx.strokeRect(14, 14, 228, 228);

    ctx.fillStyle = '#1F2A2E';
    ctx.font = '900 156px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 128, 138);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.letterTexCache.set(char, tex);
    return tex;
  }

  pickDropLetter() {
    const remainingSet = new Set();
    for (let i = 0; i < this.requiredTiles.length; i++) {
      if (!this.collectedMask[i]) remainingSet.add(this.requiredTiles[i]);
    }
    const remaining = [...remainingSet];
    if (remaining.length === 0) return 'A';

    const dropCorrect = this.killsSinceCorrectDrop >= 2 || Math.random() < 2 / 3;

    if (dropCorrect) {
      this.killsSinceCorrectDrop = 0;
      const onFieldChars = new Set(this.letterDrops.map((d) => d.char));
      const freshNeeded = remaining.filter((ch) => !onFieldChars.has(ch));
      const pool = freshNeeded.length > 0 ? freshNeeded : remaining;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    this.killsSinceCorrectDrop += 1;
    const baitPool = this.stage.bait.filter((b) => !remainingSet.has(b));
    if (baitPool.length > 0) {
      return baitPool[Math.floor(Math.random() * baitPool.length)];
    }
    const fallback = 'BCDFGHJKLMNPQRSTVWXZ'.split('').filter((c) => !remainingSet.has(c));
    return fallback[Math.floor(Math.random() * fallback.length)] || 'Z';
  }

  spawnEnemyDrop(laneX, z) {
    if (Math.random() < 0.2) {
      this.spawnHealthDrop(laneX, z);
      return;
    }
    this.spawnLetterDrop(laneX, z);
  }

  spawnHealthDrop(laneX, z) {
    const g = new THREE.Group();
    const healMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 1.65, 0.95),
      toneMapped: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.6, 1.5),
      toneMapped: false,
    });

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 0.32), healMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.32), healMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 8, 20), ringMat);
    g.add(vBar, hBar, ring);

    let dx = laneX;
    if (this.isInsideAnyPit(dx, z, 0.5)) {
      dx = dx >= 0 ? Math.min(PATH_WIDTH / 2 - 1.4, dx + 2.4) : Math.max(-PATH_WIDTH / 2 + 1.4, dx - 2.4);
    }
    const baseY = pathSurfaceY(z) + 0.95;
    g.position.set(pathCenterX(z) + dx, baseY, z);
    this.stageGroup.add(g);

    this.healthDrops.push({
      mesh: g,
      laneX: dx,
      z,
      baseY,
      age: 0,
      life: 16,
    });
  }

  spawnLetterDrop(laneX, z) {
    const char = this.pickDropLetter();
    const tex = this.getLetterTexture(char);
    const sideMat = new THREE.MeshToonMaterial({ color: 0x1f2a2e, gradientMap: this.toonMap });
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 0.28), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      faceMat,
      faceMat,
    ]);

    let dx = laneX;
    if (this.isInsideAnyPit(dx, z, 0.5)) {
      dx = dx >= 0 ? Math.min(PATH_WIDTH / 2 - 1.4, dx + 2.4) : Math.max(-PATH_WIDTH / 2 + 1.4, dx - 2.4);
    }
    const baseY = pathSurfaceY(z) + 0.92;
    mesh.position.set(pathCenterX(z) + dx, baseY, z);
    mesh.castShadow = true;
    this.stageGroup.add(mesh);

    this.letterDrops.push({
      mesh,
      char,
      laneX: dx,
      z,
      baseY,
      age: 0,
      life: 18,
    });
  }

  spawnBurst(pos, colorHex, count = 12) {
    const col = new THREE.Color(colorHex).multiplyScalar(1.35);
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.stageGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          2 + Math.random() * 5.8,
          (Math.random() - 0.5) * 9
        ),
        life: 0.42 + Math.random() * 0.25,
      });
    }
  }

  spawnSealBeam(fromPos) {
    const target = this.sealGroup.position.clone();
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.5, 1.7, 1.5),
      toneMapped: false,
    });
    const geo = new THREE.SphereGeometry(0.22, 8, 8);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(fromPos);
      this.stageGroup.add(m);
      const dir = target.clone().sub(fromPos).normalize();
      this.particles.push({
        mesh: m,
        vel: dir.multiplyScalar(28 + i * 3),
        life: 0.65,
        noGravity: true,
      });
    }
  }

  damagePlayer(amount, reasonText) {
    if (this.invulnTimer > 0 || !this.active) return;
    if (this.phase !== 'runner' && this.phase !== 'boss_fight') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.0;
    this.screenShake = 0.42;
    sfx.hit();
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xff4d5a, 12);
    this.cb.onToast(`${reasonText} (-${amount} HP)`, 'bad');
    this.emitHud();

    if (this.hp <= 0) {
      const wasBoss = this.phase === 'boss_fight';
      const bossName = this.stage && this.stage.boss ? this.stage.boss.name : '';
      this.active = false;
      this.pointerShooting = false;
      this.cb.onGameOver(wasBoss ? 'boss' : 'hp', bossName);
    }
  }

  spawnCelebrationFireworks(centerPos, count = 24) {
    const palette = [0xffd166, 0x34e89e, 0x66f0ff, this.world ? this.world.glowColor : 0xff9e44];
    const geo = new THREE.OctahedronGeometry(0.22, 0);
    for (let i = 0; i < count; i++) {
      const hex = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(1.65),
        toneMapped: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(centerPos);
      this.stageGroup.add(m);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.75;
      const spd = 6 + Math.random() * 10;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.cos(phi) * spd + 3.5,
          Math.sin(phi) * Math.sin(theta) * spd
        ),
        life: 0.9 + Math.random() * 0.55,
      });
    }
  }

  spawnCelebrationRing(pos, hex, maxScale, vertical = false) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(1.7),
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 10, 32), mat);
    ring.position.copy(pos);
    if (!vertical) ring.rotation.x = -Math.PI / 2;
    this.stageGroup.add(ring);
    this.celebrationRings.push({
      mesh: ring,
      mat,
      scale: 0.6,
      maxScale,
      speed: maxScale * 1.15,
    });
  }

  handleStageClear() {
    this.active = false;
    this.celebrating = true;
    this.celebrationTimer = 0;
    this.celebrationBurstDone = false;
    this.pendingClearPayload = {
      stage: this.stage,
      hp: this.hp,
      wrongCount: this.wrongCount,
      hintsUsed: this.hintsUsed,
      enemyLevel: this.enemyLevel,
    };
    sfx.clear();

    // Dissolve remaining enemies into celebratory sparkles
    for (const en of this.enemies) {
      this.spawnBurst(en.mesh.position, 0x34e89e, 14);
      this.stageGroup.remove(en.mesh);
      this.stageGroup.remove(en.auraRing);
    }
    this.enemies = [];

    // Clear active hazards/projectiles
    for (const b of this.enemyBolts) this.stageGroup.remove(b.mesh);
    this.enemyBolts = [];
    for (const sw of this.shockwaves) this.stageGroup.remove(sw.mesh);
    this.shockwaves = [];
    for (const lp of this.lobProjectiles) {
      this.stageGroup.remove(lp.mesh);
      this.stageGroup.remove(lp.warnRing);
    }
    this.lobProjectiles = [];

    // Radiant seal glow + dual firework bursts + expanding celebration rings
    if (this.sealRing) {
      this.sealRing.material.color.setRGB(1.9, 1.75, 0.55);
      this.spawnCelebrationFireworks(this.sealGroup.position.clone(), 26);
      this.spawnCelebrationRing(this.sealGroup.position.clone(), 0xffd166, 7.5, true);
    }
    const playerBurstPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0));
    this.spawnCelebrationFireworks(playerBurstPos, 24);
    this.spawnCelebrationRing(this.playerPos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0x34e89e, 6.2, false);
  }

  updateCelebration(dt) {
    this.celebrationTimer += dt;
    this.elapsed += dt;
    const t = this.celebrationTimer;

    if (this.sealRing) {
      this.sealRing.scale.setScalar(1 + Math.sin(t * 10) * 0.12);
      this.sealRing.rotation.z += dt * 3.5;
    }

    // Mage joyful victory hop & raised wand/arm
    const surfY = pathSurfaceY(this.playerPos.z) + 0.08;
    const hop = Math.abs(Math.sin(t * 7)) * 1.4;
    this.player.position.set(this.playerPos.x, surfY + hop, this.playerPos.z);
    this.mageBody.rotation.z = 0;
    this.mageBody.position.y = 0;
    this.leftArm.rotation.x = -2.45;
    this.leftArm.rotation.z = -0.22;
    this.rightArm.rotation.x = -2.25;
    this.rightArm.rotation.z = 0.22;
    this.leftLeg.rotation.x = Math.sin(t * 7) * 0.25;
    this.rightLeg.rotation.x = -Math.sin(t * 7) * 0.25;
    this.cape.rotation.x = -0.44 - Math.sin(t * 14) * 0.12;
    this.hoodTip.rotation.x = -0.26 - Math.sin(t * 16) * 0.1;
    this.beltTail.rotation.x = -0.65 - Math.sin(t * 16) * 0.2;
    this.beltTail.rotation.z = -0.58;
    this.wandCrystal.rotation.y += dt * 8.5;
    this.wandHalo.rotation.z += dt * 7.5;
    if (this.playerShadow) {
      this.playerShadow.visible = true;
      this.playerShadow.position.set(this.playerPos.x, surfY + 0.04, this.playerPos.z);
      this.playerShadow.scale.setScalar(Math.max(0.38, 1 - hop * 0.14));
    }

    // Second celebratory burst mid-celebration
    if (t >= 0.45 && !this.celebrationBurstDone) {
      this.celebrationBurstDone = true;
      if (this.sealGroup) {
        this.spawnCelebrationFireworks(this.sealGroup.position.clone(), 18);
      }
      this.spawnCelebrationFireworks(this.playerPos.clone().add(new THREE.Vector3(0, 1.8, -1.5)), 16);
    }

    // Expand & fade celebration rings
    for (let i = this.celebrationRings.length - 1; i >= 0; i--) {
      const r = this.celebrationRings[i];
      r.scale += r.speed * dt;
      r.mesh.scale.setScalar(r.scale);
      r.mat.opacity = Math.max(0, 1 - r.scale / r.maxScale);
      if (r.scale >= r.maxScale) {
        this.stageGroup.remove(r.mesh);
        this.celebrationRings.splice(i, 1);
      }
    }

    // Keep ambient & firework particles alive
    for (const ap of this.ambientParticles) {
      ap.mesh.position.y += ap.speedY * dt * 0.5;
      ap.mesh.rotation.y += dt * 1.5;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (!p.noGravity) p.vel.y += GRAVITY * 0.35 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.4));
      if (p.life <= 0) {
        this.stageGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    if (t >= 1.15 && this.pendingClearPayload) {
      const payload = this.pendingClearPayload;
      this.pendingClearPayload = null;
      this.cb.onClear(payload);
    }
  }

  emitHud() {
    const collected = this.getCollectedCount();
    const progress = this.requiredTiles.length
      ? Math.round((collected / this.requiredTiles.length) * 100)
      : 0;

    if (this.sealRing) {
      const col = new THREE.Color(1.4, 0.4, 0.45).lerp(new THREE.Color(0.4, 1.7, 1.1), progress / 100);
      this.sealRing.material.color.copy(col);
    }

    let bossHud = null;
    if (this.boss && this.stage && this.stage.boss) {
      bossHud = {
        name: this.stage.boss.name,
        hp: this.boss.hp,
        maxHp: this.boss.maxHp,
      };
    }

    this.cb.onHudUpdate({
      stage: this.stage,
      world: this.world,
      collectedMask: [...this.collectedMask],
      requiredTiles: this.requiredTiles,
      hp: this.hp,
      maxHp: MAX_HP,
      enemyLevel: this.enemyLevel,
      hintsUsed: this.hintsUsed,
      maxHints: MAX_HINTS,
      progress,
      phase: this.phase,
      bossHud,
    });
  }

  // ==================== ENEMY ATTACK DISPATCH ====================
  fireEnemyAttack(en, fireInterval) {
    const atk = en.cfg.attack;
    const speedBase = 10.5 + Math.min(5.5, (this.enemyLevel - 1) * 0.5);

    const spawnEnemyOrb = (laneVel, relYVel, zVel, opts = {}) => {
      const size = opts.size || 0.25;
      const color = opts.color || new THREE.Color(1.8, 0.4, 0.45);
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(size, 10, 10),
        new THREE.MeshBasicMaterial({ color, toneMapped: false })
      );
      b.position.set(pathCenterX(en.z) + en.laneX, pathSurfaceY(en.z) + en.relY, en.z + 0.5);
      this.stageGroup.add(b);
      this.enemyBolts.push({
        mesh: b,
        laneX: en.laneX,
        relY: en.relY,
        z: en.z + 0.5,
        laneVel,
        relYVel,
        zVel,
        life: opts.life || 2.8,
        shootable: !!opts.shootable,
        homing: !!opts.homing,
        gravityRelY: opts.gravityRelY || 0,
      });
    };

    const dzToPlayer = Math.max(4, this.playerPos.z - en.z);
    const travelTime = dzToPlayer / speedBase;
    const aimLaneVel = (this.playerLaneX - en.laneX) / Math.max(0.4, travelTime);

    if (atk === 'single') {
      spawnEnemyOrb(THREE.MathUtils.clamp(aimLaneVel, -7, 7), (0.72 - en.relY) / travelTime, speedBase);
    } else if (atk === 'fan3') {
      for (const spread of [-3.6, 0, 3.6]) {
        spawnEnemyOrb(
          THREE.MathUtils.clamp(aimLaneVel + spread, -9, 9),
          (0.72 - en.relY) / travelTime,
          speedBase,
          { color: new THREE.Color(1.8, 0.9, 0.25) }
        );
      }
    } else if (atk === 'shockwave') {
      sfx.shockwave();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.0, 28),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(1.8, 1.15, 0.3),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          toneMapped: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pathCenterX(en.z) + en.laneX, pathSurfaceY(en.z) + 0.16, en.z);
      this.stageGroup.add(ring);
      this.shockwaves.push({
        mesh: ring,
        x: pathCenterX(en.z) + en.laneX,
        z: en.z,
        radius: 0.85,
        maxRadius: 7.8,
        speed: 6.4,
        hitPlayer: false,
      });
    } else if (atk === 'lob') {
      sfx.lob();
      const targetZ = this.playerPos.z - 5.2;
      const targetLaneX = this.playerLaneX;
      const flightTime = 1.25;

      const warnRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.35, 24),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(1.8, 0.35, 0.85),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          toneMapped: false,
        })
      );
      warnRing.rotation.x = -Math.PI / 2;
      warnRing.position.set(pathCenterX(targetZ) + targetLaneX, pathSurfaceY(targetZ) + 0.12, targetZ);
      this.stageGroup.add(warnRing);

      const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 0.4, 1.2), toneMapped: false })
      );
      this.stageGroup.add(seed);

      this.lobProjectiles.push({
        mesh: seed,
        warnRing,
        startLaneX: en.laneX,
        startZ: en.z,
        startRelY: en.relY,
        targetLaneX,
        targetZ,
        age: 0,
        duration: flightTime,
      });
    } else if (atk === 'stardust') {
      spawnEnemyOrb(0, -0.35, speedBase * 0.55, {
        size: 0.3,
        color: new THREE.Color(1.6, 1.25, 1.9),
        life: 3.4,
      });
    } else if (atk === 'homing') {
      spawnEnemyOrb(aimLaneVel * 0.6, (0.72 - en.relY) / travelTime, speedBase * 0.65, {
        size: 0.38,
        color: new THREE.Color(1.4, 0.75, 1.9),
        shootable: true,
        homing: true,
        life: 3.8,
      });
    } else if (atk === 'line3') {
      en.burstLeft = 3;
      en.burstCooldown = 0;
    }

    en.shootTimer = fireInterval + Math.random() * 0.9;
  }

  // ==================== UPDATE LOOP ====================
  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.castAnimTimer > 0) this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.2);

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.player.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
    } else {
      this.player.visible = true;
    }

    // 1. Auto-run forward (-Z); player steers Left/Right, holds S/Down to slow down, and Jumps!
    let mx = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    const slowing = !!(this.keys['ArrowDown'] || this.keys['KeyS']);
    const forwardSpeed = slowing ? SLOW_RUN_SPEED : AUTO_RUN_SPEED;

    this.playerLaneX += mx * STRAFE_SPEED * dt;
    const maxEdgeX = PATH_WIDTH / 2 - 0.7;
    this.playerLaneX = Math.max(-maxEdgeX, Math.min(maxEdgeX, this.playerLaneX));

    this.playerPos.z -= forwardSpeed * dt;
    this.playerPos.x = pathCenterX(this.playerPos.z) + this.playerLaneX;

    // Jump with coyote time + jump buffer
    if (this.grounded) this.coyoteTimer = 0.14;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = JUMP_VEL;
      this.grounded = false;
      this.wasGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      sfx.jump();
    }

    // Gravity & curved-hill floor slab collision
    const prevY = this.playerPos.y;
    this.playerVel.y += GRAVITY * dt;
    this.playerPos.y += this.playerVel.y * dt;

    const surfaceY = pathSurfaceY(this.playerPos.z) + 0.08;
    let onSolidSlab = false;
    for (const chunk of this.chunks) {
      if (this.playerPos.z < chunk.zMin - 0.5 || this.playerPos.z > chunk.zMax + 0.5) continue;
      for (const s of chunk.slabs) {
        if (
          this.playerLaneX >= s.laneMin - 0.18 &&
          this.playerLaneX <= s.laneMax + 0.18 &&
          this.playerPos.z >= s.zMin - 0.18 &&
          this.playerPos.z <= s.zMax + 0.18
        ) {
          onSolidSlab = true;
          break;
        }
      }
      if (onSolidSlab) break;
    }

    this.grounded = false;
    let shadowY = -999;
    if (onSolidSlab) {
      if (this.playerPos.y >= surfaceY - 0.2) {
        shadowY = surfaceY;
      }
      const snapThreshold = this.wasGrounded ? surfaceY + 0.28 : surfaceY + 0.1;
      if (this.playerVel.y <= 0 && prevY >= surfaceY - 0.45 && this.playerPos.y <= snapThreshold) {
        this.playerPos.y = surfaceY;
        this.playerVel.y = 0;
        this.grounded = true;
      }
    }
    this.wasGrounded = this.grounded;

    // Pit fall check
    if (this.playerPos.y < pathSurfaceY(this.playerPos.z) - 6.0) {
      this.active = false;
      sfx.fall();
      this.cb.onGameOver('pit');
      return;
    }

    // Stream endless chunks ahead & clean up chunks far behind
    while (this.nextChunkZ > this.playerPos.z - 88) {
      this.spawnNextChunk();
    }
    while (this.chunks.length > 0 && this.chunks[0].zMin > this.playerPos.z + 20) {
      const old = this.chunks.shift();
      this.stageGroup.remove(old.group);
    }

    // Animate chunk flank scenery
    for (const chunk of this.chunks) {
      for (const d of chunk.decorAnim) {
        if (d.type === 'spin') {
          d.mesh.rotation.y += dt * d.speed;
          d.mesh.position.y = d.baseY + Math.sin(this.elapsed * 1.5 + d.phase) * 0.3;
        } else if (d.type === 'bob') {
          d.mesh.position.y = d.baseY + Math.sin(this.elapsed * d.speed + d.phase) * d.amp;
        }
      }
    }

    // Keep sky backdrop, ambient particles, lights & 3D Seal Monument synced with curved path
    if (this.skyGroup) {
      this.skyGroup.position.set(
        pathCenterX(this.playerPos.z) + this.playerLaneX * 0.14,
        pathSurfaceY(this.playerPos.z),
        this.playerPos.z
      );
    }
    for (const ap of this.ambientParticles) {
      ap.mesh.position.y += ap.speedY * dt;
      if (ap.mesh.position.z > this.playerPos.z + 8 || ap.mesh.position.y < pathSurfaceY(ap.mesh.position.z) - 3 || ap.mesh.position.y > pathSurfaceY(ap.mesh.position.z) + 15) {
        const nz = this.playerPos.z - 42 - Math.random() * 24;
        ap.mesh.position.set(
          pathCenterX(nz) + (Math.random() - 0.5) * 30,
          pathSurfaceY(nz) + 1 + Math.random() * 10,
          nz
        );
      }
      ap.mesh.rotation.y += dt * 1.5;
    }

    if (this.sealGroup) {
      const sz = this.playerPos.z - 36;
      this.sealGroup.position.set(pathCenterX(sz), pathSurfaceY(sz) + 5.8 + Math.sin(this.elapsed * 1.8) * 0.25, sz);
    }
    this.dirLight.position.set(this.playerPos.x - 18, this.playerPos.y + 30, this.playerPos.z + 16);
    this.dirLight.target.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z - 10);
    this.rimLight.position.set(this.playerPos.x + 16, this.playerPos.y + 12, this.playerPos.z - 22);
    this.rimLight.target.position.copy(this.playerPos);

    // Update title-page adventurer-mage character, hood, mantle, belt tail & crystal wand animation
    const roadYaw = Math.atan2(pathSlopeX(this.playerPos.z), 1);
    this.player.position.copy(this.playerPos);
    this.player.rotation.y = roadYaw;

    this.strafeLean = THREE.MathUtils.lerp(this.strafeLean, -mx * 0.14, Math.min(1, dt * 10));
    this.mageBody.rotation.z = this.strafeLean;
    this.headGroup.rotation.z = this.strafeLean * 0.45;

    const strideFreq = slowing ? 8 : 15;
    const strideAmp = slowing ? 0.35 : 0.55;
    const flutterSpeed = slowing ? 8 : 13;
    const airLift = this.grounded ? 0 : 0.24;

    if (this.grounded) {
      const swing = Math.sin(this.elapsed * strideFreq) * strideAmp;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.7;
      this.leftArm.rotation.z = 0;
      this.mageBody.position.y = Math.abs(Math.cos(this.elapsed * strideFreq)) * 0.045;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x *= 0.82;
      this.leftArm.rotation.z = -0.18;
      this.mageBody.position.y *= 0.82;
    }

    const castPulse = this.castAnimTimer > 0 ? Math.sin((this.castAnimTimer / 0.22) * Math.PI) : 0;
    this.rightArm.rotation.x = -0.08 * Math.sin(this.elapsed * strideFreq) - castPulse * 0.48;
    this.rightArm.rotation.z = 0;
    this.wandCrystal.rotation.y += dt * (2.4 + castPulse * 10);
    this.wandCrystal.scale.set(0.75 + castPulse * 0.25, 2.0 + castPulse * 0.45, 0.75 + castPulse * 0.25);
    this.wandHalo.rotation.z += dt * (2.8 + castPulse * 12);
    this.wandHalo.scale.setScalar(1.0 + castPulse * 0.4);

    this.cape.rotation.x = -0.26 - airLift - Math.sin(this.elapsed * flutterSpeed) * 0.08;
    this.hoodTip.rotation.x = -0.15 - airLift * 0.5 - Math.sin(this.elapsed * (flutterSpeed + 1)) * 0.06;
    this.beltTail.rotation.x = -0.45 - airLift * 1.1 - Math.sin(this.elapsed * (flutterSpeed + 2)) * 0.18;
    this.beltTail.rotation.z = -0.52 - Math.cos(this.elapsed * flutterSpeed) * 0.14;

    if (shadowY > -100) {
      this.playerShadow.visible = true;
      this.playerShadow.position.set(this.playerPos.x, shadowY + 0.04, this.playerPos.z);
      const heightAbove = Math.max(0, this.playerPos.y - shadowY);
      this.playerShadow.scale.setScalar(Math.max(0.42, 1 - heightAbove * 0.08));
    } else {
      this.playerShadow.visible = false;
    }

    // 2. Smooth 3rd-person camera following the winding hills + screen shake
    const camZ = this.playerPos.z + 9.0;
    const lookZ = this.playerPos.z - 8.5;
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const airHeight = Math.max(0, this.playerPos.y - surfaceY);
    const camTarget = new THREE.Vector3(
      pathCenterX(camZ) + this.playerLaneX * 0.52 + shakeX,
      pathSurfaceY(camZ) + airHeight * 0.55 + 4.9 + shakeY,
      camZ
    );
    this.camera.position.lerp(camTarget, Math.min(1, dt * 8.5));
    this.camera.lookAt(
      pathCenterX(lookZ) + this.playerLaneX * 0.35,
      pathSurfaceY(lookZ) + 1.35,
      lookZ
    );

    // 3. Update traps
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      if (t.z > this.playerPos.z + 14) {
        this.stageGroup.remove(t.group);
        this.traps.splice(i, 1);
        continue;
      }
      if (t.type === 'sun_spikes') {
        const cycle = (this.elapsed + t.phase) % 3.2;
        if (cycle > 1.5 && cycle < 2.2) {
          t.warnMat.emissiveIntensity = 1.3;
          t.spikes.position.y = THREE.MathUtils.lerp(t.spikes.position.y, -0.52, dt * 10);
          t.active = false;
        } else if (cycle >= 2.2) {
          t.warnMat.emissiveIntensity = 1.7;
          t.spikes.position.y = THREE.MathUtils.lerp(t.spikes.position.y, 0.08, dt * 18);
          t.active = true;
        } else {
          t.warnMat.emissiveIntensity = 0.25;
          t.spikes.position.y = THREE.MathUtils.lerp(t.spikes.position.y, -1.1, dt * 10);
          t.active = false;
        }
        if (t.active) {
          const dist = Math.hypot(this.playerPos.x - t.x, this.playerPos.z - t.z);
          if (dist < 1.35 && this.playerPos.y < t.y + 1.05) {
            this.damagePlayer(15, 'Hit Sun-Dial Spikes');
            this.playerVel.y = 6.8;
          }
        }
      } else if (t.type === 'briar_vine') {
        const pulse = Math.sin(this.elapsed * 6.5 + t.phase);
        t.energyStrand.scale.set(1 + pulse * 0.25, 1, 1 + pulse * 0.25);
        t.strandMat.opacity = 0.72 + pulse * 0.24;
        for (const bud of t.buds) {
          bud.rotation.z = pulse * 0.06;
        }
        if (
          Math.abs(this.playerLaneX - t.laneX) < t.halfW &&
          Math.abs(this.playerPos.z - t.z) < 0.72 &&
          this.playerPos.y < t.y + 0.92
        ) {
          this.damagePlayer(15, 'Hit Briar Vine');
          this.playerVel.y = 5.5;
        }
      } else if (t.type === 'arcane_beam') {
        t.angle += dt * t.speed;
        t.beamGroup.rotation.y = t.angle;
        t.obelisk.position.y = Math.sin(this.elapsed * 3.0) * 0.14;
        const dx = this.playerPos.x - t.x;
        const dz = this.playerPos.z - t.z;
        const cos = Math.cos(-t.angle);
        const sin = Math.sin(-t.angle);
        const localX = dx * cos - dz * sin;
        const localZ = dx * sin + dz * cos;
        if (
          Math.abs(localX) < t.halfLen &&
          Math.abs(localZ) < 0.52 &&
          this.playerPos.y < t.y + 0.5 &&
          this.playerPos.y > t.y - 0.85
        ) {
          this.damagePlayer(15, 'Hit Arcane Beam');
        }
      } else if (t.type === 'ice_slider') {
        t.curLane = Math.sin(this.elapsed * t.speed + t.phase) * 5.0;
        t.slider.position.x = t.curLane;
        t.frostCooldown -= dt;
        if (t.frostCooldown <= 0 && Math.abs(t.z - this.playerPos.z) < 28) {
          t.frostCooldown = 0.25;
          const pPos = new THREE.Vector3();
          t.slider.getWorldPosition(pPos);
          pPos.y += 0.3;
          this.spawnBurst(pPos, 0x7ce8ff, 3);
        }
        if (
          Math.abs(this.playerLaneX - t.curLane) < 1.05 &&
          Math.abs(this.playerPos.z - t.z) < 1.0 &&
          this.playerPos.y < t.y + 1.35
        ) {
          this.damagePlayer(15, 'Hit Ice Crusher');
          this.playerVel.y = 6.0;
        }
      } else if (t.type === 'lava_geyser') {
        const cycle = (this.elapsed + t.phase) % 3.4;
        if (cycle >= 1.5 && cycle < 2.3) {
          t.warnMat.emissiveIntensity = 1.6 + Math.sin(this.elapsed * 22) * 0.6;
          t.plume.scale.set(1, 0.22 + Math.sin(this.elapsed * 18) * 0.05, 1);
          t.active = false;
        } else if (cycle >= 2.3) {
          t.warnMat.emissiveIntensity = 2.2;
          const flicker = 0.95 + Math.sin(this.elapsed * 28) * 0.08;
          t.plume.scale.set(1 + Math.sin(this.elapsed * 22) * 0.08, flicker, 1 + Math.cos(this.elapsed * 22) * 0.08);
          t.active = true;
        } else {
          t.warnMat.emissiveIntensity = 0.45;
          t.plume.scale.set(1, 0.04, 1);
          t.active = false;
        }
        if (t.active) {
          const dist = Math.hypot(this.playerPos.x - t.x, this.playerPos.z - t.z);
          if (dist < 1.35 && this.playerPos.y < t.y + 4.4) {
            this.damagePlayer(15, 'Hit Lava Geyser');
          }
        }
      }
    }

    // 4. Update all 15 cut-out enemies, loci & attacks (60% frequency, NEVER shoot from behind!)
    const fireInterval = Math.max(2.0, (2.85 - (this.enemyLevel - 1) * 0.18) / 0.6);
    const speedMult = 1 + Math.min(0.65, (this.enemyLevel - 1) * 0.08);
    const laneLimit = PATH_WIDTH / 2 - 1.5;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      if (en.z > this.playerPos.z + 12) {
        this.stageGroup.remove(en.mesh);
        this.stageGroup.remove(en.auraRing);
        this.enemies.splice(i, 1);
        continue;
      }

      en.age += dt;
      const t = en.age * speedMult + en.phase;
      const locus = en.cfg.locus;
      let zOffset = 0;

      if (locus === 'patrol') {
        en.laneX += en.patrolDir * 2.1 * speedMult * dt;
        if (en.laneX > laneLimit) en.patrolDir = -1;
        if (en.laneX < -laneLimit) en.patrolDir = 1;
        en.relY = 1.15 + Math.sin(t * 3.6) * 0.16;
      } else if (locus === 'flutter') {
        en.laneX += en.patrolDir * 2.3 * speedMult * dt;
        if (en.laneX > laneLimit) en.patrolDir = -1;
        if (en.laneX < -laneLimit) en.patrolDir = 1;
        en.relY = 1.2 + Math.sin(t * 5.5) * 0.28;
      } else if (locus === 'figure8') {
        en.laneX = Math.sin(t * 1.7) * 5.6;
        en.relY = 1.55 + Math.sin(t * 3.4) * 0.62;
        en.spriteMesh.rotation.z = -Math.cos(t * 1.7) * 0.22;
      } else if (locus === 'turret') {
        const distZ = this.playerPos.z - en.z;
        const targetRelY = distZ < 28 ? 1.05 : 0.25;
        en.relY = THREE.MathUtils.lerp(en.relY, targetRelY, dt * 4.0);
      } else if (locus === 'hopper') {
        if (!en.hopActive) {
          en.hopTimer -= dt * speedMult;
          en.relY = 0.95;
          if (en.hopTimer <= 0) {
            en.hopActive = true;
            en.hopProgress = 0;
            en.hopFromLane = en.laneX;
            const choices = [-4.6, 0, 4.6].filter((c) => Math.abs(c - en.laneX) > 1.5);
            en.hopToLane = choices[Math.floor(Math.random() * choices.length)];
          }
        } else {
          en.hopProgress += dt * 1.55 * speedMult;
          if (en.hopProgress >= 1) {
            en.hopActive = false;
            en.hopProgress = 0;
            en.laneX = en.hopToLane;
            en.relY = 0.95;
            en.hopTimer = 1.25;
            en.spriteMesh.scale.set(1.22, 0.78, 1);
            // Shard burst on landing (only if strictly in front of player within 22 units)
            if (en.z < this.playerPos.z - 2.8 && this.playerPos.z - en.z < 22) {
              for (const [lv, zv] of [[-4.5, 4.5], [4.5, 4.5], [-5.2, 1.5], [5.2, 1.5]]) {
                const shard = new THREE.Mesh(
                  new THREE.OctahedronGeometry(0.24, 0),
                  new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.5, 1.7), toneMapped: false })
                );
                shard.position.set(pathCenterX(en.z) + en.laneX, pathSurfaceY(en.z) + 0.9, en.z);
                this.stageGroup.add(shard);
                this.enemyBolts.push({
                  mesh: shard,
                  laneX: en.laneX,
                  relY: 0.9,
                  z: en.z,
                  laneVel: lv,
                  relYVel: 0,
                  zVel: zv,
                  life: 1.0,
                });
              }
            }
          } else {
            const u = en.hopProgress;
            en.laneX = THREE.MathUtils.lerp(en.hopFromLane, en.hopToLane, u);
            en.relY = 0.95 + 4 * u * (1 - u) * 1.75;
          }
        }
      } else if (locus === 'edge_rooted') {
        en.relY = 1.05;
        en.spriteMesh.rotation.z = Math.sin(t * 2.5) * 0.1;
      } else if (locus === 'orbit') {
        const cLane = THREE.MathUtils.clamp(en.baseLaneX, -3.5, 3.5);
        en.laneX = cLane + Math.cos(t * 2.1) * 3.5;
        en.relY = 1.65 + Math.sin(t * 2.1) * 0.65;
      } else if (locus === 'blink') {
        en.relY = 1.2 + Math.sin(t * 3.2) * 0.18;
        en.blinkTimer -= dt;
        if (en.blinkTimer <= 0) {
          en.blinkTimer = 2.6;
          this.spawnBurst(en.mesh.position, 0xc9a0ff, 8);
          const lanes = [-4.4, 0, 4.4].filter((l) => Math.abs(l - en.laneX) > 1.0);
          en.laneX = lanes[Math.floor(Math.random() * lanes.length)];
          en.spriteMesh.scale.set(0.35, 1.45, 1);
          if (en.z < this.playerPos.z - 2.8 && this.playerPos.z - en.z < 28) sfx.blink();
        }
      } else if (locus === 'zigzag_roll') {
        en.z += 2.6 * speedMult * dt;
        en.laneX = Math.sin(t * 2.4) * 5.4;
        en.relY = 0.9;
        en.spriteMesh.rotation.z -= 4.5 * dt * Math.cos(t * 2.4);
      } else if (locus === 'spiral') {
        const distZ = Math.max(0, this.playerPos.z - en.z);
        const factor = THREE.MathUtils.clamp((distZ - 6) / 22, 0, 1);
        en.relY = 1.15 + factor * 1.45;
        en.laneX = THREE.MathUtils.clamp(en.baseLaneX, -3.2, 3.2) + Math.cos(t * 2.6) * (1.2 + factor * 2.8);
      } else if (locus === 'scurve') {
        en.laneX = Math.sin(t * 2.1) * 5.6;
        zOffset = Math.cos(t * 1.05) * 1.5;
        en.relY = 1.18 + Math.sin(t * 3.0) * 0.2;
      } else if (locus === 'vdive') {
        const cycle = (t * 0.45) % 2;
        const v = cycle < 1 ? cycle : 2 - cycle; // 0 -> 1 -> 0
        en.relY = 2.5 - v * 1.6;
        en.laneX = Math.sin(t * 1.8) * 5.2;
      }

      const effZ = en.z + zOffset;
      const worldX = pathCenterX(effZ) + en.laneX;
      const surfY = pathSurfaceY(effZ);
      en.mesh.position.set(worldX, surfY + en.relY, effZ);
      // Billboard sprite toward camera
      en.mesh.lookAt(this.camera.position.x, en.mesh.position.y, this.camera.position.z);
      en.spriteMesh.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));

      en.auraRing.position.set(worldX, surfY + 0.06, effZ);

      if (en.flashTimer > 0) {
        en.flashTimer -= dt;
        en.spriteMat.color.set(0xffffff);
      } else {
        this.updateSingleEnemyVisual(en);
      }

      // Line3 staggered burst handler
      if (en.burstLeft > 0) {
        en.burstCooldown -= dt;
        if (en.burstCooldown <= 0) {
          en.burstLeft -= 1;
          en.burstCooldown = 0.16;
          const b = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 8, 8),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.5, 1.9), toneMapped: false })
          );
          b.position.set(worldX, surfY + en.relY, effZ + 0.5);
          this.stageGroup.add(b);
          this.enemyBolts.push({
            mesh: b,
            laneX: en.laneX,
            relY: en.relY,
            z: effZ + 0.5,
            laneVel: 0,
            relYVel: (0.72 - en.relY) * 0.5,
            zVel: 12.5 + Math.min(5, (this.enemyLevel - 1) * 0.5),
            life: 2.6,
          });
        }
      }

      // STRICT RULE: Enemy NEVER shoots from behind! Must be strictly in front (z < player.z - 2.8)
      const isInFront = effZ < this.playerPos.z - 2.8;
      const distZ = this.playerPos.z - effZ;
      if (isInFront && distZ < 29 && en.cfg.attack !== 'contact' && en.cfg.attack !== 'landburst') {
        en.shootTimer -= dt;
        if (en.shootTimer <= 0) {
          this.fireEnemyAttack(en, fireInterval);
        }
      }

      // Direct contact check
      if (
        Math.abs(this.playerLaneX - en.laneX) < 0.95 &&
        Math.abs(this.playerPos.z - effZ) < 0.95 &&
        Math.abs((this.playerPos.y - surfY) - en.relY) < 1.25
      ) {
        this.damagePlayer(10, `Touched ${en.cfg.name}`);
      }
    }

    // 5. Update player forward bolts (can hit enemies OR shootable homing orbs!)
    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const b = this.playerBolts[i];
      b.z -= b.speedZ * dt;
      b.life -= dt;
      b.mesh.position.set(pathCenterX(b.z) + b.laneX, pathSurfaceY(b.z) + b.relY, b.z);
      let hit = false;

      // Check shootable enemy homing orbs first
      for (let h = this.enemyBolts.length - 1; h >= 0; h--) {
        const eb = this.enemyBolts[h];
        if (!eb.shootable) continue;
        if (Math.abs(b.laneX - eb.laneX) < 0.85 && Math.abs(b.z - eb.z) < 1.0) {
          hit = true;
          this.spawnBurst(eb.mesh.position, 0xd6b8ff, 8);
          this.stageGroup.remove(eb.mesh);
          this.enemyBolts.splice(h, 1);
          break;
        }
      }

      if (!hit) {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const en = this.enemies[j];
          const sc = en.mesh.scale.x;
          if (
            Math.abs(b.laneX - en.laneX) < 1.28 * sc &&
            Math.abs(b.z - en.z) < 1.45 &&
            Math.abs(b.relY - en.relY) < 1.9 * sc
          ) {
            hit = true;
            en.hp -= 1;
            en.flashTimer = 0.12;
            en.spriteMesh.scale.set(1.25, 0.8, 1);
            this.spawnBurst(en.mesh.position, 0xffffff, 7);
            if (en.hp <= 0) {
              sfx.enemyPop();
              this.spawnBurst(en.mesh.position, this.world.glowColor, 16);
              this.spawnEnemyDrop(en.laneX, en.z);
              this.stageGroup.remove(en.mesh);
              this.stageGroup.remove(en.auraRing);
              this.enemies.splice(j, 1);
            }
            break;
          }
        }
      }

      if (hit || b.life <= 0) {
        this.stageGroup.remove(b.mesh);
        this.playerBolts.splice(i, 1);
      }
    }

    // 6. Update enemy bolts (follow road curve cleanly!)
    const playerRelY = this.playerPos.y - pathSurfaceY(this.playerPos.z) + 0.65;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      b.life -= dt;
      if (b.homing) {
        const diffLane = this.playerLaneX - b.laneX;
        b.laneVel = THREE.MathUtils.lerp(b.laneVel, THREE.MathUtils.clamp(diffLane * 2.5, -4.5, 4.5), dt * 3.5);
      }
      b.laneX += b.laneVel * dt;
      b.relY += b.relYVel * dt;
      b.z += b.zVel * dt;
      b.mesh.position.set(pathCenterX(b.z) + b.laneX, pathSurfaceY(b.z) + b.relY, b.z);

      if (
        Math.abs(b.laneX - this.playerLaneX) < 0.72 &&
        Math.abs(b.z - this.playerPos.z) < 0.72 &&
        Math.abs(b.relY - playerRelY) < 0.9
      ) {
        this.damagePlayer(10, 'Hit by Enemy Magic');
        this.stageGroup.remove(b.mesh);
        this.enemyBolts.splice(i, 1);
        continue;
      }
      if (b.life <= 0 || b.z > this.playerPos.z + 10) {
        this.stageGroup.remove(b.mesh);
        this.enemyBolts.splice(i, 1);
      }
    }

    // 7. Update expanding shockwave rings (Bell Sentinel — jump over!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.setScalar(sw.radius);
      sw.mesh.material.opacity = Math.max(0, 1 - sw.radius / sw.maxRadius);

      if (!sw.hitPlayer) {
        const dist = Math.hypot(this.playerPos.x - sw.x, this.playerPos.z - sw.z);
        if (Math.abs(dist - sw.radius) < 0.55 && this.playerPos.y < surfaceY + 0.95) {
          sw.hitPlayer = true;
          this.damagePlayer(12, 'Hit Bell Shockwave');
        }
      }
      if (sw.radius >= sw.maxRadius) {
        this.stageGroup.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // 8. Update lobbed seed projectiles (Thorn Bloom)
    for (let i = this.lobProjectiles.length - 1; i >= 0; i--) {
      const lp = this.lobProjectiles[i];
      lp.age += dt;
      const u = Math.min(1, lp.age / lp.duration);
      const curLane = THREE.MathUtils.lerp(lp.startLaneX, lp.targetLaneX, u);
      const curZ = THREE.MathUtils.lerp(lp.startZ, lp.targetZ, u);
      const arcY = THREE.MathUtils.lerp(lp.startRelY, 0.2, u) + 4 * u * (1 - u) * 3.8;
      lp.mesh.position.set(pathCenterX(curZ) + curLane, pathSurfaceY(curZ) + arcY, curZ);
      lp.warnRing.scale.setScalar(0.85 + Math.sin(this.elapsed * 16) * 0.15);

      if (u >= 1) {
        const landX = pathCenterX(lp.targetZ) + lp.targetLaneX;
        const landY = pathSurfaceY(lp.targetZ) + 0.3;
        this.spawnBurst(new THREE.Vector3(landX, landY, lp.targetZ), 0xff55aa, 10);
        if (
          Math.abs(this.playerLaneX - lp.targetLaneX) < 1.55 &&
          Math.abs(this.playerPos.z - lp.targetZ) < 1.55 &&
          this.playerPos.y < pathSurfaceY(lp.targetZ) + 1.25
        ) {
          this.damagePlayer(10, 'Hit Thorn Seed');
        }
        this.stageGroup.remove(lp.mesh);
        this.stageGroup.remove(lp.warnRing);
        this.lobProjectiles.splice(i, 1);
      }
    }

    // 9. Update dropped letters (any order, reveals ALL same letters, no penalty on already collected!)
    const playerCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.72, 0));
    for (let i = this.letterDrops.length - 1; i >= 0; i--) {
      const d = this.letterDrops[i];
      d.age += dt;
      d.mesh.rotation.y += dt * 2.0;
      d.mesh.position.y = d.baseY + Math.sin(d.age * 4) * 0.14;

      if (d.age > d.life || d.z > this.playerPos.z + 12) {
        this.stageGroup.remove(d.mesh);
        this.letterDrops.splice(i, 1);
        continue;
      }

      if (d.mesh.position.distanceTo(playerCenter) < 1.22) {
        this.stageGroup.remove(d.mesh);
        this.letterDrops.splice(i, 1);

        const isPartOfWord = this.requiredTiles.includes(d.char);
        const count = this.revealAllOfLetter(d.char);
        if (count > 0) {
          sfx.correct(this.getCollectedCount());
          this.spawnSealBeam(d.mesh.position);
          const mult = count > 1 ? ` (×${count})` : '';
          this.cb.onToast(`Collected "${d.char}"${mult} — Seal strengthened!`, 'good');
          this.emitHud();
          if (this.isAllCollected()) {
            this.enterBossTransition();
            return;
          }
        } else if (isPartOfWord) {
          this.cb.onToast(`"${d.char}" already collected`, 'good');
        } else {
          this.wrongCount += 1;
          this.enemyLevel += 1;
          sfx.wrong();
          this.applyEnemyStrengthVisuals();
          this.hp = Math.max(0, this.hp - 10);
          this.invulnTimer = 1.0;
          this.screenShake = 0.95;
          const burstPos = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));
          this.spawnBurst(burstPos, 0xff2644, 24);
          this.spawnBurst(burstPos, 0xff8547, 10);
          this.spawnCelebrationRing(
            new THREE.Vector3(this.playerPos.x, this.playerPos.y + 0.15, this.playerPos.z),
            0xff2644,
            5.4,
            false
          );
          this.spawnCelebrationRing(burstPos, 0xff5d6c, 3.8, true);
          if (this.cb.onWrongLetter) {
            this.cb.onWrongLetter({
              char: d.char,
              hpLoss: 10,
              enemyLevel: this.enemyLevel,
            });
          }
          this.cb.onToast(`Wrong letter "${d.char}"! -10 HP & Enemies Lv. ${this.enemyLevel}!`, 'bad');
          this.emitHud();
          if (this.hp <= 0) {
            this.active = false;
            this.cb.onGameOver('hp');
            return;
          }
        }
      }
    }

    // 10. Update Health Replenish drops (+30% HP)
    for (let i = this.healthDrops.length - 1; i >= 0; i--) {
      const h = this.healthDrops[i];
      h.age += dt;
      h.mesh.rotation.y += dt * 2.4;
      h.mesh.position.y = h.baseY + Math.sin(h.age * 4.5) * 0.16;

      if (h.age > h.life || h.z > this.playerPos.z + 12) {
        this.stageGroup.remove(h.mesh);
        this.healthDrops.splice(i, 1);
        continue;
      }

      if (h.mesh.position.distanceTo(playerCenter) < 1.22) {
        this.stageGroup.remove(h.mesh);
        this.healthDrops.splice(i, 1);
        const before = this.hp;
        this.hp = Math.min(MAX_HP, this.hp + Math.round(MAX_HP * 0.3));
        const gained = this.hp - before;
        sfx.heal();
        this.spawnBurst(h.mesh.position, 0x34e89e, 14);
        this.cb.onToast(
          gained > 0 ? `Health Replenished! (+${gained} HP)` : 'Health Full! (100/100 HP)',
          'good'
        );
        this.emitHud();
      }
    }

    // 11. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (!p.noGravity) p.vel.y += GRAVITY * 0.45 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.8));
      if (p.life <= 0) {
        this.stageGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // ==================== BOSS ARENA TRANSITION, FIGHT & SEALING FINALE ====================

  enterBossTransition() {
    if (this.phase !== 'runner') return;
    this.phase = 'boss_transition';
    this.bossTransitionTimer = 0;
    this.pointerShooting = false;
    this.keys = {};
    sfx.bossPortal();

    // Dissolve remaining runner enemies & hazards into magical sparkles
    for (const en of this.enemies) {
      this.spawnBurst(en.mesh.position, this.world.glowColor, 12);
      this.stageGroup.remove(en.mesh);
      this.stageGroup.remove(en.auraRing);
    }
    this.enemies = [];

    for (const b of this.playerBolts) this.stageGroup.remove(b.mesh);
    this.playerBolts = [];
    for (const b of this.enemyBolts) this.stageGroup.remove(b.mesh);
    this.enemyBolts = [];
    for (const sw of this.shockwaves) this.stageGroup.remove(sw.mesh);
    this.shockwaves = [];
    for (const lp of this.lobProjectiles) {
      this.stageGroup.remove(lp.mesh);
      this.stageGroup.remove(lp.warnRing);
    }
    this.lobProjectiles = [];
    for (const d of this.letterDrops) this.stageGroup.remove(d.mesh);
    this.letterDrops = [];
    for (const h of this.healthDrops) this.stageGroup.remove(h.mesh);
    this.healthDrops = [];

    // Dramatic realm portal rings & fireworks around the mage
    const pPos = this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0));
    this.spawnCelebrationFireworks(pPos, 28);
    this.spawnCelebrationRing(this.playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), this.world.glowColor, 7.2, false);
    this.spawnCelebrationRing(this.playerPos.clone().add(new THREE.Vector3(0, 2.2, -3.5)), 0xffd166, 8.2, true);

    const bossName = this.stage && this.stage.boss ? this.stage.boss.name : 'Realm Guardian';
    this.cb.onToast(`All Letters Collected! Entering Boss Arena: ${bossName}!`, 'good');
    this.emitHud();
  }

  updateBossTransition(dt) {
    this.bossTransitionTimer += dt;
    this.elapsed += dt;
    const t = this.bossTransitionTimer;

    // Mage levitates & raises wand into the portal glow
    const surfY = pathSurfaceY(this.playerPos.z) + 0.08;
    const lift = Math.sin(Math.min(1, t / 1.5) * Math.PI) * 1.4;
    this.player.position.set(this.playerPos.x, surfY + lift, this.playerPos.z);
    this.player.visible = true;
    this.leftArm.rotation.x = -2.1;
    this.rightArm.rotation.x = -2.2;
    this.wandCrystal.rotation.y += dt * 9.0;
    this.wandHalo.rotation.z += dt * 8.0;
    if (this.playerShadow) {
      this.playerShadow.visible = true;
      this.playerShadow.position.set(this.playerPos.x, surfY + 0.04, this.playerPos.z);
    }

    if (this.sealRing) {
      this.sealRing.rotation.z += dt * 4.0;
    }

    // Pull camera smoothly upward to preview the warp
    const camZ = this.playerPos.z + 9.0 + t * 2.5;
    this.camera.position.lerp(
      new THREE.Vector3(this.playerPos.x, surfY + 5.5 + t * 4.5, camZ),
      Math.min(1, dt * 4.5)
    );
    this.camera.lookAt(this.playerPos.x, surfY + 1.8, this.playerPos.z - 8);

    this.updateSharedEffects(dt);

    if (t >= 1.55) {
      this.enterBossArena();
    }
  }

  enterBossArena() {
    this.phase = 'boss_fight';
    this.keys = {};
    this.pointerShooting = false;
    this.invulnTimer = 0.6;
    this.shootCooldown = 0;

    // Clear runner chunks, traps & any previous boss arena objects cleanly
    for (const c of this.chunks) this.stageGroup.remove(c.group);
    this.chunks = [];
    for (const tr of this.traps) this.stageGroup.remove(tr.group);
    this.traps = [];
    for (const r of this.celebrationRings) this.stageGroup.remove(r.mesh);
    this.celebrationRings = [];
    for (const p of this.particles) this.stageGroup.remove(p.mesh);
    this.particles = [];
    for (const b of this.playerBolts) this.stageGroup.remove(b.mesh);
    this.playerBolts = [];
    for (const eb of this.bossBolts) this.stageGroup.remove(eb.mesh);
    this.bossBolts = [];
    for (const aoe of this.bossAoeZones) this.stageGroup.remove(aoe.group);
    this.bossAoeZones = [];
    for (const hc of this.healCarriers) this.stageGroup.remove(hc.mesh);
    this.healCarriers = [];
    for (const hd of this.arenaHealthDrops) this.stageGroup.remove(hd.mesh);
    this.arenaHealthDrops = [];
    for (const sr of this.bossSealRings) this.stageGroup.remove(sr.mesh);
    this.bossSealRings = [];
    if (this.bossStaggerRing) {
      this.stageGroup.remove(this.bossStaggerRing);
      this.bossStaggerRing = null;
    }
    if (this.boss) {
      this.stageGroup.remove(this.boss.mesh);
      this.stageGroup.remove(this.boss.auraRing);
      this.boss = null;
    }
    if (this.bossArenaGroup) {
      this.stageGroup.remove(this.bossArenaGroup);
      this.bossArenaGroup = null;
    }

    this.healCarrierTimer = 7.5 + Math.random() * 3.0;
    this.lastHudShotsAtDist = -1;

    // Build flat, grand enclosed Boss Arena centered at (0, 0, -1)
    this.buildBossArenaMesh();

    // Reposition sky & ambient particles cleanly around the Boss Arena
    if (this.skyGroup) {
      this.skyGroup.position.set(0, 0, -2);
    }
    for (const ap of this.ambientParticles) {
      ap.mesh.position.set(
        (Math.random() - 0.5) * 34,
        1.0 + Math.random() * 11,
        -18 + Math.random() * 32
      );
    }

    // Float 3D Seal Monument high in the upper-right sky backdrop, ready for sealing finale
    if (this.sealGroup) {
      this.sealGroup.position.set(14.5, 6.2, -14.5);
      this.sealGroup.scale.setScalar(0.85);
      this.sealGroup.rotation.set(0, -0.35, 0);
    }

    // Place player at bottom-center of the Boss Arena facing straight UP (-Z)
    this.playerPos.set(0, 0.08, 9.8);
    this.playerVel.set(0, 0, 0);
    this.grounded = true;
    this.wasGrounded = true;
    this.player.visible = true;
    this.player.position.copy(this.playerPos);
    this.player.rotation.set(0, 0, 0);
    this.mageBody.position.set(0, 0, 0);
    this.mageBody.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);

    // Spawn the Stage Boss (~3x width x ~2x height = ~6x regular enemy size)
    this.spawnStageBoss();

    // Frame the full Boss Arena from an elevated overhead angle
    this.camera.position.set(0, 22.8, 19.8);
    this.camera.lookAt(0, 0.5, -2.0);

    // Entrance burst at boss position
    this.spawnCelebrationFireworks(new THREE.Vector3(0, 2.4, BOSS_BASE_Z), 24);
    this.spawnCelebrationRing(new THREE.Vector3(0, 0.16, BOSS_BASE_Z), this.world.glowColor, 6.5, false);

    this.emitHud();
  }

  retryBossArena() {
    if (!this.stage) return;
    this.hp = MAX_HP;
    this.collectedMask = this.requiredTiles.map(() => true);
    this.active = true;
    this.celebrating = false;
    this.pendingClearPayload = null;
    this.screenShake = 0;
    this.enterBossArena();
    this.invulnTimer = 0.85;
    this.cb.onToast('Boss Arena Restarted — Full HP Restored!', 'good');
  }

  buildBossArenaMesh() {
    const arena = new THREE.Group();
    const fullW = ARENA_HALF_W * 2;
    const fullLen = ARENA_MAX_Z - ARENA_MIN_Z;
    const midZ = (ARENA_MIN_Z + ARENA_MAX_Z) / 2;

    // Massive floating base slab & under-hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(fullW + 1.2, 1.8, fullLen + 1.2), this.chunkMats.body);
    hull.position.set(0, -0.95, midZ);
    hull.receiveShadow = true;
    arena.add(hull);

    const under = new THREE.Mesh(new THREE.BoxGeometry(fullW * 0.78, 1.6, fullLen * 0.78), this.chunkMats.trim);
    under.position.set(0, -2.55, midZ);
    arena.add(under);

    // Top patterned arena tiles
    const floorBase = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.2, 0.16, fullLen + 0.2), this.chunkMats.stoneB);
    floorBase.position.set(0, -0.05, midZ);
    floorBase.receiveShadow = true;
    arena.add(floorBase);

    const cols = 10;
    const rows = 12;
    const stepX = fullW / cols;
    const stepZ = fullLen / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r + c) % 2 !== 0) continue;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(stepX * 0.9, 0.08, stepZ * 0.9),
          this.chunkMats.stoneA
        );
        tile.position.set(
          -ARENA_HALF_W + stepX * (c + 0.5),
          0.01,
          ARENA_MIN_Z + stepZ * (r + 0.5)
        );
        tile.receiveShadow = true;
        arena.add(tile);
      }
    }

    // Glowing arena boundary trim rails
    const railMat = this.chunkMats.glowAccent;
    const railH = 0.24;
    const northRail = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.8, railH, 0.45), railMat);
    northRail.position.set(0, 0.12, ARENA_MIN_Z - 0.1);
    const southRail = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.8, railH, 0.45), railMat);
    southRail.position.set(0, 0.12, ARENA_MAX_Z + 0.1);
    const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.45, railH, fullLen + 0.8), railMat);
    westRail.position.set(-ARENA_HALF_W - 0.1, 0.12, midZ);
    const eastRail = new THREE.Mesh(new THREE.BoxGeometry(0.45, railH, fullLen + 0.8), railMat);
    eastRail.position.set(ARENA_HALF_W + 0.1, 0.12, midZ);
    arena.add(northRail, southRail, westRail, eastRail);

    // Subtle glowing divider marking the Boss's upper sanctum (closest player approach line)
    const sanctumLine = new THREE.Mesh(
      new THREE.PlaneGeometry(fullW - 0.6, 0.18),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(this.world.glowColor).multiplyScalar(1.3),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    sanctumLine.rotation.x = -Math.PI / 2;
    sanctumLine.position.set(0, 0.06, ARENA_PLAYER_MIN_Z - 0.55);
    arena.add(sanctumLine);

    // Center sealing rune emblem inlaid subtly on the floor
    const centerEmblem = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.88, 36),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(this.world.glowColor),
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    centerEmblem.rotation.x = -Math.PI / 2;
    centerEmblem.position.set(0, 0.055, 2.4);
    arena.add(centerEmblem);

    // 6 ornate perimeter pillars framing the Boss Arena
    const pillarPositions = [
      [-ARENA_HALF_W - 0.5, ARENA_MIN_Z],
      [ARENA_HALF_W + 0.5, ARENA_MIN_Z],
      [-ARENA_HALF_W - 0.6, -1.5],
      [ARENA_HALF_W + 0.6, -1.5],
      [-ARENA_HALF_W - 0.5, ARENA_MAX_Z],
      [ARENA_HALF_W + 0.5, ARENA_MAX_Z],
    ];
    for (const [px, pz] of pillarPositions) {
      const pil = new THREE.Group();
      pil.position.set(px, 0, pz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.65, 3.6, 8), this.chunkMats.stoneB);
      col.position.y = 1.8;
      col.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.3), this.chunkMats.trim);
      cap.position.y = 3.7;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.chunkMats.glowAccent);
      gem.position.y = 4.55;
      pil.add(col, cap, gem);
      arena.add(pil);
    }

    this.bossArenaGroup = arena;
    this.stageGroup.add(arena);
  }

  spawnStageBoss() {
    const cfg = this.stage.boss;
    const g = new THREE.Group();
    const tex = this.getSpriteTexture(cfg.sprite);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide,
    });
    // ~3x regular enemy width (~6.4) x ~2x regular enemy height (~4.27) = ~6x regular enemy size
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.27), spriteMat);
    g.add(spriteMesh);

    const auraMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.world.glowColor).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 36), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.scale.set(3.0, 2.0, 1);
    auraRing.position.set(0, 0.08, BOSS_BASE_Z);
    this.stageGroup.add(auraRing);

    g.position.set(0, 2.3, BOSS_BASE_Z);
    this.stageGroup.add(g);

    this.boss = {
      cfg,
      mesh: g,
      spriteMesh,
      spriteMat,
      auraRing,
      auraMat,
      x: 0,
      y: 2.3,
      z: BOSS_BASE_Z,
      prevX: 0,
      hp: BOSS_MAX_HP,
      maxHp: BOSS_MAX_HP,
      age: 0,
      attackTimer: 1.5,
      consecutiveAoe: 0,
      flashTimer: 0,
      scaleBounce: 1.0,
    };
  }

  updateBossLocus(dt, channelingAoe = false) {
    const boss = this.boss;
    // Hold nearly stationary while channeling an AOE so the attack stays planted right on the boss
    boss.age += dt * (channelingAoe ? 0.06 : 1.0);
    boss.prevX = boss.x;
    const t = boss.age;
    const locus = boss.cfg.locus || 'figure8';

    if (locus === 'figure8') {
      boss.x = Math.sin(t * 1.12) * 6.8;
      boss.z = BOSS_BASE_Z + Math.sin(t * 2.24) * 1.45;
    } else if (locus === 'u_arc') {
      boss.x = Math.sin(t * 1.04) * 7.0;
      boss.z = BOSS_BASE_Z - 0.5 + Math.cos(t * 2.08) * 1.35;
    } else if (locus === 'ellipse') {
      boss.x = Math.cos(t * 1.08) * 6.8;
      boss.z = BOSS_BASE_Z + Math.sin(t * 1.08) * 1.45;
    } else if (locus === 'pendulum') {
      boss.x = Math.sin(t * 1.12) * 6.9;
      boss.z = BOSS_BASE_Z - 0.75 + Math.pow(Math.cos(t * 1.12), 2) * 1.85;
    } else {
      // serpentine
      boss.x = Math.sin(t * 0.98) * 7.0;
      boss.z = BOSS_BASE_Z + Math.sin(t * 2.94) * 1.25;
    }

    boss.y = 2.35 + Math.sin(this.elapsed * 2.4) * 0.22;
    boss.mesh.position.set(boss.x, boss.y, boss.z);
    boss.mesh.quaternion.copy(this.camera.quaternion);

    const vx = (boss.x - boss.prevX) / Math.max(0.001, dt);
    boss.spriteMesh.rotation.z = THREE.MathUtils.lerp(
      boss.spriteMesh.rotation.z,
      THREE.MathUtils.clamp(-vx * 0.018, -0.14, 0.14),
      Math.min(1, dt * 8)
    );
    boss.scaleBounce = THREE.MathUtils.lerp(boss.scaleBounce, 1.0, Math.min(1, dt * 11));
    const chargePulse = channelingAoe ? 1.0 + Math.sin(this.elapsed * 20) * 0.035 : 1.0;
    boss.spriteMesh.scale.set(boss.scaleBounce * chargePulse, (2.0 - boss.scaleBounce) * chargePulse, 1);

    boss.auraRing.position.set(boss.x, 0.08, boss.z);
    boss.auraRing.rotation.z += dt * (channelingAoe ? 2.6 : 0.8);

    if (boss.flashTimer > 0) {
      boss.flashTimer -= dt;
      boss.spriteMat.color.set(0xffe0c0);
    } else if (channelingAoe) {
      boss.spriteMat.color.set(0xfff0cc);
    } else {
      boss.spriteMat.color.set(0xffffff);
    }
  }

  triggerBossAttack() {
    const boss = this.boss;
    const cfg = boss.cfg;
    const dist = Math.hypot(this.playerPos.x - boss.x, this.playerPos.z - boss.z);
    const closeness = 1 - THREE.MathUtils.clamp((dist - BOSS_DIST_MIN) / (BOSS_DIST_MAX - BOSS_DIST_MIN), 0, 1);

    // AOE happens much more often when the player is close!
    const pAoe = boss.consecutiveAoe >= 2 ? 0.0 : THREE.MathUtils.lerp(0.18, 0.62, closeness);
    const r = Math.random();
    let choice = 'single';
    if (r < pAoe) {
      choice = 'aoe';
    } else if (r < pAoe + (1 - pAoe) * 0.5) {
      choice = 'single';
    } else {
      choice = 'wide';
    }

    if (choice === 'aoe') {
      boss.consecutiveAoe += 1;
      this.spawnBossAoe(cfg.aoe);
      const dur = THREE.MathUtils.clamp(cfg.aoe.telegraph || 1.4, 1.05, 1.5);
      boss.attackTimer = dur + 1.05 + Math.random() * 0.45;
    } else if (choice === 'single') {
      boss.consecutiveAoe = 0;
      this.fireBossSingleShot(cfg.single);
      boss.attackTimer = 1.65 + Math.random() * 0.45;
    } else {
      boss.consecutiveAoe = 0;
      this.fireBossWideShot(cfg.wide);
      boss.attackTimer = 2.0 + Math.random() * 0.55;
    }
  }

  spawnBossOrb(x, z, vx, vz, opts = {}) {
    const radius = opts.size || 0.34;
    const col = new THREE.Color(opts.color || this.world.glowColor).multiplyScalar(1.45);
    const geo = opts.lance
      ? new THREE.ConeGeometry(radius * 0.72, radius * 2.6, 8)
      : new THREE.SphereGeometry(radius, 10, 10);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    mesh.position.set(x, 0.85, z);
    if (opts.lance) {
      mesh.rotation.x = Math.PI / 2;
      mesh.rotation.z = -Math.atan2(vx, vz);
    }
    this.stageGroup.add(mesh);

    this.bossBolts.push({
      mesh,
      x,
      z,
      vx,
      vz,
      radius,
      damage: opts.damage || 10,
      life: opts.life || 3.4,
      label: opts.label || 'Boss Magic',
    });
  }

  fireBossSingleShot(singleCfg) {
    const boss = this.boss;
    const sx = boss.x;
    const sz = boss.z + 1.3;
    const dx = this.playerPos.x - sx;
    const dz = Math.max(1.5, this.playerPos.z - sz);
    const len = Math.hypot(dx, dz) || 1;
    const spd = singleCfg.speed || 15.2;

    sfx.lob();
    this.spawnBossOrb(sx, sz, (dx / len) * spd, (dz / len) * spd, {
      size: singleCfg.size || 0.38,
      color: singleCfg.color,
      lance: singleCfg.style === 'lance',
      damage: 12,
      label: singleCfg.name,
    });
  }

  fireBossWideShot(wideCfg) {
    const boss = this.boss;
    const sx = boss.x;
    const sz = boss.z + 1.25;
    const spd = wideCfg.speed || 12.0;
    const pat = wideCfg.pattern || 'fan5';
    const col = wideCfg.color;
    const label = wideCfg.name;

    sfx.shockwave();

    const aimAngle = Math.atan2(this.playerPos.x - sx, Math.max(2.0, this.playerPos.z - sz));

    const fireFan = (count, totalSpreadRad, originX = sx, baseAng = aimAngle * 0.45) => {
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0 : i / (count - 1) - 0.5;
        const ang = baseAng + u * totalSpreadRad;
        this.spawnBossOrb(originX, sz, Math.sin(ang) * spd, Math.cos(ang) * spd, {
          size: 0.31,
          color: col,
          damage: 10,
          label,
        });
      }
    };

    if (pat === 'fan5') {
      fireFan(5, 1.15);
    } else if (pat === 'fan7') {
      fireFan(7, 1.48, sx, 0);
    } else if (pat === 'fan8') {
      fireFan(8, 1.58, sx, 0);
    } else if (pat === 'twin_row') {
      for (const side of [-1, 1]) {
        for (let k = -1; k <= 1; k++) {
          const ox = THREE.MathUtils.clamp(sx + side * 2.5 + k * 0.9, -ARENA_HALF_W + 0.8, ARENA_HALF_W - 0.8);
          this.spawnBossOrb(ox, sz, side * 1.4 + k * 0.8, spd, { size: 0.3, color: col, damage: 10, label });
        }
      }
    } else if (pat === 'curtain6') {
      const gapIdx = Math.floor(Math.random() * 5);
      for (let i = 0; i < 6; i++) {
        const xPos = -8.6 + (i / 5) * 17.2 + (i > gapIdx ? 0.6 : -0.6);
        this.spawnBossOrb(THREE.MathUtils.clamp(xPos, -9.8, 9.8), sz, 0, spd * 0.92, {
          size: 0.32,
          color: col,
          damage: 10,
          label,
        });
      }
    } else if (pat === 'crescent4' || pat === 'crescent5' || pat === 'crescent6') {
      const count = pat === 'crescent4' ? 4 : pat === 'crescent6' ? 6 : 5;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1) - 0.5;
        const ang = u * 1.3;
        const curveBoost = 1 + (0.25 - u * u) * 0.35;
        this.spawnBossOrb(sx + u * 3.8, sz, Math.sin(ang) * spd, Math.cos(ang) * spd * curveBoost, {
          size: 0.32,
          color: col,
          damage: 10,
          label,
        });
      }
    } else if (pat === 'twin_fan6') {
      fireFan(3, 0.72, sx - 2.1, -0.22);
      fireFan(3, 0.72, sx + 2.1, 0.22);
    } else if (pat === 'cross_fan6') {
      fireFan(3, 0.68, sx - 2.4, 0.28);
      fireFan(3, 0.68, sx + 2.4, -0.28);
    } else if (pat === 'scatter5') {
      const angles = [-0.66, -0.28, 0.06, 0.38, 0.72];
      for (let i = 0; i < angles.length; i++) {
        const ang = angles[i] + (Math.random() - 0.5) * 0.14;
        const s = spd * (0.9 + (i % 2) * 0.2);
        this.spawnBossOrb(sx, sz, Math.sin(ang) * s, Math.cos(ang) * s, {
          size: 0.32,
          color: col,
          damage: 10,
          label,
        });
      }
    } else {
      fireFan(5, 1.2);
    }
  }

  buildAoePolygonPoints(shape, originX, originZ, angle) {
    const makeRegPoly = (cx, cz, sides, radius, rotOffset = 0) => {
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = rotOffset + (i / sides) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
      }
      return pts;
    };

    if (shape === 'wedge_acute' || shape === 'wedge_iso' || shape === 'wedge_obtuse') {
      const halfAng = shape === 'wedge_acute' ? 0.36 : shape === 'wedge_iso' ? 0.52 : 0.95;
      const range = shape === 'wedge_acute' ? 20.5 : shape === 'wedge_iso' ? 17.5 : 12.8;
      const dir = shape === 'wedge_obtuse' ? angle * 0.35 : angle;
      const pts = [[originX, originZ]];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const a = dir - halfAng + (i / steps) * halfAng * 2;
        pts.push([originX + Math.sin(a) * range, originZ + Math.cos(a) * range]);
      }
      return pts;
    }
    if (shape === 'v_corridor') {
      const hw = 2.75;
      return [
        [originX - hw, originZ],
        [originX + hw, originZ],
        [originX + hw, ARENA_MAX_Z],
        [originX - hw, ARENA_MAX_Z],
      ];
    }
    if (shape === 'h_band') {
      return [
        [-ARENA_HALF_W, originZ - 1.2],
        [ARENA_HALF_W, originZ - 1.2],
        [ARENA_HALF_W, originZ + 10.6],
        [-ARENA_HALF_W, originZ + 10.6],
      ];
    }
    if (shape === 'triangle_eq') {
      return makeRegPoly(originX, originZ, 3, 10.8, Math.PI / 2);
    }
    if (shape === 'triangle_skew') {
      return [
        [originX - 8.6, originZ - 2.4],
        [originX + 9.2, originZ + 1.0],
        [originX - 1.4, originZ + 11.2],
      ];
    }
    if (shape === 'rhombus') {
      const cz = originZ + 1.0;
      return [
        [originX, cz - 9.8],
        [originX + 9.6, cz],
        [originX, cz + 9.8],
        [originX - 9.6, cz],
      ];
    }
    if (shape === 'rect') {
      return [
        [originX - 8.4, originZ - 2.2],
        [originX + 8.4, originZ - 2.2],
        [originX + 8.4, originZ + 10.4],
        [originX - 8.4, originZ + 10.4],
      ];
    }
    if (shape === 'square') {
      return [
        [originX - 7.4, originZ - 5.2],
        [originX + 7.4, originZ - 5.2],
        [originX + 7.4, originZ + 9.6],
        [originX - 7.4, originZ + 9.6],
      ];
    }
    if (shape === 'pentagon') return makeRegPoly(originX, originZ + 0.6, 5, 10.2, Math.PI / 2);
    if (shape === 'hexagon') return makeRegPoly(originX, originZ + 0.6, 6, 10.2, Math.PI / 6);
    if (shape === 'octagon') return makeRegPoly(originX, originZ + 0.6, 8, 10.2, Math.PI / 8);
    if (shape === 'star_concave') {
      const pts = [];
      const cz = originZ + 0.8;
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 11.2 : 5.0;
        pts.push([originX + Math.cos(a) * r, cz + Math.sin(a) * r]);
      }
      return pts;
    }
    if (shape === 'cross_quad') {
      const w = 2.1;
      const l = 11.8;
      const cz = originZ + 1.0;
      return [
        [originX - w, cz - l],
        [originX + w, cz - l],
        [originX + w, cz - w],
        [originX + l, cz - w],
        [originX + l, cz + w],
        [originX + w, cz + w],
        [originX + w, cz + l],
        [originX - w, cz + l],
        [originX - w, cz + w],
        [originX - l, cz + w],
        [originX - l, cz - w],
        [originX - w, cz - w],
      ];
    }
    if (shape === 'horseshoe') {
      // >180° reflex arc ring centered right on the boss
      const innerR = 3.8;
      const outerR = 10.4;
      const cz = originZ + 0.8;
      const startA = Math.PI * 0.5 + 0.65;
      const endA = Math.PI * 2.5 - 0.65;
      const segs = 24;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = startA + (i / segs) * (endA - startA);
        pts.push([originX + Math.cos(a) * outerR, cz + Math.sin(a) * outerR]);
      }
      for (let i = segs; i >= 0; i--) {
        const a = startA + (i / segs) * (endA - startA);
        pts.push([originX + Math.cos(a) * innerR, cz + Math.sin(a) * innerR]);
      }
      return pts;
    }
    // default: 'circle'
    return makeRegPoly(originX, originZ + 0.6, 32, 10.2, 0);
  }

  spawnBossAoe(aoeCfg) {
    const boss = this.boss;
    const shape = aoeCfg.shape || 'circle';
    // Strictly enforce telegraph duration between 1.0s and 1.5s (around 1.25s-1.5s)
    const duration = THREE.MathUtils.clamp(aoeCfg.telegraph || 1.4, 1.05, 1.5);
    const colHex = aoeCfg.color || this.world.glowColor;

    // EVERY boss AOE originates directly from the boss's position!
    const originX = boss.x;
    const originZ = boss.z + 0.8;
    const aimAngle = THREE.MathUtils.clamp(
      Math.atan2(this.playerPos.x - originX, Math.max(2.5, this.playerPos.z - originZ)),
      -0.55,
      0.55
    );

    const rawPts = this.buildAoePolygonPoints(shape, originX, originZ, aimAngle);
    const pts = clipPolygonToRect(
      rawPts,
      -ARENA_HALF_W + 0.25,
      ARENA_HALF_W - 0.25,
      ARENA_MIN_Z + 0.25,
      ARENA_MAX_Z - 0.25
    );

    // Anchor geometry directly at (originX, originZ) so chargeFill expands outward FROM THE BOSS!
    const threeShape = new THREE.Shape();
    pts.forEach(([px, pz], idx) => {
      // Shape is in XY, rotated -PI/2 around X so Y -> -Z
      const lx = px - originX;
      const ly = -(pz - originZ);
      if (idx === 0) threeShape.moveTo(lx, ly);
      else threeShape.lineTo(lx, ly);
    });
    threeShape.closePath();

    const fillGeo = new THREE.ShapeGeometry(threeShape);
    const baseFillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colHex).multiplyScalar(1.15),
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const baseFill = new THREE.Mesh(fillGeo, baseFillMat);
    baseFill.rotation.x = -Math.PI / 2;
    baseFill.position.set(originX, 0.08, originZ);

    const chargeFillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.9, 0.55, 0.35),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const chargeFill = new THREE.Mesh(fillGeo, chargeFillMat);
    chargeFill.rotation.x = -Math.PI / 2;
    chargeFill.position.set(originX, 0.1, originZ);
    chargeFill.scale.set(0.05, 0.05, 1);

    const borderVerts = pts.map(([px, pz]) => new THREE.Vector3(px - originX, 0.12, pz - originZ));
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderVerts);
    const borderMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(colHex).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const borderLoop = new THREE.LineLoop(borderGeo, borderMat);
    borderLoop.position.set(originX, 0, originZ);

    const group = new THREE.Group();
    group.add(baseFill, chargeFill, borderLoop);
    this.stageGroup.add(group);

    sfx.aoeWarn();

    this.bossAoeZones.push({
      group,
      baseFill,
      baseFillMat,
      chargeFill,
      chargeFillMat,
      borderMat,
      pts,
      originX,
      originZ,
      colorHex: colHex,
      name: aoeCfg.name || 'Boss AOE',
      age: 0,
      duration,
      detonated: false,
      flashAge: 0,
    });
  }

  spawnHealCarrier() {
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? -ARENA_HALF_W - 1.4 : ARENA_HALF_W + 1.4;
    const vx = (fromLeft ? 1 : -1) * (3.7 + Math.random() * 0.9);
    const z = -5.0 + Math.random() * 3.4;

    const g = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.38, 1.85, 1.15),
      toneMapped: false,
    });
    const wingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.8, 1.75, 0.7),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), coreMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 8, 22), wingMat);
    halo.rotation.x = Math.PI / 2;

    const leftWing = new THREE.Mesh(new THREE.CircleGeometry(0.48, 6), wingMat);
    leftWing.position.set(-0.78, 0.12, 0);
    leftWing.scale.set(1.25, 0.65, 1);

    const rightWing = new THREE.Mesh(new THREE.CircleGeometry(0.48, 6), wingMat);
    rightWing.position.set(0.78, 0.12, 0);
    rightWing.scale.set(1.25, 0.65, 1);

    // Friendly glowing "+" sign on top so player recognizes it as non-harmful heal carrier
    const plusV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), wingMat);
    const plusH = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.18), wingMat);
    plusV.position.y = 0.86;
    plusH.position.y = 0.86;

    g.add(core, halo, leftWing, rightWing, plusV, plusH);
    g.position.set(x, 1.35, z);
    this.stageGroup.add(g);

    this.healCarriers.push({
      mesh: g,
      leftWing,
      rightWing,
      x,
      z,
      vx,
      age: 0,
    });
  }

  spawnArenaHealthDrop(x, z) {
    const g = new THREE.Group();
    const healMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 1.65, 0.95),
      toneMapped: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.6, 1.5),
      toneMapped: false,
    });

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.96, 0.34), healMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.34), healMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.065, 8, 20), ringMat);
    g.add(vBar, hBar, ring);

    const clampedX = THREE.MathUtils.clamp(x, -ARENA_PLAYER_MAX_X + 0.6, ARENA_PLAYER_MAX_X - 0.6);
    g.position.set(clampedX, 0.95, z);
    this.stageGroup.add(g);

    this.arenaHealthDrops.push({
      mesh: g,
      x: clampedX,
      z,
      age: 0,
      restTimer: 0,
    });
  }

  updateSharedEffects(dt) {
    // Expand & fade celebration rings
    for (let i = this.celebrationRings.length - 1; i >= 0; i--) {
      const r = this.celebrationRings[i];
      r.scale += r.speed * dt;
      r.mesh.scale.setScalar(r.scale);
      r.mat.opacity = Math.max(0, 1 - r.scale / r.maxScale);
      if (r.scale >= r.maxScale) {
        this.stageGroup.remove(r.mesh);
        this.celebrationRings.splice(i, 1);
      }
    }

    // Ambient particles
    for (const ap of this.ambientParticles) {
      ap.mesh.position.y += ap.speedY * dt * 0.45;
      if (ap.mesh.position.y < -1) ap.mesh.position.y = 11.5;
      if (ap.mesh.position.y > 13) ap.mesh.position.y = 0.5;
      ap.mesh.rotation.y += dt * 1.5;
    }

    // Spark particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (!p.noGravity) p.vel.y += GRAVITY * 0.4 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.7));
      if (p.life <= 0) {
        this.stageGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  updateBossFight(dt) {
    this.elapsed += dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.castAnimTimer > 0) this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.2);

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.player.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
    } else {
      this.player.visible = true;
    }

    // Allow holding J / F / Left-Click for continuous upward shooting
    if (
      (this.keys['KeyJ'] || this.keys['KeyF'] || this.pointerShooting) &&
      this.shootCooldown <= 0
    ) {
      this.triggerShoot();
    }

    // 1. 2D Boss Arena Movement (Up/Down/Left/Right, NO Jump, ALWAYS facing Up -Z!)
    let mx = 0;
    let mz = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) mz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) mz += 1;

    const moving = mx !== 0 || mz !== 0;
    if (mx !== 0 && mz !== 0) {
      const inv = 1 / Math.SQRT2;
      mx *= inv;
      mz *= inv;
    }

    this.playerPos.x = THREE.MathUtils.clamp(
      this.playerPos.x + mx * ARENA_MOVE_SPEED * dt,
      -ARENA_PLAYER_MAX_X,
      ARENA_PLAYER_MAX_X
    );
    this.playerPos.z = THREE.MathUtils.clamp(
      this.playerPos.z + mz * ARENA_MOVE_SPEED * dt,
      ARENA_PLAYER_MIN_Z,
      ARENA_PLAYER_MAX_Z
    );
    this.playerPos.y = 0.08;
    this.grounded = true;

    // Always face straight UP (-Z) toward the boss!
    this.player.position.copy(this.playerPos);
    this.player.rotation.set(0, 0, 0);

    this.strafeLean = THREE.MathUtils.lerp(this.strafeLean, -mx * 0.14, Math.min(1, dt * 10));
    this.mageBody.rotation.z = this.strafeLean;
    this.headGroup.rotation.z = this.strafeLean * 0.4;

    if (moving) {
      const swing = Math.sin(this.elapsed * 14) * 0.48;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.6;
      this.mageBody.position.y = Math.abs(Math.cos(this.elapsed * 14)) * 0.04;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x *= 0.82;
      this.mageBody.position.y = Math.sin(this.elapsed * 3.5) * 0.02;
    }

    const castPulse = this.castAnimTimer > 0 ? Math.sin((this.castAnimTimer / 0.22) * Math.PI) : 0;
    this.rightArm.rotation.x = -0.15 - castPulse * 0.52;
    this.rightArm.rotation.z = 0;
    this.wandCrystal.rotation.y += dt * (2.6 + castPulse * 10);
    this.wandCrystal.scale.set(0.75 + castPulse * 0.25, 2.0 + castPulse * 0.45, 0.75 + castPulse * 0.25);
    this.wandHalo.rotation.z += dt * (3.0 + castPulse * 12);
    this.wandHalo.scale.setScalar(1.0 + castPulse * 0.4);
    this.cape.rotation.x = -0.22 - Math.sin(this.elapsed * 10) * 0.07;
    this.hoodTip.rotation.x = -0.14 - Math.sin(this.elapsed * 11) * 0.05;
    this.beltTail.rotation.x = -0.42 - Math.sin(this.elapsed * 12) * 0.12;

    if (this.playerShadow) {
      this.playerShadow.visible = true;
      this.playerShadow.position.set(this.playerPos.x, 0.11, this.playerPos.z);
      this.playerShadow.scale.setScalar(1.0);
    }

    // 2. Smooth elevated overhead arena camera + screen shake
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const camTarget = new THREE.Vector3(
      this.playerPos.x * 0.16 + shakeX,
      22.8 + shakeY,
      19.8
    );
    this.camera.position.lerp(camTarget, Math.min(1, dt * 6.5));
    this.camera.lookAt(this.playerPos.x * 0.08, 0.5, -2.0);

    // Keep lighting crisp over the arena
    this.dirLight.position.set(-16, 32, 16);
    this.dirLight.target.position.set(0, 0, -2);
    this.rimLight.position.set(16, 14, -22);
    this.rimLight.target.position.set(0, 0, -4);

    if (this.sealGroup) {
      this.sealGroup.position.y = 6.2 + Math.sin(this.elapsed * 1.8) * 0.28;
      if (this.sealRing) this.sealRing.rotation.z += dt * 0.9;
    }

    // 3. Boss locus & attack AI
    if (this.boss) {
      const activeTelegraph = this.bossAoeZones.some((z) => !z.detonated);
      this.updateBossLocus(dt, activeTelegraph);

      if (!activeTelegraph) {
        this.boss.attackTimer -= dt;
        if (this.boss.attackTimer <= 0) {
          this.triggerBossAttack();
        }
      }
    }

    // 4. Occasional horizontal non-harmful Heal Carrier (left->right or right->left)
    this.healCarrierTimer -= dt;
    if (this.healCarrierTimer <= 0 && this.healCarriers.length === 0) {
      this.spawnHealCarrier();
      this.healCarrierTimer = 10.5 + Math.random() * 3.5;
    }

    for (let i = this.healCarriers.length - 1; i >= 0; i--) {
      const hc = this.healCarriers[i];
      hc.age += dt;
      hc.x += hc.vx * dt;
      hc.mesh.position.set(hc.x, 1.35 + Math.sin(hc.age * 5.2) * 0.22, hc.z);
      const flap = Math.sin(hc.age * 16) * 0.45;
      hc.leftWing.rotation.z = flap;
      hc.rightWing.rotation.z = -flap;

      if (Math.abs(hc.x) > ARENA_HALF_W + 2.6) {
        this.stageGroup.remove(hc.mesh);
        this.healCarriers.splice(i, 1);
      }
    }

    // 5. Update player upward bolts (hit Heal Carriers or Boss!)
    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const b = this.playerBolts[i];
      b.z -= b.speedZ * dt;
      b.life -= dt;
      b.mesh.position.set(b.x, b.y, b.z);
      let hit = false;

      // Check friendly Heal Carriers first
      for (let h = this.healCarriers.length - 1; h >= 0; h--) {
        const hc = this.healCarriers[h];
        if (Math.abs(b.x - hc.x) < 1.2 && Math.abs(b.z - hc.z) < 1.2) {
          hit = true;
          sfx.correct(3);
          this.spawnBurst(hc.mesh.position, 0x34e89e, 14);
          this.spawnArenaHealthDrop(hc.x, hc.z);
          this.cb.onToast('Heal Spirit Hit! Catch the falling +30% HP crystal!', 'good');
          this.stageGroup.remove(hc.mesh);
          this.healCarriers.splice(h, 1);
          break;
        }
      }

      // Check Boss hit with linear distance-scaled damage (8 hits close ↔ 20 hits bottom)
      if (!hit && this.boss) {
        if (Math.abs(b.x - this.boss.x) < 2.95 && Math.abs(b.z - this.boss.z) < 2.15) {
          hit = true;
          const dmg = THREE.MathUtils.lerp(12.5, 5.0, b.distU);
          this.boss.hp = Math.max(0, this.boss.hp - dmg);
          if (this.boss.hp <= 0.001) this.boss.hp = 0;
          this.boss.flashTimer = 0.1;
          this.boss.scaleBounce = 1.12;
          sfx.bossHit();
          this.spawnBurst(new THREE.Vector3(b.x, 1.8, this.boss.z + 0.8), 0x66f0ff, 8);
          this.emitHud();

          if (this.boss.hp <= 0) {
            this.stageGroup.remove(b.mesh);
            this.playerBolts.splice(i, 1);
            this.enterBossSealPrompt();
            return;
          }
        }
      }

      if (hit || b.life <= 0 || b.z < ARENA_MIN_Z - 3.5) {
        this.stageGroup.remove(b.mesh);
        this.playerBolts.splice(i, 1);
      }
    }

    // 6. Update Boss projectiles (Single & Wide shots)
    for (let i = this.bossBolts.length - 1; i >= 0; i--) {
      const eb = this.bossBolts[i];
      eb.life -= dt;
      eb.x += eb.vx * dt;
      eb.z += eb.vz * dt;
      eb.mesh.position.set(eb.x, 0.85, eb.z);

      if (Math.hypot(eb.x - this.playerPos.x, eb.z - this.playerPos.z) < 0.72 + eb.radius * 0.65) {
        this.damagePlayer(eb.damage, `Hit by ${eb.label}`);
        this.stageGroup.remove(eb.mesh);
        this.bossBolts.splice(i, 1);
        if (!this.active) return;
        continue;
      }

      if (
        eb.life <= 0 ||
        Math.abs(eb.x) > ARENA_HALF_W + 2.5 ||
        eb.z > ARENA_MAX_Z + 2.5 ||
        eb.z < ARENA_MIN_Z - 2.5
      ) {
        this.stageGroup.remove(eb.mesh);
        this.bossBolts.splice(i, 1);
      }
    }

    // 7. Update Telegraphed Boss AOE Zones (1.0s–1.5s telegraph -> detonation)
    for (let i = this.bossAoeZones.length - 1; i >= 0; i--) {
      const aoe = this.bossAoeZones[i];
      if (!aoe.detonated) {
        aoe.age += dt;
        const u = Math.min(1, aoe.age / aoe.duration);
        aoe.chargeFill.scale.set(0.05 + u * 0.95, 0.05 + u * 0.95, 1);
        const urgentPulse = u > 0.72 ? Math.sin(this.elapsed * 32) * 0.22 : Math.sin(this.elapsed * 12) * 0.08;
        aoe.chargeFillMat.opacity = 0.28 + u * 0.34 + urgentPulse;
        aoe.baseFillMat.opacity = 0.16 + u * 0.14;

        if (aoe.age >= aoe.duration) {
          aoe.detonated = true;
          aoe.flashAge = 0;
          sfx.aoeBoom();
          this.screenShake = Math.max(this.screenShake, 0.34);

          // Visual detonation flash & burst particles radiating from the boss
          aoe.chargeFill.scale.set(1, 1, 1);
          aoe.chargeFillMat.color.setRGB(2.0, 1.85, 1.1);
          aoe.chargeFillMat.opacity = 0.92;
          aoe.baseFillMat.opacity = 0.72;
          this.spawnBurst(new THREE.Vector3(aoe.originX, 0.8, aoe.originZ + 2.5), aoe.colorHex, 20);
          this.spawnCelebrationRing(new THREE.Vector3(aoe.originX, 0.25, aoe.originZ + 2.5), aoe.colorHex, 6.2, false);

          // Exact geometric containment check against player position
          if (pointInPolygon2D(this.playerPos.x, this.playerPos.z, aoe.pts)) {
            this.damagePlayer(18, `Hit by ${aoe.name}`);
            if (!this.active) return;
          }
        }
      } else {
        aoe.flashAge += dt;
        const fade = Math.max(0, 1 - aoe.flashAge / 0.36);
        aoe.chargeFillMat.opacity = fade * 0.85;
        aoe.baseFillMat.opacity = fade * 0.5;
        aoe.borderMat.opacity = fade;
        if (aoe.flashAge >= 0.36) {
          this.stageGroup.remove(aoe.group);
          this.bossAoeZones.splice(i, 1);
        }
      }
    }

    // 8. Update Falling Arena Health Drops (+30% HP, player picks them up!)
    for (let i = this.arenaHealthDrops.length - 1; i >= 0; i--) {
      const hd = this.arenaHealthDrops[i];
      hd.age += dt;
      if (hd.z < ARENA_PLAYER_MAX_Z - 0.8) {
        hd.z += 4.6 * dt;
      } else {
        hd.restTimer += dt;
      }
      hd.mesh.rotation.y += dt * 2.8;
      hd.mesh.position.set(hd.x, 0.95 + Math.sin(hd.age * 5.0) * 0.16, hd.z);

      if (Math.hypot(this.playerPos.x - hd.x, this.playerPos.z - hd.z) < 1.55) {
        this.stageGroup.remove(hd.mesh);
        this.arenaHealthDrops.splice(i, 1);
        const before = this.hp;
        this.hp = Math.min(MAX_HP, this.hp + Math.round(MAX_HP * 0.3));
        const gained = this.hp - before;
        sfx.heal();
        this.spawnBurst(new THREE.Vector3(hd.x, 1.0, hd.z), 0x34e89e, 16);
        this.cb.onToast(
          gained > 0 ? `Health Replenished! (+${gained} HP)` : 'Health Full! (100/100 HP)',
          'good'
        );
        this.emitHud();
        continue;
      }

      if (hd.restTimer > 4.2 || hd.age > 14) {
        this.stageGroup.remove(hd.mesh);
        this.arenaHealthDrops.splice(i, 1);
      }
    }

    this.updateSharedEffects(dt);
  }

  enterBossSealPrompt() {
    this.phase = 'boss_seal_prompt';
    this.keys = {};
    this.pointerShooting = false;
    sfx.bossStagger();

    // Clear all active boss projectiles, AOEs, player bolts, and carriers
    for (const b of this.playerBolts) this.stageGroup.remove(b.mesh);
    this.playerBolts = [];
    for (const eb of this.bossBolts) this.stageGroup.remove(eb.mesh);
    this.bossBolts = [];
    for (const aoe of this.bossAoeZones) this.stageGroup.remove(aoe.group);
    this.bossAoeZones = [];
    for (const hc of this.healCarriers) this.stageGroup.remove(hc.mesh);
    this.healCarriers = [];
    for (const hd of this.arenaHealthDrops) this.stageGroup.remove(hd.mesh);
    this.arenaHealthDrops = [];

    // Spawn a glowing containment ring around the staggered boss
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.9, 1.65, 0.5),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    this.bossStaggerRing = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.6, 40), ringMat);
    this.bossStaggerRing.rotation.x = -Math.PI / 2;
    this.bossStaggerRing.position.set(0, 0.14, -8.6);
    this.stageGroup.add(this.bossStaggerRing);

    this.spawnCelebrationFireworks(new THREE.Vector3(this.boss.x, 2.2, this.boss.z), 26);
    this.cb.onToast('Boss Weakened! Type the Geometry Seal name to seal it!', 'good');
    this.emitHud();
  }

  updateBossSealPrompt(dt) {
    this.elapsed += dt;
    this.player.visible = true;
    this.player.rotation.set(0, 0, 0);
    this.leftLeg.rotation.x *= 0.85;
    this.rightLeg.rotation.x *= 0.85;
    this.leftArm.rotation.x = -0.35;
    this.rightArm.rotation.x = -1.15;
    this.wandCrystal.rotation.y += dt * 4.5;
    this.wandHalo.rotation.z += dt * 4.0;

    if (this.boss) {
      // Smoothly pull staggered boss to top-center altar trembling
      this.boss.x = THREE.MathUtils.lerp(this.boss.x, 0, Math.min(1, dt * 4.5));
      this.boss.z = THREE.MathUtils.lerp(this.boss.z, -8.6, Math.min(1, dt * 4.5));
      const tremorX = Math.sin(this.elapsed * 38) * 0.12;
      this.boss.mesh.position.set(this.boss.x + tremorX, 2.2 + Math.sin(this.elapsed * 5) * 0.12, this.boss.z);
      this.boss.mesh.quaternion.copy(this.camera.quaternion);
      this.boss.spriteMesh.rotation.z = Math.sin(this.elapsed * 18) * 0.05;
      this.boss.spriteMesh.scale.set(1, 1, 1);
      this.boss.spriteMat.color.set(0xffe9b5);
      this.boss.auraRing.position.set(this.boss.x, 0.08, this.boss.z);
    }

    if (this.bossStaggerRing) {
      this.bossStaggerRing.rotation.z += dt * 2.2;
      const pulse = 1 + Math.sin(this.elapsed * 6) * 0.06;
      this.bossStaggerRing.scale.setScalar(pulse);
    }

    if (this.sealGroup) {
      this.sealGroup.position.lerp(new THREE.Vector3(9.8, 5.2, -12.0), Math.min(1, dt * 3.0));
      if (this.sealRing) this.sealRing.rotation.z += dt * 2.5;
    }

    this.camera.position.lerp(new THREE.Vector3(0, 21.5, 19.2), Math.min(1, dt * 4.0));
    this.camera.lookAt(0, 0.8, -3.5);
    this.updateSharedEffects(dt);
  }

  submitBossSealAnswer(rawInput) {
    if (this.phase !== 'boss_seal_prompt' || !this.stage) return { ok: false, empty: false };
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) {
      sfx.wrong();
      return { ok: false, empty: true };
    }
    const typed = normalizeSealTerm(trimmed);
    const expected = normalizeSealTerm(this.stage.target);
    const matches =
      typed === expected ||
      (this.stage.id === '5.5' && typed === 'equiangular pentagon');
    if (matches) {
      this.startBossSealingFinale();
      return { ok: true, empty: false };
    }
    sfx.wrong();
    return { ok: false, empty: false };
  }

  startBossSealingFinale() {
    this.phase = 'boss_sealing_anim';
    this.active = false;
    this.bossSealingTimer = 0;
    this.bossSealingBurstDone = false;
    this.pendingClearPayload = {
      stage: this.stage,
      hp: this.hp,
      wrongCount: this.wrongCount,
      hintsUsed: this.hintsUsed,
      enemyLevel: this.enemyLevel,
    };

    sfx.bossSeal();
    setTimeout(() => sfx.clear(), 550);

    // Spawn 3 glowing geometric rune rings that lock around the boss
    const ringColors = [0xffd166, 0x34e89e, this.world.glowColor];
    this.bossSealRings = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(ringColors[i]).multiplyScalar(1.75),
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(3.8 - i * 0.65, 0.14, 10, i === 1 ? 6 : 36), mat);
      rMesh.position.set(0, 2.4, -8.6);
      this.stageGroup.add(rMesh);
      this.bossSealRings.push({ mesh: rMesh, mat, idx: i });
    }

    if (this.sealRing) {
      this.sealRing.material.color.setRGB(1.95, 1.8, 0.55);
    }

    this.spawnSealBeam(this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)));
    this.spawnCelebrationRing(new THREE.Vector3(0, 0.25, -8.6), 0xffd166, 9.0, false);
    this.cb.onToast(`"${this.stage.target.toUpperCase()}" — Boss Sealed!`, 'good');
    this.emitHud();
  }

  updateBossSealingFinale(dt) {
    this.bossSealingTimer += dt;
    this.elapsed += dt;
    const t = this.bossSealingTimer;

    // Swoop 3D Seal Monument directly above the boss altar
    if (this.sealGroup) {
      this.sealGroup.position.lerp(new THREE.Vector3(0, 3.6, -8.6), Math.min(1, dt * 5.2));
      this.sealGroup.rotation.y = THREE.MathUtils.lerp(this.sealGroup.rotation.y, 0, Math.min(1, dt * 5.0));
      this.sealGroup.scale.setScalar(THREE.MathUtils.lerp(this.sealGroup.scale.x, 1.15, Math.min(1, dt * 4.0)));
      if (this.sealRing) {
        this.sealRing.rotation.z += dt * 5.5;
      }
    }

    // Spin & contract the 3 geometric binding rings around the boss
    for (const sr of this.bossSealRings) {
      sr.mesh.rotation.x += dt * (2.5 + sr.idx * 1.4);
      sr.mesh.rotation.y += dt * (3.2 - sr.idx * 0.9);
      const shrink = Math.max(0.05, 1 - Math.max(0, (t - 0.35) / 1.35));
      sr.mesh.scale.setScalar(shrink);
      sr.mat.opacity = Math.min(1, shrink * 1.4);
    }

    if (this.bossStaggerRing) {
      this.bossStaggerRing.rotation.z -= dt * 5.0;
      const s = Math.max(0.01, 1 - t / 1.65);
      this.bossStaggerRing.scale.setScalar(s);
    }

    // Spiral, shrink, and absorb the boss right into the Geometry Seal!
    if (this.boss) {
      const absorb = Math.min(1, Math.max(0, (t - 0.2) / 1.45));
      const inv = Math.max(0.001, 1 - absorb);
      this.boss.mesh.position.set(0, THREE.MathUtils.lerp(2.2, 3.6, absorb), -8.6);
      this.boss.mesh.quaternion.copy(this.camera.quaternion);
      this.boss.spriteMesh.rotation.z += dt * (4 + absorb * 18);
      this.boss.spriteMesh.scale.setScalar(inv);
      this.boss.spriteMat.color.copy(new THREE.Color(0xffffff).lerp(new THREE.Color(0x66ffe8), absorb));
      this.boss.auraRing.scale.set(3.0 * inv, 2.0 * inv, 1);
      if (absorb >= 1) {
        this.boss.mesh.visible = false;
        this.boss.auraRing.visible = false;
      }
    }

    // Mage joyful casting & victory hop
    const hop = Math.abs(Math.sin(t * 7)) * 1.05;
    this.player.position.set(this.playerPos.x, 0.08 + hop, this.playerPos.z);
    this.leftArm.rotation.x = -2.4;
    this.rightArm.rotation.x = -2.3;
    this.wandCrystal.rotation.y += dt * 10;
    this.wandHalo.rotation.z += dt * 9;

    // Climax sealing burst when the boss finishes absorbing into the seal
    if (t >= 1.55 && !this.bossSealingBurstDone) {
      this.bossSealingBurstDone = true;
      this.spawnCelebrationFireworks(new THREE.Vector3(0, 3.6, -8.6), 36);
      this.spawnCelebrationRing(new THREE.Vector3(0, 3.6, -8.6), 0x34e89e, 10.5, true);
      this.spawnCelebrationRing(new THREE.Vector3(0, 0.3, -8.6), 0xffd166, 9.5, false);
      this.screenShake = 0.4;
    }

    this.camera.position.lerp(new THREE.Vector3(0, 17.5, 16.5), Math.min(1, dt * 2.5));
    this.camera.lookAt(0, 2.4, -7.2);
    this.updateSharedEffects(dt);

    if (t >= 2.25 && this.pendingClearPayload) {
      const payload = this.pendingClearPayload;
      this.pendingClearPayload = null;
      this.cb.onClear(payload);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.phase === 'runner') {
      if (this.active) this.update(dt);
      else if (this.celebrating) this.updateCelebration(dt);
    } else if (this.phase === 'boss_transition') {
      if (this.active) this.updateBossTransition(dt);
    } else if (this.phase === 'boss_fight') {
      if (this.active) this.updateBossFight(dt);
    } else if (this.phase === 'boss_seal_prompt') {
      if (this.active) this.updateBossSealPrompt(dt);
    } else if (this.phase === 'boss_sealing_anim') {
      this.updateBossSealingFinale(dt);
    }
    this.composer.render();
  }
}
