// #354 (owner 28 Dec 2026): the phone top bar's ⋯, the Imotara pill and ☰ "Upgrade" open things that live
// inside the chat screen (its ⋯ menu, the companion panel, the upgrade sheet). The chat registers them here
// while it is mounted, and reports how many tips wait (green dot on ⋯).
import { useSyncExternalStore } from "react";

type ChatActions = { openMenu?: () => void; openCompanion?: () => void; openUpgrade?: () => void; openBreathing?: () => void };
let actions: ChatActions = {};

export function registerChatActions(a: ChatActions): () => void {
    actions = a;
    return () => { if (actions === a) actions = {}; };
}
export function openChatMenu(): void { actions.openMenu?.(); }
export function openChatCompanion(): void { actions.openCompanion?.(); }
export function openChatBreathing(): boolean { if (!actions.openBreathing) return false; actions.openBreathing(); return true; }
export function openChatUpgrade(): boolean { if (!actions.openUpgrade) return false; actions.openUpgrade(); return true; }

let tips = 0;
const tipListeners = new Set<() => void>();
export function setChatTipsWaiting(n: number): void {
    if (n === tips) return;
    tips = n;
    tipListeners.forEach((l) => l());
}
export function useChatTipsWaiting(): number {
    return useSyncExternalStore(
        (l) => { tipListeners.add(l); return () => { tipListeners.delete(l); }; },
        () => tips,
        () => tips,
    );
}
