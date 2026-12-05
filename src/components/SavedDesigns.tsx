"use client";

import { useState } from "react";
import type { DesignDraft, SavedDesign } from "@/lib/designs";

export function SavedDesigns({
  designs,
  cloudIds,
  signedIn,
  cloudReady,
  draft,
  notice,
  onSave,
  onOpen,
  onDelete,
  onOpenDraft,
}: {
  designs: SavedDesign[];
  cloudIds: string[];
  signedIn: boolean;
  cloudReady: boolean;
  draft: DesignDraft | null;
  notice: string;
  onSave: (name: string) => Promise<void>;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenDraft: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await onSave(name.trim());
    setName("");
    setBusy(false);
    setOpen(true);
  }

  return (
    <section className="w-full max-w-full border-b border-[#e4d9cc] px-3 py-2 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="min-h-11 rounded-full bg-white px-3 text-sm font-semibold tracking-wide ring-1 ring-[#e4d9cc] sm:px-4"
        >
          Kayıtlı Tasarımlarım
          <span className="ml-2 text-[#8a5a3b]">{designs.length}</span>
        </button>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Tasarım adı"
          aria-label="Tasarım adı"
          className="min-h-11 min-w-0 flex-1 rounded-full bg-white px-3 text-sm ring-1 ring-[#e4d9cc] outline-none sm:max-w-xs sm:flex-none"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="min-h-11 rounded-full bg-[#241c16] px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
      {notice ? <p className="mt-2 text-sm text-[#8a5a3b]">{notice}</p> : null}
      {open ? (
        <div className="mt-3">
          <p className="text-sm leading-6 text-[#5c534c]">
            {signedIn
              ? "Koltuk, kumaş, kırlent ve ayak hesabınıza yazılır. Başka cihazda da durur."
              : cloudReady
                ? "Giriş yok. Koltuk, kumaş ve kırlent bu tarayıcıda durur."
                : "Bulut ayarı yok. Kayıt bu tarayıcıda durur."}
          </p>
          {draft ? (
            <button
              type="button"
              onClick={onOpenDraft}
              className="mt-2 min-h-11 rounded-full bg-white px-4 text-sm font-semibold ring-1 ring-[#e4d9cc]"
            >
              Son taslağı aç
            </button>
          ) : null}
          {designs.length === 0 ? (
            <p className="mt-3 text-sm text-[#5c534c]">Henüz kayıt yok.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-1 gap-2 min-[520px]:grid-cols-2 xl:grid-cols-3">
              {designs.map((item) => {
                const onCloud = cloudIds.includes(item.id);
                return (
                  <li key={item.id} className="flex min-w-0 items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-[#e4d9cc]">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-14 w-16 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <span className="h-14 w-16 shrink-0 rounded-xl bg-[#efe6da]" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-sm">{item.name}</span>
                      <span className="block text-xs tracking-wide text-[#8a5a3b] uppercase">
                        {onCloud ? "Hesap" : "Bu cihaz"}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpen(item.id)}
                      className="min-h-11 shrink-0 rounded-full bg-[#8a5a3b] px-3 text-sm font-semibold text-white"
                    >
                      Aç
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="min-h-11 shrink-0 rounded-full bg-white px-3 text-sm font-semibold text-[#7a3b2e] ring-1 ring-[#e4d9cc]"
                    >
                      Sil
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
