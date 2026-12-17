import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bookings = await query(
    `SELECT b.*, p.title AS property_title, r.name AS room_name, o.business_name
     FROM room_bookings b
     JOIN properties p ON p.id = b.property_id
     JOIN rooms r ON r.id = b.room_id
     JOIN owners o ON o.id = b.owner_id
     ORDER BY b.start_date ASC, b.created_at DESC
     LIMIT 100`
  );

  return NextResponse.json({ bookings });
}
