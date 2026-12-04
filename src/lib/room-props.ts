import * as THREE from "three";
import { buildExtraSofa, type ExtraSofa } from "@/lib/build-sofas";
import { makeLeafMaterial } from "@/lib/surface-textures";

export type PiecePose = { x: number; z: number; yaw: number };

export type TableStyle = "coffee" | "side" | "dining" | "console";
export type RugStyle = "round" | "woven" | "fluffy" | "pattern";

export type StandFinish = "oak" | "walnut" | "lacquer" | "stone" | "anthracite" | "black";

export const standFinishes: { id: StandFinish; name: string; hex: string }[] = [
  { id: "oak", name: "Meşe", hex: "#c4a574" },
  { id: "walnut", name: "Ceviz", hex: "#5c3a24" },
  { id: "lacquer", name: "Kırık beyaz lake", hex: "#f4f1ea" },
  { id: "stone", name: "Taş/gri", hex: "#b7b2aa" },
  { id: "anthracite", name: "Antrasit", hex: "#3a3d40" },
  { id: "black", name: "Mat siyah", hex: "#1c1c1c" },
];

export type PlacedKind =
  | { group: "sofa"; style: ExtraSofa }
  | { group: "table"; style: TableStyle }
  | { group: "rug"; style: RugStyle }
  | { group: "tv" }
  | { group: "plant" };

export type PlacedItem = {
  id: string;
  name: string;
  kind: PlacedKind;
  pose: PiecePose;
  finish: StandFinish;
};

export const sofaChoices: { name: string; style: ExtraSofa }[] = [
  { name: "Modern Üçlü", style: "modern" },
  { name: "Chesterfield", style: "chesterfield" },
  { name: "Köşe Takımı", style: "sectional" },
  { name: "Berjer", style: "armchair" },
  { name: "Tekli Koltuk", style: "single" },
  { name: "Puf", style: "ottoman" },
];

export const tableChoices: { name: string; style: TableStyle }[] = [
  { name: "Orta Sehpa", style: "coffee" },
  { name: "Yan Sehpa", style: "side" },
  { name: "Yemek Masası", style: "dining" },
  { name: "Tablo/Konsol", style: "console" },
];

export const rugChoices: { name: string; style: RugStyle }[] = [
  { name: "Yuvarlak Halı", style: "round" },
  { name: "Dikdörtgen Dokuma Halı", style: "woven" },
  { name: "Tüylü/Yün Halı", style: "fluffy" },
  { name: "Desenli Halı", style: "pattern" },
];

export function piecePose(kind: PlacedKind, index: number): PiecePose {
  if (kind.group === "tv") return { x: 2.35, z: -2.4, yaw: 0 };
  if (kind.group === "plant") return { x: -2.45, z: -1.55, yaw: 0 };
  if (kind.group === "rug") {
    return { x: -0.4 + (index % 3) * 0.45, z: 0.15, yaw: kind.style === "round" ? 0 : 0.15 };
  }
  if (kind.group === "table") {
    if (kind.style === "side") return { x: 1.55, z: 0.15, yaw: 0 };
    if (kind.style === "dining") return { x: 0, z: 1.45, yaw: 0 };
    if (kind.style === "console") return { x: 2.15, z: -2.15, yaw: -Math.PI / 2 };
    return { x: 0, z: 1.15, yaw: 0 };
  }
  return { x: -1.85, z: 0.2 + (index % 2) * 0.35, yaw: 0.45 };
}

function canvasMap(draw: (context: CanvasRenderingContext2D) => void, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const material = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 });
  if (!context) return material;
  draw(context);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  material.map = map;
  return material;
}

function buildRug(style: RugStyle) {
  const group = new THREE.Group();
  if (style === "round") {
    const face = canvasMap((context) => {
      context.fillStyle = "#efe2cf";
      context.fillRect(0, 0, 256, 256);
      context.strokeStyle = "#c4a27a";
      context.lineWidth = 10;
      context.beginPath();
      context.arc(128, 128, 96, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(120,82,48,0.25)";
      context.lineWidth = 2;
      for (let radius = 30; radius < 90; radius += 14) {
        context.beginPath();
        context.arc(128, 128, radius, 0, Math.PI * 2);
        context.stroke();
      }
    });
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), face);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.03;
    rug.receiveShadow = true;
    group.add(rug);
    return group;
  }

  const fluffy = style === "fluffy";
  const face = canvasMap((context) => {
    if (style === "pattern") {
      context.fillStyle = "#f4efe6";
      context.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 4; y += 1) {
        for (let x = 0; x < 4; x += 1) {
          context.fillStyle = (x + y) % 2 === 0 ? "#8a3d32" : "#2f4a62";
          context.beginPath();
          context.moveTo(32 + x * 64, 8 + y * 64);
          context.lineTo(56 + x * 64, 32 + y * 64);
          context.lineTo(32 + x * 64, 56 + y * 64);
          context.lineTo(8 + x * 64, 32 + y * 64);
          context.fill();
        }
      }
      return;
    }
    context.fillStyle = fluffy ? "#f7f1e8" : "#e7d3b4";
    context.fillRect(0, 0, 256, 256);
    if (fluffy) {
      for (let index = 0; index < 180; index += 1) {
        context.fillStyle = index % 2 ? "rgba(255,255,255,0.45)" : "rgba(150,120,80,0.18)";
        context.beginPath();
        context.arc((index * 37) % 256, (index * 19) % 256, 7, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    context.strokeStyle = "rgba(120,78,40,0.35)";
    for (let line = 0; line < 256; line += 6) {
      context.beginPath();
      context.moveTo(0, line);
      context.lineTo(256, line);
      context.stroke();
    }
  }, fluffy ? 2 : 1.4);
  face.roughness = fluffy ? 1 : 0.86;
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(style === "woven" ? 2.2 : 1.85, fluffy ? 0.06 : 0.03, 1.35),
    face,
  );
  rug.position.y = fluffy ? 0.04 : 0.028;
  rug.receiveShadow = true;
  rug.castShadow = fluffy;
  group.add(rug);
  if (style === "woven") {
    const fringe = canvasMap((context) => {
      context.fillStyle = "#d7c2a4";
      context.fillRect(0, 0, 256, 256);
      context.strokeStyle = "#b08960";
      for (let x = 4; x < 256; x += 6) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, 256);
        context.stroke();
      }
    });
    for (const z of [-0.7, 0.7]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 0.06), fringe);
      edge.position.set(0, 0.03, z);
      edge.receiveShadow = true;
      group.add(edge);
    }
  }
  return group;
}

function sheenWood(wood: THREE.Material) {
  const source = wood as THREE.MeshStandardMaterial;
  return new THREE.MeshPhysicalMaterial({
    map: source.map ?? null,
    color: "#ffffff",
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.28,
    clearcoatRoughness: 0.28,
  });
}

function contactShadow(radius: number) {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({
      color: "#2c241e",
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  return shadow;
}

function buildTable(style: TableStyle, wood: THREE.Material) {
  const table = new THREE.Group();
  table.add(contactShadow(style === "side" ? 0.32 : style === "dining" ? 0.95 : 0.7));
  const topMat = sheenWood(wood);
  const addTop = (width: number, depth: number, y: number) => {
    const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, depth), topMat);
    top.position.y = y;
    top.castShadow = true;
    top.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.02, depth - 0.04), wood);
    lip.position.y = y - 0.03;
    lip.castShadow = true;
    table.add(top, lip);
  };
  const addLeg = (x: number, z: number, height: number, y: number) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, height, 12), wood);
    leg.position.set(x, y, z);
    leg.castShadow = true;
    table.add(leg);
  };

  if (style === "side") {
    addTop(0.46, 0.46, 0.55);
    addLeg(0, 0, 0.5, 0.26);
    return table;
  }
  if (style === "dining") {
    addTop(1.55, 0.86, 0.74);
    for (const [x, z] of [
      [-0.64, -0.32],
      [0.64, -0.32],
      [-0.64, 0.32],
      [0.64, 0.32],
    ] as const) {
      addLeg(x, z, 0.7, 0.36);
    }
    return table;
  }
  if (style === "console") {
    addTop(1.4, 0.38, 0.74);
    for (const x of [-0.58, 0.58]) addLeg(x, 0, 0.7, 0.36);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.5, 0.04),
      new THREE.MeshStandardMaterial({ color: "#3d342c", roughness: 0.5 }),
    );
    frame.position.set(0, 1.12, -0.12);
    frame.castShadow = true;
    const art = canvasMap((context) => {
      const sky = context.createLinearGradient(0, 0, 0, 180);
      sky.addColorStop(0, "#d7e6f4");
      sky.addColorStop(1, "#f6efe4");
      context.fillStyle = sky;
      context.fillRect(0, 0, 256, 256);
      context.fillStyle = "#7f9a6a";
      context.beginPath();
      context.moveTo(0, 190);
      context.lineTo(90, 120);
      context.lineTo(150, 170);
      context.lineTo(256, 100);
      context.lineTo(256, 256);
      context.lineTo(0, 256);
      context.fill();
    });
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.36), art);
    picture.position.set(0, 1.12, -0.09);
    table.add(frame, picture);
    return table;
  }

  addTop(1.16, 0.64, 0.42);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.5), wood);
  apron.position.y = 0.36;
  apron.castShadow = true;
  table.add(apron);
  for (const [x, z] of [
    [-0.48, -0.24],
    [0.48, -0.24],
    [-0.48, 0.24],
    [0.48, 0.24],
  ] as const) {
    addLeg(x, z, 0.36, 0.18);
  }
  return table;
}

function standMaterial(finish: StandFinish) {
  if (finish === "lacquer") {
    return new THREE.MeshPhysicalMaterial({
      color: "#f4f1ea",
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
  }
  if (finish === "stone") {
    return canvasMap((context) => {
      context.fillStyle = "#c2bdb4";
      context.fillRect(0, 0, 256, 256);
      for (let index = 0; index < 80; index += 1) {
        context.fillStyle = index % 2 ? "rgba(255,255,255,0.18)" : "rgba(70,68,64,0.16)";
        context.fillRect((index * 29) % 256, (index * 17) % 256, 18, 8);
      }
    });
  }
  if (finish === "anthracite") {
    return new THREE.MeshStandardMaterial({ color: "#3a3d40", roughness: 0.42, metalness: 0.28 });
  }
  if (finish === "black") {
    return new THREE.MeshStandardMaterial({ color: "#1a1a1a", roughness: 0.88, metalness: 0.04 });
  }
  const dark = finish === "walnut";
  const face = canvasMap((context) => {
    context.fillStyle = dark ? "#5c3a24" : "#c4a574";
    context.fillRect(0, 0, 256, 256);
    for (let line = 0; line < 36; line += 1) {
      context.strokeStyle = dark ? "rgba(30,16,8,0.45)" : "rgba(92,58,24,0.35)";
      context.lineWidth = line % 5 === 0 ? 2 : 1;
      const y = (line * 7) % 256;
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(80, y + 6, 170, y - 4, 256, y + 2);
      context.stroke();
    }
  }, 1.6);
  face.roughness = dark ? 0.38 : 0.42;
  face.metalness = 0.06;
  return face;
}

function buildTelevision(finish: StandFinish) {
  const tv = new THREE.Group();
  const cabinetMat = standMaterial(finish);
  const metal = new THREE.MeshStandardMaterial({ color: "#c5c8cc", roughness: 0.28, metalness: 0.82 });
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 0.46), cabinetMat);
  cabinet.position.y = 0.22;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.22, 0.01),
    new THREE.MeshStandardMaterial({ color: "#1c1a18", roughness: 0.5 }),
  );
  door.position.set(0, 0.22, 0.23);
  for (const x of [-0.34, 0.34]) {
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.012), metal);
    pull.position.set(x, 0.22, 0.24);
    tv.add(pull);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.36), metal);
  foot.position.y = 0.03;
  foot.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 12), metal);
  neck.position.set(0, 0.46, 0);
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.76, 0.045),
    new THREE.MeshStandardMaterial({ color: "#121110", roughness: 0.28, metalness: 0.55 }),
  );
  bezel.position.set(0, 0.92, 0);
  bezel.castShadow = true;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.64),
    new THREE.MeshStandardMaterial({
      color: "#0c1c2c",
      emissive: "#16324c",
      emissiveIntensity: 0.4,
      roughness: 0.16,
      metalness: 0.2,
    }),
  );
  screen.position.set(0, 0.92, 0.026);
  const glare = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.64),
    new THREE.MeshPhysicalMaterial({
      color: "#f4fbff",
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
  );
  glare.position.set(0, 0.92, 0.03);
  tv.add(contactShadow(0.78), cabinet, door, foot, neck, bezel, screen, glare);
  return tv;
}

function buildPlant() {
  const plant = new THREE.Group();
  const ceramic = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.24, metalness: 0.04 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 28), ceramic);
  pot.position.y = 0.17;
  pot.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 10, 28), ceramic);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.34;
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 20),
    new THREE.MeshStandardMaterial({ color: "#3a2a1c", roughness: 1 }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.33;
  const glaze = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.012, 8, 24),
    new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.08,
      transparent: true,
      opacity: 0.35,
      clearcoat: 1,
    }),
  );
  glaze.rotation.x = Math.PI / 2;
  glaze.position.y = 0.22;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.022, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: "#3d6b3a", roughness: 0.7 }),
  );
  stem.position.y = 0.5;
  stem.castShadow = true;
  plant.add(contactShadow(0.28), pot, rim, soil, glaze, stem);
  const broad = makeLeafMaterial("#3d8a4e");
  const deep = makeLeafMaterial("#246338");
  for (let index = 0; index < 12; index += 1) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.58), index % 2 ? deep : broad);
    const angle = (index / 12) * Math.PI * 2;
    leaf.position.set(Math.cos(angle) * 0.1, 0.62 + (index % 3) * 0.16, Math.sin(angle) * 0.1);
    leaf.rotation.y = angle;
    leaf.rotation.z = 0.35 + (index % 3) * 0.15;
    leaf.castShadow = true;
    plant.add(leaf);
  }
  return plant;
}

export function buildPlaced(
  kind: PlacedKind,
  cloth: THREE.Material,
  wood: THREE.Material,
  finish: StandFinish,
) {
  if (kind.group === "sofa") {
    const sofa = new THREE.Group();
    sofa.add(contactShadow(kind.style === "ottoman" || kind.style === "single" ? 0.55 : 1.15));
    sofa.add(buildExtraSofa(kind.style, cloth, wood));
    return sofa;
  }
  if (kind.group === "table") return buildTable(kind.style, wood);
  if (kind.group === "rug") return buildRug(kind.style);
  if (kind.group === "tv") return buildTelevision(finish);
  return buildPlant();
}
