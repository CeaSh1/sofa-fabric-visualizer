"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ForwardedRef,
  type RefObject,
} from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Fabric, Texture } from "@/data/fabrics";
import { buildSofa } from "@/lib/build-sofas";
import { legById, type LegFinish } from "@/lib/cloth-parts";
import { buildPlaced, type PlacedItem } from "@/lib/room-props";
import type { SofaShape } from "@/lib/sofa-library";
import { applyLightPreset, type LightPreset, type LightRig } from "@/lib/light-presets";
import { makeSkyTexture, makeWoodMaterial } from "@/lib/surface-textures";

export type SofaModel =
  | { key: string; kind: "builtin"; shape: SofaShape }
  | { key: string; kind: "file"; format: "glb" | "gltf"; data: ArrayBuffer };

export type SofaSceneHandle = {
  hitTest: (clientX: number, clientY: number) => boolean;
  setHighlight: (on: boolean) => void;
  capturePng: () => string;
};

export type RoomColors = {
  wall: string;
  rug: string;
  curtain: string;
};

export type PiecePose = { x: number; z: number; yaw: number };

export const sofaHome: PiecePose = { x: 0, z: 0, yaw: 0 };

export function yawDegrees(yaw: number) {
  const degrees = Math.round((yaw * 180) / Math.PI);
  return ((degrees % 360) + 360) % 360;
}

export function clampPiece(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.min(3.15, Math.max(-3.15, x)),
    z: Math.min(2.35, Math.max(-2.65, z)),
  };
}

type SofaSceneProps = {
  fabric: Fabric;
  pillow: Fabric;
  legId: LegFinish;
  bodyScale: number;
  bodySheen: number;
  pillowScale: number;
  pillowSheen: number;
  sofaScale?: number;
  model: SofaModel;
  room: RoomColors;
  pieces: PlacedItem[];
  poses: Record<string, PiecePose>;
  selected: string;
  selectedName: string;
  onPose?: (id: string, pose: PiecePose) => void;
  onSelectPiece?: (id: string) => void;
  onClothHit?: (part: "body" | "pillow" | "leg") => void;
  apiRef?: RefObject<SofaSceneHandle | null>;
  onDropFabric?: (id: string) => void;
  onDragHover?: (over: boolean) => void;
  lightPreset?: LightPreset;
};

const SKIP_CLOTH = /leg|wood|metal|frame|ayak|iskelet|feet|foot|base/i;

function finishFor(texture: Texture) {
  switch (texture) {
    case "Kadife":
      return { roughness: 0.68, metalness: 0.02, sheen: 0.72, sheenRoughness: 0.35, env: 0.42 };
    case "Deri":
      return { roughness: 0.34, metalness: 0.18, sheen: 0.18, sheenRoughness: 0.45, env: 0.7 };
    case "Keten":
      return { roughness: 0.94, metalness: 0, sheen: 0.08, sheenRoughness: 0.8, env: 0.16 };
    case "Pamuk":
      return { roughness: 0.9, metalness: 0, sheen: 0.06, sheenRoughness: 0.85, env: 0.14 };
    case "Bukle":
      return { roughness: 1, metalness: 0, sheen: 0.12, sheenRoughness: 0.9, env: 0.12 };
    case "Şönil":
      return { roughness: 0.8, metalness: 0, sheen: 0.4, sheenRoughness: 0.5, env: 0.28 };
    case "Tüvit":
      return { roughness: 0.92, metalness: 0, sheen: 0.1, sheenRoughness: 0.8, env: 0.16 };
  }
}

function paintCloth(fabric: Fabric) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = fabric.hex;
  context.fillRect(0, 0, 256, 256);

  if (fabric.texture === "Keten" || fabric.texture === "Pamuk") {
    context.strokeStyle = "rgba(255,255,255,0.18)";
    context.lineWidth = 1;
    for (let line = 0; line < 256; line += 6) {
      context.beginPath();
      context.moveTo(0, line);
      context.lineTo(256, line);
      context.stroke();
    }
  } else if (fabric.texture === "Kadife" || fabric.texture === "Deri") {
    const sheen = context.createLinearGradient(0, 0, 256, 256);
    sheen.addColorStop(0, "rgba(255,255,255,0.28)");
    sheen.addColorStop(0.45, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.2)");
    context.fillStyle = sheen;
    context.fillRect(0, 0, 256, 256);
  } else if (fabric.texture === "Bukle") {
    for (let y = 8; y < 256; y += 18) {
      for (let x = 8; x < 256; x += 18) {
        context.fillStyle = (x + y) % 36 === 8 ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.12)";
        context.beginPath();
        context.arc(x, y, 4, 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (fabric.texture === "Tüvit") {
    for (let i = 0; i < 180; i += 1) {
      const x = (i * 47) % 256;
      const y = (i * 29) % 256;
      context.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.28)";
      context.fillRect(x, y, 3, 2);
    }
  } else {
    context.fillStyle = "rgba(255,255,255,0.12)";
    for (let y = 0; y < 256; y += 5) {
      for (let x = (y / 5) % 2 === 0 ? 0 : 3; x < 256; x += 6) {
        context.fillRect(x, y, 1, 1);
      }
    }
  }

  return canvas;
}

function paintImage(src: string) {
  return new Promise<HTMLCanvasElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) {
        resolve(null);
        return;
      }
      context.drawImage(image, 0, 0, 512, 512);
      resolve(canvas);
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function seatOnFloor(group: THREE.Object3D, scale: number) {
  const kept = group.position.y;
  group.position.y = 0;
  group.scale.set(scale, scale, scale);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty() || !Number.isFinite(box.min.y)) {
    group.position.y = kept;
    return;
  }
  group.position.y = -box.min.y;
}

function placeOnFloor(group: THREE.Object3D, targetWidth: number) {
  group.updateMatrixWorld(true);
  const first = new THREE.Box3().setFromObject(group);
  const size = first.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.z, 0.001);
  group.scale.multiplyScalar(targetWidth / span);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  group.position.x -= center.x;
  group.position.z -= center.z;
  group.position.y -= box.min.y;
}

function dressImported(
  root: THREE.Object3D,
  body: THREE.Material,
  pillow: THREE.Material,
  leg: THREE.Material,
) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const label = `${object.name} ${object.userData.part ?? ""} ${materials.map((item) => item.name).join(" ")}`;
    if (object.userData.part === "leg" || SKIP_CLOTH.test(label)) {
      object.material = leg;
      return;
    }
    if (object.userData.part === "pillow" || /pillow|kirlent|yastik|cushion/i.test(label)) {
      object.material = pillow;
      return;
    }
    object.material = body;
  });
}

function disposeObject(object: THREE.Object3D, keep: Set<THREE.Material>) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry?.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!keep.has(material)) material.dispose();
    }
  });
}

function paleTint(hex: string) {
  const color = new THREE.Color(hex);
  color.lerp(new THREE.Color("#ffffff"), 0.62);
  return color;
}

function SofaSceneComponent(
  {
    fabric,
    pillow,
    legId,
    bodyScale,
    bodySheen,
    pillowScale,
    pillowSheen,
    sofaScale = 1,
    model,
    room,
    pieces,
    poses,
    selected,
    selectedName,
    onPose,
    onSelectPiece,
    onClothHit,
    apiRef,
  onDropFabric,
  onDragHover,
  lightPreset = "day",
}: SofaSceneProps,
  ref: ForwardedRef<SofaSceneHandle>,
) {
  const mountRef = useRef<HTMLDivElement>(null);
  const clothRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const pillowRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const legRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const mapRef = useRef<THREE.CanvasTexture | null>(null);
  const pillowMapRef = useRef<THREE.CanvasTexture | null>(null);
  const bumpRef = useRef<THREE.CanvasTexture | null>(null);
  const pillowBumpRef = useRef<THREE.CanvasTexture | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sofaRootRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const lightRigRef = useRef<LightRig | null>(null);
  const lightPresetRef = useRef(lightPreset);
  lightPresetRef.current = lightPreset;
  const wallMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rugMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rugEdgeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const curtainMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const glassMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const groupsRef = useRef<Record<string, THREE.Group>>({});
  const woodRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const piecesRef = useRef(pieces);
  const sofaScaleRef = useRef(sofaScale);
  sofaScaleRef.current = sofaScale;
  const spinRef = useRef<THREE.Group | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const dragModeRef = useRef<"move" | "spin" | null>(null);
  const spinAngleRef = useRef(0);
  const onPoseRef = useRef(onPose);
  const onSelectPieceRef = useRef(onSelectPiece);
  const onClothHitRef = useRef(onClothHit);
  onPoseRef.current = onPose;
  onSelectPieceRef.current = onSelectPiece;
  onClothHitRef.current = onClothHit;
  piecesRef.current = pieces;
  const raycasterRef = useRef(new THREE.Raycaster());
  const dropFabricRef = useRef(onDropFabric);
  const dragHoverRef = useRef(onDragHover);
  dropFabricRef.current = onDropFabric;
  dragHoverRef.current = onDragHover;
  const [error, setError] = useState<string | null>(null);
  const [loadingModel, setLoadingModel] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const api = useRef<SofaSceneHandle>({
    hitTest(clientX: number, clientY: number) {
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      const sofa = sofaRootRef.current;
      if (!renderer || !camera || !sofa) return false;
      const rect = renderer.domElement.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom ||
        rect.width < 2 ||
        rect.height < 2
      ) {
        return false;
      }
      const pointer = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycasterRef.current.setFromCamera(pointer, camera);
      return raycasterRef.current.intersectObject(sofa, true).length > 0;
    },
    setHighlight(on: boolean) {
      const cloth = clothRef.current;
      if (!cloth) return;
      cloth.emissive.set(on ? "#fff4e4" : "#000000");
      cloth.emissiveIntensity = on ? 0.45 : 0;
    },
    capturePng() {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const mount = mountRef.current;
      if (!renderer || !scene || !camera || !mount) return "";
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      if (width < 2 || height < 2) return "";
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.render(scene, camera);
      try {
        return renderer.domElement.toDataURL("image/png");
      } catch {
        return "";
      }
    },
  });

  useEffect(() => {
    if (!lightRigRef.current) return;
    applyLightPreset(lightRigRef.current, lightPreset);
  }, [lightPreset, sceneReady]);

  useImperativeHandle(ref, () => api.current);
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = api.current;
    return () => {
      apiRef.current = null;
    };
  }, [apiRef]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setError("Bu cihazda 3D koltuk açılamadı. Fotoğraf karşılaştırmasını kullanın.");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = "none";
    const stopPageScroll = (event: TouchEvent) => {
      event.preventDefault();
    };
    renderer.domElement.addEventListener("touchmove", stopPageScroll, { passive: false });
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const dragOver = (event: DragEvent) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      const over = api.current.hitTest(event.clientX, event.clientY);
      api.current.setHighlight(over);
      dragHoverRef.current?.(over);
    };
    const drop = (event: DragEvent) => {
      event.preventDefault();
      const id =
        event.dataTransfer?.getData("text/fabric-id") ||
        event.dataTransfer?.getData("text/plain") ||
        "";
      const over = api.current.hitTest(event.clientX, event.clientY);
      api.current.setHighlight(false);
      dragHoverRef.current?.(false);
      if (id && over) dropFabricRef.current?.(id);
    };
    renderer.domElement.addEventListener("dragover", dragOver);
    renderer.domElement.addEventListener("drop", drop);
    mount.addEventListener("dragover", dragOver);
    mount.addEventListener("drop", drop);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(room.wall);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(mount.clientWidth, 1) / Math.max(mount.clientHeight, 1),
      0.1,
      40,
    );
    camera.position.set(3.1, 1.7, 3.6);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.5, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 10;
    controls.minPolarAngle = 0.4;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.update();
    controlsRef.current = controls;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    pmrem.dispose();
    const ambient = new THREE.AmbientLight("#fff4e8", 0.22);
    const hemi = new THREE.HemisphereLight("#fff8ee", "#b89a78", 0.72);
    scene.add(ambient, hemi);
    const sun = new THREE.DirectionalLight("#fff1dc", 1.55);
    sun.position.set(3.4, 5.2, 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.4;
    sun.shadow.camera.far = 16;
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -6;
    sun.shadow.bias = -0.00025;
    sun.shadow.radius = 2.5;
    sun.target.position.set(0, 0.4, 0);
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight("#d5e4f5", 0.38);
    fill.position.set(-3.2, 2.4, -1.2);
    scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 6.6),
      new THREE.MeshStandardMaterial({ color: "#d8c4ae", roughness: 0.94 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: room.wall, roughness: 0.96 });
    wallMatRef.current = wallMat;
    const addWall = (width: number, height: number, x: number, z: number, yaw: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
      mesh.position.set(x, height / 2, z);
      mesh.rotation.y = yaw;
      mesh.receiveShadow = true;
      scene.add(mesh);
    };
    addWall(8.2, 3.3, 0, -3.25, 0);
    addWall(6.6, 3.3, -4.1, 0.05, Math.PI / 2);
    addWall(6.6, 3.3, 4.1, 0.05, -Math.PI / 2);

    const rugMat = new THREE.MeshStandardMaterial({ color: room.rug, roughness: 1 });
    const rugEdgeMat = new THREE.MeshStandardMaterial({ color: room.rug, roughness: 1 });
    rugEdgeMat.color.multiplyScalar(0.82);
    rugMatRef.current = rugMat;
    rugEdgeMatRef.current = rugEdgeMat;
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.85, 48), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.012;
    rug.receiveShadow = true;
    scene.add(rug);
    const rugEdge = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.15, 48), rugEdgeMat);
    rugEdge.rotation.x = -Math.PI / 2;
    rugEdge.position.y = 0.011;
    rugEdge.receiveShadow = true;
    scene.add(rugEdge);

    const frameMat = new THREE.MeshStandardMaterial({ color: "#f7f3ee", roughness: 0.55 });
    const windowZ = -3.12;
    const addFrame = (width: number, height: number, x: number, y: number) => {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.06), frameMat);
      piece.position.set(x, y, windowZ);
      piece.castShadow = true;
      scene.add(piece);
    };
    addFrame(1.85, 0.08, 0, 2.55);
    addFrame(1.85, 0.08, 0, 1.15);
    addFrame(0.08, 1.48, -0.88, 1.85);
    addFrame(0.08, 1.48, 0.88, 1.85);

    const glassMat = new THREE.MeshStandardMaterial({
      color: paleTint(room.curtain),
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.2,
    });
    glassMatRef.current = glassMat;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 1.32), glassMat);
    glass.position.set(0, 1.85, windowZ + 0.02);
    scene.add(glass);
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, 1.22),
      new THREE.MeshBasicMaterial({ map: makeSkyTexture() }),
    );
    sky.position.set(0, 1.85, windowZ - 0.05);
    scene.add(sky);
    const daylight = new THREE.DirectionalLight("#fff6e6", 0.9);
    daylight.position.set(0.2, 2.6, -2.4);
    daylight.target.position.set(0, 0.7, 1.4);
    scene.add(daylight, daylight.target);
    lightRigRef.current = { renderer, ambient, hemi, sun, fill, daylight };
    applyLightPreset(lightRigRef.current, lightPresetRef.current);

    const curtainMat = new THREE.MeshStandardMaterial({
      color: room.curtain,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    curtainMatRef.current = curtainMat;
    const hangCurtain = (x: number, yaw: number) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.15), curtainMat);
      panel.position.set(x, 1.55, windowZ + 0.08);
      panel.rotation.y = yaw;
      panel.castShadow = true;
      scene.add(panel);
    };
    hangCurtain(-1.15, 0.08);
    hangCurtain(1.15, -0.08);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 2.5, 12),
      new THREE.MeshStandardMaterial({ color: "#8d7358", roughness: 0.45, metalness: 0.2 }),
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 2.68, windowZ + 0.1);
    scene.add(rod);

    const cloth = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.8,
      metalness: 0,
      sheen: 0.2,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color("#f3e6d4"),
      envMapIntensity: 0.28,
    });
    clothRef.current = cloth;
    const pillowMat = cloth.clone();
    pillowRef.current = pillowMat;
    const legMat = new THREE.MeshStandardMaterial({
      color: legById(legId).hex,
      roughness: legById(legId).roughness,
      metalness: legById(legId).metalness,
    });
    legRef.current = legMat;
    const propWood = makeWoodMaterial();
    woodRef.current = propWood;

    const mark = (group: THREE.Group, id: string, visible: boolean) => {
      group.userData.pieceId = id;
      group.visible = visible;
      scene.add(group);
      groupsRef.current[id] = group;
      return group;
    };

    const sofaRoot = mark(new THREE.Group(), "sofa", true);
    sofaRootRef.current = sofaRoot;


    const spin = new THREE.Group();
    spin.userData.spin = true;
    const spinRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.035, 10, 64),
      new THREE.MeshStandardMaterial({ color: "#8a5a3b", roughness: 0.45, metalness: 0.05 }),
    );
    spinRing.rotation.x = Math.PI / 2;
    spinRing.position.y = 0.045;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 18, 14),
      new THREE.MeshStandardMaterial({ color: "#f7f2eb", roughness: 0.35 }),
    );
    knob.position.set(1.18, 0.08, 0);
    spin.add(spinRing, knob);
    scene.add(spin);
    spinRef.current = spin;

    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const floorHit = new THREE.Vector3();
    const dragRay = new THREE.Raycaster();

    const pointOnFloor = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      dragRay.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      return dragRay.ray.intersectPlane(floorPlane, floorHit) ? floorHit : null;
    };

    const aim = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      dragRay.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      return true;
    };

    const clothUnder = (event: PointerEvent) => {
      if (!aim(event)) return null;
      const roots = [sofaRootRef.current, ...Object.values(groupsRef.current)].filter(
        (item): item is THREE.Group => Boolean(item),
      );
      const hits = dragRay.intersectObjects(roots, true);
      let node: THREE.Object3D | null = hits[0]?.object ?? null;
      while (node) {
        const part = node.userData.part;
        if (part === "pillow" || part === "leg" || part === "body") return part as "pillow" | "leg" | "body";
        if (/kirlent|pillow|yastik/i.test(node.name)) return "pillow" as const;
        node = node.parent;
      }
      return null;
    };

    const pickPiece = (event: PointerEvent): string | null => {
      if (!aim(event)) return null;
      const targets = Object.values(groupsRef.current).filter((group) => group.visible);
      const hits = dragRay.intersectObjects(targets, true);
      let node: THREE.Object3D | null = hits[0]?.object ?? null;
      while (node) {
        const id = node.userData.pieceId as string | undefined;
        if (id) return id;
        node = node.parent;
      }
      return null;
    };

    const hitsSpin = (event: PointerEvent) => {
      const spin = spinRef.current;
      if (!spin?.visible || !aim(event)) return false;
      return dragRay.intersectObject(spin, true).length > 0;
    };

    const publish = (id: string) => {
      const group = groupsRef.current[id];
      if (!group) return;
      onPoseRef.current?.(id, { x: group.position.x, z: group.position.z, yaw: group.rotation.y });
    };

    const onPieceDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (hitsSpin(event)) {
        const selectedId = (spinRef.current?.userData.pieceId as string | undefined) ?? null;
        const group = selectedId ? groupsRef.current[selectedId] : null;
        const point = pointOnFloor(event);
        if (!group || !point || !selectedId) return;
        event.stopPropagation();
        draggingIdRef.current = selectedId;
        dragModeRef.current = "spin";
        spinAngleRef.current = Math.atan2(point.x - group.position.x, point.z - group.position.z);
        controls.enabled = false;
        return;
      }
      const cloth = clothUnder(event);
      if (cloth === "pillow") {
        event.stopPropagation();
        onClothHitRef.current?.("pillow");
        return;
      }
      const id = pickPiece(event);
      if (!id) return;
      event.stopPropagation();
      draggingIdRef.current = id;
      dragModeRef.current = "move";
      controls.enabled = false;
      onSelectPieceRef.current?.(id);
    };
    const onPieceMove = (event: PointerEvent) => {
      const id = draggingIdRef.current;
      if (!id) return;
      const group = groupsRef.current[id];
      const point = pointOnFloor(event);
      if (!group || !point) return;
      const spin = spinRef.current;
      if (dragModeRef.current === "spin") {
        const angle = Math.atan2(point.x - group.position.x, point.z - group.position.z);
        let delta = angle - spinAngleRef.current;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        spinAngleRef.current = angle;
        group.rotation.y += delta;
        if (spin) spin.rotation.y = group.rotation.y;
        publish(id);
        return;
      }
      const next = clampPiece(point.x, point.z);
      group.position.x = next.x;
      group.position.z = next.z;
      if (spin) {
        spin.position.x = next.x;
        spin.position.z = next.z;
      }
    };
    const onPieceUp = () => {
      const id = draggingIdRef.current;
      if (!id) return;
      draggingIdRef.current = null;
      dragModeRef.current = null;
      controls.enabled = true;
      publish(id);
    };
    renderer.domElement.addEventListener("pointerdown", onPieceDown, true);
    window.addEventListener("pointermove", onPieceMove);
    window.addEventListener("pointerup", onPieceUp);

    let frame = 0;
    const draw = () => {
      frame = window.requestAnimationFrame(draw);
      controls.update();
      renderer.render(scene, camera);
    };
    draw();

    const resize = () => {
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    setSceneReady(true);

    return () => {
      lightRigRef.current = null;
      setSceneReady(false);
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      mapRef.current?.dispose();
      pillowMapRef.current?.dispose();
      bumpRef.current?.dispose();
      pillowBumpRef.current?.dispose();
      propWood.map?.dispose();
      propWood.dispose();
      cloth.dispose();
      pillowMat.dispose();
      legMat.dispose();
      wallMatRef.current?.dispose();
      rugMatRef.current?.dispose();
      rugEdgeMatRef.current?.dispose();
      curtainMatRef.current?.dispose();
      glassMatRef.current?.dispose();
      wallMatRef.current = null;
      rugMatRef.current = null;
      rugEdgeMatRef.current = null;
      curtainMatRef.current = null;
      glassMatRef.current = null;
      groupsRef.current = {};
      woodRef.current = null;
      spinRef.current = null;
      sceneRef.current = null;
      disposeObject(sofaRoot, new Set([cloth]));
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry?.dispose();
      });
      renderer.domElement.removeEventListener("touchmove", stopPageScroll);
      renderer.domElement.removeEventListener("pointerdown", onPieceDown, true);
      window.removeEventListener("pointermove", onPieceMove);
      window.removeEventListener("pointerup", onPieceUp);
      renderer.domElement.removeEventListener("dragover", dragOver);
      renderer.domElement.removeEventListener("drop", drop);
      mount.removeEventListener("dragover", dragOver);
      mount.removeEventListener("drop", drop);
      environment.texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      clothRef.current = null;
      pillowRef.current = null;
      legRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      rendererRef.current = null;
      sofaRootRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!sceneReady) return;
    wallMatRef.current?.color.set(room.wall);
    rugMatRef.current?.color.set(room.rug);
    rugEdgeMatRef.current?.color.set(room.rug).multiplyScalar(0.82);
    curtainMatRef.current?.color.set(room.curtain);
    if (glassMatRef.current) {
      const tint = paleTint(room.curtain);
      tint.lerp(new THREE.Color("#d7ebf8"), 0.72);
      glassMatRef.current.color.copy(tint);
      glassMatRef.current.opacity = 0.14;
    }
    if (sceneRef.current) sceneRef.current.background = new THREE.Color(room.wall);
  }, [room.wall, room.rug, room.curtain, sceneReady]);

  const pieceKey = pieces.map((item) => `${item.id}:${item.finish}`).join("|");

  useEffect(() => {
    if (!sceneReady) return;
    const scene = sceneRef.current;
    const cloth = clothRef.current;
    const pillowMat = pillowRef.current;
    const wood = woodRef.current;
    const leg = legRef.current;
    if (!scene || !cloth || !pillowMat || !wood || !leg) return;
    const live = new Map(piecesRef.current.map((item) => [item.id, item.finish]));
    for (const [id, group] of Object.entries(groupsRef.current)) {
      if (id === "sofa") continue;
      if (live.get(id) === group.userData.finish) continue;
      scene.remove(group);
      disposeObject(group, new Set([cloth, pillowMat, wood, leg]));
      delete groupsRef.current[id];
    }
    for (const item of piecesRef.current) {
      if (groupsRef.current[item.id]) continue;
      const group = new THREE.Group();
      group.userData.pieceId = item.id;
      group.userData.finish = item.finish;
      group.add(buildPlaced(item.kind, cloth, pillowMat, wood, leg, item.finish));
      scene.add(group);
      groupsRef.current[item.id] = group;
    }
  }, [pieceKey, sceneReady]);

  useEffect(() => {
    if (!sceneReady) return;
    for (const [id, group] of Object.entries(groupsRef.current)) {
      const pose = poses[id];
      if (!pose || draggingIdRef.current === id) continue;
      group.position.x = pose.x;
      group.position.z = pose.z;
      group.rotation.y = pose.yaw;
    }
    const spin = spinRef.current;
    const pose = poses[selected];
    if (spin && pose) {
      spin.userData.pieceId = selected;
      if (draggingIdRef.current !== selected) {
        spin.position.x = pose.x;
        spin.position.z = pose.z;
        spin.rotation.y = pose.yaw;
      }
      spin.visible = true;
    }
  }, [poses, selected, sceneReady, pieceKey]);

  useEffect(() => {
    const jobs = [
      { material: clothRef.current, item: fabric, scale: bodyScale, gloss: bodySheen, slot: "body" as const },
      { material: pillowRef.current, item: pillow, scale: pillowScale, gloss: pillowSheen, slot: "pillow" as const },
    ];
    let cancelled = false;

    for (const job of jobs) {
      const cloth = job.material;
      if (!cloth) continue;
      const finish = finishFor(job.item.texture);
      const gloss = Math.min(1, Math.max(0, job.gloss));
      const repeat = Math.min(3, Math.max(0.45, job.scale));
      cloth.color.set("#ffffff");
      cloth.roughness = THREE.MathUtils.lerp(0.96, Math.min(finish.roughness, 0.26), gloss);
      cloth.metalness = finish.metalness * gloss;
      cloth.envMapIntensity = THREE.MathUtils.lerp(0.12, Math.max(finish.env, 0.72), gloss);
      if (cloth instanceof THREE.MeshPhysicalMaterial) {
        cloth.sheen = THREE.MathUtils.lerp(0.02, Math.max(finish.sheen, 0.82), gloss);
        cloth.sheenRoughness = THREE.MathUtils.lerp(0.9, 0.22, gloss);
        cloth.sheenColor.set(job.item.hex);
      }

      void (async () => {
        const canvas = (job.item.image ? await paintImage(job.item.image) : null) ?? paintCloth(job.item);
        if (cancelled || !canvas) return;
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat, repeat);
        texture.anisotropy = 4;
        const mapSlot = job.slot === "body" ? mapRef : pillowMapRef;
        mapSlot.current?.dispose();
        mapSlot.current = texture;
        cloth.map = texture;
        cloth.needsUpdate = true;
      })();

      const bumpCanvas = document.createElement("canvas");
      bumpCanvas.width = 128;
      bumpCanvas.height = 128;
      const bumpContext = bumpCanvas.getContext("2d");
      if (bumpContext) {
        bumpContext.fillStyle = "#8a8a8a";
        bumpContext.fillRect(0, 0, 128, 128);
        bumpContext.strokeStyle = "#6e6e6e";
        bumpContext.lineWidth = 1;
        for (let line = 0; line < 128; line += job.item.texture === "Bukle" ? 10 : 4) {
          bumpContext.beginPath();
          bumpContext.moveTo(0, line);
          bumpContext.lineTo(128, line + (line % 8));
          bumpContext.stroke();
          bumpContext.beginPath();
          bumpContext.moveTo(line, 0);
          bumpContext.lineTo(line + (line % 6), 128);
          bumpContext.stroke();
        }
        const bump = new THREE.CanvasTexture(bumpCanvas);
        bump.wrapS = THREE.RepeatWrapping;
        bump.wrapT = THREE.RepeatWrapping;
        bump.repeat.set(repeat, repeat);
        const bumpSlot = job.slot === "body" ? bumpRef : pillowBumpRef;
        bumpSlot.current?.dispose();
        bumpSlot.current = bump;
        cloth.bumpMap = bump;
        cloth.bumpScale = job.item.texture === "Deri" ? 0.02 : job.item.texture === "Kadife" ? 0.045 : 0.09;
      }
    }

    return () => {
      cancelled = true;
    };
  }, [fabric, pillow, bodyScale, bodySheen, pillowScale, pillowSheen, sceneReady]);

  useEffect(() => {
    const leg = legRef.current;
    if (!leg) return;
    const finish = legById(legId);
    leg.color.set(finish.hex);
    leg.metalness = finish.metalness;
    leg.roughness = finish.roughness;
  }, [legId, sceneReady]);

  useEffect(() => {
    if (!sceneReady) return;
    const root = sofaRootRef.current;
    const cloth = clothRef.current;
    const pillowMat = pillowRef.current;
    const leg = legRef.current;
    if (!root || !cloth || !pillowMat || !leg) return;
    const sofaRoot = root;
    const clothMaterial = cloth;
    const pillowMaterial = pillowMat;
    const legMaterial = leg;
    const keep = new Set<THREE.Material>([clothMaterial, pillowMaterial, legMaterial]);
    let cancelled = false;

    function clearRoot() {
      for (const child of [...sofaRoot.children]) {
        sofaRoot.remove(child);
        disposeObject(child, keep);
      }
    }

    async function showModel() {
      setLoadingModel(true);
      setError(null);
      clearRoot();
      try {
        if (model.kind === "builtin") {
          sofaRoot.add(buildSofa(model.shape, clothMaterial, pillowMaterial, legMaterial));
          seatOnFloor(sofaRoot, sofaScaleRef.current);
          return;
        }

        const loader = new GLTFLoader();
        const gltf = await loader.parseAsync(
          model.format === "glb" ? model.data.slice(0) : new TextDecoder().decode(model.data),
          "",
        );
        if (cancelled) return;
        dressImported(gltf.scene, clothMaterial, pillowMaterial, legMaterial);
        placeOnFloor(gltf.scene, 1.9);
        sofaRoot.add(gltf.scene);
        seatOnFloor(sofaRoot, sofaScaleRef.current);
      } catch {
        if (!cancelled) {
          setError("Bu koltuk dosyası açılamadı. Tek parça bir .glb deneyin.");
        }
      } finally {
        if (!cancelled) setLoadingModel(false);
      }
    }

    void showModel();
    return () => {
      cancelled = true;
      clearRoot();
    };
  }, [model, sceneReady]);

  useEffect(() => {
    if (!sceneReady) return;
    const root = sofaRootRef.current;
    if (root && root.children.length > 0) seatOnFloor(root, sofaScale);
    const spin = spinRef.current;
    if (spin) spin.scale.setScalar(selected === "sofa" ? sofaScale : 1);
  }, [sofaScale, sceneReady, selected, model]);

  function moveCamera(zoom: number, yaw: number) {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    if (yaw !== 0) offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    if (zoom !== 1) offset.multiplyScalar(zoom);
    const distance = offset.length();
    if (distance < 1.5 || distance > 10) return;
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }

  if (error && !sceneReady) {
    return (
      <div className="flex h-full items-center justify-center rounded-[28px] bg-[#e7dfd3] px-8 text-center font-serif text-base leading-6 text-[#4d453f]">
        {error}
      </div>
    );
  }

  return (
    <div className="relative h-full touch-none overflow-hidden rounded-[28px] bg-[#efe6da]">
      <div ref={mountRef} className="absolute inset-0" />
      <p className="pointer-events-none absolute top-4 left-4 max-w-[68%] truncate rounded-full bg-white/80 px-3 py-1 font-serif text-sm tracking-wide text-[#241c16] shadow-sm backdrop-blur-md">
        {fabric.code}
        <span className="ml-2 font-sans text-[0.7rem] font-medium tracking-[0.12em] text-[#8a5a3b] uppercase">
          {fabric.name}
        </span>
      </p>
      <p className="pointer-events-none absolute top-[3.15rem] left-4 rounded-full bg-[#241c16]/70 px-3 py-1 text-[0.68rem] font-medium tracking-[0.16em] text-white uppercase backdrop-blur-md">
        {selectedName}
      </p>
      {loadingModel ? (
        <p className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85 px-3 py-1 font-serif text-sm tracking-wide">
          Açılıyor
        </p>
      ) : null}
      {error && sceneReady ? (
        <p className="absolute bottom-16 left-1/2 max-w-sm -translate-x-1/2 rounded-full bg-[#f8e8e2]/95 px-3 py-1 text-center text-sm text-[#7a3b2e]">
          {error}
        </p>
      ) : null}
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
        <SceneButton label="Sola" onClick={() => moveCamera(1, 0.35)} />
        <SceneButton label="Uzaklaş" onClick={() => moveCamera(1.15, 0)} />
        <SceneButton label="Yakınlaş" onClick={() => moveCamera(0.85, 0)} />
        <SceneButton label="Sağa" onClick={() => moveCamera(1, -0.35)} />
      </div>
    </div>
  );
}

const SofaScene = forwardRef(SofaSceneComponent);
export default SofaScene;

function SceneButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 rounded-full bg-white/90 px-3.5 text-sm font-medium tracking-wide text-[#241c16] shadow-sm ring-1 ring-[#e4d9cc] backdrop-blur-md"
    >
      {label}
    </button>
  );
}
