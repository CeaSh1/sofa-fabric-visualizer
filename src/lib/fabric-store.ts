import {
  hydrateFabric,
  seedFabrics,
  type Fabric,
  type FabricInput,
} from "@/data/fabrics";

const STORAGE_KEY = "kumas-dukkani-v1";

export function loadFabrics(): Fabric[] {
  if (typeof window === "undefined") return seedFabrics;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedFabrics;
    const parsed = JSON.parse(raw) as FabricInput[];
    if (!Array.isArray(parsed) || parsed.length === 0) return seedFabrics;
    return parsed.map((item) => hydrateFabric(item));
  } catch {
    return seedFabrics;
  }
}

export function saveFabrics(fabrics: Fabric[]) {
  const stored: FabricInput[] = fabrics.map(({ rgb: _rgb, ...item }) => item);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
}
