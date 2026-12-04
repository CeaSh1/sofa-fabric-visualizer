import { NextResponse } from "next/server";
import { corsHeaders, withCors } from "@/lib/cors";

export const maxDuration = 60;

const MODEL = "fal-ai/hunyuan3d/v2";
const QUEUE_APP = "fal-ai/hunyuan3d";

type FalFile = { url?: string };

function falDetail(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as { detail?: unknown; message?: unknown; error?: unknown };
  if (typeof record.detail === "string") return record.detail;
  if (typeof record.error === "string") return record.error;
  if (typeof record.message === "string") return record.message;
  if (Array.isArray(record.detail)) {
    return record.detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg?: unknown }).msg ?? "");
        }
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

function turkishError(status: number, detail: string) {
  const text = detail.toLowerCase();
  const model = `Kullanılan model: ${MODEL}.`;
  if (text.includes("balance") || text.includes("exhausted") || text.includes("locked") || status === 402) {
    return `fal.ai hesabında bakiye bitmiş görünüyor. Panelden bakiye ekleyip yeniden deneyin. ${model}`;
  }
  if (status === 401) {
    return `fal.ai anahtarı kabul edilmedi. .env.local içindeki FAL_KEY değerini kontrol edin. ${model}`;
  }
  if (status === 404 || text.includes("not found")) {
    return `fal.ai bu 3D modelini bulamadı. ${model}`;
  }
  if (status === 403) {
    return `fal.ai bu anahtarla 3D isteği reddetti. Anahtarın API izni olduğundan emin olun. ${model}`;
  }
  if (status === 429) {
    return `fal.ai şu an çok fazla istek aldı. Biraz bekleyip yeniden deneyin. ${model}`;
  }
  return `3D model oluşturulamadı (kod ${status}). ${model}`;
}

function modelUrl(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as {
    model_mesh?: FalFile;
    model_glb?: FalFile;
    base_model?: FalFile;
    model_urls?: { glb?: FalFile };
  };
  return (
    record.model_urls?.glb?.url ||
    record.model_glb?.url ||
    record.model_mesh?.url ||
    record.base_model?.url ||
    ""
  );
}

async function handlePost(request: Request) {
  const key = process.env.FAL_KEY?.trim();
  if (!key) {
    return NextResponse.json(
      { error: "Sunucuda FAL_KEY yok. .env.local dosyasını kontrol edip uygulamayı yeniden başlatın." },
      { status: 500 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Fotoğraf okunamadı. JPG veya PNG yükleyip yeniden deneyin." },
      { status: 400 },
    );
  }

  const photo = form.get("photo");
  if (!(photo instanceof File)) {
    return NextResponse.json({ error: "Önce bir koltuk fotoğrafı yükleyin." }, { status: 400 });
  }
  if (photo.size > 8_000_000) {
    return NextResponse.json(
      { error: "Fotoğraf çok büyük. Daha küçük bir JPG seçin." },
      { status: 400 },
    );
  }
  if (!photo.type.startsWith("image/")) {
    return NextResponse.json({ error: "Yalnızca fotoğraf dosyası gönderilebilir." }, { status: 400 });
  }

  const bytes = Buffer.from(await photo.arrayBuffer());
  const imageUrl = `data:${photo.type};base64,${bytes.toString("base64")}`;

  let falResponse: Response;
  try {
    falResponse = await fetch(`https://queue.fal.run/${MODEL}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input_image_url: imageUrl,
        textured_mesh: false,
      }),
      signal: AbortSignal.timeout(40_000),
    });
  } catch {
    return NextResponse.json(
      { error: "fal.ai'ye ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin." },
      { status: 504 },
    );
  }

  const payload = (await falResponse.json().catch(() => null)) as { request_id?: string } | null;
  if (!falResponse.ok || !payload?.request_id) {
    const detail = falDetail(payload);
    console.error("fal.ai 3d başlatma hatası", falResponse.status, detail || "(ayrıntı yok)");
    return NextResponse.json(
      { error: turkishError(falResponse.status, detail) },
      { status: 502 },
    );
  }

  return NextResponse.json({ requestId: payload.request_id });
}

async function handleGet(request: Request) {
  const key = process.env.FAL_KEY?.trim();
  if (!key) {
    return NextResponse.json(
      { error: "Sunucuda FAL_KEY yok. .env.local dosyasını kontrol edip uygulamayı yeniden başlatın." },
      { status: 500 },
    );
  }

  const requestId = new URL(request.url).searchParams.get("requestId") ?? "";
  if (!/^[\w-]+$/.test(requestId)) {
    return NextResponse.json({ error: "3D isteği bulunamadı. Yeniden deneyin." }, { status: 400 });
  }

  let statusResponse: Response;
  try {
    statusResponse = await fetch(`https://queue.fal.run/${QUEUE_APP}/requests/${requestId}/status`, {
      headers: { "Authorization": `Key ${key}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return NextResponse.json(
      { error: "fal.ai durumu alınamadı. Yeniden deneyin." },
      { status: 504 },
    );
  }

  const statusPayload = (await statusResponse.json().catch(() => null)) as {
    status?: string;
    queue_position?: number;
  } | null;
  const state = statusPayload?.status ?? "";

  if (!statusResponse.ok || state === "FAILED") {
    const detail = falDetail(statusPayload);
    console.error("fal.ai 3d durum hatası", statusResponse.status, state, detail || "(ayrıntı yok)");
    return NextResponse.json(
      { error: turkishError(statusResponse.status, detail || state) },
      { status: 502 },
    );
  }

  if (state !== "COMPLETED") {
    const place = statusPayload?.queue_position;
    const message =
      state === "IN_PROGRESS"
        ? "Koltuk modeli örülüyor. Bu bir iki dakika sürebilir."
        : `Sıradasınız.${typeof place === "number" && place > 0 ? ` Önde ${place} iş var.` : ""} 3D model birazdan hazırlanacak.`;
    return NextResponse.json({ status: state || "IN_QUEUE", message });
  }

  let resultResponse: Response;
  try {
    resultResponse = await fetch(`https://queue.fal.run/${QUEUE_APP}/requests/${requestId}`, {
      headers: { Authorization: `Key ${key}` },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return NextResponse.json(
      { error: "Hazır olan 3D model alınamadı. Yeniden deneyin." },
      { status: 504 },
    );
  }

  const resultPayload = await resultResponse.json().catch(() => null);
  const remoteUrl = modelUrl(resultPayload);
  if (!resultResponse.ok || !remoteUrl) {
    const detail = falDetail(resultPayload);
    console.error("fal.ai 3d sonuç hatası", resultResponse.status, detail || "(ayrıntı yok)");
    return NextResponse.json(
      { error: detail ? turkishError(resultResponse.status, detail) : "fal.ai bir 3D dosya döndürmedi. Yeniden deneyin." },
      { status: 502 },
    );
  }

  try {
    const fileResponse = await fetch(remoteUrl, { signal: AbortSignal.timeout(40_000) });
    if (!fileResponse.ok) {
      return NextResponse.json(
        { error: "3D dosya indirilemedi. Yeniden deneyin." },
        { status: 502 },
      );
    }
    const bytes = new Uint8Array(await fileResponse.arrayBuffer());
    if (bytes.byteLength < 20 || bytes.byteLength > 80_000_000) {
      return NextResponse.json(
        { error: "Gelen 3D dosya kullanılamıyor. Yeniden deneyin." },
        { status: 502 },
      );
    }
    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (magic !== "glTF") {
      return NextResponse.json(
        { error: "fal.ai GLB modeli yerine başka bir dosya döndürdü. Yeniden deneyin." },
        { status: 502 },
      );
    }
    return new NextResponse(bytes, {
      headers: { "Content-Type": "model/gltf-binary" },
    });
  } catch {
    return NextResponse.json(
      { error: "3D dosya indirilemedi. Yeniden deneyin." },
      { status: 504 },
    );
  }
}

export function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: Request) {
  return withCors(request, await handlePost(request));
}

export async function GET(request: Request) {
  return withCors(request, await handleGet(request));
}
