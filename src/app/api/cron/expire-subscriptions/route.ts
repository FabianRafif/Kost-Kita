import { NextResponse } from "next/server";
import crypto from "crypto";
import { query, withTransaction } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import type { RowDataPacket } from "mysql2/promise";

async function runSubscriptionCron(req: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let expiredCount = 0;
    let reminderCount = 0;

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

    // Send H-3 and H-1 reminders for expiring active subscriptions / trials
    const now = new Date();
    const threeDaysLater = new Date(now.getTime() + 3 * 86400 * 1000);
    const expiringSubs = await query<{
      id: string;
      owner_id: string;
      end_date: string;
      payment_status: string;
      user_id: string;
    }>(
      `SELECT s.id, s.owner_id, s.end_date, s.payment_status, o.user_id
       FROM subscriptions s
       JOIN owners o ON o.id = s.owner_id
       WHERE s.subscription_status = 'active'
         AND s.end_date >= ?
         AND s.end_date <= ?`,
      [now, threeDaysLater]
    );

    const todayPrefix = now.toISOString().slice(0, 10);
    for (const s of expiringSubs) {
      const daysLeft = Math.max(
        1,
        Math.ceil((new Date(s.end_date).getTime() - now.getTime()) / 86400_000)
      );
      if (daysLeft !== 1 && daysLeft !== 3) continue;

      const title =
        daysLeft === 1
          ? "Pengingat: Masa Aktif Berakhir Besok (H-1)"
          : "Pengingat: Masa Aktif Berakhir 3 Hari Lagi (H-3)";

      const existingNotif = await query<{ id: string }>(
        "SELECT id FROM notifications WHERE user_id = ? AND title = ? AND created_at >= ? LIMIT 1",
        [s.user_id, title, todayPrefix]
      );
      if (existingNotif.length > 0) continue;

      const label = s.payment_status === "trial" ? "uji coba gratis 1 bulan" : "langganan";
      const body = `Masa ${label} kamu tinggal ${daysLeft} hari lagi. Segera pilih paket mulai Rp 79.000/bulan agar kos tetap tayang di KostKita.`;

      await withTransaction(async (conn) => {
        await conn.execute(
          "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'subscription_reminder', '/mitra/langganan')",
          [crypto.randomUUID(), s.user_id, title, body]
        );
      });
      reminderCount++;
    }

    if (expiredCount > 0 || reminderCount > 0) {
      emitRealtimeEvent("marketplace");
      emitRealtimeEvent("subscriptions");
      emitRealtimeEvent("notifications");
    }

    return NextResponse.json({ ok: true, expiredCount, reminderCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return runSubscriptionCron(req);
}

export async function POST(req: Request) {
  return runSubscriptionCron(req);
}
