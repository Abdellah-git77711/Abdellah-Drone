import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const DRONE_MASS = 1.0;
const DRONE_RADIUS = 0.55;
const GRAVITY = 9.82;
const HOVER_FORCE = DRONE_MASS * GRAVITY * 1.02;
const THRUST_RANGE = HOVER_FORCE * 0.8;
const PITCH_RATE = 2.4;
const YAW_RATE = 2.0;
const ROLL_RATE = 2.4;
const WORLD_BOUND = 95;

export function createDrone(scene, physicsWorld) {
  // ── Visual model ─────────────────────────────────────
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(0.7, 0.22, 0.9);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x2a2a2a, flatShading: true, roughness: 0.6, metalness: 0.4,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // Top dome
  const domeGeo = new THREE.SphereGeometry(0.3, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a, flatShading: true, roughness: 0.5,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.y = 0.11;
  group.add(dome);

  // Arms + rotors
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x111111, flatShading: true, roughness: 0.8,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x888888, flatShading: true, roughness: 0.4, metalness: 0.3,
    transparent: true, opacity: 0.85,
  });
  const armGeo = new THREE.BoxGeometry(0.85, 0.05, 0.05);
  const rotorGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.03, 8);

  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + i * Math.PI / 2;
    const armEnd = new THREE.Vector3(
      Math.cos(angle) * 0.85, 0, Math.sin(angle) * 0.85
    );

    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.copy(armEnd).multiplyScalar(0.5);
    arm.rotation.y = -angle;
    group.add(arm);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.copy(armEnd);
    rotor.position.y = 0.08;
    group.add(rotor);
    rotors.push(rotor);
  }

  // LED indicators (front = green, back = red)
  const ledGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0x00ff44 })
  );
  ledGreen.position.set(0, 0.05, -0.45);
  group.add(ledGreen);

  const ledRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  ledRed.position.set(0, 0.05, 0.45);
  group.add(ledRed);

  scene.add(group);

  // ── Physics body ─────────────────────────────────────
  const shape = new CANNON.Sphere(DRONE_RADIUS);
  const body = new CANNON.Body({
    mass: DRONE_MASS,
    shape,
    position: new CANNON.Vec3(0, 25, 0),
    linearDamping: 0.15,
    angularDamping: 0.85,
  });
  physicsWorld.addBody(body);

  return {
    group,
    body,
    rotors,
    bodyMesh,

    reset() {
      body.position.set(0, 25, 0);
      body.velocity.set(0, 0, 0);
      body.angularVelocity.set(0, 0, 0);
      body.quaternion.set(0, 0, 0, 1);
    },

    // inputs: { pitch, yaw, roll, throttle } each in [-1, 1]
    // groundHeightFn: function(x, z) -> number
    // returns collision info
    update(inputs, groundHeightFn, dt) {
      // Rotation from stick inputs
      body.angularVelocity.set(
        inputs.pitch * PITCH_RATE,
        -inputs.yaw * YAW_RATE,
        -inputs.roll * ROLL_RATE
      );

      // Thrust along drone's local up
      const thrustMag = HOVER_FORCE + inputs.throttle * THRUST_RANGE;
      const thrustVec = new CANNON.Vec3(0, 1, 0);
      body.quaternion.vmult(thrustVec, thrustVec);
      thrustVec.scale(thrustMag, thrustVec);
      body.applyForce(thrustVec, body.position);

      // Spin rotors visually
      for (const r of rotors) r.rotation.y += dt * (30 + Math.abs(inputs.throttle) * 20);

      // Clamp to world bounds
      body.position.x = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, body.position.x));
      body.position.z = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, body.position.z));
    },

    // Terrain collision check (call after physics step)
    checkTerrain(groundHeightFn) {
      const p = body.position;
      const groundY = groundHeightFn(p.x, p.z) + DRONE_RADIUS;
      if (p.y < groundY) {
        const impactSpeed = -body.velocity.y;
        p.y = groundY;
        if (body.velocity.y < 0) body.velocity.y = 0;
        body.velocity.x *= 0.7;
        body.velocity.z *= 0.7;
        body.angularVelocity.scale(0.5, body.angularVelocity);
        if (impactSpeed > 3) {
          return { impact: true, strength: Math.min(impactSpeed / 14, 1) };
        }
      }
      return { impact: false, strength: 0 };
    },

    // Sync three.js mesh from physics body
    syncMesh() {
      group.position.set(body.position.x, body.position.y, body.position.z);
      group.quaternion.set(
        body.quaternion.x, body.quaternion.y,
        body.quaternion.z, body.quaternion.w
      );
    },

    getSpeed() {
      return body.velocity.length();
    },
  };
}