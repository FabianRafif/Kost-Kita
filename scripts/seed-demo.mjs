import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import crypto from "crypto";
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

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo12345";

async function ensureUser(conn, { email, fullName, phone, city, role }) {
  const [existing] = await conn.query("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  if (existing.length > 0) {
    const userId = existing[0].id;
    await conn.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, userId]);
    await conn.query("UPDATE user_roles SET role = ? WHERE user_id = ?", [role, userId]);
    return userId;
  }
  const userId = crypto.randomUUID();
  await conn.query("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)", [
    userId,
    email,
    hash,
  ]);
  await conn.query(
    "INSERT INTO profiles (id, full_name, email, phone, city) VALUES (?, ?, ?, ?, ?)",
    [userId, fullName, email, phone, city]
  );
  await conn.query("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)", [
    crypto.randomUUID(),
    userId,
    role,
  ]);
  return userId;
}

async function main() {
  const conn = await mysql.createConnection({
    host: env.DB_HOST || "127.0.0.1",
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "kostkita_saas",
  });

  try {
    // 1. Demo Users (super_admin, mitra, public)
    await ensureUser(conn, {
      email: "admin@kostkita.demo",
      fullName: "Super Admin Demo",
      phone: "081100000001",
      city: "Jakarta",
      role: "super_admin",
    });

    const mitraUserId = await ensureUser(conn, {
      email: "mitra@kostkita.demo",
      fullName: "Budi Santoso",
      phone: "081234567890",
      city: "Yogyakarta",
      role: "mitra",
    });

    await ensureUser(conn, {
      email: "user@kostkita.demo",
      fullName: "Siti Rahma (User Demo)",
      phone: "081399887766",
      city: "Yogyakarta",
      role: "public",
    });

    // 2. Owner record for mitra
    let ownerId;
    const [existingOwner] = await conn.query(
      "SELECT id FROM owners WHERE user_id = ? LIMIT 1",
      [mitraUserId]
    );
    if (existingOwner.length > 0) {
      ownerId = existingOwner[0].id;
      await conn.query(
        `UPDATE owners
         SET business_name = ?, whatsapp_number = ?, address = ?, city = ?,
             bank_name = ?, bank_account_number = ?, bank_account_holder = ?, status = 'active'
         WHERE id = ?`,
        [
          "Kost Melati Group",
          "6281234567890",
          "Jl. Kaliurang KM 5, Pogung",
          "Yogyakarta",
          "BCA",
          "1234567890",
          "Budi Santoso",
          ownerId,
        ]
      );
    } else {
      ownerId = crypto.randomUUID();
      await conn.query(
        `INSERT INTO owners (id, user_id, business_name, whatsapp_number, address, city, bank_name, bank_account_number, bank_account_holder, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          ownerId,
          mitraUserId,
          "Kost Melati Group",
          "6281234567890",
          "Jl. Kaliurang KM 5, Pogung",
          "Yogyakarta",
          "BCA",
          "1234567890",
          "Budi Santoso",
        ]
      );
    }

    // 3. Active Professional Subscription (allows up to 10 properties & 50 rooms)
    const [existingSub] = await conn.query(
      "SELECT id FROM subscriptions WHERE owner_id = ? AND subscription_status = 'active' LIMIT 1",
      [ownerId]
    );
    if (existingSub.length === 0) {
      await conn.query(
        `INSERT INTO subscriptions (id, owner_id, package_id, billing_cycle, start_date, end_date, subscription_status, payment_status)
         VALUES (?, ?, '10000000-0000-4000-8000-000000000003', 'yearly', NOW(), DATE_ADD(NOW(), INTERVAL 365 DAY), 'active', 'approved')`,
        [crypto.randomUUID(), ownerId]
      );
    } else {
      await conn.query(
        "UPDATE subscriptions SET package_id = '10000000-0000-4000-8000-000000000003' WHERE id = ?",
        [existingSub[0].id]
      );
    }

    // 4. Property Brand
    const [existingBrand] = await conn.query(
      "SELECT id FROM property_brands WHERE owner_id = ? LIMIT 1",
      [ownerId]
    );
    if (existingBrand.length === 0) {
      await conn.query(
        `INSERT INTO property_brands (id, owner_id, slug, brand_name, tagline, description, primary_color, whatsapp_number, address, city, is_published)
         VALUES (?, ?, 'kost-melati-demo', 'Kost Melati Group', 'Hunian Nyaman & Strategis Dekat Kampus', 'Jaringan kos bersih, aman, Wi-Fi kencang, dan akses mudah ke kampus serta pusat kuliner.', '#18181B', '6281234567890', 'Jl. Kaliurang KM 5, Pogung', 'Yogyakarta', 1)`,
        [crypto.randomUUID(), ownerId]
      );
    }

    // 5. Properties & Rooms (idempotent by slug)
    const demoProps = [
      {
        slug: "kost-melati-pogung-demo",
        title: "Kost Melati Putri - Pogung",
        kost_type: "putri",
        district: "Mlati",
        city: "Yogyakarta",
        address: "Jl. Kaliurang KM 5, Pogung Baru Blok C-12",
        description: "Kos putri strategis 5 menit dari UGM, lingkungan tenang, keamanan CCTV 24 jam, dan dapur bersama.",
        rooms: [
          {
            name: "Kamar 101",
            room_type: "Deluxe AC",
            monthly_price: 1500000,
            qr_token: "demo-kamar-101-melati",
            is_available: 0,
            bill: {
              tenant_name: "Nadia Putri",
              tenant_whatsapp: "6281222333444",
              billing_period: "Desember 2026",
              amount: 1500000,
              due_date: "2026-12-20",
              status: "unpaid",
            },
          },
          {
            name: "Kamar 102",
            room_type: "Deluxe AC",
            monthly_price: 1500000,
            qr_token: "demo-kamar-102-melati",
            is_available: 0,
            bill: {
              tenant_name: "Ayu Lestari",
              tenant_whatsapp: "6281555666777",
              billing_period: "Desember 2026",
              amount: 1500000,
              due_date: "2026-12-20",
              status: "paid",
            },
          },
        ],
      },
      {
        slug: "kost-melati-gejayan-demo",
        title: "Kost Melati Eksklusif - Gejayan",
        kost_type: "eksklusif",
        district: "Depok",
        city: "Sleman",
        address: "Jl. Affandi (Gejayan) No. 88",
        description: "Kos eksklusif dekat UNY dan Atma Jaya, kamar luas dengan kamar mandi dalam, water heater, dan parkir luas.",
        rooms: [
          {
            name: "Kamar 201",
            room_type: "VIP Suite",
            monthly_price: 2200000,
            qr_token: "demo-kamar-201-gejayan",
            is_available: 0,
            bill: {
              tenant_name: "Raka Pratama",
              tenant_whatsapp: "6281777888999",
              billing_period: "Desember 2026",
              amount: 2200000,
              due_date: "2026-12-25",
              status: "waiting_confirmation",
            },
          },
          {
            name: "Kamar 202",
            room_type: "Standard AC",
            monthly_price: 1350000,
            qr_token: "demo-kamar-202-gejayan",
            is_available: 1,
            bill: {
              tenant_name: "Penghuni Baru",
              tenant_whatsapp: "6281999000111",
              billing_period: "Desember 2026",
              amount: 1350000,
              due_date: "2026-12-28",
              status: "unpaid",
            },
          },
        ],
      },
      {
        slug: "kost-melati-seturan-demo",
        title: "Kost Melati Putra - Seturan",
        kost_type: "putra",
        district: "Depok",
        city: "Sleman",
        address: "Jl. Seturan Raya No. 45",
        description: "Kos putra nyaman dekat UPN, Atma Jaya, dan YKPN. Parkir motor luas, Wi-Fi 100 Mbps, dan dapur bersama.",
        rooms: [
          {
            name: "Kamar 301",
            room_type: "Standard AC",
            monthly_price: 1250000,
            qr_token: "demo-kamar-301-seturan",
            is_available: 1,
            bill: {
              tenant_name: "Dimas Saputra",
              tenant_whatsapp: "6281333444555",
              billing_period: "Desember 2026",
              amount: 1250000,
              due_date: "2026-12-26",
              status: "unpaid",
            },
          },
        ],
      },
      {
        slug: "kost-melati-jakal-demo",
        title: "Kost Melati Campur - Jakal KM 7",
        kost_type: "campur",
        district: "Ngaglik",
        city: "Yogyakarta",
        address: "Jl. Kaliurang KM 7, Kayen",
        description: "Kos campur tenang dan bersih dengan akses 24 jam, kamar mandi dalam, AC, dan area kerja bersama.",
        rooms: [
          {
            name: "Kamar 401",
            room_type: "Deluxe AC",
            monthly_price: 1650000,
            qr_token: "demo-kamar-401-jakal",
            is_available: 1,
            bill: {
              tenant_name: "Fajar Nugroho",
              tenant_whatsapp: "6281444555666",
              billing_period: "Desember 2026",
              amount: 1650000,
              due_date: "2026-12-27",
              status: "paid",
            },
          },
        ],
      },
    ];

    for (const prop of demoProps) {
      let propId;
      const [existingProp] = await conn.query("SELECT id FROM properties WHERE slug = ? LIMIT 1", [
        prop.slug,
      ]);
      if (existingProp.length > 0) {
        propId = existingProp[0].id;
      } else {
        propId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO properties (id, owner_id, title, slug, kost_type, category_tags, description, rules, address, district, city, province, payment_scheme, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DI Yogyakarta', 'bulanan', 1)`,
          [
            propId,
            ownerId,
            prop.title,
            prop.slug,
            prop.kost_type,
            JSON.stringify(["Dekat Kampus", "Wi-Fi Kencang"]),
            prop.description,
            "Jam malam 23.00 WIB. Dilarang merokok di dalam kamar.",
            prop.address,
            prop.district,
            prop.city,
          ]
        );
      }

      const [existingImg] = await conn.query(
        "SELECT id FROM property_images WHERE property_id = ? LIMIT 1",
        [propId]
      );
      if (existingImg.length === 0) {
        await conn.query(
          `INSERT INTO property_images (id, property_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order)
           VALUES (?, ?, ?, '/images/hero-kost.jpg', 'images/hero-kost.jpg', 0, 1, 0)`,
          [crypto.randomUUID(), propId, ownerId]
        );
      }

      for (const rm of prop.rooms) {
        let roomId;
        const [existingRoom] = await conn.query(
          "SELECT id FROM rooms WHERE qr_token = ? LIMIT 1",
          [rm.qr_token]
        );
        if (existingRoom.length > 0) {
          roomId = existingRoom[0].id;
        } else {
          roomId = crypto.randomUUID();
          await conn.query(
            `INSERT INTO rooms (id, property_id, owner_id, name, room_type, monthly_price, yearly_price, size_sqm, bathroom_type, is_available, description, qr_token)
             VALUES (?, ?, ?, ?, ?, ?, ?, '3x4 m', 'dalam', ?, ?, ?)`,
            [
              roomId,
              propId,
              ownerId,
              rm.name,
              rm.room_type,
              rm.monthly_price,
              rm.monthly_price * 11,
              rm.is_available,
              `${rm.room_type} lengkap dengan kasur, lemari, meja belajar, AC, dan kamar mandi dalam.`,
              rm.qr_token,
            ]
          );
        }

        const [existingBill] = await conn.query(
          "SELECT id FROM room_bills WHERE room_id = ? AND billing_period = ? LIMIT 1",
          [roomId, rm.bill.billing_period]
        );
        if (existingBill.length === 0) {
          await conn.query(
            `INSERT INTO room_bills (id, room_id, owner_id, tenant_name, tenant_whatsapp, billing_period, amount, due_date, status, paid_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              crypto.randomUUID(),
              roomId,
              ownerId,
              rm.bill.tenant_name,
              rm.bill.tenant_whatsapp,
              rm.bill.billing_period,
              rm.bill.amount,
              rm.bill.due_date,
              rm.bill.status,
              rm.bill.status === "paid" ? new Date() : null,
            ]
          );
        }
      }
    }

    console.log("Demo accounts and sample data seeded successfully!");
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
