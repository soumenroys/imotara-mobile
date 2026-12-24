// src/state/SettingsContext.tsx
import React, {
    createContext,
    useContext,
    useState,
    useEffect,
    useRef,
    type ReactNode,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEBUG_UI_ENABLED } from "../config/debug";

// ✅ Licensing gate (read-only awareness for settings layer)
import { fromWebTier, normaliseTier, type LicenseTier } from "../licensing/featureGates";
import { gate } from "../licensing/featureGates";
import { publishLicenseTier } from "../licensing/licenseTierStore";
import type { ToneContextPayload } from "../api/aiClient";
import { supabase } from "../lib/supabase/client";
import { buildApiUrl } from "../config/api";
import { mergeServerProfile } from "../lib/profileMerge";
import { parseBillingIssue, type BillingIssue } from "../licensing/billingIssue";
import { recoverAndroidPurchasesOncePerLaunch } from "../payments/androidPurchaseSafety";
import { appAlert } from "../lib/tv/appAlert";

/**
 * Minimum gap between AUTOMATIC licence re-reads on foreground.
 * Mirrors AUTO_REFETCH_MIN_MS in the web `useLicense.ts` on purpose — the two
 * platforms should not drift. Manual refreshLicense() calls ignore it, because
 * those follow a real event we caused (a completed purchase).
 */
const LICENSE_REFRESH_MIN_MS = 30_000;

type SettingsContextValue = {
    // Emotion insight toggle for Imotara replies
    emotionInsightsEnabled: boolean;
    setEmotionInsightsEnabled: (value: boolean) => void;

    // Quick-panel swipe gestures in Chat screen
    companionPanelEnabled: boolean;
    setCompanionPanelEnabled: (value: boolean) => void;
    planPanelEnabled: boolean;
    setPlanPanelEnabled: (value: boolean) => void;

    // Phase 2.4: History list preference (UI-only)
    showAssistantRepliesInHistory: boolean;
    setShowAssistantRepliesInHistory: (value: boolean) => void;

    // Last known sync info (used for UI hints)
    lastSyncAt: number | null;
    lastSyncStatus: string | null;
    setLastSyncAt: (ts: number | null) => void;
    setLastSyncStatus: (status: string | null) => void;

    /**
     * Mobile Sync Phase 2 — configurable background auto-sync delay.
     *
     * - Value in seconds
     * - Example: 8 → ~8 seconds after new unsynced changes,
     *   HistoryContext may trigger an automatic push to the cloud.
     */
    autoSyncDelaySeconds: number;
    setAutoSyncDelaySeconds: (value: number) => void;

    /**
     * Licensing-aware convenience flag:
     * - FREE → false
     * - Premium tiers → true
     *
     * Read-only. This does NOT trigger billing. It only helps the app respect
     * feature gating (e.g., disabling background cloud sync scheduling).
     */
    cloudSyncAllowed: boolean;

    /**
     * ISO string of when the current trial / subscription expires.
     * Null if not on a timed license.
     */
    licenseExpiresAt: string | null;

    /**
     * "Your last payment didn't go through" — set while an App Store / Google Play
     * subscription is in its billing grace period (web /api/license/status, 6 Nov 2026).
     * ⇒ components/imotara/BillingIssueBanner.tsx. Null otherwise.
     */
    billingIssue: BillingIssue | null;

    /**
     * Optional helper to re-check the current license tier from AsyncStorage
     * and recompute cloudSyncAllowed. Safe to call after setLicenseTier(...) in debug.
     */
    refreshCloudSyncAllowed: () => Promise<void>;

    /**
     * Re-fetch the license row from Supabase and update all in-memory + AsyncStorage state.
     * Call this after a successful in-app purchase.
     */
    refreshLicense: () => Promise<void>;

    /**
     * Global debug-only UI enablement.
     * Read-only. Sourced from src/config/debug.ts
     */
    debugUIEnabled: boolean;

    /**
     * Analysis mode for chat replies:
     * - auto: try cloud, fallback local
     * - cloud: call /api/respond (user-facing parity endpoint)
     * - local: never call cloud (device-only)
     */
    analysisMode: "auto" | "cloud" | "local";
    setAnalysisMode: (value: "auto" | "cloud" | "local") => void;

    /**
     * Optional tone guidance sent to /api/respond for more humanized replies (tone only).
     * Mirrors server contract: toneContext?: ToneContextPayload
     */
    toneContext: ToneContextPayload;
    setToneContext: (value: ToneContextPayload) => void;

    /** True once saved settings have loaded. Writers that must not be overwritten by the load wait for it (#159 age signal). */
    settingsHydrated: boolean;

    /**
     * Local device-only identity scope.
     * Used to prevent different “users” on the same device from seeing each other's local history
     * when chatLinkKey is empty.
     */
    localUserScopeId: string;

    /**
     * Rotate the local scope id (acts like “switch user / new local profile”).
     * Does NOT touch cloud history unless chatLinkKey is also changed elsewhere.
     */
    resetLocalUserScopeId: () => void;

    /**
     * Optional: Cross-device chat link key.
     * If the same key is set on Web + Mobile, remote chat history can match.
     */
    chatLinkKey: string;
    setChatLinkKey: (value: string) => void;

    /** Shows age-appropriate reflections with peer-supportive language. */
    teenMode: boolean;
    setTeenMode: (value: boolean) => void;

    /** Applies strict content filters for child safety. Requires Family/EDU/Enterprise tier. */
    childSafeMode: boolean;
    setChildSafeMode: (value: boolean) => void;

    /** Show "Synced to cloud" / "On this device only" badges on messages. Default false. */
    showSyncBadge: boolean;
    setShowSyncBadge: (value: boolean) => void;

    /** #108 (owner 22 Nov 2026): show the Connect tab. Default FALSE — Connect appears only when switched on. */
    showConnect: boolean;
    setShowConnect: (value: boolean) => void;

    /** Companion reacts to user messages with mood-relevant emoji. Default true. */
    companionReactionsEnabled: boolean;
    setCompanionReactionsEnabled: (value: boolean) => void;

    /** Show hourly feature discovery tips in chat. Default true. */
    featureTipsEnabled: boolean;
    setFeatureTipsEnabled: (value: boolean) => void;

    // ── Phase 5: Org membership awareness ──────────────────────────────────────
    /** Org UUID if user belongs to an organisation, null otherwise. */
    orgId:   string | null;
    /** Display name of the organisation. */
    orgName: string | null;
    /** User's role in the org: owner | admin | member | null */
    orgRole: string | null;
    /** commercial | ngo | edu | govt | null — for a billing-type-aware badge, not just a generic one. */
    orgBillingType: string | null;
};

const SettingsContext = createContext<SettingsContextValue | undefined>(
    undefined
);

const STORAGE_KEY = "imotara_settings_v1";
// Marks the one-time "en" -> "auto" language migration as done. See the note
// where it runs, in the toneContext hydrate below.
const LANG_AUTO_MIGRATED_KEY = "imotara.lang.autoMigrated.v1";
const ORG_CONTEXT_KEY = "imotara_org_context_v1";

// Keep this tiny + safe (no dependency on other files)
function clampDelaySeconds(v: unknown, fallback: number): number {
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return fallback;
    // Keep within the range the rest of the app expects
    return Math.min(Math.max(Math.round(n), 3), 60);
}

function safeBool(v: unknown, fallback: boolean): boolean {
    if (typeof v === "boolean") return v;
    if (v == null) return fallback;
    const s = String(v).trim().toLowerCase();
    if (["1", "true", "yes", "y", "on"].includes(s)) return true;
    if (["0", "false", "no", "n", "off"].includes(s)) return false;
    return fallback;
}

function makeLocalScopeId(): string {
    // Small, dependency-free unique id (good enough for local scoping)
    return `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// ✅ Same key used by HistoryContext (we are only reading it here)
const LICENSE_TIER_KEY = "imotara_license_tier_v1";
const LICENSE_EXPIRES_AT_KEY = "imotara_license_expires_at_v1";

// Delegates to the one list in featureGates.ts — this used to be a hand-written
// copy of the tier union, one of five across the app.
// (isValidTier removed — normaliseTier is what stored values need.)

function normalizeToneContext(value: ToneContextPayload): ToneContextPayload {
    const base: ToneContextPayload = {
        user: { name: "", preferredLang: "auto" },
        companion: {
            enabled: false,
            name: "Imotara",
            relationship: "friend",
            ageTone: undefined,
            gender: undefined,
        },
    };

    const v: any = value && typeof value === "object" ? value : {};

    // Soft-merge into defaults (keeps API-safe shape)
    const merged: any = {
        ...base,
        ...v,
        user: { ...(base as any).user, ...(v.user || {}) },
        companion: { ...(base as any).companion, ...(v.companion || {}) },
    };

    const c: any = merged.companion;

    if (c && typeof c === "object") {
        // ✅ Accept legacy keys from older builds (backward compatible)
        if (c.gender == null && c.genderTone != null) c.gender = c.genderTone;
        if (c.relationship == null && c.relationshipTone != null)
            c.relationship = c.relationshipTone;

        // ✅ Keep parity if one of them exists (server may log/use both)
        if (c.ageTone == null && c.ageRange != null) c.ageTone = c.ageRange;
        if (c.ageRange == null && c.ageTone != null) c.ageRange = c.ageTone;

        // ✅ Normalize companion name when enabled
        const enabled = !!c.enabled;
        const name = typeof c.name === "string" ? c.name.trim() : "";
        if (enabled && !name) c.name = "Imotara";
    }

    return merged as ToneContextPayload;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
    // Keep your original defaults (non-breaking)
    const [emotionInsightsEnabled, _setEmotionInsightsEnabled] = useState(true);
    const [companionPanelEnabled, _setCompanionPanelEnabled] = useState(true);
    const [planPanelEnabled, _setPlanPanelEnabled] = useState(true);
    const [teenMode, _setTeenMode] = useState(false);
    const [childSafeMode, _setChildSafeMode] = useState(false);
    const [showSyncBadge, _setShowSyncBadge] = useState(false); // default: hidden
    const [showConnect, _setShowConnect] = useState(false); // #108: default OFF (owner 22 Nov 2026)
    const [companionReactionsEnabled, _setCompanionReactionsEnabled] = useState(true); // default: on
    const [featureTipsEnabled, _setFeatureTipsEnabled] = useState(true); // default: visible

    // Phase 2.4: History list preference (default: hide assistant replies)
    const [showAssistantRepliesInHistory, _setShowAssistantRepliesInHistory] =
        useState(false);
    const [lastSyncAt, _setLastSyncAt] = useState<number | null>(null);
    const [lastSyncStatus, _setLastSyncStatus] = useState<string | null>(null);

    // Default auto-sync delay: 8 seconds
    const [autoSyncDelaySeconds, _setAutoSyncDelaySeconds] =
        useState<number>(8);

    // ✅ New: explicit analysis mode control
    const [analysisMode, _setAnalysisMode] = useState<"auto" | "cloud" | "local">(
        "cloud"
    );

    // ✅ New: tone context guidance (tone only; safe defaults)
    const [toneContext, _setToneContext] = useState<ToneContextPayload>({
        user: { name: "", preferredLang: "auto" },
        companion: {
            enabled: false,
            name: "Imotara",
            relationship: "friend",
            // ✅ undefined means “prefer not to say” (TS-safe, API-safe)
            ageTone: undefined,
            // ✅ payload uses `gender`, not `genderTone`
            gender: undefined,
        },
    });

    // ✅ Local device-only scope (prevents cross-user leakage when chatLinkKey is empty)
    const [localUserScopeId, _setLocalUserScopeId] = useState<string>(makeLocalScopeId());

    // ✅ Cross-device chat link key (optional)
    const [chatLinkKey, _setChatLinkKey] = useState<string>("");

    const [hydrated, setHydrated] = useState(false);


    // ✅ Licensing-derived flag (default FREE behavior: device-only)
    const [cloudSyncAllowed, setCloudSyncAllowed] = useState<boolean>(false);
    const [licenseExpiresAt, setLicenseExpiresAt] = useState<string | null>(null);
    const [billingIssue, setBillingIssue] = useState<BillingIssue | null>(null);
    const [orgId,   setOrgId]   = useState<string | null>(null);
    const [orgName, setOrgName] = useState<string | null>(null);
    const [orgRole, setOrgRole] = useState<string | null>(null);
    const [orgBillingType, setOrgBillingType] = useState<string | null>(null);

    const refreshCloudSyncAllowed = async () => {
        try {
            const rawTier = await AsyncStorage.getItem(LICENSE_TIER_KEY);
            // 🔴 normaliseTier, NOT isValidTier — devices store "PREMIUM".
            const tier: LicenseTier = normaliseTier(rawTier);
            const g = gate("CLOUD_SYNC", tier);
            setCloudSyncAllowed(g.enabled);
        } catch (e) {
            setCloudSyncAllowed(false);
            if (DEBUG_UI_ENABLED) console.warn("License gate refresh failed:", e);
        }
    };

    /**
     * 🔴 `sessionOverride` EXISTS TO AVOID A DEADLOCK — do not remove it.
     *
     * supabase-js serialises auth work behind an internal lock. Calling ANY
     * `supabase.auth.*` method from inside an `onAuthStateChange` callback
     * re-enters that lock and **hangs forever** — the same trap recorded in
     * [[ios_auth_lock_deadlock_2026_09_06]].
     *
     * Observed on Android 1.4.5, 2026-10-03, with the probes that found it:
     *     [LICDBG] refreshLicense: start
     *     [LICDBG] refreshLicense: start
     *     (no "getSession returned" — ever)
     *
     * ⚠️ WORSE THAN ONE LOST REFRESH. The lock stays wedged, so EVERY later
     * caller — the AppState foreground re-read, and the "Already purchased?
     * Tap to check your plan" button — hangs on the same line. A user who
     * signs in sees **Free**, and the one control offered to fix it does
     * nothing. Only a cold restart recovers, which nobody thinks to try.
     * (What made it look benign: a cold restart shows the right tier, but
     * that is the STALE AsyncStorage value, not a successful fetch.)
     *
     * ⇒ `onAuthStateChange` already RECEIVES the session. Pass it in rather
     * than asking supabase for the thing it just handed us.
     */
    const refreshLicense = async (sessionOverride?: { user?: { id?: string }; access_token?: string } | null) => {
        try {
            const session = sessionOverride ?? (await supabase.auth.getSession()).data.session;
            if (!session?.user?.id || !session.access_token) return;

            // Use /api/license/status which calls resolveUserTier() — correctly handles
            // pool_assignment > org_override > org_tier > personal > free priority chain.
            // Direct DB reads miss pool assignments and tier overrides.
            const statusRes = await fetch(buildApiUrl("/api/license/status"), {
                method: "GET",
                headers: { Authorization: `Bearer ${session.access_token}` },
            });

            if (!statusRes.ok) return;
            const statusData = await statusRes.json();
            const lic = statusData?.license;
            if (!lic) return;

            // The web↔mobile vocabulary bridge. One function, one place —
            // this used to be a hand-written chain, one of six copies.
            const mobileTier: LicenseTier = fromWebTier(lic.tier);
            const expiresAt: string | null = lic.expiresAt ?? null;

            // Fake licRow for org context lookup below
            const licOrgId = statusData?.org?.orgId ?? null;

            await AsyncStorage.setItem(LICENSE_TIER_KEY, mobileTier);
            // 🔴 AsyncStorage is NOT an event bus. HistoryContext read this key
            // once at hydration and would never see this write, so the chat
            // header stayed on its "FREE" default while this said Plus.
            publishLicenseTier(mobileTier);
            if (expiresAt) {
                await AsyncStorage.setItem(LICENSE_EXPIRES_AT_KEY, expiresAt);
            } else {
                await AsyncStorage.removeItem(LICENSE_EXPIRES_AT_KEY);
            }

            setCloudSyncAllowed(gate("CLOUD_SYNC", mobileTier).enabled);
            setLicenseExpiresAt(expiresAt);
            // 🔑 Grace-period notice (6 Nov 2026). Additive field — an older server omits it ⇒ null.
            setBillingIssue(parseBillingIssue(statusData?.billingIssue));

            // ── Phase 5: org membership awareness (from /api/license/status response) ──
            if (licOrgId) {
                try {
                    const orgCtx = statusData?.org;
                    const orgName = orgCtx?.orgName ?? null;
                    const orgRole = orgCtx?.orgRole ?? null;
                    const orgBillingType = orgCtx?.billingType ?? null;
                    setOrgId(licOrgId);
                    setOrgName(orgName);
                    setOrgRole(orgRole);
                    setOrgBillingType(orgBillingType);
                    await AsyncStorage.setItem(ORG_CONTEXT_KEY, JSON.stringify({ orgId: licOrgId, orgName, orgRole, orgBillingType }));
                } catch { /* fail open */ }
            } else {
                setOrgId(null); setOrgName(null); setOrgRole(null); setOrgBillingType(null);
                await AsyncStorage.removeItem(ORG_CONTEXT_KEY);
            }
        } catch {
            // fail-open
        }
    };


    // ---- B1: re-read the licence when the app comes back to the foreground ----
    //
    // 🔴 WHY. Before this, mobile refreshed the licence on startup, after its OWN
    // purchase, and nowhere else. So a user who bought Plus on the WEB and then
    // switched to the phone kept seeing the old tier until they fully killed and
    // relaunched the app — backgrounding was not enough. The owner's ask was
    // explicit: it should reflect automatically across web, Android and iOS.
    //
    // Web already does exactly this, via visibilitychange/focus in
    // `useLicense.ts`. This is the mobile half of the same idea, deliberately
    // mirroring it — including the 30 s throttle — so the two platforms behave
    // the same rather than drifting.
    //
    // ⚠️ NOT a push. A licence change still only lands when the app is opened or
    // foregrounded. True push would need Supabase Realtime on the `licenses`
    // row, which means RLS and a publication on a security-sensitive table.
    // Foregrounding covers the case people actually hit — pay on one device,
    // pick up the other — at a fraction of the risk.
    useEffect(() => {
        let lastAuto = Date.now();
        const sub = AppState.addEventListener("change", (next) => {
            if (next !== "active") return;
            if (Date.now() - lastAuto < LICENSE_REFRESH_MIN_MS) return;
            lastAuto = Date.now();
            // Fire-and-forget: refreshLicense already fails open, and a licence
            // re-read must never be able to interrupt what the user is doing.
            refreshLicense().catch(() => {});
        });
        return () => sub.remove();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);


    // ---- LIC-6 + LIC-7: sync real license tier + expiry from Supabase on sign-in ----
    // Fires on: SIGNED_IN, INITIAL_SESSION (app startup with existing session),
    // TOKEN_REFRESHED — all restore the real tier from Supabase including after reinstall.
    // #94 "keep, but hide" (owner, 14 Nov 2026): who this person IS must not outlive their
    // session. Found in the simulator: after sign-out the guest's replies still said "Ray" —
    // signOut() removes the stored settings, but this context saves its in-memory copy
    // straight back. The server keeps the profile (api/profile/sync) and the Settings pull
    // refills EMPTY fields at the next sign-in; empty fields are never pushed, so clearing
    // them here cannot erase the server copy. Language + companion choices stay (device).
    const hadRealSessionRef = useRef(false);
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                if (event === "SIGNED_OUT" && hadRealSessionRef.current) {
                    hadRealSessionRef.current = false;
                    _setToneContext((prev) => ({
                        ...prev,
                        user: { ...prev.user, name: "", ageTone: undefined, gender: undefined, responseStyle: undefined },
                    }));
                    return;
                }
                if (session?.user?.id) hadRealSessionRef.current = !session.user.is_anonymous;
                if (!session?.user?.id) return;

                // #94: bring the person's profile back at sign-in (and on app start) — not
                // only when the Settings screen happens to be opened. Same merge rule as
                // Settings: a non-empty local value wins, the server fills empty fields.
                // A plain fetch with the token we were handed — no supabase.auth call here.
                if (!session.user.is_anonymous && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
                    fetch(buildApiUrl("/api/profile/sync"), { headers: { Authorization: `Bearer ${session.access_token}` } })
                        .then((r) => (r.ok ? r.json() : null))
                        .then((data) => {
                            const srv = data?.toneContext;
                            if (!srv) return;
                            _setToneContext((prev) => normalizeToneContext(mergeServerProfile(prev, srv) as ToneContextPayload));
                        })
                        .catch(() => { /* best effort — Settings retries when opened */ });
                }

                // Auto-populate chatLinkKey with the user's auth ID on first sign-in
                // so cloud history pull works cross-device without manual setup.
                // Read from AsyncStorage directly to avoid stale closure state.
                try {
                    const raw = await AsyncStorage.getItem(STORAGE_KEY);
                    const existingKey = raw ? (JSON.parse(raw) as any)?.chatLinkKey : null;
                    if (!existingKey?.trim()) {
                        _setChatLinkKey(session.user.id.slice(0, 80));
                    }
                } catch {
                    // Non-fatal — chatLinkKey will remain empty and pull will be skipped this session
                }

                // Delegates to refreshLicense() (hits /api/license/status, the
                // authoritative resolveUserTier() source) rather than a direct
                // Supabase query, so org context (orgId/orgName/orgRole) — and
                // pool assignments / tier overrides — stay in sync on every
                // auth event, not just once at app-launch hydration. Previously
                // this ran its own lighter tier-only query that never touched
                // org fields, so a mid-session org membership change (e.g.
                // removed from org) left a stale "Managed by" badge showing
                // until the next full app restart.
                // 🔴 Pass the session through. Calling refreshLicense() with no
                // argument would make it call supabase.auth.getSession() from
                // inside this very callback, which deadlocks — see the comment
                // on refreshLicense.
                await refreshLicense(session);

                // 🔴 ANDROID: GRANT WHAT WAS PAID WHILE NOBODY WAS LISTENING (27 Nov 2026).
                // The purchase listener lives only inside UpgradeSheet, so a pending payment
                // that completed later — or a purchase whose verify failed — was never sent to
                // the server again. Once per launch, for a real (non-guest) account, sweep
                // Play's unfinished purchases (androidPurchaseSafety.ts). Fire-and-forget:
                // never awaited here, no supabase.auth call (we pass the token we were handed —
                // see the deadlock note on refreshLicense), silent unless something was granted.
                if (!session.user.is_anonymous && session.access_token && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
                    const sweep = recoverAndroidPurchasesOncePerLaunch(session.access_token);
                    sweep?.then(async (r) => {
                        if (r.grantedPlans + r.grantedCredits === 0) return;
                        await refreshLicense(session);
                        appAlert(
                            r.grantedPlans > 0 ? "You're all set!" : "Credits added!",
                            r.grantedPlans > 0
                                ? "Your payment has gone through and Plus is now on. Thank you."
                                : "Your payment has gone through and your credits have been added to your account.",
                        );
                    }).catch(() => { /* fail-open: the next launch tries again */ });
                }
            }
        );
        return () => subscription.unsubscribe();
    }, []);

    // ---- Hydrate once ----
    useEffect(() => {
        let alive = true;

        const hydrate = async () => {
            try {
                // ✅ hydrate settings + compute license gate in parallel
                const [raw, rawTier, rawExpiresAt, rawOrg, rawLangMigrated] = await Promise.all([
                    AsyncStorage.getItem(STORAGE_KEY),
                    AsyncStorage.getItem(LICENSE_TIER_KEY),
                    AsyncStorage.getItem(LICENSE_EXPIRES_AT_KEY),
                    AsyncStorage.getItem(ORG_CONTEXT_KEY),
                    AsyncStorage.getItem(LANG_AUTO_MIGRATED_KEY),
                ]);
                const langMigrated = rawLangMigrated === "1";

                // ── Phase 5: restore org context from cache ───────────────────
                if (alive && rawOrg) {
                    try {
                        const orgCtx = JSON.parse(rawOrg);
                        if (orgCtx?.orgId)   setOrgId(orgCtx.orgId);
                        if (orgCtx?.orgName) setOrgName(orgCtx.orgName);
                        if (orgCtx?.orgRole) setOrgRole(orgCtx.orgRole);
                        if (orgCtx?.orgBillingType) setOrgBillingType(orgCtx.orgBillingType);
                    } catch { /* ignore */ }
                }

                // 1) Settings payload
                if (raw) {
                    const parsed = JSON.parse(raw);

                    if (alive && parsed && typeof parsed === "object") {
                        if ("emotionInsightsEnabled" in parsed) {
                            _setEmotionInsightsEnabled(
                                safeBool(parsed.emotionInsightsEnabled, true)
                            );
                        }

                        if ("companionPanelEnabled" in parsed) {
                            _setCompanionPanelEnabled(safeBool((parsed as any).companionPanelEnabled, true));
                        }

                        if ("planPanelEnabled" in parsed) {
                            _setPlanPanelEnabled(safeBool((parsed as any).planPanelEnabled, true));
                        }

                        if ("teenMode" in parsed) {
                            _setTeenMode(safeBool((parsed as any).teenMode, false));
                        }

                        if ("childSafeMode" in parsed) {
                            _setChildSafeMode(safeBool((parsed as any).childSafeMode, false));
                        }

                        if ("showSyncBadge" in parsed) {
                            _setShowSyncBadge(safeBool((parsed as any).showSyncBadge, false));
                        }

                        if ("showConnect" in parsed) {
                            _setShowConnect(safeBool((parsed as any).showConnect, false));
                        }

                        if ("companionReactionsEnabled" in parsed) {
                            _setCompanionReactionsEnabled(safeBool((parsed as any).companionReactionsEnabled, true));
                        }

                        if ("featureTipsEnabled" in parsed) {
                            _setFeatureTipsEnabled(safeBool((parsed as any).featureTipsEnabled, true));
                        }

                        if ("showAssistantRepliesInHistory" in parsed) {
                            _setShowAssistantRepliesInHistory(
                                safeBool((parsed as any).showAssistantRepliesInHistory, false)
                            );
                        }

                        if ("autoSyncDelaySeconds" in parsed) {
                            _setAutoSyncDelaySeconds(
                                clampDelaySeconds(parsed.autoSyncDelaySeconds, 8)
                            );
                        }

                        // Restore analysis mode (backward compatible)
                        if ("analysisMode" in parsed) {
                            const v = String((parsed as any).analysisMode || "").toLowerCase();
                            if (v === "auto" || v === "cloud" || v === "local") {
                                _setAnalysisMode(v);
                            }
                        }

                        // Restore tone context (soft-merge into defaults + normalize)
                        if ("toneContext" in parsed) {
                            const v = (parsed as any).toneContext;
                            if (v && typeof v === "object") {
                                _setToneContext((prev) => {
                                    const merged: ToneContextPayload = {
                                        ...prev,
                                        ...v,
                                        user: { ...(prev.user || {}), ...(v.user || {}) },
                                        companion: {
                                            ...(prev.companion || {}),
                                            ...(v.companion || {}),
                                        },
                                    };

                                    // ONE-TIME: a stored "en" becomes "auto".
                                    //
                                    // preferredLang defaulted to "en" and this
                                    // payload is persisted on every settings
                                    // change, so every existing user has
                                    // "en" written whether they chose it or
                                    // not — and a stored "en" cannot be told
                                    // apart from a chosen one. Since the
                                    // picker already showed English selected,
                                    // choosing it was a no-op, so a stored
                                    // "en" is almost always "never chose".
                                    // Left as-is, those users keep getting
                                    // English replies to Bengali and Hindi
                                    // (device-verified 2026-09-11).
                                    //
                                    // The trade: someone who switched to
                                    // another language and deliberately back
                                    // to English now gets Auto. They can
                                    // re-pick English, and unlike before that
                                    // choice is now meaningful and sticks.
                                    // Runs once, guarded by LANG_AUTO_MIGRATED_KEY.
                                    if (!langMigrated && merged.user?.preferredLang === "en") {
                                        merged.user = { ...merged.user, preferredLang: "auto" };
                                    }
                                    if (!langMigrated) {
                                        // Set regardless of whether anything changed, so a
                                        // user who had already chosen a non-English language
                                        // is never re-examined on a later launch.
                                        AsyncStorage.setItem(LANG_AUTO_MIGRATED_KEY, "1").catch(() => {});
                                    }

                                    // ✅ Normalize companion name when enabled (prevents empty name from old storage)
                                    if (
                                        merged.companion &&
                                        typeof merged.companion === "object" &&
                                        merged.companion.enabled
                                    ) {
                                        const name =
                                            typeof merged.companion.name === "string"
                                                ? merged.companion.name.trim()
                                                : "";

                                        if (!name) {
                                            merged.companion = {
                                                ...merged.companion,
                                                name: "Imotara",
                                            };
                                        }
                                    }

                                    return merged;
                                });
                            }
                        }

                        // Restore chat link key (optional)
                        if ("chatLinkKey" in parsed) {
                            const v = (parsed as any).chatLinkKey;
                            if (typeof v === "string") {
                                _setChatLinkKey(v.trim().slice(0, 80));
                            }
                        }

                        // Restore local user scope id (optional; added later)
                        if ("localUserScopeId" in parsed) {
                            const v = (parsed as any).localUserScopeId;
                            if (typeof v === "string" && v.trim()) {
                                _setLocalUserScopeId(v.trim().slice(0, 80));
                            }
                        }

                        if ("lastSyncAt" in parsed) {
                            const v = parsed.lastSyncAt;
                            _setLastSyncAt(typeof v === "number" ? v : null);
                        }


                        if ("lastSyncStatus" in parsed) {
                            const v = parsed.lastSyncStatus;
                            _setLastSyncStatus(typeof v === "string" ? v : null);
                        }
                    }
                }

                // Ensure localUserScopeId is always present even for older installs
                if (alive) {
                    _setLocalUserScopeId((prev) => (prev && prev.trim() ? prev : makeLocalScopeId()));
                }

                // 2) License tier — read from AsyncStorage first (fast path)
                //
                // 🔴 normaliseTier, NOT isValidTier. Every device installed before
                // 2026-09-17 has "PREMIUM" in this key; isLicenseTier now returns
                // false for it, so a validity check would silently drop every
                // existing paid user to FREE — and only a store release could undo it.
                const localTier: LicenseTier = normaliseTier(rawTier);
                // Heal the cache in place so the legacy value stops circulating.
                if (rawTier && rawTier !== localTier) {
                    AsyncStorage.setItem(LICENSE_TIER_KEY, localTier).catch(() => {});
                }
                if (alive) {
                    setCloudSyncAllowed(gate("CLOUD_SYNC", localTier).enabled);
                    setLicenseExpiresAt(rawExpiresAt ?? null);
                    // Announce the hydrated value too: on a cold start this is
                    // what everyone should be showing until the refresh lands.
                    publishLicenseTier(localTier);
                }

                // 3) Always sync real license from Supabase on startup if signed in.
                //    Handles reinstall (AsyncStorage cleared) and cases where
                //    onAuthStateChange INITIAL_SESSION fires before this hydration.
                //    Fire-and-forget — doesn't block hydration completing.
                supabase.auth.getSession().then(({ data: { session } }) => {
                    if (session?.user?.id && alive) {
                        refreshLicense().catch(() => {});
                    }
                }).catch(() => {});

            } catch (e) {
                // Non-fatal; keep defaults
                if (DEBUG_UI_ENABLED) console.warn("Settings hydrate failed:", e);
                if (alive) setCloudSyncAllowed(false);
            } finally {
                if (alive) setHydrated(true);
            }
        };

        hydrate();

        return () => {
            alive = false;
        };
    }, []);

    // ---- Persist on change (after hydration) ----
    useEffect(() => {
        if (!hydrated) return;

        const payload = {
            emotionInsightsEnabled,
            companionPanelEnabled,
            planPanelEnabled,
            teenMode,
            childSafeMode,
            showSyncBadge,
            showConnect,
            companionReactionsEnabled,
            featureTipsEnabled,
            showAssistantRepliesInHistory,
            autoSyncDelaySeconds,
            lastSyncAt,
            lastSyncStatus,

            // ✅ New
            analysisMode,
            toneContext,

            // ✅ Local device-only scope (prevents cross-user leakage when chatLinkKey is empty)
            localUserScopeId,

            // ✅ Optional: cross-device chat link key
            chatLinkKey,
        };

        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch((e) => {
            if (DEBUG_UI_ENABLED) console.warn("Settings save failed:", e);
        });
    }, [
        hydrated,
        emotionInsightsEnabled,
        companionPanelEnabled,
        planPanelEnabled,
        teenMode,
        showSyncBadge,
        showConnect,
        companionReactionsEnabled,
        featureTipsEnabled,
        showAssistantRepliesInHistory,
        autoSyncDelaySeconds,
        lastSyncAt,
        lastSyncStatus,
        analysisMode,
        toneContext,
        localUserScopeId,
        chatLinkKey,
    ]);

    // ---- Wrapped setters (non-breaking; same signatures) ----
    const setEmotionInsightsEnabled = (value: boolean) => {
        _setEmotionInsightsEnabled(!!value);
    };

    const setCompanionPanelEnabled = (value: boolean) => {
        _setCompanionPanelEnabled(!!value);
    };

    const setPlanPanelEnabled = (value: boolean) => {
        _setPlanPanelEnabled(!!value);
    };

    const setTeenMode = (value: boolean) => {
        _setTeenMode(!!value);
    };

    const setChildSafeMode = (value: boolean) => {
        _setChildSafeMode(!!value);
    };

    const setShowSyncBadge = (value: boolean) => {
        _setShowSyncBadge(!!value);
    };

    const setShowConnect = (value: boolean) => {
        _setShowConnect(!!value);
    };

    const setCompanionReactionsEnabled = (value: boolean) => {
        _setCompanionReactionsEnabled(!!value);
    };

    const setFeatureTipsEnabled = (value: boolean) => {
        _setFeatureTipsEnabled(!!value);
    };

    const setShowAssistantRepliesInHistory = (value: boolean) => {
        _setShowAssistantRepliesInHistory(!!value);
    };

    const setAutoSyncDelaySeconds = (value: number) => {
        _setAutoSyncDelaySeconds(clampDelaySeconds(value, 8));
    };

    const setLastSyncAt = (ts: number | null) => {
        _setLastSyncAt(typeof ts === "number" ? ts : null);
    };

    const setLastSyncStatus = (status: string | null) => {
        const next = typeof status === "string" ? status : null;

        // ✅ Only update when changed (prevents repeated renders / status spam)
        _setLastSyncStatus((prev) => (prev === next ? prev : next));
    };


    const setAnalysisMode = (value: "auto" | "cloud" | "local") => {
        const v = String(value).toLowerCase();
        if (v === "auto" || v === "cloud" || v === "local") {
            _setAnalysisMode(v as "auto" | "cloud" | "local");
        }
    };

    // ✅ Normalize toneContext into the shape our cloud API expects
    // - keeps backward compatibility with older stored keys (genderTone/ageTone)
    // - prevents enabled companion with empty name
    // - keeps both ageRange + ageTone in sync
    const normalizeToneContext = (value: ToneContextPayload): ToneContextPayload => {
        if (!value || typeof value !== "object") return value;

        const next: ToneContextPayload = { ...value };

        if (next.companion && typeof next.companion === "object") {
            const c: any = { ...(next.companion as any) };

            c.enabled = !!c.enabled;

            const rawName = typeof c.name === "string" ? c.name.trim() : "";
            if (c.enabled && !rawName) c.name = "Imotara";

            // Back-compat: genderTone -> gender
            if (!c.gender && c.genderTone) c.gender = c.genderTone;
            if (c.gender && !c.genderTone) c.genderTone = c.gender;
            // Cleanup junk key (we keep only `gender` in the outbound payload elsewhere)
            if ("genderTone" in c) delete c.genderTone;

            // Back-compat: ageTone <-> ageRange
            if (!c.ageRange && c.ageTone) c.ageRange = c.ageTone;
            if (!c.ageTone && c.ageRange) c.ageTone = c.ageRange;

            next.companion = c;
        }

        return next;
    };

    const setToneContext = (value: ToneContextPayload) => {
        if (!value || typeof value !== "object") return;
        _setToneContext(normalizeToneContext(value));
    };

    const setChatLinkKey = (value: string) => {
        const v = typeof value === "string" ? value.trim() : "";
        _setChatLinkKey(v.slice(0, 80));
    };

    const resetLocalUserScopeId = () => {
        _setLocalUserScopeId(makeLocalScopeId());
    };

    return (
        <SettingsContext.Provider
            value={{
                emotionInsightsEnabled,
                setEmotionInsightsEnabled,
                companionPanelEnabled,
                setCompanionPanelEnabled,
                planPanelEnabled,
                setPlanPanelEnabled,
                showAssistantRepliesInHistory,
                setShowAssistantRepliesInHistory,
                lastSyncAt,
                lastSyncStatus,
                setLastSyncAt,
                setLastSyncStatus,
                autoSyncDelaySeconds,
                setAutoSyncDelaySeconds,
                cloudSyncAllowed,
                licenseExpiresAt,
                billingIssue,
                refreshCloudSyncAllowed,
                refreshLicense,
                debugUIEnabled: DEBUG_UI_ENABLED,
                analysisMode,
                setAnalysisMode,
                toneContext,
                setToneContext,
                settingsHydrated: hydrated,
                localUserScopeId,
                resetLocalUserScopeId,
                chatLinkKey,
                setChatLinkKey,
                teenMode,
                setTeenMode,
                childSafeMode,
                setChildSafeMode,
                showSyncBadge,
                setShowSyncBadge,
                showConnect,
                setShowConnect,
                companionReactionsEnabled,
                setCompanionReactionsEnabled,
                featureTipsEnabled,
                setFeatureTipsEnabled,
                orgId,
                orgName,
                orgRole,
                orgBillingType,
            }}
        >
            {children}
        </SettingsContext.Provider>
    );
}

export function useSettings() {
    const ctx = useContext(SettingsContext);
    if (!ctx) {
        throw new Error("useSettings must be used within a SettingsProvider");
    }
    return ctx;
}
