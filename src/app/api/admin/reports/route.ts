import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const reports = await query(
    `SELECT r.*, p.title AS property_title, p.slug AS property_slug, p.is_published,
            o.business_name
     FROM property_reports r
     JOIN properties p ON p.id = r.property_id
     JOIN owners o ON o.id = p.owner_id
     ORDER BY CASE r.status WHEN 'open' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END, r.created_at DESC`
  );

  return NextResponse.json({ reports });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, status, admin_notes, hide_property, property_id } = await req.json();
  if (!id || !["open", "resolved", "dismissed"].includes(status)) {
    return NextResponse.json({ error: "Parameter tidak valid" }, { status: 400 });
  }

  await execute(
    "UPDATE property_reports SET status = ?, admin_notes = ?, resolved_by = ? WHERE id = ?",
    [status, admin_notes ?? null, ctx.userId, id]
  );

  if (hide_property && property_id) {
    await execute("UPDATE properties SET is_published = 0 WHERE id = ?", [property_id]);
  }

  await logAuditEvent({
    actorId: ctx.userId,
    action: hide_property ? "REPORT_RESOLVED_HIDE_PROPERTY" : "REPORT_UPDATED",
    entityType: "property_report",
    entityId: id,
    metadata: { status, hide_property: Boolean(hide_property) },
  });

  return NextResponse.json({ ok: true });
}
