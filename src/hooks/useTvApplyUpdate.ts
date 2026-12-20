// 📺 #290 — OWNER 20 Dec 2026 (critical): "the app looks for a new update by itself and updates
// itself" must work on TV too.
//
// Phones: expo-updates checks on every launch (CHECK_ON_LAUNCH ALWAYS, wait 0) and the downloaded
// update starts on the NEXT launch. A TV is rarely launched fresh: the app is resumed from the
// home screen and can stay alive for days, so a downloaded update could wait a long time.
//
// TV only: at most every 6 hours, while the app is open and NOBODY is using it (2 quiet minutes,
// the same rule as idle-clear, and nobody talking, typing, waiting or listening), ask for an update.
// If there is one, download it and restart into it, but only if the TV is STILL quiet. The chat
// stays in History, the same as idle-clear. ⛔ Never in the middle of a conversation; never on phones.
// ⛔ Never throws: any failure leaves the app as it is, and the next launch check still applies.
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import * as Updates from "expo-updates";
import { TV_IDLE_CLEAR_MS } from "./useTvIdleClear";

export const TV_UPDATE_CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

/** Pure — exported for tests. */
export function shouldCheckTvUpdate(p: { now: number; lastActivity: number; lastCheck: number; busy: boolean; enabled: boolean }): boolean {
    if (!p.enabled || p.busy) return false;
    if (p.now - p.lastActivity < TV_IDLE_CLEAR_MS) return false;
    return p.now - p.lastCheck >= TV_UPDATE_CHECK_EVERY_MS;
}

type Opts = { enabled: boolean; busy: boolean; activityKey: string };

export function useTvApplyUpdate({ enabled, busy, activityKey }: Opts): void {
    const lastActivity = useRef(Date.now());
    const lastCheck = useRef(Date.now()); // the launch check has just run — first TV check ≥ 6 h later
    const busyRef = useRef(busy);
    busyRef.current = busy;
    const running = useRef(false);

    useEffect(() => { lastActivity.current = Date.now(); }, [activityKey, busy]);

    useEffect(() => {
        if (!enabled || !Updates.isEnabled) return;
        const quiet = () => !busyRef.current && Date.now() - lastActivity.current >= TV_IDLE_CLEAR_MS;
        const tick = async () => {
            if (running.current) return;
            if (!shouldCheckTvUpdate({ now: Date.now(), lastActivity: lastActivity.current, lastCheck: lastCheck.current, busy: busyRef.current, enabled })) return;
            running.current = true;
            lastCheck.current = Date.now();
            try {
                const check = await Updates.checkForUpdateAsync();
                if (!check.isAvailable) return;
                const fetched = await Updates.fetchUpdateAsync();
                if (fetched.isNew && quiet() && AppState.currentState === "active") {
                    await Updates.reloadAsync();
                }
                // Not quiet any more ⇒ the downloaded update starts on the next launch, as on phones.
            } catch {
                // offline / server busy ⇒ try again in 6 h
            } finally {
                running.current = false;
            }
        };
        const t = setInterval(() => { void tick(); }, 60_000);
        const sub = AppState.addEventListener("change", (st) => { if (st === "active") void tick(); });
        return () => { clearInterval(t); sub.remove(); };
    }, [enabled]);
}
