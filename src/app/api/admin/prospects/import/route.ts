import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";
import {
  buildGoogleMapsSearchUrl,
  ensureProspectsTable,
  normalizeWaDigits,
  VALID_PROSPECT_STATUSES,
  type ProspectStatusValue,
} from "@/lib/prospects";

interface IncomingRow {
  kost_name?: string;
  city?: string;
  address?: string;
  whatsapp_number?: string;
  google_maps_url?: string;
  notes?: string;
  status?: string;
  mitra_category?: string;
  website_url?: string;
  rating?: string;
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensureProspectsTable();

  const body = await req.json().catch(() => null);
  const incomingRows: IncomingRow[] = Array.isArray(body?.rows) ? body.rows : [];
  if (incomingRows.length === 0) {
    return NextResponse.json(
      { error: "Tidak ada baris prospek yang dikirim." },
      { status: 400 }
    );
  }
  if (incomingRows.length > 500) {
    return NextResponse.json(
      { error: "Maksimal 500 baris per sekali import." },
      { status: 400 }
    );
  }

  const existing = await query<{
    kost_name: string;
    whatsapp_number: string;
  }>("SELECT kost_name, whatsapp_number FROM mitra_prospects");

  const existingNames = new Set(
    existing.map((e) => e.kost_name.trim().toLowerCase()).filter(Boolean)
  );
  const existingWa = new Set(
    existing
      .map((e) => normalizeWaDigits(e.whatsapp_number))
      .filter((w) => w.length >= 8)
  );

  let inserted = 0;
  let skipped = 0;

  for (const item of incomingRows) {
    const kostName = String(item.kost_name ?? "").trim().slice(0, 180);
    if (!kostName) {
      skipped += 1;
      continue;
    }

    const nameKey = kostName.toLowerCase();
    const waRaw = String(item.whatsapp_number ?? "").trim().slice(0, 40);
    const waKey = normalizeWaDigits(waRaw);
    const cityVal = String(item.city ?? "").trim().slice(0, 120);
    const addrVal = String(item.address ?? "").trim();
    const mapsVal =
      String(item.google_maps_url ?? "").trim() ||
      buildGoogleMapsSearchUrl(kostName, addrVal, cityVal);

    if (existingNames.has(nameKey) || (waKey.length >= 8 && existingWa.has(waKey))) {
      skipped += 1;
      continue;
    }

    const status: ProspectStatusValue = (
      VALID_PROSPECT_STATUSES as readonly string[]
    ).includes(String(item.status ?? ""))
      ? (item.status as ProspectStatusValue)
      : "belum_dihubungi";

    const newId = crypto.randomUUID();
    await execute(
      `INSERT INTO mitra_prospects (id, kost_name, city, address, whatsapp_number, google_maps_url, status, notes, mitra_category, website_url, rating, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId,
        kostName,
        cityVal,
        addrVal,
        waRaw,
        mapsVal,
        status,
        String(item.notes ?? "").trim(),
        String(item.mitra_category ?? "").trim().slice(0, 60),
        String(item.website_url ?? "").trim(),
        String(item.rating ?? "").trim().slice(0, 20),
        ctx.userId,
      ]
    );

    existingNames.add(nameKey);
    if (waKey.length >= 8) existingWa.add(waKey);
    inserted += 1;
  }

  await logAuditEvent({
    actorId: ctx.userId,
    action: "IMPORT_MITRA_PROSPECTS",
    entityType: "mitra_prospect",
    entityId: ctx.userId,
    metadata: { inserted, skipped, total: incomingRows.length },
  });

  return NextResponse.json({ ok: true, inserted, skipped });
}
