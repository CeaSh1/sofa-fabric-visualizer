const KEY = "kumas-dukkani-favori-v1";

export function loadFavorites() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function saveFavorites(ids: string[]) {
  window.localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 80)));
}

export function toggleFavorite(ids: string[], id: string) {
  const next = ids.includes(id) ? ids.filter((item) => item !== id) : [id, ...ids];
  saveFavorites(next);
  return next;
}
