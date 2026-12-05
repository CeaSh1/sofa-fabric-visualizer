import type { LegFinish } from "@/lib/cloth-parts";
import { shrinkDataUrl } from "@/lib/image-file";
import type { PiecePose, PlacedItem } from "@/lib/room-props";
import { emptyPieces, type CustomSofa, type PieceCounts } from "@/lib/sales";

const STORAGE_KEY = "kumas-dukkani-sahne-v1";

export type StudioSnapshot = {
  sofaId: string;
  wall: string;
  rug: string;
  curtain: string;
  sofaPose: PiecePose;
  placed: PlacedItem[];
  selected: string;
  pillowId?: string;
  pillowHex?: string;
  pillowName?: string;
  leg?: LegFinish;
  bodyScale?: number;
  bodySheen?: number;
  pillowScale?: number;
  pillowSheen?: number;
  sofaSize?: number;
};

export type SalesRecord = {
  counts: PieceCounts;
  customs: CustomSofa[];
  width: 140 | 280;
  repeat: number;
  waste: number;
  customer: string;
  meters: number;
  unitPrice: number;
  discount: number;
  vat: number;
  delivery: string;
  deposit: string;
  sceneImage: string;
};

export type SavedCustomer = {
  id: string;
  name: string;
  fabricId: string;
  scene: StudioSnapshot;
  sales: SalesRecord;
};

export function emptySalesRecord(unitPrice = 0): SalesRecord {
  return {
    counts: { ...emptyPieces },
    customs: [],
    width: 140,
    repeat: 0,
    waste: 10,
    customer: "",
    meters: 0,
    unitPrice,
    discount: 0,
    vat: 20,
    delivery: "",
    deposit: "",
    sceneImage: "",
  };
}

export function loadCustomers(): SavedCustomer[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedCustomer[];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const scene = normalizeScene(item.scene);
      const sales = normalizeSales(item.sales);
      const name = String(item.name || "").trim();
      if (!scene || !sales || !name) return [];
      return [{ id: String(item.id || crypto.randomUUID()), name, fabricId: String(item.fabricId || ""), scene, sales }];
    });
  } catch {
    return [];
  }
}

export async function saveCustomers(customers: SavedCustomer[]) {
  const packed = await Promise.all(
    customers.map(async (item) => {
      if (!item.sales.sceneImage.startsWith("data:image")) return item;
      try {
        const sceneImage = await shrinkDataUrl(item.sales.sceneImage, 960, 0.68);
        return { ...item, sales: { ...item.sales, sceneImage } };
      } catch {
        return { ...item, sales: { ...item.sales, sceneImage: "" } };
      }
    }),
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(packed));
  return packed;
}

function normalizeScene(value: StudioSnapshot | undefined): StudioSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const pose = value.sofaPose;
  if (!pose || typeof pose.x !== "number") return null;
  return {
    sofaId: value.sofaId || "builtin-modern",
    wall: value.wall || "#f4efe6",
    rug: value.rug || "#d8c3a5",
    curtain: value.curtain || "#efe6d6",
    sofaPose: { x: pose.x, z: pose.z, yaw: pose.yaw },
    placed: Array.isArray(value.placed) ? value.placed : [],
    selected: value.selected || "sofa",
    pillowId: value.pillowId,
    pillowHex: value.pillowHex,
    pillowName: value.pillowName,
    leg: value.leg,
    bodyScale: value.bodyScale,
    bodySheen: value.bodySheen,
    pillowScale: value.pillowScale,
    pillowSheen: value.pillowSheen,
    sofaSize: value.sofaSize,
  };
}

function normalizeSales(value: SalesRecord | undefined): SalesRecord | null {
  if (!value || typeof value !== "object" || !value.counts) return null;
  const counts = { ...emptyPieces };
  for (const key of Object.keys(emptyPieces) as (keyof PieceCounts)[]) {
    const amount = Number(value.counts[key]);
    counts[key] = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  }
  return {
    counts,
    customs: Array.isArray(value.customs) ? value.customs : [],
    width: value.width === 280 ? 280 : 140,
    repeat: numberOr(value.repeat, 0),
    waste: numberOr(value.waste, 10),
    customer: String(value.customer || ""),
    meters: numberOr(value.meters, 0),
    unitPrice: numberOr(value.unitPrice, 0),
    discount: numberOr(value.discount, 0),
    vat: numberOr(value.vat, 20),
    delivery: String(value.delivery || ""),
    deposit: String(value.deposit || ""),
    sceneImage: typeof value.sceneImage === "string" && value.sceneImage.startsWith("data:image") ? value.sceneImage : "",
  };
}

function numberOr(value: number, fallback: number) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}
