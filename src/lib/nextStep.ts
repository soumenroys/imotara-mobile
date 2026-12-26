// #335 (owner 26 Dec 2026, web; owner 27 Dec 2026: "exactly as on the web" for phones and TV):
// the next step under the newest Imotara reply — one offer with "✓ Yes", 2 next questions, and (rarely)
// a link to Your stars or Connect. Same server step as the website (/api/chat-next, only when its switch
// is on for this account); the reply itself is never changed. Nothing is stored on the server.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildApiUrl } from "../config/api";

export type NextStepLink = "stars" | "connect" | null;
export interface ChatNextStep { offer: string; next: string[]; link: NextStepLink }

export const NEXT_STEP_ENABLED_KEY = "imotara.nextstep.enabled.v1";

/** On unless the person turned it off in Settings (same default as the website). */
export async function nextStepEnabled(): Promise<boolean> {
    try { return (await AsyncStorage.getItem(NEXT_STEP_ENABLED_KEY)) !== "0"; } catch { return true; }
}
export async function setNextStepEnabled(on: boolean): Promise<void> {
    try { await AsyncStorage.setItem(NEXT_STEP_ENABLED_KEY, on ? "1" : "0"); } catch { /* storage unavailable */ }
}

/** A clean step or null (switch off, skipped, nothing useful, network trouble — the reply is never affected). */
export function cleanClientStep(raw: unknown): ChatNextStep | null {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const offer = typeof r.offer === "string" ? r.offer.trim() : "";
    const next = Array.isArray(r.next) ? r.next.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()).slice(0, 2) : [];
    const link: NextStepLink = r.link === "stars" || r.link === "connect" ? r.link : null;
    if (!offer && next.length === 0 && !link) return null;
    return { offer, next, link };
}

export async function fetchNextStep(input: {
    lang: string; userText: string; reply: string; prior: string[]; crisis: boolean; linkUsed: boolean; connectShown: boolean;
    token?: string | null;
}): Promise<ChatNextStep | null> {
    const { token, ...body } = input;
    if (!token) return null; // the server needs to know who asks (guest or signed in) — no token, no step
    try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 15000);
        const res = await fetch(buildApiUrl("/api/chat-next"), {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(body),
            signal: ctl.signal,
        }).finally(() => clearTimeout(t));
        if (!res.ok) return null;
        return cleanClientStep(await res.json());
    } catch {
        return null;
    }
}

/** Settings shows its switch only when the server says the next step is on for this account (GET 200). */
export async function nextStepAvailable(token: string | null | undefined): Promise<boolean> {
    if (!token) return false;
    try {
        const res = await fetch(buildApiUrl("/api/chat-next"), { headers: { Authorization: `Bearer ${token}` } });
        return res.ok;
    } catch { return false; }
}

/** What the model sees of an earlier reply: the reply plus the offer shown under it (so "Yes" makes sense). */
export function contentWithOffer(content: string, step?: ChatNextStep | null): string {
    return step?.offer ? `${content}\n\n${step.offer}` : content;
}

/** Resolves to `p`'s value, or null after `ms` (the voice offer never holds the mic shut for long). */
export function withinMs<T>(p: Promise<T>, ms: number): Promise<T | null> {
    return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

/** The newest user message (what the next step answers). */
export function lastUserText(msgs: { from: string; text?: string }[]): string {
    for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].from === "user") return String(msgs[i].text ?? "");
    return "";
}
