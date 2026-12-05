import { NextResponse } from "next/server";
import { corsHeaders, withCors } from "@/lib/cors";

export const maxDuration = 60;

const MODEL = "fal-ai/flux-pro/kontext";

const textureInEnglish: Record<string, string> = {
  Keten: "linen",
  Kadife: "velvet",
  Bukle: "boucle",
  Şönil: "chenille",
  Deri: "leather",
  Tüvit: "tweed",
  Pamuk: "cotton",
};

type FabricRequest = {
  name?: string;
  colorName?: string;
  texture?: string;
  hex?: string;
  note?: string;
};

function falDetail(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const detail = (payload as { detail?: unknown; message?: unknown; error?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) return String((item as { msg?: unknown }).msg ?? "");
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  const message = (payload as { message?: unknown }).message;
  if (typeof message === "string") return message;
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
  if (status === 404 || text.includes("not found") || text.includes("no such")) {
    return `fal.ai bu modeli bulamadı. ${model}`;
  }
  if (status === 403) {
    return `fal.ai bu anahtarla isteği reddetti. Anahtarın API izni olduğundan ve hesabın açık olduğundan emin olun. ${model}`;
  }
  if (status === 422 || text.includes("image_url") || text.includes("prompt")) {
    return `fal.ai fotoğrafı veya isteği kabul etmedi. Daha net bir JPG deneyin. ${model}`;
  }
  if (status === 429) {
    return `fal.ai şu an çok fazla istek aldı. Biraz bekleyip yeniden deneyin. ${model}`;
  }
  if (detail) {
    return `fal.ai giydirmeyi reddetti (kod ${status}). ${model}`;
  }
  return `Kumaş giydirilemedi (kod ${status}). ${model}`;
}

function promptFor(fabric: FabricRequest) {
  const texture = textureInEnglish[fabric.texture ?? ""] ?? "upholstery";
  const name = fabric.name?.trim() || "the selected cloth";
  const color = fabric.colorName?.trim() || "the chosen color";
  const hex = /^#[0-9a-fA-F]{6}$/.test(fabric.hex ?? "") ? fabric.hex : "";
  const note = fabric.note?.trim();

  return [
    `Replace only the sofa upholstery with realistic ${texture} fabric named "${name}".`,
    `The cloth color is ${color}${hex ? ` (${hex})` : ""}.`,
    note ? `Fabric character: ${note}` : "",
    "Recolor only the sofa body: the seat, the back, and the arms.",
    "Do not decide which objects are pillows. Throw pillows, scatter cushions, and decorative cushions are protected regions and must stay pixel-for-pixel identical.",
    "Do not decide which objects are legs. Sofa legs, feet, wood, and metal are protected regions and must stay pixel-for-pixel identical.",
    "Keep the sofa shape, seams, stitches, tufts, piping, cushion edges, wrinkles, and folds exactly.",
    "Keep the existing shadows and the room lighting. Do not relight the room.",
    "Do not change walls, floor, windows, plants, or the camera angle.",
  ]
    .filter(Boolean)
    .join(" ");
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
  const fabricRaw = form.get("fabric");
  if (!(photo instanceof File)) {
    return NextResponse.json(
      { error: "Önce bir koltuk fotoğrafı yükleyin." },
      { status: 400 },
    );
  }
  if (photo.size > 8_000_000) {
    return NextResponse.json(
      { error: "Fotoğraf çok büyük. Daha küçük bir JPG seçin." },
      { status: 400 },
    );
  }
  if (!photo.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Yalnızca fotoğraf dosyası gönderilebilir." },
      { status: 400 },
    );
  }

  let fabric: FabricRequest = {};
  if (typeof fabricRaw === "string") {
    try {
      fabric = JSON.parse(fabricRaw) as FabricRequest;
    } catch {
      fabric = {};
    }
  }

  const bytes = Buffer.from(await photo.arrayBuffer());
  const imageUrl = `data:${photo.type};base64,${bytes.toString("base64")}`;

  let falResponse: Response;
  try {
    falResponse = await fetch(`https://fal.run/${MODEL}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: promptFor(fabric),
        image_url: imageUrl,
        guidance_scale: 4,
        num_images: 1,
        output_format: "jpeg",
        enhance_prompt: false,
        sync_mode: true,
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch {
    return NextResponse.json(
      { error: "Giydirme çok uzun sürdü veya fal.ai'ye ulaşılamadı. Yeniden deneyin." },
      { status: 504 },
    );
  }

  const payload = (await falResponse.json().catch(() => null)) as {
    images?: { url?: string }[];
    data?: { images?: { url?: string }[] };
    detail?: unknown;
  } | null;

  if (!falResponse.ok || !payload) {
    const detail = falDetail(payload);
    console.error("fal.ai giydirme hatası", falResponse.status, detail || "(ayrıntı yok)");
    return NextResponse.json({ error: turkishError(falResponse.status, detail) }, { status: 502 });
  }

  const remoteUrl = payload.images?.[0]?.url ?? payload.data?.images?.[0]?.url;
  if (!remoteUrl) {
    return NextResponse.json(
      { error: "fal.ai bir sonuç görseli döndürmedi. Yeniden deneyin." },
      { status: 502 },
    );
  }

  if (remoteUrl.startsWith("data:")) {
    return NextResponse.json({ imageUrl: remoteUrl });
  }

  try {
    const imageResponse = await fetch(remoteUrl, { signal: AbortSignal.timeout(20_000) });
    if (!imageResponse.ok) {
      return NextResponse.json(
        { error: "Giydirilmiş fotoğraf indirilemedi. Yeniden deneyin." },
        { status: 502 },
      );
    }
    const imageBytes = Buffer.from(await imageResponse.arrayBuffer());
    const mime = imageResponse.headers.get("content-type") || "image/jpeg";
    return NextResponse.json({
      imageUrl: `data:${mime};base64,${imageBytes.toString("base64")}`,
    });
  } catch {
    return NextResponse.json(
      { error: "Giydirilmiş fotoğraf indirilemedi. Yeniden deneyin." },
      { status: 502 },
    );
  }
}

export function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: Request) {
  return withCors(request, await handlePost(request));
}
