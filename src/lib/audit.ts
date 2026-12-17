import crypto from "crypto";
import { execute } from "@/lib/db/mysql";

export async function logAuditEvent(params: {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await execute(
      `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        params.actorId,
        params.action,
        params.entityType,
        params.entityId,
        JSON.stringify(params.metadata ?? {}),
      ]
    );
  } catch {
    // Non-blocking audit log
  }
}
