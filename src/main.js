import * as THREE from 'three';
import { createWorld, getHeight, WORLD_SIZE } from './world.js';
import { createPhysics, addWorldColliders } from './physics.js';
import { createDrone } from './drone.js';
import { CameraController, VideoRecorder } from './camera.js';
import { Joystick, KeyboardInput, applyDeadzone } from './controls.js';
import { AudioManager } from './audio.js';

// ── Renderer ─────────────────────────────────────────────
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ── Scene ────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc8e0);
scene.fog = new THREE.Fog(0x9bc8e0, 70, 190);

// Lights
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3a5a2a, 1.1);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff4d6, 2.2);
sun.position.set(40, 60, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -70;
sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70;
sun.shadow.camera.bottom = -70;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 160;
sun.shadow.bias = -0.0005;
scene.add(sun);

// ── World ────────────────────────────────────────────────
const worldData = createWorld(scene);

// ── Physics ──────────────────────────────────────────────
const physics = createPhysics();
addWorldColliders(physics, worldData);

// ── Drone ────────────────────────────────────────────────
const drone = createDrone(scene, physics);

// ── Camera ───────────────────────────────────────────────
const cameraCtl = new CameraController(scene, window.innerWidth / window.innerHeight);

// ── Audio ────────────────────────────────────────────────
const audio = new AudioManager();

// ── Controls ─────────────────────────────────────────────
const leftStick = new Joystick(document.getElementById('leftStick'));
const rightStick = new Joystick(document.getElementById('rightStick'));
const keyboard = new KeyboardInput();

// ── Recorder ─────────────────────────────────────────────
const recorder = new VideoRecorder(canvas, audio);

// ── UI ───────────────────────────────────────────────────
const modeIndicator = document.getElementById('modeIndicator');
const altIndicator = document.getElementById('altIndicator');
const spdIndicator = document.getElementById('spdIndicator');
const recdot = document.getElementById('recdot');
const btnView = document.getElementById('btnView');
const btnRecord = document.getElementById('btnRecord');
const btnReset = document.getElementById('btnReset');

// Resume audio on first interaction
const resumeAudio = async () => {
  if (!audio.ready) {
    await audio.init();
  }
  audio.resume();
};
window.addEventListener('pointerdown', resumeAudio, { once: true });
window.addEventListener('keydown', resumeAudio, { once: true });

btnView.addEventListener('click', (e) => {
  e.stopPropagation();
  const m = cameraCtl.toggleMode();
  modeIndicator.textContent = m === 'third' ? '👁 3rd Person' : '👁 1st Person';
  audio.click();
});

btnRecord.addEventListener('click', (e) => {
  e.stopPropagation();
  const recording = recorder.toggle();
  btnRecord.classList.toggle('recording', recording);
  recdot.classList.toggle('hidden', !recording);
  audio.click();
});

btnReset.addEventListener('click', (e) => {
  e.stopPropagation();
  drone.reset();
  audio.click();
});

// Keyboard shortcuts (desktop)
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyV') btnView.click();
  if (e.code === 'KeyR') btnReset.click();
  if (e.code === 'KeyP') btnRecord.click();
});

// ── Resize ───────────────────────────────────────────────
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  cameraCtl.resize(w, h);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

// ── Input processing ─────────────────────────────────────
function getInputs() {
  // Left stick (touch) + WASD (keyboard)
  let left = applyDeadzone(leftStick.vector);
  const kbLeft = keyboard.getVector(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
  if (kbLeft.x !== 0 || kbLeft.y !== 0) left = kbLeft;

  // Right stick (touch) + Arrow keys
  let right = applyDeadzone(rightStick.vector);
  const kbRight = keyboard.getVector(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  if (kbRight.x !== 0 || kbRight.y !== 0) right = kbRight;

  // Map to drone inputs
  // Left stick:  y↑ (neg) = forward pitch, x→ = roll right
  // Right stick: y↑ (neg) = ascend, x→ = yaw right
  return {
    pitch: left.y,          // negative = nose down = forward
    roll: left.x,
    throttle: -right.y,     // negative y = ascend
    yaw: right.x,
  };
}

// ── Collision event: obstacle impacts ────────────────────
drone.body.addEventListener('collide', (e) => {
  if (!e.contact) return;
  const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
  if (v > 4) {
    audio.impact(Math.min(v / 18, 1));
  }
});

// ── Main loop ────────────────────────────────────────────
const clock = new THREE.Clock();
let acc = 0;
const FIXED_DT = 1 / 60;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  acc += dt;

  const inputs = getInputs();

  // Fixed-step physics
  let steps = 0;
  while (acc >= FIXED_DT && steps < 5) {
    drone.update(inputs, getHeight, FIXED_DT);
    physics.step(FIXED_DT);
    const terrainHit = drone.checkTerrain(getHeight);
    if (terrainHit.impact) audio.impact(terrainHit.strength);
    acc -= FIXED_DT;
    steps++;
  }

  drone.syncMesh();

  // Camera
  const q = new THREE.Quaternion(
    drone.body.quaternion.x, drone.body.quaternion.y,
    drone.body.quaternion.z, drone.body.quaternion.w
  );
  cameraCtl.update(drone.group, q, dt);

  // Audio (throttle = raw throttle, speed = |velocity|)
  const speed = drone.getSpeed();
  audio.update(inputs.throttle, speed);

  // HUD
  altIndicator.textContent = `ALT ${drone.body.position.y.toFixed(1)} m`;
  spdIndicator.textContent = `SPD ${speed.toFixed(1)}`;

  renderer.render(scene, cameraCtl.camera);
}

// ── Go ───────────────────────────────────────────────────
setTimeout(() => {
  document.getElementById('loading').classList.add('hidden');
  animate();
}, 400);