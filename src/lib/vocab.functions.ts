import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { wordById } from "./vocab-words";

export const checkSentence = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ wordId: z.string().max(40), sentence: z.string().min(1).max(400), token: z.string().max(4000) }).parse(d))
  .handler(async ({ data }) => {
    const { evaluateSentence, VocabAiError } = await import("./ai/vocab.server");
    const word = wordById(data.wordId);
    if (!word) return { ok: false as const, error: "Unknown word." };
    const { getPlan, userFromToken } = await import("./supabase.server");
    const authed = await userFromToken(data.token);
    if (!authed) return { ok: false as const, error: "Please sign in to continue." };
    const apiKey = process.env["GROQ_API_KEY"];
    if (!apiKey) return { ok: false as const, error: "AI is not configured." };
    const { FREE_AI_LIMITS, takePlanAiQuota } = await import("./ai-quota.server");
    const plan = await getPlan(authed.admin, authed.user.id);
    const quota = await takePlanAiQuota(authed.admin, authed.user.id, plan, "vocab");
    if (!quota.ok) {
      return {
        ok: false as const,
        error:
          quota.reason === "plan"
            ? `You've used your ${FREE_AI_LIMITS.vocabDaily.limit} free AI sentence checks for today. Upgrade to Pro for unlimited vocabulary coaching.`
            : "You've checked a lot of sentences this hour. Please take a short break and try again.",
      };
    }
    try {
      const feedback = await evaluateSentence({ word: word.word, pos: word.pos, definition: word.definition, sentence: data.sentence, apiKey });
      return { ok: true as const, feedback };
    } catch (e) {
      if (e instanceof VocabAiError) return { ok: false as const, error: e.message };
      console.error(e);
      return { ok: false as const, error: "Something went wrong. Please try again." };
    }
  });
