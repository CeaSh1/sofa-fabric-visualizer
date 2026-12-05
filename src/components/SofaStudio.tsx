"use client";

import dynamic from "next/dynamic";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { swatchStyle, type Fabric } from "@/data/fabrics";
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
  builtinSofas,
  deleteSavedSofa,
  listSavedSofas,
  loadSavedSofa,
  prepareSofaUpload,
  saveSofaFile,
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
};

export type StudioHandle = {
  snapshot: () => StudioSnapshot;
  restore: (scene: StudioSnapshot) => void;
  capturePng: () => string;
};

type DragMode = "pending" | "drag" | "scroll";

export const SofaStudio = forwardRef<StudioHandle, SofaStudioProps>(function SofaStudio(
  { fabric, fabrics, onSelect },
  ref,
) {
  const [mode, setMode] = useState<"model" | "photo">("model");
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
  const [sceneModel, setSceneModel] = useState<SofaModel>({
    key: "builtin-modern",
    kind: "builtin",
    shape: "modern",
  });
  const [customs, setCustoms] = useState<{ id: string; name: string }[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [sofaName, setSofaName] = useState("");
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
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
    if (builtin) {
      setSceneModel({ key: builtin.id, kind: "builtin", shape: builtin.shape });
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
  }, [activeSofaId]);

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
            aria-pressed={mode === "photo"}
            onClick={() => setMode("photo")}
            className={`min-h-10 rounded-full px-4 text-sm font-medium tracking-wide ${
              mode === "photo" ? "bg-[#241c16] text-[#f7f2eb]" : "text-[#3f3832]"
            }`}
          >
            Fotoğraf
          </button>
        </div>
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
          <div className="flex flex-wrap gap-2 px-4 py-1 sm:px-6">
            {builtinSofas.map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => setActiveSofaId(item.id)}
              />
            ))}
            {customs.map((item) => (
              <SofaChip
                key={item.id}
                label={item.name}
                active={item.id === activeSofaId}
                onClick={() => setActiveSofaId(item.id)}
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
              </div>
              {notice ? <p className="mt-3 text-sm tracking-wide text-[#8a5a3b]">{notice}</p> : null}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveUploadedSofa()}
                  className="min-h-10 rounded-full bg-[#241c16] px-4 text-sm font-medium tracking-wide text-[#f7f2eb] disabled:opacity-60"
                >
                  {saving ? "Kaydediliyor..." : "Kaydet"}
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
            </div>
          ) : notice ? (
            <p className="px-6 pb-2 text-sm tracking-wide text-[#8a5a3b]">{notice}</p>
          ) : null}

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
              stageFull ? "h-[min(62dvh,760px)]" : "h-[min(64dvh,780px)] min-h-[300px]"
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
              if (id && over) onSelect(id);
            }}
          >
            <SofaScene
              apiRef={sceneRef}
              fabric={fabric}
              model={sceneModel}
              room={{ wall: wallColor, rug: rugColor, curtain: curtainColor }}
              pieces={placed}
              poses={poses}
              selected={selected}
              selectedName={selectedName}
              onPose={writePose}
              onSelectPiece={setSelected}
              onDropFabric={onSelect}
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
              {stageFull ? (
                <button
                  type="button"
                  aria-label="Tam Ekrandan Çık"
                  title="Tam Ekrandan Çık"
                  onClick={() => void toggleStage()}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#241c16] shadow-sm ring-1 ring-[#e4d9cc] backdrop-blur-md"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void toggleStage()}
                  className="min-h-10 rounded-full bg-[#241c16]/90 px-3.5 text-sm font-medium tracking-wide text-white shadow-sm backdrop-blur-md"
                >
                  Tam Ekran
                </button>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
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
              <span className="flex flex-wrap gap-2">
                {sofaChoices.map((choice) => (
                  <button
                    key={choice.style}
                    type="button"
                    onClick={() => addPiece(choice.name, { group: "sofa", style: choice.style })}
                    className="min-h-10 rounded-full bg-white px-3.5 text-sm font-medium tracking-wide ring-1 ring-[#e4d9cc]"
                  >
                    {choice.name}
                  </button>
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

          <div className="px-3 py-3 sm:px-4">
            <div className="flex flex-wrap gap-3">
              {visible.map((item) => {
                const selected = item.id === fabric.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    draggable
                    aria-pressed={selected}
                    onClick={() => onSelect(item.id)}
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
                    className={`flex min-h-16 w-[calc(50%-0.4rem)] min-w-[148px] max-w-[220px] touch-pan-y items-center gap-3 rounded-2xl bg-white p-2 text-left ring-1 sm:w-44 ${
                      selected ? "ring-4 ring-[#8a5a3b]" : "ring-[#e4d9cc]"
                    }`}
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
      ) : (
        <Visualizer
          fabric={fabric}
          fabrics={visible}
          onSelectFabric={onSelect}
          onMoveToScene={(photo) => void movePhotoToScene(photo)}
          movingToScene={lifting}
        />
      )}
    </section>
  );
});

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
