export function turkishColorName(hex: string) {
  const [hue, sat, light] = hexToHsl(hex);
  if (light >= 0.93 && sat < 0.12) return "Beyaz";
  if (light >= 0.84 && sat < 0.2) return "Kırık beyaz";
  if (light <= 0.12) return "Siyah";
  if (sat < 0.1) {
    if (light < 0.28) return "Antrasit";
    if (light < 0.48) return "Koyu gri";
    if (light < 0.72) return "Gri";
    return "Açık gri";
  }
  if (hue < 18) return light < 0.4 ? "Bordo" : light < 0.62 ? "Kiremit" : "Pembe";
  if (hue < 42) return light < 0.45 ? "Kahverengi" : sat > 0.45 ? "Kiremit" : "Deve tüyü";
  if (hue < 70) return light < 0.45 ? "Hardal" : "Sarı";
  if (hue < 95) return light < 0.4 ? "Zeytin" : "Açık yeşil";
  if (hue < 160) return light < 0.35 ? "Orman yeşili" : sat < 0.35 ? "Adaçayı" : "Yeşil";
  if (hue < 195) return "Turkuaz";
  if (hue < 250) return light < 0.35 ? "Lacivert" : sat < 0.28 ? "Deniz mavisi" : "Mavi";
  if (hue < 320) return light > 0.7 ? "Lila" : "Mor";
  return light > 0.72 ? "Pudra" : light > 0.5 ? "Gül" : "Bordo";
}

export const colorSwatches = [
  "#f7f4ef",
  "#f4efe6",
  "#e4d5c2",
  "#d4c4ae",
  "#c4a574",
  "#a67c52",
  "#8a5a3b",
  "#5c3b24",
  "#1a1c22",
  "#3a3936",
  "#7f97a4",
  "#1d3557",
  "#6d7f5e",
  "#2f4636",
  "#c6963a",
  "#c4654a",
  "#a85d68",
  "#e4b7b0",
];

function hexToHsl(hex: string): [number, number, number] {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "c4a574";
  const red = Number.parseInt(value.slice(0, 2), 16) / 255;
  const green = Number.parseInt(value.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const light = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, light];
  const sat = delta / (1 - Math.abs(2 * light - 1));
  let hue = 0;
  if (max === red) hue = ((green - blue) / delta) % 6;
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return [((hue * 60) + 360) % 360, sat, light];
}
