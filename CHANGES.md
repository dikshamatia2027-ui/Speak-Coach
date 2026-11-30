# SpeakCoach — shared change log

Two people work on this repo with different AI tools: **Saprabh** (Claude Code) and **Diksha** (Antigravity).
This file is how we tell each other what changed. Read it before you start; add to it before you push.

## Rules (for both humans and AI tools)

**Before starting work**
1. `git fetch origin` and compare your branch with `origin/main` (`git log --oneline HEAD..origin/main`).
2. Read the newest entries below, plus any commits on `main` that have no entry yet.
3. If `main` has moved, merge it into your branch first (`git merge origin/main`). Never rebase or force-push: Lovable syncs `main`.

**When you push a change**
1. Add an entry at the top of the **Log** (newest first) in the same commit or pull request.
2. Say who, which branch or PR, what changed and why, which files, and anything the other person must do
   (run SQL, set an env var, redeploy, re-test something).
3. Never paste keys, passwords or user data here. Name the variable, not its value.

**Entry template**

```
### YYYY-MM-DD — Short title (Name, AI tool)
Branch/PR: ... | Status: merged / open / pushed to main
- What changed and why
- Files: ...
- Action needed: ... (or "none")
```

---

## Log

### 2026-11-29 — Product Hunt prep: vocab TTS fix, free-tier AI caps, landing & legal polish (Diksha, Antigravity)
Branch/PR: `fix/first-time-practice-flow` | Status: open (uncommitted)
- Fixed low/broken vocabulary pronunciation in `src/routes/vocabulary.tsx`: explicitly set `volume = 1`, `pitch = 1`, `rate = 0.95`, added English voice selection (`Google US English`, `Samantha`, `Microsoft Aria/Jenny`, etc. with `voiceschanged` refresh), added a 60ms delay after `cancel()` to avoid Chrome/Safari clipping, and added speaking state feedback on the button.
- Added plan-aware free-tier AI limits (`takePlanAiQuota` in `src/lib/ai-quota.server.ts`): free users are now capped at 15 AI vocab sentence checks/day (`vocab:daily`) and 3 custom scenarios/week (`scenario:weekly`) using the existing `take_ai_quota` RPC, while Pro users keep only the hourly flood guards.
- Replaced the `"Sarina"` fallback display name in `src/components/app-shell.tsx` with `"Speaker"`.
- Product Hunt & legal polish: updated `src/routes/index.tsx` pricing copy to be global-friendly (`Simple pricing`, `~$3.50/mo USD` note), aligned hero metric wording, added maker attribution in the footer, and updated `src/routes/privacy.tsx` and `src/routes/terms.tsx` to disclose Groq AI processing, Google Analytics, Microsoft Clarity, and a no-refund policy.
- Files: `src/routes/vocabulary.tsx`, `src/lib/ai-quota.server.ts`, `src/lib/ai-quota.server.test.ts`, `src/lib/vocab.functions.ts`, `src/routes/api/generate-scenario.ts`, `src/components/app-shell.tsx`, `src/routes/index.tsx`, `src/routes/privacy.tsx`, `src/routes/terms.tsx`, `CHANGES.md`
- Action needed: none (uses existing `take_ai_quota` RPC).

### 2026-11-21 — Reject clearly off-topic answers as a retry (Diksha, Antigravity)
Branch/PR: `fix/first-time-practice-flow` | Status: open (uncommitted)
- Silence (audio < 2 KB) and unusable transcripts (< 8 words) already returned a retry with no score and no saved session; clearly off-topic answers did not — they were scored and persisted. Added `isClearlyOffTopic` (relevance <= 20, matching the "off topic" band in the scoring prompt) and the API now returns 422 with a retry message before persisting, releasing the session reservation. A short but relevant answer is still scored (and capped by word count).
- Confirmed the onboarding name field placeholder is already "Your name".
- Files: `src/lib/ai/analyze.server.ts`, `src/routes/api/analyze.ts`, `src/lib/ai/analyze.server.test.ts`, `CHANGES.md`
- Action needed: none. Tests: 48 passing (up from 44).

### 2026-11-21 — Search visibility: SEO, AEO and GEO pass (Diksha, Antigravity)
Branch/PR: `fix/first-time-practice-flow` | Status: open (uncommitted)
- Why: `site:speakcoach.live` returned nothing, so the site was not indexable and answer engines had no facts to cite. Added one metadata source of truth, `src/lib/seo.ts`, which builds the canonical URL, Open Graph/Twitter card, robots directive and JSON-LD (Organization, WebSite, SoftwareApplication, FAQPage) for every public page. Each page now emits exactly one title, description, canonical and robots tag.
- Homepage now names the category in its title, description and H1 ("AI public speaking coach", "practise public speaking out loud") and ends with a six-question FAQ that is mirrored in FAQPage structured data for AI Overviews, ChatGPT and Perplexity. The FAQ is linked from the header nav and footer.
- New static assets: `public/og-image.png` (1200×630 social card), `public/llms.txt` (product facts and canonical links for AI answer engines), rewritten `public/robots.txt` (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot, Google-Extended allowed; signed-in app screens disallowed) and expanded `public/sitemap.xml` with lastmod for home, `/upgrade`, `/privacy` and `/terms`.
- Signed-in screens (dashboard, practice, results, history, progress, settings, onboarding, reading, vocabulary, checkout success) now send `noindex, nofollow` so private, thin pages stay out of the index.
- Also repaired the practice control bar JSX that broke the re-record button, and made analysis abort after 120 seconds with a retryable message; a session is only saved after a successful analysis, so a failed attempt no longer costs a credit.
- Files: `src/lib/seo.ts` (new), `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/privacy.tsx`, `src/routes/terms.tsx`, `src/routes/upgrade.tsx`, `src/routes/practice.tsx`, the app route heads, `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, `public/og-image.png`, `CHANGES.md`
- Action needed: after this deploys, verify the domain in Google Search Console and Bing Webmaster Tools, submit `https://speakcoach.live/sitemap.xml`, and request indexing for `/`. No on-page change can force indexing of a new domain: verification, sitemap submission and a few external links (Product Hunt, LinkedIn, directories) are still required, and first indexing usually takes days to weeks.

### 2026-11-21 — Launch pricing, homepage polish and first-practice handoff (Diksha, Antigravity)
Branch/PR: `fix/first-time-practice-flow` | Status: open (uncommitted)
- Pricing now sells only the offer the backend can fulfil: monthly SpeakCoach Pro. The paid CTA on the homepage carries `offer=pro-monthly` into `/upgrade`, which survives email/Google sign-in, shows ₹299 INR per month, and only then calls the existing authenticated `/api/checkout`. `/api/checkout` rejects any other offer, and the Dodo webhook is unchanged.
- Hid the ₹99 Interview Prep pack and the ₹1,499 six-month Pro (homepage, upgrade modal and terms) because neither has its own Dodo product, checkout mapping or entitlement. Restore the pack only after adding a one-time product plus a `payment.succeeded` grant of 10 sessions; restore the six-month plan only after its Dodo product ID is included in `DODO_PAYMENTS_EXTRA_PRO_PRODUCT_IDS` and checkout can select it.
- Homepage: scenario timing copy no longer promises sixty seconds (recording limit unchanged), the secondary hero CTA is “See a sample report” linking to `#preview`, and the sample report keeps its “Sample data” label with a mobile-safe layout.
- First practice: the onboarding finish button saves setup and opens a free goal-matched scenario (or the scenario picker), without racing the dashboard redirect. Practice restores the chosen prompt from the URL.
- Files: `src/routes/index.tsx`, `src/routes/upgrade.tsx`, `src/lib/offers.ts`, `src/routes/api/checkout.ts`, `src/components/pro-upgrade-modal.tsx`, `src/components/login-panel.tsx`, `src/lib/auth.tsx`, `src/routes/terms.tsx`, `src/routes/onboarding.tsx`, `src/routes/practice.tsx`, `src/routes/dashboard.tsx`, `src/routeTree.gen.ts`, `CHANGES.md`
- Action needed: manually confirm the configured Dodo monthly product is ₹299 INR billed every month (the code cannot read the Dodo dashboard); after merging, run the checkout checklist in the PR notes with Dodo test mode.

### 2026-11-17 — Shared change log (Saprabh, Claude Code)
Branch/PR: `docs/shared-changelog` | Status: open
- Added this file, plus `CLAUDE.md` and a section in `AGENTS.md` so both AI tools read it and keep it updated.
- Action needed: none.

### 2026-11-17 — Skip onboarding for signed-in users, fix one-letter names (Diksha, Antigravity)
Commit `b5af246` | Status: pushed to `main`
- Signed-in users with sessions (or `onboarded: true`) are sent from `/onboarding` to `/dashboard`.
- Onboarding pre-fills the name (account name → saved name longer than 1 letter → name from email) and skips the name step if one is known.
- Landing page buttons go to `/dashboard` when signed in, `/onboarding` when not.
- `auth.tsx` ignores one-letter saved names (the "Welcome back, h" bug).
- Files: `src/routes/onboarding.tsx`, `src/routes/index.tsx`, `src/lib/auth.tsx`
- Action needed: none.
- Note from Saprabh's review: onboarding still accepts a one-letter `full_name` from account metadata (only the stored profile name is checked for length).

### 2026-11-16 — Scientific speech metrics for Pro (Diksha, Antigravity)
Commit `6b4efd3` | Status: pushed to `main`
- New `computeProDiagnostics` (pause-to-speech ratio, lexical density, cadence variance, hedging phrases) added to each analysis; shown on the results page for Pro.
- Upgrade modal benefit list rewritten to match.
- Files: `src/lib/speakcoach.ts`, `src/lib/ai/analyze.server.ts`, `src/routes/results.$sessionId.tsx`, `src/components/pro-upgrade-modal.tsx`
- Action needed: none.
- Note from Saprabh's review: the diagnostics are sent to free users too and only hidden in the page, so a free user could read them from the network response.

### 2026-11-15 — Per-user AI limits (Saprabh, Claude Code)
Branch/PR: `fix/per-user-ai-limits` (PR #3) | Status: open, SQL already run on production Supabase
- Vocabulary sentence check had no limit: now 40 per hour per account.
- Custom scenarios and practice analysis were limited per network in server memory (blocked shared Wi-Fi, reset on restart): now 10 and 15 per hour per account, counted in Supabase.
- Per-network limits kept only as a loose flood guard (40 and 60 per hour).
- Falls back to an in-memory per-account count if the database function is missing.
- Files: `src/lib/ai-quota.server.ts` (+ test), `src/lib/vocab.functions.ts`, `src/routes/api/analyze.ts`, `src/routes/api/generate-scenario.ts`, `supabase-schema.sql`
- Database: new table `ai_usage` and function `take_ai_quota` (already created on production).
- Action needed: test on the Vercel preview, then merge.

### 2026-11-15 — Dodo API key fixed (Saprabh, dashboards only — no code)
- `DODO_PAYMENTS_API_KEY` in Vercel was a masked copy (contained `•`), which broke checkout. Replaced with a full live key.
- The key needed **Checkout Sessions: Write** and **Customers: Write**; **Payments: Read** is used by the webhook.
- Action needed: delete unused old keys in Dodo; check `DODO_PAYMENTS_WEBHOOK_KEY` in Vercel is not masked too.

### 2026-11-15 — Reminder cron endpoint no longer leaks emails (Saprabh, Claude Code)
PR #2 (`fix/cron-email-leak`) | Status: merged (`377a0a7`)
- `/api/cron/nudge-emails` was public and returned users' emails. It now needs `Authorization: Bearer <CRON_SECRET>`, compared in constant time, and refuses everyone if `CRON_SECRET` is unset. The response returns counts only.
- Files: `src/lib/cron-auth.server.ts` (+ test), `src/routes/api/cron/nudge-emails.ts`
- `CRON_SECRET` is set in Vercel Production.
- Action needed (Diksha): the endpoint does not send any email yet, and `vercel.json` has no cron schedule calling it. `listUsers` only reads the first 50 users.

### 2026-11-15 — Live Dodo payments (Diksha, Antigravity)
Commit `899d8de` | Status: pushed to `main`
- Checkout via Dodo is live; "coming soon" states removed from pricing and settings.
- Files: `src/components/pro-upgrade-modal.tsx`, `src/routes/index.tsx`, `src/routes/settings.tsx`, `src/routeTree.gen.ts`

### 2026-11-14 — Audit fixes: limits, payments, data ownership, practice and mobile UI (Saprabh, Claude Code)
PR #1 (`fix/audit-top-10`) | Status: merged (`511dfbe`)
- Free weekly limit enforced on the server with an atomic Supabase function `reserve_analysis`; failed analyses are given back.
- Payment webhook only grants Pro for `DODO_PAYMENTS_PRODUCT_ID`, applies events in order (`apply_plan_event`), and Pro expires at `plan_renews_at`.
- Row-level security rewritten: users can only read their own profile and manage their own sessions; plan is server-only.
- Recordings stop at 130 seconds (Vercel 4.5 MB upload limit); practice blocks leaving the page while recording; mobile nav has five tabs; mic icon only means record.
- Colour palette restored to the earlier blue (`--primary: #2563eb`).
- Database: `supabase-schema.sql` run on production. Vercel env vars copied to Preview; Supabase redirect URL `https://*-no-talking.vercel.app/**` added for previews.

### 2026-11-08 — Custom scenarios, XP and badges, inactivity nudges (Diksha, Antigravity)
Commit `46230e8` | Status: pushed to `main`
- Custom scenario generator (`/api/generate-scenario`), XP bar and badges, reminder cron endpoint.

---

## Still open (from Saprabh's security audit)
- S9: the browser sends duration, prompt and goal for analysis, and Pro-only scenarios are not enforced on the server.
- S10: upload size is checked with the `content-length` header only; audio type is not checked.
- S8: the payment webhook falls back to matching users by email.
- S11: raw error messages from Dodo and the AI reach users.
- S13: no security headers (CSP, X-Frame-Options and so on).
- S14/S15: analytics load without consent; the privacy policy must mention Dodo and reminder emails.
- S16: `npm audit` reports 4 production issues (zod is high).
- S17: `/api/customer-portal` has no sign-in check.
