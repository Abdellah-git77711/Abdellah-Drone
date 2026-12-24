import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const DRONE_MASS = 1.0;
const DRONE_RADIUS = 0.55;
const GRAVITY = 9.82;
const HOVER_FORCE = DRONE_MASS * GRAVITY;
const VERTICAL_ACCEL = 9.5;
const MOVE_SPEED = 14.0;
const YAW_SPEED = 2.2;
const MAX_TILT = 0.35; // راديان (~20 درجة) للإمالة المريحة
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
    linearDamping: 0.35,
    angularDamping: 0.9,
  });
  physicsWorld.addBody(body);

  let yawAngle = 0;
  let visualPitch = 0;
  let visualRoll = 0;

  return {
    group,
    body,
    rotors,
    bodyMesh,

    reset() {
      yawAngle = 0;
      visualPitch = 0;
      visualRoll = 0;
      body.position.set(0, 25, 0);
      body.velocity.set(0, 0, 0);
      body.angularVelocity.set(0, 0, 0);
      body.quaternion.set(0, 0, 0, 1);
    },

    // inputs: { pitch, yaw, roll, throttle } each in [-1, 1]
    update(inputs, groundHeightFn, dt) {
      // دوران مستقر حول المحور الرأسي (Yaw)
      yawAngle += -inputs.yaw * YAW_SPEED * dt;

      // اتجاه الأمام واليمين للطائرة على المستوى الأفقي
      const forwardX = -Math.sin(yawAngle);
      const forwardZ = -Math.cos(yawAngle);
      const rightX = Math.cos(yawAngle);
      const rightZ = -Math.sin(yawAngle);

      // pitch السالب يعني للأمام (حسب تعليق main.js)
      const moveForward = -inputs.pitch;
      const moveRight = inputs.roll;

      const targetVx = (forwardX * moveForward + rightX * moveRight) * MOVE_SPEED;
      const targetVz = (forwardZ * moveForward + rightZ * moveRight) * MOVE_SPEED;

      // توجيه السرعة الأفقية بسلاسة نحو الهدف
      const blend = Math.min(1, dt * 6);
      body.velocity.x += (targetVx - body.velocity.x) * blend;
      body.velocity.z += (targetVz - body.velocity.z) * blend;

      // تحكم عمودي مستقل (صعود/هبوط + تحويم ثابت عند ترك العصا)
      const verticalForce =
        HOVER_FORCE +
        inputs.throttle * VERTICAL_ACCEL * DRONE_MASS -
        body.velocity.y * DRONE_MASS * 2.2;

      body.applyForce(new CANNON.Vec3(0, verticalForce, 0), body.position);
      body.angularVelocity.set(0, 0, 0);

      // إمالة بصرية وفيزيائية ناعمة ومحدودة لمنع الانقلاب
      const targetPitch = inputs.pitch * MAX_TILT;
      const targetRoll = -inputs.roll * MAX_TILT;
      visualPitch += (targetPitch - visualPitch) * Math.min(1, dt * 10);
      visualRoll += (targetRoll - visualRoll) * Math.min(1, dt * 10);

      const euler = new THREE.Euler(visualPitch, yawAngle, visualRoll, 'YXZ');
      const q = new THREE.Quaternion().setFromEuler(euler);
      body.quaternion.set(q.x, q.y, q.z, q.w);

      // دوران المراوح بصرياً
      for (const r of rotors) {
        r.rotation.y += dt * (30 + Math.abs(inputs.throttle) * 20);
      }

      // حصر الطائرة داخل حدود العالم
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
