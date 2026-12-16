import { Users, MessageCircle } from "lucide-react";
import { requireMitraOwner } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { query } from "@/lib/db/mysql";
import { formatDateID, buildWhatsAppUrl } from "@/lib/utils";
import { Card, Badge } from "@/components/ui/badge";
import { EmptyState, FeatureLock } from "@/components/ui/states";

export default async function MitraPenyewaPage() {
  const ctx = await requireMitraOwner();
  const subCtx = await getMitraSubscriptionContext(ctx.owner.id);

  if (!subCtx.hasFeature("lead_management")) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Calon Penyewa</h1>
          <p className="text-sm text-zinc-500">Daftar calon penyewa yang menghubungi properti kamu.</p>
        </div>
        <FeatureLock
          featureName="Pengelolaan Calon Penyewa"
          requiredPlans="Business, Professional, dan Enterprise"
        />
      </div>
    );
  }

  const inquiries = await query<{
    id: string;
    sender_name: string;
    sender_whatsapp: string;
    message: string;
    status: string;
    created_at: string;
    property_title: string;
    room_name: string | null;
  }>(
    `SELECT i.*, p.title AS property_title, r.name AS room_name
     FROM inquiries i
     JOIN properties p ON p.id = i.property_id
     LEFT JOIN rooms r ON r.id = i.room_id
     WHERE i.owner_id = ?
     ORDER BY i.created_at DESC`,
    [ctx.owner.id]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Calon Penyewa</h1>
        <p className="text-sm text-zinc-500">Daftar ketertarikan dan pesan dari pencari kos.</p>
      </div>

      {inquiries.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="Belum ada calon penyewa"
          description="Saat pencari kos menghubungi melalui tombol WhatsApp, data mereka akan tercatat di sini."
        />
      ) : (
        <div className="space-y-3">
          {inquiries.map((inq) => (
            <Card key={inq.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-900">{inq.sender_name}</h3>
                  <Badge variant="outline">{inq.status}</Badge>
                </div>
                <p className="text-xs text-zinc-500">
                  {inq.property_title}
                  {inq.room_name ? ` · ${inq.room_name}` : ""} · {formatDateID(inq.created_at)}
                </p>
                {inq.message && <p className="text-xs text-zinc-700 pt-1">{inq.message}</p>}
              </div>
              <a
                href={buildWhatsAppUrl(
                  inq.sender_whatsapp,
                  `Halo ${inq.sender_name}, terima kasih sudah menghubungi kami.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Balas WA
              </a>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
