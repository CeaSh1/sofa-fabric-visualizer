"use client";

import { useEffect, useState } from "react";
import {
  blankFabric,
  colorFamilies,
  seedFabrics,
  stockLevels,
  swatchStyle,
  textures,
  type FabricInput,
} from "@/data/fabrics";
import { turkishColorName } from "@/lib/color-name";
import { readImageFile } from "@/lib/image-file";
import { builtinSofas, type SofaShape } from "@/lib/sofa-library";

type SofaRow = { id: string; name: string; shape: string; note: string };
type FabricRow = { id: string; payload: FabricInput };

export function AdminPanel() {
  const [ready, setReady] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [fabrics, setFabrics] = useState<FabricRow[]>([]);
  const [sofas, setSofas] = useState<SofaRow[]>([]);
  const [fabric, setFabric] = useState<FabricInput>(blankFabric());
  const [sofa, setSofa] = useState<{ id: string; name: string; shape: SofaShape; note: string }>({
    id: "",
    name: "",
    shape: "modern",
    note: "",
  });

  async function refresh() {
    const response = await fetch("/api/admin/katalog");
    if (response.status === 401) {
      setSignedIn(false);
      return;
    }
    const payload = (await response.json()) as { fabrics?: FabricRow[]; sofas?: SofaRow[]; error?: string };
    if (!response.ok) {
      setNotice(payload.error || "Katalog açılamadı.");
      return;
    }
    setFabrics(payload.fabrics ?? []);
    setSofas(payload.sofas ?? []);
  }

  useEffect(() => {
    void fetch("/api/admin/durum")
      .then((response) => response.json())
      .then(async (payload: { configured?: boolean; signedIn?: boolean }) => {
        setConfigured(Boolean(payload.configured));
        setSignedIn(Boolean(payload.signedIn));
        setReady(true);
        if (payload.signedIn) await refresh();
      })
      .catch(() => {
        setReady(true);
        setNotice("Yönetim sunucusuna ulaşılamadı. Bu sayfa Vercel üzerinde çalışır.");
      });
  }, []);

  async function enter() {
    setNotice("");
    const response = await fetch("/api/admin/giris", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setNotice(payload?.error || "Giriş olmadı.");
      return;
    }
    setPassword("");
    setSignedIn(true);
    await refresh();
  }

  async function leave() {
    await fetch("/api/admin/giris", { method: "DELETE" });
    setSignedIn(false);
  }

  function editFabric(row: FabricRow) {
    setFabric({ ...blankFabric(), ...row.payload, id: row.id });
    setNotice("");
  }

  async function saveFabric() {
    if (!fabric.code.trim() || !fabric.name.trim()) {
      setNotice("Kumaş kodu ve adı gerekli.");
      return;
    }
    const response = await fetch("/api/admin/katalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "fabric",
        fabric: { ...fabric, id: fabric.id || crypto.randomUUID() },
      }),
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setNotice(payload?.error || "Kumaş kaydedilemedi.");
      return;
    }
    setNotice("Kumaş vitrine yazıldı.");
    setFabric(blankFabric());
    await refresh();
  }

  async function saveSofa() {
    const response = await fetch("/api/admin/katalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "sofa", sofa }),
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setNotice(payload?.error || "Koltuk kaydedilemedi.");
      return;
    }
    setNotice("Koltuk vitrine yazıldı.");
    setSofa({ id: "", name: "", shape: "modern", note: "" });
    await refresh();
  }

  async function remove(kind: "fabric" | "sofa", id: string) {
    const response = await fetch(`/api/admin/katalog?kind=${kind}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setNotice("Silinemedi.");
      return;
    }
    await refresh();
  }

  if (!ready) {
    return <p className="px-4 py-10 text-center font-serif text-2xl">Hazırlanıyor</p>;
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 py-6 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.14em] text-[#8a5a3b] uppercase">Kumaş dükkanı</p>
      <h1 className="font-serif text-3xl sm:text-4xl">Yönetim</h1>
      <p className="mt-2 text-base leading-7 text-[#5c534c]">
        Kumaş fotoğrafı, fiyat, teknik bilgi ve koltuk adı buradan vitrine yazılır. Adres menüde yoktur.
      </p>
      {notice ? <p className="mt-3 text-base text-[#8a5a3b]">{notice}</p> : null}

      {!configured ? (
        <p className="mt-6 rounded-3xl bg-white px-4 py-4 text-base leading-7 ring-1 ring-[#e4d9cc]">
          Sunucuda ADMIN_PASSWORD tanımlı değil. Vercel ortam değişkenine en az 8 karakterlik bir şifre yazın.
        </p>
      ) : null}

      {configured && !signedIn ? (
        <form
          className="mt-6 rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]"
          onSubmit={(event) => {
            event.preventDefault();
            void enter();
          }}
        >
          <label className="block text-sm font-semibold" htmlFor="yonetici-sifre">
            Yönetici şifresi
          </label>
          <input
            id="yonetici-sifre"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 min-h-12 w-full rounded-2xl bg-[#fbf8f4] px-4 text-base ring-1 ring-[#e4d9cc] outline-none"
          />
          <button type="submit" className="mt-3 min-h-12 rounded-full bg-[#241c16] px-5 text-base text-white">
            Giriş
          </button>
        </form>
      ) : null}

      {signedIn ? (
        <div className="mt-6 space-y-6">
          <button type="button" onClick={() => void leave()} className="min-h-11 rounded-full bg-white px-4 text-sm ring-1 ring-[#e4d9cc]">
            Çıkış
          </button>

          <section className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
            <h2 className="font-serif text-2xl">Kumaş</h2>
            <label className="mt-3 block text-sm">
              Hazır kayıttan doldur
              <select
                className="mt-1 min-h-12 w-full rounded-2xl bg-[#fbf8f4] px-3"
                value=""
                onChange={(event) => {
                  const found = seedFabrics.find((item) => item.id === event.target.value);
                  if (!found) return;
                  const { rgb: _rgb, ...input } = found;
                  setFabric(input);
                }}
              >
                <option value="">Seçin</option>
                {seedFabrics.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Kod" value={fabric.code} onChange={(code) => setFabric({ ...fabric, code })} />
              <Field label="Ad" value={fabric.name} onChange={(name) => setFabric({ ...fabric, name })} />
              <Field label="Renk adı" value={fabric.colorName} onChange={(colorName) => setFabric({ ...fabric, colorName })} />
              <label className="mt-3 block text-sm">
                Renk
                <input
                  type="color"
                  aria-label="Renk seçici"
                  value={/^#[0-9a-fA-F]{6}$/.test(fabric.hex) ? fabric.hex : "#c4a574"}
                  onChange={(event) => {
                    const hex = event.target.value;
                    setFabric({ ...fabric, hex, colorName: turkishColorName(hex) });
                  }}
                  className="mt-1 h-16 w-full cursor-pointer rounded-2xl bg-[#fbf8f4]"
                />
              </label>
              <Field
                label="Fiyat TL / m"
                value={String(fabric.pricePerMeter)}
                onChange={(value) => setFabric({ ...fabric, pricePerMeter: Number(value) || 0 })}
              />
              <Field
                label="Tedarik gün"
                value={String(fabric.leadDays)}
                onChange={(value) => setFabric({ ...fabric, leadDays: Number(value) || 0 })}
              />
              <Select label="Doku" value={fabric.texture} options={textures} onChange={(texture) => setFabric({ ...fabric, texture })} />
              <Select
                label="Renk ailesi"
                value={fabric.colorFamily}
                options={colorFamilies}
                onChange={(colorFamily) => setFabric({ ...fabric, colorFamily })}
              />
              <Select label="Stok" value={fabric.stock} options={stockLevels} onChange={(stock) => setFabric({ ...fabric, stock })} />
              <Field label="Özellik" value={fabric.trait} onChange={(trait) => setFabric({ ...fabric, trait })} />
            </div>
            <label className="mt-3 block text-sm">
              Not
              <textarea
                value={fabric.note}
                onChange={(event) => setFabric({ ...fabric, note: event.target.value })}
                className="mt-1 min-h-20 w-full rounded-2xl bg-[#fbf8f4] px-3 py-2 ring-1 ring-[#e4d9cc] outline-none"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fabric.stainProof}
                  onChange={(event) => setFabric({ ...fabric, stainProof: event.target.checked })}
                />
                Silinebilir
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fabric.petSafe}
                  onChange={(event) => setFabric({ ...fabric, petSafe: event.target.checked })}
                />
                Evcil hayvan dostu
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fabric.hidden}
                  onChange={(event) => setFabric({ ...fabric, hidden: event.target.checked })}
                />
                Vitrinde gizle
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="h-14 w-20 rounded-xl" style={swatchStyle({ ...fabric, rgb: [0, 0, 0] })} />
              <label className="min-h-11 cursor-pointer rounded-full bg-[#fbf8f4] px-4 py-2 text-sm ring-1 ring-[#e4d9cc]">
                Fotoğraf yükle
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void readImageFile(file, 480).then((image) => setFabric((current) => ({ ...current, image })));
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
            <button type="button" onClick={() => void saveFabric()} className="mt-4 min-h-12 rounded-full bg-[#241c16] px-5 text-base text-white">
              Kumaşı kaydet
            </button>
            <ul className="mt-4 space-y-2">
              {fabrics.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1">{row.payload.code} {row.payload.name}</span>
                  <button type="button" onClick={() => editFabric(row)} className="min-h-9 rounded-full px-3 ring-1 ring-[#e4d9cc]">
                    Düzenle
                  </button>
                  <button type="button" onClick={() => void remove("fabric", row.id)} className="min-h-9 rounded-full px-3 text-[#7a3b2e]">
                    Sil
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
            <h2 className="font-serif text-2xl">Koltuk</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Ad" value={sofa.name} onChange={(name) => setSofa({ ...sofa, name })} />
              <label className="block text-sm">
                Biçim
                <select
                  value={sofa.shape}
                  onChange={(event) => setSofa({ ...sofa, shape: event.target.value as SofaShape })}
                  className="mt-1 min-h-12 w-full rounded-2xl bg-[#fbf8f4] px-3"
                >
                  {builtinSofas.map((item) => (
                    <option key={item.id} value={item.shape}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field label="Not" value={sofa.note} onChange={(note) => setSofa({ ...sofa, note })} />
            <button type="button" onClick={() => void saveSofa()} className="mt-4 min-h-12 rounded-full bg-[#241c16] px-5 text-base text-white">
              Koltuğu kaydet
            </button>
            <ul className="mt-4 space-y-2">
              {sofas.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1">
                    {row.name} · {builtinSofas.find((item) => item.shape === row.shape)?.name ?? row.shape}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSofa({
                        id: row.id,
                        name: row.name,
                        shape: (builtinSofas.find((item) => item.shape === row.shape)?.shape ?? "modern") as SofaShape,
                        note: row.note,
                      })
                    }
                    className="min-h-9 rounded-full px-3 ring-1 ring-[#e4d9cc]"
                  >
                    Düzenle
                  </button>
                  <button type="button" onClick={() => void remove("sofa", row.id)} className="min-h-9 rounded-full px-3 text-[#7a3b2e]">
                    Sil
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="mt-3 block text-sm">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-12 w-full rounded-2xl bg-[#fbf8f4] px-3 text-base ring-1 ring-[#e4d9cc] outline-none"
      />
    </label>
  );
}

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="block text-sm">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="mt-1 min-h-12 w-full rounded-2xl bg-[#fbf8f4] px-3"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
