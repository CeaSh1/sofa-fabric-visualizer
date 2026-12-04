export function isNativeShell() {
  if (typeof window === "undefined") return false;
  const protocol = window.location.protocol;
  if (protocol === "capacitor:" || protocol === "ionic:") return true;
  const bridge = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(bridge?.isNativePlatform?.());
}

function apiBase() {
  const raw = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(raw)) return "";
  return raw;
}

export function apiUrl(path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const base = apiBase();
  return base ? `${base}${normalized}` : normalized;
}

export function nativeNeedsApiBase() {
  return isNativeShell() && !apiBase();
}
