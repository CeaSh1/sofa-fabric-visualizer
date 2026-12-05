"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { FabricArchive } from "@/components/FabricArchive";
import { FabricManager } from "@/components/FabricManager";
import { SalesTools, type SalesHandle } from "@/components/SalesTools";
import { SavedDesigns } from "@/components/SavedDesigns";
import { SofaStudio, type StudioHandle } from "@/components/SofaStudio";
import { hydrateFabric, seedFabrics, type Fabric, type FabricInput } from "@/data/fabrics";
import { loadCustomers, saveCustomers, type SavedCustomer } from "@/lib/customer-scenes";
import {
  deleteCloudDesign,
  fetchCloudDesigns,
  loadDraft,
  loadLocalDesigns,
  mergeDesigns,
  upsertCloudDesign,
  writeDraft,
  writeLocalDesigns,
  type DesignDraft,
  type SavedDesign,
} from "@/lib/designs";
import { fetchPublicCatalog, mergeCatalogFabrics, type CatalogSofa } from "@/lib/catalog";
import { loadFavorites, toggleFavorite } from "@/lib/favorites";
import { loadFabrics, saveFabrics } from "@/lib/fabric-store";
import { supabaseReady, type ShopUser } from "@/lib/supabase";
import {
  deleteUserFabric,
  deleteUserSofa,
  fetchUserFabrics,
  fetchUserSofas,
  isPersonalFabric,
  loadLocalPhotoSofas,
  mergePhotoSofas,
  mergeUserFabrics,
  saveLocalPhotoSofas,
  upsertUserFabric,
  upsertUserSofa,
  type UserSofaPhoto,
} from "@/lib/user-library";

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
  const [user, setUser] = useState<ShopUser | null>(null);
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [cloudIds, setCloudIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<DesignDraft | null>(null);
  const [designNote, setDesignNote] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [catalogSofas, setCatalogSofas] = useState<CatalogSofa[]>([]);
  const [photoSofas, setPhotoSofas] = useState<UserSofaPhoto[]>([]);
  const [userFabricIds, setUserFabricIds] = useState<string[]>([]);
  const [history, setHistory] = useState({ back: 0, forward: 0 });
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const studioRef = useRef<StudioHandle>(null);
  const salesRef = useRef<SalesHandle>(null);
  const latestPng = useRef("");

  useEffect(() => {
    setFavorites(loadFavorites());
  }, []);

  useEffect(() => {
    const loaded = loadFabrics();
    setFabrics(loaded);
    if (!loaded.some((item) => item.id === "lacivert-kadife")) {
      setSelectedId(loaded.find((item) => !item.hidden)?.id ?? loaded[0]?.id ?? "");
    }
    setCustomers(loadCustomers());
    setPhotoSofas(loadLocalPhotoSofas());
    setDesigns(loadLocalDesigns());
    setDraft(loadDraft());
    setReady(true);
  }, []);

  const onUser = useCallback((next: ShopUser | null) => {
    setUser(next);
  }, []);

  useEffect(() => {
    if (!ready || !user || !supabaseReady()) {
      if (ready && !user) {
        setCloudIds([]);
        setUserFabricIds([]);
        setPhotoSofas(loadLocalPhotoSofas());
        setDesigns(loadLocalDesigns());
      }
      return;
    }
    let alive = true;
    const userId = user.id;
    Promise.all([fetchCloudDesigns(), fetchUserFabrics(), fetchUserSofas()])
      .then(async ([cloud, cloudFabrics, cloudSofas]) => {
        if (!alive) return;
        setCloudIds(cloud.map((item) => item.id));
        setDesigns(mergeDesigns(cloud, loadLocalDesigns()));
        const personal = cloudFabrics.filter((item) => isPersonalFabric(item.id));
        setUserFabricIds(personal.map((item) => item.id));
        setFabrics((current) => mergeUserFabrics(current, personal));
        const photos = mergePhotoSofas(cloudSofas, loadLocalPhotoSofas());
        setPhotoSofas(photos);
        saveLocalPhotoSofas(photos);
        const known = new Set(personal.map((item) => item.id));
        for (const item of loadFabrics()) {
          if (!isPersonalFabric(item.id) || known.has(item.id)) continue;
          await upsertUserFabric(userId, item).catch(() => {});
          if (!alive) return;
          setUserFabricIds((ids) => (ids.includes(item.id) ? ids : [...ids, item.id]));
        }
        const photoIds = new Set(cloudSofas.map((item) => item.id));
        for (const photo of loadLocalPhotoSofas()) {
          if (photoIds.has(photo.id)) continue;
          await upsertUserSofa(userId, photo).catch(() => {});
        }
      })
      .catch(() => {
        if (!alive) return;
        setDesignNote("Hesap listesi açılamadı. Bu cihazdakiler duruyor.");
      });
    return () => {
      alive = false;
    };
  }, [ready, user]);

  useEffect(() => {
    if (!ready || !selectedId) return;
    const timer = window.setInterval(() => {
      const scene = studioRef.current?.snapshot();
      if (!scene) return;
      const next = { fabricId: selectedId, scene, updatedAt: new Date().toISOString() };
      writeDraft(next);
      setDraft(next);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [ready, selectedId]);

  useEffect(() => {
    if (ready) saveFabrics(fabrics);
  }, [fabrics, ready]);

  useEffect(() => {
    if (!ready || !supabaseReady()) return;
    let alive = true;
    fetchPublicCatalog()
      .then((catalog) => {
        if (!alive) return;
        if (catalog.fabrics.length > 0) {
          setFabrics((current) => mergeCatalogFabrics(current, catalog.fabrics));
        }
        setCatalogSofas(catalog.sofas);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready]);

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

  function selectFabric(id: string) {
    if (id !== selectedId) {
      past.current = [...past.current, selectedId].slice(-40);
      future.current = [];
      setHistory({ back: past.current.length, forward: 0 });
    }
    setSelectedId(id);
  }

  function undoFabric() {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    future.current = [...future.current, selectedId];
    setSelectedId(prev);
    setHistory({ back: past.current.length, forward: future.current.length });
  }

  function redoFabric() {
    const next = future.current.at(-1);
    if (!next) return;
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, selectedId];
    setSelectedId(next);
    setHistory({ back: past.current.length, forward: future.current.length });
  }

  function starFabric(id: string) {
    setFavorites((current) => toggleFavorite(current, id));
  }

  function writeFabric(input: FabricInput, select: boolean) {
    const next = hydrateFabric(input);
    setFabrics((current) => {
      const index = current.findIndex((item) => item.id === next.id);
      if (index === -1) return [...current, next];
      const copy = current.slice();
      copy[index] = next;
      return copy;
    });
    if (select) selectFabric(next.id);
    if (user && supabaseReady() && isPersonalFabric(next.id)) {
      void upsertUserFabric(user.id, next)
        .then(() => {
          setUserFabricIds((ids) => (ids.includes(next.id) ? ids : [...ids, next.id]));
        })
        .catch(() => setDesignNote("Kumaş bu tablette duruyor. Hesaba yazılamadı."));
    }
  }

  function saveFabric(input: FabricInput) {
    writeFabric(input, true);
  }

  async function savePhotoSofa(sofa: UserSofaPhoto) {
    const next = [...photoSofas.filter((item) => item.id !== sofa.id), sofa];
    setPhotoSofas(next);
    try {
      saveLocalPhotoSofas(next);
    } catch {
      return "Görsel çok büyük. Daha küçük bir fotoğraf seçin.";
    }
    if (!user || !supabaseReady()) return "Bu tablette durur. Kalıcı liste için Google ile giriş yapın.";
    try {
      const packed = await upsertUserSofa(user.id, sofa);
      setPhotoSofas((current) => current.map((item) => (item.id === packed.id ? packed : item)));
      try {
        saveLocalPhotoSofas(next.map((item) => (item.id === packed.id ? packed : item)));
      } catch {
        return "Hesaba yazıldı. Bu cihazın listesi dolu.";
      }
      return "Hesabınıza kaydedildi. Tekrar girince listede durur.";
    } catch (error) {
      return error instanceof Error ? error.message : "Görsel bu tablette duruyor. Hesaba yazılamadı.";
    }
  }

  async function removePhotoSofa(id: string) {
    const next = photoSofas.filter((item) => item.id !== id);
    setPhotoSofas(next);
    saveLocalPhotoSofas(next);
    if (user && supabaseReady()) {
      await deleteUserSofa(id).catch(() => setDesignNote("Görsel bu cihazdan silindi. Hesaptan silinemedi."));
    }
  }

  function deleteFabric(id: string) {
    setFabrics((current) => current.filter((item) => item.id !== id));
    if (user && supabaseReady() && userFabricIds.includes(id)) {
      void deleteUserFabric(id).catch(() => setDesignNote("Kumaş bu cihazdan silindi. Hesaptan silinemedi."));
      setUserFabricIds((ids) => ids.filter((item) => item !== id));
    }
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
    past.current = [];
    future.current = [];
    setHistory({ back: 0, forward: 0 });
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
    if (fabrics.some((entry) => entry.id === item.fabricId)) selectFabric(item.fabricId);
    studioRef.current?.restore(item.scene);
    salesRef.current?.apply(item.sales);
    if (item.sales.sceneImage) latestPng.current = item.sales.sceneImage;
    setSection("studio");
  }

  async function saveDesign(name: string) {
    if (!name) {
      setDesignNote("Kayıt için bir ad yazın.");
      return;
    }
    const scene = studioRef.current?.snapshot();
    if (!scene || !selected) {
      setDesignNote("Sahne henüz hazır değil.");
      return;
    }
    const record: SavedDesign = {
      id: crypto.randomUUID(),
      name,
      fabricId: selected.id,
      scene,
      image: captureScene(),
      updatedAt: new Date().toISOString(),
    };
    try {
      let stored = record;
      if (user && supabaseReady()) {
        stored = await upsertCloudDesign(record);
        setCloudIds((ids) => [stored.id, ...ids.filter((id) => id !== stored.id)]);
        setDesignNote("Hesabınıza kaydedildi.");
      } else {
        setDesignNote(user ? "Bu cihaza kaydedildi. Bulut ayarı eksik." : "Bu cihaza kaydedildi.");
      }
      const local = await writeLocalDesigns([
        stored,
        ...loadLocalDesigns().filter((item) => item.id !== stored.id),
      ]);
      setDesigns(user && supabaseReady() ? mergeDesigns([stored, ...designs.filter((item) => cloudIds.includes(item.id))], local) : local);
    } catch {
      setDesignNote("Kayıt yazılamadı. Görseli küçültüp yeniden deneyin.");
    }
  }

  function openDesign(id: string) {
    const item = designs.find((entry) => entry.id === id);
    if (!item) return;
    if (fabrics.some((entry) => entry.id === item.fabricId)) selectFabric(item.fabricId);
    studioRef.current?.restore(item.scene);
    if (item.image) latestPng.current = item.image;
    setSection("studio");
    setDesignNote(`${item.name} açıldı.`);
  }

  function openDraft() {
    if (!draft) return;
    if (fabrics.some((entry) => entry.id === draft.fabricId)) selectFabric(draft.fabricId);
    studioRef.current?.restore(draft.scene);
    setSection("studio");
    setDesignNote("Son taslak açıldı.");
  }

  async function removeDesign(id: string) {
    if (user && cloudIds.includes(id)) {
      try {
        await deleteCloudDesign(id);
      } catch {
        setDesignNote("Kayıt silinemedi.");
        return;
      }
      setCloudIds((ids) => ids.filter((item) => item !== id));
    }
    const local = await writeLocalDesigns(loadLocalDesigns().filter((item) => item.id !== id));
    setDesigns((current) => {
      const next = current.filter((item) => item.id !== id);
      return user ? next : local;
    });
    setDesignNote("Kayıt silindi.");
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
      <header className="flex w-full max-w-full flex-wrap items-center gap-2 border-b border-[#e4d9cc] px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
        <div className="mr-1 min-w-0 basis-full sm:basis-auto">
          <p className="text-sm font-semibold text-[#8a5a3b] sm:text-base">Kumaş dükkanı</p>
          <h1 className="font-serif text-xl leading-none sm:text-3xl">Koltuk stüdyosu</h1>
        </div>
        <nav className="flex max-w-full flex-wrap gap-2" aria-label="Bölümler">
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
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <AccountMenu onUser={onUser} />
          <button
            type="button"
            onClick={resetScreen}
            className="min-h-11 rounded-full bg-white px-3 text-sm font-semibold text-[#241c16] ring-1 ring-[#e4d9cc] sm:min-h-12 sm:px-5 sm:text-lg"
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
              className="min-h-11 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-[#e4d9cc] sm:min-h-12 sm:px-5 sm:text-lg"
            >
              Uygulamayı kur
            </button>
          ) : null}
          <button
            type="button"
            title="Tam Ekran"
            aria-label={fullscreen ? "Tam ekrandan çık" : "Tam Ekran"}
            onClick={() => void toggleFullscreen()}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#241c16] text-[#f7f2eb] sm:h-12 sm:w-12"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
              {fullscreen ? (
                <path
                  d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </header>
      <SavedDesigns
        designs={designs}
        cloudIds={cloudIds}
        signedIn={Boolean(user)}
        cloudReady={supabaseReady()}
        draft={draft}
        notice={designNote}
        onSave={saveDesign}
        onOpen={openDesign}
        onDelete={(id) => void removeDesign(id)}
        onOpenDraft={openDraft}
      />

      {selected ? (
        <>
          <div hidden={section !== "studio"}>
            <SofaStudio
              key={studioKey}
              ref={studioRef}
              fabric={selected}
              fabrics={fabrics}
              onSelect={selectFabric}
              favorites={favorites}
              onToggleFavorite={starFabric}
              onAddSwatch={(input) => writeFabric(input, true)}
              canUndo={history.back > 0}
              canRedo={history.forward > 0}
              onUndo={undoFabric}
              onRedo={redoFabric}
              catalogSofas={catalogSofas}
              photoSofas={photoSofas}
              signedIn={Boolean(user && supabaseReady())}
              onSavePhotoSofa={savePhotoSofa}
              onDeletePhotoSofa={removePhotoSofa}
            />
          </div>
          {section === "archive" ? (
            <FabricArchive
              fabrics={fabrics}
              selectedId={selected.id}
              onSelect={selectFabric}
              onOpenStudio={() => openSection("studio")}
              favorites={favorites}
              onToggleFavorite={starFabric}
            />
          ) : null}
          <div hidden={section !== "sales"}>
            <SalesTools
              ref={salesRef}
              fabrics={fabrics}
              selected={selected}
              onSelect={selectFabric}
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
              account={Boolean(user && supabaseReady())}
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
        className={`min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold sm:min-h-12 sm:px-5 sm:text-lg ${
        active ? "bg-[#8a5a3b] text-white" : "bg-white text-[#241c16] ring-1 ring-[#e4d9cc]"
      }`}
    >
      {children}
    </button>
  );
}
