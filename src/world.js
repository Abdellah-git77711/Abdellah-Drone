import * as THREE from 'three';

export const WORLD_SIZE = 200;

// Deterministic height function used by both visuals and physics
export function getHeight(x, z) {
  // River: a wavy channel flowing along X
  const riverZ = Math.sin(x * 0.04) * 22;
  const distRiver = Math.abs(z - riverZ);

  // Gentle hills
  let h = Math.sin(x * 0.08) * 1.6 + Math.cos(z * 0.09) * 1.6;
  h += Math.sin(x * 0.15 + z * 0.13) * 0.9;

  // Carve river
  if (distRiver < 10) {
    const t = distRiver / 10;
    h = h * t + (-2.5) * (1 - t);
  }
  return h;
}

// Get river center Z at given X (for water placement)
export function riverCenterZ(x) {
  return Math.sin(x * 0.04) * 22;
}

export function createWorld(scene) {
  const treePositions = [];
  const rockPositions = [];

  // ── Terrain ───────────────────────────────────────────
  const SEGS = 100;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGS, SEGS);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getHeight(x, z);
    pos.setY(i, y);

    // Vertex colors by height
    let r, g, b;
    if (y < -1.5) { r = 0.20; g = 0.28; b = 0.30; }      // wet riverbed
    else if (y < 0.5) { r = 0.25; g = 0.48; b = 0.25; }  // valley grass
    else if (y < 2) { r = 0.32; g = 0.55; b = 0.28; }    // grass
    else { r = 0.40; g = 0.58; b = 0.30; }               // higher grass
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', colAttr);
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 1.0,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ── Water ─────────────────────────────────────────────
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2a6ba8,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
    roughness: 0.2,
    metalness: 0.4,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -1.0;
  scene.add(water);

  // ── Trees (2 types, instanced) ────────────────────────
  const TREE_COUNT = 180;
  for (let i = 0; i < TREE_COUNT; i++) {
    let x, z, tries = 0;
    do {
      x = (Math.random() - 0.5) * WORLD_SIZE * 0.9;
      z = (Math.random() - 0.5) * WORLD_SIZE * 0.9;
      tries++;
    } while (Math.abs(z - riverCenterZ(x)) < 16 && tries < 20);
    treePositions.push({ x, z });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 4, 5);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4a2b, flatShading: true, roughness: 1.0,
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
  trunkMesh.castShadow = true;

  const leafGeo = new THREE.ConeGeometry(2.2, 5.5, 6);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2d6b3a, flatShading: true, roughness: 1.0,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, TREE_COUNT);
  leafMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < TREE_COUNT; i++) {
    const { x, z } = treePositions[i];
    const y = getHeight(x, z);
    const s = 0.8 + Math.random() * 0.6;

    dummy.position.set(x, y + 2 * s, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 6 * s, z);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);
  }
  trunkMesh.instanceMatrix.needsUpdate = true;
  leafMesh.instanceMatrix.needsUpdate = true;
  scene.add(trunkMesh, leafMesh);

  // ── Rocks (instanced) ─────────────────────────────────
  const ROCK_COUNT = 90;
  for (let i = 0; i < ROCK_COUNT; i++) {
    const x = (Math.random() - 0.5) * WORLD_SIZE * 0.92;
    const z = (Math.random() - 0.5) * WORLD_SIZE * 0.92;
    rockPositions.push({ x, z, scale: 0.5 + Math.random() * 1.2 });
  }

  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x777777, flatShading: true, roughness: 1.0,
  });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  for (let i = 0; i < ROCK_COUNT; i++) {
    const { x, z, scale } = rockPositions[i];
    const y = getHeight(x, z) + scale * 0.4;
    dummy.position.set(x, y, z);
    dummy.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    dummy.scale.set(scale, scale * 0.7, scale);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  scene.add(rockMesh);

  // ── Grass tufts (instanced) ───────────────────────────
  const GRASS_COUNT = 800;
  const grassGeo = new THREE.ConeGeometry(0.25, 1.0, 4);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4d8a3a, flatShading: true, roughness: 1.0,
  });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_COUNT);

  for (let i = 0; i < GRASS_COUNT; i++) {
    const x = (Math.random() - 0.5) * WORLD_SIZE * 0.95;
    const z = (Math.random() - 0.5) * WORLD_SIZE * 0.95;
    if (Math.abs(z - riverCenterZ(x)) < 8) continue;
    const y = getHeight(x, z);
    dummy.position.set(x, y + 0.5, z);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    const s = 0.6 + Math.random() * 0.8;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  scene.add(grassMesh);

  // ── Return data for physics colliders ─────────────────
  return {
    getHeight,
    trees: treePositions.map(({ x, z }) => ({
      x, z,
      y: getHeight(x, z),
      radius: 0.6,
      height: 8,
    })),
    rocks: rockPositions.map(({ x, z, scale }) => ({
      x, z,
      y: getHeight(x, z) + scale * 0.3,
      radius: scale * 0.8,
    })),
  };
}