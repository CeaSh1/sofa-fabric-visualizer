"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { swatchStyle, type Fabric } from "@/data/fabrics";
import type { SofaShape } from "@/lib/sofa-library";

export type RoomTryHandle = {
  capture: () => string;
};

export const RoomTryOn = forwardRef<
  RoomTryHandle,
  { fabric: Fabric; pillow: Fabric; shape: SofaShape; sofaName: string }
>(function RoomTryOn({ fabric, pillow, shape, sofaName }, ref) {
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLImageElement | null>(null);
  const [photo, setPhoto] = useState("");
  const [x, setX] = useState(50);
  const [y, setY] = useState(68);
  const [scale, setScale] = useState(46);
  const [error, setError] = useState("");
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  useImperativeHandle(ref, () => ({
    capture() {
      const image = photoRef.current;
      if (!image || !image.complete || image.naturalWidth < 2) return "";
      const canvas = document.createElement("canvas");
      const width = Math.min(1280, image.naturalWidth);
      const height = Math.round(width * (image.naturalHeight / image.naturalWidth));
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return "";
      context.drawImage(image, 0, 0, width, height);
      const sofaW = (scale / 100) * width;
      const sofaH = sofaW * (shape === "ottoman" ? 0.42 : 0.5);
      const left = (x / 100) * width - sofaW / 2;
      const top = (y / 100) * height - sofaH / 2;
      context.fillStyle = fabric.hex;
      roundRect(context, left, top + sofaH * 0.28, sofaW, sofaH * 0.72, 18);
      context.fill();
      context.fillStyle = pillow.hex;
      const pads = shape === "single" || shape === "armchair" ? 1 : shape === "loveseat" ? 2 : 3;
      for (let index = 0; index < pads; index += 1) {
        const padW = sofaW / pads - 10;
        roundRect(context, left + 8 + index * (sofaW / pads), top, padW, sofaH * 0.42, 12);
        context.fill();
      }
      return canvas.toDataURL("image/jpeg", 0.86);
    },
  }));

  async function load(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Salon fotoğrafı JPG veya PNG olmalı.");
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (photo.startsWith("blob:")) URL.revokeObjectURL(photo);
      photoRef.current = image;
      setPhoto(url);
      setError("");
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Bu fotoğraf açılamadı.");
    };
    image.src = url;
  }

  return (
    <div className="px-3 py-2 sm:px-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-10 rounded-full bg-[#241c16] px-4 text-sm font-medium text-[#f7f2eb]"
        >
          Salon fotoğrafı yükle
        </button>
        <p className="text-sm text-[#5c534c]">
          {photo ? `${sofaName} odanızda. Sürükleyerek yerini değiştirin.` : "Kendi salonunuzun fotoğrafını seçin."}
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void load(file);
            event.target.value = "";
          }}
        />
      </div>
      {error ? <p className="mb-2 text-sm text-[#7a3b2e]">{error}</p> : null}
      <div
        className="relative h-[min(48dvh,780px)] min-h-[220px] overflow-hidden rounded-[28px] bg-[#e7dfd3] sm:h-[min(64dvh,780px)] sm:min-h-[300px]"
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          const rect = event.currentTarget.getBoundingClientRect();
          setX(Math.min(88, Math.max(12, start.x + ((event.clientX - start.px) / rect.width) * 100)));
          setY(Math.min(88, Math.max(18, start.y + ((event.clientY - start.py) / rect.height) * 100)));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {photo ? (
          <img src={photo} alt="Salon fotoğrafı" className="h-full w-full object-contain" />
        ) : (
          <p className="flex h-full items-center justify-center px-6 text-center font-serif text-lg text-[#5c534c]">
            Fotoğraf yükleyince koltuk bu odanın üstüne oturur.
          </p>
        )}
        <button
          type="button"
          aria-label="Koltuk yerini taşı"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { px: event.clientX, py: event.clientY, x, y };
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none active:cursor-grabbing"
          style={{ left: `${x}%`, top: `${y}%`, width: `${scale}%` }}
        >
          <SofaStamp shape={shape} fabric={fabric} pillow={pillow} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#3f3832]">
        <label className="flex min-w-40 flex-1 items-center gap-2">
          Boyut
          <input
            type="range"
            min={22}
            max={78}
            value={scale}
            aria-label="Koltuk boyutu"
            onChange={(event) => setScale(Number(event.target.value))}
            className="h-2 w-full accent-[#8a5a3b]"
          />
        </label>
      </div>
    </div>
  );
});

function SofaStamp({ shape, fabric, pillow }: { shape: SofaShape; fabric: Fabric; pillow: Fabric }) {
  const seats = shape === "single" || shape === "armchair" ? 1 : shape === "loveseat" ? 2 : 3;
  const cloth = swatchStyle(fabric);
  const cushion = swatchStyle(pillow);
  return (
    <span className="block w-full drop-shadow-[0_12px_16px_rgba(36,28,22,0.28)]">
      <span className="flex gap-1">
        {Array.from({ length: seats }, (_, index) => (
          <span key={index} className="h-10 flex-1 rounded-t-2xl rounded-b-md" style={cushion} />
        ))}
      </span>
      <span className="mt-1 block h-14 rounded-[18px]" style={cloth} />
      {shape === "sectional" || shape === "ushape" ? (
        <span className="mt-1 block h-10 w-2/5 rounded-[16px]" style={cloth} />
      ) : null}
    </span>
  );
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}
