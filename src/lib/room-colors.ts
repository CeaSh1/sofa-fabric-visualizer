export type RoomColor = { id: string; name: string; hex: string };

export const wallColors: RoomColor[] = [
  { id: "kirik-beyaz", name: "Kırık beyaz", hex: "#f6f1e8" },
  { id: "sicak-bej", name: "Sıcak bej", hex: "#e7d3be" },
  { id: "kum", name: "Kum", hex: "#d4c0a4" },
  { id: "adacayi", name: "Adaçayı", hex: "#c5d0c4" },
  { id: "toz-mavi", name: "Toz mavi", hex: "#c5d3df" },
  { id: "grej", name: "Grej", hex: "#cfc6bc" },
  { id: "terrakota", name: "Terrakota", hex: "#c48468" },
  { id: "antrasit", name: "Antrasit", hex: "#4e4a44" },
];

export const rugColors: RoomColor[] = [
  { id: "krem", name: "Krem", hex: "#efe3d0" },
  { id: "kum", name: "Kum", hex: "#c9b08a" },
  { id: "yun-gri", name: "Yün gri", hex: "#b3ada4" },
  { id: "adacayi", name: "Adaçayı", hex: "#8ea492" },
  { id: "lacivert", name: "Lacivert", hex: "#2d3c58" },
  { id: "bordo", name: "Bordo", hex: "#7c3d3d" },
  { id: "hardal", name: "Hardal", hex: "#c6a15a" },
  { id: "komur", name: "Kömür", hex: "#3c3935" },
];

export const curtainColors: RoomColor[] = [
  { id: "keten", name: "Keten", hex: "#e4d5c2" },
  { id: "beyaz", name: "Beyaz", hex: "#f7f4ef" },
  { id: "tas", name: "Taş", hex: "#cbbfb2" },
  { id: "adacayi", name: "Adaçayı", hex: "#b7c4b2" },
  { id: "mavi", name: "Mavi", hex: "#9eb6cc" },
  { id: "pudra", name: "Pudra", hex: "#e4cfc8" },
  { id: "zeytin", name: "Zeytin", hex: "#8d8b68" },
  { id: "koyu", name: "Koyu gri", hex: "#6a6560" },
];

export const defaultRoom = {
  wall: wallColors[0].hex,
  rug: rugColors[0].hex,
  curtain: curtainColors[0].hex,
};
