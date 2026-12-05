import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "kumas_yonetici";

function password() {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

function stamp(value: string) {
  return createHmac("sha256", "kumas-dukkani-yonetici").update(value).digest();
}

export function adminConfigured() {
  return password().length >= 8;
}

export function passwordMatches(input: string) {
  const stored = password();
  if (stored.length < 8) return false;
  const left = stamp(input);
  const right = stamp(stored);
  return timingSafeEqual(left, right);
}

function sessionValue() {
  return createHmac("sha256", password()).update("oturum-v1").digest("hex");
}

export async function openAdminSession() {
  const jar = await cookies();
  jar.set(COOKIE, sessionValue(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function closeAdminSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function adminSignedIn() {
  if (!adminConfigured()) return false;
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value ?? "";
  const expected = sessionValue();
  if (value.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}
