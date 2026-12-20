// #290 (owner 20 Dec 2026): a TV is shared — after ~2 minutes with nothing happening, the chat screen
// starts fresh so the next person doesn't see the last conversation. The chat itself STAYS in
// History (owner: "screen empty, chat stays in history") — this is exactly the "+ New" button.
//
// Never while someone is talking, typing, waiting for a reply or listening to one: those are "busy"
// and every change of them counts as activity. Coming back to the app after 2+ minutes away clears too.
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

export const TV_IDLE_CLEAR_MS = 120_000;

/** Pure — exported for tests. */
export function shouldIdleClear(now: number, lastActivity: number, busy: boolean, hasConversation: boolean, ms = TV_IDLE_CLEAR_MS): boolean {
    return !busy && hasConversation && now - lastActivity >= ms;
}

type Opts = {
    enabled: boolean;              // Platform.isTV
    busy: boolean;                 // recording / transcribing / waiting for reply / speaking
    hasConversation: boolean;      // the person said something on this screen
    activityKey: string;           // changes whenever something happens (messages, draft, states)
    onClear: () => void;
};

export function useTvIdleClear({ enabled, busy, hasConversation, activityKey, onClear }: Opts): void {
    const last = useRef(Date.now());
    const state = useRef({ busy, hasConversation, onClear });
    state.current = { busy, hasConversation, onClear };

    // any change = activity
    useEffect(() => { last.current = Date.now(); }, [activityKey, busy]);

    useEffect(() => {
        if (!enabled) return;
        const check = () => {
            const s = state.current;
            if (shouldIdleClear(Date.now(), last.current, s.busy, s.hasConversation)) {
                last.current = Date.now();
                s.onClear();
            }
        };
        const t = setInterval(check, 10_000);
        const sub = AppState.addEventListener("change", (st) => { if (st === "active") check(); });
        return () => { clearInterval(t); sub.remove(); };
    }, [enabled]);
}
