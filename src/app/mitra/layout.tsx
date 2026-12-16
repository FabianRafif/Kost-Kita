import { requireMitraOwner } from "@/lib/auth/session";
import { queryOne } from "@/lib/db/mysql";
import { MitraShell } from "@/components/mitra/mitra-shell";

export default async function MitraLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireMitraOwner();

  const [brand, unreadRow] = await Promise.all([
    queryOne<{ slug: string }>(
      "SELECT slug FROM property_brands WHERE owner_id = ? LIMIT 1",
      [ctx.owner.id]
    ),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = 0",
      [ctx.userId]
    ),
  ]);

  return (
    <MitraShell
      businessName={ctx.owner.business_name}
      brandSlug={brand?.slug}
      unreadCount={Number(unreadRow?.total ?? 0)}
    >
      {children}
    </MitraShell>
  );
}
