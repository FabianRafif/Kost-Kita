import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";
import {
  buildGoogleMapsSearchUrl,
  ensureProspectsTable,
  VALID_PROSPECT_STATUSES,
} from "@/lib/prospects";

const VALID_STATUSES = VALID_PROSPECT_STATUSES;

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureProspectsTable();
  const prospects = await query<{
    id: string;
    kost_name: string;
    city: string;
    address: string;
    whatsapp_number: string;
    google_maps_url: string;
    status: string;
    notes: string;
    created_at: string;
    updated_at: string;
  }>("SELECT * FROM mitra_prospects ORDER BY updated_at DESC, created_at DESC");

  return NextResponse.json({ prospects });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureProspectsTable();
  const body = await req.json();
  const kostName = String(body.kost_name ?? "").trim();
  if (!kostName) {
    return NextResponse.json({ error: "Nama kos wajib diisi" }, { status: 400 });
  }

  const status = VALID_STATUSES.includes(body.status) ? body.status : "belum_dihubungi";
  const id = crypto.randomUUID();

  const cityVal = String(body.city ?? "").trim();
  const addressVal = String(body.address ?? "").trim();
  const mapsUrlVal =
    String(body.google_maps_url ?? "").trim() ||
    buildGoogleMapsSearchUrl(kostName, addressVal, cityVal);

  await execute(
    `INSERT INTO mitra_prospects (id, kost_name, city, address, whatsapp_number, google_maps_url, status, notes, mitra_category, website_url, rating, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      kostName,
      cityVal,
      addressVal,
      String(body.whatsapp_number ?? "").trim(),
      mapsUrlVal,
      status,
      String(body.notes ?? "").trim(),
      String(body.mitra_category ?? "").trim().slice(0, 60),
      String(body.website_url ?? "").trim(),
      String(body.rating ?? "").trim().slice(0, 20),
      ctx.userId,
    ]
  );

  await logAuditEvent({
    actorId: ctx.userId,
    action: "CREATE_MITRA_PROSPECT",
    entityType: "mitra_prospect",
    entityId: id,
    metadata: { kostName, status },
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureProspectsTable();
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "ID prospek wajib diisi" }, { status: 400 });
  }

  if (body.status && VALID_STATUSES.includes(body.status) && Object.keys(body).length <= 2) {
    await execute("UPDATE mitra_prospects SET status = ?, updated_at = NOW() WHERE id = ?", [
      body.status,
      id,
    ]);
    return NextResponse.json({ ok: true });
  }

  const status = VALID_STATUSES.includes(body.status) ? body.status : "belum_dihubungi";
  await execute(
    `UPDATE mitra_prospects
     SET kost_name = ?, city = ?, address = ?, whatsapp_number = ?, google_maps_url = ?, status = ?, notes = ?, mitra_category = COALESCE(NULLIF(?, ''), mitra_category), updated_at = NOW()
     WHERE id = ?`,
    [
      String(body.kost_name ?? "").trim(),
      String(body.city ?? "").trim(),
      String(body.address ?? "").trim(),
      String(body.whatsapp_number ?? "").trim(),
      String(body.google_maps_url ?? "").trim(),
      status,
      String(body.notes ?? "").trim(),
      String(body.mitra_category ?? "").trim().slice(0, 60),
      id,
    ]
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureProspectsTable();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "ID prospek wajib diisi" }, { status: 400 });
  }

  await execute("DELETE FROM mitra_prospects WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
