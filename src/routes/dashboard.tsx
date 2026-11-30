import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AudioLines,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Target,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppShell } from "@/components/app-shell";
import { BadgesPanel } from "@/components/badges-panel";
import { XpBar } from "@/components/xp-bar";
import { ScoreRing, Sparkline } from "@/components/score";
import { Button } from "@/components/ui/button";
import { useStore } from "@/hooks/use-store";
import { useAuth } from "@/lib/auth";
import { getDailyChallenge, isChallengeCompleted } from "@/lib/gamification";
import {
  averageScore,
  currentWeekSessions,
  FREE_WEEKLY_LIMIT,
  sortedSessions,
  streak,
  timeAgo,
  trend,
} from "@/lib/speakcoach";
import { cn } from "@/lib/utils";
import { stats as vocabStats, vocabStore } from "@/lib/vocab";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — SpeakCoach" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "Track your speaking progress and practice with AI feedback.",
      },
    ],
  }),
  component: Dashboard,
});

function formatPracticeTime(totalSeconds: number) {
  const mins = Math.round(totalSeconds / 60);
  return mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function Dashboard() {
  const navigate = useNavigate();
  const { user, loading, profileReady } = useAuth();
  const { profile, sessions } = useStore();
  const [period, setPeriod] = useState<"week" | "month" | "year">("week");
  const isPro = profile.plan === "pro";

  const allSorted = sortedSessions(sessions);
  const recent = allSorted.slice(0, 4);
  const avg = averageScore(sessions);
  const userStreak = streak(sessions);
  const thisWeekSessions = currentWeekSessions(sessions);
  const sessionsThisWeek = thisWeekSessions.length;
  const weeklyGoal = isPro ? 7 : FREE_WEEKLY_LIMIT;
  const goalProgress = Math.min(100, Math.round((sessionsThisWeek / weeklyGoal) * 100));

  const delta = trend(sessions);
  const series = [...sessions]
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-8)
    .map((s) => s.analysis.overall);

  const vocab = useSyncExternalStore(vocabStore.subscribe, vocabStore.get, vocabStore.getServerSnapshot);
  const wordsLearned = vocabStats(vocab).learned;
  const practiceSeconds = sessions.reduce((total, s) => total + s.durationSec, 0);

  const displayName = profile.name?.trim() || "there";

  const dailyChallenge = useMemo(() => getDailyChallenge(), []);
  const challengeDone = useMemo(() => isChallengeCompleted(dailyChallenge, sessions), [dailyChallenge, sessions]);

  // Speaking skills averages. A skill with no scores yet shows as empty, never as a made-up number.
  const skillAverages = useMemo(() => {
    const metrics = [
      ["clarity", "Clarity"],
      ["pace", "Pace"],
      ["pronunciation", "Pronunciation"],
      ["vocabulary", "Vocabulary"],
      ["delivery", "Delivery"],
    ] as const;
    return metrics.map(([id, label]) => {
      const scores = sessions.flatMap((s) => s.analysis.metrics.filter((x) => x.id === id).map((x) => x.score));
      const value = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      return { label, value };
    });
  }, [sessions]);

  // Signed in with no saved profile and no practice history: this account still needs setup.
  const needsSetup = !!user && profileReady && !profile.onboarded && sessions.length === 0;

  useEffect(() => {
    if (!needsSetup) return;
    void navigate({ to: "/onboarding", replace: true });
  }, [needsSetup, navigate]);

  // Hold the dashboard until auth and the account profile resolve, so returning accounts are not
  // bounced through onboarding before their saved history arrives.
  if (loading || (user && (!profileReady || needsSetup))) {
    return (
      <AppShell>
        <p className="py-24 text-center text-sm text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 animate-rise">
        {/* Welcome Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Welcome back, {displayName}
            </h1>
            <p className="mt-1 text-sm sm:text-base text-muted-foreground">
              Continue your journey to speak with confidence
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm shadow-sm">
              <Flame className="size-4 text-orange-500" />
              <span className="font-semibold">{userStreak}</span>
              <span className="text-muted-foreground">day streak</span>
            </div>
          </div>
        </div>

        {/* Gamification: XP & Level Bar */}
        <XpBar sessions={sessions} />

        {/* Daily Challenge Card */}
        <div className="surface p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-card via-card to-primary/5">
          <div className="flex items-start sm:items-center gap-3">
            <div className="size-10 rounded-xl bg-warning/15 text-warning flex items-center justify-center shrink-0">
              <Trophy className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Today's Quest</span>
                <span className="text-[11px] font-bold text-primary px-2 py-0.2 rounded-full bg-primary/10">+{dailyChallenge.xpReward} XP</span>
              </div>
              <h4 className="text-sm font-bold text-foreground mt-0.5">{dailyChallenge.title}</h4>
              <p className="text-xs text-muted-foreground">{dailyChallenge.description}</p>
            </div>
          </div>
          <div className="self-end sm:self-center">
            {challengeDone ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
                <CheckCircle2 className="size-4" /> Completed!
              </span>
            ) : (
              <Button asChild size="sm" variant="hero" className="rounded-full h-8 text-xs font-bold">
                <Link to="/practice">
                  Start Drill <AudioLines className="size-3.5" />
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Link
            to="/practice"
            className="group relative overflow-hidden rounded-2xl border border-border bg-[#eff6ff] p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Practice Speaking</h3>
                <p className="mt-1 text-sm text-muted-foreground">AI-powered speaking practice</p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <AudioLines className="size-5" />
              </div>
            </div>
            <div className="mt-4 text-sm font-medium text-primary group-hover:underline">Start Practice →</div>
          </Link>

          <Link
            to="/vocabulary"
            className="group relative overflow-hidden rounded-2xl border border-border bg-[#f1f5f9] p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Build Vocabulary</h3>
                <p className="mt-1 text-sm text-muted-foreground">Learn and practice new words</p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-full bg-violet-500/10 text-violet-600">
                <Sparkles className="size-5" />
              </div>
            </div>
            <div className="mt-4 text-sm font-medium text-violet-600 group-hover:underline">Explore Vocabulary →</div>
          </Link>

          <Link
            to="/reading"
            className="group relative overflow-hidden rounded-2xl border border-border bg-[#fffbeb] p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Reading Coach</h3>
                <p className="mt-1 text-sm text-muted-foreground">Improve reading skills</p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
                <BookOpen className="size-5" />
              </div>
            </div>
            <div className="mt-4 text-sm font-medium text-amber-600 group-hover:underline">Start Reading →</div>
          </Link>
        </div>

        {/* Progress and Skills Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Learning Progress */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Learning Progress</h2>
              <div className="inline-flex items-center rounded-lg border border-border bg-secondary p-1 text-xs">
                {(["week", "month", "year"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={cn(
                      "rounded-md px-2.5 py-1 capitalize transition-colors",
                      period === p ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-2xl font-bold text-foreground">{formatPracticeTime(practiceSeconds)}</p>
                <p className="text-xs text-muted-foreground">Practice Time</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{sessionsThisWeek}</p>
                <p className="text-xs text-muted-foreground">Sessions</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{sessions.length ? avg : "—"}</p>
                <p className="text-xs text-muted-foreground">Avg. Score</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{wordsLearned}</p>
                <p className="text-xs text-muted-foreground">Words Learned</p>
              </div>
            </div>
            <div className="mt-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Performance Trend</span>
                {delta !== 0 && (
                  <span className={cn("flex items-center gap-1", delta > 0 ? "text-emerald-600" : "text-amber-600")}>
                    <TrendingUp className="size-3.5" />
                    {delta > 0 ? "+" : ""}
                    {delta} pts
                  </span>
                )}
              </div>
              <div className="mt-3 h-16">
                {series.length ? (
                  <Sparkline values={series} />
                ) : (
                  <p className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                    Your trend appears after your first session
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Speaking Skills */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">Speaking Skills</h2>
            <div className="mt-6 flex flex-col items-center sm:flex-row sm:items-center sm:gap-6">
              <div className="flex flex-col items-center">
                {sessions.length ? (
                  <ScoreRing score={avg} size={110} label="Overall score" />
                ) : (
                  <div className="flex size-[110px] items-center justify-center rounded-full border-8 border-secondary text-3xl font-bold text-muted-foreground">
                    —
                  </div>
                )}
                <p className="mt-2 text-sm font-medium text-foreground">Overall Score</p>
              </div>
              <div className="mt-6 flex-1 w-full space-y-3 sm:mt-0">
                {skillAverages.map((skill) => (
                  <div key={skill.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-foreground">{skill.label}</span>
                      <span className="text-muted-foreground">{skill.value === null ? "—" : `${skill.value}%`}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-secondary">
                      <div
                        className="h-2 rounded-full bg-primary transition-all"
                        style={{ width: `${skill.value ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Practice */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Recent Practice</h2>
              <Link to="/history" className="text-sm text-primary hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {recent.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center">
                  <p className="text-sm text-muted-foreground">No practice sessions yet</p>
                  <Button asChild size="sm" className="mt-3">
                    <Link to="/practice">
                      <AudioLines className="size-4" /> Start your first practice
                    </Link>
                  </Button>
                </div>
              ) : (
                recent.map((session) => (
                  <Link
                    key={session.id}
                    to="/results/$sessionId"
                    params={{ sessionId: session.id }}
                    className="flex items-center justify-between rounded-xl border border-border p-3 transition-colors hover:bg-secondary/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-full bg-accent text-primary">
                        <AudioLines className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground line-clamp-1">{session.prompt}</p>
                        <p className="text-xs text-muted-foreground">{timeAgo(session.createdAt)}</p>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-foreground">{session.analysis.overall}</div>
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Weekly Goal */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Weekly Goal</h2>
              <Target className="size-5 text-muted-foreground" />
            </div>
            <div className="mt-6 flex flex-col items-center">
              <div className="relative flex size-32 items-center justify-center">
                <svg className="size-32 -rotate-90">
                  <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="none" className="text-secondary" />
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 56}`}
                    strokeDashoffset={`${2 * Math.PI * 56 * (1 - goalProgress / 100)}`}
                    className="text-primary transition-all"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-2xl font-bold text-foreground">{sessionsThisWeek}/{weeklyGoal}</span>
                  <span className="text-xs text-muted-foreground">sessions</span>
                </div>
              </div>
              <p className="mt-4 text-center text-sm text-muted-foreground">
                {goalProgress >= 100
                  ? "Great job! You've reached your weekly goal!"
                  : `${weeklyGoal - sessionsThisWeek} more session${weeklyGoal - sessionsThisWeek === 1 ? "" : "s"} to reach your goal`}
              </p>
              <Button asChild className="mt-4">
                <Link to="/practice">
                  <Calendar className="size-4" /> Practice Now
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Gamification: Badges Showcase */}
        <BadgesPanel sessions={sessions} />
      </div>
    </AppShell>
  );
}
