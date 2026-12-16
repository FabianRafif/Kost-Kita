import { BarChart3, Eye, MessageCircle } from "lucide-react";
import { requireMitraOwner } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { query } from "@/lib/db/mysql";
import { Card } from "@/components/ui/badge";
import { FeatureLock } from "@/components/ui/states";

export default async function MitraStatistikPage() {
  const ctx = await requireMitraOwner();
  const subCtx = await getMitraSubscriptionContext(ctx.owner.id);

  if (!subCtx.hasFeature("visitor_stats")) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Statistik Pengunjung</h1>
          <p className="text-sm text-zinc-500">Pantau performa kunjungan dan konversi WhatsApp.</p>
        </div>
        <FeatureLock
          featureName="Statistik Lanjutan"
          requiredPlans="Business, Professional, dan Enterprise"
        />
      </div>
    );
  }

  const properties = await query<{
    id: string;
    title: string;
    view_count: number;
    whatsapp_clicks: number;
  }>(
    "SELECT id, title, view_count, whatsapp_clicks FROM properties WHERE owner_id = ? AND deleted_at IS NULL",
    [ctx.owner.id]
  );

  const hasAdvanced = subCtx.hasFeature("advanced_analytics");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Statistik & Performa</h1>
        <p className="text-sm text-zinc-500">Data pengunjung properti dan klik WhatsApp.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {properties.map((p) => {
          const conversion =
            p.view_count > 0 ? ((p.whatsapp_clicks / p.view_count) * 100).toFixed(1) : "0.0";
          return (
            <Card key={p.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-zinc-900">{p.title}</h3>
                <BarChart3 className="h-4 w-4 text-zinc-400" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="rounded-2xl bg-zinc-50 p-3">
                  <Eye className="mx-auto h-4 w-4 text-zinc-500" />
                  <p className="mt-1 text-lg font-bold text-zinc-900">{p.view_count}</p>
                  <p className="text-[11px] text-zinc-500">Kunjungan</p>
                </div>
                <div className="rounded-2xl bg-zinc-50 p-3">
                  <MessageCircle className="mx-auto h-4 w-4 text-zinc-500" />
                  <p className="mt-1 text-lg font-bold text-zinc-900">{p.whatsapp_clicks}</p>
                  <p className="text-[11px] text-zinc-500">Klik WA</p>
                </div>
                <div className="rounded-2xl bg-zinc-50 p-3">
                  <p className="mt-5 text-lg font-bold text-zinc-900">{conversion}%</p>
                  <p className="text-[11px] text-zinc-500">Konversi</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {!hasAdvanced && (
        <FeatureLock
          featureName="Statistik Lanjutan"
          requiredPlans="Professional dan Enterprise"
        />
      )}
    </div>
  );
}
