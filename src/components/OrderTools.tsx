"use client";

import { useEffect, useMemo, useState } from "react";
import { blankFabric, formatLira, type Fabric, type FabricInput } from "@/data/fabrics";
import { averageHex, readImageFile } from "@/lib/image-file";
import { calculateMeters, emptyPieces, formatMeter, formatMoney, metersForSofaText, type PieceId } from "@/lib/sales";
import { loadSamples, saveSample } from "@/lib/samples";

function planForSofa(sofaId: string): PieceId {
  if (sofaId === "builtin-loveseat") return "double";
  if (sofaId === "builtin-single" || sofaId === "builtin-armchair" || sofaId === "builtin-minimal") {
    return "chair";
  }
  if (sofaId === "builtin-sectional" || sofaId === "builtin-ushape" || sofaId === "builtin-modular") {
    return "corner";
  }
  if (sofaId === "builtin-ottoman") return "ottoman";
  return "triple";
}

export function OrderTools({
  fabric,
  fabrics,
  sofaId,
  sofaName,
  captureImage,
  onAddSwatch,
}: {
  fabric: Fabric;
  fabrics: Fabric[];
  sofaId: string;
  sofaName: string;
  captureImage: () => string;
  onAddSwatch: (input: FabricInput) => void;
}) {
  const named = metersForSofaText(sofaName);
  const quote = useMemo(() => {
    const match = metersForSofaText(sofaName);
    if (match) {
      return calculateMeters(
        emptyPieces,
        [{ id: "secili", name: sofaName, widthCm: 0, depthCm: 0, count: 1 }],
        140,
        0,
        0,
        fabric.pricePerMeter,
      );
    }
    const counts = { ...emptyPieces, [planForSofa(sofaId)]: 1 };
    return calculateMeters(counts, [], 140, 0, 0, fabric.pricePerMeter);
  }, [sofaId, sofaName, fabric.pricePerMeter]);
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<string[]>([fabric.id]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);

  const choices = fabrics.filter((item) => !item.hidden).slice(0, 24);

  useEffect(() => {
    setSaved(loadSamples().length);
  }, [notice]);

  useEffect(() => {
    setPicked((current) => (current.includes(fabric.id) ? current : [fabric.id, ...current].slice(0, 3)));
  }, [fabric.id]);

  function toggle(id: string) {
    setPicked((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  }

  function summaryText() {
    return [
      "Kumaş dükkanı",
      `${sofaName} · ${fabric.code} ${fabric.name}`,
      `Tahmini metraj: ${formatMeter(quote.totalMeters)}`,
      `Tahmini tutar: ${formatMoney(quote.amount)}`,
      `${formatLira(fabric.pricePerMeter)} / metre, 140 cm en`,
    ].join("\n");
  }

  function shareWhatsApp() {
    const url = `https://wa.me/?text=${encodeURIComponent(summaryText())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function downloadPdf() {
    const image = captureImage();
    const page = window.open("", "_blank", "noopener,noreferrer");
    if (!page) {
      setNotice("Pencere açılamadı. Tarayıcı engelini kapatıp yeniden deneyin.");
      return;
    }
    const safe = summaryText().replace(/</g, "");
    page.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Kumaş dükkanı teklif</title>
      <style>body{font-family:Georgia,serif;color:#241c16;padding:32px} img{max-width:100%;border-radius:16px} p{white-space:pre-line;font-size:18px}</style>
      </head><body><h1>Kumaş dükkanı</h1>${image ? `<img alt="Tasarım" src="${image}">` : ""}<p>${safe}</p>
      <script>onload=()=>print()<\/script></body></html>`);
    page.document.close();
  }

  function downloadImage() {
    const image = captureImage();
    if (!image) {
      setNotice("Önce 3D sahneyi veya oda fotoğrafını açın.");
      return;
    }
    const link = document.createElement("a");
    link.href = image;
    link.download = "koltuk-tasarim.jpg";
    link.click();
  }

  async function addSwatch(file: File) {
    setBusy(true);
    setNotice("");
    try {
      const image = await readImageFile(file, 720);
      const hex = await averageHex(image);
      const code = `KR-${Math.floor(100 + Math.random() * 900)}`;
      onAddSwatch({
        ...blankFabric(),
        id: crypto.randomUUID(),
        code,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 32) || "Kartela",
        colorName: "Kartela",
        hex,
        image,
        pricePerMeter: fabric.pricePerMeter,
        note: "Yüklenen kumaş fotoğrafı.",
        trait: "Kartela",
      });
      setNotice("Kartela eklendi ve seçildi. Fiyat, o anki kumaşın metre fiyatıdır.");
    } catch {
      setNotice("Kartela okunamadı. JPG veya PNG deneyin.");
    } finally {
      setBusy(false);
    }
  }

  function requestSample() {
    const chosen = fabrics.filter((item) => picked.includes(item.id)).slice(0, 3);
    if (!name.trim() || !phone.trim()) {
      setNotice("Numune için ad ve telefon yazın.");
      return;
    }
    if (chosen.length === 0) {
      setNotice("En az bir kumaş seçin. En fazla üç kumaş gider.");
      return;
    }
    saveSample({
      id: crypto.randomUUID(),
      name: name.trim(),
      phone: phone.trim(),
      note: note.trim(),
      fabrics: chosen.map((item) => ({ id: item.id, code: item.code, name: item.name })),
      createdAt: new Date().toISOString(),
    });
    const text = [
      "Ücretsiz numune talebi",
      name.trim(),
      phone.trim(),
      chosen.map((item) => `${item.code} ${item.name}`).join(", "),
      note.trim(),
    ]
      .filter(Boolean)
      .join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setNotice("Talep bu cihaza kaydedildi ve WhatsApp metni açıldı.");
  }

  return (
    <div className="mx-3 mt-3 rounded-3xl bg-white px-4 py-3 ring-1 ring-[#e4d9cc] sm:mx-4">
      <p className="text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Tahmini sipariş</p>
      <p className="mt-1 font-serif text-lg tracking-wide text-[#241c16]">
        {sofaName}
        {named && named.title.toLocaleLowerCase("tr") !== sofaName.trim().toLocaleLowerCase("tr")
          ? ` · ${named.title}`
          : ""}{" "}
        · tahmini {formatMeter(quote.totalMeters)} · {formatMoney(quote.amount)}
      </p>
      <p className="text-sm text-[#5c534c]">140 cm ende, fire hariç. Kesin metraj dükkanda ölçülür.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={shareWhatsApp} className="min-h-10 rounded-full bg-[#241c16] px-4 text-sm text-[#f7f2eb]">
          WhatsApp
        </button>
        <button type="button" onClick={downloadPdf} className="min-h-10 rounded-full bg-white px-4 text-sm ring-1 ring-[#e4d9cc]">
          PDF
        </button>
        <button type="button" onClick={downloadImage} className="min-h-10 rounded-full bg-white px-4 text-sm ring-1 ring-[#e4d9cc]">
          Görsel
        </button>
        <label className="min-h-10 cursor-pointer rounded-full bg-white px-4 py-2 text-sm ring-1 ring-[#e4d9cc]">
          {busy ? "Kartela..." : "Kartela yükle"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void addSwatch(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>

      <p className="mt-4 text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">
        Ücretsiz numune · en fazla 3
      </p>
      <div className="mt-2 flex max-w-full gap-2 overflow-x-auto">
        {choices.map((item) => {
          const on = picked.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(item.id)}
              className={`min-h-9 shrink-0 rounded-full px-3 text-sm ${
                on ? "bg-[#8a5a3b] text-white" : "bg-[#fbf8f4] text-[#3f3832] ring-1 ring-[#e4d9cc]"
              }`}
            >
              {item.code}
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ad"
          aria-label="Ad"
          className="min-h-10 rounded-2xl bg-[#fbf8f4] px-3 text-sm ring-1 ring-[#e4d9cc] outline-none"
        />
        <input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Telefon"
          aria-label="Telefon"
          className="min-h-10 rounded-2xl bg-[#fbf8f4] px-3 text-sm ring-1 ring-[#e4d9cc] outline-none"
        />
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Not"
          aria-label="Not"
          className="min-h-10 rounded-2xl bg-[#fbf8f4] px-3 text-sm ring-1 ring-[#e4d9cc] outline-none"
        />
      </div>
      <button
        type="button"
        onClick={requestSample}
        className="mt-2 min-h-10 rounded-full bg-[#8a5a3b] px-4 text-sm font-medium text-white"
      >
        Ücretsiz Numune İste
      </button>
      {saved > 0 ? <p className="mt-1 text-xs text-[#5c534c]">Bu cihazda {saved} numune kaydı var.</p> : null}
      {notice ? <p className="mt-2 text-sm text-[#8a5a3b]">{notice}</p> : null}
    </div>
  );
}
