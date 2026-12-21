// src/lib/analytics/visitTally.ts
//
// #77d (owner, 8 Nov 2026): the ANONYMOUS visit tally, on the phone — the same
// three daily counts the website has kept since 31 Oct, so "do people come back,
// and do they talk?" can be answered for the app too (iPhone first-run: 0 of 12
// returned, and nobody could see why).
//
// What leaves the phone: ONLY ±1 counts in a bucket — days since this device's
// first visit (0–30, 31, 91), messages sent in one visit (0–5, 6, 11), minutes in
// one visit (0, 1, 2, 3, 6, 11, 21). ⛔ No user id, no device id, no message
// text, no time of day. The server adds them to a per-day, per-platform total
// (imotaraapp: src/app/api/metrics/visit, docs/sql/visit_tallies.sql).
//
// ⚠️ Owner's condition: the App Store / Play privacy forms declare this
// (App interactions / Product interaction → Analytics, not linked) BEFORE the
// build that contains it is submitted.
//
// 🔑 Bucket rules and the ±1 correction are copied from the web client
// (imotaraapp src/lib/analytics/visitTally*.ts) — the two must count alike or
// web and app numbers cannot be compared. A visit = activity with gaps under
// 30 minutes.
// ⛔ Never throws, never blocks: a lost count is not worth a broken screen.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { IMOTARA_API_BASE_URL } from "../../config/api";
import { BUILD_HEADER_VALUE } from "../../config/buildChannel";

export type TallyKind = "visit_age" | "session_messages" | "session_minutes" | "funnel";

/**
 * #16 (owner, 25 Nov 2026): the app's anonymous STEP counts — the same daily counts the
 * website keeps (imotaraapp src/lib/analytics/visitTally.ts FUNNEL_STEPS). Measured that
 * day: ~70% of new chatters are on the app and only ~5–8% ever come back, but the app
 * recorded none of these steps, so nobody could see where people stop.
 * ⛔ SAME NUMBERS AS THE WEB — never renumber (stored rows would change meaning).
 * ⛔ Once per device per day per step; nothing about the person, the device or the words.
 * Store forms already declare it (25 Nov 2026 checked): Play "App interactions →
 * App functionality, Analytics"; Apple "Usage Data → Product Interaction → Analytics".
 */
export const FUNNEL_STEPS = {
    invite_shown: 1,
    invite_accepted: 2,
    invite_declined: 3,
    welcome_shown: 4,
    welcome_pick: 5,
    welcome_fresh: 6,
    checkin_opened: 7,
    quota_hit: 12,
    // #185 voice first (owner 28 Nov 2026): the person switched the message box to voice / to typing.
    input_mode_voice: 29,
    input_mode_type: 30,
    // #191 exit question (owner 28 Nov 2026) — same numbers as the website. Never the words.
    exitq_shown: 31,
    exitq_better_replies: 32,
    exitq_voice: 33,
    exitq_memory: 34,
    exitq_checkin: 35,
    exitq_other: 36,
    exitq_not_now: 37,
    // #214 Imotara is not a general chatbot (owner 29 Nov 2026) — same numbers as the website.
    different_tip_shown: 38,
    different_tip_close: 39,
    feeling_hint_shown: 40,
    // #196 (owner 1 Dec 2026): 'Share Imotara' — line shown · its button · the menu item · (44 = arrival via a shared link, counted on the website)
    share_shown: 41,
    share_click: 42,
    share_menu_click: 43,
    share_arrival: 44,
    // 45/46 are website-only (#184 email reminder).
    // 21 Dec 2026 (owner: fix the block list): the content guard refused a message — once per device per day. Never the words.
    content_guard_refused: 47,
    // #300 (owner 21 Dec 2026): we asked the store's rating sheet (the store may still show nothing).
    rating_asked: 50,
} as const;
export type FunnelStep = keyof typeof FUNNEL_STEPS;
const FUNNEL_KEY = "imotara.funnelTally.v1";
export type TallyEvent = { kind: TallyKind; bucket: number; delta: 1 | -1 };
type Visit = { start: number; last: number; messages: number; sent: { m: number; t: number } | null };
type State = { firstDay?: string; lastReportedDay?: string; visit?: Visit };

const KEY = "imotara.visitTally.v1";
export const GAP_MS = 30 * 60_000;
const ENDPOINT = "/api/metrics/visit";

/** Days since first visit: 0–30 exact, 31 = 31–90, 91 = 91+. */
export function ageBucket(days: number): number {
    const d = Math.max(0, Math.floor(days));
    return d <= 30 ? d : d <= 90 ? 31 : 91;
}
/** Messages sent in one visit: 0–5 exact, 6 = 6–10, 11 = 11+. */
export function messagesBucket(n: number): number {
    const m = Math.max(0, Math.floor(n));
    return m <= 5 ? m : m <= 10 ? 6 : 11;
}
/** Minutes in one visit: 0 = under 1, 1, 2, 3 = 3–5, 6 = 6–10, 11 = 11–20, 21 = 21+. */
export function minutesBucket(minutes: number): number {
    const m = Math.max(0, minutes);
    if (m < 1) return 0;
    if (m < 2) return 1;
    if (m < 3) return 2;
    if (m < 6) return 3;
    if (m < 11) return 6;
    if (m < 21) return 11;
    return 21;
}

/** The phone's own calendar day — age is counted in the person's days, not UTC's. */
export function localDay(now: number): string {
    const d = new Date(now);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function daysBetween(fromDay: string, toDay: string): number {
    return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / 86_400_000);
}

/** The ±1 events that bring this visit's reported buckets up to date. Pure — tested. */
export function visitEvents(v: Visit, end: number): { events: TallyEvent[]; sent: { m: number; t: number } } {
    const m = messagesBucket(v.messages);
    const t = minutesBucket((end - v.start) / 60_000);
    const events: TallyEvent[] = [];
    if (v.sent?.m !== m) {
        if (v.sent) events.push({ kind: "session_messages", bucket: v.sent.m, delta: -1 });
        events.push({ kind: "session_messages", bucket: m, delta: 1 });
    }
    if (v.sent?.t !== t) {
        if (v.sent) events.push({ kind: "session_minutes", bucket: v.sent.t, delta: -1 });
        events.push({ kind: "session_minutes", bucket: t, delta: 1 });
    }
    return { events, sent: { m, t } };
}

/**
 * ⚠️ One at a time. On launch the mount effect AND the "back to the front" event can both call
 * noteVisit in the same instant; each loaded the state before the other saved it, so one device
 * reported "day N" several times (seen 25 Nov 2026 on the emulator: 4 for one fresh install).
 */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
}

async function load(): Promise<State> {
    try { return JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") as State; } catch { return {}; }
}
async function save(s: State): Promise<void> {
    try { await AsyncStorage.setItem(KEY, JSON.stringify(s)); } catch { /* nothing kept, nothing sent twice */ }
}

/**
 * #297 (owner 21 Dec 2026): the owner named the internal ACCOUNTS (team + family). Each carries
 * app_metadata.imotara_internal = true, set only by our server. While one of them is signed in on
 * this phone, the phone is OURS: it is remembered here and the visit tally sends nothing from it —
 * the same rule as the website (imotaraapp src/lib/analytics/internalVisitor.ts).
 * Signing out later does not unmark it: the phone is still ours. ⛔ No email list in the app.
 */
const INTERNAL_KEY = "imotara.internalDevice.v1";
let internalDevice = false;
void AsyncStorage.getItem(INTERNAL_KEY).then((v) => { if (v === "1") internalDevice = true; }).catch(() => {});
export function isInternalAccount(user: { app_metadata?: Record<string, unknown> | null } | null | undefined): boolean {
    return user?.app_metadata?.imotara_internal === true;
}
export function noteSignedInUser(user: { app_metadata?: Record<string, unknown> | null } | null | undefined): void {
    if (!isInternalAccount(user)) return;
    internalDevice = true;
    void AsyncStorage.setItem(INTERNAL_KEY, "1").catch(() => {});
}
export function isInternalDevice(): boolean { return internalDevice; }

/** Overridable for tests. */
export let sendEvents = (events: TallyEvent[]): void => {
    if (events.length === 0) return;
    if (internalDevice) return; // #297: our own phone — not a visitor
    try {
        void fetch(`${IMOTARA_API_BASE_URL}${ENDPOINT}`, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-imotara-platform": Platform.OS === "ios" ? "ios" : "android",
                // #170: the server drops counts from test builds (simulators, emulators, dev clients).
                "x-imotara-build": BUILD_HEADER_VALUE,
            },
            body: JSON.stringify({ events }),
        }).catch(() => {});
    } catch { /* never in the way */ }
};
export function __setSender(fn: (events: TallyEvent[]) => void) { sendEvents = fn; }

/** Continue the visit, or start a new one (reporting a lapsed visit never reported). */
function touch(s: State, now: number): Visit {
    const v = s.visit;
    if (v && now - v.last <= GAP_MS) {
        v.last = now;
        return v;
    }
    if (v && !v.sent) sendEvents(visitEvents(v, v.last).events);
    s.visit = { start: now, last: now, messages: 0, sent: null };
    return s.visit;
}

/** #196: the phone's first day with Imotara (its own calendar), or null if unknown. Read-only; ⛔ never sent. */
export async function firstVisitDay(): Promise<string | null> {
    return (await load()).firstDay ?? null;
}

/** App opened or back in the foreground: once per day, report "day N since first visit". */
export function noteVisit(now = Date.now()): Promise<void> {
    return serial(async () => { try {
        const s = await load();
        const today = localDay(now);
        if (!s.firstDay) s.firstDay = today;
        if (s.lastReportedDay !== today) {
            sendEvents([{ kind: "visit_age", bucket: ageBucket(daysBetween(s.firstDay, today)), delta: 1 }]);
            s.lastReportedDay = today;
        }
        touch(s, now);
        await save(s);
    } catch { /* never in the way */ } });
}

/** Each message the person sends. */
export function noteMessageSent(now = Date.now()): Promise<void> {
    return serial(async () => { try {
        const s = await load();
        touch(s, now).messages += 1;
        await save(s);
    } catch { /* never in the way */ } });
}

/** App going to the background: report (or correct) this visit's size. */
export function reportVisit(now = Date.now()): Promise<void> {
    return serial(async () => { try {
        const s = await load();
        const v = s.visit;
        if (!v || now - v.last > GAP_MS) return;
        v.last = now;
        const { events, sent } = visitEvents(v, now);
        sendEvents(events);
        v.sent = sent;
        await save(s);
    } catch { /* never in the way */ } });
}

/** True when this step has not yet been counted today on this device. Pure — tested. */
export function funnelOncePerDay(seen: Record<string, string>, step: FunnelStep, today: string): boolean {
    return seen[step] !== today;
}

/** One anonymous step count, at most once a day per step (same rule as the web). */
export function tallyFunnel(step: FunnelStep, now = Date.now()): Promise<void> {
    return serial(async () => { try {
        const today = localDay(now);
        let seen: Record<string, string> = {};
        try { seen = JSON.parse((await AsyncStorage.getItem(FUNNEL_KEY)) ?? "{}") as Record<string, string>; } catch { seen = {}; }
        if (!funnelOncePerDay(seen, step, today)) return;
        seen[step] = today;
        try { await AsyncStorage.setItem(FUNNEL_KEY, JSON.stringify(seen)); } catch { /* best effort */ }
        sendEvents([{ kind: "funnel", bucket: FUNNEL_STEPS[step], delta: 1 }]);
    } catch { /* never in the way */ } });
}
