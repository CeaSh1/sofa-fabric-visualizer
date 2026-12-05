"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import {
  formatLira,
  stockLevels,
  swatchStyle,
  type Fabric,
  type FabricInput,
  type StockLevel,
} from "@/data/fabrics";
import {
  calculateMeters,
  careNote,
  copyPlainText,
  defaultCareCards,
  loadCareCards,
  loadCustomSofas,
  metersAt140ForSize,
  metersForSofaText,
  saveCareCards,
  saveCustomSofas,
  emptyPieces,
  formatMeter,
  formatMoney,
  piecePlans,
  priceQuote,
  quoteText,
  suggestFabrics,
  type CareCard,
  type CustomSofa,
  type PieceCounts,
  type PieceId,
} from "@/lib/sales";
import {
  emptySalesRecord,
  type SalesRecord,
  type SavedCustomer,
} from "@/lib/customer-scenes";
import { downloadDataUrl, readImageFile } from "@/lib/image-file";

type ToolId = "meter" | "stock" | "quote" | "care";

const tools: { id: ToolId; title: string; text: string }[] = [
  {
    id: "meter",
    title: "Metraj & Fire Hesaplayıcı",
    text: "Parça adedi, kumaş eni ve desenden gereken metreyi çıkarın.",
  },
  {
    id: "stock",
    title: "Akıllı Kartela & Stok Asistanı",
    text: "Renk, doku veya özellik yazın; stoktaki yakın kumaşlar gelsin.",
  },
  {
    id: "quote",
    title: "Fiyat Teklifi & Sipariş Özeti",
    text: "Metre, iskonto ve KDV ile müşteri teklifini hazırlayın.",
  },
  {
    id: "care",
    title: "Kumaş Bakım Rehberi",
    text: "Kadife, keten, bukle ve şönil bakım notunu kopyalayın.",
  },
];

type SalesToolsProps = {
  fabrics: Fabric[];
  selected: Fabric;
  onSelect: (id: string) => void;
  onUpdate: (input: FabricInput) => void;
  customers: SavedCustomer[];
  onSaveCustomer: (name: string) => Promise<string>;
  onLoadCustomer: (id: string) => void;
  onDeleteCustomer: (id: string) => void;
  captureScene: () => string;
};

export type SalesHandle = {
  read: () => SalesRecord;
  apply: (record: SalesRecord) => void;
};

export const SalesTools = forwardRef<SalesHandle, SalesToolsProps>(function SalesTools(
  {
    fabrics,
    selected,
    onSelect,
    onUpdate,
    customers,
    onSaveCustomer,
    onLoadCustomer,
    onDeleteCustomer,
    captureScene,
  },
  ref,
) {
  const [tool, setTool] = useState<ToolId>("meter");
  const [carriedMeters, setCarriedMeters] = useState<number | null>(null);
  const [carryKey, setCarryKey] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [applied, setApplied] = useState<SalesRecord | null>(null);
  const [applyKey, setApplyKey] = useState(0);
  const live = useRef<SalesRecord>(emptySalesRecord(selected.pricePerMeter));
  const visible = fabrics.filter((item) => !item.hidden);

  useImperativeHandle(ref, () => ({
    read: () => live.current,
    apply: (record) => {
      live.current = record;
      setApplied(record);
      setApplyKey((value) => value + 1);
      setCustomerName(record.customer);
      setTool("quote");
    },
  }));

  return (
    <section className="w-full max-w-full pb-10">
      <div className="shrink-0 space-y-4 border-b border-[#e4d9cc] px-4 py-4 lg:px-6">
        <div>
          <h2 className="font-serif text-4xl">Satış araçları</h2>
          <p className="mt-1 text-lg text-[#5c534c]">
            Metraj, stok, teklif ve bakım. Stüdyo ve arşiv aynı yerinde durur.
          </p>
        </div>
        <CustomerScenes
          name={customerName}
          note={customerNote}
          customers={customers}
          onName={setCustomerName}
          onSave={async () => {
            const message = await onSaveCustomer(customerName);
            setCustomerNote(message);
          }}
          onLoad={onLoadCustomer}
          onDelete={onDeleteCustomer}
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {tools.map((item) => {
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTool(item.id)}
                className={`rounded-3xl px-4 py-4 text-left ring-1 ${
                  active ? "bg-[#8a5a3b] text-white ring-[#8a5a3b]" : "bg-white text-[#241c16] ring-[#e4d9cc]"
                }`}
              >
                <span className="block text-xl font-semibold">{item.title}</span>
                <span className={`mt-1 block text-base ${active ? "text-white/85" : "text-[#5c534c]"}`}>
                  {item.text}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="px-4 py-4 sm:px-6">
        <div hidden={tool !== "meter"}>
          <MeterTool
            fabrics={visible}
            selected={selected}
            onSelect={onSelect}
            applied={applied}
            applyKey={applyKey}
            onLive={(part) => {
              live.current = { ...live.current, ...part };
            }}
            onCarry={(meters) => {
              setCarriedMeters(meters);
              setCarryKey((value) => value + 1);
              setTool("quote");
            }}
          />
        </div>
        <div hidden={tool !== "stock"}>
          <StockTool fabrics={fabrics} selected={selected} onSelect={onSelect} onUpdate={onUpdate} />
        </div>
        <div hidden={tool !== "quote"}>
          <QuoteTool
            fabrics={visible}
            selected={selected}
            onSelect={onSelect}
            carriedMeters={carriedMeters}
            carryKey={carryKey}
            applied={applied}
            applyKey={applyKey}
            captureScene={captureScene}
            onLive={(part) => {
              live.current = { ...live.current, ...part };
            }}
          />
        </div>
        <div hidden={tool !== "care"}>
          <CareTool />
        </div>
      </div>
    </section>
  );
});

function MeterTool({
  fabrics,
  selected,
  onSelect,
  onCarry,
  applied,
  applyKey,
  onLive,
}: {
  fabrics: Fabric[];
  selected: Fabric;
  onSelect: (id: string) => void;
  onCarry: (meters: number) => void;
  applied: SalesRecord | null;
  applyKey: number;
  onLive: (part: Pick<SalesRecord, "counts" | "customs" | "width" | "repeat" | "waste">) => void;
}) {
  const [counts, setCounts] = useState<PieceCounts>(emptyPieces);
  const [customs, setCustoms] = useState<CustomSofa[]>([]);
  const [customName, setCustomName] = useState("");
  const [customWidth, setCustomWidth] = useState(0);
  const [customDepth, setCustomDepth] = useState(0);
  const [customCount, setCustomCount] = useState(1);
  const [customNote, setCustomNote] = useState("");
  const [width, setWidth] = useState<140 | 280>(140);
  const [repeat, setRepeat] = useState(0);
  const [waste, setWaste] = useState(10);
  const quote = calculateMeters(counts, customs, width, repeat, waste, selected.pricePerMeter);

  useEffect(() => {
    setCustoms(loadCustomSofas());
  }, []);

  useEffect(() => {
    if (!applied) return;
    setCounts(applied.counts);
    setCustoms(applied.customs);
    setWidth(applied.width);
    setRepeat(applied.repeat);
    setWaste(applied.waste);
    saveCustomSofas(applied.customs);
  }, [applyKey, applied]);

  useEffect(() => {
    onLive({ counts, customs, width, repeat, waste });
  }, [counts, customs, width, repeat, waste, onLive]);

  function storeCustoms(next: CustomSofa[]) {
    setCustoms(next);
    saveCustomSofas(next);
  }

  function setCount(id: PieceId, value: number) {
    setCounts((current) => ({ ...current, [id]: Math.max(0, Math.round(value)) }));
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {piecePlans.map((plan) => (
            <div key={plan.id} className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
              <p className="text-lg font-semibold">{plan.name}</p>
              <p className="text-base text-[#5c534c]">140 cm ende {formatMeter(plan.metersAt140)}</p>
              <div className="mt-3 flex items-center gap-3">
                <RoundButton label={`${plan.name} azalt`} onClick={() => setCount(plan.id, counts[plan.id] - 1)}>
                  −
                </RoundButton>
                <input
                  aria-label={`${plan.name} adedi`}
                  inputMode="numeric"
                  value={counts[plan.id]}
                  onChange={(event) => setCount(plan.id, Number(event.target.value))}
                  className="h-14 w-20 rounded-2xl bg-[#f7f2eb] text-center text-2xl font-semibold"
                />
                <RoundButton label={`${plan.name} artır`} onClick={() => setCount(plan.id, counts[plan.id] + 1)}>
                  +
                </RoundButton>
              </div>
            </div>
          ))}
          {customs.map((sofa) => (
            <div key={sofa.id} className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg font-semibold">{sofa.name}</p>
                <button
                  type="button"
                  onClick={() => storeCustoms(customs.filter((item) => item.id !== sofa.id))}
                  className="min-h-11 shrink-0 rounded-full bg-[#f8e8e2] px-4 text-lg font-semibold text-[#7a3b2e]"
                >
                  Sil
                </button>
              </div>
              <p className="text-base text-[#5c534c]">
                {sofa.widthCm} × {sofa.depthCm} cm · 140 cm ende{" "}
                {formatMeter(metersForSofaText(sofa.name)?.meters ?? metersAt140ForSize(sofa.widthCm, sofa.depthCm))}
                {metersForSofaText(sofa.name) ? ` · ${metersForSofaText(sofa.name)?.title}` : ""}
              </p>
              <div className="mt-3 flex items-center gap-3">
                <RoundButton
                  label={`${sofa.name} azalt`}
                  onClick={() =>
                    storeCustoms(
                      customs.map((item) =>
                        item.id === sofa.id ? { ...item, count: Math.max(0, item.count - 1) } : item,
                      ),
                    )
                  }
                >
                  −
                </RoundButton>
                <input
                  aria-label={`${sofa.name} adedi`}
                  inputMode="numeric"
                  value={sofa.count}
                  onChange={(event) => {
                    const count = Math.max(0, Math.round(Number(event.target.value) || 0));
                    storeCustoms(customs.map((item) => (item.id === sofa.id ? { ...item, count } : item)));
                  }}
                  className="h-14 w-20 rounded-2xl bg-[#f7f2eb] text-center text-2xl font-semibold"
                />
                <RoundButton
                  label={`${sofa.name} artır`}
                  onClick={() =>
                    storeCustoms(
                      customs.map((item) => (item.id === sofa.id ? { ...item, count: item.count + 1 } : item)),
                    )
                  }
                >
                  +
                </RoundButton>
              </div>
            </div>
          ))}
        </div>
        <form
          className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]"
          onSubmit={(event) => {
            event.preventDefault();
            const name = customName.trim();
            if (!name) {
              setCustomNote("Koltuk adı gerekli.");
              return;
            }
            if (customWidth <= 0 || customDepth <= 0) {
              setCustomNote("En ve boy santimetre olarak girilmeli.");
              return;
            }
            storeCustoms([
              ...customs,
              {
                id: crypto.randomUUID(),
                name,
                widthCm: customWidth,
                depthCm: customDepth,
                count: Math.max(1, Math.round(customCount)),
              },
            ]);
            setCustomName("");
            setCustomWidth(0);
            setCustomDepth(0);
            setCustomCount(1);
            setCustomNote("Özel koltuk eklendi.");
          }}
        >
          <h3 className="font-serif text-3xl">Özel Koltuk Ekle</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-lg font-semibold sm:col-span-2">
              Koltuk adı
              <input
                value={customName}
                onChange={(event) => setCustomName(event.target.value)}
                className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
              />
            </label>
            <label className="block text-lg font-semibold">
              En (cm)
              <input
                inputMode="decimal"
                value={customWidth || ""}
                onChange={(event) => setCustomWidth(Math.max(0, Number(event.target.value.replace(",", ".")) || 0))}
                className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
              />
            </label>
            <label className="block text-lg font-semibold">
              Boy (cm)
              <input
                inputMode="decimal"
                value={customDepth || ""}
                onChange={(event) => setCustomDepth(Math.max(0, Number(event.target.value.replace(",", ".")) || 0))}
                className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
              />
            </label>
            {customName.trim() ? (
              <p className="text-lg text-[#5c534c] sm:col-span-2">
                {metersForSofaText(customName)
                  ? `${metersForSofaText(customName)?.title} için tahmini ${formatMeter(metersForSofaText(customName)?.meters ?? 0)}`
                  : customWidth > 0 && customDepth > 0
                    ? `Ölçüye göre tahmini ${formatMeter(metersAt140ForSize(customWidth, customDepth))}`
                    : "Berjer, ikili, üçlü, L köşe veya U koltuk yazınca metraj çıkar."}
              </p>
            ) : null}
            <label className="block text-lg font-semibold">
              Adet
              <input
                inputMode="numeric"
                value={customCount}
                onChange={(event) => setCustomCount(Math.max(0, Math.round(Number(event.target.value) || 0)))}
                className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
              />
            </label>
          </div>
          <button
            type="submit"
            className="mt-4 min-h-14 rounded-full bg-[#241c16] px-6 text-xl font-semibold text-white"
          >
            Özel koltuk ekle
          </button>
          {customNote ? <p className="mt-3 text-lg font-semibold text-[#8a5a3b]">{customNote}</p> : null}
        </form>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
            <p className="text-lg font-semibold">Kumaş eni</p>
            <div className="mt-3 flex gap-2">
              {([140, 280] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={width === value}
                  onClick={() => setWidth(value)}
                  className={`min-h-14 flex-1 rounded-full text-lg font-semibold ${
                    width === value ? "bg-[#241c16] text-white" : "bg-[#f7f2eb]"
                  }`}
                >
                  {value} cm
                </button>
              ))}
            </div>
          </div>
          <NumberField label="Desen tekrarı (raport cm)" value={repeat} onChange={setRepeat} />
          <NumberField label="Fire / dikiş payı (%)" value={waste} onChange={setWaste} />
        </div>
      </div>
      <div className="h-fit rounded-3xl bg-white p-5 ring-1 ring-[#e4d9cc]">
        <label className="block text-lg font-semibold" htmlFor="meter-fabric">
          Kumaş
        </label>
        <select
          id="meter-fabric"
          value={selected.id}
          onChange={(event) => onSelect(event.target.value)}
          className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-3 text-lg font-semibold"
        >
          {fabrics.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} {item.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-lg text-[#5c534c]">{formatLira(selected.pricePerMeter)} / metre</p>
        <dl className="mt-4 space-y-2 text-lg">
          <ResultRow label="Parça metrajı" value={formatMeter(quote.cutMeters)} />
          <ResultRow label="Desen payı" value={formatMeter(quote.patternMeters)} />
          <ResultRow label="Net metre" value={formatMeter(quote.netMeters)} />
          <ResultRow label="Fire dahil toplam" value={formatMeter(quote.totalMeters)} strong />
          <ResultRow label="Tahmini tutar" value={formatLira(quote.amount)} strong />
        </dl>
        <button
          type="button"
          disabled={quote.totalMeters <= 0}
          onClick={() => onCarry(quote.totalMeters)}
          className="mt-4 min-h-14 w-full rounded-full bg-[#8a5a3b] text-xl font-semibold text-white disabled:opacity-40"
        >
          Bu metreyi teklife yaz
        </button>
        <p className="mt-3 text-base text-[#5c534c]">
          140 cm ende 3’lü 8 m, 2’li 5,5 m, berjer 3,5 m, köşe 14 m, puf 1,5 m kabul edilir. Özel
          koltukta 140 cm metraj, en çarpı boyun 2600’e bölünmesiyle çıkar; sırt ve kolçak payı
          dahildir. 280 cm ende miktar yarıya iner. Desen tekrarı her parça için eklenir, fire en
          sona bindirilir.
        </p>
      </div>
    </div>
  );
}

function StockTool({
  fabrics,
  selected,
  onSelect,
  onUpdate,
}: {
  fabrics: Fabric[];
  selected: Fabric;
  onSelect: (id: string) => void;
  onUpdate: (input: FabricInput) => void;
}) {
  const [query, setQuery] = useState("");
  const { matches, alternatives } = suggestFabrics(fabrics, query, selected);
  const focus = matches[0] ?? selected;

  function patch(item: Fabric, change: Partial<FabricInput>) {
    const { rgb: _rgb, ...input } = item;
    onUpdate({ ...input, ...change });
  }

  return (
    <div className="space-y-4">
      <label className="block rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
        <span className="text-lg font-semibold">Renk, doku veya özellik</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Örnek: lacivert kadife, leke tutmaz, evcil hayvan"
          className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
        />
      </label>
      <ResultHeading>
        {query.trim() ? "Aramaya uyan kumaşlar" : "Seçili kumaşa yakın, eldeki kumaşlar"}
      </ResultHeading>
      {matches.length === 0 ? (
        <p className="rounded-3xl bg-white px-5 py-4 text-lg ring-1 ring-[#e4d9cc]">
          Bu aramaya uyan kumaş yok. Yazımı kontrol edin veya daha kısa bir kelime deneyin.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {matches.map((item) => (
            <FabricStockCard
              key={item.id}
              item={item}
              selected={item.id === selected.id}
              onSelect={() => onSelect(item.id)}
              onPatch={(change) => patch(item, change)}
            />
          ))}
        </div>
      )}
      {alternatives.length > 0 ? (
        <>
          <ResultHeading>{focus.code} için stoktaki yakın alternatifler</ResultHeading>
          <div className="grid gap-3 lg:grid-cols-2">
            {alternatives.map((item) => (
              <FabricStockCard
                key={item.id}
                item={item}
                selected={item.id === selected.id}
                onSelect={() => onSelect(item.id)}
                onPatch={(change) => patch(item, change)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function FabricStockCard({
  item,
  selected,
  onSelect,
  onPatch,
}: {
  item: Fabric;
  selected: boolean;
  onSelect: () => void;
  onPatch: (change: Partial<FabricInput>) => void;
}) {
  return (
    <article className={`rounded-3xl bg-white p-4 ring-1 ${selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"}`}>
      <button type="button" onClick={onSelect} className="flex w-full gap-3 text-left">
        <span className="h-16 w-16 shrink-0 rounded-2xl" style={swatchStyle(item)} />
        <span>
          <span className="block text-lg font-semibold text-[#8a5a3b]">{item.code}</span>
          <span className="block text-xl font-semibold">{item.name}</span>
          <span className="block text-lg text-[#5c534c]">
            {item.texture} · {item.colorName} · {formatLira(item.pricePerMeter)} / metre
          </span>
        </span>
      </button>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-base font-semibold">
          Stok durumu
          <select
            value={item.stock}
            onChange={(event) => onPatch({ stock: event.target.value as StockLevel })}
            className="mt-1 min-h-12 w-full rounded-2xl bg-[#f7f2eb] px-3 text-lg"
          >
            {stockLevels.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label className="text-base font-semibold">
          Tedarik süresi (gün)
          <input
            inputMode="numeric"
            value={item.leadDays}
            onChange={(event) => onPatch({ leadDays: Math.max(0, Number(event.target.value) || 0) })}
            className="mt-1 min-h-12 w-full rounded-2xl bg-[#f7f2eb] px-3 text-lg"
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <ToggleChip
          on={item.stainProof}
          label={item.stainProof ? "Leke tutmaz" : "Leke tutmaz değil"}
          onClick={() => onPatch({ stainProof: !item.stainProof })}
        />
        <ToggleChip
          on={item.petSafe}
          label={item.petSafe ? "Evcil hayvana dayanır" : "Evcil hayvan için hassas"}
          onClick={() => onPatch({ petSafe: !item.petSafe })}
        />
      </div>
    </article>
  );
}

function QuoteTool({
  fabrics,
  selected,
  onSelect,
  carriedMeters,
  carryKey,
  applied,
  applyKey,
  captureScene,
  onLive,
}: {
  fabrics: Fabric[];
  selected: Fabric;
  onSelect: (id: string) => void;
  carriedMeters: number | null;
  carryKey: number;
  applied: SalesRecord | null;
  applyKey: number;
  captureScene: () => string;
  onLive: (
    part: Pick<
      SalesRecord,
      "customer" | "meters" | "unitPrice" | "discount" | "vat" | "delivery" | "deposit" | "sceneImage"
    >,
  ) => void;
}) {
  const [customer, setCustomer] = useState("");
  const [meters, setMeters] = useState(carriedMeters ?? 0);
  const [unitPrice, setUnitPrice] = useState(selected.pricePerMeter);
  const [discount, setDiscount] = useState(0);
  const [vat, setVat] = useState(20);
  const [delivery, setDelivery] = useState("");
  const [deposit, setDeposit] = useState("");
  const [sceneImage, setSceneImage] = useState("");
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const skipPrice = useRef(false);

  useEffect(() => {
    if (!applied) return;
    skipPrice.current = true;
    setCustomer(applied.customer);
    setMeters(applied.meters);
    setUnitPrice(applied.unitPrice);
    setDiscount(applied.discount);
    setVat(applied.vat);
    setDelivery(applied.delivery);
    setDeposit(applied.deposit);
    setSceneImage(applied.sceneImage);
  }, [applyKey, applied]);

  useEffect(() => {
    if (carriedMeters === null) return;
    setMeters(carriedMeters);
  }, [carryKey, carriedMeters]);

  useEffect(() => {
    if (skipPrice.current) {
      skipPrice.current = false;
      return;
    }
    setUnitPrice(selected.pricePerMeter);
  }, [selected.id, selected.pricePerMeter]);

  useEffect(() => {
    onLive({ customer, meters, unitPrice, discount, vat, delivery, deposit, sceneImage });
  }, [customer, meters, unitPrice, discount, vat, delivery, deposit, sceneImage, onLive]);

  const priced = priceQuote({
    customer,
    fabric: selected,
    meters,
    unitPrice,
    discountPercent: discount,
    vatPercent: vat,
    delivery,
  });

  async function copySummary() {
    const copied = await copyPlainText(
      quoteText({
        customer,
        fabric: selected,
        meters,
        unitPrice,
        discountPercent: discount,
        vatPercent: vat,
        delivery,
        deposit,
      }),
    );
    setManualCopy(copied ? "" : quoteText({
      customer,
      fabric: selected,
      meters,
      unitPrice,
      discountPercent: discount,
      vatPercent: vat,
      delivery,
      deposit,
    }));
    setNotice(copied ? "WhatsApp özeti kopyalandı." : "Kopya hazır. Aşağıdaki metni seçip kopyalayın.");
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,0.9fr)]">
      <div className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-[#e4d9cc]">
        <Field label="Müşteri adı">
          <input
            value={customer}
            onChange={(event) => setCustomer(event.target.value)}
            className="min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
          />
        </Field>
        <Field label="Kumaş">
          <select
            value={selected.id}
            onChange={(event) => onSelect(event.target.value)}
            className="min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-3 text-lg font-semibold"
          >
            {fabrics.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} {item.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField label="Metre" value={meters} onChange={setMeters} step="0.1" />
          <NumberField label="Birim fiyat (TL)" value={unitPrice} onChange={setUnitPrice} />
          <NumberField label="İskonto (%)" value={discount} onChange={setDiscount} />
          <NumberField label="KDV (%)" value={vat} onChange={setVat} />
        </div>
        <div className="flex flex-wrap gap-2">
          {[5, 10, 15].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={discount === value}
              onClick={() => setDiscount(value)}
              className={`min-h-12 rounded-full px-5 text-lg font-semibold ${
                discount === value ? "bg-[#8a5a3b] text-white" : "bg-[#f7f2eb] ring-1 ring-[#e4d9cc]"
              }`}
            >
              %{value}
            </button>
          ))}
        </div>
        <Field label="Kapora / ödeme notu">
          <textarea
            value={deposit}
            onChange={(event) => setDeposit(event.target.value)}
            rows={2}
            className="w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
            placeholder="Örn. 5.000 TL kapora alındı"
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const image = captureScene();
              if (!image) {
                setNotice("Sahne görseli yok. 3D stüdyoda görünümü açıp yeniden deneyin.");
                return;
              }
              setSceneImage(image);
              setNotice("Sahne görseli teklife eklendi.");
            }}
            className="min-h-12 rounded-full bg-[#241c16] px-5 text-lg font-semibold text-white"
          >
            Sahne görselini ekle
          </button>
          <label className="flex min-h-12 cursor-pointer items-center rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc]">
            Görsel yükle
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void readImageFile(file, 960)
                  .then((image) => {
                    setSceneImage(image);
                    setNotice("Görsel teklife eklendi.");
                  })
                  .catch(() => setNotice("Görsel açılamadı."));
              }}
            />
          </label>
          <button
            type="button"
            disabled={!sceneImage}
            onClick={() => downloadDataUrl(sceneImage, "sahne-gorseli")}
            className="min-h-12 rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc] disabled:opacity-40"
          >
            Sahne Görseli İndir
          </button>
        </div>
        <Field label="Teslim notu">
          <textarea
            value={delivery}
            onChange={(event) => setDelivery(event.target.value)}
            rows={3}
            className="w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
          />
        </Field>
      </div>
      <div id="teklif-yazdir" className="h-fit rounded-3xl bg-white p-5 ring-1 ring-[#e4d9cc]">
        <p className="text-base font-semibold text-[#8a5a3b]">Kumaş dükkanı</p>
        <h3 className="font-serif text-3xl">Fiyat teklifi</h3>
        <p className="mt-2 text-xl font-semibold">{customer.trim() || "Müşteri"}</p>
        <p className="text-lg">
          {selected.code} {selected.name}
        </p>
        <dl className="mt-4 space-y-2 text-lg">
          <ResultRow label="Metre" value={formatMeter(priced.meters)} />
          <ResultRow label="Birim fiyat" value={formatLira(priced.unit)} />
          <ResultRow label="Ara toplam" value={formatMoney(priced.gross)} />
          <ResultRow label={`İskonto (%${priced.discountPercent})`} value={formatMoney(priced.discount)} />
          <ResultRow label={`KDV (%${priced.vatPercent})`} value={formatMoney(priced.vat)} />
          <ResultRow label="Genel toplam" value={formatMoney(priced.total)} strong />
        </dl>
        {delivery.trim() ? <p className="mt-3 text-lg">Teslim notu: {delivery.trim()}</p> : null}
        {deposit.trim() ? <p className="mt-2 text-lg">Kapora / ödeme: {deposit.trim()}</p> : null}
        {sceneImage ? (
          <img src={sceneImage} alt="Sahne görseli" className="mt-4 max-h-64 w-full rounded-2xl object-cover" />
        ) : null}
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copySummary()}
            className="min-h-14 rounded-full bg-[#241c16] px-5 text-lg font-semibold text-white"
          >
            WhatsApp Özeti Kopyala
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-14 rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc]"
          >
            Yazdır / PDF
          </button>
        </div>
        {notice ? <p className="no-print mt-3 text-lg font-semibold text-[#8a5a3b]">{notice}</p> : null}
        {manualCopy ? (
          <textarea
            readOnly
            value={manualCopy}
            className="no-print mt-3 min-h-40 w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
          />
        ) : null}
      </div>
    </div>
  );
}

function CareTool() {
  const [cards, setCards] = useState<CareCard[]>(defaultCareCards);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CareCard | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [careNoteText, setCareNoteText] = useState("");

  useEffect(() => {
    setCards(loadCareCards());
  }, []);

  function persist(next: CareCard[]) {
    setCards(next);
    saveCareCards(next);
  }

  async function copy(id: string, text: string) {
    const ok = await copyPlainText(text);
    setCopied(ok ? id : "");
    setCareNoteText(ok ? "" : text);
  }

  function startEdit(card: CareCard) {
    setEditingId(card.id);
    setDraft({ ...card });
    setCareNoteText("");
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => {
          const card: CareCard = {
            id: crypto.randomUUID(),
            title: "",
            stain: "",
            sun: "",
            use: "",
          };
          setCards((current) => [card, ...current]);
          startEdit(card);
        }}
        className="min-h-14 rounded-full bg-[#241c16] px-6 text-xl font-semibold text-white"
      >
        + Bakım Kartı Ekle
      </button>
      <div className="grid gap-3 lg:grid-cols-2">
        {cards.map((card) => {
          const editing = editingId === card.id && draft?.id === card.id;
          const shown = editing && draft ? draft : card;
          return (
            <article key={card.id} className="rounded-3xl bg-white p-5 ring-1 ring-[#e4d9cc]">
              {editing && draft ? (
                <div className="space-y-3">
                  <label className="block text-lg font-semibold">
                    Kart adı
                    <input
                      value={draft.title}
                      onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                      className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-4 text-xl"
                    />
                  </label>
                  <label className="block text-lg font-semibold">
                    Leke temizliği
                    <textarea
                      value={draft.stain}
                      rows={3}
                      onChange={(event) => setDraft({ ...draft, stain: event.target.value })}
                      className="mt-2 w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
                    />
                  </label>
                  <label className="block text-lg font-semibold">
                    Güneş koruması
                    <textarea
                      value={draft.sun}
                      rows={3}
                      onChange={(event) => setDraft({ ...draft, sun: event.target.value })}
                      className="mt-2 w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
                    />
                  </label>
                  <label className="block text-lg font-semibold">
                    Kullanım
                    <textarea
                      value={draft.use}
                      rows={3}
                      onChange={(event) => setDraft({ ...draft, use: event.target.value })}
                      className="mt-2 w-full rounded-2xl bg-[#f7f2eb] px-4 py-3 text-lg"
                    />
                  </label>
                  {careNoteText && editingId === card.id ? (
                    <p className="text-lg font-semibold text-[#7a3b2e]">{careNoteText}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const title = draft.title.trim();
                        if (!title) {
                          setCareNoteText("Kart adı gerekli.");
                          return;
                        }
                        const next = cards.map((item) =>
                          item.id === draft.id
                            ? { ...draft, title, stain: draft.stain.trim(), sun: draft.sun.trim(), use: draft.use.trim() }
                            : item,
                        );
                        persist(next);
                        setEditingId(null);
                        setDraft(null);
                        setCareNoteText("");
                      }}
                      className="min-h-14 rounded-full bg-[#8a5a3b] px-5 text-lg font-semibold text-white"
                    >
                      Kaydet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!card.title.trim()) persist(cards.filter((item) => item.id !== card.id));
                        setEditingId(null);
                        setDraft(null);
                        setCareNoteText("");
                      }}
                      className="min-h-14 rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc]"
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="font-serif text-3xl">{shown.title || "Adsız kart"}</h3>
                  <p className="mt-3 text-lg">
                    <span className="font-semibold">Leke temizliği. </span>
                    {shown.stain || "Henüz yazılmadı."}
                  </p>
                  <p className="mt-2 text-lg">
                    <span className="font-semibold">Güneş koruması. </span>
                    {shown.sun || "Henüz yazılmadı."}
                  </p>
                  <p className="mt-2 text-lg">
                    <span className="font-semibold">Kullanım. </span>
                    {shown.use || "Henüz yazılmadı."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copy(card.id, careNote(shown))}
                      className="min-h-14 rounded-full bg-[#8a5a3b] px-5 text-lg font-semibold text-white"
                    >
                      {copied === card.id ? "Bakım notu kopyalandı" : "Bakım notunu kopyala"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(card)}
                      className="min-h-14 rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc]"
                    >
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        persist(cards.filter((item) => item.id !== card.id));
                        if (editingId === card.id) {
                          setEditingId(null);
                          setDraft(null);
                        }
                        if (copied === card.id || copied === "") {
                          setCopied(null);
                          setCareNoteText("");
                        }
                      }}
                      className="min-h-14 rounded-full bg-[#f8e8e2] px-5 text-lg font-semibold text-[#7a3b2e]"
                    >
                      Sil
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
      {cards.length === 0 ? (
        <p className="rounded-3xl bg-white px-5 py-4 text-lg ring-1 ring-[#e4d9cc]">
          Rehber boş. Yeni bir bakım kartı ekleyin.
        </p>
      ) : null}
      {copied === "" ? (
        <p className="text-lg font-semibold text-[#7a3b2e]">
          Kopyalanamadı. Metni seçip kendiniz kopyalayın.
        </p>
      ) : null}
      {careNoteText && !editingId ? (
        <textarea readOnly value={careNoteText} className="min-h-40 w-full rounded-2xl bg-white px-4 py-3 text-lg ring-1 ring-[#e4d9cc]" />
      ) : null}
    </div>
  );
}

function CustomerScenes({
  name,
  note,
  customers,
  onName,
  onSave,
  onLoad,
  onDelete,
}: {
  name: string;
  note: string;
  customers: SavedCustomer[];
  onName: (name: string) => void;
  onSave: () => void;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-[#e4d9cc]">
      <h3 className="font-serif text-3xl">Kayıtlı müşteri / sahne</h3>
      <p className="mt-1 text-lg text-[#5c534c]">
        Seçili koltuk, kumaş, oda renkleri, yerleşim, metraj ve teklif bu isimle saklanır.
      </p>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <input
          value={name}
          onChange={(event) => onName(event.target.value)}
          placeholder="Müşteri veya sahne adı"
          aria-label="Kayıt adı"
          className="min-h-14 w-full min-w-0 flex-1 rounded-2xl bg-[#f7f2eb] px-4 text-xl sm:w-auto"
        />
        <button
          type="submit"
          className="min-h-14 rounded-full bg-[#241c16] px-6 text-lg font-semibold text-white"
        >
          Kaydet
        </button>
      </form>
      {note ? <p className="mt-3 text-lg font-semibold text-[#8a5a3b]">{note}</p> : null}
      {customers.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {customers.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#f7f2eb] px-3 py-2">
              <span className="mr-auto text-xl font-semibold">{item.name}</span>
              <button
                type="button"
                onClick={() => onLoad(item.id)}
                className="min-h-12 rounded-full bg-[#8a5a3b] px-5 text-lg font-semibold text-white"
              >
                Yükle
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="min-h-12 rounded-full bg-white px-5 text-lg font-semibold text-[#7a3b2e] ring-1 ring-[#e4d9cc]"
              >
                Sil
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-lg text-[#5c534c]">Henüz kayıt yok.</p>
      )}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = "1",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: string;
}) {
  return (
    <label className="block rounded-3xl bg-white p-4 text-lg font-semibold ring-1 ring-[#e4d9cc]">
      {label}
      <input
        inputMode="decimal"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => {
          const next = Number(event.target.value.replace(",", "."));
          onChange(Number.isFinite(next) ? Math.max(0, next) : 0);
        }}
        className="mt-2 min-h-14 w-full rounded-2xl bg-[#f7f2eb] px-3 text-2xl"
      />
    </label>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-lg font-semibold">
      {label}
      <div className="mt-2">{children}</div>
    </label>
  );
}

function ResultRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-2xl font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function ResultHeading({ children }: { children: ReactNode }) {
  return <h3 className="font-serif text-3xl">{children}</h3>;
}

function RoundButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="h-14 w-14 rounded-full bg-[#241c16] text-2xl font-semibold text-white"
    >
      {children}
    </button>
  );
}

function ToggleChip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-12 rounded-full px-4 text-lg font-semibold ${
        on ? "bg-[#241c16] text-white" : "bg-[#f7f2eb] text-[#241c16]"
      }`}
    >
      {label}
    </button>
  );
}
