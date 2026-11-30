import type { SupabaseClient } from "@supabase/supabase-js";
import { allowRequest } from "@/lib/rate-limit.server";

/** Per-user hourly flood caps on AI calls. */
export const AI_LIMITS = {
  analyze: 15,
  scenario: 10,
  vocab: 40,
} as const;
export type AiKind = keyof typeof AI_LIMITS;

/** Tighter caps for free accounts so unmonitored usage cannot run up AI bills. */
export const FREE_AI_LIMITS = {
  vocabDaily: { kind: "vocab:daily", limit: 15, windowSeconds: 24 * 60 * 60 },
  scenarioWeekly: { kind: "scenario:weekly", limit: 3, windowSeconds: 7 * 24 * 60 * 60 },
} as const;

const WINDOW_SECONDS = 60 * 60;

async function checkQuota(
  admin: SupabaseClient,
  userId: string,
  kind: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const { data, error } = await admin.rpc("take_ai_quota", {
    p_user_id: userId,
    p_kind: kind,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error || typeof data !== "boolean") {
    console.error(`[ai-quota] Falling back to in-memory limit for ${kind}:`, error?.message ?? "unexpected reply");
    return allowRequest(`${kind}:user:${userId}`, limit, windowSeconds * 1000);
  }
  return data;
}

/**
 * True if this user may make one more AI call of this kind, and counts it.
 * The count lives in Supabase (take_ai_quota), so it holds across server instances.
 * If the database call fails (for example the SQL has not been run yet), it falls back
 * to a per-instance in-memory count for the same user, so the app keeps working.
 */
export async function takeAiQuota(admin: SupabaseClient, userId: string, kind: AiKind): Promise<boolean> {
  return checkQuota(admin, userId, kind, AI_LIMITS[kind], WINDOW_SECONDS);
}

/**
 * Plan-aware quota check for AI features that do not go through reserveAnalysis.
 * Checks the hourly flood guard first, then enforces a daily/weekly cap for free users.
 */
export async function takePlanAiQuota(
  admin: SupabaseClient,
  userId: string,
  plan: "free" | "pro",
  kind: "vocab" | "scenario",
): Promise<{ ok: true } | { ok: false; reason: "hourly" | "plan" }> {
  const hourlyOk = await takeAiQuota(admin, userId, kind);
  if (!hourlyOk) return { ok: false, reason: "hourly" };

  if (plan === "pro") return { ok: true };

  const cap = kind === "vocab" ? FREE_AI_LIMITS.vocabDaily : FREE_AI_LIMITS.scenarioWeekly;
  const planOk = await checkQuota(admin, userId, cap.kind, cap.limit, cap.windowSeconds);
  return planOk ? { ok: true } : { ok: false, reason: "plan" };
}
