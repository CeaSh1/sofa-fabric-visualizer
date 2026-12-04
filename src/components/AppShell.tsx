"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FabricArchive } from "@/components/FabricArchive";
import { FabricManager } from "@/components/FabricManager";
import { SalesTools, type SalesHandle } from "@/components/SalesTools";
import { SofaStudio, type StudioHandle } from "@/components/SofaStudio";
import { hydrateFabric, seedFabrics, type Fabric, type FabricInput } from "@/data/fabrics";
import { loadCustomers, saveCustomers, type SavedCustomer } from "@/lib/customer-scenes";
import { loadFabrics, saveFabrics } from "@/lib/fabric-store";

type Section = "studio" | "archive" | "sales" | "manage";

type InstallPrompt = Event & { prompt: () => Promise<void> };

export function AppShell() {
  const [fabrics, setFabrics] = useState<Fabric[]>(seedFabrics);
  const [ready, setReady] = useState(false);
  const [section, setSection] = useState<Section>("studio");
  const [selectedId, setSelectedId] = useState("lacivert-kadife");
  const [fullscreen, setFullscreen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [studioKey, setStudioKey] = useState(0);
  const [customers, setCustomers] = useState<SavedCustomer[]>([]);
  const studioRef = useRef<StudioHandle>(null);
  const salesRef = useRef<SalesHandle>(null);
  const latestPng = useRef("");

  useEffect(() => {
    const loaded = loadFabrics();
    setFabrics(loaded);
    if (!loaded.some((item) => item.id === "lacivert-kadife")) {
      setSelectedId(loaded.find((item) => !item.hidden)?.id ?? loaded[0]?.id ?? "");
    }
    setCustomers(loadCustomers());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) saveFabrics(fabrics);
  }, [fabrics, ready]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, []);

  const selected =
    fabrics.find((item) => item.id === selectedId) ??
    fabrics.find((item) => !item.hidden) ??
    fabrics[0];

  function writeFabric(input: FabricInput, select: boolean) {
    const next = hydrateFabric(input);
    setFabrics((current) => {
      const index = current.findIndex((item) => item.id === next.id);
      if (index === -1) return [...current, next];
      const copy = current.slice();
      copy[index] = next;
      return copy;
    });
    if (select) setSelectedId(next.id);
  }

  function saveFabric(input: FabricInput) {
    writeFabric(input, true);
  }

  function deleteFabric(id: string) {
    setFabrics((current) => current.filter((item) => item.id !== id));
    if (selectedId === id) {
      const fallback = fabrics.find((item) => item.id !== id && !item.hidden);
      setSelectedId(fallback?.id ?? "");
    }
  }

  function toggleHidden(id: string) {
    setFabrics((current) =>
      current.map((item) => (item.id === id ? { ...item, hidden: !item.hidden } : item)),
    );
  }

  function resetScreen() {
    const home =
      fabrics.find((item) => item.id === "lacivert-kadife" && !item.hidden) ??
      fabrics.find((item) => !item.hidden) ??
      fabrics[0];
    setSection("studio");
    if (home) setSelectedId(home.id);
    setStudioKey((value) => value + 1);
  }

  function rememberScene() {
    const png = studioRef.current?.capturePng() ?? "";
    if (png) latestPng.current = png;
  }

  function openSection(next: Section) {
    if (section === "studio" && next !== "studio") rememberScene();
    setSection(next);
  }

  function captureScene() {
    if (section === "studio") {
      const fresh = studioRef.current?.capturePng() ?? "";
      if (fresh) {
        latestPng.current = fresh;
        return fresh;
      }
    }
    return latestPng.current;
  }

  async function saveCustomer(name: string) {
    const sales = salesRef.current?.read();
    const scene = studioRef.current?.snapshot();
    const trimmed = name.trim() || sales?.customer.trim() || "";
    if (!trimmed) return "Kayıt için bir isim yazın.";
    if (!scene || !sales || !selected) return "Sahne henüz hazır değil.";
    rememberScene();
    const next: SavedCustomer = {
      id: crypto.randomUUID(),
      name: trimmed,
      fabricId: selected.id,
      scene,
      sales: {
        ...sales,
        customer: sales.customer.trim() || trimmed,
        sceneImage: sales.sceneImage || latestPng.current,
      },
    };
    try {
      const packed = await saveCustomers([next, ...customers]);
      setCustomers(packed);
      return `${trimmed} kaydedildi.`;
    } catch {
      return "Kayıt yazılamadı. Görseli küçültüp yeniden deneyin.";
    }
  }

  function loadCustomer(id: string) {
    const item = customers.find((entry) => entry.id === id);
    if (!item) return;
    if (fabrics.some((entry) => entry.id === item.fabricId)) setSelectedId(item.fabricId);
    studioRef.current?.restore(item.scene);
    salesRef.current?.apply(item.sales);
    if (item.sales.sceneImage) latestPng.current = item.sales.sceneImage;
    setSection("studio");
  }

  function deleteCustomer(id: string) {
    const next = customers.filter((entry) => entry.id !== id);
    setCustomers(next);
    void saveCustomers(next);
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // iOS paketinde tam ekran API'si yoktur. Sahnedeki Tam Ekran düğmesi CSS ile açılır.
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-full bg-[#f3eee7] text-[#241c16]">
      <header className="flex w-full max-w-full flex-wrap items-center gap-3 border-b border-[#e4d9cc] px-4 py-3 sm:px-6">
        <div className="mr-2">
          <p className="text-base font-semibold text-[#8a5a3b]">Kumaş dükkanı</p>
          <h1 className="font-serif text-3xl leading-none">Koltuk stüdyosu</h1>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Bölümler">
          <NavButton active={section === "studio"} onClick={() => openSection("studio")}>
            3D Stüdyo
          </NavButton>
          <NavButton active={section === "archive"} onClick={() => openSection("archive")}>
            Kumaş Arşivi
          </NavButton>
          <NavButton active={section === "sales"} onClick={() => openSection("sales")}>
            Satış Araçları
          </NavButton>
          <NavButton active={section === "manage"} onClick={() => openSection("manage")}>
            Kumaş Ekle
          </NavButton>
        </nav>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={resetScreen}
            className="min-h-12 rounded-full bg-white px-5 text-lg font-semibold text-[#241c16] ring-1 ring-[#e4d9cc]"
          >
            Sıfırla
          </button>
          {installPrompt ? (
            <button
              type="button"
              onClick={async () => {
                await installPrompt.prompt();
                setInstallPrompt(null);
              }}
              className="min-h-12 rounded-full bg-white px-5 text-lg font-semibold ring-1 ring-[#e4d9cc]"
            >
              Uygulamayı kur
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="min-h-12 rounded-full bg-[#241c16] px-5 text-lg font-semibold text-[#f7f2eb]"
          >
            {fullscreen ? "Tam ekrandan çık" : "Tam ekran"}
          </button>
        </div>
      </header>

      {selected ? (
        <>
          <div hidden={section !== "studio"}>
            <SofaStudio
              key={studioKey}
              ref={studioRef}
              fabric={selected}
              fabrics={fabrics}
              onSelect={setSelectedId}
            />
          </div>
          {section === "archive" ? (
            <FabricArchive
              fabrics={fabrics}
              selectedId={selected.id}
              onSelect={setSelectedId}
              onOpenStudio={() => openSection("studio")}
            />
          ) : null}
          <div hidden={section !== "sales"}>
            <SalesTools
              ref={salesRef}
              fabrics={fabrics}
              selected={selected}
              onSelect={setSelectedId}
              onUpdate={(input) => writeFabric(input, false)}
              customers={customers}
              onSaveCustomer={saveCustomer}
              onLoadCustomer={loadCustomer}
              onDeleteCustomer={deleteCustomer}
              captureScene={captureScene}
            />
          </div>
          {section === "manage" ? (
            <FabricManager
              fabrics={fabrics}
              onSave={saveFabric}
              onDelete={deleteFabric}
              onToggleHidden={toggleHidden}
            />
          ) : null}
        </>
      ) : (
        <p className="px-6 py-10 text-xl">Kayıtlı kumaş yok. Kumaş Ekle bölümünden ekleyin.</p>
      )}
    </div>
  );
}

function NavButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
        className={`min-h-12 rounded-full px-4 text-lg font-semibold sm:px-5 ${
        active ? "bg-[#8a5a3b] text-white" : "bg-white text-[#241c16] ring-1 ring-[#e4d9cc]"
      }`}
    >
      {children}
    </button>
  );
}
