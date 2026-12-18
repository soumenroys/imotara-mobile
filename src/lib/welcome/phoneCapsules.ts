// src/lib/welcome/phoneCapsules.ts
// 🔑 Owner 18 Dec 2026 ("এবার অ্যাপে একই কাজ করো" — the same A–G as the phone website, Preview 27):
//   A · at most ONE card in the chat — the ones that need an answer now: welcome back › check-in invite › survey;
//   B · that card folds away while the person is writing, and is gone once they send;
//   C · no card in the chat on the first day (invite + survey are not offered on day one — they wait);
//   D · one "welcome back" only (the multilingual card) — the two older English greetings are not shown;
//   E · everything else goes behind a 🔔 at the top (a dot when something is there);
//   F · all of it in the person's language (capsuleStrings.ts);
//   G · every ⋮ menu: Hide for now · Hide forever · Cancel.
// ⛔ The crisis card is never a capsule — it always shows in the conversation.
// Same rules as the website: imotaraapp src/lib/imotara/sideCapsules.ts.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { daysBetween } from "../analytics/visitTally";

/** True from the person's second calendar day with Imotara (no first day known = first day). */
export function isPastFirstDay(firstDay: string | null, today: string): boolean {
    if (!firstDay) return false;
    return daysBetween(firstDay, today) >= 1;
}

export type ChatCardKind = "welcomeBack" | "checkinInvite" | "exitQuestion";

/** Which of the chat cards may show right now (A + B). The invite/survey are list items, the welcome card is not. */
export function phoneChatCard(o: {
    welcomeBack: boolean;
    invite: boolean;
    exitQuestion: boolean;
    drafting: boolean;
}): ChatCardKind | null {
    if (o.drafting) return null;
    if (o.welcomeBack) return "welcomeBack";
    if (o.invite) return "checkinInvite";
    if (o.exitQuestion) return "exitQuestion";
    return null;
}

/** The message list as shown: the one-line extras (share line, feeling line) live in the 🔔, the invite/survey
 *  only while they are the one chat card. Pure — the stored messages are untouched. */
export function phoneVisibleMessages<M extends { isCheckInInvite?: boolean; isExitQuestion?: boolean; isShareLine?: boolean; isFeelingHint?: boolean }>(
    messages: M[],
    card: ChatCardKind | null,
): M[] {
    const needs = messages.some((m) => m.isCheckInInvite || m.isExitQuestion || m.isShareLine || m.isFeelingHint);
    if (!needs) return messages; // same array ⇒ the list does not redraw for nothing
    return messages.filter((m) => {
        if (m.isShareLine || m.isFeelingHint) return false;
        if (m.isCheckInInvite) return card === "checkinInvite";
        if (m.isExitQuestion) return card === "exitQuestion";
        return true;
    });
}

// "Hide forever" — one list for every capsule.
export const CAPSULE_OFF_KEY = "imotara.capsule.off.v1";

export function parseCapsulesOff(raw: string | null): string[] {
    try {
        const v: unknown = JSON.parse(raw ?? "[]");
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch { return []; }
}

export async function readCapsulesOff(): Promise<string[]> {
    try { return parseCapsulesOff(await AsyncStorage.getItem(CAPSULE_OFF_KEY)); } catch { return []; }
}

export async function writeCapsuleOff(name: string): Promise<string[]> {
    const next = Array.from(new Set([...(await readCapsulesOff()), name]));
    try { await AsyncStorage.setItem(CAPSULE_OFF_KEY, JSON.stringify(next)); } catch { /* for now only */ }
    return next;
}
