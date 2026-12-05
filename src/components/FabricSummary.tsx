import { fabricTrait, formatLira, swatchStyle, type Fabric } from "@/data/fabrics";

export function FabricSummary({ fabric }: { fabric: Fabric }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-[#e4d9cc]">
      <div
        className="h-10 w-14 shrink-0 rounded-lg"
        style={swatchStyle(fabric)}
        aria-hidden
      />
      <p className="min-w-0 truncate text-sm tracking-wide">
        <span className="text-[0.68rem] font-medium tracking-[0.12em] text-[#8a5a3b] uppercase">{fabric.code}</span>
        <span className="mx-2 font-serif text-base text-[#241c16]">{fabric.name}</span>
        <span className="text-[#5c534c]">{formatLira(fabric.pricePerMeter)} / m</span>
        <span className="mx-2 text-[#3f3832]">{fabricTrait(fabric)}</span>
      </p>
    </div>
  );
}
