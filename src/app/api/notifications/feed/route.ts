import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";

export interface NotificationFeedItem {
  id: string;
  title: string;
  body: string;
  url: string;
}

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ items: [] });
  }

  const items: NotificationFeedItem[] = [];

  try {
    if (ctx.owner) {
      const rows = await query<{ id: string; title: string; body: string }>(
        `SELECT id, title, body
         FROM notifications
         WHERE owner_id = ? AND is_read = 0
         ORDER BY created_at DESC
         LIMIT 5`,
        [ctx.owner.id]
      );
      for (const r of rows) {
        items.push({
          id: `notif-${r.id}`,
          title: r.title,
          body: r.body,
          url: "/mitra/notifikasi",
        });
      }
    } else {
      const [approvedBookings, repliedComplaints] = await Promise.all([
        query<{ id: string; property_title: string; room_name: string }>(
          `SELECT b.id, p.title AS property_title, r.name AS room_name
           FROM room_bookings b
           JOIN properties p ON p.id = b.property_id
           JOIN rooms r ON r.id = b.room_id
           WHERE b.user_id = ? AND b.status = 'approved'
           ORDER BY b.created_at DESC
           LIMIT 3`,
          [ctx.userId]
        ),
        query<{ id: string; title: string; mitra_reply: string }>(
          `SELECT id, title, mitra_reply
           FROM kost_complaints
           WHERE user_id = ? AND mitra_reply IS NOT NULL AND mitra_reply <> ''
           ORDER BY updated_at DESC
           LIMIT 3`,
          [ctx.userId]
        ),
      ]);

      for (const b of approvedBookings) {
        items.push({
          id: `booking-approved-${b.id}`,
          title: "Pengajuan Sewa Disetujui",
          body: `${b.property_title} (${b.room_name}) telah disetujui pemilik kos.`,
          url: "/profil",
        });
      }
      for (const c of repliedComplaints) {
        items.push({
          id: `complaint-reply-${c.id}-${c.mitra_reply.length}`,
          title: `Balasan Komplain: ${c.title}`,
          body: c.mitra_reply,
          url: "/profil",
        });
      }
    }
  } catch {
    // ignore transient query issues
  }

  return NextResponse.json({ items });
}
