import { NextResponse } from "next/server";
import { fetchPublishedMarketplacePropertiesRaw } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const properties = await fetchPublishedMarketplacePropertiesRaw();
  return NextResponse.json(
    { properties },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
