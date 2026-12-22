import { NextResponse } from "next/server";
import crypto from "crypto";
import { execute, query } from "@/lib/db/mysql";
import { ensureProspectsTable, normalizeWaDigits } from "@/lib/prospects";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(`demo_prospect:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi beberapa saat lagi." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const kostName = String(body?.kost_name ?? "").trim().slice(0, 180);
  const waRaw = String(body?.whatsapp_number ?? "").trim().slice(0, 40);
  const city = String(body?.city ?? "").trim().slice(0, 120);
  const roomCount = String(body?.room_count ?? "").trim().slice(0, 40);
  const extraNotes = String(body?.notes ?? "").trim().slice(0, 500);

  if (!kostName || kostName.length < 3) {
    return NextResponse.json(
      { error: "Nama kos wajib diisi (minimal 3 karakter)." },
      { status: 400 }
    );
  }

  const waDigits = normalizeWaDigits(waRaw);
  if (waDigits.length < 8) {
    return NextResponse.json(
      { error: "Nomor WhatsApp aktif wajib diisi dengan benar." },
      { status: 400 }
    );
  }

  await ensureProspectsTable();

  const existing = await query<{
    id: string;
    kost_name: string;
    whatsapp_number: string;
    notes: string;
  }>("SELECT id, kost_name, whatsapp_number, notes FROM mitra_prospects");

  const match = existing.find((p) => {
    const pWa = normalizeWaDigits(p.whatsapp_number);
    const waMatch = pWa.length >= 8 && pWa === waDigits;
    const nameMatch = p.kost_name.trim().toLowerCase() === kostName.toLowerCase();
    return waMatch || nameMatch;
  });

  const leadNote = [
    "[Permintaan Demo / Konsultasi dari Website]",
    roomCount ? `Perkiraan kamar: ${roomCount}` : "",
    extraNotes,
  ]
    .filter(Boolean)
    .join(" · ");

  if (match) {
    const updatedNotes = match.notes.includes("Permintaan Demo / Konsultasi")
      ? match.notes
      : [match.notes, leadNote].filter(Boolean).join("\n");

    await execute(
      "UPDATE mitra_prospects SET notes = ?, updated_at = NOW() WHERE id = ?",
      [updatedNotes, match.id]
    );

    return NextResponse.json({ ok: true, id: match.id, existing: true });
  }

  const id = crypto.randomUUID();
  await execute(
    `INSERT INTO mitra_prospects (id, kost_name, city, address, whatsapp_number, google_maps_url, status, notes, created_by)
     VALUES (?, ?, ?, '', ?, '', 'belum_dihubungi', ?, NULL)`,
    [id, kostName, city, waRaw, leadNote]
  );

  return NextResponse.json({ ok: true, id, existing: false }, { status: 201 });
}
