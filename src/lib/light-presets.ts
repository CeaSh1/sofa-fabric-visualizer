export type LightPreset = "day" | "evening" | "studio";

export const lightPresets: { id: LightPreset; name: string }[] = [
  { id: "day", name: "Gündüz Salonu" },
  { id: "evening", name: "Akşam Sıcak Işık" },
  { id: "studio", name: "Minimal Stüdyo" },
];

type ColorSlot = { set: (color: string) => void };

export type LightRig = {
  renderer: { toneMappingExposure: number };
  ambient: { color: ColorSlot; intensity: number };
  hemi: { color: ColorSlot; groundColor: ColorSlot; intensity: number };
  sun: { color: ColorSlot; intensity: number; position: { set: (x: number, y: number, z: number) => void } };
  fill: { color: ColorSlot; intensity: number };
  daylight: { intensity: number };
};

export function applyLightPreset(rig: LightRig, preset: LightPreset) {
  if (preset === "evening") {
    rig.renderer.toneMappingExposure = 0.78;
    rig.ambient.color.set("#ffd2a8");
    rig.ambient.intensity = 0.18;
    rig.hemi.color.set("#ffb56a");
    rig.hemi.groundColor.set("#6b3a28");
    rig.hemi.intensity = 0.42;
    rig.sun.color.set("#ff9a45");
    rig.sun.intensity = 0.62;
    rig.sun.position.set(1.6, 2.2, 2.2);
    rig.fill.color.set("#ff7a3c");
    rig.fill.intensity = 0.48;
    rig.daylight.intensity = 0.08;
    return;
  }
  if (preset === "studio") {
    rig.renderer.toneMappingExposure = 1.05;
    rig.ambient.color.set("#ffffff");
    rig.ambient.intensity = 0.62;
    rig.hemi.color.set("#f7f7f7");
    rig.hemi.groundColor.set("#cfcfcf");
    rig.hemi.intensity = 0.9;
    rig.sun.color.set("#ffffff");
    rig.sun.intensity = 0.42;
    rig.sun.position.set(0.4, 6.2, 2.8);
    rig.fill.color.set("#e7eef6");
    rig.fill.intensity = 0.28;
    rig.daylight.intensity = 0;
    return;
  }
  rig.renderer.toneMappingExposure = 0.96;
  rig.ambient.color.set("#fff4e8");
  rig.ambient.intensity = 0.22;
  rig.hemi.color.set("#fff8ee");
  rig.hemi.groundColor.set("#b89a78");
  rig.hemi.intensity = 0.72;
  rig.sun.color.set("#fff1dc");
  rig.sun.intensity = 1.55;
  rig.sun.position.set(3.4, 5.2, 2.4);
  rig.fill.color.set("#d5e4f5");
  rig.fill.intensity = 0.38;
  rig.daylight.intensity = 0.9;
}
