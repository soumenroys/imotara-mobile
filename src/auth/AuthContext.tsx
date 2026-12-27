// src/auth/AuthContext.tsx
// Handles silent session restore and zero-friction OAuth sign-in.
// Strategy:
//   1. On app start: try to restore persisted Supabase session (SecureStore).
//   2. Offer Google / Apple sign-in via a one-time bottom sheet prompt.
//   3. Once signed in the session is kept alive via Supabase autoRefreshToken.
//   4. The access_token is exposed via useAuth() for API calls.

import { announcePersonalDataChanged, hidePersonalData, showPersonalData } from "../lib/personalData";
import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useRef,
} from "react";
import { isDroppedConnection, onceMoreIfDropped } from "./retryDropped";
import { Linking, Platform } from "react-native";
import { setCloudBackupOn } from "../lib/cloudBackup";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Session, User } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import { appAlert } from "../lib/tv/appAlert";
let AppleAuthentication: typeof import("expo-apple-authentication") | null = null;
try { AppleAuthentication = require("expo-apple-authentication"); } catch { /* not available in dev builds */ }
import { supabase } from "../lib/supabase/client";
import { buildApiUrl } from "../config/api";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { noteSignedInUser } from "../lib/analytics/visitTally";
import { getGoogleIdToken, signOutNativeGoogle } from "./nativeGoogle";
import { forgetPushToken } from "./forgetPushToken";

/** (owner, 27 Nov 2026) false: the guest identity is made on first use (ensureGuestToken), not on app open. */
export const CREATE_GUEST_ON_OPEN = false;

// Required so the auth redirect can close the browser tab on iOS.
// Guarded: native module may not be available in bare Expo Go dev environment.
try { WebBrowser.maybeCompleteAuthSession(); } catch { /* no-op in Expo Go */ }

// ── Types ─────────────────────────────────────────────────────────────────────

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthContextValue = {
    status: AuthStatus;
    user: User | null;
    session: Session | null;
    /** Supabase JWT — pass as Authorization: Bearer header to /api/respond */
    accessToken: string | null;
    /**
     * Real Supabase JWT for a signed-out user's anonymous identity —
     * intentionally NOT the same as accessToken. Every guest gets a real,
     * persistent (but anonymous) Supabase session so auth-gated-but-free
     * features like TTS work without requiring signup, but dozens of call
     * sites elsewhere (Connect wallet/payouts/sessions, "sign in to restore
     * your plan") already treat `accessToken` truthy as "this is a real,
     * accountable, recoverable-across-reinstall account" — merging the two
     * would silently let anonymous identities into money-moving flows they
     * were never designed for. Use this ONLY for narrowly-scoped guest
     * features (currently: chat TTS, voice-input transcription); use
     * accessToken for everything else.
     */
    anonymousAccessToken: string | null;
    /**
     * (owner, 27 Nov 2026) The guest identity is made on FIRST USE — first message, mic, read-aloud —
     * not on app open. Opening the app used to create one every time (fresh installs that never typed,
     * store test robots), which filled Admin ⇒ Licenses with accounts that never said a word.
     * Resolves to the guest token (null when signed in for real, or if it could not be made).
     * Safe to call any number of times: one sign-in at a time, and never over an existing session.
     */
    ensureGuestToken: () => Promise<string | null>;
    /** Returns {success:true} if a session was established synchronously, {success:false} otherwise.
     *  On Android the session may still arrive async via onAuthStateChange after success:false. */
    signInWithGoogle: () => Promise<{ success: boolean }>;
    signInWithApple: () => Promise<{ success: boolean }>;
    signOut: () => Promise<void>;
    /** True if running on a device where Apple Sign In is available */
    appleSignInAvailable: boolean;
    /**
     * #134 (12 Nov 2026): sign in with ANY email — a code made by our server and sent from our own
     * mailbox (POST /api/auth/email-code), then verified here; or a password. Same as the website.
     */
    requestEmailCode: (email: string, purpose: "signin" | "reset") => Promise<EmailCodeResult>;
    verifyEmailCode: (email: string, code: string) => Promise<AuthResult>;
    /** #290 TV: finish "sign in with your phone" — the one-time token from POST /api/tv/token. */
    signInWithTvToken: (tokenHash: string) => Promise<AuthResult>;
    signInWithEmailPassword: (email: string, password: string) => Promise<AuthResult>;
    /** Only after a code sign-in: choose (or reset) a password for the signed-in account. */
    setAccountPassword: (password: string) => Promise<AuthResult>;
};

export type EmailCodeResult = "sent" | "rate_limited" | "invalid_email" | "failed";
export type AuthResult = { ok: true } | { ok: false; message: string };

// ── Context ───────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue>({
    status: "loading",
    user: null,
    session: null,
    accessToken: null,
    anonymousAccessToken: null,
    ensureGuestToken: async () => null,
    signInWithGoogle: async () => ({ success: false }),
    signInWithApple: async () => ({ success: false }),
    signOut: async () => {},
    appleSignInAvailable: false,
    requestEmailCode: async () => "failed",
    verifyEmailCode: async () => ({ ok: false, message: "" }),
    signInWithTvToken: async () => ({ ok: false, message: "" }),
    signInWithEmailPassword: async () => ({ ok: false, message: "" }),
    setAccountPassword: async () => ({ ok: false, message: "" }),
});

/** Supabase's English error text ⇒ a sentence a person can act on (mirrors the website panel). */
export function friendlyAuthMessage(raw: string | null | undefined): string {
    const m = (raw ?? "").toLowerCase();
    if (m.includes("invalid login credentials")) return "That email and password don't match. Try again, or use a code instead.";
    if (m.includes("email not confirmed")) return "Please confirm your email first — sign in with a code.";
    if (m.includes("expired") || m.includes("invalid") && m.includes("token")) return "That code didn't work or has expired. Ask for a new one.";
    if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) return "Too many tries just now. Please wait a little and try again.";
    if (m.includes("password") && (m.includes("short") || m.includes("at least") || m.includes("weak"))) return "Please use a password of at least 8 characters.";
    if (m.includes("network") || m.includes("fetch")) return "No connection just now. Please try again.";
    return "Something went wrong. Please try again.";
}

export function useAuth(): AuthContextValue {
    return useContext(AuthContext);
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [status, setStatus] = useState<AuthStatus>("loading");
    const [appleAvailable, setAppleAvailable] = useState(false);
    const [anonymousToken, setAnonymousToken] = useState<string | null>(null);
    const anonymousTokenRef = useRef<string | null>(null);
    useEffect(() => { anonymousTokenRef.current = anonymousToken; }, [anonymousToken]);
    const anonymousSignInInFlight = useRef(false);
    // #135 (12 Nov 2026): the guest account's token, kept so that when this person really signs in
    // (Google, Apple or email) their guest chats can be MOVED into the account — the server only
    // accepts a guest account it can verify with this token. Found on 12 Nov: the app switched to a
    // different account at sign-in and nothing joined the two.
    const lastGuestTokenRef = useRef<string | null>(null);
    // Distinguishes a voluntary signOut() call from an involuntary session
    // loss (e.g. a superadmin banned/suspended this account, so the next
    // token refresh fails) — both fire the identical SIGNED_OUT event, so
    // there's no way to tell them apart from the event name alone.
    const explicitSignOutInFlight = useRef(false);
    // Was there a real (non-anonymous) authenticated session right before
    // this change — used to only show the "signed out" notice when a real
    // session was actually lost, never on fresh install / already-signed-out.
    const wasAuthenticatedRef = useRef(false);
    // #94 "keep, but hide": whose personal data is out on the phone right now.
    const shownUserIdRef = useRef<string | null>(null);

    // Epoch ms until which an incoming auth/callback deep link is expected —
    // set right before opening the sign-in browser, cleared once consumed.
    // Without this, an attacker who signs up normally and grabs their own
    // valid tokens can craft imotara://auth/callback#access_token=...&refresh_token=...
    // and deliver it via SMS/email/QR; tapping it would silently sign the
    // victim into the attacker's account (session fixation) since nothing
    // previously verified the callback corresponded to a locally-initiated
    // sign-in. 0 = not currently expecting a callback (default/rejects).
    const expectingAuthCallbackUntil = useRef(0);

    // Check Apple Sign In availability once on mount
    useEffect(() => {
        if (Platform.OS === "ios") {
            AppleAuthentication?.isAvailableAsync()
                .then(setAppleAvailable)
                .catch(() => setAppleAvailable(false));
        }
    }, []);

    // Restore persisted session on mount, then subscribe to auth state changes.
    // Anonymous sessions are routed to anonymousToken only — session/status/
    // accessToken keep representing "real signed-in or not," exactly as
    // before, so every existing accessToken-truthy check elsewhere in the
    // app (Connect wallet/payouts, "sign in to restore your plan", etc.)
    // stays unaffected. See anonymousAccessToken's doc comment for why.
    useEffect(() => {
        const applySession = (s: Session | null, event?: string) => {
            if (s?.user?.is_anonymous) {
                lastGuestTokenRef.current = s.access_token;
                setAnonymousToken(s.access_token);
                setSession(null);
                setStatus("unauthenticated");
                wasAuthenticatedRef.current = false;
                return;
            }
            const wasAuthenticated = wasAuthenticatedRef.current;

            // #94 "keep, but hide" (owner, 14 Nov 2026) ⇒ lib/personalData. Storage only,
            // no supabase.auth call ⇒ safe inside this callback.
            const realId = s?.user?.id ? String(s.user.id) : null;
            if (realId && shownUserIdRef.current !== realId) {
                const previous = shownUserIdRef.current;
                shownUserIdRef.current = realId;
                void (async () => {
                    if (previous) await hidePersonalData(previous);
                    await showPersonalData(realId);
                    announcePersonalDataChanged();
                })();
            } else if (!s && shownUserIdRef.current) {
                const leaving = shownUserIdRef.current;
                shownUserIdRef.current = null;
                void hidePersonalData(leaving).then(announcePersonalDataChanged);
            }

            // #297: an internal account (team / family) marks this phone as ours ⇒ the visit tally skips it.
            noteSignedInUser(s?.user);

            setAnonymousToken(null);
            setSession(s);
            setStatus(s ? "authenticated" : "unauthenticated");
            wasAuthenticatedRef.current = !!s;

            // #94: backup belongs to the signed-in person. ANY loss of a real session —
            // our signOut(), Connect's own sign-out link, or the server ending it —
            // switches backup off, so the next person on this phone starts with it off.
            // (AsyncStorage only — no supabase.auth call, so safe inside this callback.)
            if (!s && wasAuthenticated) void setCloudBackupOn(false);

            // A real session was lost, this wasn't our own signOut() call, and
            // it happened via a genuine auth-state event (not the initial
            // getSession() resolution on app launch, which passes no event) —
            // most likely the account was banned/suspended. Silently falling
            // back to an anonymous session with zero explanation left the
            // user unable to tell this apart from a fresh install.
            if (!s && wasAuthenticated && event === "SIGNED_OUT" && !explicitSignOutInFlight.current) {
                appAlert(
                    "You've been signed out",
                    "Your session has ended unexpectedly. If you believe this is a mistake, please contact social@imotara.com.",
                );
            }

            // (owner, 27 Nov 2026) No session ⇒ NO guest identity yet. It is made on first use by
            // ensureGuestToken() (first message, mic, read-aloud) — never from here. The old
            // auto-create (kept below, switched off) also explains its auth-lock deadlock, which
            // ensureGuestToken avoids by never running inside this callback.
            if (CREATE_GUEST_ON_OPEN && !s && !anonymousSignInInFlight.current) {
                // No real session (fresh install, explicit sign-out, or an
                // anonymous session that expired) — establish a fresh
                // anonymous identity so guest features like TTS keep
                // working. The result re-enters this function via
                // onAuthStateChange below.
                anonymousSignInInFlight.current = true;
                // Deferred out of this callback ON PURPOSE.
                //
                // applySession runs from onAuthStateChange, and supabase-js
                // invokes those subscribers while it is holding the auth lock.
                // signInAnonymously() needs that same lock, so calling it here
                // is a re-entrant deadlock: _initialize() never finishes, the
                // lock is never released, and every later call — getSession,
                // getUser, and every .from() query, because they all resolve
                // the session first — queues behind it forever.
                //
                // Measured on the iPhone 17 Pro simulator before this change:
                // lockAcquired stuck true, initializePromise never settling,
                // and 437 operations queued and never drained. Android
                // happened to win the race and looked fine, which is what made
                // this look platform-specific rather than a latent bug in
                // both.
                //
                // setTimeout lets the callback return so the lock is released
                // first. Everything else about the behaviour is unchanged.
                setTimeout(() => {
                    supabase.auth.signInAnonymously()
                        .catch((err) => console.warn("[Auth] Anonymous sign-in failed:", err))
                        .finally(() => { anonymousSignInInFlight.current = false; });
                }, 0);
            }
        };

        supabase.auth.getSession().then(({ data }) => {
            applySession(data.session);
        }).catch(() => {
            // Network error or Supabase outage — treat as unauthenticated so
            // the app is usable rather than stuck on "loading" forever.
            applySession(null);
        });

        const { data: listener } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                applySession(newSession, _event);

                // LIC-4: seed free license row on sign-in (no-op if already
                // exists) — real sign-ins only. Anonymous identities are
                // already treated as free-tier by a missing license row
                // (see chat-reply's quota logic), so seeding one for a
                // throwaway anonymous account is unnecessary DB clutter.
                if (newSession?.access_token && !newSession.user?.is_anonymous) {
                    fetchWithTimeout(buildApiUrl("/api/license/seed"), {
                        method: "POST",
                        headers: { Authorization: `Bearer ${newSession.access_token}` },
                    }, 10_000).catch(() => {});

                    // #135: move this phone's guest chats into the account. A plain fetch — never a
                    // supabase.auth.* call inside this callback (auth-lock deadlock, see above).
                    const guestToken = lastGuestTokenRef.current;
                    if (guestToken && _event === "SIGNED_IN") {
                        lastGuestTokenRef.current = null;
                        fetchWithTimeout(buildApiUrl("/api/history/claim"), {
                            method: "POST",
                            headers: { Authorization: `Bearer ${newSession.access_token}`, "Content-Type": "application/json" },
                            body: JSON.stringify({ anonymousToken: guestToken }),
                        }, 15_000).catch(() => {});
                    }
                }
            },
        );

        return () => {
            listener.subscription.unsubscribe();
        };
    }, []);

    // ── Android deep-link auth handler ────────────────────────────────────────
    // On Android, Chrome Custom Tabs cannot intercept custom URI schemes mid-flow.
    // Instead the system fires an intent to the app with the imotara:// URL.
    // This useEffect catches that URL, extracts tokens, and sets the session
    // so onAuthStateChange fires and completes the sign-in / purchase flow.
    useEffect(() => {
        const handleAuthUrl = async (url: string) => {
            if (!url.includes("auth/callback")) return;
            // Reject any callback that doesn't correspond to a sign-in this
            // app actually started — see expectingAuthCallbackUntil's comment.
            if (Date.now() > expectingAuthCallbackUntil.current) return;
            expectingAuthCallbackUntil.current = 0; // single-use
            try {
                const u = new URL(url);
                const src = u.hash.startsWith("#") ? u.hash.slice(1) : u.search.startsWith("?") ? u.search.slice(1) : "";
                const params = new URLSearchParams(src);
                const accessToken = params.get("access_token");
                const refreshToken = params.get("refresh_token");
                if (accessToken && refreshToken) {
                    await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
                }
            } catch {
                // malformed URL — ignore
            }
        };

        // App opened cold from a deep link (Android background → foreground)
        Linking.getInitialURL().then((url) => { if (url) handleAuthUrl(url); }).catch(() => {});

        // App already running — deep link arrives while foregrounded
        const sub = Linking.addEventListener("url", ({ url }) => handleAuthUrl(url));
        return () => sub.remove();
    }, []);

    // ── Google Sign In ────────────────────────────────────────────────────────
    // Uses a relay page on imotara.com as the Supabase redirect destination.
    // The relay page reads the tokens from the URL hash and fires imotara://auth/callback#<tokens>.
    // On iOS: ASWebAuthenticationSession intercepts imotara:// and returns it to the app.
    // On Android: the system intent brings the app to foreground; the Linking handler above
    //             picks up the URL and calls supabase.auth.setSession asynchronously.
    //
    // Required Supabase config (one-time):
    //   Authentication → URL Configuration → Additional Redirect URLs →
    //   add:  https://imotara.com/auth/callback-mobile

    const MOBILE_AUTH_REDIRECT = "https://imotara.com/auth/callback-mobile";

    const signInWithGoogle = useCallback(async (): Promise<{ success: boolean }> => {
        // #169: native Google first — no web page naming our database host.
        // Only "unavailable" falls through to the web flow below; a cancel stops here.
        const native = await getGoogleIdToken();
        if (native.kind === "cancelled") return { success: false };
        if (native.kind === "token") {
            const { error } = await supabase.auth.signInWithIdToken({
                provider: "google",
                token: native.idToken,
                // 1.7.4: sent when Google gave one (Supabase will require it); omitted otherwise.
                ...(native.accessToken ? { access_token: native.accessToken } : {}),
            });
            if (!error) return { success: true };
            // e.g. a nonce/audience mismatch — the web flow below still works.
            console.warn("[Auth] native Google token refused, using web sign-in:", error.message);
        } else {
            console.warn("[Auth] native Google unavailable, using web sign-in:", native.reason);
        }
        try {
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: MOBILE_AUTH_REDIRECT,
                    skipBrowserRedirect: true,
                },
            });

            if (error || !data.url) {
                console.warn("[Auth] Google OAuth init failed:", error?.message);
                appAlert("Sign-in failed", "Could not start Google sign-in. Please try again.");
                return { success: false };
            }

            // Arm the deep-link gate — see expectingAuthCallbackUntil's comment.
            // A 2-minute window comfortably covers a normal sign-in flow.
            expectingAuthCallbackUntil.current = Date.now() + 120_000;

            // callbackURLScheme:"imotara" tells ASWebAuthenticationSession (iOS) to
            // intercept ANY navigation to imotara://, including the relay page's redirect.
            const result = await WebBrowser.openAuthSessionAsync(
                data.url,
                "imotara://",
            );

            if (result.type === "success" && result.url) {
                // iOS path: relay page redirected to imotara://auth/callback#<tokens>
                // and ASWebAuthenticationSession intercepted it synchronously — this
                // result is scoped to the openAuthSessionAsync call above, not the
                // global Linking listener, so it's inherently tied to this flow already.
                expectingAuthCallbackUntil.current = 0; // consumed — close the window
                const u = new URL(result.url);
                const src = u.hash.startsWith("#") ? u.hash.slice(1) : u.search.startsWith("?") ? u.search.slice(1) : "";
                const params = new URLSearchParams(src);
                const accessToken = params.get("access_token");
                const refreshToken = params.get("refresh_token");

                if (accessToken && refreshToken) {
                    await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
                    return { success: true };
                }
            }

            // result.type === "dismiss" or "cancel":
            // On Android (including Realme/ColorOS) the relay page fires imotara:// as a system
            // intent — the browser closes and the Linking handler sets the session asynchronously.
            // Poll briefly so we can return success: true if the session arrives quickly.
            if (Platform.OS === "android") {
                const deadline = Date.now() + 5000;
                while (Date.now() < deadline) {
                    await new Promise(r => setTimeout(r, 700));
                    const { data: { session: s } } = await supabase.auth.getSession();
                    if (s) return { success: true };
                }
            }
            // iOS: user manually closed the browser — no session.
            return { success: false };
        } catch (err) {
            console.warn("[Auth] Google sign-in error:", err);
            appAlert("Sign-in failed", "An unexpected error occurred during Google sign-in. Please try again.");
            return { success: false };
        }
    }, []);

    // ── Apple Sign In ─────────────────────────────────────────────────────────
    // Uses the native Apple authentication sheet (iOS only).
    // The identity token is exchanged for a Supabase session.

    // 15 Nov 2026: returns whether it signed in — a CANCEL used to return nothing, and the sign-in
    // prompt kept "Signing in…" (every button disabled) for 90 s waiting for a session that never came.
    const signInWithApple = useCallback(async (): Promise<{ success: boolean }> => {
        if (!AppleAuthentication) return { success: false }; // not available in dev builds
        try {
            const credential = await AppleAuthentication.signInAsync({
                requestedScopes: [
                    AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
                    AppleAuthentication.AppleAuthenticationScope.EMAIL,
                ],
            });

            if (!credential.identityToken) {
                console.warn("[Auth] Apple: no identity token returned");
                return { success: false };
            }

            const { error } = await supabase.auth.signInWithIdToken({
                provider: "apple",
                token: credential.identityToken,
                // nonce omitted: authorizationCode is not a cryptographic nonce.
                // Supabase does not require a nonce for Apple Sign In unless configured server-side.
            });

            if (error) {
                console.warn("[Auth] Apple sign-in Supabase error:", error.message);
                appAlert("Sign-in failed", "Apple sign-in could not be completed. Please try again.");
                return { success: false };
            }
            return { success: true };
        } catch (err: any) {
            // ERR_CANCELED = user dismissed the sheet — not a real error
            if (err?.code !== "ERR_CANCELED") {
                console.warn("[Auth] Apple sign-in error:", err);
                appAlert("Sign-in failed", "An unexpected error occurred during Apple sign-in. Please try again.");
            }
            return { success: false };
        }
    }, []);

    // ── Sign Out ──────────────────────────────────────────────────────────────

    // ── #134: sign in with any email ─────────────────────────────────────────
    const requestEmailCode = useCallback(async (email: string, purpose: "signin" | "reset"): Promise<EmailCodeResult> => {
        const ask = () => fetchWithTimeout(buildApiUrl("/api/auth/email-code"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email.trim().toLowerCase(), purpose }),
        }, 20_000);
        try {
            // A dropped idle connection (iOS won't retry a POST itself) ⇒ one more try. ⇒ retryDropped.ts
            const r = await ask().catch(async (err) => {
                if (!isDroppedConnection(err)) throw err;
                await new Promise((res) => setTimeout(res, 400));
                return ask();
            });
            if (r.ok) return "sent";
            if (r.status === 429) return "rate_limited";
            if (r.status === 400) return "invalid_email";
            return "failed";
        } catch {
            return "failed";
        }
    }, []);

    const verifyEmailCode = useCallback(async (email: string, code: string): Promise<AuthResult> => {
        const { data, error } = await onceMoreIfDropped(() => supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\D/g, ""), type: "email" }));
        if (error || !data.session) return { ok: false, message: friendlyAuthMessage(error?.message) };
        return { ok: true };
    }, []);

    const signInWithTvToken = useCallback(async (tokenHash: string): Promise<AuthResult> => {
        const { data, error } = await onceMoreIfDropped(() => supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" }));
        if (error || !data.session) return { ok: false, message: friendlyAuthMessage(error?.message) };
        return { ok: true };
    }, []);

    const signInWithEmailPassword = useCallback(async (email: string, password: string): Promise<AuthResult> => {
        const { data, error } = await onceMoreIfDropped(() => supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
        if (error || !data.session) return { ok: false, message: friendlyAuthMessage(error?.message) };
        return { ok: true };
    }, []);

    const setAccountPassword = useCallback(async (password: string): Promise<AuthResult> => {
        if (password.length < 8) return { ok: false, message: "Please use a password of at least 8 characters." };
        const { error } = await onceMoreIfDropped(() => supabase.auth.updateUser({ password }));
        if (error) return { ok: false, message: friendlyAuthMessage(error.message) };
        return { ok: true };
    }, []);

    const signOut = useCallback(async () => {
        explicitSignOutInFlight.current = true;
        try {
            // #332 F6: while the session is still valid, forget this device's push address.
            try {
                const { data } = await supabase.auth.getSession();
                await forgetPushToken(data?.session?.access_token);
            } catch { /* never blocks sign-out */ }
            await supabase.auth.signOut();
            // #94: backup belongs to the signed-in person — signing out switches it off.
            await setCloudBackupOn(false);
            // #169: forget the Google account on this device too, so the next
            // sign-in shows the account picker instead of silently reusing it.
            await signOutNativeGoogle();
            // Clear all user-specific local data so a subsequent user on this device starts fresh
            await Promise.allSettled([
                AsyncStorage.removeItem("imotara.companion.memories.v1"),
                AsyncStorage.removeItem("imotara_settings_v1"),
                AsyncStorage.removeItem("imotara_license_tier_v1"),
            ]);
        } finally {
            explicitSignOutInFlight.current = false;
        }
    }, []);

    // ── Guest identity on first use (owner, 27 Nov 2026) ─────────────────────
    const guestSignInRef = useRef<Promise<string | null> | null>(null);
    const ensureGuestToken = useCallback(async (): Promise<string | null> => {
        if (anonymousTokenRef.current) return anonymousTokenRef.current;
        if (guestSignInRef.current) return guestSignInRef.current;
        const attempt = (async () => {
            try {
                // ⛔ Never over an existing session: at app start the stored session may not have
                // been read yet — a real account must never be replaced by a guest.
                const { data } = await supabase.auth.getSession();
                const existing = data.session;
                if (existing) return existing.user?.is_anonymous ? existing.access_token : null;
                anonymousSignInInFlight.current = true;
                const { data: made, error } = await supabase.auth.signInAnonymously();
                if (error) { console.warn("[Auth] Anonymous sign-in failed:", error.message); return null; }
                return made.session?.access_token ?? null;
            } catch (err) {
                console.warn("[Auth] Anonymous sign-in failed:", err);
                return null;
            } finally {
                anonymousSignInInFlight.current = false;
                guestSignInRef.current = null;
            }
        })();
        guestSignInRef.current = attempt;
        return attempt;
    }, []);

    // ── Context value ─────────────────────────────────────────────────────────

    const value: AuthContextValue = {
        status,
        user: session?.user ?? null,
        session,
        accessToken: session?.access_token ?? null,
        anonymousAccessToken: anonymousToken,
        ensureGuestToken,
        signInWithGoogle,
        signInWithApple,
        signOut,
        appleSignInAvailable: appleAvailable,
        requestEmailCode,
        verifyEmailCode,
        signInWithTvToken,
        signInWithEmailPassword,
        setAccountPassword,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
