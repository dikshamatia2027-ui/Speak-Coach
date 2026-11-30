import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell, Logo } from "@/components/app-shell";
import { LoginPanel } from "@/components/login-panel";
import { Button } from "@/components/ui/button";
import { useStore } from "@/hooks/use-store";
import { useAuth } from "@/lib/auth";
import {
  PRO_MONTHLY_OFFER,
  hiddenOfferLabel,
  isSupportedOffer,
  type SupportedOfferId,
} from "@/lib/offers";
import { getAccessToken } from "@/lib/supabase";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/upgrade")({
  validateSearch: (search: Record<string, unknown>): { offer?: string } => {
    const offer = typeof search["offer"] === "string" ? search["offer"] : undefined;
    return offer ? { offer } : {};
  },
  head: () =>
    seoHead({
      title: "SpeakCoach Pro — ₹299 per month for unlimited speaking practice",
      description:
        "SpeakCoach Pro costs ₹299 per month in INR and removes the weekly practice cap. Review the plan, then continue to secure checkout.",
      path: "/upgrade",
      ogTitle: "SpeakCoach Pro — ₹299 per month",
      ogDescription: "Unlimited AI-scored speaking practice, billed monthly in INR.",
    }),
  component: Upgrade,
});

const PRO_BENEFITS = [
  "Unlimited practice sessions with no weekly cap",
  "Specialized executive, negotiation and boardroom scenarios",
  "Advanced acoustic analytics and cadence diagnostics",
  "Attempt comparisons and priority AI coaching",
];

function UpgradeLoading() {
  return (
    <div className="bg-background flex min-h-screen items-center justify-center">
      <p className="text-sm text-muted-foreground">Loading…</p>
    </div>
  );
}

function Upgrade() {
  const { offer } = Route.useSearch();
  const offerId = offer ?? PRO_MONTHLY_OFFER.id;
  const { user, loading, profileReady } = useAuth();
  const { profile } = useStore();
  const [busy, setBusy] = React.useState(false);

  async function startCheckout() {
    setBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        toast.error("Please sign in again to continue.");
        return;
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: profile.name || undefined, offer: offerId }),
      });
      const data = await res.json();
      if (data.ok && data.checkoutUrl) {
        toast.info("Redirecting to Dodo Payments checkout...");
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.missingConfig) {
        toast.error("Payments are not configured yet. Please check back soon.");
        return;
      }
      toast.error(data.error || "Could not start checkout. Please try again.");
    } catch (error) {
      console.error("Checkout error:", error);
      toast.error("Could not reach the payment page. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Never send a hidden or unknown offer to the monthly Pro checkout.
  if (!isSupportedOffer(offerId)) {
    const hidden = hiddenOfferLabel(offerId);
    return (
      <div className="bg-background min-h-screen">
        <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
          <Logo />
          <div className="surface mt-8 rounded-3xl p-6 text-center sm:p-10">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
              <LockKeyhole className="size-6" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              This plan isn&apos;t available yet
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {hidden ? `${hidden} is not on sale right now. ` : ""}
              The only paid plan available at launch is SpeakCoach Pro at ₹299 per month.
            </p>
            <Button asChild variant="hero" size="lg" className="mt-6 rounded-full">
              <Link to="/" hash="pricing">
                Back to pricing <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const supportedId: SupportedOfferId = PRO_MONTHLY_OFFER.id;

  if (loading) return <UpgradeLoading />;

  if (!user) {
    return (
      <div className="bg-background min-h-screen">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
          <Logo />
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-border bg-card p-5 sm:p-6">
            <p className="text-xs font-bold tracking-wider text-primary uppercase">Plan selected</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h1 className="text-xl font-bold tracking-tight">{PRO_MONTHLY_OFFER.name}</h1>
              <span className="text-sm text-muted-foreground">
                {PRO_MONTHLY_OFFER.priceLabel} · {PRO_MONTHLY_OFFER.currency} ·{" "}
                {PRO_MONTHLY_OFFER.intervalLabel}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in to keep this plan selected. You&apos;ll review the price again before
              checkout.
            </p>
          </div>
          <LoginPanel redirectTo={`/upgrade?offer=${encodeURIComponent(supportedId)}`} />
        </div>
      </div>
    );
  }

  if (!profileReady) return <UpgradeLoading />;

  if (profile.plan === "pro") {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl py-12 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Crown className="size-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            You&apos;re already on SpeakCoach Pro
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your subscription is active. Manage billing or keep practising.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild variant="hero" size="lg">
              <Link to="/practice">Start practising</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/settings">Manage subscription</Link>
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          hash="pricing"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to pricing
        </Link>

        <div className="surface mt-4 rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Sparkles className="size-3.5" /> Monthly subscription
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <ShieldCheck className="size-4 text-success" /> Secure checkout by Dodo Payments
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {PRO_MONTHLY_OFFER.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Unlimited practice, specialized scenarios and deeper analytics — billed monthly.
          </p>

          <div className="mt-6 rounded-2xl border border-border bg-secondary/60 p-5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-display text-4xl font-extrabold tracking-tight">
                {PRO_MONTHLY_OFFER.priceLabel}
              </span>
              <span className="text-sm font-semibold text-foreground">
                {PRO_MONTHLY_OFFER.currency}
              </span>
              <span className="text-sm text-muted-foreground">
                · {PRO_MONTHLY_OFFER.intervalLabel}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{PRO_MONTHLY_OFFER.billingNote}</p>
          </div>

          <ul className="mt-6 space-y-3 text-sm">
            {PRO_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3.5" />
                </span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <Button
            variant="hero"
            size="xl"
            className="mt-7 w-full rounded-full gap-2 text-base font-bold"
            disabled={busy}
            onClick={() => void startCheckout()}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Opening checkout...
              </>
            ) : (
              <>
                <Zap className="size-4 fill-primary-foreground" />{" "}
                {`Continue to checkout (${PRO_MONTHLY_OFFER.priceLabel}/mo)`}
              </>
            )}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            You&apos;ll be redirected to Dodo Payments. The amount is charged in INR.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
