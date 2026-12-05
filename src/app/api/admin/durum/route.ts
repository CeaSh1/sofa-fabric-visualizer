import { NextResponse } from "next/server";
import { adminConfigured, adminSignedIn } from "@/lib/admin-session";

export async function GET() {
  return NextResponse.json({
    configured: adminConfigured(),
    signedIn: await adminSignedIn(),
  });
}
