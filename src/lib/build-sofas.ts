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
  part: "body" | "pillow" | "leg" = "body",
) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, depth, 4, Math.min(radius, width, height, depth) / 2.4),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = part;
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
  const count = Math.max(4, Math.round(width / 0.09));
  const geometry = new THREE.SphereGeometry(0.008, 8, 8);
  for (let index = 0; index < count; index += 1) {
    const stitch = new THREE.Mesh(geometry, material);
    stitch.position.set(x - width / 2 + ((index + 0.5) * width) / count, y, z);
    stitch.castShadow = true;
    stitch.userData.part = "body";
    parent.add(stitch);
  }
}

function addWelt(
  parent: THREE.Group,
  length: number,
  x: number,
  y: number,
  z: number,
  axis: "x" | "y" | "z",
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, Math.max(0.08, length), 8), material);
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.userData.part = "body";
  parent.add(mesh);
}

function addLegs(
  parent: THREE.Group,
  spots: [number, number][],
  material: THREE.Material,
  height = 0.16,
) {
  const shaftHeight = height * 0.78;
  for (const [x, z] of spots) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, shaftHeight, 12), material);
    shaft.position.set(x, height - shaftHeight / 2, z);
    shaft.castShadow = true;
    shaft.userData.part = "leg";
    shaft.name = "ayak";
    parent.add(shaft);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.028, 12), material);
    foot.position.set(x, 0.016, z);
    foot.castShadow = true;
    foot.userData.part = "leg";
    foot.name = "ayak";
    parent.add(foot);
  }
}

function threadMaterial() {
  return new THREE.MeshStandardMaterial({ color: "#2a211c", roughness: 0.62, metalness: 0 });
}

let shadowMap: THREE.CanvasTexture | null = null;

function groundShadow(parent: THREE.Group, width: number, depth: number) {
  if (!shadowMap) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return;
    const paint = context.createRadialGradient(64, 64, 8, 64, 64, 62);
    paint.addColorStop(0, "rgba(40,28,18,0.38)");
    paint.addColorStop(1, "rgba(40,28,18,0)");
    context.fillStyle = paint;
    context.fillRect(0, 0, 128, 128);
    shadowMap = new THREE.CanvasTexture(canvas);
  }
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
  mesh.position.y = 0.012;
  parent.add(mesh);
}

type Arm = "track" | "roll" | "low" | "none";
type Chaise = "none" | "right" | "both";

type Plan = {
  seats: number;
  seatWidth: number;
  depth: number;
  back: number;
  arm: Arm;
  buttons: boolean;
  chaise: Chaise;
  gap: number;
  legs: number;
  recline: number;
};

function addButtons(parent: THREE.Group, x: number, y: number, z: number, material: THREE.Material) {
  const geometry = new THREE.SphereGeometry(0.018, 10, 10);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const stud = new THREE.Mesh(geometry, material);
      stud.position.set(x - 0.08 + col * 0.16, y + row * 0.16, z);
      stud.userData.part = "body";
      parent.add(stud);
    }
  }
}

function addPillow(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  lean = 0.12,
) {
  const pillow = addCushion(parent, 0.36, 0.18, 0.14, x, y, z, material, 0.07, "pillow");
  pillow.rotation.x = -0.62;
  pillow.rotation.z = lean;
  pillow.rotation.y = lean * 0.35;
  pillow.name = "kirlent";
  return pillow;
}

function addChaise(
  sofa: THREE.Group,
  plan: Plan,
  side: number,
  cloth: THREE.Material,
  pillow: THREE.Material,
  thread: THREE.Material,
  span: number,
) {
  const seatW = plan.seatWidth;
  const depth = plan.depth;
  const joinX = side * (span / 2 - seatW * 0.28);
  const forward = 0.98;
  const chaiseW = seatW + 0.2;
  addCushion(sofa, chaiseW + 0.22, 0.1, depth * 0.5 + forward, joinX, 0.225, depth * 0.18, cloth, 0.02);
  addCushion(
    sofa,
    seatW * 0.78,
    0.16,
    seatW * 0.62,
    side * (span / 2 - seatW * 0.05),
    0.37,
    depth * 0.02,
    cloth,
    0.06,
  );
  const seat = addCushion(
    sofa,
    chaiseW * 0.92,
    0.14,
    forward * 0.82,
    joinX + side * 0.02,
    0.37,
    depth * 0.16 + forward * 0.26,
    cloth,
    0.055,
  );
  seat.rotation.x = 0.03;
  addCushion(
    sofa,
    0.14,
    0.42,
    forward * 0.92,
    joinX + side * (chaiseW / 2 + 0.04),
    0.5,
    depth * 0.12 + forward * 0.18,
    cloth,
    0.04,
  );
  const sideBack = addCushion(
    sofa,
    0.18,
    plan.back * 0.96,
    forward + depth * 0.34,
    joinX + side * (chaiseW / 2 - 0.04),
    0.48 + plan.back * 0.32,
    -depth * 0.02,
    cloth,
    0.05,
  );
  sideBack.rotation.z = side * 0.02;
  addCushion(
    sofa,
    0.34,
    plan.back,
    0.28,
    side * (span / 2 + 0.02),
    0.42 + plan.back / 2,
    -depth * 0.3,
    cloth,
    0.05,
  );
  addStitches(sofa, chaiseW * 0.55, joinX, 0.45, depth * 0.2 + forward * 0.35, thread);
  addPillow(sofa, joinX, 0.58, 0.02, pillow, side * -0.1);
}

function buildFromPlan(
  plan: Plan,
  cloth: THREE.Material,
  pillow: THREE.Material,
  wood: THREE.Material,
) {
  const sofa = new THREE.Group();
  const thread = threadMaterial();
  const span = plan.seats * plan.seatWidth + Math.max(0, plan.seats - 1) * plan.gap;
  const armW = plan.arm === "none" ? 0 : plan.arm === "low" ? 0.07 : plan.arm === "roll" ? 0.15 : 0.12;
  const baseW = span + armW * 2 + 0.06;
  const baseD = plan.depth + 0.06;

  addCushion(sofa, baseW, 0.09, baseD, 0, 0.22, 0, cloth, 0.018);
  addWelt(sofa, baseW * 0.92, 0, 0.265, baseD / 2 - 0.02, "x", thread);

  const start = -span / 2 + plan.seatWidth / 2;
  for (let index = 0; index < plan.seats; index += 1) {
    const x = start + index * (plan.seatWidth + plan.gap);
    const seat = addCushion(
      sofa,
      plan.seatWidth * 0.94,
      0.13,
      plan.depth * 0.86,
      x,
      0.36,
      0.03,
      cloth,
      0.055,
    );
    seat.rotation.x = 0.045;
    addStitches(sofa, plan.seatWidth * 0.72, x, 0.44, plan.depth * 0.4, thread);
    addWelt(sofa, plan.seatWidth * 0.82, x, 0.4, plan.depth * 0.42, "x", thread);
    const back = addCushion(
      sofa,
      plan.seatWidth * 0.92,
      plan.back,
      0.15,
      x,
      0.42 + plan.back / 2,
      -plan.depth * 0.36,
      cloth,
      0.05,
    );
    back.rotation.x = plan.recline;
    addWelt(sofa, plan.back * 0.7, x, 0.5 + plan.back * 0.15, -plan.depth * 0.27, "y", thread);
    if (plan.buttons) addButtons(sofa, x, 0.58, -plan.depth * 0.27, wood);
    addPillow(
      sofa,
      x + (index % 2 === 0 ? -0.05 : 0.05),
      0.5 + plan.back * 0.08,
      -plan.depth * 0.08,
      pillow,
      index % 2 === 0 ? -0.14 : 0.14,
    );
  }

  if (plan.arm === "track" || plan.arm === "low") {
    const height = plan.arm === "low" ? 0.26 : 0.42;
    const sides = plan.chaise === "both" ? [] : plan.chaise === "right" ? [-1] : [-1, 1];
    for (const side of sides) {
      addCushion(
        sofa,
        armW,
        height,
        plan.depth * 0.96,
        side * (span / 2 + armW / 2 + 0.01),
        0.28 + height / 2,
        0.01,
        cloth,
        0.04,
      );
    }
  }

  if (plan.arm === "roll") {
    const roll = new THREE.CylinderGeometry(0.125, 0.125, plan.depth * 0.92, 24);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(roll, cloth);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(side * (span / 2 + 0.11), 0.46, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.part = "body";
      sofa.add(mesh);
    }
  }

  if (plan.chaise !== "none") {
    const sides = plan.chaise === "both" ? [-1, 1] : [1];
    for (const side of sides) addChaise(sofa, plan, side, cloth, pillow, thread, span);
  }

  const reach = baseW * 0.4;
  const front = plan.depth * 0.34;
  const spots: [number, number][] = [
    [-reach, front],
    [reach, front],
    [-reach, -front],
    [reach, -front],
  ];
  if (plan.chaise === "right" || plan.chaise === "both") {
    const x = span / 2 - plan.seatWidth * 0.28;
    spots.push([x + 0.32, 0.82], [x - 0.08, 0.82]);
  }
  if (plan.chaise === "both") {
    const x = -(span / 2 - plan.seatWidth * 0.28);
    spots.push([x - 0.32, 0.82], [x + 0.08, 0.82]);
  }
  addLegs(sofa, spots, wood, plan.legs);
  const shadowDepth = plan.chaise === "none" ? baseD * 0.62 : 1.15;
  groundShadow(sofa, baseW * 0.62, shadowDepth);
  return sofa;
}

function buildOttoman(cloth: THREE.Material, pillow: THREE.Material, wood: THREE.Material) {
  const seat = new THREE.Group();
  const thread = threadMaterial();
  addCushion(seat, 0.62, 0.2, 0.52, 0, 0.26, 0, cloth, 0.07);
  addWelt(seat, 0.48, 0, 0.36, 0.24, "x", thread);
  addStitches(seat, 0.36, 0, 0.37, 0.22, thread);
  const cushion = addCushion(seat, 0.34, 0.12, 0.28, 0, 0.42, 0.02, pillow, 0.06, "pillow");
  cushion.rotation.x = -0.2;
  cushion.name = "kirlent";
  addLegs(
    seat,
    [
      [-0.2, 0.16],
      [0.2, 0.16],
      [-0.2, -0.16],
      [0.2, -0.16],
    ],
    wood,
    0.14,
  );
  groundShadow(seat, 0.42, 0.36);
  return seat;
}

const plans: Record<Exclude<SofaShape, "ottoman" | "modular">, Plan> = {
  modern: { seats: 3, seatWidth: 0.64, depth: 0.86, back: 0.5, arm: "track", buttons: false, chaise: "none", gap: 0.015, legs: 0.16, recline: -0.14 },
  loveseat: { seats: 2, seatWidth: 0.68, depth: 0.86, back: 0.5, arm: "track", buttons: false, chaise: "none", gap: 0.02, legs: 0.16, recline: -0.14 },
  single: { seats: 1, seatWidth: 0.72, depth: 0.84, back: 0.5, arm: "track", buttons: false, chaise: "none", gap: 0, legs: 0.16, recline: -0.12 },
  armchair: { seats: 1, seatWidth: 0.7, depth: 0.8, back: 0.62, arm: "track", buttons: false, chaise: "none", gap: 0, legs: 0.15, recline: -0.16 },
  minimal: { seats: 3, seatWidth: 0.66, depth: 0.8, back: 0.36, arm: "low", buttons: false, chaise: "none", gap: 0.01, legs: 0.18, recline: -0.06 },
  sectional: { seats: 2, seatWidth: 0.66, depth: 0.84, back: 0.48, arm: "track", buttons: false, chaise: "right", gap: 0, legs: 0.15, recline: -0.12 },
  ushape: { seats: 2, seatWidth: 0.62, depth: 0.8, back: 0.46, arm: "low", buttons: false, chaise: "both", gap: 0, legs: 0.15, recline: -0.1 },
  chesterfield: { seats: 3, seatWidth: 0.58, depth: 0.82, back: 0.56, arm: "roll", buttons: true, chaise: "none", gap: 0.01, legs: 0.12, recline: -0.06 },
};

function buildModular(cloth: THREE.Material, pillow: THREE.Material, wood: THREE.Material) {
  const sofa = new THREE.Group();
  for (const x of [-0.78, 0, 0.78]) {
    const module = buildFromPlan(
      { seats: 1, seatWidth: 0.66, depth: 0.82, back: 0.46, arm: "none", buttons: false, chaise: "none", gap: 0, legs: 0.15, recline: -0.12 },
      cloth,
      pillow,
      wood,
    );
    module.position.x = x;
    sofa.add(module);
  }
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.035, 0.06),
    wood,
  );
  rail.position.set(0, 0.18, -0.28);
  rail.castShadow = true;
  rail.userData.part = "leg";
  sofa.add(rail);
  return sofa;
}

export type ExtraSofa = SofaShape;

export function buildSofa(
  shape: SofaShape,
  cloth: THREE.Material,
  pillow: THREE.Material,
  wood: THREE.Material,
) {
  if (shape === "ottoman") return buildOttoman(cloth, pillow, wood);
  if (shape === "modular") return buildModular(cloth, pillow, wood);
  return buildFromPlan(plans[shape], cloth, pillow, wood);
}

export function buildExtraSofa(
  style: ExtraSofa,
  cloth: THREE.Material,
  pillow: THREE.Material,
  wood: THREE.Material,
) {
  return buildSofa(style, cloth, pillow, wood);
}
