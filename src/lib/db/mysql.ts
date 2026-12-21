import mysql, { type Pool as MysqlPool, type PoolConnection, type RowDataPacket } from "mysql2/promise";
import { Pool as PgPool, type PoolClient as PgPoolClient } from "pg";

declare global {
  var __mysqlPool: MysqlPool | undefined;
  var __pgPool: PgPool | undefined;
  var __propFeatureColsEnsured: Promise<void> | undefined;
  var __bookingKtpColEnsured: Promise<void> | undefined;
}

function usePostgres(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.DB_HOST || process.env.DB_NAME);
}

function getPgConnectionString(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return raw;
  // Supabase Session Pooler (port 5432) only allows ~15 clients total across all lambdas.
  // Automatically switch to Supabase Transaction Pooler (port 6543) for serverless stability.
  if (raw.includes("pooler.supabase.com:5432")) {
    return raw.replace("pooler.supabase.com:5432", "pooler.supabase.com:6543");
  }
  return raw;
}

function getPgPool(): PgPool {
  if (!global.__pgPool) {
    global.__pgPool = new PgPool({
      connectionString: getPgConnectionString(),
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
    });
  }
  return global.__pgPool;
}

/**
 * Converts MySQL `?` parameter placeholders (outside single-quoted literals)
 * into PostgreSQL `$1, $2, ...` placeholders, and strips backticks around identifiers.
 */
function toPgSql(sql: string): string {
  let out = "";
  let inSingleQuote = false;
  let paramIdx = 1;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== "\\") {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === "?" && !inSingleQuote) {
      out += `$${paramIdx++}`;
    } else if (ch === "`" && !inSingleQuote) {
      out += `"`;
    } else {
      out += ch;
    }
  }
  return out;
}

export function getPool(): MysqlPool {
  if (!global.__mysqlPool) {
    global.__mysqlPool = mysql.createPool({
      host: process.env.DB_HOST ?? "127.0.0.1",
      port: Number(process.env.DB_PORT ?? 3306),
      user: process.env.DB_USER ?? "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME ?? "kostkita_saas",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }
  return global.__mysqlPool;
}

export async function query<T = RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  if (usePostgres()) {
    const res = await getPgPool().query(toPgSql(sql), params);
    return res.rows as T[];
  }
  const pool = getPool();
  const [rows] = await pool.query(sql, params as Parameters<MysqlPool["query"]>[1]);
  return rows as T[];
}

export async function queryOne<T = RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(
  sql: string,
  params: unknown[] = []
): Promise<void> {
  if (usePostgres()) {
    await getPgPool().query(toPgSql(sql), params);
    return;
  }
  const pool = getPool();
  await pool.execute(sql, params as Parameters<MysqlPool["execute"]>[1]);
}

export interface TxConnection {
  query: <T = RowDataPacket[]>(sql: string, params?: unknown[]) => Promise<[T]>;
  execute: <T = RowDataPacket[]>(sql: string, params?: unknown[]) => Promise<[T]>;
}

export async function withTransaction<T>(
  fn: (conn: TxConnection) => Promise<T>
): Promise<T> {
  if (usePostgres()) {
    const client: PgPoolClient = await getPgPool().connect();
    try {
      await client.query("BEGIN");
      const wrapper: TxConnection = {
        query: async <R = RowDataPacket[]>(sql: string, params: unknown[] = []) => {
          const res = await client.query(toPgSql(sql), params);
          return [res.rows as unknown as R];
        },
        execute: async <R = RowDataPacket[]>(sql: string, params: unknown[] = []) => {
          const res = await client.query(toPgSql(sql), params);
          return [res.rows as unknown as R];
        },
      };
      const result = await fn(wrapper);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  const conn: PoolConnection = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const wrapper: TxConnection = {
      query: async <R = RowDataPacket[]>(sql: string, params: unknown[] = []) => {
        const [rows] = await conn.query(sql, params as Parameters<PoolConnection["query"]>[1]);
        return [rows as unknown as R];
      },
      execute: async <R = RowDataPacket[]>(sql: string, params: unknown[] = []) => {
        const [rows] = await conn.execute(sql, params as Parameters<PoolConnection["execute"]>[1]);
        return [rows as unknown as R];
      },
    };
    const result = await fn(wrapper);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function ensurePropertyFeatureColumns(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!global.__propFeatureColsEnsured) {
    global.__propFeatureColsEnsured = (async () => {
      try {
        if (usePostgres()) {
          await getPgPool().query(
            "ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_verified SMALLINT NOT NULL DEFAULT 0"
          );
          await getPgPool().query(
            "ALTER TABLE properties ADD COLUMN IF NOT EXISTS video_url TEXT NULL"
          );
          await getPgPool().query(
            "ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_demo SMALLINT NOT NULL DEFAULT 0"
          );
        } else {
          const [verifiedCols] = await getPool().query<RowDataPacket[]>(
            "SHOW COLUMNS FROM properties LIKE 'is_verified'"
          );
          if (verifiedCols.length === 0) {
            await getPool().execute(
              "ALTER TABLE properties ADD COLUMN is_verified TINYINT(1) NOT NULL DEFAULT 0"
            );
          }
          const [videoCols] = await getPool().query<RowDataPacket[]>(
            "SHOW COLUMNS FROM properties LIKE 'video_url'"
          );
          if (videoCols.length === 0) {
            await getPool().execute(
              "ALTER TABLE properties ADD COLUMN video_url VARCHAR(500) NULL"
            );
          }
          const [demoCols] = await getPool().query<RowDataPacket[]>(
            "SHOW COLUMNS FROM properties LIKE 'is_demo'"
          );
          if (demoCols.length === 0) {
            await getPool().execute(
              "ALTER TABLE properties ADD COLUMN is_demo TINYINT(1) NOT NULL DEFAULT 0"
            );
          }
        }
      } catch {
        // Reset so a transient error can retry on next request
        global.__propFeatureColsEnsured = undefined;
      }
    })();
  }
  await global.__propFeatureColsEnsured;
}

export async function ensureBookingKtpColumn(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!global.__bookingKtpColEnsured) {
    global.__bookingKtpColEnsured = (async () => {
      try {
        if (usePostgres()) {
          await getPgPool().query(
            "ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS ktp_image_url TEXT NULL"
          );
        } else {
          const [cols] = await getPool().query<RowDataPacket[]>(
            "SHOW COLUMNS FROM room_bookings LIKE 'ktp_image_url'"
          );
          if (cols.length === 0) {
            await getPool().execute(
              "ALTER TABLE room_bookings ADD COLUMN ktp_image_url TEXT NULL"
            );
          }
        }
      } catch {
        global.__bookingKtpColEnsured = undefined;
      }
    })();
  }
  await global.__bookingKtpColEnsured;
}
