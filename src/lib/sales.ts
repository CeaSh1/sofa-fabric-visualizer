import { formatLira, type Fabric, type Texture } from "@/data/fabrics";

export const piecePlans = [
  { id: "triple", name: "3'lü koltuk", metersAt140: 8 },
  { id: "double", name: "2'li koltuk", metersAt140: 5.5 },
  { id: "chair", name: "Berjer", metersAt140: 3.5 },
  { id: "corner", name: "Köşe takımı", metersAt140: 14 },
  { id: "ottoman", name: "Puf", metersAt140: 1.5 },
] as const;

export type PieceId = (typeof piecePlans)[number]["id"];
export type PieceCounts = Record<PieceId, number>;

export const emptyPieces: PieceCounts = {
  triple: 0,
  double: 0,
  chair: 0,
  corner: 0,
  ottoman: 0,
};

export type MeterQuote = {
  cutMeters: number;
  patternMeters: number;
  netMeters: number;
  totalMeters: number;
  amount: number;
  pieces: number;
};

function roundUpTenth(value: number) {
  if (value <= 0) return 0;
  return Math.ceil(value * 10 - 1e-9) / 10;
}

export type CustomSofa = {
  id: string;
  name: string;
  widthCm: number;
  depthCm: number;
  count: number;
};

export function metersForSofaText(name: string): { meters: number; title: string } | null {
  const text = name.toLocaleLowerCase("tr");
  if (!text.trim()) return null;
  if (/puf|ottoman/.test(text)) return { meters: 1.5, title: "Puf" };
  if (/u\s*koltuk|u-koltuk|ushape/.test(text)) return { meters: 14, title: "U koltuk" };
  if (/l\s*köşe|köşe|kose|sectional|modüler|moduler/.test(text)) return { meters: 14, title: "L köşe" };
  if (/berjer|tekli|armchair|minimal/.test(text)) return { meters: 3.5, title: "Berjer" };
  if (/ikili|2\s*'?\s*li|loveseat/.test(text)) return { meters: 5.5, title: "İkili" };
  if (/üçlü|uclu|3\s*'?\s*lü|chester/.test(text)) return { meters: 8, title: "Üçlü" };
  return null;
}

export function metersAt140ForSize(widthCm: number, depthCm: number) {
  const width = Math.max(0, widthCm);
  const depth = Math.max(0, depthCm);
  if (width === 0 || depth === 0) return 0;
  return roundUpTenth((width * depth) / 2600);
}

export function calculateMeters(
  counts: PieceCounts,
  customs: CustomSofa[],
  widthCm: 140 | 280,
  repeatCm: number,
  wastePercent: number,
  pricePerMeter: number,
): MeterQuote {
  const widthFactor = 140 / widthCm;
  let cut = 0;
  let pieces = 0;
  for (const plan of piecePlans) {
    const count = Math.max(0, counts[plan.id] || 0);
    cut += count * plan.metersAt140 * widthFactor;
    pieces += count;
  }
  for (const sofa of customs) {
    const count = Math.max(0, sofa.count || 0);
    const named = metersForSofaText(sofa.name);
    const base = named ? named.meters : metersAt140ForSize(sofa.widthCm, sofa.depthCm);
    cut += count * base * widthFactor;
    pieces += count;
  }
  const repeat = Math.max(0, repeatCm);
  const pattern = pieces * (repeat / 100) * (widthCm >= 280 ? 0.5 : 1);
  const waste = Math.min(80, Math.max(0, wastePercent));
  const netMeters = roundUpTenth(cut + pattern);
  const totalMeters = roundUpTenth(netMeters * (1 + waste / 100));
  return {
    cutMeters: roundUpTenth(cut),
    patternMeters: roundUpTenth(pattern),
    netMeters,
    totalMeters,
    amount: Math.round(totalMeters * Math.max(0, pricePerMeter)),
    pieces,
  };
}

export function formatMeter(value: number) {
  return `${new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} m`;
}

export function formatMoney(amount: number) {
  return `${new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)} TL`;
}

function colorDistance(a: Fabric, b: Fabric) {
  const [ar, ag, ab] = a.rgb;
  const [br, bg, bb] = b.rgb;
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

function scoreFabric(item: Fabric, query: string, selected: Fabric) {
  const q = query.trim().toLocaleLowerCase("tr");
  if (!q) return 0;
  const blob = [item.name, item.colorName, item.colorFamily, item.texture, item.trait, item.code, item.note, item.stock]
    .join(" ")
    .toLocaleLowerCase("tr");
  let score = 0;
  if (blob.includes(q)) score += 8;
  for (const token of q.split(/\s+/)) {
    if (token && blob.includes(token)) score += 4;
  }
  if (q.includes("leke") && item.stainProof) score += 7;
  if (q.includes("leke") && !item.stainProof) score -= 3;
  if (/(evcil|hayvan|kedi|köpek)/.test(q) && item.petSafe) score += 7;
  if (/(stok|hemen|elde)/.test(q) && item.stock === "Stokta") score += 5;
  if (item.id === selected.id && score > 0) score += 1;
  return score;
}

export function suggestFabrics(fabrics: Fabric[], query: string, selected: Fabric) {
  const visible = fabrics.filter((item) => !item.hidden);
  const q = query.trim();
  const matches = q
    ? visible
        .map((item) => ({ item, score: scoreFabric(item, q, selected) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, "tr"))
        .slice(0, 6)
        .map((entry) => entry.item)
    : [];
  const focus = matches[0] ?? selected;
  const alternatives = visible
    .filter((item) => item.id !== focus.id && item.stock !== "Tükendi")
    .map((item) => ({
      item,
      rank:
        colorDistance(item, focus) / 4 +
        (item.texture === focus.texture ? 0 : 80) +
        (item.colorFamily === focus.colorFamily ? 0 : 20) +
        (item.stainProof === focus.stainProof ? 0 : 12) +
        (item.petSafe === focus.petSafe ? 0 : 12) +
        (item.stock === "Stokta" ? 0 : item.stock === "Az kaldı" ? 15 : 40),
    }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 4)
    .map((entry) => entry.item);
  if (!q) return { matches: alternatives, alternatives: [] as Fabric[] };
  return {
    matches,
    alternatives: alternatives.filter((item) => !matches.some((match) => match.id === item.id)),
  };
}

export type QuoteInput = {
  customer: string;
  fabric: Fabric;
  meters: number;
  unitPrice: number;
  discountPercent: number;
  vatPercent: number;
  delivery: string;
  deposit?: string;
};

export function priceQuote(input: QuoteInput) {
  const meters = Math.max(0, input.meters);
  const unit = Math.max(0, input.unitPrice);
  const discountPercent = Math.min(100, Math.max(0, input.discountPercent));
  const vatPercent = Math.min(100, Math.max(0, input.vatPercent));
  const gross = meters * unit;
  const discount = gross * (discountPercent / 100);
  const net = gross - discount;
  const vat = net * (vatPercent / 100);
  return { gross, discount, net, vat, total: net + vat, discountPercent, vatPercent, meters, unit };
}

export function quoteText(input: QuoteInput) {
  const priced = priceQuote(input);
  const customer = input.customer.trim() || "Müşteri";
  const lines = [
    "Kumaş dükkanı — fiyat teklifi",
    `Müşteri: ${customer}`,
    `Kumaş: ${input.fabric.code} ${input.fabric.name}`,
    `Metre: ${formatMeter(priced.meters)}`,
    `Birim fiyat: ${formatLira(priced.unit)}`,
    `Ara toplam: ${formatMoney(priced.gross)}`,
    `İskonto (%${priced.discountPercent}): ${formatMoney(priced.discount)}`,
    `KDV (%${priced.vatPercent}): ${formatMoney(priced.vat)}`,
    `Genel toplam: ${formatMoney(priced.total)}`,
  ];
  if (input.delivery.trim()) lines.push(`Teslim notu: ${input.delivery.trim()}`);
  if (input.deposit?.trim()) lines.push(`Kapora / ödeme: ${input.deposit.trim()}`);
  return lines.join("\n");
}

export type CareCard = {
  id: string;
  title: string;
  stain: string;
  sun: string;
  use: string;
};

export type CareGuide = {
  texture: Texture;
  stain: string;
  sun: string;
  use: string;
};

export const careGuides: CareGuide[] = [
  {
    texture: "Kadife",
    stain:
      "Lekeyi hemen kuru bezle tamponlayın, ovmayın. Kadifenin hav yönünde yumuşak bir fırça gezdirin. Su bazlı lekede hafif nemli bez yeter; ardından kuru bezle kurulayın.",
    sun: "Doğrudan güneş rengi soldurur. Koltuk cam önündeyse perde kullanın ve minderlerin yerini ara sıra değiştirin.",
    use: "Düzenli olarak yumuşak uçla süpürün. Havın yatık kalmaması için fırçayı hep aynı yöne doğru kullanın. Ağır lekeyi kuru temizlemeye bırakın.",
  },
  {
    texture: "Keten",
    stain:
      "Leke tazeyken nemli bez ve bir damla nötr sabunla, sürtmeden silin. Keten lekeyi belli eder; müdahale gecikirse iz kalabilir.",
    sun: "Doğal keten uzun süre güneşte açılır. Pencere önünde kullanılıyorsa perdeyle koruyun.",
    use: "Hafif kırışıklık ketenin doğasıdır. Kılıf yıkanacaksa etiketteki dereceye uyun ve sererek kurutun. Ütü için kumaşın tersinden, düşük ısı kullanın.",
  },
  {
    texture: "Bukle",
    stain:
      "Sıvıyı temiz bir bezle emdirin. İlmekler bozulmasın diye ovmayın ve sert fırça kullanmayın. Ağır lekede kuru temizleme daha güvenlidir.",
    sun: "Açık renk bukle güneşte daha çabuk solar. Uzun süre cam önünde bırakmayın.",
    use: "Tüy ve toz için yumuşak süpürge yeter. Evcil hayvan tırnağı ilmeğe takılabilir; tırmalama olan yerde tercih etmeyin. Islak oturmayı bekletmeyin.",
  },
  {
    texture: "Şönil",
    stain:
      "Leke tutmaz şönilde nemli bezle tamponlamak çoğu günlük lekeyi alır. Havın yatmaması için dairesel ve sert sürtmekten kaçının.",
    sun: "Güneşe orta dayanır. Sürekli cam önünde duran koltukta zamanla ton farkı oluşabilir; perde kullanın.",
    use: "Düzenli havalandırın ve yumuşak uçla süpürün. Dikiş diplerinde biriken tozu nazikçe alın. Sık oturulan yerde minder yönünü değiştirmek aşınmayı dengeler.",
  },
];

export async function copyPlainText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  }
}

export function careNote(card: { title: string; stain: string; sun: string; use: string }) {
  return [
    `${card.title} bakım notu`,
    `Leke temizliği: ${card.stain}`,
    `Güneş koruması: ${card.sun}`,
    `Kullanım: ${card.use}`,
  ].join("\n");
}

export function defaultCareCards(): CareCard[] {
  return careGuides.map((guide) => ({
    id: guide.texture,
    title: guide.texture,
    stain: guide.stain,
    sun: guide.sun,
    use: guide.use,
  }));
}

const CARE_KEY = "kumas-dukkani-bakim-v1";
const CUSTOM_KEY = "kumas-dukkani-ozel-koltuk-v1";

export function loadCareCards(): CareCard[] {
  if (typeof window === "undefined") return defaultCareCards();
  try {
    const raw = window.localStorage.getItem(CARE_KEY);
    if (!raw) return defaultCareCards();
    const parsed = JSON.parse(raw) as CareCard[];
    if (!Array.isArray(parsed)) return defaultCareCards();
    return parsed
      .filter((item) => item && typeof item.id === "string" && typeof item.title === "string")
      .map((item) => ({
        id: item.id,
        title: item.title,
        stain: String(item.stain ?? ""),
        sun: String(item.sun ?? ""),
        use: String(item.use ?? ""),
      }));
  } catch {
    return defaultCareCards();
  }
}

export function saveCareCards(cards: CareCard[]) {
  window.localStorage.setItem(CARE_KEY, JSON.stringify(cards));
}

export function loadCustomSofas(): CustomSofa[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomSofa[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === "string" && typeof item.name === "string")
      .map((item) => ({
        id: item.id,
        name: item.name,
        widthCm: Math.max(0, Number(item.widthCm) || 0),
        depthCm: Math.max(0, Number(item.depthCm) || 0),
        count: Math.max(0, Math.round(Number(item.count) || 0)),
      }));
  } catch {
    return [];
  }
}

export function saveCustomSofas(sofas: CustomSofa[]) {
  window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(sofas));
}
