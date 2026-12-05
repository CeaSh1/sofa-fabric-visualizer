"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { swatchStyle, type Fabric } from "@/data/fabrics";
import { apiUrl, nativeNeedsApiBase } from "@/lib/api-url";
import { FabricSummary } from "@/components/FabricSummary";
import { type ClothPart, type LegFinish } from "@/lib/cloth-parts";
import { excludeMasks, pasteWithin, recolorImage } from "@/lib/recolor";
import {
  canvasFromImage,
  createSampleRoom,
  emptyMask,
} from "@/lib/sample-room";

type Fit = { x: number; y: number; w: number; h: number; scale: number };

type VisualizerProps = {
  fabric: Fabric;
  pillow: Fabric;
  legId: LegFinish;
  part: ClothPart;
  bodyScale: number;
  bodySheen: number;
  pillowScale: number;
  pillowSheen: number;
  fabrics?: Fabric[];
  onSelectFabric?: (id: string) => void;
  onMoveToScene?: (photo: Blob) => void;
  movingToScene?: boolean;
  openedPhoto?: { id: string; name: string; image: string } | null;
};

function drawContain(canvas: HTMLCanvasElement, source: HTMLCanvasElement): Fit | null {
  const context = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  if (!context || rect.width < 2 || rect.height < 2) return null;

  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#e7dfd3";
  context.fillRect(0, 0, rect.width, rect.height);

  const scale = Math.min(rect.width / source.width, rect.height / source.height);
  const w = source.width * scale;
  const h = source.height * scale;
  const x = (rect.width - w) / 2;
  const y = (rect.height - h) / 2;
  context.drawImage(source, x, y, w, h);
  return { x, y, w, h, scale };
}

export function Visualizer({
  fabric,
  pillow,
  part,
  bodyScale,
  bodySheen,
  pillowScale,
  pillowSheen,
  fabrics = [],
  onSelectFabric,
  onMoveToScene,
  movingToScene = false,
  openedPhoto = null,
}: VisualizerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const beforeViewRef = useRef<HTMLCanvasElement>(null);
  const afterViewRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const pillowMaskRef = useRef<HTMLCanvasElement | null>(null);
  const legMaskRef = useRef<HTMLCanvasElement | null>(null);
  const coloredRef = useRef<HTMLCanvasElement | null>(null);
  const aiRef = useRef<HTMLCanvasElement | null>(null);
  const fitRef = useRef<Fit | null>(null);
  const paintingRef = useRef(false);
  const comparingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const frameRef = useRef(0);

  const [mode, setMode] = useState<"compare" | "brush">("compare");
  const [tool, setTool] = useState<"paint" | "erase">("paint");
  const [brushSize, setBrushSize] = useState(56);
  const [split, setSplit] = useState(54);
  const [usingSample, setUsingSample] = useState(true);
  const [photoName, setPhotoName] = useState("Örnek koltuk");
  const [maskEmpty, setMaskEmpty] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fabricHover, setFabricHover] = useState(false);
  const [dressing, setDressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const sampleLoaded = useRef(false);
  const realisticFabricId = useRef<string | null>(null);

  const paintViews = useCallback(() => {
    const before = beforeViewRef.current;
    const after = afterViewRef.current;
    const source = sourceRef.current;
    const colored = coloredRef.current;
    if (!before || !after || !source || !colored) return;
    fitRef.current = drawContain(before, source);
    drawContain(after, colored);
  }, []);

  const applyRecolor = useCallback(() => {
    const source = sourceRef.current;
    const body = maskRef.current;
    const pillows = pillowMaskRef.current;
    const legs = legMaskRef.current;
    if (!source || !body || !pillows || !legs) return;
    const safeBody = excludeMasks(body, [pillows, legs]);
    const safePillow = excludeMasks(pillows, [legs]);
    const dressed = aiRef.current
      ? pasteWithin(source, aiRef.current, safeBody)
      : recolorImage(source, safeBody, fabric, bodySheen, bodyScale);
    coloredRef.current = recolorImage(dressed, safePillow, pillow, pillowSheen, pillowScale);
    paintViews();
  }, [fabric, pillow, bodyScale, bodySheen, pillowScale, pillowSheen, paintViews]);

  const scheduleRecolor = useCallback(() => {
    window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      applyRecolor();
    });
  }, [applyRecolor]);

  useEffect(() => {
    if (sampleLoaded.current) return;
    sampleLoaded.current = true;
    const sample = createSampleRoom();
    aiRef.current = null;
    sourceRef.current = sample.image;
    maskRef.current = sample.mask;
    pillowMaskRef.current = emptyMask(sample.image.width, sample.image.height);
    legMaskRef.current = emptyMask(sample.image.width, sample.image.height);
    coloredRef.current = recolorImage(sample.image, sample.mask, fabric);
    paintViews();
  }, [fabric, paintViews]);

  useEffect(() => {
    if (!sampleLoaded.current) return;
    if (realisticFabricId.current && realisticFabricId.current !== fabric.id) {
      aiRef.current = null;
      realisticFabricId.current = null;
    }
    applyRecolor();
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      paintViews();
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [applyRecolor, fabric.id, paintViews, revision]);

  function loadSample() {
    const sample = createSampleRoom();
    aiRef.current = null;
    sourceRef.current = sample.image;
    maskRef.current = sample.mask;
    pillowMaskRef.current = emptyMask(sample.image.width, sample.image.height);
    legMaskRef.current = emptyMask(sample.image.width, sample.image.height);
    setUsingSample(true);
    setPhotoName("Örnek koltuk");
    setMaskEmpty(false);
    setMode("compare");
    setSplit(54);
    realisticFabricId.current = null;
    setError(null);
    setNotice(null);
    setRevision((value) => value + 1);
  }

  useEffect(() => {
    if (!openedPhoto?.image) return;
    let alive = true;
    const element = new Image();
    element.onload = () => {
      if (!alive) return;
      const source = canvasFromImage(element);
      aiRef.current = null;
      sourceRef.current = source;
      maskRef.current = emptyMask(source.width, source.height);
      pillowMaskRef.current = emptyMask(source.width, source.height);
      legMaskRef.current = emptyMask(source.width, source.height);
      setUsingSample(false);
      setPhotoName(openedPhoto.name);
      realisticFabricId.current = null;
      setMaskEmpty(true);
      setMode("brush");
      setTool("paint");
      setError(null);
      setNotice(null);
      setRevision((value) => value + 1);
    };
    element.onerror = () => {
      if (alive) setError("Kayıtlı koltuk görseli açılamadı.");
    };
    element.src = openedPhoto.image;
    return () => {
      alive = false;
    };
  }, [openedPhoto?.id, openedPhoto?.image, openedPhoto?.name]);

  async function loadPhoto(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Lütfen bir fotoğraf seçin. JPG veya PNG uygun.");
      return;
    }

    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const element = new Image();
        element.onload = () => {
          URL.revokeObjectURL(url);
          resolve(element);
        };
        element.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("Fotoğraf okunamadı."));
        };
        element.src = url;
      });

      const source = canvasFromImage(image);
      aiRef.current = null;
      sourceRef.current = source;
      maskRef.current = emptyMask(source.width, source.height);
      pillowMaskRef.current = emptyMask(source.width, source.height);
      legMaskRef.current = emptyMask(source.width, source.height);
      setUsingSample(false);
      setPhotoName(file.name);
      realisticFabricId.current = null;
      setMaskEmpty(true);
      setMode("brush");
      setTool("paint");
      setError(null);
      setNotice(null);
      setRevision((value) => value + 1);
    } catch {
      setError("Bu fotoğraf açılamadı. Başka bir JPG veya PNG deneyin.");
    }
  }

  async function moveToScene() {
    if (dressing || movingToScene) return;
    const source = sourceRef.current;
    if (!source) {
      setNotice(null);
      setError("Önce bir koltuk fotoğrafı yükleyin.");
      return;
    }
    if (!onMoveToScene) return;
    try {
      const blob = await exportJpeg(source);
      onMoveToScene(blob);
    } catch {
      setError("Fotoğraf hazırlanamadı. Başka bir JPG deneyin.");
    }
  }

  async function dressRealistically() {
    if (dressing || movingToScene) return;
    const source = sourceRef.current;
    if (!source) {
      setNotice(null);
      setError("Önce bir koltuk fotoğrafı yükleyin.");
      return;
    }
    if (!maskHasPaint(maskRef.current)) {
      setError("Önce gövdeyi fırçayla işaretleyin. Kırlent ve ayak kendiliğinden bulunmaz.");
      return;
    }
    setDressing(true);
    setError(null);
    setNotice("Kumaş giydiriliyor. Bu işlem yarım dakika sürebilir, ekranı kapatmayın.");
    try {
      const blob = await exportJpeg(source);
      const body = new FormData();
      body.append("photo", blob, "koltuk.jpg");
      body.append(
        "fabric",
        JSON.stringify({
          name: fabric.name,
          colorName: fabric.colorName,
          texture: fabric.texture,
          hex: fabric.hex,
          note: fabric.note,
        }),
      );
      if (nativeNeedsApiBase()) {
        throw new Error(
          "Bu pakette sunucu adresi yok. Fotoğraf giydirme için NEXT_PUBLIC_API_URL yazıp paketi yeniden oluşturun.",
        );
      }
      const response = await fetch(apiUrl("/api/giydir"), { method: "POST", body });
      const raw = await response.text();
      let payload: { imageUrl?: string; error?: string } | null = null;
      try {
        payload = raw ? (JSON.parse(raw) as { imageUrl?: string; error?: string }) : null;
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.imageUrl) {
        throw new Error(
          payload?.error ||
            `Sunucu giydirmeyi tamamlayamadı (kod ${response.status}). Sayfayı yenileyip yeniden deneyin.`,
        );
      }
      const image = await loadResultImage(payload.imageUrl);
      aiRef.current = canvasFromImage(image, 1600);
      realisticFabricId.current = fabric.id;
      setMode("compare");
      setSplit(54);
      setRevision((value) => value + 1);
      setNotice("Giydirme yalnız işaretlenen gövdeye uygulandı. Kırlent ve ayak fotoğraftaki haliyle kaldı.");
      requestAnimationFrame(() => paintViews());
    } catch (caught) {
      setNotice(null);
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Kumaş giydirilemedi. Yeniden deneyin.",
      );
    } finally {
      setDressing(false);
    }
  }

  function paintSpot(
    mask: HTMLCanvasElement | null,
    points: { x: number; y: number }[],
    radius: number,
    erase: boolean,
  ) {
    const context = mask?.getContext("2d");
    if (!mask || !context) return;
    context.save();
    context.globalCompositeOperation = erase ? "destination-out" : "source-over";
    for (const point of points) {
      const gradient = context.createRadialGradient(
        point.x,
        point.y,
        radius * 0.15,
        point.x,
        point.y,
        radius,
      );
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.72, "rgba(255,255,255,0.95)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function stamp(x: number, y: number) {
    aiRef.current = null;
    realisticFabricId.current = null;
    const fit = fitRef.current;
    const target =
      part === "pillow" ? pillowMaskRef.current : part === "leg" ? legMaskRef.current : maskRef.current;
    if (!target || !fit) return;

    const radius = Math.max(brushSize / fit.scale, 2);
    const previous = lastPointRef.current;
    const points = previous ? pointsBetween(previous, { x, y }, radius * 0.35) : [{ x, y }];
    const erase = tool === "erase";
    paintSpot(target, points, radius, erase);
    if (!erase) {
      const others = [maskRef.current, pillowMaskRef.current, legMaskRef.current].filter(
        (item) => item && item !== target,
      );
      for (const other of others) paintSpot(other, points, radius, true);
    }
    lastPointRef.current = { x, y };
    setMaskEmpty(false);
  }

  function fillMask(filled: boolean) {
    const mask =
      part === "pillow" ? pillowMaskRef.current : part === "leg" ? legMaskRef.current : maskRef.current;
    const context = mask?.getContext("2d");
    if (!mask || !context) return;
    if (filled) {
      setNotice(
        part === "pillow"
          ? "Kırlent bölgesini fırçayla işaretleyin. Tüm fotoğraf kırlent sayılmaz."
          : part === "leg"
            ? "Ayak bölgesini fırçayla işaretleyin. İşaretlenen yer korunur."
            : "Gövdeyi fırçayla işaretleyin. Kırlent ve ayak kendiliğinden boyanmaz.",
      );
      return;
    }
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, mask.width, mask.height);
    setMaskEmpty(part === "body");
    setRevision((value) => value + 1);
  }

  function stagePoint(event: React.PointerEvent) {
    const stage = stageRef.current;
    const fit = fitRef.current;
    const source = sourceRef.current;
    if (!stage || !fit || !source) return null;
    const rect = stage.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    return {
      px,
      py,
      width: rect.width,
      inside:
        px >= fit.x && py >= fit.y && px <= fit.x + fit.w && py <= fit.y + fit.h,
      sx: ((px - fit.x) / fit.w) * source.width,
      sy: ((py - fit.y) / fit.h) * source.height,
    };
  }

  function moveCursor(event: React.PointerEvent) {
    const cursor = cursorRef.current;
    const point = stagePoint(event);
    if (!cursor || !point || mode !== "brush") {
      if (cursor) cursor.style.opacity = "0";
      return;
    }
    const size = brushSize;
    cursor.style.opacity = point.inside ? "1" : "0";
    cursor.style.width = `${size}px`;
    cursor.style.height = `${size}px`;
    cursor.style.transform = `translate(${point.px - size / 2}px, ${point.py - size / 2}px)`;
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (mode === "compare") {
      comparingRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      const point = stagePoint(event);
      if (point) {
        setSplit(Math.min(92, Math.max(8, (point.px / point.width) * 100)));
      }
      return;
    }

    const point = stagePoint(event);
    if (!point?.inside) return;
    paintingRef.current = true;
    lastPointRef.current = null;
    event.currentTarget.setPointerCapture(event.pointerId);
    stamp(point.sx, point.sy);
    setMaskEmpty(false);
    scheduleRecolor();
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    moveCursor(event);
    if (comparingRef.current) {
      const point = stagePoint(event);
      if (point) {
        setSplit(Math.min(92, Math.max(8, (point.px / point.width) * 100)));
      }
      return;
    }
    if (!paintingRef.current) return;
    const point = stagePoint(event);
    if (!point?.inside) return;
    stamp(point.sx, point.sy);
    scheduleRecolor();
  }

  function onPointerUp() {
    comparingRef.current = false;
    paintingRef.current = false;
    lastPointRef.current = null;
  }

  const shownSplit = mode === "brush" ? 100 : split;

  return (
    <section className="w-full max-w-full bg-[#f3eee7] pb-8">
      <div className="flex flex-wrap items-center gap-4 px-4 py-5 sm:px-6">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-14 rounded-full bg-[#241c16] px-6 text-xl font-medium text-[#f7f2eb] hover:bg-[#3a2e26]"
        >
          Fotoğraf yükle
        </button>
        <button
          type="button"
          onClick={loadSample}
          className="min-h-14 rounded-full bg-white px-6 text-xl font-medium text-[#241c16] ring-1 ring-[#e4d9cc] hover:bg-[#faf6f1]"
        >
          Örnek koltuk
        </button>
        <p className="min-w-0 truncate text-lg text-[#5c534c]">{photoName}</p>
      </div>

      {dressing || error || notice ? (
        <div
          role="alert"
          className={`mx-6 mb-2 flex items-center gap-4 rounded-2xl px-5 py-4 text-xl leading-8 ${
            error ? "bg-[#f8e8e2] text-[#7a3b2e]" : "bg-[#fff4e4] text-[#241c16]"
          }`}
        >
          {dressing ? (
            <span className="h-8 w-8 shrink-0 animate-spin rounded-full border-4 border-[#e4d9cc] border-t-[#8a5a3b]" />
          ) : null}
          <p>{error ?? notice}</p>
        </div>
      ) : null}

      <div className="hidden">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void loadPhoto(file);
            event.target.value = "";
          }}
        />
      </div>

      <div className="px-4 sm:px-6">
        <div
          className={`relative h-[min(68dvh,780px)] min-h-[300px] w-full overflow-hidden rounded-[28px] bg-[#e7dfd3] shadow-[0_20px_50px_rgba(60,40,20,0.08)] ${
            dragOver || fabricHover ? "ring-4 ring-[#8a5a3b]" : ""
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            const fabricDrag = event.dataTransfer.types.includes("text/fabric-id");
            setFabricHover(fabricDrag);
            setDragOver(!fabricDrag);
          }}
          onDragLeave={() => {
            setDragOver(false);
            setFabricHover(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            setFabricHover(false);
            const fabricId =
              event.dataTransfer.getData("text/fabric-id") ||
              event.dataTransfer.getData("text/plain");
            if (fabricId && onSelectFabric && fabrics.some((item) => item.id === fabricId)) {
              onSelectFabric(fabricId);
              return;
            }
            const file = event.dataTransfer.files?.[0];
            if (file) void loadPhoto(file);
          }}
        >
          <div
            ref={stageRef}
            className={`absolute inset-0 touch-none ${
              mode === "compare" ? "cursor-ew-resize" : "cursor-none"
            }`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={() => {
              if (cursorRef.current) cursorRef.current.style.opacity = "0";
            }}
            role="img"
            aria-label="Koltuk önizlemesi. Sol taraf eski hali, sağ taraf seçilen kumaş."
          >
            <canvas ref={afterViewRef} className="absolute inset-0 h-full w-full" />
            <canvas
              ref={beforeViewRef}
              className="absolute inset-0 h-full w-full"
              style={{ clipPath: `inset(0 ${100 - shownSplit}% 0 0)` }}
            />
            {mode === "compare" ? (
              <div
                className="pointer-events-none absolute inset-y-0 z-10"
                style={{ left: `${split}%` }}
              >
                <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(36,28,22,0.25)]" />
                <div className="absolute top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl font-semibold text-[#241c16] shadow-lg">
                  ↔
                </div>
              </div>
            ) : null}
            <div
              ref={cursorRef}
              className="pointer-events-none absolute top-0 left-0 z-20 rounded-full border-2 border-white opacity-0 shadow-[0_0_0_1px_rgba(36,28,22,0.45)]"
            />
            {mode === "compare" ? (
              <>
                <span className="pointer-events-none absolute top-4 left-4 z-20 rounded-full bg-white/80 px-3 py-1 text-[0.68rem] font-medium tracking-[0.16em] text-[#241c16] uppercase backdrop-blur-md">
                  Önce
                </span>
                <span className="pointer-events-none absolute top-4 right-4 z-20 rounded-full bg-[#241c16]/75 px-3 py-1 text-[0.68rem] font-medium tracking-[0.16em] text-white uppercase backdrop-blur-md">
                  Sonra
                </span>
              </>
            ) : (
              <span className="pointer-events-none absolute top-4 left-4 z-20 rounded-full bg-white/80 px-3 py-1 text-[0.68rem] font-medium tracking-[0.16em] text-[#241c16] uppercase backdrop-blur-md">
                Boya
              </span>
            )}
            {dressing ? (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#241c16]/55 p-6">
                <div role="status" className="max-w-xl rounded-3xl bg-white px-8 py-6 text-center shadow-xl">
                  <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-[#e4d9cc] border-t-[#8a5a3b]" />
                  <p className="mt-4 font-serif text-xl tracking-wide text-[#241c16]">Kumaş giydiriliyor</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-4 px-4 py-5 sm:px-6">
        {error ? (
          <p className="rounded-2xl bg-[#f8e8e2] px-5 py-3 text-lg text-[#7a3b2e]">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={dressing || movingToScene}
            aria-busy={dressing}
            onClick={() => void dressRealistically()}
            className="min-h-14 rounded-full bg-[#8a5a3b] px-6 text-xl font-semibold text-white disabled:opacity-60"
          >
            {dressing ? "Giydiriliyor..." : "Kumaşı Gerçekçi Giydir"}
          </button>
          <button
            type="button"
            disabled={dressing || movingToScene}
            aria-busy={movingToScene}
            onClick={() => void moveToScene()}
            className="min-h-14 rounded-full bg-[#241c16] px-6 text-xl font-semibold text-white disabled:opacity-60"
          >
            {movingToScene ? "3D hazırlanıyor..." : "3D Sahneye Taşı"}
          </button>
          <div className="flex rounded-full bg-white p-1.5 ring-1 ring-[#e4d9cc]">
            <button
              type="button"
              aria-pressed={mode === "compare"}
              onClick={() => setMode("compare")}
              className={`min-h-12 rounded-full px-6 text-lg font-semibold ${
                mode === "compare" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
              }`}
            >
              Karşılaştır
            </button>
            <button
              type="button"
              aria-pressed={mode === "brush"}
              onClick={() => setMode("brush")}
              className={`min-h-12 rounded-full px-6 text-lg font-semibold ${
                mode === "brush" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
              }`}
            >
              Kumaşı boya
            </button>
          </div>

          {mode === "compare" ? (
            <label className="flex w-full min-w-0 items-center gap-4 text-lg text-[#3f3832] sm:w-auto sm:min-w-[240px] sm:flex-1">
              <span className="shrink-0">Önce / sonra</span>
              <input
                type="range"
                min={8}
                max={92}
                value={split}
                aria-label="Önce ve sonra karşılaştırması"
                onChange={(event) => setSplit(Number(event.target.value))}
                className="h-3 w-full accent-[#8a5a3b]"
              />
            </label>
          ) : (
            <>
              <div className="flex rounded-full bg-white p-1.5 ring-1 ring-[#e4d9cc]">
                <button
                  type="button"
                  aria-pressed={tool === "paint"}
                  onClick={() => setTool("paint")}
                  className={`min-h-12 rounded-full px-6 text-lg font-semibold ${
                    tool === "paint" ? "bg-[#8a5a3b] text-white" : "text-[#3f3832]"
                  }`}
                >
                  Boya
                </button>
                <button
                  type="button"
                  aria-pressed={tool === "erase"}
                  onClick={() => setTool("erase")}
                  className={`min-h-12 rounded-full px-6 text-lg font-semibold ${
                    tool === "erase" ? "bg-[#8a5a3b] text-white" : "text-[#3f3832]"
                  }`}
                >
                  Sil
                </button>
              </div>
              <label className="flex items-center gap-3 text-lg text-[#3f3832]">
                Fırça
                <input
                  type="range"
                  min={24}
                  max={140}
                  value={brushSize}
                  aria-label="Fırça boyu"
                  onChange={(event) => setBrushSize(Number(event.target.value))}
                  className="h-3 w-40 accent-[#8a5a3b]"
                />
              </label>
              <button
                type="button"
                onClick={() => fillMask(false)}
                className="min-h-12 rounded-full px-5 text-lg text-[#3f3832] hover:bg-white"
              >
                Temizle
              </button>
              <p className="max-w-xl text-base text-[#5c534c]">
                {part === "pillow"
                  ? "Kırlent seçili. Fırça yalnız işaretlediğiniz kırlent bölgesini boyar."
                  : part === "leg"
                    ? "Ayak seçili. Fırçayla işaretlenen bölge korunur ve hiç boyanmaz."
                    : "Gövde seçili. Fırça yalnız gövdeyi boyar. Kırlent ve ayak kendiliğinden bulunmaz."}
              </p>
            </>
          )}
        </div>

        {fabrics.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {fabrics
              .filter((item) => !item.hidden)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable
                  aria-pressed={part === "body" ? item.id === fabric.id : part === "pillow" && item.id === pillow.id}
                  onClick={() => onSelectFabric?.(item.id)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/fabric-id", item.id);
                    event.dataTransfer.setData("text/plain", item.id);
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  className={`flex min-h-16 w-[calc(50%-0.3rem)] min-w-[140px] max-w-[200px] touch-pan-y items-center gap-2 rounded-2xl bg-white p-2 text-left ring-1 sm:w-44 ${
                    (part === "body" ? item.id === fabric.id : part === "pillow" && item.id === pillow.id)
                      ? "ring-4 ring-[#8a5a3b]"
                      : "ring-[#e4d9cc]"
                  }`}
                >
                  <span className="h-12 w-12 shrink-0 rounded-xl" style={swatchStyle(item)} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#8a5a3b]">
                      {item.code}
                    </span>
                    <span className="block truncate text-base font-semibold">{item.name}</span>
                  </span>
                </button>
              ))}
          </div>
        ) : null}

        <FabricSummary fabric={fabric} />
      </div>
    </section>
  );
}

function maskHasPaint(mask: HTMLCanvasElement | null) {
  if (!mask) return false;
  const context = mask.getContext("2d", { willReadFrequently: true });
  if (!context) return false;
  const data = context.getImageData(0, 0, mask.width, mask.height).data;
  for (let index = 3; index < data.length; index += 64) {
    if (data[index] > 12) return true;
  }
  return false;
}

function exportJpeg(source: HTMLCanvasElement) {
  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Fotoğraf hazırlanamadı."))),
      "image/jpeg",
      0.92,
    );
  });
}

function loadResultImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Giydirilmiş fotoğraf açılamadı."));
    image.src = src;
  });
}

function pointsBetween(
  from: { x: number; y: number },
  to: { x: number; y: number },
  step: number,
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const count = Math.max(1, Math.ceil(distance / Math.max(step, 1)));
  const points = [];
  for (let index = 1; index <= count; index += 1) {
    const t = index / count;
    points.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    });
  }
  return points;
}
