import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const logs = await query<{
    id: string;
    actor_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string;
    metadata: string | Record<string, unknown>;
    created_at: string;
    actor_email: string | null;
    actor_name: string | null;
  }>(
    `SELECT a.*, u.email AS actor_email, p.full_name AS actor_name
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN profiles p ON p.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT 100`
  );

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      metadata: typeof l.metadata === "string" ? JSON.parse(l.metadata) : l.metadata ?? {},
    })),
  });
}
