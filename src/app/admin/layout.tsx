import { requireRole } from "@/lib/auth/session";
import { queryOne } from "@/lib/db/mysql";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireRole(["super_admin", "mitra_admin"]);

  const pendingRow =
    ctx.role === "super_admin"
      ? await queryOne<{ total: number }>(
          "SELECT COUNT(*) AS total FROM payments WHERE status = 'waiting_verification'"
        )
      : null;

  return (
    <AdminShell
      pendingPaymentsCount={Number(pendingRow?.total ?? 0)}
      userRole={ctx.role}
    >
      {children}
    </AdminShell>
  );
}
