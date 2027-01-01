// src/payments/tokenStatus.ts
//
// #361 step 28 (01 Jan 2027): the app's view of the website's token answers — same as the website's
// src/hooks/useTokenStatus.ts + src/lib/imotara/tokenLabels.ts, so both say the same thing.
//   GET /api/tokens/on      { on }                 — is the tokens switch on (no personal data)
//   GET /api/tokens/status  { enabled, … }          — balance + today's free replies (Bearer: real account or guest)
//   GET /api/tokens/history { enabled, lines }      — what was used, NEVER what was said
// ⛔ Switch off (production today) ⇒ enabled:false ⇒ every token line, card and screen stays hidden and the
//    app looks exactly as before.

import { buildApiUrl } from "../config/api";
import { localDigits } from "../lib/lang/localDigits";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import TOKENS_EN from "../lib/lang/screenText/tokens/en.json";
import { setTokensAllFeatures } from "../licensing/featureGates";

export type TokensText = typeof TOKENS_EN;
export { TOKENS_EN };

const fmt = (x: string, v: Record<string, string | number>) => x.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all));
export const tokenFmt = fmt;

export type TokenStatus = {
    enabled: boolean;
    signedIn?: boolean;
    guest?: boolean;
    welcome?: "granted" | "already" | null;
    paid?: boolean;
    unlimitedToday?: boolean;
    freeRepliesLeft?: number | null;
    dailyFreeReplies?: number | null;
    balances?: { total: number } | null;
    prices?: Record<string, number>;
    packs?: { id: string; tokens: number; inr: number }[];
};
export type TokenHistoryLine = { at: string; delta: number; kind: string; reason: string; pack: string | null };

let onMemo: { at: number; on: boolean } | null = null;
let answered = false;
// #361 step 30 (owner 01 Jan): a signed-in REAL account asks /api/tokens/on?me=1 with its token, so the
// server can open the token screens early for our internal accounts (IMOTARA_TOKENS=internal). Guests and
// signed-out devices ask the plain shared answer, as before. A change of account forgets the old answer.
let onBearer: string | null = null;
let onAccount: string | null = null;
let lastOn = false; // the last answer shown, kept across account changes (so a sign-out is noticed)
const changeListeners = new Set<(on: boolean) => void>();
export function setTokensOnAccount(bearer: string | null, accountId: string | null): void {
    onBearer = bearer && accountId ? bearer : null;
    const id = onBearer ? accountId : null;
    if (id === onAccount) return;
    onAccount = id;
    onMemo = null;
    void tokensOn();
}
/** Called whenever the answer changes (e.g. after sign-in). */
export function onTokensOnChange(fn: (on: boolean) => void): () => void {
    changeListeners.add(fn);
    return () => { changeListeners.delete(fn); };
}
const answerListeners = new Set<() => void>();
/** Is the tokens switch on? (60 s memo; a failed read ⇒ the last answer, else off.) */
export async function tokensOn(now: number = Date.now()): Promise<boolean> {
    if (onMemo && now - onMemo.at < 60_000) return onMemo.on;
    let on = onMemo?.on ?? false;
    try {
        const bearer = onBearer;
        const res = await fetchWithTimeout(
            buildApiUrl(bearer ? "/api/tokens/on?me=1" : "/api/tokens/on"),
            bearer ? { headers: { Authorization: `Bearer ${bearer}` } } : {},
            8_000,
        );
        const j = await res.json().catch(() => null);
        // An answer for an account that has since signed out / changed is dropped.
        if (res.ok && j && typeof j.on === "boolean" && bearer === onBearer) {
            const changed = lastOn !== j.on;
            lastOn = j.on;
            onMemo = { at: now, on: j.on }; on = j.on;
            if (changed) changeListeners.forEach((l) => l(j.on));
        }
    } catch { /* offline */ }
    setTokensAllFeatures(on); // #361: tokens on ⇒ every feature open (featureGates.ts)
    if (!answered) { answered = true; answerListeners.forEach((l) => l()); }
    return on;
}
/** Has the app asked the server at least once this launch (success or not)? History pruning waits for it. */
export function tokensAnswered(): boolean { return answered; }
export function onTokensAnswered(fn: () => void): () => void {
    answerListeners.add(fn);
    return () => { answerListeners.delete(fn); };
}
export function __resetTokensOnMemo() { onMemo = null; answered = false; onBearer = null; onAccount = null; lastOn = false; changeListeners.clear(); setTokensAllFeatures(false); }

export async function fetchTokenStatus(bearer: string | null): Promise<TokenStatus | null> {
    try {
        const res = await fetchWithTimeout(buildApiUrl("/api/tokens/status"), {
            headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
        }, 12_000);
        const j = await res.json().catch(() => null);
        return res.ok && j && typeof j.enabled === "boolean" ? (j as TokenStatus) : null;
    } catch {
        return null;
    }
}

export async function fetchTokenHistory(bearer: string, limit = 30): Promise<TokenHistoryLine[] | null> {
    try {
        const res = await fetchWithTimeout(buildApiUrl(`/api/tokens/history?limit=${limit}`), {
            headers: { Authorization: `Bearer ${bearer}` },
        }, 12_000);
        const j = await res.json().catch(() => null);
        return res.ok && j && Array.isArray(j.lines) ? (j.lines as TokenHistoryLine[]) : null;
    } catch {
        return null;
    }
}

const REASONS = [
    "chat_reply", "story_voice", "yoga_voice", "stars_question", "stars_reading", "mindset_insight",
    "connect_notes", "connect_translation", "connect_free_companion", "pack", "welcome", "old_credits",
    "old_credits_back", "refund", "family_return", "gift", "adjustment",
] as const;

/** "Chat reply", "Pack 250", … (same words as the website). */
export function tokenReasonLabel(reason: string, pack?: string | null, t: TokensText = TOKENS_EN): string {
    if (reason === "pack" && pack) {
        const n = /(\d+)$/.exec(pack)?.[1];
        if (n) return fmt(t.packN, { n: Number(n).toLocaleString("en-IN") });
    }
    return (REASONS as readonly string[]).includes(reason) ? (t as Record<string, string>)[`r_${reason}`] : t.r_other;
}

/** "Today 14:02" / "Yesterday" / "31 Dec". */
export function tokenLineWhen(iso: string, now: Date = new Date(), t: TokensText = TOKENS_EN, lang = "en"): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86_400_000);
    const p2 = (n: number) => String(n).padStart(2, "0");
    if (diff === 0) return fmt(t.today, { time: `${p2(d.getHours())}:${p2(d.getMinutes())}` });
    if (diff === 1) return t.yesterday;
    let loc = lang === "en" ? "en-GB" : lang;
    try { Intl.DateTimeFormat(loc); } catch { loc = "en-GB"; }
    try { return d.toLocaleDateString(loc, { day: "numeric", month: "short" }); } catch { return d.toDateString(); }
}

/** The quiet line under the chat box (web mock-up screens 2 and 3). null ⇒ show nothing. */
export type TokenLine = { text: string; amber: boolean; action: "buy" | "sign_in" | null; actionLabel: string };
export function tokenChatLine(s: TokenStatus | null, t: TokensText = TOKENS_EN, lang?: string): TokenLine | null {
    const line = tokenChatLineRaw(s, t);
    // #361 step 33: the person's own digits (Bengali ৬ …) — see localDigits.
    return line && lang ? { ...line, text: localDigits(line.text, lang), actionLabel: localDigits(line.actionLabel, lang) } : line;
}
function tokenChatLineRaw(s: TokenStatus | null, t: TokensText): TokenLine | null {
    if (!s?.enabled) return null;
    const reply = s.prices?.chatReply ?? 6;
    if (!s.signedIn || s.guest) {
        const welcome = s.prices?.welcomeTokens ?? 60;
        const free = s.freeRepliesLeft != null && s.dailyFreeReplies != null ? fmt(t.lineGuest, { left: s.freeRepliesLeft, total: s.dailyFreeReplies }) : "";
        return { text: free, amber: false, action: "sign_in", actionLabel: fmt(t.signInWelcomeShort, { w: welcome }) };
    }
    if (s.unlimitedToday) return null;
    const total = s.balances?.total;
    if (total == null || s.freeRepliesLeft == null || s.dailyFreeReplies == null) return null;
    if (s.freeRepliesLeft === 0 && total < 30) {
        const n = Math.floor(total / reply);
        return { text: fmt(n === 1 ? t.lineAmberOne : t.lineAmber, { n: total, r: n }), amber: true, action: "buy", actionLabel: t.buy };
    }
    return {
        text: fmt(t.lineFree, { left: s.freeRepliesLeft, total: s.dailyFreeReplies, n: total.toLocaleString("en-IN"), p: reply }),
        amber: false, action: "buy", actionLabel: t.buy,
    };
}
