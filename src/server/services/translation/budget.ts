import type { UserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { AuditLogModel, SettingModel, UserModel } from "@/server/models";
import type { TranslationBudgetStatus } from "./types";

export const DEFAULT_MONTHLY_CHAR_BUDGET = 2_000_000;
const USAGE_KEY = "translationUsage";

interface StoredUsageValue {
  month?: string;
  charactersUsed?: number;
  warning80LoggedMonth?: string;
  paused100LoggedMonth?: string;
  lastUpdatedAt?: string;
}

export function getCurrentYearMonthUtc(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function computeBudgetStatus(
  month: string,
  charactersUsed: number,
  budget: number
): TranslationBudgetStatus {
  const safeBudget = Math.max(10_000, Math.floor(budget || DEFAULT_MONTHLY_CHAR_BUDGET));
  const safeUsed = Math.max(0, Math.floor(charactersUsed || 0));
  const percentUsed = Math.min(100, Math.round((safeUsed / safeBudget) * 1000) / 10);
  return {
    month,
    charactersUsed: safeUsed,
    budget: safeBudget,
    percentUsed,
    isWarning80: safeUsed >= safeBudget * 0.8,
    isPaused100: safeUsed >= safeBudget,
  };
}

async function resolveConfiguredMonthlyBudget(budgetOverride?: number): Promise<number> {
  if (typeof budgetOverride === "number" && budgetOverride > 0) {
    return budgetOverride;
  }
  const doc = await SettingModel.findOne({ key: "site" }).lean();
  const raw = (doc?.value as { translation?: { monthlyCharBudget?: number } } | undefined)
    ?.translation;
  if (typeof raw?.monthlyCharBudget === "number" && raw.monthlyCharBudget > 0) {
    return raw.monthlyCharBudget;
  }
  return DEFAULT_MONTHLY_CHAR_BUDGET;
}

export async function getTranslationUsageStatus(
  budgetOverride?: number
): Promise<TranslationBudgetStatus> {
  await connectToDatabase();
  const month = getCurrentYearMonthUtc();
  const [usageDoc, budget] = await Promise.all([
    SettingModel.findOne({ key: USAGE_KEY }).lean(),
    resolveConfiguredMonthlyBudget(budgetOverride),
  ]);

  const raw = (usageDoc?.value as StoredUsageValue | undefined) ?? {};
  const charactersUsed = raw.month === month ? Number(raw.charactersUsed || 0) : 0;
  return computeBudgetStatus(month, charactersUsed, budget);
}

export async function canConsumeTranslationBudget(
  requestedChars: number,
  budgetOverride?: number
): Promise<{ allowed: boolean; status: TranslationBudgetStatus }> {
  const status = await getTranslationUsageStatus(budgetOverride);
  if (status.isPaused100) {
    return { allowed: false, status };
  }
  if (
    requestedChars > 0 &&
    status.charactersUsed + requestedChars > status.budget &&
    status.charactersUsed > 0
  ) {
    // Allow small overshoot if under budget or block cleanly? Requirement says automatic pause at 100%.
    return { allowed: true, status };
  }
  return { allowed: true, status };
}

async function resolveAuditActor(actor?: UserDto): Promise<UserDto | null> {
  if (actor?.id) return actor;
  const admin = await UserModel.findOne({ role: "super_admin", status: "active" })
    .select("name slug email role status avatar authorTitle bio joinedAt")
    .lean();
  if (!admin) return null;
  return {
    id: admin._id.toString(),
    name: admin.name,
    slug: admin.slug,
    email: admin.email,
    role: admin.role,
    status: admin.status,
    avatar: admin.avatar,
    authorTitle: admin.authorTitle,
    bio: admin.bio,
    joinedAt: admin.joinedAt ? new Date(admin.joinedAt).toISOString() : new Date().toISOString(),
  };
}

export async function recordTranslationAuditEntry(params: {
  actor?: UserDto;
  action?: "update" | "settings";
  targetType?: "article" | "setting" | "category" | "tag" | "author";
  targetId: string;
  summary: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    const resolvedActor = await resolveAuditActor(params.actor);
    if (!resolvedActor) return;
    await AuditLogModel.create({
      actorId: resolvedActor.id,
      actorEmail: resolvedActor.email,
      action: params.action ?? "update",
      targetType: params.targetType ?? "article",
      targetId: params.targetId,
      summary: params.summary,
      meta: params.meta ?? {},
    });
  } catch {
    // Never let secondary telemetry fail translation or publishing
  }
}

export async function consumeTranslationBudget(
  characters: number,
  options?: {
    budget?: number;
    actor?: UserDto;
  }
): Promise<TranslationBudgetStatus> {
  await connectToDatabase();
  const month = getCurrentYearMonthUtc();
  const budget = await resolveConfiguredMonthlyBudget(options?.budget);
  const delta = Math.max(0, Math.floor(characters));

  const existing = await SettingModel.findOne({ key: USAGE_KEY }).lean();
  const prevRaw = (existing?.value as StoredUsageValue | undefined) ?? {};
  const isSameMonth = prevRaw.month === month;

  let nextUsed: number;
  let warningLoggedMonth = isSameMonth ? prevRaw.warning80LoggedMonth : undefined;
  let pausedLoggedMonth = isSameMonth ? prevRaw.paused100LoggedMonth : undefined;

  if (isSameMonth) {
    const updated = await SettingModel.findOneAndUpdate(
      { key: USAGE_KEY },
      {
        $inc: { "value.charactersUsed": delta },
        $set: { "value.lastUpdatedAt": new Date().toISOString() },
      },
      { returnDocument: "after", upsert: true }
    ).lean();
    nextUsed = Number((updated?.value as StoredUsageValue | undefined)?.charactersUsed ?? delta);
  } else {
    nextUsed = delta;
    await SettingModel.updateOne(
      { key: USAGE_KEY },
      {
        $set: {
          key: USAGE_KEY,
          value: {
            month,
            charactersUsed: nextUsed,
            lastUpdatedAt: new Date().toISOString(),
          },
        },
      },
      { upsert: true }
    );
  }

  const status = computeBudgetStatus(month, nextUsed, budget);

  if (status.isPaused100 && pausedLoggedMonth !== month) {
    pausedLoggedMonth = month;
    await SettingModel.updateOne(
      { key: USAGE_KEY },
      { $set: { "value.paused100LoggedMonth": month } }
    );
    await recordTranslationAuditEntry({
      actor: options?.actor,
      action: "settings",
      targetType: "setting",
      targetId: USAGE_KEY,
      summary: `Auto-translation paused: monthly budget reached (${status.charactersUsed}/${status.budget} chars for ${month})`,
      meta: { month, charactersUsed: status.charactersUsed, budget: status.budget },
    });
  } else if (status.isWarning80 && warningLoggedMonth !== month) {
    warningLoggedMonth = month;
    await SettingModel.updateOne(
      { key: USAGE_KEY },
      { $set: { "value.warning80LoggedMonth": month } }
    );
    await recordTranslationAuditEntry({
      actor: options?.actor,
      action: "settings",
      targetType: "setting",
      targetId: USAGE_KEY,
      summary: `Auto-translation warning: 80% monthly budget reached (${status.percentUsed}% for ${month})`,
      meta: { month, charactersUsed: status.charactersUsed, budget: status.budget },
    });
  }

  return status;
}
