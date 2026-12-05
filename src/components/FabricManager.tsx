import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  blankFabric,
  colorFamilies,
  environments,
  formatLira,
  stockLevels,
  swatchStyle,
  textures,
  type Fabric,
  type FabricInput,
} from "@/data/fabrics";
import { colorSwatches, turkishColorName } from "@/lib/color-name";
import { averageHex, readImageFile } from "@/lib/image-file";

type FabricManagerProps = {
  fabrics: Fabric[];
  account?: boolean;
  onSave: (fabric: FabricInput) => void;
  onDelete: (id: string) => void;
  onToggleHidden: (id: string) => void;
};

export function FabricManager({
  fabrics,
  account = false,
  onSave,
  onDelete,
  onToggleHidden,
}: FabricManagerProps) {
  const [draft, setDraft] = useState<FabricInput>(blankFabric());
  const [message, setMessage] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  function openEditor(next: FabricInput) {
    setDraft(next);
    setMessage(null);
    setEditorOpen(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }

  useEffect(() => {
    if (!draft.id) return;
    const current = fabrics.find((item) => item.id === draft.id);
    if (!current) setDraft(blankFabric());
  }, [fabrics, draft.id]);

  function edit(item: Fabric) {
    const { rgb: _rgb, ...input } = item;
    openEditor(input);
  }

  async function addTexture(file: File) {
    try {
      const image = await readImageFile(file, 480);
      const hex = await averageHex(image);
      setDraft((current) => ({ ...current, image, hex, colorName: turkishColorName(hex) }));
      setMessage("Görsel eklendi. Kaydedince arşive ve sahneye geçer.");
    } catch {
      setMessage("Görsel açılamadı. Başka bir fotoğraf deneyin.");
    }
  }

  function update<K extends keyof FabricInput>(key: K, value: FabricInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage(null);
  }

  function pickColor(hex: string) {
    const next = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#c4a574";
    setDraft((current) => ({ ...current, hex: next, colorName: turkishColorName(next) }));
    setMessage(null);
  }

  function save() {
    const code = draft.code.trim().toLocaleUpperCase("tr");
    const name = draft.name.trim();
    if (!code) {
      setMessage("Kumaş kodu gerekli.");
      return;
    }
    if (!name) {
      setMessage("Kumaş adı gerekli.");
      return;
    }
    const duplicate = fabrics.some(
      (item) => item.id !== draft.id && item.code.toLocaleUpperCase("tr") === code,
    );
    if (duplicate) {
      setMessage("Bu kumaş kodu zaten kayıtlı.");
      return;
    }

    const id = draft.id || crypto.randomUUID();
    onSave({
      ...draft,
      id,
      code,
      name,
      colorName: draft.colorName.trim() || name,
      note: draft.note.trim(),
      trait: draft.trait.trim(),
    });
    setDraft({ ...draft, id, code, name });
    setMessage(account ? "Kaydedildi. Hesabınızda durur." : "Kaydedildi. Bu tablette durur.");
  }

  return (
    <section className="grid w-full max-w-full grid-cols-1 pb-10 min-[900px]:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
      <div className="border-[#e4d9cc] min-[900px]:border-r">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <h2 className="font-serif text-4xl">Kumaşlar</h2>
          <button
            type="button"
            onClick={() => openEditor(blankFabric())}
            className="min-h-12 rounded-full bg-[#241c16] px-5 text-lg font-semibold text-[#f7f2eb]"
          >
            Yeni kumaş
          </button>
        </div>
        <div className="px-4 pb-6 sm:px-6">
          <div className="space-y-3">
            {fabrics.map((item) => {
              const selected = item.id === draft.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-white p-3 ring-1 ${
                    selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"
                  }`}
                >
                  <button type="button" onClick={() => edit(item)} className="flex w-full gap-3 text-left">
                    <span className="h-16 w-16 shrink-0 rounded-xl" style={swatchStyle(item)} />
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold text-[#8a5a3b]">
                        {item.code}
                        {item.hidden ? " · Gizli" : ""}
                      </span>
                      <span className="block truncate text-xl font-semibold">{item.name}</span>
                      <span className="block text-lg text-[#5c534c]">
                        {formatLira(item.pricePerMeter)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleHidden(item.id)}
                    className="mt-2 min-h-11 w-full rounded-full text-lg font-semibold text-[#8a5a3b]"
                  >
                    {item.hidden ? "Arşivde göster" : "Arşivden gizle"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {editorOpen ? (
      <form
        ref={formRef}
        className="px-4 py-5 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h2 className="font-serif text-4xl">
          {draft.id ? "Kumaşı düzenle" : "Yeni kumaş ekle"}
        </h2>
        <p className="mt-2 text-lg leading-7 text-[#5c534c]">
          Kod, renk, doku ve fiyatı kaydedin. Gizli kumaş arşivde ve stüdyo
          şeridinde görünmez.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Kumaş kodu">
            <input
              value={draft.code}
              onChange={(event) => update("code", event.target.value)}
              className={inputClass}
              placeholder="KD-210"
            />
          </Field>
          <Field label="Kumaş adı">
            <input
              value={draft.name}
              onChange={(event) => update("name", event.target.value)}
              className={inputClass}
              placeholder="Lacivert Kadife"
            />
          </Field>
          <Field label="Renk adı">
            <input
              value={draft.colorName}
              onChange={(event) => update("colorName", event.target.value)}
              className={inputClass}
              placeholder="Lacivert"
            />
          </Field>
          <Field label="Metre fiyatı (TL)">
            <input
              value={draft.pricePerMeter || ""}
              inputMode="numeric"
              onChange={(event) => update("pricePerMeter", Number(event.target.value))}
              className={inputClass}
              placeholder="1350"
            />
          </Field>
          <Field label="Renk grubu">
            <select
              value={draft.colorFamily}
              onChange={(event) =>
                update("colorFamily", event.target.value as FabricInput["colorFamily"])
              }
              className={inputClass}
            >
              {colorFamilies.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Doku">
            <select
              value={draft.texture}
              onChange={(event) => update("texture", event.target.value as FabricInput["texture"])}
              className={inputClass}
            >
              {textures.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Ortam">
            <select
              value={draft.environment}
              onChange={(event) =>
                update("environment", event.target.value as FabricInput["environment"])
              }
              className={inputClass}
            >
              {environments.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Renk">
            <div className="rounded-3xl bg-white p-3 ring-1 ring-[#e4d9cc]">
              <div className="flex items-center gap-3">
                <span className="h-20 w-28 shrink-0 rounded-2xl ring-1 ring-black/10" style={{ background: draft.hex }} />
                <input
                  type="color"
                  aria-label="Renk seçici"
                  value={/^#[0-9a-fA-F]{6}$/.test(draft.hex) ? draft.hex : "#c4a574"}
                  onChange={(event) => pickColor(event.target.value)}
                  className="h-20 min-w-0 flex-1 cursor-pointer rounded-2xl bg-white"
                />
              </div>
              <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-9">
                {colorSwatches.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={turkishColorName(swatch)}
                    onClick={() => pickColor(swatch)}
                    className={`h-10 rounded-xl ring-2 ${
                      draft.hex.toLowerCase() === swatch ? "ring-[#241c16]" : "ring-transparent"
                    }`}
                    style={{ background: swatch }}
                  />
                ))}
              </div>
            </div>
          </Field>
          <Field label="Stok durumu">
            <select
              value={draft.stock}
              onChange={(event) => update("stock", event.target.value as FabricInput["stock"])}
              className={inputClass}
            >
              {stockLevels.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Kumaş görseli">
            <button
              type="button"
              onClick={() => imageRef.current?.click()}
              className="min-h-14 rounded-full bg-[#241c16] px-5 text-lg font-semibold text-[#f7f2eb]"
            >
              Kumaş Görseli Ekle
            </button>
            <input
              ref={imageRef}
              type="file"
              accept="image/*"
              aria-label="Kumaş görseli seç"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void addTexture(file);
              }}
              className="hidden"
            />
            {draft.image ? (
              <span className="mt-3 flex items-center gap-3">
                <img src={draft.image} alt="" className="h-24 w-24 rounded-2xl object-cover" />
                <button
                  type="button"
                  onClick={() => update("image", "")}
                  className="min-h-12 rounded-full bg-white px-4 text-lg font-semibold ring-1 ring-[#e4d9cc]"
                >
                  Görseli kaldır
                </button>
              </span>
            ) : (
              <span className="mt-2 block text-lg text-[#5c534c]">
                Fotoğraf yükleyin. Renk, görselin ortalamasından alınır.
              </span>
            )}
          </Field>
        </div>

        <Field label="Özellik">
          <input
            value={draft.trait}
            onChange={(event) => update("trait", event.target.value)}
            className={inputClass}
            placeholder="Silinebilir"
          />
        </Field>

        <Field label="Bakım notu">
          <textarea
            value={draft.note}
            onChange={(event) => update("note", event.target.value)}
            rows={3}
            className={`${inputClass} py-3`}
            placeholder="Leke, yıkama ve kullanım notu"
          />
        </Field>

        <label className="mt-4 flex min-h-14 items-center gap-3 text-xl">
          <input
            type="checkbox"
            checked={draft.hidden}
            onChange={(event) => update("hidden", event.target.checked)}
            className="h-6 w-6 accent-[#8a5a3b]"
          />
          Bu kumaşı gizli tut
        </label>

        {message ? <p className="mt-4 text-lg font-semibold text-[#8a5a3b]">{message}</p> : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="submit"
            className="min-h-14 rounded-full bg-[#241c16] px-8 text-xl font-semibold text-[#f7f2eb]"
          >
            Kaydet
          </button>
          {draft.id ? (
            <button
              type="button"
              onClick={() => {
                const approved = window.confirm("Bu kumaş silinsin mi?");
                if (!approved) return;
                onDelete(draft.id);
                setDraft(blankFabric());
                setMessage("Kumaş silindi.");
              }}
              className="min-h-14 rounded-full bg-white px-8 text-xl font-semibold text-[#7a3b2e] ring-1 ring-[#e4d9cc]"
            >
              Sil
            </button>
          ) : null}
        </div>
      </form>
      ) : (
        <p className="px-4 py-8 text-lg text-[#5c534c] sm:px-6">
          Yeni kumaş için düğmeye basın. Form burada açılır.
        </p>
      )}
    </section>
  );
}

const inputClass =
  "min-h-14 w-full rounded-2xl bg-white px-4 text-xl ring-1 ring-[#e4d9cc] outline-none";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mt-4 block">
      <span className="mb-2 block text-lg font-semibold">{label}</span>
      {children}
    </label>
  );
}
