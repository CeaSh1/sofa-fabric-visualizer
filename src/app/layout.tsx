import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin", "latin-ext"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Kumaş Dükkanı",
  description: "Koltuk kumaşını 3D modelde ve fotoğrafta deneyin. Fiyatlar TL.",
  applicationName: "Kumaş Dükkanı",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kumaş Dükkanı",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#241c16",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${outfit.variable} ${fraunces.variable} min-h-full antialiased`}>
      <body className="min-h-full">
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
