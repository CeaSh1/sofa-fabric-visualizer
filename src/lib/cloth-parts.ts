import { hydrateFabric, type Fabric, type Texture } from "@/data/fabrics";

export const legFinishes = [
  { id: "walnut", name: "Ceviz", hex: "#5c3b24", metalness: 0.08, roughness: 0.55 },
  { id: "oak", name: "Meşe", hex: "#c4a574", metalness: 0.05, roughness: 0.62 },
  { id: "black-metal", name: "Siyah metal", hex: "#1a1a1a", metalness: 0.86, roughness: 0.28 },
  { id: "brass", name: "Pirinç", hex: "#b08d57", metalness: 0.92, roughness: 0.34 },
] as const;

export type LegFinish = (typeof legFinishes)[number]["id"];
export type ClothPart = "body" | "pillow" | "leg";

export function legById(id: string | undefined) {
  return legFinishes.find((item) => item.id === id) ?? legFinishes[0];
}

export type PillowSuggestion = { name: string; tone: string; hex: string };

export function contrastPillows(hex: string, texture: Texture = "Kadife"): PillowSuggestion[] {
  const [hue, sat, light] = hexToHsl(hex);
  const deep = light > 0.55;
  const soft = texture === "Keten" || texture === "Pamuk" || texture === "Bukle";
  const rich = texture === "Kadife" || texture === "Deri" || texture === "Şönil";
  const calm = soft ? 0.12 : 0.16;
  const accent = soft ? 0.28 : rich ? 0.46 : 0.38;
  return [
    {
      name: "Kırık beyaz",
      tone: soft ? "Yumuşak nötr" : "Açık nötr",
      hex: hslToHex(hue, Math.min(sat, calm), deep ? 0.9 : 0.84),
    },
    {
      name: "Karşıt",
      tone: deep ? "Koyu vurgu" : "Açık vurgu",
      hex: hslToHex((hue + 180) % 360, Math.min(accent, sat + 0.08), deep ? 0.34 : 0.76),
    },
    {
      name: "Sıcak toprak",
      tone: rich ? "Doku uyumu" : "Sıcak orta",
      hex: hslToHex((hue + (texture === "Deri" ? 24 : 32)) % 360, Math.min(accent, Math.max(0.16, sat)), deep ? 0.4 : 0.7),
    },
  ];
}

export function pillowFabric(hex: string, name: string, texture: Texture = "Kadife"): Fabric {
  return hydrateFabric({
    id: `kirlent-${hex.replace("#", "")}`,
    code: "Kırlent",
    name,
    colorName: name,
    colorFamily: "Bej",
    texture,
    environment: "Salon",
    pricePerMeter: 0,
    hex,
    note: "Kırlent",
    trait: "",
    hidden: false,
    stock: "Stokta",
    leadDays: 0,
    stainProof: false,
    petSafe: false,
  });
}

export function legFabric(id: string | undefined): Fabric {
  const leg = legById(id);
  return pillowFabric(leg.hex, leg.name, leg.metalness > 0.5 ? "Deri" : "Keten");
}

function hexToHsl(hex: string): [number, number, number] {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "8a5a3b";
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

function hslToHex(hue: number, sat: number, light: number) {
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let red = 0;
  let green = 0;
  let blue = 0;
  if (hue < 60) [red, green, blue] = [c, x, 0];
  else if (hue < 120) [red, green, blue] = [x, c, 0];
  else if (hue < 180) [red, green, blue] = [0, c, x];
  else if (hue < 240) [red, green, blue] = [0, x, c];
  else if (hue < 300) [red, green, blue] = [x, 0, c];
  else [red, green, blue] = [c, 0, x];
  const channel = (value: number) => Math.round((value + m) * 255).toString(16).padStart(2, "0");
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}
