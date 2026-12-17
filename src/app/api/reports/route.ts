import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute } from "@/lib/db/mysql";

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    const body = await req.json();
    const propertyId = String(body.property_id ?? "");
    const reason = String(body.reason ?? "").trim();
    const details = String(body.details ?? "").trim();
    const reporterName = String(body.reporter_name ?? ctx?.profile?.full_name ?? "Pengunjung").trim();
    const reporterContact = String(body.reporter_contact ?? ctx?.profile?.email ?? "").trim();

    if (!propertyId || !reason) {
      return NextResponse.json(
        { error: "Properti dan alasan laporan wajib diisi." },
        { status: 400 }
      );
    }

    await execute(
      `INSERT INTO property_reports (id, property_id, reporter_user_id, reporter_name, reporter_contact, reason, details, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
      [
        crypto.randomUUID(),
        propertyId,
        ctx?.userId ?? null,
        reporterName,
        reporterContact,
        reason,
        details,
      ]
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim laporan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
