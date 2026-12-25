// src/screens/connect/family/familyRing.ts
// #332 F1: a family call rings ANYWHERE in the open app — any screen, phone,
// tablet or TV. Before, it rang only while the Family screen was open (the web
// page inside it polls), and a push that arrived while the app was open showed
// nothing. Two ways in, one prompt:
//   • a "family_call" push received while the app is in front;
//   • a light check every 15 s while the app is in front, ONLY for people who
//     have family (the server says hasFamily; re-asked every 10 min) — on a TV
//     without push this is what rings.
// Never while the Family screen itself is open (it shows the call already),
// and never for a call whose notification was just tapped.
// After a sign-in it also gives back the push address (sign-out forgets it) —
// for family calls and, for a companion, new session requests — only if
// notifications are already allowed. Answer on a prompt whose call has ended
// says so instead of opening a dead call.
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { supabase } from "../../../lib/supabase/client";
import { buildApiUrl } from "../../../config/api";
import { fetchWithTimeout } from "../../../lib/fetchWithTimeout";
import { appAlert } from "../../../lib/tv/appAlert";

import { isFamilyScreenOpen, markFamilyCallShown, wasFamilyCallShown } from "./familyScreenFlag";

const POLL_MS = 15_000;
const RECHECK_FAMILY_MS = 10 * 60_000;
const WHAT: Record<string, string> = { chat: "chat", audio: "audio call", video: "video call" };
const UUID = /^[0-9a-f-]{36}$/i;

/** The prompt text — exported for tests. */
export function ringText(fromName: string | undefined, mode: string): string {
    return `${fromName && fromName.trim() ? fromName.trim() : "Your family member"} wants to talk (${WHAT[mode] ?? "chat"}).`;
}

/** This device's push address, only if notifications are ALREADY allowed
 *  (never a permission prompt from here). null when there is none. */
async function pushAddressIfAllowed(): Promise<string | null> {
    try {
        const Notifications = require("expo-notifications");
        const perm = await Notifications.getPermissionsAsync();
        if (!perm?.granted) return null;
        const Constants = require("expo-constants");
        const projectId = Constants.default?.expoConfig?.extra?.eas?.projectId
            ?? Constants.expoConfig?.extra?.eas?.projectId;
        const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
        return data || null;
    } catch { return null; }
}

/** After a sign-in the push address is gone (sign-out forgets it, #332 F6).
 *  Give it back: as a family member (family calls) and, for a companion, for
 *  new session requests — the server answers 404 for someone who is not a
 *  companion and nothing changes. Never throws. */
async function rememberPushAddress(accessToken: string, as: "family" | "companion"): Promise<void> {
    try {
        const pushToken = await pushAddressIfAllowed();
        if (!pushToken) return;
        await fetchWithTimeout(buildApiUrl(as === "family" ? "/api/connect/user/push-token" : "/api/connect/consultant/profile"), {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify(as === "family" ? { token: pushToken } : { expo_push_token: pushToken }),
        }, 8_000);
    } catch { /* best effort */ }
}

/** Still ringing? Checked when Answer is pressed — the system dialog cannot be
 *  closed from code, so a prompt can outlive the call. */
async function stillOpen(callId: string): Promise<boolean | null> {
    try {
        const { data } = await supabase.auth.getSession();
        const t = data?.session?.access_token;
        if (!t) return null;
        const r = await fetchWithTimeout(buildApiUrl("/api/connect/family/calls"), { headers: { Authorization: `Bearer ${t}` } }, 6_000);
        if (!r.ok) return null;
        const d = await r.json();
        return ((d?.calls ?? []) as { id: string }[]).some((c) => c.id === callId);
    } catch { return null; }
}

/** The words when Answer is pressed after the caller already hung up. */
export const CALL_ENDED_TEXT = "This call has ended. You can call them back from Family.";

export function useFamilyRing(openFamilyCall: (callId: string) => void) {
    const pushFor = useRef<string>("");      // the user whose family push address was given back
    const companionFor = useRef<string>(""); // the user whose companion push address was given back
    const openRef = useRef(openFamilyCall);
    openRef.current = openFamilyCall;

    useEffect(() => {
        let alive = true;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let hasFamily: boolean | null = null;
        let familyCheckedAt = 0;

        const ring = (callId: string, text: string) => {
            if (!UUID.test(callId) || wasFamilyCallShown(callId) || isFamilyScreenOpen()) return;
            markFamilyCallShown(callId);
            appAlert("Family", text, [
                { text: "Not now", style: "cancel" },
                {
                    text: "Answer",
                    onPress: () => {
                        void stillOpen(callId).then((open) => {
                            // Unknown (offline) ⇒ open it anyway; Family shows the state.
                            if (open === false) {
                                appAlert("Family", CALL_ENDED_TEXT, [
                                    { text: "OK", style: "cancel" },
                                    { text: "Open Family", onPress: () => openRef.current("open") },
                                ]);
                            } else openRef.current(callId);
                        });
                    },
                },
            ]);
        };

        const check = async () => {
            if (!alive || AppState.currentState !== "active") return;
            try {
                const { data } = await supabase.auth.getSession();
                const s = data?.session;
                if (!s?.access_token || (s.user as { is_anonymous?: boolean })?.is_anonymous) { hasFamily = null; return; }
                if (companionFor.current !== s.user.id) {
                    companionFor.current = s.user.id;
                    void rememberPushAddress(s.access_token, "companion");
                }
                const askFamily = hasFamily === null || Date.now() - familyCheckedAt > RECHECK_FAMILY_MS;
                if (hasFamily === false && !askFamily) return;
                const r = await fetchWithTimeout(buildApiUrl(`/api/connect/family/calls${askFamily ? "?ring=1" : ""}`), {
                    headers: { Authorization: `Bearer ${s.access_token}` },
                }, 8_000);
                if (!r.ok) return;
                const d = await r.json();
                // An older server doesn't answer hasFamily ⇒ treat as "no family" and ask
                // again in 10 min — never a 15-second check for everyone.
                if (askFamily) { hasFamily = d?.hasFamily === true; familyCheckedAt = Date.now(); }
                if (hasFamily && pushFor.current !== s.user.id) {
                    pushFor.current = s.user.id;
                    void rememberPushAddress(s.access_token, "family");
                }
                for (const c of (d?.calls ?? []) as { id: string; mode: string; status: string; incoming: boolean; fromName?: string }[]) {
                    if (c.incoming && c.status === "ringing") ring(c.id, ringText(c.fromName, c.mode));
                }
            } catch { /* quiet — next round */ }
        };
        const loop = async () => {
            await check();
            if (alive) timer = setTimeout(loop, POLL_MS);
        };
        void loop();
        const appSub = AppState.addEventListener("change", (st) => { if (st === "active") void check(); });

        let pushSub: { remove: () => void } | null = null;
        try {
            const Notifications = require("expo-notifications");
            pushSub = Notifications.addNotificationReceivedListener((n: any) => {
                const data = n?.request?.content?.data as { type?: string; call_id?: string; mode?: string } | undefined;
                if (data?.type === "family_call" && typeof data.call_id === "string") {
                    ring(data.call_id, String(n?.request?.content?.body ?? ringText(undefined, data.mode ?? "chat")));
                }
            });
        } catch { /* no notifications module */ }

        return () => { alive = false; if (timer) clearTimeout(timer); appSub.remove(); pushSub?.remove(); };
    }, []);
}
