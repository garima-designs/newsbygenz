import { AuditLogModel } from "@/server/models";
import type { UserDto } from "@/server/auth/session";

export async function recordAuditLog(params: {
  actor: UserDto;
  action:
    "create" | "update" | "delete" | "publish" | "archive" | "schedule" | "settings" | "media";
  targetType:
    | "article"
    | "category"
    | "author"
    | "tag"
    | "enquiry"
    | "media"
    | "setting"
    | "show"
    | "video"
    | "user";
  targetId: string;
  summary: string;
  meta?: Record<string, unknown>;
}) {
  try {
    await AuditLogModel.create({
      actorId: params.actor.id,
      actorEmail: params.actor.email,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      meta: params.meta ?? {},
    });
  } catch {
    // Audit write must never crash primary request if secondary telemetry glitches cleanly
  }
}
