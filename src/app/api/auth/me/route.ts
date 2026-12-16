import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user: ctx });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  await execute(
    "UPDATE profiles SET full_name = ?, phone = ?, city = ? WHERE id = ?",
    [String(body.full_name ?? ""), String(body.phone ?? ""), String(body.city ?? ""), ctx.userId]
  );

  return NextResponse.json({ ok: true });
}
