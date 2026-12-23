import * as CANNON from 'cannon-es';

export function createPhysics() {
  const world = new CANNON.World();
  world.gravity.set(0, -9.82, 0);
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.4;
  world.defaultContactMaterial.restitution = 0.2;

  return world;
}

export function addWorldColliders(world, worldData) {
  // Trees as cylinders
  const treeMat = new CANNON.Material('tree');
  for (const t of worldData.trees) {
    const shape = new CANNON.Cylinder(t.radius, t.radius, t.height, 6);
    const body = new CANNON.Body({
      mass: 0,
      shape,
      material: treeMat,
      position: new CANNON.Vec3(t.x, t.y + t.height / 2, t.z),
    });
    world.addBody(body);
  }

  // Rocks as spheres
  const rockMat = new CANNON.Material('rock');
  for (const r of worldData.rocks) {
    const shape = new CANNON.Sphere(r.radius);
    const body = new CANNON.Body({
      mass: 0,
      shape,
      material: rockMat,
      position: new CANNON.Vec3(r.x, r.y, r.z),
    });
    world.addBody(body);
  }

  return world;
}