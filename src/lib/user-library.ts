import { hydrateFabric, seedFabrics, type Fabric, type FabricInput } from "@/data/fabrics";
import { shrinkDataUrl } from "@/lib/image-file";
import { supabaseBrowser } from "@/lib/supabase";

const PHOTO_KEY = "kumas-dukkani-koltuk-gorsel-v1";
const seedIds = new Set(seedFabrics.map((item) => item.id));

export type UserSofaPhoto = {
  id: string;
  name: string;
  image: string;
};

export function isPersonalFabric(id: string) {
  return Boolean(id) && !seedIds.has(id);
}

export function loadLocalPhotoSofas(): UserSofaPhoto[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PHOTO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UserSofaPhoto[];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const name = String(item.name || "").trim();
      const image = String(item.image || "");
      if (!name || !image.startsWith("data:image")) return [];
      return [{ id: String(item.id || crypto.randomUUID()), name, image }];
    });
  } catch {
    return [];
  }
}

export function saveLocalPhotoSofas(sofas: UserSofaPhoto[]) {
  window.localStorage.setItem(PHOTO_KEY, JSON.stringify(sofas));
}

export function mergeUserFabrics(current: Fabric[], incoming: FabricInput[]) {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    if (!isPersonalFabric(item.id)) continue;
    map.set(item.id, hydrateFabric(item));
  }
  return [...map.values()];
}

export function mergePhotoSofas(cloud: UserSofaPhoto[], local: UserSofaPhoto[]) {
  const map = new Map<string, UserSofaPhoto>();
  for (const item of local) map.set(item.id, item);
  for (const item of cloud) map.set(item.id, item);
  return [...map.values()];
}

export async function fetchUserFabrics(): Promise<FabricInput[]> {
  const supabase = supabaseBrowser();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("user_fabrics")
    .select("id,payload")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Kumaş listeniz açılamadı.");
  return (data ?? []).flatMap((row) => {
    const payload = row.payload as FabricInput | null;
    if (!payload || typeof payload !== "object") return [];
    return [{ ...payload, id: String(row.id || payload.id || "") }];
  });
}

export async function fetchUserSofas(): Promise<UserSofaPhoto[]> {
  const supabase = supabaseBrowser();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("user_sofas")
    .select("id,name,image")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Koltuk listeniz açılamadı.");
  return (data ?? []).flatMap((row) => {
    const name = String(row.name || "").trim();
    const image = String(row.image || "");
    if (!name || !image.startsWith("data:image")) return [];
    return [{ id: String(row.id), name, image }];
  });
}

export async function upsertUserFabric(userId: string, fabric: Fabric) {
  const supabase = supabaseBrowser();
  if (!supabase) throw new Error("Bulut ayarı yok.");
  const { rgb: _rgb, ...input } = fabric;
  const image = input.image?.startsWith("data:image") ? await packImage(input.image) : "";
  const { error } = await supabase.from("user_fabrics").upsert({
    id: fabric.id,
    user_id: userId,
    payload: { ...input, image },
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Kumaş hesabınıza yazılamadı.");
}

export async function deleteUserFabric(id: string) {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  const { error } = await supabase.from("user_fabrics").delete().eq("id", id);
  if (error) throw new Error("Kumaş hesaptan silinemedi.");
}

export async function upsertUserSofa(userId: string, sofa: UserSofaPhoto) {
  const supabase = supabaseBrowser();
  if (!supabase) throw new Error("Bulut ayarı yok.");
  const image = await packImage(sofa.image);
  const { error } = await supabase.from("user_sofas").upsert({
    id: sofa.id,
    user_id: userId,
    name: sofa.name,
    image,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Koltuk görseli hesabınıza yazılamadı.");
  return { ...sofa, image };
}

export async function deleteUserSofa(id: string) {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  const { error } = await supabase.from("user_sofas").delete().eq("id", id);
  if (error) throw new Error("Koltuk görseli hesaptan silinemedi.");
}

async function packImage(dataUrl: string) {
  let packed = dataUrl;
  for (const edge of [960, 720, 480]) {
    packed = await shrinkDataUrl(dataUrl, edge, 0.66).catch(() => dataUrl);
    if (packed.length <= 350000) return packed;
  }
  throw new Error("Görsel çok büyük. Daha küçük bir fotoğraf seçin.");
}
