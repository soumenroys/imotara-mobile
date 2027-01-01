// src/notice/changesNotice.ts
//
// #361 step 32 (owner 01 Jan 2027, card design A): the 30-day "What's changing" notice in the apps
// (phone, tablet, TV). The website builds every word for THIS person, in their Imotara language:
//   GET /api/notice/changes?lang=&tz=&app=   (Bearer: real account or guest)
//   ⇒ { show:false }                 outside the notice window — nothing shows anywhere (today)
//   ⇒ { show:true, notice }          card (top of chat) + full notice + one menu row, until Day 30
// One fetch (the chat screen), one shared answer here: the menu rows and the full-notice screen read it.
// "Got it" / "See what changes" marks it seen on this device (AsyncStorage), like the website's localStorage.
// ⛔ A failed read = no notice (never an error on screen). Nothing here buys anything or opens a browser.

import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildApiUrl } from "../config/api";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";

export type ChangesNotice = {
    version: string;
    lang: string;
    dates: { notice: string; day0: string; day30: string };
    groups: string[];
    card: { title: string; lead: string; free: string; mine: string; see: string; got: string };
    page: {
        title: string;
        hello: string;
        intro: string;
        sections: { head: string; lines: string[]; list?: boolean; mine?: boolean }[];
        links: { label: string; href: string }[];
        contact: string;
        thanks: string;
        sign: string;
    };
    menu: string;
};

export const noticeSeenKey = (version: string) => `imotara.notice.${version}.seen`;
export const RTL_LANGS = ["ar", "he", "ur"];

/** The query the website expects (same as the web chat's), plus ?preview=1 for internal test accounts. */
export function noticeUrlPath(lang: string, tz: string, app: string, preview = false): string {
    const q = [`lang=${encodeURIComponent(lang)}`, `tz=${encodeURIComponent(tz)}`, `app=${encodeURIComponent(app)}`];
    if (preview) q.push("preview=1");
    return `/api/notice/changes?${q.join("&")}`;
}

/** A well-formed notice, or null (anything unexpected ⇒ show nothing). */
export function parseNotice(j: unknown): ChangesNotice | null {
    const o = j as { ok?: boolean; show?: boolean; notice?: ChangesNotice } | null;
    if (!o || o.ok !== true || o.show !== true || !o.notice) return null;
    const n = o.notice;
    if (typeof n.version !== "string" || !n.card || typeof n.card.title !== "string" || !n.page || !Array.isArray(n.page.sections)) return null;
    if (typeof n.menu !== "string" || !n.menu) return null;
    return n;
}

// ── the one shared answer ────────────────────────────────────────────────────
let current: ChangesNotice | null = null;
const listeners = new Set<(n: ChangesNotice | null) => void>();
export function getChangesNotice(): ChangesNotice | null { return current; }
export function subscribeChangesNotice(fn: (n: ChangesNotice | null) => void): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}
export function setChangesNotice(n: ChangesNotice | null): void {
    if (n === current || (n && current && JSON.stringify(n) === JSON.stringify(current))) return;
    current = n;
    listeners.forEach((l) => l(n));
}

export async function fetchChangesNotice(opts: { bearer: string | null; lang: string; tz: string; app: string; preview?: boolean }): Promise<ChangesNotice | null> {
    try {
        const res = await fetchWithTimeout(
            buildApiUrl(noticeUrlPath(opts.lang, opts.tz, opts.app, opts.preview)),
            opts.bearer ? { headers: { Authorization: `Bearer ${opts.bearer}` } } : {},
            8_000,
        );
        if (!res.ok) return null;
        return parseNotice(await res.json().catch(() => null));
    } catch {
        return null; // offline ⇒ no notice this time
    }
}

export async function noticeSeen(version: string): Promise<boolean> {
    try { return (await AsyncStorage.getItem(noticeSeenKey(version))) === "1"; } catch { return false; }
}
export function markNoticeSeen(version: string): void {
    AsyncStorage.setItem(noticeSeenKey(version), "1").catch(() => {});
}

// ── open the full notice from anywhere (menu row, card, TV menu) ─────────────
const openers = new Set<() => void>();
export function subscribeOpenChangesNotice(fn: () => void): () => void {
    openers.add(fn);
    return () => { openers.delete(fn); };
}
export function openChangesNotice(): boolean {
    if (!current || openers.size === 0) return false;
    markNoticeSeen(current.version);
    openers.forEach((o) => o());
    return true;
}

/** The card shows until "Got it"/"See", and only until the person sends something after it appeared
 *  (old messages that load later don't count). */
export function showChangesCard(p: { notice: ChangesNotice | null; seen: boolean; shownAt: number | null; lastUserAt: number }): boolean {
    return !!p.notice && !p.seen && p.shownAt !== null && p.lastUserAt < p.shownAt;
}

/** The menu row's label while the notice is on (Day 0 − 30 … Day 30), else null ⇒ no row. */
export function useChangesNoticeMenu(): string | null {
    const [n, setN] = useState<ChangesNotice | null>(current);
    useEffect(() => subscribeChangesNotice(setN), []);
    return n?.menu ?? null;
}
