import * as THREE from 'three';
import {
  EffectComposer, EffectPass, RenderPass,
  BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode,
} from '../vendor/postprocessing.js';
import nipplejs from '../vendor/nipplejs.js';

// ---------------- settings & quality ----------------
const SETTINGS_KEY = 'zombie-settings';
const settings = { sensitivity: 1.0, quality: 'auto', ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');

function autoQuality() {
  if (!isTouch) return 'high';
  return (navigator.deviceMemory || 4) >= 6 ? 'medium' : 'low';
}
const quality = settings.quality === 'auto' ? autoQuality() : settings.quality;
const Q = {
  low:    { pixelRatio: 1.0, bloom: false, shadows: false, aa: false },
  medium: { pixelRatio: 1.5, bloom: true,  shadows: false, aa: false },
  high:   { pixelRatio: 2.0, bloom: true,  shadows: true,  aa: true  },
}[quality];

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0c10);
scene.fog = new THREE.FogExp2(0x0a0c10, 0.035);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 200);
camera.rotation.order = 'YXZ';

scene.add(new THREE.HemisphereLight(0x556070, 0x111111, 0.6));
const moon = new THREE.DirectionalLight(0x9fb4d8, 0.9);
moon.position.set(-30, 40, 20);
moon.castShadow = Q.shadows;
moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 120 });
scene.add(moon);

// ---------------- world (simple test district, Phase 1) ----------------
const colliders = []; // THREE.Box3 list used for player collision
function addBlock(x, y, z, w, h, d, color = 0x4a4f57) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05 }),
  );
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = Q.shadows;
  scene.add(mesh);
  colliders.push(new THREE.Box3(
    new THREE.Vector3(x - w / 2, y, z - d / 2),
    new THREE.Vector3(x + w / 2, y + h, z + d / 2),
  ));
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.95 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = Q.shadows;
scene.add(ground);

// street with buildings on both sides
for (let i = 0; i < 6; i++) {
  const z = -10 - i * 14;
  addBlock(-16, 0, z, 10, 8 + (i % 3) * 5, 12, 0x3b3f46);
  addBlock(16, 0, z - 4, 10, 6 + ((i + 1) % 3) * 6, 12, 0x44403a);
}
// abandoned cars
addBlock(-5, 0, -8, 2.0, 1.4, 4.2, 0x6b2e22);
addBlock(5, 0, -24, 2.0, 1.4, 4.2, 0x2e4a66);
addBlock(-5, 0, -40, 2.0, 1.4, 4.2, 0x555555);
// barricade
addBlock(0, 0, -60, 12, 1.5, 0.6, 0x5a4a2a);

// street lamps with flicker
const lamps = [];
for (const z of [-6, -20, -34, -48]) {
  addBlock(-4, 0, z, 0.2, 5, 0.2, 0x202020);
  const light = new THREE.PointLight(0xffb070, 3.2, 14, 1.6);
  light.position.set(-4, 5, z);
  scene.add(light);
  lamps.push({ light, phase: Math.random() * 10 });
}

// ---------------- player ----------------
const GRAVITY = 22;
const JUMP_V = 7.2;
const RADIUS = 0.35;
const STAND_H = 1.8;
const CROUCH_H = 1.0;
const STAND_EYE = 1.7;
const CROUCH_EYE = 1.0;

const player = {
  pos: new THREE.Vector3(0, 0, 8),
  vel: new THREE.Vector3(),
  onGround: true,
  stamina: 100,
};
let yaw = 0;
let pitch = 0;
let crouching = false;
let crouchT = 0; // 0 = standing, 1 = crouched (smoothed)
let jumpQueued = false;
let bobT = 0;
let bobAmt = 0;

function currentHeight() { return STAND_H - (STAND_H - CROUCH_H) * crouchT; }

function collides(p) {
  const h = currentHeight();
  for (const c of colliders) {
    if (p.y + h < c.min.y || p.y > c.max.y) continue;
    if (p.x + RADIUS > c.min.x && p.x - RADIUS < c.max.x &&
        p.z + RADIUS > c.min.z && p.z - RADIUS < c.max.z) return true;
  }
  return false;
}

// move on one axis and undo if we hit something (axis-separated sliding)
function moveAxis(axis, d) {
  const p = player.pos;
  if (axis === 'x') { p.x += d; if (collides(p)) p.x -= d; }
  else              { p.z += d; if (collides(p)) p.z -= d; }
}

// ---------------- input ----------------
const keys = new Set();
const move = { x: 0, y: 0 }; // joystick: x = right, y = forward (-1..1)
let sprintTouch = false;
let sens = settings.sensitivity;

function addLook(dx, dy, k) {
  yaw -= dx * k * sens;
  pitch = THREE.MathUtils.clamp(pitch - dy * k * sens, -1.45, 1.45);
}
const MOUSE_K = 0.0022;
const TOUCH_K = 0.0045;

document.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); jumpQueued = true; }
  if (e.code === 'KeyC' || e.code === 'ControlLeft') crouching = !crouching;
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  addLook(e.movementX, e.movementY, MOUSE_K);
});

// touch: joystick on left half (nipplejs), look-drag on right half
if (isTouch) {
  const manager = nipplejs.create({
    zone: document.getElementById('move-zone'),
    mode: 'dynamic',
    color: 'white',
    size: 110,
  });
  manager.on('move', (_evt, data) => {
    move.x = data.vector.x;
    move.y = data.vector.y;
    sprintTouch = data.vector.y > 0.9 && data.force > 0.9;
  });
  manager.on('end', () => { move.x = 0; move.y = 0; sprintTouch = false; });

  const look = document.getElementById('look');
  let lookId = null, lx = 0, ly = 0;
  look.addEventListener('pointerdown', (e) => {
    if (lookId !== null) return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    look.setPointerCapture(e.pointerId);
  });
  look.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    addLook(e.clientX - lx, e.clientY - ly, TOUCH_K);
    lx = e.clientX; ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
  look.addEventListener('pointerup', endLook);
  look.addEventListener('pointercancel', endLook);

  document.getElementById('btn-jump').addEventListener('pointerdown', () => { jumpQueued = true; });
  document.getElementById('btn-crouch').addEventListener('pointerdown', () => { crouching = !crouching; });
}

// ---------------- overlay / settings ----------------
const overlay = document.getElementById('overlay');
const sensInput = document.getElementById('sens');
const sensVal = document.getElementById('sens-val');
const qualitySelect = document.getElementById('quality');
sensInput.value = settings.sensitivity;
sensVal.textContent = Number(settings.sensitivity).toFixed(1);
qualitySelect.value = settings.quality;

sensInput.addEventListener('input', () => {
  sens = Number(sensInput.value);
  sensVal.textContent = sens.toFixed(1);
  settings.sensitivity = sens;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
});
qualitySelect.addEventListener('change', () => {
  settings.quality = qualitySelect.value;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  location.reload(); // quality affects renderer setup, so reload to apply
});

document.getElementById('start').addEventListener('click', () => {
  if (isTouch) { overlay.hidden = true; return; }
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  if (!isTouch) overlay.hidden = document.pointerLockElement === renderer.domElement;
});
document.addEventListener('pointerlockerror', () => { overlay.hidden = false; });

// ---------------- post-processing ----------------
let composer = null;
if (quality !== 'low') {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const effects = [];
  if (Q.bloom) effects.push(new BloomEffect({ intensity: 0.6, luminanceThreshold: 0.65, mipmapBlur: true }));
  effects.push(new VignetteEffect({ darkness: 0.6, offset: 0.3 }));
  effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
  composer.addPass(new EffectPass(camera, ...effects));
}

// ---------------- update loop ----------------
const staminaFill = document.getElementById('stamina-fill');
const GROUND_EYE = () => STAND_EYE - (STAND_EYE - CROUCH_EYE) * crouchT;

function update(dt) {
  // movement intent (keyboard + joystick)
  let ix = move.x, iz = move.y;
  if (keys.has('KeyA')) ix -= 1;
  if (keys.has('KeyD')) ix += 1;
  if (keys.has('KeyW')) iz += 1;
  if (keys.has('KeyS')) iz -= 1;
  const raw = Math.hypot(ix, iz);
  const mag = Math.min(raw, 1);
  if (raw > 0) { ix /= raw; iz /= raw; }
  const moving = mag > 0.05;

  const wantSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || sprintTouch) && iz > 0.5;
  const sprinting = wantSprint && !crouching && player.stamina > 0;
  player.stamina = THREE.MathUtils.clamp(
    player.stamina + (sprinting && moving ? -20 : 12) * dt, 0, 100);

  const speed = (crouching ? 1.8 : sprinting ? 6.5 : 3.8) * mag;
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const wishX = cy * ix - sy * iz;   // right vector (cos,0,-sin) and forward (-sin,0,-cos)
  const wishZ = -sy * ix - cy * iz;

  const k = 1 - Math.exp(-(player.onGround ? 14 : 3) * dt);
  player.vel.x += (wishX * speed - player.vel.x) * k;
  player.vel.z += (wishZ * speed - player.vel.z) * k;

  if (jumpQueued) {
    jumpQueued = false;
    if (player.onGround && !crouching) { player.vel.y = JUMP_V; player.onGround = false; }
  }
  player.vel.y -= GRAVITY * dt;

  moveAxis('x', player.vel.x * dt);
  moveAxis('z', player.vel.z * dt);
  player.pos.y += player.vel.y * dt;
  if (player.pos.y <= 0) { player.pos.y = 0; player.vel.y = 0; player.onGround = true; }

  crouchT += ((crouching ? 1 : 0) - crouchT) * Math.min(1, dt * 10);

  // head bob
  const hs = Math.hypot(player.vel.x, player.vel.z);
  const bobbing = player.onGround && hs > 0.3;
  if (bobbing) bobT += dt * hs * 1.6;
  bobAmt += ((bobbing ? 1 : 0) - bobAmt) * Math.min(1, dt * 8);

  camera.position.set(
    player.pos.x + Math.cos(bobT * 0.5) * 0.03 * bobAmt,
    player.pos.y + GROUND_EYE() + Math.sin(bobT * 2) * 0.04 * bobAmt,
    player.pos.z,
  );
  camera.rotation.set(pitch, yaw, 0);

  // sprint FOV kick
  const targetFov = sprinting && moving ? 80 : 75;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
  }

  // lamps flicker
  const t = performance.now() * 0.001;
  for (const l of lamps) {
    l.light.intensity = 3.2 * (0.85 + 0.15 * Math.sin(t * 7 + l.phase)) * (Math.sin(t * 23 + l.phase) > 0.97 ? 0.3 : 1);
  }

  staminaFill.style.width = player.stamina + '%';
}

// ---------------- resize / loop ----------------
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
}
window.addEventListener('resize', onResize);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  if (composer) composer.render(dt);
  else renderer.render(scene, camera);
});

console.info(`[zombie] quality=${quality} touch=${isTouch}`);
