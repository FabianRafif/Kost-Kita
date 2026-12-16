import { NextResponse } from "next/server";
import { getPublishedMarketplaceProperties } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const properties = await getPublishedMarketplaceProperties();
  return NextResponse.json({ properties });
}
