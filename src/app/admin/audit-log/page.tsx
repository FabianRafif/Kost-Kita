"use client";

import * as React from "react";
import { History } from "lucide-react";
import { formatDateID } from "@/lib/utils";
import { Card, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";

interface AuditRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
  actor_email: string | null;
  actor_name: string | null;
}

export default function AdminAuditLogPage() {
  const [logs, setLogs] = React.useState<AuditRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/admin/audit-logs");
      if (!res.ok) return;
      const data = await res.json();
      setLogs(data.logs ?? []);
      setLoading(false);
    };
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Log Aktivitas &amp; Audit Trail</h1>
        <p className="text-sm text-zinc-500">
          Riwayat aksi penting Super Admin untuk keamanan dan transparansi sistem.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat riwayat aktivitas...</p>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="Belum ada log aktivitas"
          description="Setiap tindakan admin seperti suspend mitra, ubah role, atau moderasi akan tercatat di sini."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Waktu</th>
                  <th className="p-4">Admin</th>
                  <th className="p-4">Aksi</th>
                  <th className="p-4">Target</th>
                  <th className="p-4">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-4 text-zinc-500 whitespace-nowrap">
                      {formatDateID(l.created_at)}
                    </td>
                    <td className="p-4 font-medium text-zinc-900">
                      {l.actor_email ?? "Sistem"}
                    </td>
                    <td className="p-4">
                      <Badge variant="outline">{l.action}</Badge>
                    </td>
                    <td className="p-4 text-zinc-600">
                      {l.entity_type} ({l.entity_id.slice(0, 8)})
                    </td>
                    <td className="p-4 text-zinc-500 max-w-xs truncate">
                      {JSON.stringify(l.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
