import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { ensurePropertyFeatureColumns, execute, query, queryOne, withTransaction } from "@/lib/db/mysql";
import { propertySchema } from "@/lib/validation/schemas";
import { checkPropertyQuota } from "@/lib/domain/subscription";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { slugify } from "@/lib/utils";
import type { Facility, Property, PropertyImage } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await ensurePropertyFeatureColumns();

  const [props, images, facilities, subCtx] = await Promise.all([
    query<Property>(
      "SELECT * FROM properties WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC",
      [ctx.owner.id]
    ),
    query<PropertyImage>(
      "SELECT * FROM property_images WHERE owner_id = ? ORDER BY sort_order ASC",
      [ctx.owner.id]
    ),
    query<Facility>("SELECT * FROM facilities ORDER BY name ASC"),
    getMitraSubscriptionContext(ctx.owner.id),
  ]);

  return NextResponse.json({
    ownerId: ctx.owner.id,
    properties: props.map((p) => ({
      ...p,
      is_published: Boolean(p.is_published),
      is_verified: subCtx.isActive,
      video_url: p.video_url ?? null,
      property_images: images.filter((i) => i.property_id === p.id),
    })),
    facilities,
  });
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (ctx.owner.status === "suspended") {
      return NextResponse.json({ error: "Akun mitra sedang ditangguhkan" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = propertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data properti tidak valid" },
        { status: 400 }
      );
    }

    const subCtx = await getMitraSubscriptionContext(ctx.owner.id);
    if (!subCtx.isActive) {
      return NextResponse.json(
        { error: "Langganan aktif diperlukan untuk menambahkan properti." },
        { status: 403 }
      );
    }

    const quota = checkPropertyQuota(subCtx.propertyCount, subCtx.maxProperties);
    if (!quota.allowed) {
      return NextResponse.json({ error: quota.message }, { status: 403 });
    }

    const propId = crypto.randomUUID();
    const baseSlug = slugify(parsed.data.title) || "kos";
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const d = parsed.data;

    await ensurePropertyFeatureColumns();
    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO properties (
          id, owner_id, title, slug, kost_type, category_tags, description, rules,
          address, district, city, province, latitude, longitude, video_url, payment_scheme, is_published, is_verified, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)`,
        [
          propId,
          ctx.owner!.id,
          d.title,
          uniqueSlug,
          d.kost_type,
          JSON.stringify(d.category_tags),
          d.description,
          d.rules ?? "",
          d.address,
          d.district,
          d.city,
          d.province ?? "",
          d.latitude ?? null,
          d.longitude ?? null,
          d.video_url?.trim() || null,
          d.payment_scheme,
          d.is_published ? 1 : 0,
        ]
      );

      for (const fid of d.facility_ids) {
        await conn.execute(
          "INSERT INTO property_facilities (id, property_id, facility_id) VALUES (?, ?, ?)",
          [crypto.randomUUID(), propId, fid]
        );
      }

      if (Array.isArray(body.images)) {
        for (let idx = 0; idx < body.images.length; idx++) {
          const img = body.images[idx];
          await conn.execute(
            "INSERT INTO property_images (id, property_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
              crypto.randomUUID(),
              propId,
              ctx.owner!.id,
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

    emitRealtimeEvent("marketplace", { entityId: propId, ownerId: ctx.owner.id });
    const created = await queryOne<Property>("SELECT * FROM properties WHERE id = ?", [propId]);
    return NextResponse.json({ property: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await ensurePropertyFeatureColumns();
  const body = await req.json();
  const { id, is_published, video_url, latitude, longitude } = body as {
    id?: string;
    is_published?: boolean;
    video_url?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
  if (!id) return NextResponse.json({ error: "ID properti wajib diisi" }, { status: 400 });

  if (typeof is_published === "boolean") {
    await execute(
      "UPDATE properties SET is_published = ? WHERE id = ? AND owner_id = ?",
      [is_published ? 1 : 0, id, ctx.owner.id]
    );
  }
  if (video_url !== undefined) {
    await execute(
      "UPDATE properties SET video_url = ? WHERE id = ? AND owner_id = ?",
      [video_url?.trim() || null, id, ctx.owner.id]
    );
  }
  if (latitude !== undefined || longitude !== undefined) {
    await execute(
      "UPDATE properties SET latitude = ?, longitude = ? WHERE id = ? AND owner_id = ?",
      [latitude ?? null, longitude ?? null, id, ctx.owner.id]
    );
  }

  emitRealtimeEvent("marketplace", { entityId: id, ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id wajib diisi" }, { status: 400 });

  await execute(
    "UPDATE properties SET deleted_at = NOW(), is_published = 0 WHERE id = ? AND owner_id = ?",
    [id, ctx.owner.id]
  );

  emitRealtimeEvent("marketplace", { entityId: id, ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}
