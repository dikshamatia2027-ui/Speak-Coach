import { createFileRoute } from "@tanstack/react-router";
import { analyzeTranscript, isClearlyOffTopic } from "@/lib/ai/analyze.server";
import { GatewayError, MAX_AUDIO_BYTES, transcribeAudio } from "@/lib/ai/transcribe.server";
import { takeAiQuota } from "@/lib/ai-quota.server";
import { allowRequest, clientIp } from "@/lib/rate-limit.server";
import { FREE_WEEKLY_LIMIT } from "@/lib/speakcoach";
import { getPlan, releaseAnalysis, reserveAnalysis, userFromRequest } from "@/lib/supabase.server";

/**
 * POST multipart: audio (file), durationSec, prompt, goal.
 * Pipeline: audio → speech-to-text → AI analysis → { transcript, analysis }.
 * The API key never leaves the server.
 */
export const Route = createFileRoute("/api/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["GROQ_API_KEY"];
        if (!apiKey) return json({ error: "AI is not configured." }, 500);
        // Loose flood guard per network, so people sharing Wi-Fi are not blocked by each other.
        if (!allowRequest(`analyze:${clientIp(request)}`, 60, 60 * 60 * 1000)) {
          return json({ error: "Too many requests from this network. Please try again a bit later." }, 429);
        }
        const authed = await userFromRequest(request);
        if (!authed) return json({ error: "Please sign in to practise." }, 401);
        const { user, admin } = authed;
        // The real cap is per account and shared across servers, so a loop cannot burn the AI quota.
        if (!(await takeAiQuota(admin, user.id, "analyze"))) {
          return json({ error: "You've reached the hourly practice limit. Please try again a bit later." }, 429);
        }
        const plan = await getPlan(admin, user.id);
        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > MAX_AUDIO_BYTES + 64 * 1024) return json({ error: "Recording is too long." }, 413);

        let reservationId: string | null = null;
        let succeeded = false;
        try {
          const form = await request.formData();
          const audio = form.get("audio");
          const durationSec = Math.min(Math.max(Number(form.get("durationSec")) || 0, 1), 900);
          const prompt = String(form.get("prompt") ?? "").slice(0, 500);
          const goal = String(form.get("goal") ?? "confidence").slice(0, 40);
          if (!(audio instanceof File) || audio.size < 2048) {
            return json({ error: "We couldn't hear anything. Please record again." }, 400);
          }

          // Reserve before any AI call. Only the server can write this table.
          const reservation = await reserveAnalysis(admin, user.id, plan === "pro" ? null : FREE_WEEKLY_LIMIT);
          if (!reservation.ok) {
            return reservation.reason === "limit"
              ? json({ error: `You've used your ${FREE_WEEKLY_LIMIT} free sessions this week. Upgrade to Pro for unlimited practice.` }, 429)
              : json({ error: "We couldn't start your analysis. Please try again in a moment." }, 503);
          }
          reservationId = reservation.id;

          const transcript = await transcribeAudio(audio, apiKey, request.signal);
          if (transcript.split(/\s+/).filter(Boolean).length < 8) {
            return json({ error: "We couldn't make out enough speech. Try again a little closer to the mic." }, 422);
          }
          const fullName = String(user.user_metadata?.["full_name"] ?? "").trim();
          const speakerName = fullName.split(/\s+/)[0] ?? "";
          const analysis = await analyzeTranscript({
            transcript,
            durationSec,
            prompt,
            goal,
            apiKey,
            ...(speakerName ? { speakerName } : {}),
            signal: request.signal,
          });
          // A clearly off-topic answer is a retry, not a scored session: no numeric
          // score is shown and nothing is persisted, so the user keeps the credit.
          const relevanceMetric = analysis.metrics.find((m) => m.id === "relevance");
          if (relevanceMetric && isClearlyOffTopic(relevanceMetric.score)) {
            return json(
              {
                error:
                  "That answer didn't address the scenario. Re-read the question and try again, answering it directly.",
              },
              422,
            );
          }
          succeeded = true;
          return json({ transcript, analysis }, 200);
        } catch (err) {
          if (request.signal.aborted) return json({ error: "Cancelled" }, 499);
          if (err instanceof GatewayError) {
            const msg =
              err.status === 402
                ? "AI credits have run out. Add credits to your workspace to keep analysing."
                : err.status === 429
                  ? "The coach is busy right now. Please wait a moment and try again."
                  : err.message;
            return json({ error: msg }, err.status);
          }
          console.error(err);
          return json({ error: "Analysis failed. Please try again." }, 500);
        } finally {
          // Count only sessions that produced a report.
          if (reservationId && !succeeded) await releaseAnalysis(admin, reservationId);
        }
      },
    },
  },
});

function json(body: unknown, status: number) {
  return Response.json(body, { status });
}
