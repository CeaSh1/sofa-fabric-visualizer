export const colorFamilies = [
  "Bej",
  "Mavi",
  "Yeşil",
  "Toprak",
  "Pembe",
  "Koyu",
] as const;

export const textures = [
  "Keten",
  "Kadife",
  "Bukle",
  "Şönil",
  "Deri",
  "Tüvit",
  "Pamuk",
] as const;

export const environments = [
  "Salon",
  "Yatak odası",
  "Ofis",
  "Otel",
  "Kafe",
] as const;

export const stockLevels = ["Stokta", "Az kaldı", "Siparişte", "Tükendi"] as const;

export type ColorFamily = (typeof colorFamilies)[number];
export type Texture = (typeof textures)[number];
export type Environment = (typeof environments)[number];
export type StockLevel = (typeof stockLevels)[number];

export type Fabric = {
  id: string;
  code: string;
  name: string;
  colorName: string;
  colorFamily: ColorFamily;
  texture: Texture;
  environment: Environment;
  pricePerMeter: number;
  hex: string;
  rgb: [number, number, number];
  note: string;
  trait: string;
  hidden: boolean;
  stock: StockLevel;
  leadDays: number;
  stainProof: boolean;
  petSafe: boolean;
  image?: string;
};

export type FabricInput = Omit<Fabric, "rgb">;

function rgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function fabric(
  entry: Omit<
    Fabric,
    "rgb" | "code" | "environment" | "hidden" | "trait" | "stock" | "leadDays" | "stainProof" | "petSafe"
  >,
): Omit<Fabric, "code" | "environment" | "hidden" | "trait" | "stock" | "leadDays" | "stainProof" | "petSafe"> {
  return { ...entry, rgb: rgb(entry.hex) };
}

export function formatLira(amount: number) {
  const formatted = new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${formatted} TL`;
}

const traitByTexture: Record<Texture, string> = {
  Deri: "Silinebilir",
  Kadife: "Leke tutmaz",
  Şönil: "Leke tutmaz",
  Keten: "Nefes alır",
  Pamuk: "Yıkanabilir",
  Bukle: "Dayanıklı",
  Tüvit: "Dayanıklı",
};

const martindaleByTexture: Record<Texture, number> = {
  Deri: 100000,
  Şönil: 50000,
  Kadife: 40000,
  Tüvit: 30000,
  Bukle: 25000,
  Pamuk: 20000,
  Keten: 15000,
};

export function martindaleFor(texture: string) {
  if (texture in martindaleByTexture) return martindaleByTexture[texture as Texture];
  return 20000;
}

export function formatMartindale(value: number) {
  return `${new Intl.NumberFormat("tr-TR").format(value)} Martindale`;
}

export function fabricTrait(item: { trait?: string; texture?: string }) {
  const written = item.trait?.trim();
  if (written) return written;
  if (item.texture && item.texture in traitByTexture) {
    return traitByTexture[item.texture as Texture];
  }
  return "Dayanıklı";
}

const baseFabrics = [
  fabric({
    id: "yulaf-keten",
    name: "Yulaf Keten",
    colorName: "Açık bej",
    colorFamily: "Bej",
    texture: "Keten",
    pricePerMeter: 550,
    hex: "#d4c4ae",
    note: "Günlük koltuklar için sade, açık bej keten.",
  }),
  fabric({
    id: "kirik-beyaz",
    name: "Kırık Beyaz",
    colorName: "Kırık beyaz",
    colorFamily: "Bej",
    texture: "Pamuk",
    pricePerMeter: 420,
    hex: "#f4efe6",
    note: "Odayı aydınlık tutan temiz pamuk.",
  }),
  fabric({
    id: "tas-sonil",
    name: "Taş Şönil",
    colorName: "Taş",
    colorFamily: "Bej",
    texture: "Şönil",
    pricePerMeter: 780,
    hex: "#b7aea3",
    note: "Yumuşak, taş rengi şönil.",
  }),
  fabric({
    id: "bulut-bukle",
    name: "Bulut Bukle",
    colorName: "Bulut",
    colorFamily: "Bej",
    texture: "Bukle",
    pricePerMeter: 980,
    hex: "#efe8de",
    note: "Kabarık dokulu, neredeyse beyaz bukle.",
  }),
  fabric({
    id: "lacivert-kadife",
    name: "Lacivert Kadife",
    colorName: "Lacivert",
    colorFamily: "Mavi",
    texture: "Kadife",
    pricePerMeter: 1350,
    hex: "#1d3557",
    note: "Koyu lacivert kadife. Kıvrımlarda hafif parlar.",
  }),
  fabric({
    id: "deniz-mavisi",
    name: "Deniz Mavisi",
    colorName: "Deniz mavisi",
    colorFamily: "Mavi",
    texture: "Keten",
    pricePerMeter: 620,
    hex: "#7f97a4",
    note: "Yıkanmış mavi keten. Açık duvarla iyi durur.",
  }),
  fabric({
    id: "adacayi-kadife",
    name: "Adaçayı Kadife",
    colorName: "Adaçayı",
    colorFamily: "Yeşil",
    texture: "Kadife",
    pricePerMeter: 1280,
    hex: "#6d7f5e",
    note: "Orta tonda yeşil kadife.",
  }),
  fabric({
    id: "zeytin-tuvit",
    name: "Zeytin Tüvit",
    colorName: "Zeytin",
    colorFamily: "Yeşil",
    texture: "Tüvit",
    pricePerMeter: 890,
    hex: "#5c613c",
    note: "Zeytin ve yosun benekli tüvit.",
  }),
  fabric({
    id: "orman-sonil",
    name: "Orman Şönil",
    colorName: "Orman yeşili",
    colorFamily: "Yeşil",
    texture: "Şönil",
    pricePerMeter: 920,
    hex: "#2f4636",
    note: "Koyu yeşil, sık dokulu şönil.",
  }),
  fabric({
    id: "kiremit-pamuk",
    name: "Kiremit Pamuk",
    colorName: "Kiremit",
    colorFamily: "Toprak",
    texture: "Pamuk",
    pricePerMeter: 540,
    hex: "#c4654a",
    note: "Pişmiş toprak rengi pamuk.",
  }),
  fabric({
    id: "deve-tuyu-deri",
    name: "Deve Tüyü Deri",
    colorName: "Deve tüyü",
    colorFamily: "Toprak",
    texture: "Deri",
    pricePerMeter: 2150,
    hex: "#a67c52",
    note: "Düz deve tüyü deri, hafif parlak.",
  }),
  fabric({
    id: "hardal-bukle",
    name: "Hardal Bukle",
    colorName: "Hardal",
    colorFamily: "Toprak",
    texture: "Bukle",
    pricePerMeter: 1050,
    hex: "#c6963a",
    note: "Canlı hardal rengi, ilmekli bukle.",
  }),
  fabric({
    id: "pudra-keten",
    name: "Pudra Keten",
    colorName: "Pudra",
    colorFamily: "Pembe",
    texture: "Keten",
    pricePerMeter: 590,
    hex: "#e4b7b0",
    note: "Açık pudra rengi keten.",
  }),
  fabric({
    id: "gul-kadife",
    name: "Gül Kadife",
    colorName: "Gül",
    colorFamily: "Pembe",
    texture: "Kadife",
    pricePerMeter: 1320,
    hex: "#a85d68",
    note: "Tok gül rengi kadife. Pastel değil.",
  }),
  fabric({
    id: "antrasit-tuvit",
    name: "Antrasit Tüvit",
    colorName: "Antrasit",
    colorFamily: "Koyu",
    texture: "Tüvit",
    pricePerMeter: 910,
    hex: "#3a3936",
    note: "Koyu gri tüvit. Arada açık iplikler var.",
  }),
  fabric({
    id: "siyah-deri",
    name: "Siyah Deri",
    colorName: "Siyah",
    colorFamily: "Koyu",
    texture: "Deri",
    pricePerMeter: 2350,
    hex: "#1a1c22",
    note: "Siyaha yakın deri, düz parlaklık.",
  }),
];

const catalogDetails: Record<string, { code: string; environment: Environment }> = {
  "yulaf-keten": { code: "KL-101", environment: "Salon" },
  "kirik-beyaz": { code: "PM-102", environment: "Yatak odası" },
  "tas-sonil": { code: "SN-103", environment: "Salon" },
  "bulut-bukle": { code: "BK-104", environment: "Kafe" },
  "lacivert-kadife": { code: "KD-201", environment: "Otel" },
  "deniz-mavisi": { code: "KL-202", environment: "Salon" },
  "adacayi-kadife": { code: "KD-301", environment: "Ofis" },
  "zeytin-tuvit": { code: "TV-302", environment: "Ofis" },
  "orman-sonil": { code: "SN-303", environment: "Salon" },
  "kiremit-pamuk": { code: "PM-401", environment: "Kafe" },
  "deve-tuyu-deri": { code: "DR-402", environment: "Ofis" },
  "hardal-bukle": { code: "BK-403", environment: "Kafe" },
  "pudra-keten": { code: "KL-501", environment: "Yatak odası" },
  "gul-kadife": { code: "KD-502", environment: "Otel" },
  "antrasit-tuvit": { code: "TV-601", environment: "Ofis" },
  "siyah-deri": { code: "DR-602", environment: "Otel" },
};

const catalogCommercial: Record<
  string,
  Pick<Fabric, "stock" | "leadDays" | "stainProof" | "petSafe">
> = {
  "yulaf-keten": { stock: "Stokta", leadDays: 2, stainProof: false, petSafe: false },
  "kirik-beyaz": { stock: "Stokta", leadDays: 3, stainProof: false, petSafe: false },
  "tas-sonil": { stock: "Stokta", leadDays: 4, stainProof: true, petSafe: true },
  "bulut-bukle": { stock: "Az kaldı", leadDays: 12, stainProof: false, petSafe: false },
  "lacivert-kadife": { stock: "Stokta", leadDays: 5, stainProof: true, petSafe: true },
  "deniz-mavisi": { stock: "Stokta", leadDays: 3, stainProof: false, petSafe: false },
  "adacayi-kadife": { stock: "Az kaldı", leadDays: 10, stainProof: true, petSafe: true },
  "zeytin-tuvit": { stock: "Siparişte", leadDays: 18, stainProof: false, petSafe: true },
  "orman-sonil": { stock: "Stokta", leadDays: 6, stainProof: true, petSafe: true },
  "kiremit-pamuk": { stock: "Stokta", leadDays: 4, stainProof: false, petSafe: false },
  "deve-tuyu-deri": { stock: "Az kaldı", leadDays: 14, stainProof: true, petSafe: false },
  "hardal-bukle": { stock: "Stokta", leadDays: 7, stainProof: false, petSafe: false },
  "pudra-keten": { stock: "Siparişte", leadDays: 16, stainProof: false, petSafe: false },
  "gul-kadife": { stock: "Stokta", leadDays: 5, stainProof: true, petSafe: true },
  "antrasit-tuvit": { stock: "Stokta", leadDays: 4, stainProof: false, petSafe: true },
  "siyah-deri": { stock: "Tükendi", leadDays: 21, stainProof: true, petSafe: false },
};

const commercialByTexture: Record<
  Texture,
  Pick<Fabric, "stock" | "leadDays" | "stainProof" | "petSafe">
> = {
  Kadife: { stock: "Stokta", leadDays: 7, stainProof: true, petSafe: true },
  Şönil: { stock: "Stokta", leadDays: 7, stainProof: true, petSafe: true },
  Keten: { stock: "Stokta", leadDays: 5, stainProof: false, petSafe: false },
  Pamuk: { stock: "Stokta", leadDays: 5, stainProof: false, petSafe: false },
  Bukle: { stock: "Az kaldı", leadDays: 12, stainProof: false, petSafe: false },
  Tüvit: { stock: "Siparişte", leadDays: 14, stainProof: false, petSafe: true },
  Deri: { stock: "Az kaldı", leadDays: 14, stainProof: true, petSafe: false },
};

export function commercialFor(id: string, texture: Texture) {
  return catalogCommercial[id] ?? commercialByTexture[texture];
}

export const seedFabrics: Fabric[] = baseFabrics.map((item) => ({
  ...item,
  code: catalogDetails[item.id].code,
  environment: catalogDetails[item.id].environment,
  trait: fabricTrait({ texture: item.texture }),
  hidden: false,
  ...commercialFor(item.id, item.texture),
}));

export function blankFabric(): FabricInput {
  return {
    id: "",
    code: "",
    name: "",
    colorName: "",
    colorFamily: "Bej",
    texture: "Keten",
    environment: "Salon",
    pricePerMeter: 0,
    hex: "#c4a574",
    note: "",
    trait: "",
    hidden: false,
    stock: "Stokta",
    leadDays: 7,
    stainProof: false,
    petSafe: false,
    image: "",
  };
}

export function hydrateFabric(entry: FabricInput): Fabric {
  const colorFamily = colorFamilies.includes(entry.colorFamily)
    ? entry.colorFamily
    : "Bej";
  const texture = textures.includes(entry.texture) ? entry.texture : "Keten";
  const environment = environments.includes(entry.environment)
    ? entry.environment
    : "Salon";
  const hex = /^#[0-9a-fA-F]{6}$/.test(entry.hex) ? entry.hex : "#c4a574";
  const price = Number(entry.pricePerMeter);
  const commercial = commercialFor(entry.id, texture);
  const lead = Number(entry.leadDays);
  const stock = stockLevels.includes(entry.stock) ? entry.stock : commercial.stock;

  return {
    ...entry,
    colorFamily,
    texture,
    environment,
    hex,
    pricePerMeter: Number.isFinite(price) ? Math.max(0, Math.round(price)) : 0,
    hidden: Boolean(entry.hidden),
    trait: entry.trait?.trim() || fabricTrait({ texture }),
    stock,
    leadDays: Number.isFinite(lead) && lead >= 0 ? Math.round(lead) : commercial.leadDays,
    stainProof: typeof entry.stainProof === "boolean" ? entry.stainProof : commercial.stainProof,
    petSafe: typeof entry.petSafe === "boolean" ? entry.petSafe : commercial.petSafe,
    image: typeof entry.image === "string" && entry.image.startsWith("data:image") ? entry.image : "",
    rgb: rgb(hex),
  };
}

export function swatchStyle(fabricItem: Fabric): {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize?: string;
  backgroundPosition?: string;
} {
  if (fabricItem.image) {
    return {
      backgroundColor: fabricItem.hex,
      backgroundImage: `url("${fabricItem.image}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  const grain =
    "repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(40,24,12,0.12) 0 1px, transparent 1px 5px)";

  switch (fabricItem.texture) {
    case "Keten":
      return { backgroundColor: fabricItem.hex, backgroundImage: grain };
    case "Kadife":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "linear-gradient(155deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.05) 38%, rgba(0,0,0,0.22) 100%)",
      };
    case "Bukle":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.55) 0 3px, transparent 4px), radial-gradient(circle at 70% 60%, rgba(0,0,0,0.18) 0 4px, transparent 5px), radial-gradient(circle at 45% 80%, rgba(255,255,255,0.28) 0 3px, transparent 4px)",
        backgroundSize: "16px 14px, 18px 16px, 13px 15px",
      };
    case "Şönil":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "radial-gradient(circle, rgba(255,255,255,0.22) 0 1px, transparent 1.6px), linear-gradient(180deg, rgba(255,255,255,0.18), rgba(0,0,0,0.12))",
        backgroundSize: "6px 6px, auto",
      };
    case "Deri":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "linear-gradient(115deg, rgba(255,255,255,0.38) 0%, transparent 28%, rgba(0,0,0,0.18) 78%), linear-gradient(90deg, rgba(255,255,255,0.08), transparent 40%, rgba(0,0,0,0.12))",
      };
    case "Tüvit":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.18) 0 2px, transparent 2px 7px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.22) 0 1px, transparent 1px 6px)",
      };
    case "Pamuk":
      return {
        backgroundColor: fabricItem.hex,
        backgroundImage:
          "repeating-linear-gradient(0deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 6px), repeating-linear-gradient(90deg, rgba(0,0,0,0.06) 0 1px, transparent 1px 6px)",
      };
  }
}
