import * as THREE from "three";

function canvasTexture(canvas: HTMLCanvasElement, repeat = 1) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  return texture;
}

export function makeWoodMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) {
    return new THREE.MeshStandardMaterial({ color: "#8a5a32", roughness: 0.4, metalness: 0.05 });
  }
  context.fillStyle = "#a56b3c";
  context.fillRect(0, 0, 256, 256);
  for (let line = 0; line < 48; line += 1) {
    const y = (line * 5.4) % 256;
    context.strokeStyle = line % 2 === 0 ? "rgba(92,48,18,0.38)" : "rgba(255,226,186,0.28)";
    context.lineWidth = line % 5 === 0 ? 2.2 : 1;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(70, y + 7, 150, y - 5, 256, y + 2);
    context.stroke();
  }
  context.fillStyle = "rgba(74,36,14,0.35)";
  context.beginPath();
  context.ellipse(168, 92, 14, 9, 0.4, 0, Math.PI * 2);
  context.fill();
  const map = canvasTexture(canvas, 1.4);
  return new THREE.MeshStandardMaterial({
    map,
    color: "#ffffff",
    roughness: 0.36,
    metalness: 0.08,
  });
}

export function makeSkyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const context = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (!context) return texture;
  const sky = context.createLinearGradient(0, 0, 0, 320);
  sky.addColorStop(0, "#6eaddb");
  sky.addColorStop(0.55, "#b7d7ef");
  sky.addColorStop(1, "#e4f1fb");
  context.fillStyle = sky;
  context.fillRect(0, 0, 512, 320);
  const clouds = [
    [80, 90, 90, 28],
    [180, 70, 120, 34],
    [300, 110, 140, 36],
    [420, 80, 80, 24],
    [140, 150, 70, 20],
    [340, 160, 90, 22],
  ] as const;
  for (const [x, y, rx, ry] of clouds) {
    const puff = context.createRadialGradient(x, y, 8, x, y, rx);
    puff.addColorStop(0, "rgba(255,255,255,0.98)");
    puff.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = puff;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }
  return texture;
}

export function makeLeafMaterial(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  if (!context) return material;
  context.clearRect(0, 0, 128, 128);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(64, 8);
  context.bezierCurveTo(112, 30, 108, 96, 64, 120);
  context.bezierCurveTo(20, 96, 16, 30, 64, 8);
  context.fill();
  context.strokeStyle = "rgba(255,255,255,0.35)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(64, 16);
  context.lineTo(64, 112);
  context.stroke();
  material.map = canvasTexture(canvas);
  material.alphaTest = 0.4;
  return material;
}
