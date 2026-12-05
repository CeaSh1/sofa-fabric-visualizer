import { NextResponse } from "next/server";
import { adminConfigured, closeAdminSession, openAdminSession, passwordMatches } from "@/lib/admin-session";

export async function POST(request: Request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { error: "Sunucuda ADMIN_PASSWORD yok veya 8 karakterden kısa." },
      { status: 503 },
    );
  }
  const body = (await request.json().catch(() => null)) as { password?: string } | null;
  if (!passwordMatches(String(body?.password || ""))) {
    return NextResponse.json({ error: "Şifre uyuşmadı." }, { status: 401 });
  }
  await openAdminSession();
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await closeAdminSession();
  return NextResponse.json({ ok: true });
}
