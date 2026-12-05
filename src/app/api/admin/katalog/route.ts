import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { hydrateFabric, type FabricInput } from "@/data/fabrics";
import { adminSignedIn } from "@/lib/admin-session";
import { isSofaShape } from "@/lib/catalog";

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!url.startsWith("https://") || key.length < 20) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function guard() {
  if (!(await adminSignedIn())) {
    return NextResponse.json({ error: "Önce yönetici şifresi gerekli." }, { status: 401 });
  }
  const supabase = adminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY veya Supabase adresi eksik." },
      { status: 503 },
    );
  }
  return supabase;
}

export async function GET() {
  const supabase = await guard();
  if (supabase instanceof NextResponse) return supabase;
  const [fabrics, sofas] = await Promise.all([
    supabase.from("catalog_fabrics").select("id,payload,updated_at").order("updated_at", { ascending: false }),
    supabase.from("catalog_sofas").select("id,name,shape,note,updated_at").order("updated_at", { ascending: false }),
  ]);
  if (fabrics.error || sofas.error) {
    return NextResponse.json({ error: "Katalog okunamadı. SQL tabloları oluşturulmuş mu?" }, { status: 500 });
  }
  return NextResponse.json({ fabrics: fabrics.data ?? [], sofas: sofas.data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await guard();
  if (supabase instanceof NextResponse) return supabase;
  const body = (await request.json().catch(() => null)) as
    | { kind?: string; fabric?: FabricInput; sofa?: { id?: string; name?: string; shape?: string; note?: string } }
    | null;
  if (body?.kind === "fabric" && body.fabric) {
    const image = typeof body.fabric.image === "string" ? body.fabric.image : "";
    if (image && !image.startsWith("data:image")) {
      return NextResponse.json({ error: "Kumaş görseli fotoğraf olmalı." }, { status: 400 });
    }
    if (image.length > 350000) {
      return NextResponse.json({ error: "Fotoğraf çok büyük. Daha küçük bir kare deneyin." }, { status: 400 });
    }
    const fabric = hydrateFabric({ ...body.fabric, image });
    const { rgb: _rgb, ...payload } = fabric;
    const { error } = await supabase.from("catalog_fabrics").upsert({
      id: fabric.id,
      payload,
      updated_at: new Date().toISOString(),
    });
    if (error) return NextResponse.json({ error: "Kumaş yazılamadı." }, { status: 500 });
    return NextResponse.json({ ok: true, id: fabric.id });
  }
  if (body?.kind === "sofa" && body.sofa) {
    const name = String(body.sofa.name || "").trim();
    const shape = String(body.sofa.shape || "");
    if (!name) return NextResponse.json({ error: "Koltuk adı gerekli." }, { status: 400 });
    if (!isSofaShape(shape)) return NextResponse.json({ error: "Koltuk biçimi listeden seçilmeli." }, { status: 400 });
    const id = String(body.sofa.id || "").trim() || crypto.randomUUID();
    const { error } = await supabase.from("catalog_sofas").upsert({
      id,
      name,
      shape,
      note: String(body.sofa.note || "").trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) return NextResponse.json({ error: "Koltuk yazılamadı." }, { status: 500 });
    return NextResponse.json({ ok: true, id });
  }
  return NextResponse.json({ error: "Kayıt türü eksik." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const supabase = await guard();
  if (supabase instanceof NextResponse) return supabase;
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const id = url.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Kayıt seçilmedi." }, { status: 400 });
  const table = kind === "sofa" ? "catalog_sofas" : kind === "fabric" ? "catalog_fabrics" : "";
  if (!table) return NextResponse.json({ error: "Kayıt türü eksik." }, { status: 400 });
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Kayıt silinemedi." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
