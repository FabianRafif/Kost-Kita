import { requireRole } from "@/lib/auth/session";
import { queryOne } from "@/lib/db/mysql";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole(["super_admin"]);

  const pendingRow = await queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM payments WHERE status = 'waiting_verification'"
  );

  return (
    <AdminShell pendingPaymentsCount={Number(pendingRow?.total ?? 0)}>
      {children}
    </AdminShell>
  );
}
