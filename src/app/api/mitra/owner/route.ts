import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ owner: ctx.owner });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const {
    business_name,
    whatsapp_number,
    address,
    city,
    bank_name,
    bank_account_number,
    bank_account_holder,
  } = await req.json();
  await execute(
    `UPDATE owners
     SET business_name = ?, whatsapp_number = ?, address = ?, city = ?,
         bank_name = ?, bank_account_number = ?, bank_account_holder = ?
     WHERE id = ?`,
    [
      String(business_name ?? ""),
      String(whatsapp_number ?? ""),
      String(address ?? ""),
      String(city ?? ""),
      String(bank_name ?? ""),
      String(bank_account_number ?? ""),
      String(bank_account_holder ?? ""),
      ctx.owner.id,
    ]
  );
  return NextResponse.json({ ok: true });
}
