import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [paidBills, pendingSummary] = await Promise.all([
    query<{
      id: string;
      property_title: string;
      room_name: string;
      tenant_name: string;
      billing_period: string;
      amount: number;
      paid_at: string | null;
    }>(
      `SELECT b.id, p.title AS property_title, r.name AS room_name,
              b.tenant_name, b.billing_period, b.amount, b.paid_at
       FROM room_bills b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE b.owner_id = ? AND b.status = 'paid'
       ORDER BY COALESCE(b.paid_at, b.updated_at) DESC`,
      [ctx.owner.id]
    ),
    query<{ status: string; total_amount: number; total_count: number }>(
      `SELECT status, COALESCE(SUM(amount), 0) AS total_amount, COUNT(*) AS total_count
       FROM room_bills
       WHERE owner_id = ?
       GROUP BY status`,
      [ctx.owner.id]
    ),
  ]);

  return NextResponse.json({
    businessName: ctx.owner.business_name,
    paidBills: paidBills.map((b) => ({ ...b, amount: Number(b.amount) })),
    summary: pendingSummary.map((s) => ({
      status: s.status,
      total_amount: Number(s.total_amount),
      total_count: Number(s.total_count),
    })),
  });
}
