import type { Fabric } from "@/data/fabrics";

function clamp(value: number) {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return value;
}

function hash(x: number, y: number) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function textureShift(
  texture: Fabric["texture"],
  x: number,
  y: number,
  lum: number,
) {
  if (texture === "Keten") {
    const thread = (x * 2 + y) % 5 === 0 ? 16 : y % 4 === 0 ? -10 : 0;
    return thread;
  }
  if (texture === "Kadife") {
    return lum > 0.62 ? (lum - 0.62) * 210 : lum < 0.28 ? -18 : 0;
  }
  if (texture === "Bukle") {
    return (hash(x >> 3, y >> 3) - 0.45) * 70;
  }
  if (texture === "Şönil") {
    return (hash(x >> 1, y >> 1) - 0.5) * 28;
  }
  if (texture === "Deri") {
    return lum > 0.78 ? (lum - 0.78) * 260 : 0;
  }
  if (texture === "Tüvit") {
    const speck = hash(x, y);
    if (speck > 0.86) return 48;
    if (speck < 0.1) return -36;
    return (hash(x >> 2, y >> 2) - 0.5) * 16;
  }
  const weave = (x + y) % 2 === 0 ? 8 : -7;
  return weave;
}

export function recolorImage(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  fabric: Fabric,
  gloss = 0.4,
  scale = 1,
) {
  const width = source.width;
  const height = source.height;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  const maskContext = mask.getContext("2d", { willReadFrequently: true });
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const outputContext = output.getContext("2d");

  if (!sourceContext || !maskContext || !outputContext) {
    return output;
  }

  const sourceData = sourceContext.getImageData(0, 0, width, height);
  const maskData = maskContext.getImageData(0, 0, width, height);
  const pixels = sourceData.data;
  const cover = maskData.data;
  const [fr, fg, fb] = fabric.rgb;
  const shadowPower = fabric.texture === "Kadife" || fabric.texture === "Deri" ? 0.72 : 0.9;

  for (let index = 0, pixel = 0; index < pixels.length; index += 4, pixel += 1) {
    const amount = cover[index + 3] / 255;
    if (amount < 0.004) continue;

    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const lum = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
    const shade = Math.pow(Math.min(1, Math.max(0, (lum - 0.04) / 0.92)), shadowPower);
    const x = Math.round((pixel % width) * scale);
    const y = Math.round(((pixel / width) | 0) * scale);
    const shift = textureShift(fabric.texture, x, y, lum) + (gloss - 0.4) * 48;

    let nextRed = fr * shade + shift;
    let nextGreen = fg * shade + shift * 0.96;
    let nextBlue = fb * shade + shift * 0.9;

    if (fabric.texture === "Tüvit" && hash(x, y) > 0.9) {
      nextRed += 30;
      nextGreen += 24;
      nextBlue += 12;
    }

    const keep = 0.07;
    nextRed = nextRed * (1 - keep) + red * keep;
    nextGreen = nextGreen * (1 - keep) + green * keep;
    nextBlue = nextBlue * (1 - keep) + blue * keep;

    pixels[index] = clamp(red * (1 - amount) + nextRed * amount);
    pixels[index + 1] = clamp(green * (1 - amount) + nextGreen * amount);
    pixels[index + 2] = clamp(blue * (1 - amount) + nextBlue * amount);
  }

  outputContext.putImageData(sourceData, 0, 0);
  return output;
}

export function excludeMasks(source: HTMLCanvasElement, blockers: HTMLCanvasElement[]) {
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  const context = copy.getContext("2d");
  if (!context) return copy;
  context.drawImage(source, 0, 0);
  context.globalCompositeOperation = "destination-out";
  for (const blocker of blockers) {
    if (blocker.width > 0 && blocker.height > 0) context.drawImage(blocker, 0, 0, copy.width, copy.height);
  }
  return copy;
}

export function pasteWithin(
  source: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  mask: HTMLCanvasElement,
) {
  const output = document.createElement("canvas");
  output.width = source.width;
  output.height = source.height;
  const context = output.getContext("2d");
  if (!context) return output;
  context.drawImage(source, 0, 0);
  const layer = document.createElement("canvas");
  layer.width = output.width;
  layer.height = output.height;
  const layerContext = layer.getContext("2d");
  if (!layerContext) return output;
  layerContext.drawImage(overlay, 0, 0, layer.width, layer.height);
  layerContext.globalCompositeOperation = "destination-in";
  layerContext.drawImage(mask, 0, 0, layer.width, layer.height);
  context.drawImage(layer, 0, 0);
  return output;
}
