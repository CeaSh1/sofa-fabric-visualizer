import { useMemo, useState, type ReactNode } from "react";
import { FabricFacts } from "@/components/FabricFacts";
import {
  colorFamilies,
  environments,
  formatLira,
  swatchStyle,
  textures,
  type ColorFamily,
  type Environment,
  type Fabric,
  type Texture,
} from "@/data/fabrics";

type FabricArchiveProps = {
  fabrics: Fabric[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenStudio: () => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
};

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-12 shrink-0 rounded-full px-5 text-lg ${
        active
          ? "bg-[#241c16] text-[#f7f2eb]"
          : "bg-white text-[#3f3832] ring-1 ring-[#e4d9cc]"
      }`}
    >
      {label}
    </button>
  );
}

export function FabricArchive({
  fabrics,
  selectedId,
  onSelect,
  onOpenStudio,
  favorites,
  onToggleFavorite,
}: FabricArchiveProps) {
  const [code, setCode] = useState("");
  const [color, setColor] = useState<ColorFamily | "Hepsi">("Hepsi");
  const [texture, setTexture] = useState<Texture | "Hepsi">("Hepsi");
  const [environment, setEnvironment] = useState<Environment | "Hepsi">("Hepsi");
  const [onlyStars, setOnlyStars] = useState(false);

  const visible = useMemo(() => {
    const query = code.trim().toLocaleLowerCase("tr");
    return fabrics.filter((item) => {
      if (item.hidden) return false;
      if (onlyStars && !favorites.includes(item.id)) return false;
      if (query && !item.code.toLocaleLowerCase("tr").includes(query)) return false;
      if (color !== "Hepsi" && item.colorFamily !== color) return false;
      if (texture !== "Hepsi" && item.texture !== texture) return false;
      if (environment !== "Hepsi" && item.environment !== environment) return false;
      return true;
    });
  }, [fabrics, code, color, texture, environment, onlyStars, favorites]);

  const hiddenCount = fabrics.filter((item) => item.hidden).length;
  const filtersOn =
    onlyStars || code.trim() !== "" || color !== "Hepsi" || texture !== "Hepsi" || environment !== "Hepsi";

  return (
    <section className="w-full max-w-full pb-10">
      <div className="space-y-4 border-b border-[#e4d9cc] px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-4xl">Kumaş arşivi</h2>
            <p className="mt-1 text-lg text-[#5c534c]">
              {visible.length} kumaş
              {hiddenCount > 0 ? ` · ${hiddenCount} gizli` : ""}
            </p>
          </div>
          <label className="block w-full min-w-0 sm:max-w-md sm:flex-1">
            <span className="mb-2 block text-lg font-semibold">Kumaş kodu</span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Örn. KD-201"
              className="min-h-14 w-full rounded-2xl bg-white px-4 text-xl ring-1 ring-[#e4d9cc] outline-none"
            />
          </label>
        </div>

        <FilterRow label="Kayıt">
          <Chip active={onlyStars} label="Favoriler" onClick={() => setOnlyStars((value) => !value)} />
        </FilterRow>
        <FilterRow label="Renk">
          <Chip active={color === "Hepsi"} label="Hepsi" onClick={() => setColor("Hepsi")} />
          {colorFamilies.map((item) => (
            <Chip
              key={item}
              active={color === item}
              label={item}
              onClick={() => setColor(item)}
            />
          ))}
        </FilterRow>
        <FilterRow label="Doku">
          <Chip active={texture === "Hepsi"} label="Hepsi" onClick={() => setTexture("Hepsi")} />
          {textures.map((item) => (
            <Chip
              key={item}
              active={texture === item}
              label={item}
              onClick={() => setTexture(item)}
            />
          ))}
        </FilterRow>
        <FilterRow label="Ortam">
          <Chip
            active={environment === "Hepsi"}
            label="Hepsi"
            onClick={() => setEnvironment("Hepsi")}
          />
          {environments.map((item) => (
            <Chip
              key={item}
              active={environment === item}
              label={item}
              onClick={() => setEnvironment(item)}
            />
          ))}
        </FilterRow>
        {filtersOn ? (
          <button
            type="button"
            onClick={() => {
              setCode("");
              setOnlyStars(false);
              setColor("Hepsi");
              setTexture("Hepsi");
              setEnvironment("Hepsi");
            }}
            className="min-h-12 rounded-full bg-white px-5 text-lg font-semibold text-[#8a5a3b] ring-1 ring-[#e4d9cc]"
          >
            Filtreyi kaldır
          </button>
        ) : null}
      </div>

      <div className="px-4 py-5 sm:px-6">
        {visible.length === 0 ? (
          <p className="rounded-3xl bg-white px-6 py-8 text-xl leading-8 ring-1 ring-[#e4d9cc]">
            Bu koda, renge, dokuya veya ortama uyan kumaş yok.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[700px]:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((item) => {
              const selected = item.id === selectedId;
              return (
                <article
                  key={item.id}
                  className={`rounded-3xl bg-white p-3 ring-1 ${
                    selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="w-full text-left"
                  >
                    <div className="h-36 rounded-2xl" style={swatchStyle(item)} />
                    <p className="mt-3 text-lg font-semibold text-[#8a5a3b]">{item.code}</p>
                    <p className="text-2xl leading-tight font-semibold">{item.name}</p>
                    <p className="mt-1 text-lg text-[#5c534c]">
                      {item.colorName} · {item.texture}
                    </p>
                    <p className="text-lg text-[#5c534c]">{item.environment}</p>
                    <p className="mt-1 text-xl font-semibold">
                      {formatLira(item.pricePerMeter)} / metre
                    </p>
                  </button>
                  <FabricFacts
                    fabric={item}
                    favorite={favorites.includes(item.id)}
                    onToggleFavorite={onToggleFavorite}
                  />
                  {selected ? (
                    <button
                      type="button"
                      onClick={onOpenStudio}
                      className="mt-3 min-h-12 w-full rounded-full bg-[#241c16] text-lg font-semibold text-[#f7f2eb]"
                    >
                      Stüdyoda göster
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <p className="w-24 shrink-0 pt-2 text-lg font-semibold">{label}</p>
      <div className="flex min-w-0 max-w-full flex-wrap gap-2">{children}</div>
    </div>
  );
}
