type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  tone: number;
};

const WIDTH = 1440;
const HEIGHT = 900;

const sofaParts: Box[] = [
  { x: 150, y: 430, w: 112, h: 300, r: 48, tone: 0.84 },
  { x: 1038, y: 430, w: 112, h: 300, r: 48, tone: 0.9 },
  { x: 214, y: 336, w: 872, h: 268, r: 34, tone: 0.93 },
  { x: 228, y: 548, w: 844, h: 168, r: 30, tone: 0.78 },
  { x: 248, y: 364, w: 252, h: 204, r: 24, tone: 1 },
  { x: 518, y: 364, w: 264, h: 204, r: 24, tone: 0.98 },
  { x: 798, y: 364, w: 252, h: 204, r: 24, tone: 0.95 },
  { x: 246, y: 534, w: 262, h: 154, r: 24, tone: 0.9 },
  { x: 522, y: 538, w: 262, h: 150, r: 24, tone: 0.87 },
  { x: 796, y: 534, w: 262, h: 154, r: 24, tone: 0.84 },
];

function roundRect(
  context: CanvasRenderingContext2D,
  box: Box,
) {
  const { x, y, w, h, r } = box;
  const radius = Math.min(r, w / 2, h / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function colorAt(tone: number) {
  const red = Math.round(206 * tone);
  const green = Math.round(184 * tone);
  const blue = Math.round(156 * tone);
  return `rgb(${red} ${green} ${blue})`;
}

function drawDecor(context: CanvasRenderingContext2D) {
  const wall = context.createLinearGradient(0, 0, 0, 680);
  wall.addColorStop(0, "#f6f0e7");
  wall.addColorStop(1, "#e5d8c6");
  context.fillStyle = wall;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.fillStyle = "#fbf7f2";
  context.fillRect(980, 70, 340, 390);
  context.fillStyle = "#d7e6ee";
  context.fillRect(998, 88, 146, 168);
  context.fillRect(1156, 88, 146, 168);
  context.fillRect(998, 268, 146, 172);
  context.fillRect(1156, 268, 146, 172);
  context.strokeStyle = "#fbf7f2";
  context.lineWidth = 10;
  context.strokeRect(992, 82, 310, 364);

  const light = context.createLinearGradient(1100, 80, 760, 680);
  light.addColorStop(0, "rgba(255, 236, 196, 0.42)");
  light.addColorStop(1, "rgba(255, 236, 196, 0)");
  context.fillStyle = light;
  context.beginPath();
  context.moveTo(1000, 90);
  context.lineTo(1280, 90);
  context.lineTo(1040, 680);
  context.lineTo(620, 680);
  context.closePath();
  context.fill();

  context.fillStyle = "#f3ece3";
  context.fillRect(78, 108, 196, 236);
  context.fillStyle = "#d9c2a5";
  context.fillRect(96, 126, 160, 200);
  context.fillStyle = "rgba(255,255,255,0.35)";
  context.beginPath();
  context.arc(150, 210, 36, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(120, 72, 48, 0.35)";
  context.fillRect(168, 250, 70, 8);

  const floor = context.createLinearGradient(0, 650, 0, HEIGHT);
  floor.addColorStop(0, "#d7b898");
  floor.addColorStop(1, "#c6a27e");
  context.fillStyle = floor;
  context.fillRect(0, 650, WIDTH, HEIGHT - 650);

  for (let y = 650; y < HEIGHT; y += 34) {
    context.fillStyle = "rgba(90, 52, 28, 0.08)";
    context.fillRect(0, y, WIDTH, 2);
  }

  context.fillStyle = "#f7f2eb";
  context.fillRect(0, 632, WIDTH, 20);

  context.fillStyle = "#cbbba6";
  roundRect(context, { x: 110, y: 735, w: 1120, h: 120, r: 18, tone: 1 });
  context.fill();
  context.strokeStyle = "rgba(255,255,255,0.35)";
  context.lineWidth = 8;
  roundRect(context, { x: 124, y: 748, w: 1092, h: 94, r: 12, tone: 1 });
  context.stroke();

  context.fillStyle = "rgba(70, 46, 28, 0.16)";
  context.beginPath();
  context.ellipse(650, 760, 430, 26, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#6d4c38";
  roundRect(context, { x: 1236, y: 560, w: 130, h: 150, r: 8, tone: 1 });
  context.fill();
  context.fillStyle = "#8a6248";
  context.fillRect(1250, 574, 102, 16);

  context.fillStyle = "#efe6da";
  context.fillRect(1268, 500, 66, 62);
  context.fillStyle = "#6e8b62";
  context.beginPath();
  context.ellipse(1301, 470, 48, 62, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#587454";
  context.beginPath();
  context.ellipse(1272, 490, 28, 40, -0.4, 0, Math.PI * 2);
  context.fill();
}

function drawLegs(context: CanvasRenderingContext2D) {
  for (const x of [214, 430, 860, 1076]) {
    context.fillStyle = "#5a3d2c";
    context.fillRect(x, 692, 24, 78);
    context.fillStyle = "#3d291d";
    context.fillRect(x - 2, 762, 28, 10);
  }
}

function drawSofaImage(context: CanvasRenderingContext2D) {
  for (const part of sofaParts) {
    const gradient = context.createLinearGradient(part.x, part.y, part.x, part.y + part.h);
    gradient.addColorStop(0, colorAt(part.tone * 1.08));
    gradient.addColorStop(0.55, colorAt(part.tone));
    gradient.addColorStop(1, colorAt(part.tone * 0.76));
    context.fillStyle = gradient;
    roundRect(context, part);
    context.fill();
  }

  context.save();
  roundRect(context, sofaParts[3]);
  context.clip();
  const crease = context.createLinearGradient(0, 530, 0, 600);
  crease.addColorStop(0, "rgba(70, 42, 24, 0.28)");
  crease.addColorStop(1, "rgba(70, 42, 24, 0)");
  context.fillStyle = crease;
  context.fillRect(220, 530, 860, 80);
  context.restore();

  context.strokeStyle = "rgba(90, 58, 36, 0.18)";
  context.lineWidth = 3;
  for (const part of sofaParts.slice(4)) {
    roundRect(context, part);
    context.stroke();
  }
}

function drawSofaMask(context: CanvasRenderingContext2D) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#ffffff";
  for (const part of sofaParts) {
    roundRect(context, part);
    context.fill();
  }
}

export function createSampleRoom() {
  const image = document.createElement("canvas");
  image.width = WIDTH;
  image.height = HEIGHT;
  const mask = document.createElement("canvas");
  mask.width = WIDTH;
  mask.height = HEIGHT;

  const imageContext = image.getContext("2d");
  const maskContext = mask.getContext("2d");
  if (!imageContext || !maskContext) {
    return { image, mask };
  }

  drawDecor(imageContext);
  drawLegs(imageContext);
  drawSofaImage(imageContext);
  drawSofaMask(maskContext);

  return { image, mask };
}

export function canvasFromImage(image: HTMLImageElement, maxSide = 1100) {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  context?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function emptyMask(width: number, height: number) {
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  return mask;
}
