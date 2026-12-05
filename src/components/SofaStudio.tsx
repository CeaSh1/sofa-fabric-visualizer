"use client";

import dynamic from "next/dynamic";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { swatchStyle, type Fabric, type FabricInput } from "@/data/fabrics";
import { colorSwatches, turkishColorName } from "@/lib/color-name";
import { FabricFacts } from "@/components/FabricFacts";
import { OrderTools } from "@/components/OrderTools";
import { RoomTryOn, type RoomTryHandle } from "@/components/RoomTryOn";
import { lightPresets, type LightPreset } from "@/lib/light-presets";
import type { StudioSnapshot } from "@/lib/customer-scenes";
import { apiUrl, nativeNeedsApiBase } from "@/lib/api-url";
import { downloadDataUrl } from "@/lib/image-file";
import { FabricSummary } from "@/components/FabricSummary";
import { Visualizer } from "@/components/Visualizer";
import {
  clampPiece,
  sofaHome,
  yawDegrees,
  type PiecePose,
  type SofaModel,
  type SofaSceneHandle,
} from "@/components/SofaScene";
import {
  piecePose,
  rugChoices,
  sofaChoices,
  standFinishes,
  tableChoices,
  type PlacedItem,
  type PlacedKind,
  type StandFinish,
} from "@/lib/room-props";
import {
  curtainColors,
  defaultRoom,
  rugColors,
  wallColors,
  type RoomColor,
} from "@/lib/room-colors";
import {
  contrastPillows,
  legById,
  legFinishes,
  pillowFabric,
  type ClothPart,
  type LegFinish,
} from "@/lib/cloth-parts";
import type { CatalogSofa } from "@/lib/catalog";
import { readImageFile } from "@/lib/image-file";
import type { UserSofaPhoto } from "@/lib/user-library";
import {
  builtinSofas,
  deleteSavedSofa,
  listSavedSofas,
  loadSavedSofa,
  prepareSofaUpload,
  saveSofaFile,
  sofaCategories,
  type SofaCategory,
} from "@/lib/sofa-library";

const SofaScene = dynamic(() => import("@/components/SofaScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center rounded-[28px] bg-[#efe6da] font-serif text-sm tracking-wide text-[#5c534c]">
      Hazırlanıyor
    </div>
  ),
});

type SofaStudioProps = {
  fabric: Fabric;
  fabrics: Fabric[];
  onSelect: (id: string) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onAddSwatch: (input: FabricInput) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  catalogSofas?: CatalogSofa[];
  photoSofas?: UserSofaPhoto[];
  signedIn?: boolean;
  onSavePhotoSofa?: (sofa: UserSofaPhoto) => Promise<string>;
  onDeletePhotoSofa?: (id: string) => Promise<void>;
};

export type StudioHandle = {
  snapshot: () => StudioSnapshot;
  restore: (scene: StudioSnapshot) => void;
  capturePng: () => string;
};

type DragMode = "pending" | "drag" | "scroll";

export const SofaStudio = forwardRef<StudioHandle, SofaStudioProps>(function SofaStudio(
  {
    fabric,
    fabrics,
    onSelect,
    favorites,
    onToggleFavorite,
    onAddSwatch,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    catalogSofas = [],
    photoSofas = [],
    signedIn = false,
    onSavePhotoSofa,
    onDeletePhotoSofa,
  },
  ref,
) {
  const [mode, setMode] = useState<"model" | "photo" | "room">("model");
  const [lightPreset, setLightPreset] = useState<LightPreset>("day");
  const [wallColor, setWallColor] = useState(defaultRoom.wall);
  const [rugColor, setRugColor] = useState(defaultRoom.rug);
  const [curtainColor, setCurtainColor] = useState(defaultRoom.curtain);
  const [roomPart, setRoomPart] = useState<"wall" | "rug" | "curtain">("rug");
  const [placed, setPlaced] = useState<PlacedItem[]>([]);
  const [sofaPose, setSofaPose] = useState<PiecePose>({ ...sofaHome });
  const [selected, setSelected] = useState("sofa");
  const [catalog, setCatalog] = useState<"sofa" | "table" | "rug" | null>(null);
  const [standOpen, setStandOpen] = useState(false);
  const pieceSeq = useRef(1);
  const [stageFull, setStageFull] = useState(false);
  const [part, setPart] = useState<ClothPart>("body");
  const [pillowMode, setPillowMode] = useState<"auto" | "custom">("auto");
  const [pillowCustom, setPillowCustom] = useState<Fabric | null>(null);
  const [leg, setLeg] = useState<LegFinish>("walnut");
  const [bodyScale, setBodyScale] = useState(1);
  const [bodySheen, setBodySheen] = useState(0.4);
  const [pillowScale, setPillowScale] = useState(1);
  const [pillowSheen, setPillowSheen] = useState(0.45);
  const [sofaSize, setSofaSize] = useState(1);

  useEffect(() => {
    if (!stageFull) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [stageFull]);
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeSofaId, setActiveSofaId] = useState("builtin-modern");
  const [sofaGroup, setSofaGroup] = useState<SofaCategory>("all");
  const [sofaQuery, setSofaQuery] = useState("");
  const [sceneModel, setSceneModel] = useState<SofaModel>({
    key: "builtin-modern",
    kind: "builtin",
    shape: "modern",
  });
  const [customs, setCustoms] = useState<{ id: string; name: string }[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [sofaName, setSofaName] = useState("");
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [openedPhotoId, setOpenedPhotoId] = useState("");
  const photoFileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liftText, setLiftText] = useState<string | null>(null);
  const [lifting, setLifting] = useState(false);
  const [liftError, setLiftError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number; over: boolean } | null>(
    null,
  );
  const sceneRef = useRef<SofaSceneHandle>(null);
  const roomRef = useRef<RoomTryHandle>(null);
  const [pillowPanel, setPillowPanel] = useState(false);
  const pillowPanelRef = useRef<HTMLDivElement>(null);
  const suggestions = contrastPillows(fabric.hex, fabric.texture);
  const pillow =
    pillowMode === "custom" && pillowCustom
      ? pillowCustom
      : pillowFabric(suggestions[0].hex, suggestions[0].name, fabric.texture);
  const activeScale = part === "pillow" ? pillowScale : bodyScale;
  const activeSheen = part === "pillow" ? pillowSheen : bodySheen;

  function chooseFabric(id: string) {
    if (part === "leg") return;
    if (part === "pillow") {
      const next = fabrics.find((item) => item.id === id);
      if (!next) return;
      setPillowMode("custom");
      setPillowCustom(next);
      return;
    }
    onSelect(id);
  }

  function openPillowPanel() {
    setPart("pillow");
    setPillowPanel(true);
    window.setTimeout(() => {
      pillowPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 40);
  }

  function chooseSuggestion(hex: string, name: string) {
    setPart("pillow");
    setPillowPanel(true);
    setPillowMode("custom");
    setPillowCustom(pillowFabric(hex, name, fabric.texture));
  }

  const liveScene = useRef<StudioSnapshot>({
    sofaId: "builtin-modern",
    wall: defaultRoom.wall,
    rug: defaultRoom.rug,
    curtain: defaultRoom.curtain,
    sofaPose: { ...sofaHome },
    placed: [],
    selected: "sofa",
  });
  liveScene.current = {
    sofaId: activeSofaId,
    wall: wallColor,
    rug: rugColor,
    curtain: curtainColor,
    sofaPose,
    placed,
    selected,
    pillowId: pillow.id,
    pillowHex: pillow.hex,
    pillowName: pillow.name,
    leg,
    bodyScale,
    bodySheen,
    pillowScale,
    pillowSheen,
    sofaSize,
  };

  useImperativeHandle(ref, () => ({
    snapshot: () => liveScene.current,
    restore: (scene) => {
      setWallColor(scene.wall);
      setRugColor(scene.rug);
      setCurtainColor(scene.curtain);
      setSofaPose(scene.sofaPose);
      setPlaced(scene.placed);
      setSelected(scene.placed.some((item) => item.id === scene.selected) ? scene.selected : "sofa");
      setActiveSofaId(scene.sofaId || "builtin-modern");
      if (scene.leg) setLeg(legById(scene.leg).id);
      if (typeof scene.bodyScale === "number") setBodyScale(scene.bodyScale);
      if (typeof scene.bodySheen === "number") setBodySheen(scene.bodySheen);
      if (typeof scene.pillowScale === "number") setPillowScale(scene.pillowScale);
      if (typeof scene.pillowSheen === "number") setPillowSheen(scene.pillowSheen);
      setSofaSize(clampSofaSize(scene.sofaSize));
      if (scene.pillowHex) {
        const saved = fabrics.find((item) => item.id === scene.pillowId);
        setPillowMode("custom");
        setPillowCustom(saved ?? pillowFabric(scene.pillowHex, scene.pillowName || "Kırlent", fabric.texture));
      }
      setMode("model");
      setCatalog(null);
      pieceSeq.current = Math.max(
        pieceSeq.current,
        ...scene.placed.map((item) => {
          const match = item.id.match(/-(\d+)$/);
          return match ? Number(match[1]) + 1 : 1;
        }),
        1,
      );
    },
    capturePng: () => sceneRef.current?.capturePng() ?? "",
  }));

  function downloadScene() {
    const url = sceneRef.current?.capturePng() ?? "";
    if (!url) {
      setNotice("Görsel hazır değil. Sahne görününce yeniden deneyin.");
      return;
    }
    downloadDataUrl(url, "sahne");
    setNotice("Sahne görseli indirildi.");
  }

  useEffect(() => {
    const sync = () => {
      if (document.fullscreenElement === stageRef.current) setStageFull(true);
      if (!document.fullscreenElement) setStageFull(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setStageFull(false);
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const poses: Record<string, PiecePose> = { sofa: sofaPose };
  for (const item of placed) poses[item.id] = item.pose;
  const selectedPose = poses[selected] ?? sofaPose;
  const selectedName = selected === "sofa" ? "Ana koltuk" : (placed.find((item) => item.id === selected)?.name ?? "Ana koltuk");

  function writePose(id: string, pose: PiecePose) {
    if (id === "sofa") {
      setSofaPose(pose);
      return;
    }
    setPlaced((current) => current.map((item) => (item.id === id ? { ...item, pose } : item)));
  }

  function nudgePiece(x: number, z: number) {
    const pose = poses[selected] ?? sofaPose;
    writePose(selected, { ...pose, ...clampPiece(pose.x + x, pose.z + z) });
  }

  function setYaw(degrees: number) {
    const pose = poses[selected] ?? sofaPose;
    writePose(selected, { ...pose, yaw: (degrees * Math.PI) / 180 });
  }

  function addPiece(name: string, kind: PlacedKind) {
    const id = `${kind.group}-${pieceSeq.current++}`;
    const pose = piecePose(kind, placed.length);
    setPlaced((current) => [...current, { id, name, kind, pose, finish: "oak" }]);
    setSelected(id);
  }

  function setStandFinish(finish: StandFinish) {
    const tv =
      placed.find((item) => item.id === selected && item.kind.group === "tv") ??
      placed.find((item) => item.kind.group === "tv");
    if (!tv) return;
    setPlaced((current) => current.map((item) => (item.id === tv.id ? { ...item, finish } : item)));
    setSelected(tv.id);
  }

  function openStandColors() {
    const existing = placed.find((item) => item.kind.group === "tv");
    if (existing) setSelected(existing.id);
    else addSingle("Televizyon", { group: "tv" });
    setStandOpen(true);
  }

  function addSingle(name: string, kind: PlacedKind) {
    const found = placed.find((item) => item.kind.group === kind.group);
    if (found) {
      setSelected(found.id);
      return;
    }
    addPiece(name, kind);
  }

  function undoPiece() {
    const chosen = placed.find((item) => item.id === selected);
    const target = chosen ?? placed[placed.length - 1];
    if (!target) return;
    setPlaced((current) => current.filter((item) => item.id !== target.id));
    if (selected === target.id) setSelected("sofa");
  }

  async function toggleStage() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement === stage || stageFull) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
      setStageFull(false);
      return;
    }
    setStageFull(true);
    try {
      await stage.requestFullscreen();
    } catch {
      setStageFull(true);
    }
  }

  const roomOptions =
    roomPart === "wall" ? wallColors : roomPart === "curtain" ? curtainColors : rugColors;
  const roomValue =
    roomPart === "wall" ? wallColor : roomPart === "curtain" ? curtainColor : rugColor;
  const setRoomValue =
    roomPart === "wall" ? setWallColor : roomPart === "curtain" ? setCurtainColor : setRugColor;
  const fileRef = useRef<HTMLInputElement>(null);
  const liftToken = useRef(0);
  const onSelectRef = useRef(onSelect);
  const dragRef = useRef<{
    pointerId: number;
    id: string;
    x: number;
    y: number;
    mode: DragMode;
  } | null>(null);

  const visible = fabrics.filter((item) => !item.hidden);
  const ghostFabric = visible.find((item) => item.id === ghost?.id);
  onSelectRef.current = onSelect;

  useEffect(() => {
    listSavedSofas()
      .then(setCustoms)
      .catch(() => setNotice("Kayıtlı koltuklar açılamadı."));
  }, []);

  useEffect(() => {
    if (!lifting) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.round((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lifting]);

  useEffect(() => {
    return () => {
      liftToken.current += 1;
    };
  }, []);

  useEffect(() => {
    const builtin = builtinSofas.find((item) => item.id === activeSofaId);
    const catalog = catalogSofas.find((item) => item.id === activeSofaId);
    if (builtin) {
      setSceneModel({ key: builtin.id, kind: "builtin", shape: builtin.shape });
      return;
    }
    if (catalog) {
      setSceneModel({ key: catalog.id, kind: "builtin", shape: catalog.shape });
      return;
    }

    let cancelled = false;
    loadSavedSofa(activeSofaId)
      .then((record) => {
        if (cancelled || !record) return;
        setSceneModel({
          key: record.id,
          kind: "file",
          format: record.format,
          data: record.data,
        });
      })
      .catch(() => {
        if (!cancelled) setNotice("Bu koltuk dosyası açılamadı.");
      });
    return () => {
      cancelled = true;
    };
  }, [activeSofaId, catalogSofas]);

  useEffect(() => {
    function move(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (drag.mode === "scroll") return;

      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (drag.mode === "pending") {
        if (Math.hypot(dx, dy) < 8) return;
        if (dy < -6 && Math.abs(dy) > Math.abs(dx) * 0.6) drag.mode = "drag";
        else {
          drag.mode = "scroll";
          return;
        }
      }

      const over = sceneRef.current?.hitTest(event.clientX, event.clientY) ?? false;
      sceneRef.current?.setHighlight(over);
      setGhost({ id: drag.id, x: event.clientX, y: event.clientY, over });
    }

    function end(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const over = sceneRef.current?.hitTest(event.clientX, event.clientY) ?? false;
      sceneRef.current?.setHighlight(false);
      dragRef.current = null;
      setGhost(null);
      if (drag.mode === "drag") {
        if (over) onSelectRef.current(drag.id);
        return;
      }
      if (drag.mode === "pending") onSelectRef.current(drag.id);
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, []);

  async function saveUploadedSofa() {
    const name = sofaName.trim();
    if (!name) {
      setNotice("Koltuk adı gerekli.");
      return;
    }
    if (pickedFiles.length === 0) {
      setNotice("Bir .glb veya .gltf dosyası seçin.");
      return;
    }

    setSaving(true);
    try {
      const prepared = await prepareSofaUpload(pickedFiles);
      const id = crypto.randomUUID();
      await saveSofaFile({ id, name, format: prepared.format, data: prepared.data });
      setCustoms(await listSavedSofas());
      setActiveSofaId(id);
      setSofaName("");
      setPickedFiles([]);
      setNotice("Koltuk kaydedildi. Bu tablette durur.");
      setPanelOpen(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Koltuk kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function savePhotoSofa() {
    const name = sofaName.trim();
    if (!name) {
      setNotice("Koltuk adı gerekli.");
      return;
    }
    if (!photoFile) {
      setNotice("Bir koltuk fotoğrafı seçin.");
      return;
    }
    setSaving(true);
    try {
      const image = await readImageFile(photoFile, 960);
      const sofa = { id: crypto.randomUUID(), name, image };
      const message = (await onSavePhotoSofa?.(sofa)) || "Koltuk görseli kaydedildi.";
      setOpenedPhotoId(sofa.id);
      setActiveSofaId(sofa.id);
      setMode("photo");
      setSofaName("");
      setPhotoFile(null);
      setNotice(message);
      setPanelOpen(false);
    } catch {
      setNotice("Fotoğraf açılamadı. Başka bir JPG veya PNG deneyin.");
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto(id: string) {
    const approved = window.confirm("Bu koltuk görseli silinsin mi?");
    if (!approved) return;
    await onDeletePhotoSofa?.(id);
    if (openedPhotoId === id) setOpenedPhotoId("");
    if (activeSofaId === id) setActiveSofaId("builtin-modern");
  }

  async function removeSofa(id: string) {
    const approved = window.confirm("Bu koltuk silinsin mi?");
    if (!approved) return;
    await deleteSavedSofa(id);
    setCustoms((current) => current.filter((item) => item.id !== id));
    if (activeSofaId === id) setActiveSofaId("builtin-modern");
  }

  async function movePhotoToScene(photo: Blob) {
    const token = ++liftToken.current;
    const alive = () => token === liftToken.current;
    setLiftError(null);
    setNotice(null);
    setLifting(true);
    setLiftText("Fotoğraf fal.ai'ye gönderiliyor...");
    try {
      const body = new FormData();
      body.append("photo", photo, "koltuk.jpg");
      if (nativeNeedsApiBase()) {
        throw new Error(
          "Bu pakette sunucu adresi yok. 3D'ye taşıma için NEXT_PUBLIC_API_URL yazıp paketi yeniden oluşturun.",
        );
      }
      const start = await fetch(apiUrl("/api/ucboyut"), { method: "POST", body });
      const startPayload = (await start.json().catch(() => null)) as {
        requestId?: string;
        error?: string;
      } | null;
      if (!alive()) return;
      if (!start.ok || !startPayload?.requestId) {
        throw new Error(startPayload?.error || "3D model başlatılamadı. Yeniden deneyin.");
      }

      const deadline = Date.now() + 4 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => window.setTimeout(resolve, 4000));
        if (!alive()) return;
        const poll = await fetch(
          apiUrl(`/api/ucboyut?requestId=${encodeURIComponent(startPayload.requestId)}`),
        );
        const type = poll.headers.get("content-type") ?? "";
        if (type.includes("json")) {
          const payload = (await poll.json().catch(() => null)) as {
            error?: string;
            message?: string;
          } | null;
          if (!alive()) return;
          if (!poll.ok) {
            throw new Error(payload?.error || "3D model oluşturulamadı. Yeniden deneyin.");
          }
          setLiftText(payload?.message || "3D model hazırlanıyor...");
          continue;
        }
        if (!poll.ok) {
          throw new Error("3D dosya indirilemedi. Yeniden deneyin.");
        }
        setLiftText("Model indirildi. Boş sahneye yerleştiriliyor...");
        const data = await poll.arrayBuffer();
        if (!alive()) return;
        const id = "foto-koltuk";
        await saveSofaFile({
          id,
          name: "Fotoğraftan koltuk",
          format: "glb",
          data: data.slice(0),
        });
        if (!alive()) return;
        setCustoms(await listSavedSofas());
        setMode("model");
        setActiveSofaId(id);
        setSceneModel({
          key: `${id}-${Date.now()}`,
          kind: "file",
          format: "glb",
          data,
        });
        setLiftText(null);
        setLifting(false);
        setNotice("Koltuk sahneye eklendi.");
        return;
      }
      throw new Error("3D model dört dakikada hazır olmadı. Yeniden deneyin.");
    } catch (error) {
      if (!alive()) return;
      setLiftText(null);
      setLifting(false);
      setLiftError(error instanceof Error ? error.message : "3D model oluşturulamadı. Yeniden deneyin.");
    }
  }

  return (
    <section className="relative w-full max-w-full pb-10">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-6">
        <div className="flex rounded-full bg-white p-1.5 ring-1 ring-[#e4d9cc]">
          <button
            type="button"
            aria-pressed={mode === "model"}
            onClick={() => setMode("model")}
            className={`min-h-10 rounded-full px-4 text-sm font-medium tracking-wide ${
              mode === "model" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
            }`}
          >
            3D koltuk
          </button>
          <button
            type="button"
            aria-pressed={mode === "room"}
            onClick={() => setMode("room")}
            className={`min-h-10 rounded-full px-4 text-sm font-medium tracking-wide ${
              mode === "room" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
            }`}
          >
            Odam
          </button>
          <button
            type="button"
            aria-pressed={mode === "photo"}
            onClick={() => setMode("photo")}
            className={`min-h-10 rounded-full px-4 text-sm font-medium tracking-wide ${
              mode === "photo" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
            }`}
          >
            Fotoğraf
          </button>
        </div>
        {mode === "model" ? (
          <div className="flex items-center gap-2">
            <label className="flex min-h-9 items-center gap-2 rounded-full bg-white px-3 text-sm tracking-wide ring-1 ring-[#e4d9cc]">
              Boyut
              <input
                type="range"
                min={70}
                max={140}
                step={1}
                value={Math.round(sofaSize * 100)}
                aria-label="Koltuk boyutu"
                onChange={(event) => setSofaSize(clampSofaSize(Number(event.target.value) / 100))}
                className="h-3 w-28 accent-[#8a5a3b]"
              />
              <span className="w-11 tabular-nums text-[#3f3832]">{Math.round(sofaSize * 100)}%</span>
            </label>
            <button
              type="button"
              aria-label="Koltuk boyutunu sıfırla"
              onClick={() => setSofaSize(1)}
              className="min-h-9 rounded-full bg-white px-3 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
            >
              Sıfırla
            </button>
          </div>
        ) : null}
      </div>
      <ClothBar
        part={part}
        onPart={(next) => {
          setPart(next);
          if (next === "pillow") openPillowPanel();
          else setPillowPanel(false);
        }}
        suggestions={suggestions}
        pillowHex={pillow.hex}
        onSuggestion={chooseSuggestion}
        leg={leg}
        onLeg={setLeg}
        scale={activeScale}
        sheen={activeSheen}
        onScale={(value) => (part === "pillow" ? setPillowScale(value) : setBodyScale(value))}
        onSheen={(value) => (part === "pillow" ? setPillowSheen(value) : setBodySheen(value))}
      />
      {pillowPanel && part === "pillow" ? (
        <div ref={pillowPanelRef} className="mx-3 mt-2 rounded-3xl bg-white px-4 py-3 ring-1 ring-[#e4d9cc] sm:mx-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-lg tracking-wide">Yastık rengi</h2>
            <button
              type="button"
              onClick={() => setPillowPanel(false)}
              className="min-h-9 rounded-full px-3 text-sm ring-1 ring-[#e4d9cc]"
            >
              Kapat
            </button>
          </div>
          <p className="mt-1 text-sm text-[#5c534c]">
            {fabric.colorName} {fabric.texture} gövdeye göre en uyumlu üç renk. Yalnız kırlentlere uygulanır.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <button
                key={item.hex}
                type="button"
                aria-pressed={pillow.hex.toLowerCase() === item.hex.toLowerCase()}
                onClick={() => chooseSuggestion(item.hex, item.name)}
                className={`flex min-h-11 items-center gap-2 rounded-full bg-[#fbf8f4] py-1 pr-3 pl-1 text-left ring-1 ${
                  pillow.hex.toLowerCase() === item.hex.toLowerCase() ? "ring-[#241c16]" : "ring-[#e4d9cc]"
                }`}
              >
                <span className="h-8 w-8 shrink-0 rounded-full" style={{ background: item.hex }} />
                <span>
                  <span className="block text-sm font-medium">{item.name}</span>
                  <span className="block text-[0.68rem] tracking-wide text-[#8a5a3b]">{item.tone}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Tüm renkler</p>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="color"
              aria-label="Tüm renkler"
              value={/^#[0-9a-fA-F]{6}$/.test(pillow.hex) ? pillow.hex : "#f4efe6"}
              onChange={(event) => chooseSuggestion(event.target.value, turkishColorName(event.target.value))}
              className="h-12 min-w-0 flex-1 cursor-pointer rounded-2xl bg-white"
            />
          </div>
          <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-9">
            {colorSwatches.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={turkishColorName(swatch)}
                aria-pressed={pillow.hex.toLowerCase() === swatch}
                onClick={() => chooseSuggestion(swatch, turkishColorName(swatch))}
                className={`h-10 rounded-xl ring-2 ${
                  pillow.hex.toLowerCase() === swatch ? "ring-[#241c16]" : "ring-transparent"
                }`}
                style={{ background: swatch }}
              />
            ))}
          </div>
          <p className="mt-4 text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Kumaştan seç</p>
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {fabrics
              .filter((item) => !item.hidden)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={pillow.id === item.id}
                  onClick={() => chooseFabric(item.id)}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-sm ring-1 ${
                    pillow.id === item.id ? "ring-[#241c16]" : "ring-[#e4d9cc]"
                  }`}
                >
                  <span className="h-8 w-8 rounded-full" style={swatchStyle(item)} />
                  {item.colorName || item.name}
                </button>
              ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-1 sm:px-6">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Kumaş seçimini geri al"
          className="min-h-9 rounded-full bg-white px-3 text-sm ring-1 ring-[#e4d9cc] disabled:opacity-40"
        >
          Geri Al
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Kumaş seçimini ileri al"
          className="min-h-9 rounded-full bg-white px-3 text-sm ring-1 ring-[#e4d9cc] disabled:opacity-40"
        >
          İleri Al
        </button>
      </div>

      {liftError ? (
        <p role="alert" className="mx-6 mt-3 rounded-2xl bg-[#f8e8e2] px-4 py-2.5 text-sm leading-6 text-[#7a3b2e]">
          {liftError}
        </p>
      ) : null}

      {liftText ? (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#241c16]/55 p-6">
          <div role="status" className="max-w-xl rounded-3xl bg-white px-8 py-6 text-center shadow-xl">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-[#e4d9cc] border-t-[#8a5a3b]" />
            <p className="mt-4 font-serif text-xl tracking-wide text-[#241c16]">3D model</p>
            <p className="mt-2 text-sm leading-6 text-[#5c534c]">{liftText}</p>
            <p className="mt-2 text-sm tracking-wide text-[#8a5a3b]">
              {elapsed < 60 ? `${elapsed} saniye` : `${Math.floor(elapsed / 60)} dk ${elapsed % 60} sn`}
            </p>
          </div>
        </div>
      ) : null}

      {mode === "model" ? (
        <>
          <div className="flex flex-wrap items-center gap-2 px-4 py-1 sm:px-6">
            {sofaCategories.map((group) => (
              <button
                key={group.id}
                type="button"
                aria-pressed={sofaGroup === group.id}
                onClick={() => setSofaGroup(group.id)}
                className={`min-h-9 rounded-full px-3 text-[0.68rem] font-medium tracking-[0.14em] uppercase ${
                  sofaGroup === group.id ? "bg-[#8a5a3b] text-white" : "bg-white text-[#5c534c] ring-1 ring-[#e4d9cc]"
                }`}
              >
                {group.name}
              </button>
            ))}
            <input
              value={sofaQuery}
              onChange={(event) => setSofaQuery(event.target.value)}
              placeholder="Koltuk ara"
              aria-label="Koltuk ara"
              className="min-h-9 w-36 rounded-full bg-white px-3 font-serif text-sm tracking-wide ring-1 ring-[#e4d9cc] outline-none placeholder:text-[#b3a89d]"
            />
          </div>
          <div className="flex max-w-full gap-2 overflow-x-auto px-3 py-1 sm:px-6">
            {builtinSofas
              .filter((item) => sofaGroup === "all" || item.category === sofaGroup)
              .filter((item) => item.name.toLocaleLowerCase("tr").includes(sofaQuery.trim().toLocaleLowerCase("tr")))
              .map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => {
                  setActiveSofaId(item.id);
                  setMode("model");
                }}
              />
            ))}
            {catalogSofas
              .filter((item) => item.name.toLocaleLowerCase("tr").includes(sofaQuery.trim().toLocaleLowerCase("tr")))
              .map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => {
                  setActiveSofaId(item.id);
                  setMode("model");
                }}
              />
            ))}
            {customs
              .filter((item) => sofaGroup === "all")
              .filter((item) => item.name.toLocaleLowerCase("tr").includes(sofaQuery.trim().toLocaleLowerCase("tr")))
              .map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => {
                  setActiveSofaId(item.id);
                  setMode("model");
                }}
              />
            ))}
            {photoSofas
              .filter((item) => item.name.toLocaleLowerCase("tr").includes(sofaQuery.trim().toLocaleLowerCase("tr")))
              .map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => {
                  setActiveSofaId(item.id);
                  setOpenedPhotoId(item.id);
                  setMode("photo");
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => {
                setPanelOpen((open) => !open);
                setNotice(null);
              }}
              className="min-h-10 shrink-0 rounded-full bg-[#241c16] px-4 text-sm font-medium tracking-wide text-[#f7f2eb]"
            >
              Koltuk ekle
            </button>
          </div>

          {panelOpen ? (
            <div className="mx-6 mb-3 rounded-3xl bg-white px-5 py-4 ring-1 ring-[#e4d9cc]">
              <h2 className="font-serif text-2xl tracking-wide">Yeni koltuk</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Koltuk adı</span>
                  <input
                    value={sofaName}
                    onChange={(event) => setSofaName(event.target.value)}
                    placeholder="Mağaza köşe takımı"
                    className="min-h-11 w-full rounded-2xl bg-[#fbf8f4] px-4 font-serif text-base ring-1 ring-[#e4d9cc] outline-none"
                  />
                </label>
                <div>
                  <span className="mb-2 block text-xs font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">3D dosya</span>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="min-h-10 rounded-full bg-[#fbf8f4] px-4 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                  >
                    Dosya seç
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp"
                    multiple
                    onChange={(event) => setPickedFiles(Array.from(event.target.files ?? []))}
                    className="hidden"
                  />
                  <span className="mt-2 block text-sm tracking-wide text-[#5c534c]">
                    {pickedFiles.length > 0
                      ? pickedFiles.map((file) => file.name).join(", ")
                      : "Dosya seçilmedi"}
                  </span>
                </div>
                <div>
                  <span className="mb-2 block text-xs font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Koltuk görseli</span>
                  <button
                    type="button"
                    onClick={() => photoFileRef.current?.click()}
                    className="min-h-10 rounded-full bg-[#fbf8f4] px-4 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                  >
                    Fotoğraf seç
                  </button>
                  <input
                    ref={photoFileRef}
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      setPhotoFile(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                    className="hidden"
                  />
                  <span className="mt-2 block text-sm tracking-wide text-[#5c534c]">
                    {photoFile ? photoFile.name : "JPG veya PNG. Hesaba kalıcı yazılır."}
                  </span>
                </div>
              </div>
              {notice ? <p className="mt-3 text-sm tracking-wide text-[#8a5a3b]">{notice}</p> : null}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveUploadedSofa()}
                  className="min-h-10 rounded-full bg-[#241c16] px-4 text-sm font-medium tracking-wide text-[#f7f2eb] disabled:opacity-60"
                >
                  {saving ? "Kaydediliyor..." : "3D kaydet"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void savePhotoSofa()}
                  className="min-h-10 rounded-full bg-[#8a5a3b] px-4 text-sm font-medium tracking-wide text-white disabled:opacity-60"
                >
                  Görseli kaydet
                </button>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="min-h-10 rounded-full bg-white px-4 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                >
                  Kapat
                </button>
              </div>
              {customs.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {customs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void removeSofa(item.id)}
                      className="min-h-10 rounded-full bg-[#f8e8e2] px-3.5 text-sm tracking-wide text-[#7a3b2e]"
                    >
                      {item.name} · Sil
                    </button>
                  ))}
                </div>
              ) : null}
              {photoSofas.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {photoSofas.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void removePhoto(item.id)}
                      className="min-h-10 rounded-full bg-[#f8e8e2] px-3.5 text-sm tracking-wide text-[#7a3b2e]"
                    >
                      {item.name} · Sil
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="mt-3 text-sm tracking-wide text-[#5c534c]">
                {signedIn
                  ? "Kumaş dokusu Kumaş Ekle’den, koltuk görseli buradan hesabınıza yazılır."
                  : "Giriş yapınca koltuk görseli ve kendi kumaşınız hesapta kalır."}
              </p>
            </div>
          ) : notice ? (
            <p className="px-6 pb-2 text-sm tracking-wide text-[#8a5a3b]">{notice}</p>
          ) : null}

          <div className="flex flex-wrap gap-2 px-4 py-1 sm:px-6">
            {lightPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={lightPreset === preset.id}
                onClick={() => setLightPreset(preset.id)}
                className={`min-h-9 rounded-full px-3 text-[0.68rem] font-medium tracking-[0.12em] uppercase ${
                  lightPreset === preset.id
                    ? "bg-[#241c16] text-[#f7f2eb]"
                    : "bg-white text-[#5c534c] ring-1 ring-[#e4d9cc]"
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div
            ref={stageRef}
            className={`bg-[#f3eee7] ${
              stageFull
                ? "fixed inset-0 z-50 h-dvh w-screen overflow-y-auto pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
                : ""
            }`}
          >
          <div
            className={`relative w-full min-w-0 px-3 sm:px-4 ${
              stageFull ? "h-[min(62dvh,760px)]" : "h-[min(48dvh,780px)] min-h-[220px] sm:h-[min(64dvh,780px)] sm:min-h-[300px]"
            } ${ghost?.over ? "[&>div]:ring-4 [&>div]:ring-[#8a5a3b]" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              const over = sceneRef.current?.hitTest(event.clientX, event.clientY) ?? false;
              sceneRef.current?.setHighlight(over);
              setGhost((current) =>
                current
                  ? { ...current, x: event.clientX, y: event.clientY, over }
                  : {
                      id: "",
                      x: event.clientX,
                      y: event.clientY,
                      over,
                    },
              );
            }}
            onDrop={(event) => {
              event.preventDefault();
              const id =
                event.dataTransfer.getData("text/fabric-id") ||
                event.dataTransfer.getData("text/plain");
              const over = sceneRef.current?.hitTest(event.clientX, event.clientY) ?? false;
              sceneRef.current?.setHighlight(false);
              setGhost(null);
              if (id && over) chooseFabric(id);
            }}
          >
            <SofaScene
              apiRef={sceneRef}
              lightPreset={lightPreset}
              fabric={fabric}
              pillow={pillow}
              legId={leg}
              bodyScale={bodyScale}
              bodySheen={bodySheen}
              pillowScale={pillowScale}
              pillowSheen={pillowSheen}
              sofaScale={sofaSize}
              model={sceneModel}
              room={{ wall: wallColor, rug: rugColor, curtain: curtainColor }}
              pieces={placed}
              poses={poses}
              selected={selected}
              selectedName={selectedName}
              onPose={writePose}
              onSelectPiece={setSelected}
              onClothHit={(hit) => {
                if (hit === "pillow") openPillowPanel();
              }}
              onDropFabric={chooseFabric}
              onDragHover={(over) =>
                setGhost((current) => (current ? { ...current, over } : current))
              }
            />
            <div className={`absolute z-20 flex gap-2 ${stageFull ? "top-4 right-4" : "top-4 right-6"}`}>
              <button
                type="button"
                onClick={downloadScene}
                className="min-h-10 rounded-full bg-white/90 px-3.5 text-sm font-medium tracking-wide text-[#241c16] shadow-sm ring-1 ring-[#e4d9cc] backdrop-blur-md"
              >
                Görsel İndir
              </button>
              <button
                type="button"
                title="Tam Ekran"
                aria-label={stageFull ? "Tam ekrandan çık" : "Tam Ekran"}
                onClick={() => void toggleStage()}
                className={`flex h-10 w-10 items-center justify-center rounded-full shadow-sm backdrop-blur-md ${
                  stageFull ? "bg-white/90 text-[#241c16] ring-1 ring-[#e4d9cc]" : "bg-[#241c16]/90 text-white"
                }`}
              >
                <FullscreenMark collapse={stageFull} />
              </button>
            </div>
          </div>

          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-x-2 gap-y-2 px-3 pt-3 sm:gap-x-3 sm:px-4">
            <span className="flex items-baseline gap-2">
              <span className="text-[0.68rem] font-medium tracking-[0.16em] text-[#8a5a3b] uppercase">Seçili</span>
              <span className="font-serif text-sm tracking-wide">{selectedName}</span>
            </span>
            <MoveButton label="Sol" onClick={() => nudgePiece(-0.28, 0)} />
            <MoveButton label="Sağ" onClick={() => nudgePiece(0.28, 0)} />
            <MoveButton label="İleri" onClick={() => nudgePiece(0, -0.28)} />
            <MoveButton label="Geri" onClick={() => nudgePiece(0, 0.28)} />
            <label className="flex min-h-10 items-center gap-3 rounded-full bg-white px-3.5 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]">
              Açı
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                aria-label="Seçili ürünün açısı"
                value={yawDegrees(selectedPose.yaw)}
                onChange={(event) => setYaw(Number(event.target.value))}
                className="h-3 w-[min(11rem,42vw)] accent-[#8a5a3b]"
              />
              <span className="w-14 tabular-nums">{yawDegrees(selectedPose.yaw)}°</span>
            </label>
            <button
              type="button"
              onClick={undoPiece}
              disabled={placed.length === 0}
              className="min-h-10 rounded-full bg-[#7a3b2e] px-4 text-sm font-medium tracking-wide text-white shadow-sm disabled:opacity-40"
            >
              Geri Al
            </button>
            <button
              type="button"
              aria-pressed={selected === "sofa"}
              onClick={() => setSelected("sofa")}
              className={`min-h-10 rounded-full px-3.5 text-sm font-medium tracking-wide ${
                selected === "sofa" ? "bg-[#8a5a3b] text-white" : "bg-white ring-1 ring-[#e4d9cc]"
              }`}
            >
              Ana koltuk
            </button>
            {(
              [
                ["sofa", "Koltuk"],
                ["table", "Masa"],
                ["rug", "Halı"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-expanded={catalog === id}
                onClick={() => setCatalog((current) => (current === id ? null : id))}
                className={`min-h-10 rounded-full px-4 text-sm font-medium tracking-wide ${
                  catalog === id ? "bg-[#241c16] text-white" : "bg-white ring-1 ring-[#e4d9cc]"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              aria-expanded={standOpen || placed.some((item) => item.id === selected && item.kind.group === "tv")}
              onClick={() => (standOpen ? setStandOpen(false) : openStandColors())}
              className={`min-h-10 rounded-full px-3.5 text-sm font-medium tracking-wide ${
                standOpen ? "bg-[#241c16] text-white" : "bg-white ring-1 ring-[#e4d9cc]"
              }`}
            >
              Sehpa rengi
            </button>
            <PieceButton
              label="Televizyon"
              on={placed.some((item) => item.kind.group === "tv")}
              selected={placed.some((item) => item.id === selected && item.kind.group === "tv")}
              onPick={() => {
                addSingle("Televizyon", { group: "tv" });
                setStandOpen(true);
              }}
              onRemove={() => {
                const tv = placed.find((item) => item.kind.group === "tv");
                if (!tv) return;
                setPlaced((current) => current.filter((item) => item.id !== tv.id));
                setSelected((current) => (current === tv.id ? "sofa" : current));
              }}
            />
            <PieceButton
              label="Bitki"
              on={placed.some((item) => item.kind.group === "plant")}
              selected={placed.some((item) => item.id === selected && item.kind.group === "plant")}
              onPick={() => addSingle("Bitki", { group: "plant" })}
              onRemove={() => {
                const plant = placed.find((item) => item.kind.group === "plant");
                if (!plant) return;
                setPlaced((current) => current.filter((item) => item.id !== plant.id));
                setSelected((current) => (current === plant.id ? "sofa" : current));
              }}
            />
            {standOpen || placed.some((item) => item.id === selected && item.kind.group === "tv") ? (
              <span className="flex w-full flex-wrap items-center gap-2">
                {standFinishes.map((finish) => {
                  const active = placed.some(
                    (item) =>
                      item.kind.group === "tv" &&
                      item.finish === finish.id &&
                      (item.id === selected || !placed.some((other) => other.id === selected && other.kind.group === "tv")),
                  );
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStandFinish(finish.id)}
                      className={`flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium tracking-wide ${
                        active ? "bg-[#241c16] text-white" : "bg-white ring-1 ring-[#e4d9cc]"
                      }`}
                    >
                      <span
                        className="h-8 w-8 rounded-full ring-1 ring-black/10"
                        style={{ background: finish.hex }}
                      />
                      {finish.name}
                    </button>
                  );
                })}
              </span>
            ) : null}
            {catalog === "sofa" ? (
              <span className="flex w-full flex-wrap items-center gap-2">
                {sofaCategories
                  .filter((group) => group.id !== "all")
                  .map((group) => (
                    <span key={group.id} className="flex flex-wrap items-center gap-2">
                      <span className="text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">
                        {group.name}
                      </span>
                      {sofaChoices
                        .filter((choice) => choice.category === group.id)
                        .map((choice) => (
                          <button
                            key={choice.style}
                            type="button"
                            onClick={() => addPiece(choice.name, { group: "sofa", style: choice.style })}
                            className="min-h-10 rounded-full bg-white px-3.5 font-serif text-sm tracking-wide ring-1 ring-[#e4d9cc]"
                          >
                            {choice.name}
                          </button>
                        ))}
                    </span>
                  ))}
              </span>
            ) : null}
            {catalog === "table" ? (
              <span className="flex flex-wrap gap-2">
                {tableChoices.map((choice) => (
                  <button
                    key={choice.style}
                    type="button"
                    onClick={() => addPiece(choice.name, { group: "table", style: choice.style })}
                    className="min-h-10 rounded-full bg-white px-3.5 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                  >
                    {choice.name}
                  </button>
                ))}
              </span>
            ) : null}
            {catalog === "rug" ? (
              <span className="flex flex-wrap gap-2">
                {rugChoices.map((choice) => (
                  <button
                    key={choice.style}
                    type="button"
                    onClick={() => addPiece(choice.name, { group: "rug", style: choice.style })}
                    className="min-h-10 rounded-full bg-white px-3.5 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                  >
                    {choice.name}
                  </button>
                ))}
              </span>
            ) : null}
            <div className="flex rounded-full bg-white p-1 ring-1 ring-[#e4d9cc]">
              {(
                [
                  ["rug", "Zemin"],
                  ["wall", "Duvar"],
                  ["curtain", "Perde"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={roomPart === id}
                  onClick={() => setRoomPart(id)}
                  className={`min-h-9 rounded-full px-3.5 text-sm font-medium tracking-wide ${
                    roomPart === id ? "bg-[#8a5a3b] text-white" : "text-[#3f3832]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <RoomSwatches
              label={roomPart === "wall" ? "Duvar" : roomPart === "curtain" ? "Perde" : "Zemin"}
              options={roomOptions}
              value={roomValue}
              onChange={setRoomValue}
            />
          </div>

          <div className="max-w-full px-3 py-3 sm:px-4">
            <div className="grid grid-cols-2 gap-2 min-[900px]:flex min-[900px]:flex-wrap min-[900px]:gap-3">
              {visible.map((item) => {
                const selected = part === "pillow" ? item.id === pillow.id : part === "body" && item.id === fabric.id;
                return (
                  <div
                    key={item.id}
                    className={`w-full min-w-0 rounded-2xl bg-white p-2 ring-1 min-[900px]:w-44 min-[900px]:max-w-[220px] ${
                      selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"
                    }`}
                  >
                  <button
                    type="button"
                    draggable
                    aria-pressed={selected}
                    onClick={() => chooseFabric(item.id)}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/fabric-id", item.id);
                      event.dataTransfer.setData("text/plain", item.id);
                      event.dataTransfer.effectAllowed = "copy";
                      dragRef.current = null;
                      setGhost({ id: item.id, x: event.clientX, y: event.clientY, over: false });
                    }}
                    onDragEnd={() => {
                      sceneRef.current?.setHighlight(false);
                      setGhost(null);
                    }}
                    onPointerDown={(event) => {
                      if (event.pointerType === "mouse" || event.button !== 0) return;
                      dragRef.current = {
                        pointerId: event.pointerId,
                        id: item.id,
                        x: event.clientX,
                        y: event.clientY,
                        mode: "pending",
                      };
                    }}
                    className="flex min-h-14 w-full min-w-0 touch-pan-y items-center gap-2 text-left"
                  >
                    <span className="h-14 w-14 shrink-0 rounded-xl" style={swatchStyle(item)} />
                    <span className="min-w-0">
                      <span className="block truncate text-[0.68rem] font-medium tracking-[0.12em] text-[#8a5a3b] uppercase">
                        {item.code}
                      </span>
                      <span className="block truncate font-serif text-sm tracking-wide text-[#241c16]">
                        {item.name}
                      </span>
                    </span>
                  </button>
                  <FabricFacts
                    fabric={item}
                    compact
                    favorite={favorites.includes(item.id)}
                    onToggleFavorite={onToggleFavorite}
                  />
                  </div>
                );
              })}
            </div>
            <div className="mt-2">
              <FabricSummary fabric={fabric} />
            </div>
          </div>
          </div>

          {ghost && ghostFabric ? (
            <div
              className="pointer-events-none fixed z-50 flex items-center gap-3 rounded-2xl bg-white p-2 shadow-xl ring-2 ring-[#8a5a3b]"
              style={{ left: ghost.x + 16, top: ghost.y - 36 }}
            >
              <span className="h-12 w-12 rounded-xl" style={swatchStyle(ghostFabric)} />
              <span className="pr-2 font-serif text-sm tracking-wide">{ghostFabric.name}</span>
            </div>
          ) : null}
        </>
      ) : mode === "room" ? (
        <RoomTryOn
          ref={roomRef}
          fabric={fabric}
          pillow={pillow}
          sofaName={sofaLabel(activeSofaId, customs, catalogSofas, photoSofas)}
          shape={
            builtinSofas.find((item) => item.id === activeSofaId)?.shape ??
            catalogSofas.find((item) => item.id === activeSofaId)?.shape ??
            "modern"
          }
        />
      ) : (
        <Visualizer
          fabric={fabric}
          pillow={pillow}
          legId={leg}
          part={part}
          bodyScale={bodyScale}
          bodySheen={bodySheen}
          pillowScale={pillowScale}
          pillowSheen={pillowSheen}
          fabrics={visible}
          openedPhoto={photoSofas.find((item) => item.id === openedPhotoId) ?? null}
          onSelectFabric={chooseFabric}
          onMoveToScene={(photo) => void movePhotoToScene(photo)}
          movingToScene={lifting}
        />
      )}

      <OrderTools
        fabric={fabric}
        fabrics={fabrics}
        sofaId={activeSofaId}
        sofaName={sofaLabel(activeSofaId, customs, catalogSofas, photoSofas)}
        captureImage={() =>
          mode === "room" ? (roomRef.current?.capture() ?? "") : (sceneRef.current?.capturePng() ?? "")
        }
        onAddSwatch={onAddSwatch}
      />
    </section>
  );
});

function clampSofaSize(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(1.4, Math.max(0.7, value));
}

function sofaLabel(
  id: string,
  customs: { id: string; name: string }[],
  catalogSofas: CatalogSofa[],
  photoSofas: UserSofaPhoto[] = [],
) {
  return (
    builtinSofas.find((item) => item.id === id)?.name ??
    catalogSofas.find((item) => item.id === id)?.name ??
    customs.find((item) => item.id === id)?.name ??
    photoSofas.find((item) => item.id === id)?.name ??
    "Koltuk"
  );
}

function ClothBar({
  part,
  onPart,
  suggestions,
  pillowHex,
  onSuggestion,
  leg,
  onLeg,
  scale,
  sheen,
  onScale,
  onSheen,
}: {
  part: ClothPart;
  onPart: (part: ClothPart) => void;
  suggestions: { name: string; tone: string; hex: string }[];
  pillowHex: string;
  onSuggestion: (hex: string, name: string) => void;
  leg: LegFinish;
  onLeg: (id: LegFinish) => void;
  scale: number;
  sheen: number;
  onScale: (value: number) => void;
  onSheen: (value: number) => void;
}) {
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2 px-3 pt-2 sm:px-6">
      <div className="flex rounded-full bg-white p-1 ring-1 ring-[#e4d9cc]">
        {(
          [
            ["body", "Gövde"],
            ["pillow", "Kırlent"],
            ["leg", "Ayak"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={part === id}
            onClick={() => onPart(id)}
            className={`min-h-9 rounded-full px-3 text-sm font-medium tracking-wide ${
              part === id ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {part === "leg" ? (
        legFinishes.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={leg === item.id}
            onClick={() => onLeg(item.id)}
            className={`flex min-h-9 items-center gap-2 rounded-full px-3 text-sm font-medium tracking-wide ${
              leg === item.id ? "bg-[#241c16] text-white" : "bg-white ring-1 ring-[#e4d9cc]"
            }`}
          >
            <span className="h-4 w-4 rounded-full ring-1 ring-black/10" style={{ background: item.hex }} />
            {item.name}
          </button>
        ))
      ) : (
        <>
          <span className="text-[0.68rem] font-medium tracking-[0.14em] text-[#8a5a3b] uppercase">Yastık</span>
          {suggestions.map((item) => (
            <button
              key={item.hex}
              type="button"
              aria-label={`${item.name}, ${item.tone}. Yalnız yastıklara uygula`}
              aria-pressed={pillowHex.toLowerCase() === item.hex.toLowerCase()}
              onClick={() => onSuggestion(item.hex, item.name)}
              className={`flex min-h-9 items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-left ring-1 ${
                pillowHex.toLowerCase() === item.hex.toLowerCase() ? "ring-[#241c16]" : "ring-[#e4d9cc]"
              }`}
            >
              <span className="h-7 w-7 shrink-0 rounded-full" style={{ background: item.hex }} />
              <span className="leading-tight">
                <span className="block text-sm font-medium text-[#241c16]">{item.name}</span>
                <span className="block text-[0.68rem] tracking-wide text-[#8a5a3b]">{item.tone}</span>
              </span>
            </button>
          ))}
          <label className="flex min-h-9 items-center gap-2 rounded-full bg-white px-3 text-sm tracking-wide ring-1 ring-[#e4d9cc]">
            Desen
            <input
              type="range"
              min={0.6}
              max={2.4}
              step={0.05}
              value={scale}
              aria-label="Desen sıklığı"
              onChange={(event) => onScale(Number(event.target.value))}
              className="h-3 w-24 accent-[#8a5a3b]"
            />
          </label>
          <label className="flex min-h-9 items-center gap-2 rounded-full bg-white px-3 text-sm tracking-wide ring-1 ring-[#e4d9cc]">
            Parlaklık
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={sheen}
              aria-label="Yüzey parlaklığı"
              onChange={(event) => onSheen(Number(event.target.value))}
              className="h-3 w-24 accent-[#8a5a3b]"
            />
          </label>
        </>
      )}
    </div>
  );
}

function PieceButton({
  label,
  on,
  selected,
  onPick,
  onRemove,
}: {
  label: string;
  on: boolean;
  selected: boolean;
  onPick: () => void;
  onRemove?: () => void;
}) {
  return (
    <div
      className={`flex items-center overflow-hidden rounded-full ring-1 ${
        selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"
      }`}
    >
      <button
        type="button"
        aria-pressed={selected}
        onClick={onPick}
        className={`min-h-10 px-3.5 text-sm font-medium tracking-wide ${
          on ? "bg-[#241c16] text-white" : "bg-white text-[#241c16]"
        }`}
      >
        {on ? label : `${label} ekle`}
      </button>
      {on && onRemove ? (
        <button
          type="button"
          aria-label={`${label} kaldır`}
          onClick={onRemove}
          className="min-h-10 bg-[#f8e8e2] px-3 text-sm font-medium tracking-wide text-[#7a3b2e]"
        >
          Kaldır
        </button>
      ) : null}
    </div>
  );
}

function MoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 rounded-full bg-white px-3.5 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
    >
      {label}
    </button>
  );
}

function RoomSwatches({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: RoomColor[];
  value: string;
  onChange: (hex: string) => void;
}) {
  const current = options.find((item) => item.hex === value) ?? options[0];
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2">
      <p className="shrink-0 text-sm tracking-wide text-[#241c16]">
        <span className="text-[0.68rem] font-medium tracking-[0.16em] text-[#8a5a3b] uppercase">{label}</span>
        <span className="ml-2 font-serif">{current.name}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-label={`${label}: ${item.name}`}
            aria-pressed={item.hex === value}
            onClick={() => onChange(item.hex)}
            className={`h-11 w-11 shrink-0 rounded-full ring-2 ring-offset-2 ${
              item.hex === value ? "ring-[#241c16]" : "ring-transparent"
            }`}
            style={{ backgroundColor: item.hex }}
          />
        ))}
      </div>
    </div>
  );
}

function FullscreenMark({ collapse }: { collapse: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      {collapse ? (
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
  );
}

function SofaChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 shrink-0 rounded-full px-3.5 font-serif text-sm tracking-wide ${
        active ? "bg-[#8a5a3b] text-white" : "bg-white text-[#241c16] ring-1 ring-[#e4d9cc]"
      }`}
    >
      {label}
    </button>
  );
}
