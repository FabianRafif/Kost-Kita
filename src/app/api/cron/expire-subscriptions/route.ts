import { NextResponse } from "next/server";
import crypto from "crypto";
import { withTransaction } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import type { RowDataPacket } from "mysql2/promise";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let expiredCount = 0;

    await withTransaction(async (conn) => {
      const [subs] = await conn.query<RowDataPacket[]>(
        "SELECT id, owner_id, package_id FROM subscriptions WHERE subscription_status = 'active' AND end_date < NOW() FOR UPDATE"
      );

      for (const sub of subs) {
        await conn.execute(
          "UPDATE subscriptions SET subscription_status = 'expired', payment_status = 'expired' WHERE id = ?",
          [sub.id]
        );
        await conn.execute("UPDATE properties SET is_published = 0 WHERE owner_id = ?", [
          sub.owner_id,
        ]);
        await conn.execute("UPDATE property_brands SET is_published = 0 WHERE owner_id = ?", [
          sub.owner_id,
        ]);

        await conn.execute(
          "INSERT INTO subscription_history (id, subscription_id, owner_id, previous_package_id, new_package_id, action, notes) VALUES (?, ?, ?, ?, ?, 'expired', 'Langganan berakhir otomatis')",
          [crypto.randomUUID(), sub.id, sub.owner_id, sub.package_id, sub.package_id]
        );

        const [ownerRows] = await conn.query<RowDataPacket[]>(
          "SELECT user_id FROM owners WHERE id = ? LIMIT 1",
          [sub.owner_id]
        );
        if (ownerRows[0]?.user_id) {
          await conn.execute(
            "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, 'Langganan Berakhir', 'Masa aktif langganan kamu telah berakhir. Properti disembunyikan sementara hingga perpanjangan disetujui.', 'subscription_expired', '/mitra/langganan')",
            [crypto.randomUUID(), ownerRows[0].user_id]
          );
        }
        expiredCount++;
      }
    });

    if (expiredCount > 0) {
      emitRealtimeEvent("marketplace");
      emitRealtimeEvent("subscriptions");
    }

    return NextResponse.json({ ok: true, expiredCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
