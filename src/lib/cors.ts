import { NextResponse } from "next/server";

function allowedOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (url.protocol === "capacitor:" || url.protocol === "ionic:") return true;
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export function corsHeaders(request: Request) {
  const headers = new Headers();
  const origin = request.headers.get("origin");
  if (origin && allowedOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return headers;
}

export function withCors(request: Request, response: NextResponse) {
  corsHeaders(request).forEach((value, key) => response.headers.set(key, value));
  return response;
}
