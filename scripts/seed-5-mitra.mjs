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
    const [ur] = await conn.query("SELECT id FROM user_roles WHERE user_id = ? LIMIT 1", [userId]);
    if (ur.length > 0) {
      await conn.query("UPDATE user_roles SET role = ? WHERE user_id = ?", [role, userId]);
    } else {
      await conn.query("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)", [
        crypto.randomUUID(),
        userId,
        role,
      ]);
    }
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

const DEMO_USERS = [
  {
    email: "user1@kostkita.demo",
    fullName: "Siti Rahma",
    phone: "081311112222",
    city: "Yogyakarta",
    role: "public",
  },
  {
    email: "user2@kostkita.demo",
    fullName: "Dimas Pratama",
    phone: "081322223333",
    city: "Bandung",
    role: "public",
  },
  {
    email: "user3@kostkita.demo",
    fullName: "Nadia Kusuma",
    phone: "081333334444",
    city: "Jakarta Selatan",
    role: "public",
  },
];

const DEMO_MITRAS = [
  {
    email: "mitra1@kostkita.demo",
    fullName: "Rendra Wijaya",
    phone: "081210001001",
    businessName: "Kost Mawar Residence",
    brandSlug: "kost-mawar-residence",
    city: "Yogyakarta",
    district: "Mlati",
    address: "Jl. Kaliurang KM 5,5 No. 18",
    bankName: "BCA",
    bankAcc: "1100223344",
    packageId: "10000000-0000-4000-8000-000000000004", // Enterprise
    packagePrice: 3990000,
    prop: {
      slug: "kost-mawar-residence-ugm",
      title: "Kost Mawar Residence - Dekat UGM",
      kostType: "eksklusif",
      img: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
      rooms: [
        {
          name: "Kamar Mawar 101",
          type: "VIP Suite",
          price: 2100000,
          qr: "demo-mawar-res-101",
          avail: 0,
          img: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
          tenant: "Fajar Nugroho",
          billStatus: "paid",
        },
        {
          name: "Kamar Mawar 102",
          type: "Deluxe AC",
          price: 1650000,
          qr: "demo-mawar-res-102",
          avail: 1,
          img: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
          tenant: "Penghuni Baru",
          billStatus: "unpaid",
        },
      ],
    },
  },
  {
    email: "mitra2@kostkita.demo",
    fullName: "Hendra Kusuma",
    phone: "081220002002",
    businessName: "Kost Melati Asri",
    brandSlug: "kost-melati-asri",
    city: "Sleman",
    district: "Depok",
    address: "Jl. Seturan Raya No. 22",
    bankName: "Mandiri",
    bankAcc: "137000998877",
    packageId: "10000000-0000-4000-8000-000000000003", // Professional
    packagePrice: 2290000,
    prop: {
      slug: "kost-melati-asri-seturan",
      title: "Kost Melati Asri - Seturan",
      kostType: "putri",
      img: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80",
      rooms: [
        {
          name: "Kamar Melati A1",
          type: "Deluxe AC",
          price: 1500000,
          qr: "demo-melati-asri-a1",
          avail: 0,
          img: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
          tenant: "Alya Putri",
          billStatus: "waiting_confirmation",
        },
        {
          name: "Kamar Melati A2",
          type: "Standard AC",
          price: 1300000,
          qr: "demo-melati-asri-a2",
          avail: 1,
          img: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80",
          tenant: "Rina Kartika",
          billStatus: "unpaid",
        },
      ],
    },
  },
  {
    email: "mitra3@kostkita.demo",
    fullName: "Dewi Anggraini",
    phone: "081230003003",
    businessName: "Kost Anggrek Dago",
    brandSlug: "kost-anggrek-dago",
    city: "Bandung",
    district: "Coblong",
    address: "Jl. Ir. H. Juanda No. 104, Dago",
    bankName: "BRI",
    bankAcc: "002101004455",
    packageId: "10000000-0000-4000-8000-000000000002", // Business
    packagePrice: 1490000,
    prop: {
      slug: "kost-anggrek-dago-itb",
      title: "Kost Anggrek Eksklusif - Dago ITB",
      kostType: "campur",
      img: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80",
      rooms: [
        {
          name: "Kamar Anggrek 201",
          type: "Executive",
          price: 2350000,
          qr: "demo-anggrek-dago-201",
          avail: 0,
          img: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
          tenant: "Kevin Pratama",
          billStatus: "paid",
        },
        {
          name: "Kamar Anggrek 202",
          type: "Deluxe",
          price: 1850000,
          qr: "demo-anggrek-dago-202",
          avail: 1,
          img: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
          tenant: "Tari Lestari",
          billStatus: "unpaid",
        },
      ],
    },
  },
  {
    email: "mitra4@kostkita.demo",
    fullName: "Bagus Santoso",
    phone: "081240004004",
    businessName: "Kost Cempaka Senopati",
    brandSlug: "kost-cempaka-jaksel",
    city: "Jakarta Selatan",
    district: "Kebayoran Baru",
    address: "Jl. Cempaka Raya No. 7",
    bankName: "BNI",
    bankAcc: "0889911223",
    packageId: "10000000-0000-4000-8000-000000000002", // Business
    packagePrice: 1490000,
    prop: {
      slug: "kost-cempaka-kebayoran-jaksel",
      title: "Kost Cempaka Putra - Kebayoran",
      kostType: "putra",
      img: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80",
      rooms: [
        {
          name: "Kamar Cempaka 301",
          type: "Suite AC",
          price: 2600000,
          qr: "demo-cempaka-301",
          avail: 0,
          img: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
          tenant: "Arif Hidayat",
          billStatus: "unpaid",
        },
        {
          name: "Kamar Cempaka 302",
          type: "Standard AC",
          price: 1950000,
          qr: "demo-cempaka-302",
          avail: 1,
          img: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80",
          tenant: "Bima Sakti",
          billStatus: "paid",
        },
      ],
    },
  },
  {
    email: "mitra5@kostkita.demo",
    fullName: "Ratna Sari",
    phone: "081250005005",
    businessName: "Kost Kenanga Gubeng",
    brandSlug: "kost-kenanga-surabaya",
    city: "Surabaya",
    district: "Gubeng",
    address: "Jl. Dharmawangsa No. 31",
    bankName: "BCA",
    bankAcc: "5544332211",
    packageId: "10000000-0000-4000-8000-000000000001", // Starter
    packagePrice: 790000,
    prop: {
      slug: "kost-kenanga-putri-gubeng",
      title: "Kost Kenanga Putri - Gubeng UNAIR",
      kostType: "putri",
      img: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
      rooms: [
        {
          name: "Kamar Kenanga 01",
          type: "Standard AC",
          price: 1200000,
          qr: "demo-kenanga-01",
          avail: 0,
          img: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
          tenant: "Maya Wulandari",
          billStatus: "paid",
        },
        {
          name: "Kamar Kenanga 02",
          type: "Standard AC",
          price: 1200000,
          qr: "demo-kenanga-02",
          avail: 1,
          img: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
          tenant: "Lia Amalia",
          billStatus: "unpaid",
        },
      ],
    },
  },
];

async function main() {
  const conn = await mysql.createConnection({
    host: env.DB_HOST || "127.0.0.1",
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "kostkita_saas",
  });

  try {
    const userIds = [];
    for (const u of DEMO_USERS) {
      const id = await ensureUser(conn, u);
      userIds.push({ ...u, id });
    }

    for (let i = 0; i < DEMO_MITRAS.length; i++) {
      const m = DEMO_MITRAS[i];
      const userId = await ensureUser(conn, {
        email: m.email,
        fullName: m.fullName,
        phone: m.phone,
        city: m.city,
        role: "mitra",
      });

      // Owner
      let ownerId;
      const [exOwner] = await conn.query("SELECT id FROM owners WHERE user_id = ? LIMIT 1", [userId]);
      if (exOwner.length > 0) {
        ownerId = exOwner[0].id;
        await conn.query(
          "UPDATE owners SET business_name = ?, whatsapp_number = ?, address = ?, city = ?, bank_name = ?, bank_account_number = ?, bank_account_holder = ?, status = 'active' WHERE id = ?",
          [m.businessName, `62${m.phone.slice(1)}`, m.address, m.city, m.bankName, m.bankAcc, m.fullName, ownerId]
        );
      } else {
        ownerId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO owners (id, user_id, business_name, whatsapp_number, address, city, bank_name, bank_account_number, bank_account_holder, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
          [ownerId, userId, m.businessName, `62${m.phone.slice(1)}`, m.address, m.city, m.bankName, m.bankAcc, m.fullName]
        );
      }

      // Subscription
      let subId;
      const [exSub] = await conn.query(
        "SELECT id FROM subscriptions WHERE owner_id = ? AND subscription_status = 'active' LIMIT 1",
        [ownerId]
      );
      if (exSub.length > 0) {
        subId = exSub[0].id;
      } else {
        subId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO subscriptions (id, owner_id, package_id, billing_cycle, start_date, end_date, subscription_status, payment_status)
           VALUES (?, ?, ?, 'yearly', NOW(), DATE_ADD(NOW(), INTERVAL 365 DAY), 'active', 'approved')`,
          [subId, ownerId, m.packageId]
        );
      }

      // Payment record (for Super Admin revenue stats)
      const [exPay] = await conn.query("SELECT id FROM payments WHERE owner_id = ? LIMIT 1", [ownerId]);
      if (exPay.length === 0) {
        await conn.query(
          `INSERT INTO payments (id, owner_id, subscription_id, package_id, billing_cycle, invoice_number, amount, payment_method, status, expires_at)
           VALUES (?, ?, ?, ?, 'yearly', ?, ?, 'qris_manual', 'approved', DATE_ADD(NOW(), INTERVAL 7 DAY))`,
          [crypto.randomUUID(), ownerId, subId, m.packageId, `INV-M${i + 1}-${Date.now().toString().slice(-5)}`, m.packagePrice]
        );
      }

      // Brand
      const [exBrand] = await conn.query("SELECT id FROM property_brands WHERE owner_id = ? LIMIT 1", [ownerId]);
      if (exBrand.length === 0) {
        await conn.query(
          `INSERT INTO property_brands (id, owner_id, slug, brand_name, tagline, description, primary_color, whatsapp_number, address, city, is_published)
           VALUES (?, ?, ?, ?, 'Hunian Nyaman & Strategis', 'Kos modern bersih, aman, dan pembayaran tagihan QR per kamar.', '#0F5BFF', ?, ?, ?, 1)`,
          [crypto.randomUUID(), ownerId, m.brandSlug, m.businessName, `62${m.phone.slice(1)}`, m.address, m.city]
        );
      }

      // Property
      let propId;
      const [exProp] = await conn.query("SELECT id FROM properties WHERE slug = ? LIMIT 1", [m.prop.slug]);
      if (exProp.length > 0) {
        propId = exProp[0].id;
      } else {
        propId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO properties (id, owner_id, title, slug, kost_type, category_tags, description, rules, address, district, city, province, payment_scheme, view_count, whatsapp_clicks, avg_rating, review_count, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'Jam bertamu s.d. 22.00 WIB.', ?, ?, ?, '', 'bulanan', ?, ?, 4.85, 10, 1)`,
          [
            propId,
            ownerId,
            m.prop.title,
            m.prop.slug,
            m.prop.kostType,
            JSON.stringify(["Dekat Kampus", "Wi-Fi Kencang"]),
            `${m.prop.title} dengan fasilitas lengkap, bersih, dan akses mudah.`,
            m.address,
            m.district,
            m.city,
            120 + i * 45,
            10 + i * 4,
          ]
        );
      }

      const [exPImg] = await conn.query("SELECT id FROM property_images WHERE property_id = ? LIMIT 1", [propId]);
      if (exPImg.length === 0) {
        await conn.query(
          "INSERT INTO property_images (id, property_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, '', 0, 1, 0)",
          [crypto.randomUUID(), propId, ownerId, m.prop.img]
        );
      }

      // Rooms, Active Tenants, Bills & Bookings
      let firstRoomId = null;
      for (const rm of m.prop.rooms) {
        let roomId;
        const [exRm] = await conn.query("SELECT id FROM rooms WHERE qr_token = ? LIMIT 1", [rm.qr]);
        if (exRm.length > 0) {
          roomId = exRm[0].id;
        } else {
          roomId = crypto.randomUUID();
          await conn.query(
            `INSERT INTO rooms (id, property_id, owner_id, name, room_type, monthly_price, yearly_price, size_sqm, bathroom_type, is_available, description, qr_token)
             VALUES (?, ?, ?, ?, ?, ?, ?, '3x4 m', 'dalam', ?, ?, ?)`,
            [roomId, propId, ownerId, rm.name, rm.type, rm.price, rm.price * 11, rm.avail, `${rm.type} lengkap dengan AC, kasur, lemari, dan kamar mandi dalam.`, rm.qr]
          );
        }
        if (!firstRoomId) firstRoomId = roomId;

        const [exRImg] = await conn.query("SELECT id FROM room_images WHERE room_id = ? LIMIT 1", [roomId]);
        if (exRImg.length === 0) {
          await conn.query(
            "INSERT INTO room_images (id, room_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, '', 0, 1, 0)",
            [crypto.randomUUID(), roomId, ownerId, rm.img]
          );
        }

        const [exBill] = await conn.query(
          "SELECT id FROM room_bills WHERE room_id = ? AND billing_period = 'Desember 2026' LIMIT 1",
          [roomId]
        );
        if (exBill.length === 0) {
          await conn.query(
            `INSERT INTO room_bills (id, room_id, owner_id, tenant_name, tenant_whatsapp, billing_period, amount, due_date, status, paid_at)
             VALUES (?, ?, ?, ?, '628123456789', 'Desember 2026', ?, '2026-12-25', ?, ?)`,
            [crypto.randomUUID(), roomId, ownerId, rm.tenant, rm.price, rm.billStatus, rm.billStatus === "paid" ? new Date() : null]
          );
        }

        if (rm.avail === 0) {
          const [exTen] = await conn.query("SELECT id FROM active_tenants WHERE room_id = ? AND status = 'active' LIMIT 1", [roomId]);
          if (exTen.length === 0) {
            await conn.query(
              `INSERT INTO active_tenants (id, owner_id, property_id, room_id, tenant_name, tenant_whatsapp, check_in_date, next_due_date, monthly_rent, status)
               VALUES (?, ?, ?, ?, ?, '628123456789', '2026-11-25', '2026-12-25', ?, 'active')`,
              [crypto.randomUUID(), ownerId, propId, roomId, rm.tenant, rm.price]
            );
          }
        }
      }

      // 1 Sample Booking from one of the demo users
      const demoUser = userIds[i % userIds.length];
      const [exBk] = await conn.query("SELECT id FROM room_bookings WHERE owner_id = ? LIMIT 1", [ownerId]);
      if (exBk.length === 0 && firstRoomId && demoUser) {
        await conn.query(
          `INSERT INTO room_bookings (id, property_id, room_id, owner_id, user_id, applicant_name, applicant_whatsapp, start_date, duration_type, duration_count, notes, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'bulanan', 2, 'Booking demo untuk pengecekan sistem.', 'pending')`,
          [
            crypto.randomUUID(),
            propId,
            firstRoomId,
            ownerId,
            demoUser.id,
            demoUser.fullName,
            `62${demoUser.phone.slice(1)}`,
            `2026-12-${20 + i}`,
          ]
        );
      }
    }

    console.log("Seeded 3 demo users + 5 demo mitra accounts with full kost data!");
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error("ERR:", e.message);
  process.exit(1);
});
