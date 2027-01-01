// src/state/HistoryContext.tsx
import React, {
    createContext,
    useContext,
    useState,
    useEffect,
    useRef,
    useCallback,
    useMemo,
    type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { onTokensAnswered, tokensAnswered, tokensOn } from "../payments/tokenStatus";
import { useCloudBackup } from "../lib/cloudBackup";
import {
    pushRemoteHistory,
    fetchRemoteHistorySince,
    type PushRemoteHistoryResult,
    type FetchRemoteHistoryResult,
} from "../api/historyClient";

import { fetchRemoteChatMessages } from "../api/aiClient";

/** Merge two timestamp-sorted arrays in O(n+m) instead of O((n+m) log(n+m)). */
function mergeSorted<T extends { timestamp?: number }>(a: T[], b: T[]): T[] {
    const result: T[] = [];
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
        if ((a[i].timestamp ?? 0) <= (b[j].timestamp ?? 0)) result.push(a[i++]);
        else result.push(b[j++]);
    }
    while (i < a.length) result.push(a[i++]);
    while (j < b.length) result.push(b[j++]);
    return result;
}


import { useSettings } from "./SettingsContext";
import { useAuth } from "../auth/AuthContext";
import { storageKeyFor, mergeGuestIntoAccount, carriesOverOnScopeSwitch, type HistoryScopeState } from "./historyScope";
import { DEBUG_UI_ENABLED } from "../config/debug";

// ✅ Licensing gates (foundation)
import { normaliseTier, type LicenseTier } from "../licensing/featureGates";
import { gate } from "../licensing/featureGates";
import { publishLicenseTier, subscribeLicenseTier } from "../licensing/licenseTierStore";

export type HistoryItem = {
    id: string;
    text: string;
    from: "user" | "bot";
    timestamp: number;

    // ✅ Additive: persist emotion for UI chips/history parity
    emotion?: string;
    intensity?: number;

    /**
     * Lite sync metadata:
     * - undefined or false → only known locally
     * - true → this record is known to exist in the cloud as well
     */
    isSynced?: boolean;

    /** Conversation thread this message belongs to. Defaults to DEFAULT_THREAD_ID. */
    threadId?: string;
};

export type ConversationThread = {
    id: string;
    title: string;
    createdAt: number;
};

/** All messages without an explicit threadId belong here (safe migration anchor). */
export const DEFAULT_THREAD_ID = "default";


type MergeRemoteResult = {
    /** How many raw items were passed in (if array). */
    totalRemote: number;
    /** How many of those were valid after normalization. */
    normalized: number;
    /** How many new records were actually added (non-duplicates). */
    added: number;
};

type HistoryContextValue = {
    history: HistoryItem[];
    addToHistory: (item: HistoryItem) => void;
    clearHistory: () => void;
    deleteFromHistory: (id: string) => void;

    /**
     * Best-effort sync of current history to the backend.
     * Only pushes unsynced records; on success, marks them as synced.
     * Never throws; returns a small status object instead.
     */
    pushHistoryToRemote: () => Promise<PushRemoteHistoryResult>;

    /**
     * Additive helper for lifecycle/manual triggers:
     * - Deduped and timer-safe
     * - Clears pending autosync timer before running
     */
    runSync: (opts?: { reason?: string }) => Promise<PushRemoteHistoryResult>;

    /**
     * Alias for runSync (for flexible callers).
     */
    syncNow: (opts?: { reason?: string }) => Promise<PushRemoteHistoryResult>;

    /**
     * Merge raw remote history items into the local store.
     * - Normalizes arbitrary backend shapes into HistoryItem
     * - Skips invalid / empty entries
     * - Avoids duplicates by id
     * - Marks merged records as isSynced: true
     */
    mergeRemoteHistory: (rawItems: unknown[]) => MergeRemoteResult;

    /**
     * Lite sync status for Mobile Sync Phase 2:
     * - isSyncing: true while a push is in flight
     * - lastSyncResult: last push result (ok/error)
     * - lastSyncAt: timestamp of last completed push (success or failure)
     * - hasUnsyncedChanges: derived flag (any !isSynced items)
     */
    isSyncing: boolean;
    lastSyncResult: PushRemoteHistoryResult | null;
    lastSyncAt: number | null;
    hasUnsyncedChanges: boolean;

    /**
     * Pairs of items that look like duplicates (same sender, same text fingerprint,
     * timestamps within 60 s, different IDs). Typically arise when the same message
     * arrives from both a local write and a remote pull.
     */
    potentialDuplicates: Array<[HistoryItem, HistoryItem]>;

    /**
     * Licensing state (foundation):
     * Default: FREE
     * Persisted in AsyncStorage so it survives app restarts.
     */
    licenseTier: LicenseTier;
    /**
     * The tier as it should be DISPLAYED. Equals `licenseTier` except when the
     * user is definitively signed out, where it is FREE — so a session-less
     * device never claims a paid plan from a stale cache.
     * ⚠️ Display only; `licenseTier` still drives gate().
     */
    displayLicenseTier: LicenseTier;
    setLicenseTier: (tier: LicenseTier) => void;

    /** All conversation threads for the current scope. */
    threads: ConversationThread[];
    /** ID of the currently active thread. */
    activeThreadId: string;
    /** Messages belonging to the active thread only. */
    activeHistory: HistoryItem[];
    /** Create a new thread and make it active. Returns the new thread id. */
    startNewThread: (title?: string) => string;
    /** Switch to an existing thread by id. */
    setActiveThreadId: (id: string) => void;
    /** Rename a thread. */
    renameThread: (id: string, title: string) => void;
    /** Delete a thread and all its messages. */
    deleteThread: (id: string) => void;
};

// Base keys (scoped per chatLinkKey when present)
const STORAGE_KEY_BASE = "imotara_history_v1";

// ✅ Cursor for remote history incremental sync (also should be scoped)
const HISTORY_REMOTE_SINCE_KEY_BASE = "imotara_history_remote_since_v1";

// Thread list storage key (scoped per scope, same as history)
const THREADS_KEY_BASE = "imotara_threads_v1";

/**
 * Storage keys must be scoped so different identities don't see each other's history.
 * - If chatLinkKey exists: use per-scope key
 * - Else: fall back to local-only bucket
 */
/**
 * Storage keys must be scoped so different identities don't see each other's history.
 * - If chatLinkKey exists: use per-scope key (cross-device)
 * - Else: use device-local scope id (prevents cross-user leakage on same device)
 *
 * We keep a legacy local key for safe migration from older builds.
 */
function legacyLocalKey(base: string) {
    return `${base}:local`;
}

function scopedKey(base: string, chatLinkKey: unknown, localUserScopeId: unknown) {
    // The guest layout — ONE definition, shared with the account-aware key (./historyScope).
    return storageKeyFor(base, "", chatLinkKey, localUserScopeId);
}


// ✅ Separate storage key for licensing
const LICENSE_TIER_KEY = "imotara_license_tier_v1";

// ⛔ RETIRED (#94, owner 14 Nov 2026): the launch-wide override
// EXPO_PUBLIC_LAUNCH_CLOUD_SYNC_FREE_FOR_ALL synced EVERYONE's history. Cloud
// backup is now opt-in ⇒ `cloudBackupActive` below (lib/cloudBackup). The env
// var may still be set in eas.json; nothing reads it any more.

// ✅ Validation helper (keeps stored values safe)
// Delegates to the one list in featureGates.ts — this used to be a hand-written
// copy of the tier union, one of five across the app.
// (isValidTier removed — normaliseTier is what stored values need.)

const HistoryContext = createContext<HistoryContextValue | undefined>(
    undefined
);

function debugWarn(...args: any[]) {
    if (DEBUG_UI_ENABLED) console.warn(...args);
}
function debugLog(...args: any[]) {
    if (DEBUG_UI_ENABLED) console.log(...args);
}

/**
 * Normalize any incoming remote object to a strict HistoryItem shape.
 * This is intentionally permissive so it can handle:
 * - Direct chat records from /api/history
 * - Analysis-like objects with `summary` / `reflections`
 * - Older shapes that used `message`, `content`, etc.
 */
function normalizeRemoteItem(raw: any): HistoryItem | null {
    if (!raw || typeof raw !== "object") return null;

    const pickStr = (v: any): string => (typeof v === "string" ? v : "");

    // ----- 1) Extract text (many fallbacks) -----
    let text: string =
        pickStr(raw.text) ||
        pickStr(raw.message) || // backend commonly uses this
        pickStr(raw.content) ||
        pickStr(raw.body) ||
        pickStr(raw.prompt) ||
        "";

    // Try reflections[0].text if still empty
    if (
        !text.trim() &&
        Array.isArray(raw.reflections) &&
        raw.reflections.length > 0
    ) {
        const first = raw.reflections[0];
        text = pickStr(first?.text) || text;
    }

    // Try summary.headline/details
    if (!text.trim() && raw.summary && typeof raw.summary === "object") {
        const headline = pickStr(raw.summary.headline);
        const details = pickStr(raw.summary.details);
        const combined = [headline, details].filter(Boolean).join(" — ");
        if (combined.trim()) text = combined;
    }

    // Additional generic fallbacks
    if (!text.trim()) {
        text = pickStr(raw.description) || pickStr(raw.title) || text;
    }

    if (!text || !text.trim()) return null;

    // ----- 2) Determine "from" (user vs bot) -----
    const roleLike: string =
        pickStr(raw.from) ||
        pickStr(raw.role) ||
        pickStr(raw.author) ||
        pickStr(raw.speaker) ||
        pickStr(raw.source);

    let from: "user" | "bot" = "bot";
    const roleLower = roleLike.toLowerCase();

    if (roleLower === "user" || roleLower === "human" || roleLower === "you") {
        from = "user";
    } else if (
        roleLower === "assistant" ||
        roleLower === "bot" ||
        roleLower === "imotara" ||
        roleLower === "ai"
    ) {
        from = "bot";
    } else if (raw.isUser === true) {
        from = "user";
    } else if (!roleLike && !raw.isUser) {
        if (raw.summary || raw.snapshot || raw.reflections) {
            from = "bot";
        }
    }

    // ----- 3) Determine timestamp (number, ms) -----
    let timestamp: number;

    if (typeof raw.timestamp === "number") {
        timestamp = raw.timestamp;
    } else if (typeof raw.computedAt === "number") {
        timestamp = raw.computedAt;
    } else if (
        Array.isArray(raw.reflections) &&
        raw.reflections.length > 0 &&
        typeof raw.reflections[0]?.createdAt === "number"
    ) {
        timestamp = raw.reflections[0].createdAt;
    } else if (typeof raw.createdAt === "number") {
        timestamp = raw.createdAt;
    } else if (typeof raw.createdAt === "string") {
        const parsed = Date.parse(raw.createdAt);
        timestamp = Number.isNaN(parsed) ? Date.now() : parsed;
    } else {
        timestamp = Date.now();
    }

    // If backend gives seconds instead of ms, convert (simple heuristic)
    if (timestamp < 1e12) timestamp = timestamp * 1000;

    // ----- 4) Determine id (string) -----
    const baseId =
        (raw.id as string) ||
        (raw._id as string) ||
        `remote-${timestamp}-${Math.random().toString(36).slice(2, 8)}`;

    const id = String(baseId);

    // ----- 5) Optional emotion (permissive) -----
    const meta = raw?.meta;

    const metaEmotionObj =
        meta && typeof meta === "object" && (meta as any).emotion && typeof (meta as any).emotion === "object"
            ? (meta as any).emotion
            : undefined;

    const emotionRaw =
        pickStr(raw.emotion) ||
        pickStr(raw.emotionLabel) ||
        (meta && typeof meta === "object" ? pickStr((meta as any).emotionLabel) : "") ||
        (metaEmotionObj ? pickStr(metaEmotionObj.primary) : "");

    const emotion = emotionRaw.trim() ? emotionRaw.trim() : undefined;

    const intensityRaw =
        raw?.intensity ??
        (meta && typeof meta === "object" ? (meta as any).intensity : undefined) ??
        (metaEmotionObj ? metaEmotionObj.intensity : undefined);

    const intensity =
        typeof intensityRaw === "number" && Number.isFinite(intensityRaw)
            ? intensityRaw
            : typeof intensityRaw === "string"
                ? intensityRaw === "high"
                    ? 1
                    : intensityRaw === "medium"
                        ? 0.66
                        : intensityRaw === "low"
                            ? 0.33
                            : undefined
                : undefined;

    return {
        id,
        text,
        from,
        timestamp,

        // ✅ Additive: store emotion if present
        emotion,
        intensity,

        // Anything coming from the backend is, by definition, synced.
        isSynced: true,
    };

}

export default function HistoryProvider({ children }: { children: ReactNode }) {
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [hydrated, setHydrated] = useState(false);

    // ✅ Licensing state (default FREE; hydrated from AsyncStorage)
    const [licenseTier, _setLicenseTier] = useState<LicenseTier>("FREE");

    // 🔴 D2 STAGE 2 — was this tier POSITIVELY CONFIRMED this session?
    //
    // `licenseTier` starts at "FREE" as a default, not as an answer. The
    // retention effect below reads it, so before this flag existed a fresh
    // install could prune local history to the free window purely because the
    // tier had not loaded yet — pruning off a default, not a fact. That is the
    // same shape as the 2026-10-02 bug where the header read Free while the
    // upgrade sheet read Plus for the same account.
    //
    // Confirmed means: a server answer arrived via the publisher, or something
    // explicitly set the tier. ⛔ Hydrating the AsyncStorage cache does NOT
    // count — it is a previously-true value, and acting on it is exactly how
    // the earlier bug destroyed history.
    //
    // Consequence, accepted deliberately: a genuinely FREE user who is offline
    // and has never synced will not be pruned. Keeping too much history is
    // recoverable; deleting someone's conversations is not.
    const [tierConfirmed, setTierConfirmed] = useState(false);
    // #361 step 28: has the tokens switch been asked this launch? (see the retention effect)
    const [tokensKnown, setTokensKnown] = useState(tokensAnswered());
    useEffect(() => {
        if (tokensKnown) return;
        const off = onTokensAnswered(() => setTokensKnown(true));
        void tokensOn();
        return off;
    }, [tokensKnown]);


    // ── Thread state ──────────────────────────────────────────────────────────
    const [threads, setThreads] = useState<ConversationThread[]>([]);
    const [activeThreadId, setActiveThreadIdState] = useState<string>(DEFAULT_THREAD_ID);
    const threadsRef = useRef<ConversationThread[]>([]);
    useEffect(() => { threadsRef.current = threads; }, [threads]);

    // Lite sync status state for Mobile Sync Phase 2
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncPaused, setSyncPaused] = useState(false);
    const pauseAutoSync  = useCallback(() => setSyncPaused(true),  []);
    const resumeAutoSync = useCallback(() => setSyncPaused(false), []);
    const [lastSyncResult, setLastSyncResult] =
        useState<PushRemoteHistoryResult | null>(null);
    const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

    // Auto-sync delay (seconds) AND global "last sync" setters from Settings
    const {
        autoSyncDelaySeconds,
        setLastSyncAt: setSettingsLastSyncAt,
        setLastSyncStatus: setSettingsLastSyncStatus,

        // ✅ Privacy: if local-only, do not touch cloud
        analysisMode,

        // ✅ Local device-only scope (prevents cross-user leakage when chatLinkKey is empty)
        localUserScopeId,

        // ✅ Cross-device identity scope
        chatLinkKey,

        // ✅ NEW: license-aware flag from SettingsContext
        cloudSyncAllowed,
    } = useSettings();

    // ⛔ `status`, NOT `!accessToken`. The token is briefly null while the
    // session hydrates, so keying display on its absence makes a paying user
    // see the signed-out state FLASH on every cold start.
    const { accessToken, status, user } = useAuth();
    // #94 "keep, but hide": whose history this is. null = auth not known yet (do not load).
    const authUserId = status === "authenticated" ? String(user?.id ?? "").trim() : "";
    const accountScope: string | null =
        status === "loading" ? null : authUserId ? `acct:${authUserId}` : "";
    const accountScopeRef = useRef<string | null>(accountScope);
    accountScopeRef.current = accountScope;
    // #94 (owner, 14 Nov 2026): cloud backup is OPT-IN — only when the person
    // switched it on AND has a real (non-anonymous) account. Replaces the old
    // launch-wide override that synced everyone ⇒ lib/cloudBackup.
    const [cloudBackupOn] = useCloudBackup();
    const cloudBackupActive = cloudBackupOn && status === "authenticated";
    // 🔴 D2 STAGE 1 — the tier as it should be DISPLAYED.
    //
    // The defect: after signing out, the cached paid tier kept being shown, so
    // a session-less device claimed Plus. The cache is not wrong — it is just
    // no longer anybody's.
    //
    //   loading         → keep showing the cached value. Blanking here is what
    //                     produced the "Not signed in" flash on every launch.
    //   authenticated   → the real tier.
    //   unauthenticated → FREE. Not null: a signed-out person genuinely has
    //                     free-tier access, so saying FREE is both true and
    //                     less alarming than an empty capsule.
    //
    // ⚠️ DISPLAY ONLY. `licenseTier` is unchanged, so gate() still behaves
    // exactly as before — entitlement is stage 3, and the design is explicit
    // that it must not land before the retention guard above.
    //
    // 🔑 Exposed as ONE derived value rather than repeating this reasoning at
    // the header capsule, SettingsScreen and PlanSupportQuickPanel — three
    // copies of one rule is the anti-pattern licenseTierStore exists to end.
    // 🔴 D2 STAGE 3 — ENTITLEMENT, not just the label.
    //
    // The effective tier every gate() sees. Identical to `licenseTier` except
    // when auth is DEFINITIVELY "unauthenticated", where it is FREE — so a
    // session-less device does not merely stop *showing* Plus, it stops
    // *having* it. Keyed on `status` for the same reason as stage 1: the token
    // is briefly null while hydrating, and `!accessToken` would revoke a
    // paying user's features for a frame on every cold start.
    const effectiveLicenseTier: LicenseTier =
        status === "unauthenticated" ? "FREE" : licenseTier;

    // Display and entitlement now agree; kept as a named export because three
    // screens already read it and the distinction mattered while stage 3 was
    // still pending.
    const displayLicenseTier: LicenseTier = effectiveLicenseTier;

    // 🔴 THE HAZARD STAGE 3 WOULD OTHERWISE CREATE — and why stage 2 alone was
    // NOT enough.
    //
    // `tierConfirmed` was set on a server answer and never cleared. So a user
    // who signed in (confirmed), then signed out, still carried
    // tierConfirmed === true. The moment the effective tier became FREE above,
    // the retention effect would have run and pruned a SIGNED-OUT user's local
    // history to seven days — and synced items are only recoverable from a
    // server they can no longer reach. Permanent loss.
    //
    // Confirmation is therefore per-SESSION: signing out ends the session, so
    // the tier is nobody's again and nothing may be pruned on it.
    useEffect(() => {
        if (status === "unauthenticated") setTierConfirmed(false);
    }, [status]);

    // #336: the scope of the last load, and — only while a guest's own switch reloads — what must survive it
    // (on screen at the switch + added during the reload). null = nothing is carried. ⇒ carriesOverOnScopeSwitch
    const prevScopeRef = useRef<HistoryScopeState | null>(null);
    const carryRef = useRef<HistoryItem[] | null>(null);

    // ✅ Keep latest history ref to avoid function identity churn
    const historyRef = useRef<HistoryItem[]>([]);
    useEffect(() => {
        historyRef.current = history;
    }, [history]);

    // ✅ Keep latest Chat Link Key (scope) to prevent in-flight remote pulls from older scopes
    const chatLinkKeyRef = useRef<string>("");
    useEffect(() => {
        chatLinkKeyRef.current = String(chatLinkKey ?? "").trim();
    }, [chatLinkKey]);

    // ✅ Final guard: dedupe-by-id + stable timestamp sort (prevents rare overlap duplicates)
    const dedupeAndSortHistory = useCallback(() => {
        setHistory((prev) => {
            const byId = new Map<string, HistoryItem>();
            for (const it of prev) {
                if (it?.id) byId.set(it.id, it);
            }
            return Array.from(byId.values()).sort(
                (a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)
            );
        });
    }, []);


    // ✅ Cursor for incremental remote pulls
    const remoteSinceRef = useRef<number>(0);

    // ✅ Prevent overlapping pushes (manual + background + lifecycle)
    const isPushInFlightRef = useRef(false);

    // Timer holder for background auto-sync (RN-safe type)
    const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Foreground/manual dedupe guard (prevents sync bursts)
    const lastRunSyncAtRef = useRef<number>(0);
    const runSyncInFlightRef = useRef(false);

    const clearAutoSyncTimer = useCallback(() => {
        if (autoSyncTimerRef.current) {
            clearTimeout(autoSyncTimerRef.current);
            autoSyncTimerRef.current = null;
        }
    }, []);

    // ✅ Public setter with persistence (safe; does not affect existing logic)
    const setLicenseTier = useCallback((tier: LicenseTier) => {
        _setLicenseTier(tier);
        setTierConfirmed(true);          // an explicit set IS an answer
        // Keep the other copies in step — a debug override or a post-purchase
        // push must reach SettingsContext's consumers too, not just this one.
        publishLicenseTier(tier);
        AsyncStorage.setItem(LICENSE_TIER_KEY, tier).catch((err) =>
            debugWarn("Failed to persist license tier:", err)
        );
    }, []);

    // 🔴 THE MISSING SUBSCRIPTION — this is the actual fix.
    //
    // The tier is learned by SettingsContext.refreshLicense(), which fetches
    // /api/license/status. It used to only write AsyncStorage, and this context
    // only ever READ that key during hydration — so on a fresh install, where
    // the key does not exist yet, `licenseTier` latched on its "FREE" default
    // and never moved. Observed 2026-10-02: the chat header showed Free while
    // the upgrade sheet showed Plus, for the same account, at the same moment.
    //
    // ⚠️ Not just a label. The HISTORY_DAYS_LIMIT retention effect below reads
    // this value, so a Plus user stuck on FREE also had local history pruned to
    // the free window.
    useEffect(() => subscribeLicenseTier((tier) => {
        // normaliseTier again rather than trusting the publisher: a legacy
        // "PREMIUM" must still map to PLUS no matter which path announced it.
        _setLicenseTier(normaliseTier(tier));
        // The publisher is fed by SettingsContext.refreshLicense(), i.e. a real
        // /api/license/status answer — including an answer of FREE.
        setTierConfirmed(true);
    }), []);

    // ✅ Hydrate from AsyncStorage whenever Chat Link Key changes (prevents cross-scope leakage)
    useEffect(() => {
        // 🔴 A load for an OLD scope must never finish into the NEW one: it would set
        // hydrated and let the save effect write the old person's history (or nothing)
        // under the new person's key. Each run is cancelled when the scope changes.
        let cancelled = false;
        const load = async () => {
            // #336: decide BEFORE clearing whether this switch is the same guest (first link id / signing in).
            const nextScope: HistoryScopeState = { accountScope, chatLinkKey: String(chatLinkKey ?? "").trim() };
            const carry = carriesOverOnScopeSwitch(prevScopeRef.current, nextScope);
            prevScopeRef.current = nextScope;
            carryRef.current = carry ? [...historyRef.current] : null;

            // IMPORTANT: switching scope must clear in-memory history immediately
            setHydrated(false);
            setHistory([]);
            historyRef.current = [];
            remoteSinceRef.current = 0;

            // #94: until we know WHOSE history this is, load nothing (never show one
            // person's chats to another, even for a moment).
            if (accountScope === null) return;

            try {
                // Guest keys (the pre-#94 layout). In account mode they are only read to
                // MOVE guest chats into the account, then removed.
                const historyKey = scopedKey(STORAGE_KEY_BASE, chatLinkKey, localUserScopeId);
                const remoteSinceKey = scopedKey(
                    HISTORY_REMOTE_SINCE_KEY_BASE,
                    chatLinkKey,
                    localUserScopeId
                );

                // Legacy migration for older installs that stored local history in `${base}:local`
                const chatLinkKeyVal = String(chatLinkKey ?? "").trim();
                const shouldTryLegacyLocal = !chatLinkKeyVal;
                const legacyHistoryKey = shouldTryLegacyLocal
                    ? legacyLocalKey(STORAGE_KEY_BASE)
                    : null;
                const legacyRemoteSinceKey = shouldTryLegacyLocal
                    ? legacyLocalKey(HISTORY_REMOTE_SINCE_KEY_BASE)
                    : null;

                // Account-link migration: when chatLinkKey was just set for the first time,
                // carry over history that was written under the local-scope key (no chatLinkKey)
                const preLinkHistoryKey = chatLinkKeyVal && localUserScopeId
                    ? scopedKey(STORAGE_KEY_BASE, null, localUserScopeId)
                    : null;
                const preLinkRemoteSinceKey = chatLinkKeyVal && localUserScopeId
                    ? scopedKey(HISTORY_REMOTE_SINCE_KEY_BASE, null, localUserScopeId)
                    : null;

                const threadsKey = scopedKey(THREADS_KEY_BASE, chatLinkKey, localUserScopeId);

                if (cancelled) return;
                const acctHistoryKey = accountScope ? `${STORAGE_KEY_BASE}:${accountScope}` : null;
                const acctThreadsKey = accountScope ? `${THREADS_KEY_BASE}:${accountScope}` : null;
                const acctRemoteSinceKey = accountScope ? `${HISTORY_REMOTE_SINCE_KEY_BASE}:${accountScope}` : null;
                const [rawAcctHistory, rawAcctThreads, rawAcctRemoteSince] = await Promise.all([
                    acctHistoryKey ? AsyncStorage.getItem(acctHistoryKey) : Promise.resolve(null),
                    acctThreadsKey ? AsyncStorage.getItem(acctThreadsKey) : Promise.resolve(null),
                    acctRemoteSinceKey ? AsyncStorage.getItem(acctRemoteSinceKey) : Promise.resolve(null),
                ]);
                if (cancelled) return;

                const [
                    rawHistoryNew,
                    rawTier,
                    rawRemoteSinceNew,
                    rawHistoryLegacy,
                    rawRemoteSinceLegacy,
                    rawHistoryPreLink,
                    rawRemoteSincePreLink,
                    rawThreads,
                ] = await Promise.all([
                    AsyncStorage.getItem(historyKey),
                    AsyncStorage.getItem(LICENSE_TIER_KEY),
                    AsyncStorage.getItem(remoteSinceKey),
                    legacyHistoryKey ? AsyncStorage.getItem(legacyHistoryKey) : Promise.resolve(null),
                    legacyRemoteSinceKey
                        ? AsyncStorage.getItem(legacyRemoteSinceKey)
                        : Promise.resolve(null),
                    preLinkHistoryKey ? AsyncStorage.getItem(preLinkHistoryKey) : Promise.resolve(null),
                    preLinkRemoteSinceKey ? AsyncStorage.getItem(preLinkRemoteSinceKey) : Promise.resolve(null),
                    AsyncStorage.getItem(threadsKey),
                ]);

                // Prefer primary key, fall back to pre-link local scope, then legacy local key
                const rawHistory = rawHistoryNew ?? rawHistoryPreLink ?? rawHistoryLegacy;
                const rawRemoteSince = rawRemoteSinceNew ?? rawRemoteSincePreLink ?? rawRemoteSinceLegacy;

                // 0) Remote cursor (since) — the account's own cursor in account mode
                if (accountScope) {
                    const n = Number(rawAcctRemoteSince);
                    if (rawAcctRemoteSince && Number.isFinite(n) && n >= 0) remoteSinceRef.current = n;
                } else if (rawRemoteSince) {
                    const n = Number(rawRemoteSince);
                    if (Number.isFinite(n) && n >= 0) {
                        remoteSinceRef.current = n;
                    }
                }

                if (accountScope) {
                    // no guest-cursor migrations in account mode
                } else if (!rawRemoteSinceNew && rawRemoteSincePreLink && preLinkRemoteSinceKey) {
                    AsyncStorage.setItem(remoteSinceKey, rawRemoteSincePreLink).catch(() => { });
                } else if (!rawRemoteSinceNew && rawRemoteSinceLegacy && legacyRemoteSinceKey) {
                    AsyncStorage.setItem(remoteSinceKey, rawRemoteSinceLegacy).catch(() => { });
                }

                // 1) History
                const parseStored = (raw: string | null): HistoryItem[] => {
                    if (!raw) return [];
                    try {
                        const parsed = JSON.parse(raw);
                        if (!Array.isArray(parsed)) return [];
                        return parsed
                            .filter((item) => item && typeof item === "object")
                            .map((item) => {
                                const id = String((item as any).id ?? "").trim();

                                // HistoryItem in this project uses: text, from, timestamp
                                const text = String((item as any).text ?? (item as any).content ?? "");

                                // Correctly map "user" → "user", everything else ("bot"/"assistant") → "bot"
                                const fromRaw = String((item as any).from ?? (item as any).role ?? "user");
                                const from: "user" | "bot" = fromRaw === "user" ? "user" : "bot";

                                const timestampRaw = (item as any).timestamp ?? (item as any).createdAt;
                                const timestamp =
                                    typeof timestampRaw === "number" ? timestampRaw : Date.now();

                                if (!id || !text) return null;

                                // Preserve optional metadata so moodSummary and sync state survive restarts
                                const emotionRaw = (item as any).emotion;
                                const intensityRaw = (item as any).intensity;
                                const isSyncedRaw = (item as any).isSynced;

                                const threadIdRaw = (item as any).threadId;

                                return {
                                    id,
                                    text,
                                    from,
                                    timestamp,
                                    threadId: typeof threadIdRaw === "string" && threadIdRaw.trim()
                                        ? threadIdRaw.trim()
                                        : DEFAULT_THREAD_ID,
                                    ...(typeof emotionRaw === "string" && emotionRaw.trim()
                                        ? { emotion: emotionRaw.trim() }
                                        : {}),
                                    ...(typeof intensityRaw === "number" && Number.isFinite(intensityRaw)
                                        ? { intensity: intensityRaw }
                                        : {}),
                                    ...(typeof isSyncedRaw === "boolean"
                                        ? { isSynced: isSyncedRaw }
                                        : {}),
                                } as HistoryItem;
                            })
                            .filter(Boolean) as HistoryItem[];
                    } catch {
                        debugWarn("Failed to parse stored history — treating as empty");
                        return [];
                    }
                };

                if (accountScope && acctHistoryKey) {
                    // #94 / #135: the account's own chats + anything written as a guest,
                    // which MOVES into the account (and leaves the guest space).
                    const guestItems = parseStored(rawHistory);
                    const merged = mergeGuestIntoAccount(parseStored(rawAcctHistory), guestItems);
                    if (cancelled) return;
                    setHistory(merged);
                    if (guestItems.length > 0) {
                        // Write the account copy FIRST; remove guest copies only once it is saved.
                        await AsyncStorage.setItem(acctHistoryKey, JSON.stringify(merged));
                        await AsyncStorage.multiRemove(
                            [historyKey, preLinkHistoryKey, legacyHistoryKey].filter((k): k is string => !!k)
                        );
                    }
                } else if (rawHistory) {
                    if (cancelled) return;
                    setHistory(parseStored(rawHistory));
                    // Migrate pre-link local history into the new chatLinkKey-scoped key
                    if (!rawHistoryNew && rawHistoryPreLink && preLinkHistoryKey) {
                        AsyncStorage.setItem(historyKey, rawHistoryPreLink).catch(() => { });
                    } else if (!rawHistoryNew && rawHistoryLegacy && legacyHistoryKey) {
                        // Migrate legacy local key (older installs)
                        AsyncStorage.setItem(historyKey, rawHistoryLegacy).catch(() => { });
                    }
                }

                // #336: put back what the same guest had on screen or received while this reloaded
                // (a first reply landing mid-reload was replaced by the stored copy). Never across people.
                if (carryRef.current && !cancelled) {
                    const extra = carryRef.current;
                    carryRef.current = null;
                    if (extra.length > 0) setHistory((prev) => mergeGuestIntoAccount(prev, extra));
                }

                // 2) License tier
                // 🔴 normaliseTier, NOT a validity check — "PREMIUM" is stored on
                // every device installed before the rename and must map to PLUS.
                if (rawTier && !cancelled) {
                    _setLicenseTier(normaliseTier(rawTier));
                }

                // 3) Threads — hydrate or create default
                {
                    const parseThreads = (raw: string | null): ConversationThread[] => {
                        if (!raw) return [];
                        try {
                            const parsed = JSON.parse(raw);
                            return Array.isArray(parsed)
                                ? parsed.filter((t: any) => t && typeof t.id === "string" && typeof t.title === "string")
                                : [];
                        } catch { return []; /* ignore parse errors */ }
                    };
                    // #94: in account mode the account's threads + the guest's (which move in).
                    const ownThreadsKey = acctThreadsKey ?? threadsKey;
                    let loadedThreads: ConversationThread[] = acctThreadsKey
                        ? parseThreads(rawAcctThreads)
                        : parseThreads(rawThreads);
                    let changed = false;
                    if (acctThreadsKey) {
                        const known = new Set(loadedThreads.map((t) => t.id));
                        const guestThreads = parseThreads(rawThreads).filter((t) => !known.has(t.id));
                        if (guestThreads.length > 0) { loadedThreads = [...loadedThreads, ...guestThreads]; changed = true; }
                    }
                    // Ensure default thread always exists
                    if (!loadedThreads.find((t) => t.id === DEFAULT_THREAD_ID)) {
                        loadedThreads = [
                            { id: DEFAULT_THREAD_ID, title: "My conversations", createdAt: Date.now() },
                            ...loadedThreads,
                        ];
                        changed = true;
                    }
                    if (cancelled) return;
                    if (changed) {
                        await AsyncStorage.setItem(ownThreadsKey, JSON.stringify(loadedThreads)).catch(() => {});
                    }
                    if (acctThreadsKey && rawThreads) {
                        AsyncStorage.removeItem(threadsKey).catch(() => {});
                    }
                    setThreads(loadedThreads);
                    setActiveThreadIdState(DEFAULT_THREAD_ID);
                }
            } catch (error) {
                debugWarn("Failed to load history/license from storage:", error);
            } finally {
                if (!cancelled) setHydrated(true);
            }
        };

        load();
        return () => { cancelled = true; };
    }, [chatLinkKey, localUserScopeId, accountScope]);

    // ✅ Apply local history retention on FREE (but never delete unsynced items)
    useEffect(() => {
        if (!hydrated) return;

        // 🔴 D2 STAGE 2 — never prune off a default. See tierConfirmed above.
        // This deliberately runs BEFORE stage 3 (entitlement) ever lands: once
        // the effective tier can become FREE on sign-out, this same effect
        // would otherwise prune a SIGNED-OUT user's history to seven days, and
        // synced items are only recoverable from a server they cannot reach.
        if (!tierConfirmed) return;
        // 🔴 #361 step 28: never prune before the app knows whether tokens are on — with tokens on there
        // is no 7-day limit at all (featureGates TOKENS_ALL_FEATURES), and a prune can't be undone.
        if (!tokensKnown) return;

        const g = gate("HISTORY_DAYS_LIMIT", effectiveLicenseTier);
        const daysRaw =
            g.enabled && typeof (g as any).params?.days !== "undefined"
                ? (g as any).params?.days
                : undefined;

        const days =
            typeof daysRaw === "number" && Number.isFinite(daysRaw)
                ? daysRaw
                : Infinity;

        // Unlimited → no pruning
        if (!Number.isFinite(days) || days === Infinity) return;

        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

        const current = historyRef.current || [];
        const pruned = current.filter((item) => {
            // Never delete unsynced items (prevents data loss on FREE)
            if (!item.isSynced) return true;

            const ts =
                typeof item.timestamp === "number" ? item.timestamp : Date.now();
            return ts >= cutoff;
        });

        if (pruned.length !== current.length) {
            setHistory(pruned);
        }
    }, [hydrated, effectiveLicenseTier, tierConfirmed, tokensKnown]);

    // Persist to AsyncStorage whenever history changes (after hydration)
    useEffect(() => {
        if (!hydrated) return;

        const save = async () => {
            try {
                if (accountScope === null) return;
                const historyKey = storageKeyFor(STORAGE_KEY_BASE, accountScope, chatLinkKey, localUserScopeId);
                await AsyncStorage.setItem(historyKey, JSON.stringify(history));
            } catch (error) {
                debugWarn("Failed to save history to storage:", error);
            }
        };

        save();
    }, [history, hydrated]);

    const addToHistory = useCallback((item: HistoryItem) => {
        // Preserve existing behavior, but make it consistent:
        // any new local item should be unsynced unless explicitly marked.
        const normalized: HistoryItem = {
            ...item,
            isSynced: typeof item.isSynced === "boolean" ? item.isSynced : false,
        };
        carryRef.current?.push(normalized); // #336: a reply landing while the same guest's history reloads
        setHistory((prev) => [...prev, normalized]);
    }, []);

    const clearHistory = useCallback(() => {
        setHistory([]);
        // Reset sync UI state too (avoids stale "synced just now" after clearing)
        setIsSyncing(false);
        setLastSyncResult(null);
        setLastSyncAt(null);

        if (accountScope === null) return;
        const historyKey = storageKeyFor(STORAGE_KEY_BASE, accountScope, chatLinkKey, localUserScopeId);
        AsyncStorage.removeItem(historyKey).catch((err) =>
            debugWarn("Failed to clear history storage:", err)
        );
    }, [chatLinkKey, localUserScopeId, accountScope]);

    const deleteFromHistory = useCallback((id: string) => {
        setHistory((prev) => prev.filter((item) => item.id !== id));
    }, []);

    // ── Thread persistence helper ─────────────────────────────────────────────
    const saveThreads = useCallback((updated: ConversationThread[]) => {
        if (accountScope === null) return;
        const threadsKey = storageKeyFor(THREADS_KEY_BASE, accountScope, chatLinkKey, localUserScopeId);
        AsyncStorage.setItem(threadsKey, JSON.stringify(updated)).catch((err) =>
            debugWarn("Failed to save threads:", err)
        );
    }, [chatLinkKey, localUserScopeId, accountScope]);

    const startNewThread = useCallback((title?: string): string => {
        const id = `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newThread: ConversationThread = {
            id,
            title: title?.trim() || `Chat ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
            createdAt: Date.now(),
        };
        const updated = [...threadsRef.current, newThread];
        setThreads(updated);
        saveThreads(updated);
        setActiveThreadIdState(id);
        return id;
    }, [saveThreads]);

    const setActiveThreadId = useCallback((id: string) => {
        setActiveThreadIdState(id);
    }, []);

    const renameThread = useCallback((id: string, title: string) => {
        const updated = threadsRef.current.map((t) =>
            t.id === id ? { ...t, title: title.trim() || t.title } : t
        );
        setThreads(updated);
        saveThreads(updated);
    }, [saveThreads]);

    const deleteThread = useCallback((id: string) => {
        if (id === DEFAULT_THREAD_ID) return; // cannot delete default
        const updated = threadsRef.current.filter((t) => t.id !== id);
        setThreads(updated);
        saveThreads(updated);
        // Remove all messages belonging to this thread
        setHistory((prev) => prev.filter((h) => (h.threadId ?? DEFAULT_THREAD_ID) !== id));
        // If the deleted thread was active, fall back to default
        setActiveThreadIdState((prev) => (prev === id ? DEFAULT_THREAD_ID : prev));
    }, [saveThreads]);

    const pushHistoryToRemote = useCallback(async (): Promise<PushRemoteHistoryResult> => {
        // Avoid overlap (especially with background auto-sync / foreground resume)
        if (isPushInFlightRef.current) {
            return {
                ok: false,
                pushed: 0,
                status: -2,
                errorMessage: "Sync already in progress",
            };
        }

        // ✅ Hardening: FREE / gated users must not attempt cloud push (manual or background)
        if (!cloudBackupActive) {
            const now = Date.now();
            const result: PushRemoteHistoryResult = {
                ok: false,
                pushed: 0,
                status: -4,
                errorMessage: "Cloud backup is off",
            };

            setLastSyncResult(result);
            setLastSyncAt(now);
            setSettingsLastSyncAt(now);
            setSettingsLastSyncStatus(
                "Cloud backup is off — your history stays on this phone."
            );

            return result;
        }

        // If a push starts, cancel any pending autosync timer (prevents double-fire)
        clearAutoSyncTimer();

        isPushInFlightRef.current = true;

        setIsSyncing(true);
        setLastSyncResult(null);


        try {
            const currentHistory = historyRef.current || [];
            const unsynced = currentHistory.filter((h) => !h.isSynced);

            if (unsynced.length === 0) {
                const result: PushRemoteHistoryResult = {
                    ok: true,
                    pushed: 0,
                    status: 0,
                };
                const now = Date.now();

                setLastSyncResult(result);
                setLastSyncAt(now);

                setSettingsLastSyncAt(now);
                setSettingsLastSyncStatus(
                    "Sync checked · nothing new to push from this device."
                );

                return result;
            }

            const result = await pushRemoteHistory(unsynced, {
                accessToken: accessToken ?? undefined,
                userScope: String(chatLinkKey ?? "").trim() || String(localUserScopeId ?? "").trim(),
            });
            const now = Date.now();

            if (result.ok) {
                const pushedIds = new Set(unsynced.map((h) => h.id));

                setHistory((prev) =>
                    prev.map((item) =>
                        pushedIds.has(item.id)
                            ? { ...item, isSynced: true }
                            : item
                    )
                );

                setLastSyncResult(result);
                setLastSyncAt(now);

                const pushedCount =
                    typeof result.pushed === "number" ? result.pushed : 0;

                setSettingsLastSyncAt(now);
                setSettingsLastSyncStatus(
                    pushedCount > 0
                        ? `Synced ${pushedCount} item(s) from this device to Imotara cloud.`
                        : "Sync checked · nothing new to push from this device."
                );
            } else {
                setLastSyncResult(result);
                setLastSyncAt(now);

                setSettingsLastSyncAt(now);
                setSettingsLastSyncStatus(
                    `Sync failed: ${result.errorMessage || "Network / backend error."}`
                );
            }

            return result;
        } catch (error) {
            debugWarn("pushHistoryToRemote error:", error);

            const now = Date.now();
            const fallback: PushRemoteHistoryResult = {
                ok: false,
                pushed: 0,
                status: -1,
                errorMessage:
                    error instanceof Error ? error.message : "Unknown error",
            };

            setLastSyncResult(fallback);
            setLastSyncAt(now);

            setSettingsLastSyncAt(now);
            setSettingsLastSyncStatus(
                `Sync error: ${fallback.errorMessage || "Unknown error."}`
            );

            return fallback;
        } finally {
            setIsSyncing(false);
            isPushInFlightRef.current = false;
        }
    }, [
        clearAutoSyncTimer,
        setSettingsLastSyncAt,
        setSettingsLastSyncStatus,
        cloudBackupActive,
    ]);


    const runSync = useCallback(
        async (opts?: { reason?: string }): Promise<PushRemoteHistoryResult> => {
            const now = Date.now();

            if (DEBUG_UI_ENABLED && opts?.reason) {
                debugLog("runSync triggered:", opts.reason);
            }

            // Guard: don't sync before local storage has been loaded (prevents clobbering local data)
            if (!hydrated) {
                return {
                    ok: false,
                    pushed: 0,
                    status: -4,
                    errorMessage: "Not yet hydrated",
                };
            }

            // Throttle foreground-trigger bursts (does not affect autosync scheduling)
            if (now - lastRunSyncAtRef.current < 900) {
                return {
                    ok: false,
                    pushed: 0,
                    status: -3,
                    errorMessage: "Sync trigger throttled",
                };
            }

            // Avoid overlap of runSync callers (separate from push overlap)
            if (runSyncInFlightRef.current) {
                return {
                    ok: false,
                    pushed: 0,
                    status: -2,
                    errorMessage: "Sync already in progress",
                };
            }

            lastRunSyncAtRef.current = now;
            runSyncInFlightRef.current = true;

            try {
                clearAutoSyncTimer();

                // 1) Push local unsynced → backend (existing behavior)
                const pushRes = await pushHistoryToRemote();

                // ✅ Hardening: if cloud is gated off, do not attempt remote pull either
                // 🚀 Launch Phase Override: allow cloud sync for everyone temporarily
                if (!cloudBackupActive) {
                    return pushRes;
                }

                // 2) Pull incremental remote → merge into local store (additive, hardened)
                // 🔒 scope guard: skip remote pull if no identity is set (prevents cross-user data merge)
                const historyScope = String(chatLinkKey ?? "").trim();
                if (!historyScope) {
                    return pushRes;
                }

                try {
                    const since = remoteSinceRef.current || 0;
                    const accountAtStart = accountScopeRef.current;
                    const pulled: FetchRemoteHistoryResult = await fetchRemoteHistorySince(since, {
                        userScope: historyScope,
                        accessToken: accessToken ?? undefined,
                    });



                    // 🔒 scope guard: if chatLinkKey OR the signed-in account changed while the
                    // request was in flight (#94: sign-out), discard results
                    if (chatLinkKeyRef.current !== historyScope || accountScopeRef.current !== accountAtStart) {
                        return pushRes;
                    }

                    const items = Array.isArray((pulled as any)?.items) ? pulled.items : [];

                    if (items.length > 0) {
                        const existingIds = new Set((historyRef.current || []).map((h) => h.id));
                        const toAdd = items.filter((it) => it?.id && !existingIds.has(it.id));

                        if (toAdd.length > 0) {
                            const sortedToAdd = [...toAdd].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
                            setHistory((prev) => mergeSorted(prev, sortedToAdd));
                        }

                        setSettingsLastSyncStatus(
                            `Synced. Pulled ${toAdd.length} new item(s) from cloud.`
                        );
                    } else {
                        // ✅ Important: still update status on empty pulls (fresh install / already up-to-date)
                        setSettingsLastSyncStatus("Synced. No new cloud items.");
                    }

                    // Persist nextSince cursor in memory (prevents re-fetching already-seen items within session)
                    const nextSince = (pulled as any)?.nextSince;
                    if (
                        typeof nextSince === "number" &&
                        Number.isFinite(nextSince) &&
                        nextSince >= 0
                    ) {
                        remoteSinceRef.current = nextSince;
                    }
                } catch (err) {
                    debugWarn("runSync: remote pull failed (non-fatal):", err);
                }

                // 3) Pull remote chat messages → merge into local History (additive, deduped)
                // This centralizes chat pull in one place (HistoryContext) so ChatScreen can stop pulling directly.
                try {
                    // Respect privacy/consent: local-only means never call cloud.
                    if (analysisMode !== "local") {
                        const userScope = String(chatLinkKey ?? "").trim();

                        if (userScope) {
                            // Capture the scope used for this request
                            const requestedScope = userScope;
                            const accountAtStart = accountScopeRef.current;

                            const res = await fetchRemoteChatMessages({ userScope: requestedScope, accessToken: accessToken ?? undefined });

                            // ✅ If scope changed while request was in-flight, ignore these results
                            if (chatLinkKeyRef.current !== requestedScope || accountScopeRef.current !== accountAtStart) {
                                return {
                                    ok: false,
                                    skipped: true,
                                    reason: "scope-changed",
                                } as any;
                            }

                            const remote = Array.isArray((res as any)?.messages) ? (res as any).messages : [];

                            if (remote.length > 0) {
                                const existingIds = new Set((historyRef.current || []).map((h) => h.id));

                                const toAdd: HistoryItem[] = remote
                                    .map((r: any) => {
                                        const id = String(r?.id ?? "").trim();
                                        if (!id) return null;

                                        const ts =
                                            typeof r?.createdAt === "number"
                                                ? r.createdAt
                                                : (() => {
                                                    const d = new Date(
                                                        r?.created_at ?? r?.createdAt ?? Date.now()
                                                    );
                                                    const ms = d.getTime();
                                                    return Number.isFinite(ms) ? ms : Date.now();
                                                })();

                                        const text = String(r?.content ?? "").trim();
                                        if (!text) return null;

                                        return {
                                            id,
                                            text,
                                            from: r?.role === "assistant" ? "bot" : "user",
                                            timestamp: ts,
                                            isSynced: true,
                                            // emotion/intensity may not exist in chat payload; keep optional
                                        } as HistoryItem;
                                    })
                                    .filter(Boolean) as HistoryItem[];

                                const newOnes = toAdd.filter((it) => it?.id && !existingIds.has(it.id));

                                if (newOnes.length > 0) {
                                    const sortedNew = [...newOnes].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
                                    setHistory((prev) => mergeSorted(prev, sortedNew));
                                }
                            }
                        }
                    }
                } catch (err) {
                    debugWarn("runSync: remote chat pull failed (non-fatal):", err);
                }

                // ✅ One final pass after both remote pulls (history + chat)
                dedupeAndSortHistory();

                return pushRes;
            } finally {
                runSyncInFlightRef.current = false;
            }
        },
        [
            clearAutoSyncTimer,
            pushHistoryToRemote,
            setSettingsLastSyncStatus,
            cloudBackupActive,
            hydrated,
            accessToken,

            // ✅ Critical: ensures remote chat pull uses latest scope + mode
            chatLinkKey,
            analysisMode,
        ]

    );

    const syncNow = runSync;

    const mergeRemoteHistory = useCallback((rawItems: unknown[]): MergeRemoteResult => {
        const totalRemote = Array.isArray(rawItems) ? rawItems.length : 0;
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
            return { totalRemote, normalized: 0, added: 0 };
        }

        const normalizedItems: HistoryItem[] = [];
        for (const raw of rawItems) {
            const normalized = normalizeRemoteItem(raw);
            if (normalized) normalizedItems.push(normalized);
        }

        const normalizedCount = normalizedItems.length;
        if (normalizedCount === 0) {
            return { totalRemote, normalized: 0, added: 0 };
        }

        const existingIds = new Set((historyRef.current || []).map((h) => h.id));
        // Fingerprint: sender + first 80 chars of text + 1-minute time bucket
        // Catches cross-device duplicates that share content but have different IDs
        const existingFingerprints = new Set(
            (historyRef.current || []).map((h) =>
                `${h.from}:${h.text.trim().slice(0, 80).toLowerCase()}:${Math.floor((h.timestamp ?? 0) / 60_000)}`
            )
        );
        const toAdd: HistoryItem[] = [];

        for (const item of normalizedItems) {
            const fp = `${item.from}:${item.text.trim().slice(0, 80).toLowerCase()}:${Math.floor((item.timestamp ?? 0) / 60_000)}`;
            if (!existingIds.has(item.id) && !existingFingerprints.has(fp)) {
                existingIds.add(item.id);
                existingFingerprints.add(fp);
                toAdd.push(item);
            }
        }

        const addedCount = toAdd.length;

        if (addedCount > 0) {
            setHistory((prev) => {
                const merged = [...prev, ...toAdd].sort(
                    (a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)
                );
                return merged;
            });
        }

        return {
            totalRemote,
            normalized: normalizedCount,
            added: addedCount,
        };
    }, []);

    const hasUnsyncedChanges = history.some((h) => !h.isSynced);

    // Filtered view of history for the currently active thread
    const activeHistory = useMemo(
        () => history.filter((h) => (h.threadId ?? DEFAULT_THREAD_ID) === activeThreadId),
        [history, activeThreadId]
    );

    // Detect potential duplicates: same sender + text fingerprint + timestamps within 60s, different IDs
    const potentialDuplicates = useMemo((): Array<[HistoryItem, HistoryItem]> => {
        const dupes: Array<[HistoryItem, HistoryItem]> = [];
        const sorted = [...history].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
        for (let i = 0; i < sorted.length - 1; i++) {
            const a = sorted[i];
            const b = sorted[i + 1];
            if (
                a.from === b.from &&
                a.id !== b.id &&
                Math.abs((a.timestamp ?? 0) - (b.timestamp ?? 0)) < 60_000 &&
                a.text.trim().slice(0, 80).toLowerCase() === b.text.trim().slice(0, 80).toLowerCase()
            ) {
                dupes.push([a, b]);
            }
        }
        return dupes;
    }, [history]);

    useEffect(() => {
        clearAutoSyncTimer();

        if (!hydrated) return;
        if (!hasUnsyncedChanges) return;
        if (isSyncing) return;
        if (syncPaused) return;

        // ✅ NEW: Respect plan. FREE should not schedule background cloud pushes.
        if (!cloudBackupActive) return;

        const delayMs = Math.min(Math.max(autoSyncDelaySeconds, 3), 60) * 1000;

        autoSyncTimerRef.current = setTimeout(() => {
            pushHistoryToRemote().catch((err) =>
                debugWarn("Background auto-sync error:", err)
            );
        }, delayMs);

        return () => {
            clearAutoSyncTimer();
        };
    }, [
        hydrated,
        hasUnsyncedChanges,
        isSyncing,
        syncPaused,
        autoSyncDelaySeconds,
        pushHistoryToRemote,
        clearAutoSyncTimer,
        cloudBackupActive,
    ]);

    const contextValue = useMemo(() => ({
        history,
        addToHistory,
        clearHistory,
        deleteFromHistory,
        pushHistoryToRemote,
        runSync,
        syncNow,
        mergeRemoteHistory,
        isSyncing,
        lastSyncResult,
        lastSyncAt,
        hasUnsyncedChanges,
        potentialDuplicates,
        licenseTier: effectiveLicenseTier,
        displayLicenseTier,
        setLicenseTier,
        pauseAutoSync,
        resumeAutoSync,
        threads,
        activeThreadId,
        activeHistory,
        startNewThread,
        setActiveThreadId,
        renameThread,
        deleteThread,
    }), [
        history,
        addToHistory,
        clearHistory,
        deleteFromHistory,
        pushHistoryToRemote,
        runSync,
        syncNow,
        mergeRemoteHistory,
        isSyncing,
        lastSyncResult,
        lastSyncAt,
        hasUnsyncedChanges,
        potentialDuplicates,
        effectiveLicenseTier,
        displayLicenseTier,
        setLicenseTier,
        pauseAutoSync,
        resumeAutoSync,
        threads,
        activeThreadId,
        activeHistory,
        startNewThread,
        setActiveThreadId,
        renameThread,
        deleteThread,
    ]);

    return (
        <HistoryContext.Provider
            value={contextValue}
        >
            {children}
        </HistoryContext.Provider>
    );
}

export function useHistoryStore() {
    const ctx = useContext(HistoryContext);
    if (!ctx) {
        throw new Error("useHistoryStore must be used inside HistoryProvider");
    }
    return ctx;
}
