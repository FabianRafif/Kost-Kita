import { execute, query, queryOne } from "@/lib/db/mysql";
import type { Package, PackageFeature, Subscription } from "@/types/database";
import { hasFeatureEntitlement, isSubscriptionActive } from "@/lib/domain/subscription";

export async function getMitraSubscriptionContext(ownerId: string) {
  const [subRow, roomCountRow, propCountRow] = await Promise.all([
    queryOne<Subscription & Package>(
      `SELECT s.*, p.code, p.name, p.description, p.max_rooms, p.max_properties,
              p.storage_limit_mb, p.monthly_price, p.yearly_price, p.is_active
       FROM subscriptions s
       JOIN packages p ON p.id = s.package_id
       WHERE s.owner_id = ? AND s.subscription_status = 'active'
       LIMIT 1`,
      [ownerId]
    ),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM rooms WHERE owner_id = ? AND deleted_at IS NULL",
      [ownerId]
    ),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM properties WHERE owner_id = ? AND deleted_at IS NULL",
      [ownerId]
    ),
  ]);

  let features: PackageFeature[] = [];
  if (subRow) {
    features = await query<PackageFeature>(
      "SELECT * FROM package_features WHERE package_id = ?",
      [subRow.package_id]
    );
  }

  const subscription = subRow
    ? ({
        ...subRow,
        packages: {
          id: subRow.package_id,
          code: subRow.code,
          name: subRow.name,
          description: subRow.description,
          max_rooms: subRow.max_rooms,
          max_properties: subRow.max_properties,
          storage_limit_mb: subRow.storage_limit_mb,
          monthly_price: subRow.monthly_price,
          yearly_price: subRow.yearly_price,
          is_active: Boolean(subRow.is_active),
          sort_order: 0,
          package_features: features,
        },
      } as Subscription)
    : null;

  const active = isSubscriptionActive(subscription);

  // Automatically close features & listings when 1-month trial / subscription expires
  if (subRow && !active && subRow.subscription_status === "active") {
    await Promise.all([
      execute(
        "UPDATE subscriptions SET subscription_status = 'expired', payment_status = 'expired' WHERE id = ?",
        [subRow.id]
      ),
      execute("UPDATE properties SET is_published = 0 WHERE owner_id = ?", [ownerId]),
      execute("UPDATE property_brands SET is_published = 0 WHERE owner_id = ?", [ownerId]),
    ]).catch(() => undefined);
  }

  return {
    subscription,
    isActive: active,
    roomCount: Number(roomCountRow?.total ?? 0),
    propertyCount: Number(propCountRow?.total ?? 0),
    maxRooms: active ? subscription?.packages?.max_rooms ?? 0 : 0,
    maxProperties: active ? subscription?.packages?.max_properties ?? 0 : 0,
    hasFeature: (key: string) => hasFeatureEntitlement(active ? features : [], key),
  };
}
