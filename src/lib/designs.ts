import type { StudioSnapshot } from "@/lib/customer-scenes";
import { shrinkDataUrl } from "@/lib/image-file";
import { supabaseBrowser } from "@/lib/supabase";

const LIST_KEY = "kumas-dukkani-tasarim-v1";
const DRAFT_KEY = "kumas-dukkani-taslak-v1";

export type SavedDesign = {
  id: string;
  name: string;
  fabricId: string;
  scene: StudioSnapshot;
  image: string;
  updatedAt: string;
};

export type DesignDraft = {
  fabricId: string;
  scene: StudioSnapshot;
  updatedAt: string;
};

export function loadLocalDesigns(): SavedDesign[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedDesign[];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const scene = readScene(item.scene);
      const name = String(item.name || "").trim();
      if (!scene || !name) return [];
      return [
        {
          id: String(item.id || crypto.randomUUID()),
          name,
          fabricId: String(item.fabricId || ""),
          scene,
          image: imageOrEmpty(item.image),
          updatedAt: String(item.updatedAt || new Date().toISOString()),
        },
      ];
    });
  } catch {
    return [];
  }
}

export function loadDraft(): DesignDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesignDraft;
    const scene = readScene(parsed.scene);
    if (!scene) return null;
    return {
      fabricId: String(parsed.fabricId || ""),
      scene,
      updatedAt: String(parsed.updatedAt || ""),
    };
  } catch {
    return null;
  }
}

export function writeDraft(draft: DesignDraft) {
  const previous = window.localStorage.getItem(DRAFT_KEY);
  const next = JSON.stringify(draft);
  if (previous === next) return;
  window.localStorage.setItem(DRAFT_KEY, next);
}

export async function writeLocalDesigns(designs: SavedDesign[]) {
  const packed = await Promise.all(
    designs.map(async (item) => {
      if (!item.image.startsWith("data:image")) return item;
      try {
        const image = await shrinkDataUrl(item.image, 720, 0.66);
        return { ...item, image };
      } catch {
        return { ...item, image: "" };
      }
    }),
  );
  window.localStorage.setItem(LIST_KEY, JSON.stringify(packed));
  return packed;
}

export async function fetchCloudDesigns(): Promise<SavedDesign[]> {
  const supabase = supabaseBrowser();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("designs")
    .select("id,name,fabric_id,scene,image,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Tasarımlar açılamadı.");
  return (data ?? []).flatMap((row) => {
    const scene = readScene(row.scene);
    const name = String(row.name || "").trim();
    if (!scene || !name) return [];
    return [
      {
        id: String(row.id),
        name,
        fabricId: String(row.fabric_id || ""),
        scene,
        image: imageOrEmpty(row.image),
        updatedAt: String(row.updated_at || new Date().toISOString()),
      },
    ];
  });
}

export async function upsertCloudDesign(design: SavedDesign) {
  const supabase = supabaseBrowser();
  if (!supabase) throw new Error("Bulut ayarı yok.");
  const image = design.image.startsWith("data:image")
    ? await shrinkDataUrl(design.image, 720, 0.66).catch(() => "")
    : "";
  const { error } = await supabase.from("designs").upsert({
    id: design.id,
    name: design.name,
    fabric_id: design.fabricId,
    scene: design.scene,
    image,
    updated_at: design.updatedAt,
  });
  if (error) throw new Error("Hesaba yazılamadı.");
  return { ...design, image };
}

export async function deleteCloudDesign(id: string) {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  const { error } = await supabase.from("designs").delete().eq("id", id);
  if (error) throw new Error("Kayıt silinemedi.");
}

export function mergeDesigns(cloud: SavedDesign[], local: SavedDesign[]) {
  const seen = new Set(cloud.map((item) => item.id));
  return [...cloud, ...local.filter((item) => !seen.has(item.id))].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

function imageOrEmpty(value: unknown) {
  return typeof value === "string" && value.startsWith("data:image") ? value : "";
}

function readScene(value: StudioSnapshot | undefined): StudioSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const pose = value.sofaPose;
  if (!pose || typeof pose.x !== "number" || typeof pose.z !== "number" || typeof pose.yaw !== "number") {
    return null;
  }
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
