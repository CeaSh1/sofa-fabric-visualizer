import { hydrateFabric, type Fabric, type FabricInput } from "@/data/fabrics";
import { builtinSofas, type SofaShape } from "@/lib/sofa-library";
import { supabaseBrowser } from "@/lib/supabase";

export type CatalogSofa = {
  id: string;
  name: string;
  shape: SofaShape;
  note: string;
};

const shapes = new Set<string>(builtinSofas.map((item) => item.shape));

export function isSofaShape(value: string): value is SofaShape {
  return shapes.has(value);
}

export async function fetchPublicCatalog(): Promise<{ fabrics: FabricInput[]; sofas: CatalogSofa[] }> {
  const supabase = supabaseBrowser();
  if (!supabase) return { fabrics: [], sofas: [] };
  const [fabricRows, sofaRows] = await Promise.all([
    supabase.from("catalog_fabrics").select("id,payload"),
    supabase.from("catalog_sofas").select("id,name,shape,note"),
  ]);
  if (fabricRows.error || sofaRows.error) return { fabrics: [], sofas: [] };
  const fabrics = (fabricRows.data ?? []).flatMap((row) => {
    const payload = row.payload;
    if (!payload || typeof payload !== "object") return [];
    const input = payload as FabricInput;
    return [{ ...input, id: String(row.id || input.id || "") }];
  });
  const sofas = (sofaRows.data ?? []).flatMap((row) => {
    const shape = String(row.shape || "");
    const name = String(row.name || "").trim();
    if (!name || !isSofaShape(shape)) return [];
    return [{ id: String(row.id), name, shape, note: String(row.note || "") }];
  });
  return { fabrics, sofas };
}

export function mergeCatalogFabrics(local: Fabric[], remote: FabricInput[]) {
  const known = new Set(local.map((item) => item.id));
  const overrides = new Map(remote.filter((item) => item.id).map((item) => [item.id, hydrateFabric(item)]));
  const merged = local.map((item) => overrides.get(item.id) ?? item);
  const extras = remote.filter((item) => item.id && !known.has(item.id)).map((item) => hydrateFabric(item));
  return [...merged, ...extras];
}
