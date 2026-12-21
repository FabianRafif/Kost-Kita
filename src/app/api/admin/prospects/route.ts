import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";

const VALID_STATUSES = [
  "belum_dihubungi",
  "sudah_ditawari",
  "uji_coba",
  "berlangganan",
  "ditolak",
] as const;

let tableEnsured = false;

async function ensureProspectsTable() {
  if (tableEnsured) return;
  if (process.env.DATABASE_URL) {
    await execute(`
      CREATE TABLE IF NOT EXISTS mitra_prospects (
        id UUID PRIMARY KEY,
        kost_name VARCHAR(180) NOT NULL,
        city VARCHAR(120) NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        whatsapp_number VARCHAR(40) NOT NULL DEFAULT '',
        google_maps_url TEXT NOT NULL DEFAULT '',
        status VARCHAR(30) NOT NULL DEFAULT 'belum_dihubungi',
        notes TEXT NOT NULL DEFAULT '',
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  } else {
    await execute(`
      CREATE TABLE IF NOT EXISTS mitra_prospects (
        id CHAR(36) PRIMARY KEY,
        kost_name VARCHAR(180) NOT NULL,
        city VARCHAR(120) NOT NULL DEFAULT '',
        address TEXT NOT NULL,
        whatsapp_number VARCHAR(40) NOT NULL DEFAULT '',
        google_maps_url TEXT NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'belum_dihubungi',
        notes TEXT NOT NULL,
        created_by CHAR(36) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
  }
  tableEnsured = true;
}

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

  await execute(
    `INSERT INTO mitra_prospects (id, kost_name, city, address, whatsapp_number, google_maps_url, status, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      kostName,
      String(body.city ?? "").trim(),
      String(body.address ?? "").trim(),
      String(body.whatsapp_number ?? "").trim(),
      String(body.google_maps_url ?? "").trim(),
      status,
      String(body.notes ?? "").trim(),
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
     SET kost_name = ?, city = ?, address = ?, whatsapp_number = ?, google_maps_url = ?, status = ?, notes = ?, updated_at = NOW()
     WHERE id = ?`,
    [
      String(body.kost_name ?? "").trim(),
      String(body.city ?? "").trim(),
      String(body.address ?? "").trim(),
      String(body.whatsapp_number ?? "").trim(),
      String(body.google_maps_url ?? "").trim(),
      status,
      String(body.notes ?? "").trim(),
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
