import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { SofaShape } from "@/lib/sofa-library";

function addCushion(
  parent: THREE.Group,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  radius = 0.045,
) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, depth, 3, Math.min(radius, width, height, depth) / 2.2),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addStitches(
  parent: THREE.Group,
  width: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
) {
  const count = Math.max(5, Math.round(width / 0.07));
  const geometry = new THREE.SphereGeometry(0.011, 6, 6);
  for (let index = 0; index < count; index += 1) {
    const stitch = new THREE.Mesh(geometry, material);
    stitch.position.set(x - width / 2 + ((index + 0.5) * width) / count, y, z);
    stitch.castShadow = true;
    parent.add(stitch);
  }
}

function addLegs(
  parent: THREE.Group,
  spots: [number, number][],
  material: THREE.Material,
  height = 0.22,
) {
  for (const [x, z] of spots) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.04, height, 16), material);
    leg.position.set(x, height / 2, z);
    leg.castShadow = true;
    parent.add(leg);
  }
}

function threadMaterial() {
  return new THREE.MeshStandardMaterial({ color: "#241c16", roughness: 0.55, metalness: 0 });
}

function buildModern(cloth: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  addCushion(sofa, 2.12, 0.14, 0.84, 0, 0.3, 0, cloth, 0.03);
  for (const x of [-0.68, 0, 0.68]) {
    addCushion(sofa, 0.62, 0.16, 0.7, x, 0.44, 0.04, cloth, 0.05);
    addStitches(sofa, 0.5, x, 0.5, 0.36, thread);
    const back = addCushion(sofa, 0.6, 0.48, 0.16, x, 0.78, -0.3, cloth, 0.055);
    back.rotation.x = -0.1;
    addStitches(sofa, 0.42, x, 0.62, -0.2, thread);
  }
  addCushion(sofa, 0.16, 0.5, 0.82, -1.1, 0.5, 0.02, cloth, 0.05);
  addCushion(sofa, 0.16, 0.5, 0.82, 1.1, 0.5, 0.02, cloth, 0.05);
  addLegs(
    sofa,
    [
      [-0.92, 0.3],
      [0.92, 0.3],
      [-0.92, -0.3],
      [0.92, -0.3],
    ],
    wood,
  );
  return sofa;
}

function buildChesterfield(cloth: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  addCushion(sofa, 1.92, 0.22, 0.88, 0, 0.3, 0, cloth, 0.04);
  addCushion(sofa, 1.5, 0.16, 0.72, 0, 0.48, 0.02, cloth, 0.05);
  addStitches(sofa, 1.2, 0, 0.54, 0.34, thread);
  const back = addCushion(sofa, 1.55, 0.58, 0.2, 0, 0.78, -0.3, cloth, 0.06);
  back.rotation.x = -0.06;

  const arm = new THREE.CylinderGeometry(0.15, 0.15, 0.86, 24);
  for (const x of [-0.92, 0.92]) {
    const roll = new THREE.Mesh(arm, cloth);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(x, 0.5, 0);
    roll.castShadow = true;
    sofa.add(roll);
  }

  const button = new THREE.SphereGeometry(0.026, 12, 12);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const stud = new THREE.Mesh(button, wood);
      stud.position.set(-0.48 + col * 0.24, 0.58 + row * 0.16, -0.18);
      sofa.add(stud);
    }
  }

  addLegs(
    sofa,
    [
      [-0.72, 0.3],
      [0.72, 0.3],
      [-0.72, -0.3],
      [0.72, -0.3],
    ],
    wood,
    0.16,
  );
  return sofa;
}

function buildSectional(cloth: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  addCushion(sofa, 1.58, 0.14, 0.8, -0.32, 0.3, 0, cloth, 0.03);
  addCushion(sofa, 0.7, 0.15, 0.66, -0.68, 0.44, 0.04, cloth, 0.045);
  addCushion(sofa, 0.7, 0.15, 0.66, 0.02, 0.44, 0.04, cloth, 0.045);
  addStitches(sofa, 0.55, -0.68, 0.5, 0.34, thread);
  const back = addCushion(sofa, 1.5, 0.48, 0.16, -0.32, 0.74, -0.3, cloth, 0.05);
  back.rotation.x = -0.08;
  addCushion(sofa, 0.16, 0.46, 0.8, -1.16, 0.48, 0, cloth, 0.045);

  addCushion(sofa, 0.78, 0.14, 1.15, 0.74, 0.3, 0.55, cloth, 0.03);
  addCushion(sofa, 0.64, 0.15, 1.02, 0.74, 0.44, 0.55, cloth, 0.045);
  const side = addCushion(sofa, 0.16, 0.48, 1.1, 1.12, 0.72, 0.55, cloth, 0.045);
  side.rotation.y = 0;
  addLegs(
    sofa,
    [
      [-1.0, 0.28],
      [0.25, 0.28],
      [-1.0, -0.28],
      [0.48, 0.95],
      [1.02, 0.95],
      [0.48, 0.15],
    ],
    wood,
  );
  return sofa;
}

function buildArmchair(cloth: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  addCushion(sofa, 0.9, 0.14, 0.82, 0, 0.3, 0, cloth, 0.03);
  addCushion(sofa, 0.66, 0.16, 0.68, 0, 0.45, 0.03, cloth, 0.05);
  addStitches(sofa, 0.5, 0, 0.52, 0.34, thread);
  const back = addCushion(sofa, 0.78, 0.52, 0.16, 0, 0.82, -0.3, cloth, 0.055);
  back.rotation.x = -0.1;
  addCushion(sofa, 0.15, 0.48, 0.8, -0.48, 0.52, 0, cloth, 0.045);
  addCushion(sofa, 0.15, 0.48, 0.8, 0.48, 0.52, 0, cloth, 0.045);
  addLegs(
    sofa,
    [
      [-0.32, 0.28],
      [0.32, 0.28],
      [-0.32, -0.28],
      [0.32, -0.28],
    ],
    wood,
  );
  return sofa;
}

function buildSingle(cloth: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  addCushion(sofa, 0.98, 0.14, 0.84, 0, 0.3, 0, cloth, 0.03);
  addCushion(sofa, 0.74, 0.16, 0.7, 0, 0.45, 0.03, cloth, 0.05);
  addStitches(sofa, 0.58, 0, 0.52, 0.35, thread);
  const back = addCushion(sofa, 0.9, 0.5, 0.16, 0, 0.8, -0.3, cloth, 0.05);
  back.rotation.x = -0.1;
  addCushion(sofa, 0.14, 0.46, 0.82, -0.52, 0.5, 0, cloth, 0.04);
  addCushion(sofa, 0.14, 0.46, 0.82, 0.52, 0.5, 0, cloth, 0.04);
  addLegs(
    sofa,
    [
      [-0.36, 0.28],
      [0.36, 0.28],
      [-0.36, -0.28],
      [0.36, -0.28],
    ],
    wood,
  );
  return sofa;
}

function buildOttoman(cloth: THREE.Material, wood: THREE.Material) {
  const seat = new THREE.Group();
  const thread = threadMaterial();
  addCushion(seat, 0.64, 0.24, 0.64, 0, 0.28, 0, cloth, 0.08);
  addStitches(seat, 0.4, 0, 0.38, 0.28, thread);
  addLegs(
    seat,
    [
      [-0.2, 0.2],
      [0.2, 0.2],
      [-0.2, -0.2],
      [0.2, -0.2],
    ],
    wood,
    0.12,
  );
  return seat;
}

export type ExtraSofa = SofaShape | "single" | "ottoman";

export function buildSofa(shape: SofaShape, cloth: THREE.Material, wood: THREE.Material) {
  switch (shape) {
    case "modern":
      return buildModern(cloth, wood);
    case "chesterfield":
      return buildChesterfield(cloth, wood);
    case "sectional":
      return buildSectional(cloth, wood);
    case "armchair":
      return buildArmchair(cloth, wood);
  }
}

export function buildExtraSofa(style: ExtraSofa, cloth: THREE.Material, wood: THREE.Material) {
  if (style === "single") return buildSingle(cloth, wood);
  if (style === "ottoman") return buildOttoman(cloth, wood);
  return buildSofa(style, cloth, wood);
}
