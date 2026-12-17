import mysql from "mysql2/promise";
import { Client } from "pg";
import fs from "fs";
import path from "path";

const envPath = path.join(process.cwd(), ".env.local");
const env = Object.fromEntries(
  fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [
      l.slice(0, l.indexOf("=")).trim(),
      l.slice(l.indexOf("=") + 1).trim().replace(/^['"]|['"]$/g, ""),
    ])
);

// Foreign-key safe order
const TABLE_ORDER = [
  "users",
  "profiles",
  "user_roles",
  "owners",
  "packages",
  "package_features",
  "subscriptions",
  "subscription_history",
  "payments",
  "payment_verifications",
  "property_brands",
  "properties",
  "rooms",
  "room_images",
  "property_images",
  "facilities",
  "property_facilities",
  "room_facilities",
  "favorites",
  "reviews",
  "inquiries",
  "notifications",
  "platform_settings",
  "banners",
  "audit_logs",
  "room_bills",
  "room_bookings",
  "active_tenants",
  "property_reports",
];

const JSON_COLUMNS = new Set(["category_tags", "setting_value", "metadata"]);

async function main() {
  const my = await mysql.createConnection({
    host: env.DB_HOST || "127.0.0.1",
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "kostkita_saas",
  });

  const pg = new Client({
    connectionString: env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await pg.connect();

  try {
    for (const table of TABLE_ORDER) {
      const [rows] = await my.query(`SELECT * FROM \`${table}\``);
      if (rows.length === 0) {
        console.log(`${table}: 0 rows (skipped)`);
        continue;
      }

      const cols = Object.keys(rows[0]);
      const colList = cols.map((c) => `"${c}"`).join(", ");
      const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
      const sql = `INSERT INTO "${table}" (${colList}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`;

      let inserted = 0;
      for (const row of rows) {
        const values = cols.map((c) => {
          const val = row[c];
          if (val === undefined) return null;
          if (JSON_COLUMNS.has(c) && val !== null) {
            return typeof val === "string" ? val : JSON.stringify(val);
          }
          return val;
        });
        const res = await pg.query(sql, values);
        inserted += res.rowCount ?? 0;
      }
      console.log(`${table}: ${rows.length} MySQL -> ${inserted} inserted in Supabase`);
    }
    console.log("Full migration from MySQL to Supabase complete!");
  } finally {
    await my.end();
    await pg.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
