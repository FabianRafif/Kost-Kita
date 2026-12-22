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
    id: string;
    kost_name: string;
    city: string;
    address: string;
    whatsapp_number: string;
    google_maps_url: string;
  }>("SELECT id, kost_name, city, address, whatsapp_number, google_maps_url FROM mitra_prospects");

  const existingByName = new Map(
    existing.map((e) => [e.kost_name.trim().toLowerCase(), e])
  );
  const existingByWa = new Map(
    existing
      .map((e) => [normalizeWaDigits(e.whatsapp_number), e] as const)
      .filter(([w]) => w.length >= 8)
  );

  let inserted = 0;
  let updated = 0;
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

    const matched =
      existingByName.get(nameKey) ??
      (waKey.length >= 8 ? existingByWa.get(waKey) : undefined);

    if (matched) {
      const nextWa = matched.whatsapp_number.trim() || waRaw;
      const nextCity = matched.city.trim() || cityVal;
      const nextAddr = matched.address.trim() || addrVal;
      const nextMaps = matched.google_maps_url.trim() || mapsVal;

      const changed =
        nextWa !== matched.whatsapp_number ||
        nextCity !== matched.city ||
        nextAddr !== matched.address ||
        nextMaps !== matched.google_maps_url;

      if (changed) {
        await execute(
          `UPDATE mitra_prospects
           SET whatsapp_number = ?, city = ?, address = ?, google_maps_url = ?, updated_at = NOW()
           WHERE id = ?`,
          [nextWa, nextCity, nextAddr, nextMaps, matched.id]
        );
        matched.whatsapp_number = nextWa;
        matched.city = nextCity;
        matched.address = nextAddr;
        matched.google_maps_url = nextMaps;
        if (waKey.length >= 8) existingByWa.set(waKey, matched);
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    const status: ProspectStatusValue = (
      VALID_PROSPECT_STATUSES as readonly string[]
    ).includes(String(item.status ?? ""))
      ? (item.status as ProspectStatusValue)
      : "belum_dihubungi";

    const newId = crypto.randomUUID();
    await execute(
      `INSERT INTO mitra_prospects (id, kost_name, city, address, whatsapp_number, google_maps_url, status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId,
        kostName,
        cityVal,
        addrVal,
        waRaw,
        mapsVal,
        status,
        String(item.notes ?? "").trim(),
        ctx.userId,
      ]
    );

    const createdRow = {
      id: newId,
      kost_name: kostName,
      city: cityVal,
      address: addrVal,
      whatsapp_number: waRaw,
      google_maps_url: mapsVal,
    };
    existingByName.set(nameKey, createdRow);
    if (waKey.length >= 8) existingByWa.set(waKey, createdRow);
    inserted += 1;
  }

  await logAuditEvent({
    actorId: ctx.userId,
    action: "IMPORT_MITRA_PROSPECTS",
    entityType: "mitra_prospect",
    entityId: ctx.userId,
    metadata: { inserted, updated, skipped, total: incomingRows.length },
  });

  return NextResponse.json({ ok: true, inserted, updated, skipped });
}
