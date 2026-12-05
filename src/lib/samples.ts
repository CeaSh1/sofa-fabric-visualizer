const KEY = "kumas-dukkani-numune-v1";

export type SampleRequest = {
  id: string;
  name: string;
  phone: string;
  note: string;
  fabrics: { id: string; code: string; name: string }[];
  createdAt: string;
};

export function loadSamples(): SampleRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as SampleRequest[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSample(request: SampleRequest) {
  const next = [request, ...loadSamples()].slice(0, 20);
  window.localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
