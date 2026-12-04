import { fabricTrait, formatLira, swatchStyle, type Fabric } from "@/data/fabrics";

export function FabricSummary({ fabric }: { fabric: Fabric }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white px-4 py-2 ring-1 ring-[#e4d9cc]">
      <div
        className="h-14 w-20 shrink-0 rounded-xl"
        style={swatchStyle(fabric)}
        aria-hidden
      />
      <p className="min-w-0 truncate text-xl leading-tight">
        <span className="font-semibold text-[#8a5a3b]">{fabric.code}</span>
        <span className="mx-2 font-serif text-2xl text-[#241c16]">{fabric.name}</span>
        <span className="text-[#241c16]">{formatLira(fabric.pricePerMeter)} / metre</span>
        <span className="mx-2 font-semibold text-[#3f3832]">{fabricTrait(fabric)}</span>
      </p>
    </div>
  );
}
