import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import {
  ensurePropertyFeatureColumns,
  query,
  queryOne,
  withTransaction,
} from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { slugify } from "@/lib/utils";
import type { Facility, Property, PropertyImage, Room, RoomImage } from "@/types/database";

async function syncPropertyRoomStats(propertyId: string) {
  await withTransaction(async (conn) => {
    const [rooms] = await conn.query<Room[]>(
      "SELECT monthly_price, is_available FROM rooms WHERE property_id = ? AND deleted_at IS NULL",
      [propertyId]
    );
    const totalRooms = rooms.length;
    const availableRooms = rooms.filter((r) => Boolean(r.is_available)).length;
    const prices = rooms.map((r) => Number(r.monthly_price)).filter((n) => n > 0);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;

    await conn.execute(
      "UPDATE properties SET total_rooms = ?, available_rooms = ?, min_price = ? WHERE id = ?",
      [totalRooms, availableRooms, minPrice, propertyId]
    );
  });
}

export async function GET(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePropertyFeatureColumns();
  const { searchParams } = new URL(req.url);
  const ownerId = searchParams.get("owner_id")?.trim() || "";

  const [owners, facilities] = await Promise.all([
    query<{
      id: string;
      user_id: string;
      business_name: string;
      whatsapp_number: string;
      address: string;
      city: string;
      status: string;
      full_name: string;
      email: string;
    }>(
      `SELECT o.id, o.user_id, o.business_name, o.whatsapp_number, o.address, o.city, o.status,
              p.full_name, p.email
       FROM owners o
       JOIN profiles p ON p.id = o.user_id
       ORDER BY o.business_name ASC`
    ),
    query<Facility>("SELECT * FROM facilities ORDER BY category ASC, name ASC"),
  ]);

  const targetOwnerId = ownerId || owners[0]?.id || "";
  if (!targetOwnerId) {
    return NextResponse.json({ owners, facilities, properties: [] });
  }

  const [props, propImages, propFacs, rooms] = await Promise.all([
    query<Property>(
      "SELECT * FROM properties WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC",
      [targetOwnerId]
    ),
    query<PropertyImage>(
      "SELECT * FROM property_images WHERE owner_id = ? ORDER BY sort_order ASC",
      [targetOwnerId]
    ),
    query<{ property_id: string; facility_id: string }>(
      `SELECT pf.property_id, pf.facility_id
       FROM property_facilities pf
       JOIN properties p ON p.id = pf.property_id
       WHERE p.owner_id = ? AND p.deleted_at IS NULL`,
      [targetOwnerId]
    ),
    query<Room>(
      "SELECT * FROM rooms WHERE owner_id = ? AND deleted_at IS NULL ORDER BY monthly_price ASC",
      [targetOwnerId]
    ),
  ]);

  const roomImages =
    rooms.length > 0
      ? await query<RoomImage>(
          "SELECT * FROM room_images WHERE owner_id = ? ORDER BY sort_order ASC",
          [targetOwnerId]
        )
      : [];

  return NextResponse.json({
    owners,
    facilities,
    selectedOwnerId: targetOwnerId,
    properties: props.map((p) => ({
      ...p,
      is_published: Boolean(p.is_published),
      is_verified: Boolean(p.is_verified),
      property_images: propImages.filter((i) => i.property_id === p.id),
      facility_ids: propFacs.filter((f) => f.property_id === p.id).map((f) => f.facility_id),
      rooms: rooms
        .filter((r) => r.property_id === p.id)
        .map((r) => ({
          ...r,
          is_available: Boolean(r.is_available),
          room_images: roomImages.filter((ri) => ri.room_id === r.id),
        })),
    })),
  });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await ensurePropertyFeatureColumns();
    const body = await req.json();

    if (body.action === "create_room") {
      const propertyId = String(body.property_id ?? "");
      const prop = await queryOne<{ id: string; owner_id: string }>(
        "SELECT id, owner_id FROM properties WHERE id = ? AND deleted_at IS NULL LIMIT 1",
        [propertyId]
      );
      if (!prop) {
        return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
      }

      const name = String(body.name ?? "").trim();
      const monthlyPrice = Number(body.monthly_price ?? 0);
      if (!name || monthlyPrice <= 0) {
        return NextResponse.json({ error: "Nama kamar dan harga bulanan wajib diisi" }, { status: 400 });
      }

      const roomId = crypto.randomUUID();
      await withTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO rooms (id, property_id, owner_id, name, room_type, monthly_price, yearly_price, size_sqm, bathroom_type, is_available, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            roomId,
            prop.id,
            prop.owner_id,
            name,
            String(body.room_type ?? "Standard"),
            monthlyPrice,
            body.yearly_price ? Number(body.yearly_price) : null,
            String(body.size_sqm ?? "3x3"),
            body.bathroom_type === "dalam" ? "dalam" : "luar",
            body.is_available === false ? 0 : 1,
            String(body.description ?? ""),
          ]
        );

        if (Array.isArray(body.images)) {
          for (let idx = 0; idx < body.images.length; idx++) {
            const img = body.images[idx];
            await conn.execute(
              "INSERT INTO room_images (id, room_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
              [
                crypto.randomUUID(),
                roomId,
                prop.owner_id,
                img.image_url,
                img.storage_path ?? "",
                img.file_size_bytes ?? 0,
                img.is_primary ? 1 : 0,
                img.sort_order ?? idx,
              ]
            );
          }
        }
      });

      await syncPropertyRoomStats(prop.id);
      await logAuditEvent({
        actorId: ctx.userId,
        action: "FACILITATE_CREATE_ROOM",
        entityType: "room",
        entityId: roomId,
        metadata: { propertyId: prop.id, ownerId: prop.owner_id, name },
      });

      revalidatePath("/");
      revalidatePath("/kos/[slug]", "page");
      return NextResponse.json({ ok: true, id: roomId }, { status: 201 });
    }

    // Create property for selected mitra
    const ownerId = String(body.owner_id ?? "");
    const owner = await queryOne<{ id: string }>("SELECT id FROM owners WHERE id = ? LIMIT 1", [ownerId]);
    if (!owner) {
      return NextResponse.json({ error: "Mitra tidak ditemukan" }, { status: 404 });
    }

    const title = String(body.title ?? "").trim();
    const address = String(body.address ?? "").trim();
    const district = String(body.district ?? "").trim();
    const city = String(body.city ?? "").trim();
    if (!title || !address || !city) {
      return NextResponse.json({ error: "Nama kos, alamat, dan kota wajib diisi" }, { status: 400 });
    }

    const propId = crypto.randomUUID();
    const uniqueSlug = `${slugify(title) || "kos"}-${Math.random().toString(36).slice(2, 6)}`;
    const facilityIds: string[] = Array.isArray(body.facility_ids) ? body.facility_ids : [];
    const images = Array.isArray(body.images) ? body.images : [];

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO properties (
          id, owner_id, title, slug, kost_type, category_tags, description, rules,
          address, district, city, province, latitude, longitude, payment_scheme, is_published, is_verified, is_demo
        ) VALUES (?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)`,
        [
          propId,
          ownerId,
          title,
          uniqueSlug,
          ["putra", "putri", "campur", "eksklusif"].includes(body.kost_type) ? body.kost_type : "campur",
          String(body.description ?? ""),
          String(body.rules ?? ""),
          address,
          district,
          city,
          String(body.province ?? ""),
          body.latitude ? Number(body.latitude) : null,
          body.longitude ? Number(body.longitude) : null,
          ["bulanan", "tahunan", "keduanya"].includes(body.payment_scheme) ? body.payment_scheme : "bulanan",
          body.is_published === false ? 0 : 1,
        ]
      );

      for (const fid of facilityIds) {
        await conn.execute(
          "INSERT INTO property_facilities (id, property_id, facility_id) VALUES (?, ?, ?)",
          [crypto.randomUUID(), propId, fid]
        );
      }

      for (let idx = 0; idx < images.length; idx++) {
        const img = images[idx];
        await conn.execute(
          "INSERT INTO property_images (id, property_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [
            crypto.randomUUID(),
            propId,
            ownerId,
            img.image_url,
            img.storage_path ?? "",
            img.file_size_bytes ?? 0,
            img.is_primary ? 1 : 0,
            img.sort_order ?? idx,
          ]
        );
      }
    });

    await logAuditEvent({
      actorId: ctx.userId,
      action: "FACILITATE_CREATE_PROPERTY",
      entityType: "property",
      entityId: propId,
      metadata: { ownerId, title, city },
    });

    emitRealtimeEvent("marketplace", { entityId: propId, ownerId });
    revalidatePath("/");
    return NextResponse.json({ ok: true, id: propId }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan data";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await ensurePropertyFeatureColumns();
    const body = await req.json();

    if (body.action === "update_room") {
      const roomId = String(body.id ?? "");
      const room = await queryOne<{ id: string; property_id: string; owner_id: string }>(
        "SELECT id, property_id, owner_id FROM rooms WHERE id = ? AND deleted_at IS NULL LIMIT 1",
        [roomId]
      );
      if (!room) {
        return NextResponse.json({ error: "Kamar tidak ditemukan" }, { status: 404 });
      }

      await withTransaction(async (conn) => {
        await conn.execute(
          `UPDATE rooms
           SET name = ?, room_type = ?, monthly_price = ?, yearly_price = ?,
               size_sqm = ?, bathroom_type = ?, is_available = ?, description = ?
           WHERE id = ?`,
          [
            String(body.name ?? "").trim(),
            String(body.room_type ?? "Standard"),
            Number(body.monthly_price ?? 0),
            body.yearly_price ? Number(body.yearly_price) : null,
            String(body.size_sqm ?? "3x3"),
            body.bathroom_type === "dalam" ? "dalam" : "luar",
            body.is_available === false ? 0 : 1,
            String(body.description ?? ""),
            room.id,
          ]
        );

        if (Array.isArray(body.images)) {
          await conn.execute("DELETE FROM room_images WHERE room_id = ?", [room.id]);
          for (let idx = 0; idx < body.images.length; idx++) {
            const img = body.images[idx];
            await conn.execute(
              "INSERT INTO room_images (id, room_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
              [
                crypto.randomUUID(),
                room.id,
                room.owner_id,
                img.image_url,
                img.storage_path ?? "",
                img.file_size_bytes ?? 0,
                img.is_primary ? 1 : 0,
                img.sort_order ?? idx,
              ]
            );
          }
        }
      });

      await syncPropertyRoomStats(room.property_id);
      await logAuditEvent({
        actorId: ctx.userId,
        action: "FACILITATE_UPDATE_ROOM",
        entityType: "room",
        entityId: room.id,
        metadata: { propertyId: room.property_id },
      });

      revalidatePath("/");
      revalidatePath("/kos/[slug]", "page");
      return NextResponse.json({ ok: true });
    }

    // Update property
    const propertyId = String(body.id ?? "");
    const prop = await queryOne<{ id: string; owner_id: string }>(
      "SELECT id, owner_id FROM properties WHERE id = ? AND deleted_at IS NULL LIMIT 1",
      [propertyId]
    );
    if (!prop) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    const facilityIds: string[] = Array.isArray(body.facility_ids) ? body.facility_ids : [];
    const images = Array.isArray(body.images) ? body.images : null;

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE properties
         SET title = ?, kost_type = ?, description = ?, rules = ?,
             address = ?, district = ?, city = ?, province = ?,
             latitude = ?, longitude = ?, payment_scheme = ?, is_published = ?
         WHERE id = ?`,
        [
          String(body.title ?? "").trim(),
          ["putra", "putri", "campur", "eksklusif"].includes(body.kost_type) ? body.kost_type : "campur",
          String(body.description ?? ""),
          String(body.rules ?? ""),
          String(body.address ?? "").trim(),
          String(body.district ?? "").trim(),
          String(body.city ?? "").trim(),
          String(body.province ?? "").trim(),
          body.latitude !== "" && body.latitude !== null && body.latitude !== undefined
            ? Number(body.latitude)
            : null,
          body.longitude !== "" && body.longitude !== null && body.longitude !== undefined
            ? Number(body.longitude)
            : null,
          ["bulanan", "tahunan", "keduanya"].includes(body.payment_scheme) ? body.payment_scheme : "bulanan",
          body.is_published === false ? 0 : 1,
          prop.id,
        ]
      );

      await conn.execute("DELETE FROM property_facilities WHERE property_id = ?", [prop.id]);
      for (const fid of facilityIds) {
        await conn.execute(
          "INSERT INTO property_facilities (id, property_id, facility_id) VALUES (?, ?, ?)",
          [crypto.randomUUID(), prop.id, fid]
        );
      }

      if (images) {
        await conn.execute("DELETE FROM property_images WHERE property_id = ?", [prop.id]);
        for (let idx = 0; idx < images.length; idx++) {
          const img = images[idx];
          await conn.execute(
            "INSERT INTO property_images (id, property_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
              crypto.randomUUID(),
              prop.id,
              prop.owner_id,
              img.image_url,
              img.storage_path ?? "",
              img.file_size_bytes ?? 0,
              img.is_primary ? 1 : 0,
              img.sort_order ?? idx,
            ]
          );
        }
      }
    });

    await logAuditEvent({
      actorId: ctx.userId,
      action: "FACILITATE_UPDATE_PROPERTY",
      entityType: "property",
      entityId: prop.id,
      metadata: { ownerId: prop.owner_id, title: body.title },
    });

    emitRealtimeEvent("marketplace", { entityId: prop.id, ownerId: prop.owner_id });
    revalidatePath("/");
    revalidatePath("/kos/[slug]", "page");
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui properti";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
