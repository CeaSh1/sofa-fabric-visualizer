"use client";

import { useState, type ReactNode } from "react";
import {
  fabricTrait,
  formatMartindale,
  martindaleFor,
  swatchStyle,
  type Fabric,
} from "@/data/fabrics";

export function FabricFacts({
  fabric,
  favorite,
  onToggleFavorite,
  compact = false,
}: {
  fabric: Fabric;
  favorite: boolean;
  onToggleFavorite: (id: string) => void;
  compact?: boolean;
}) {
  const [macro, setMacro] = useState(false);
  const rubs = martindaleFor(fabric.texture);

  return (
    <>
      <div className={`flex items-center gap-1 ${compact ? "mt-1" : "mt-2"}`}>
        <Fact
          on={fabric.stainProof}
          label={fabric.stainProof ? "Silinebilir" : "Hassas yüzey"}
          compact={compact}
        >
          <path d="M8 3.5c2.2 2.4 3.2 4.2 3.2 6.1A3.2 3.2 0 1 1 4.8 9.6C4.8 7.7 5.8 5.9 8 3.5Z" />
        </Fact>
        <Fact
          on={fabric.petSafe}
          label={fabric.petSafe ? "Evcil hayvan dostu" : "Evcil için nazik değil"}
          compact={compact}
        >
          <path d="M5.2 7.2a1.15 1.15 0 1 0 0-2.3 1.15 1.15 0 0 0 0 2.3Zm2.7-1.5a1.05 1.05 0 1 0 0-2.1 1.05 1.05 0 0 0 0 2.1Zm2.6.1a1.05 1.05 0 1 0 0-2.1 1.05 1.05 0 0 0 0 2.1Zm2.3 1.4a1.15 1.15 0 1 0 0-2.3 1.15 1.15 0 0 0 0 2.3ZM8 8.1c1.8 0 3.3 1.1 3.6 2.6.2.9-.3 1.8-1.2 1.8H5.6c-.9 0-1.4-.9-1.2-1.8.3-1.5 1.8-2.6 3.6-2.6Z" />
        </Fact>
        <Fact on label={formatMartindale(rubs)} compact={compact}>
          <path d="M3.2 11.5 8 3.2l4.8 8.3H3.2Zm1.5-1h6.6L8 5.4 4.7 10.5Z" />
        </Fact>
        <button
          type="button"
          title="Makro önizleme"
          aria-label={`${fabric.name} makro önizleme`}
          onClick={() => setMacro(true)}
          className={`ml-auto rounded-full text-[#8a5a3b] ${compact ? "h-6 w-6" : "h-8 w-8"}`}
        >
          <svg viewBox="0 0 16 16" className="mx-auto h-4 w-4" aria-hidden>
            <circle cx="7" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M9.4 9.4 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          aria-pressed={favorite}
          title={favorite ? "Favoriden çıkar" : "Favoriye ekle"}
          aria-label={favorite ? `${fabric.name} favoriden çıkar` : `${fabric.name} favoriye ekle`}
          onClick={() => onToggleFavorite(fabric.id)}
          className={`${compact ? "h-6 w-6 text-base" : "h-8 w-8 text-lg"} ${
            favorite ? "text-[#c4a574]" : "text-[#b3a89d]"
          }`}
        >
          {favorite ? "★" : "☆"}
        </button>
      </div>
      {macro ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#241c16]/45 p-4 sm:items-center">
          <div className="w-full max-w-lg rounded-3xl bg-[#fbf8f4] p-4 shadow-xl">
            <div className="h-64 rounded-2xl" style={swatchStyle(fabric)} />
            <p className="mt-3 font-serif text-xl tracking-wide text-[#241c16]">{fabric.name}</p>
            <p className="text-sm text-[#5c534c]">
              {fabric.code} · {fabric.texture} · {fabricTrait(fabric)} · {formatMartindale(rubs)}
            </p>
            <p className="text-sm text-[#5c534c]">Dayanım, doku grubuna göre tahmini değerdir.</p>
            <p className="mt-1 text-sm leading-6 text-[#3f3832]">{fabric.note}</p>
            <button
              type="button"
              onClick={() => setMacro(false)}
              className="mt-3 min-h-10 rounded-full bg-[#241c16] px-4 text-sm text-[#f7f2eb]"
            >
              Kapat
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Fact({
  on,
  label,
  compact,
  children,
}: {
  on: boolean;
  label: string;
  compact: boolean;
  children: ReactNode;
}) {
  return (
    <span
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-full ${
        compact ? "h-6 w-6" : "h-8 w-8"
      } ${on ? "bg-[#f4efe6] text-[#8a5a3b]" : "bg-[#f3eee7] text-[#b3a89d]"}`}
    >
      <svg viewBox="0 0 16 16" className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden>
        <g fill="currentColor">{children}</g>
      </svg>
    </span>
  );
}
