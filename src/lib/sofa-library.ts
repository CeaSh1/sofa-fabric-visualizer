export const sofaCategories = [
  { id: "all", name: "Tümü" },
  { id: "seat", name: "Oturma" },
  { id: "corner", name: "Köşe" },
  { id: "classic", name: "Klasik" },
  { id: "extra", name: "Puf" },
] as const;

export type SofaCategory = (typeof sofaCategories)[number]["id"];

export const builtinSofas = [
  { id: "builtin-modern", name: "Üçlü", shape: "modern", category: "seat" },
  { id: "builtin-loveseat", name: "İkili", shape: "loveseat", category: "seat" },
  { id: "builtin-single", name: "Tekli", shape: "single", category: "seat" },
  { id: "builtin-armchair", name: "Berjer", shape: "armchair", category: "seat" },
  { id: "builtin-minimal", name: "Minimal", shape: "minimal", category: "seat" },
  { id: "builtin-sectional", name: "L köşe", shape: "sectional", category: "corner" },
  { id: "builtin-ushape", name: "U koltuk", shape: "ushape", category: "corner" },
  { id: "builtin-modular", name: "Modüler", shape: "modular", category: "corner" },
  { id: "builtin-chesterfield", name: "Chester", shape: "chesterfield", category: "classic" },
  { id: "builtin-ottoman", name: "Puf", shape: "ottoman", category: "extra" },
] as const;

export type SofaShape = (typeof builtinSofas)[number]["shape"];

export type SavedSofa = {
  id: string;
  name: string;
  format: "glb" | "gltf";
  data: ArrayBuffer;
};

const DB_NAME = "kumas-dukkani";
const STORE = "sofas";

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listSavedSofas() {
  const db = await openDb();
  return new Promise<{ id: string; name: string }[]>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll();
    request.onsuccess = () => {
      const rows = (request.result as SavedSofa[]) ?? [];
      resolve(rows.map((item) => ({ id: item.id, name: item.name })));
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function loadSavedSofa(id: string) {
  const db = await openDb();
  return new Promise<SavedSofa | null>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(id);
    request.onsuccess = () => {
      resolve((request.result as SavedSofa | undefined) ?? null);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function saveSofaFile(sofa: SavedSofa) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(sofa, sofa.id);
    request.onsuccess = () => {
      resolve();
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function deleteSavedSofa(id: string) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(id);
    request.onsuccess = () => {
      resolve();
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

async function fileToDataUrl(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime =
    ext === "png"
      ? "image/png"
      : ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : ext === "webp"
          ? "image/webp"
          : "application/octet-stream";
  return `data:${mime};base64,${btoa(binary)}`;
}

export async function prepareSofaUpload(files: File[]) {
  const glb = files.find((file) => file.name.toLowerCase().endsWith(".glb"));
  if (glb) {
    if (glb.size > 80 * 1024 * 1024) {
      throw new Error("Dosya çok büyük. 80 MB altında bir .glb seçin.");
    }
    return { format: "glb" as const, data: await glb.arrayBuffer() };
  }

  const gltf = files.find((file) => file.name.toLowerCase().endsWith(".gltf"));
  if (!gltf) {
    throw new Error("Bir .glb veya .gltf dosyası seçin.");
  }

  const json = JSON.parse(await gltf.text()) as {
    buffers?: { uri?: string }[];
    images?: { uri?: string }[];
  };
  const byName = new Map(files.map((file) => [file.name.toLowerCase(), file]));

  async function embed(uri: string) {
    if (uri.startsWith("data:")) return uri;
    const base = decodeURIComponent(uri.split("/").pop() || "")
      .split("?")[0]
      .toLowerCase();
    const file = byName.get(base);
    if (!file) {
      throw new Error(
        `"${base}" bulunamadı. O parçayı da seçin ya da tek bir .glb yükleyin.`,
      );
    }
    return fileToDataUrl(file);
  }

  for (const buffer of json.buffers ?? []) {
    if (buffer.uri) buffer.uri = await embed(buffer.uri);
  }
  for (const image of json.images ?? []) {
    if (image.uri) image.uri = await embed(image.uri);
  }

  return {
    format: "gltf" as const,
    data: new TextEncoder().encode(JSON.stringify(json)).buffer,
  };
}
