import { NextResponse } from "next/server";
import { getAdminUsername } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET() {
  const username = await getAdminUsername();
  return NextResponse.json({
    ok: true,
    admin: Boolean(username),
    username: username || null,
  });
}
