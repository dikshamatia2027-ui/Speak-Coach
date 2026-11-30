import * as React from "react";
import { nameFromEmail } from "@/lib/name";
import type { Session as SbSession, User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { isProActive } from "@/lib/plan";
import { store, type Session } from "@/lib/speakcoach";
import { vocabStore } from "@/lib/vocab";

type AuthState = {
  user: User | null;
  loading: boolean;
  /** True once this account's saved plan and practice history have finished loading. */
  profileReady: boolean;
  configured: boolean;
  signInWithEmail: (
    email: string,
    options?: { redirectTo?: string },
  ) => Promise<{ error?: string }>;
  signInWithGoogle: (options?: { redirectTo?: string }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  /** Re-read the plan from the server (used after a payment). Returns the plan. */
  refreshPlan: () => Promise<"free" | "pro">;
};

const AuthContext = React.createContext<AuthState | null>(null);

/** Only allow returning to our own origin; otherwise fall back to the dashboard. */
function safeAuthRedirect(path: string | undefined): string {
  const fallback = `${window.location.origin}/dashboard`;
  if (!path) return fallback;
  try {
    const url = new URL(path, window.location.origin);
    return url.origin === window.location.origin ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Save the display name on the account so it follows the person to any device. */
export async function saveAccountName(name: string) {
  const sb = getSupabase();
  const clean = name.trim();
  if (!sb || !clean) return;
  await sb.auth.updateUser({ data: { full_name: clean } });
}

async function loadPlan(userId: string): Promise<"free" | "pro"> {
  const sb = getSupabase();
  if (!sb) return "free";
  const { data } = await sb.from("profiles").select("plan, plan_renews_at").eq("id", userId).maybeSingle();
  const plan = isProActive(data) ? "pro" : "free";
  store.setProfile({ plan });
  return plan;
}

/** Pull history from the database and upload any history that only exists in this browser (first login). */
async function syncSessions(userId: string) {
  const sb = getSupabase();
  if (!sb) return;
  const { data, error } = await sb.from("sessions").select("id, data").eq("user_id", userId);
  if (error) return;
  const remote = (data ?? []).map((r) => r.data as Session);
  const remoteIds = new Set((data ?? []).map((r) => r.id as string));
  const local = store.get().sessions;
  const toUpload = local.filter((s) => !remoteIds.has(s.id));
  if (toUpload.length > 0) {
    await sb
      .from("sessions")
      .upsert(toUpload.map((s) => ({ user_id: userId, id: s.id, data: s })), { onConflict: "user_id,id" });
  }
  const merged = new Map<string, Session>();
  for (const s of [...remote, ...local]) merged.set(s.id, s);
  store.setSessions([...merged.values()].sort((a, b) => a.createdAt - b.createdAt));
}

export async function saveSessionRemote(session: Session) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("sessions").upsert({ user_id: data.user.id, id: session.id, data: session }, { onConflict: "user_id,id" });
}

export async function clearSessionsRemote() {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("sessions").delete().eq("user_id", data.user.id);
}

/** Ask to be told when paid plans launch. Stored against the account, so it can be emailed later. */
export async function joinLaunchWaitlist(): Promise<{ error?: string }> {
  const generic = "We couldn't save that. Please try again.";
  const sb = getSupabase();
  if (!sb) return { error: generic };
  const { data } = await sb.auth.getUser();
  if (!data.user?.email) return { error: "Please sign in first." };
  const { error } = await sb
    .from("launch_waitlist")
    .upsert({ user_id: data.user.id, email: data.user.email }, { onConflict: "user_id", ignoreDuplicates: true });
  return error ? { error: generic } : {};
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [profileReady, setProfileReady] = React.useState(false);
  const configured = typeof window === "undefined" ? true : getSupabase() !== null;

  React.useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }
    let lastUserId: string | null = null;
    const apply = (session: SbSession | null) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u && u.id !== lastUserId) {
        lastUserId = u.id;
        // Must run before syncSessions: history left by another account must never reach this one.
        store.claimForUser(u.id);
        vocabStore.claimForUser(u.id);
        const saved = typeof u.user_metadata?.["full_name"] === "string" ? (u.user_metadata["full_name"] as string).trim() : "";
        const validSaved = saved.length > 1 ? saved : ""; // ignore single-char artifacts like "h"
        if (validSaved) {
          store.setProfile({ name: validSaved });
        } else {
          const guess = nameFromEmail(u.email);
          if (guess) {
            store.setProfile({ name: guess });
            void saveAccountName(guess);
          }
        }
        // Onboarding/dashboard routing waits on this: a returning account on a new browser must not
        // be sent back through setup before its saved history has arrived.
        setProfileReady(false);
        void Promise.allSettled([loadPlan(u.id), syncSessions(u.id)]).then(() =>
          setProfileReady(true),
        );
      }
      if (!u) {
        lastUserId = null;
        store.setProfile({ plan: "free" });
        setProfileReady(true);
      }
      setLoading(false);
    };
    void sb.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => apply(session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = React.useMemo<AuthState>(
    () => ({
      user,
      loading,
      profileReady,
      configured,
      async signInWithEmail(email, options) {
        const sb = getSupabase();
        if (!sb) return { error: "Sign-in is not set up yet." };
        const { error } = await sb.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: safeAuthRedirect(options?.redirectTo) },
        });
        return error ? { error: error.message } : {};
      },
      async signInWithGoogle(options) {
        const sb = getSupabase();
        if (!sb) return { error: "Sign-in is not set up yet." };
        const { error } = await sb.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: safeAuthRedirect(options?.redirectTo) },
        });
        return error ? { error: error.message } : {};
      },
      async signOut() {
        const sb = getSupabase();
        await sb?.auth.signOut();
        // Do not leave one person's history on a shared device.
        store.clearHistory();
        store.setProfile({ plan: "free" });
      },
      async refreshPlan() {
        return user ? loadPlan(user.id) : "free";
      },
    }),
    [user, loading, profileReady, configured],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
