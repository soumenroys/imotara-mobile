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
// For people with family it also gives back the push address after a sign-in
// (sign-out forgets it), if notifications are already allowed.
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

/** After a sign-in the push address is gone (sign-out forgets it, #332 F6).
 *  For someone with family, give it back — only if notifications are ALREADY
 *  allowed (never a permission prompt from here). Never throws. */
async function rememberPushAddress(accessToken: string): Promise<void> {
    try {
        const Notifications = require("expo-notifications");
        const perm = await Notifications.getPermissionsAsync();
        if (!perm?.granted) return;
        const Constants = require("expo-constants");
        const projectId = Constants.default?.expoConfig?.extra?.eas?.projectId
            ?? Constants.expoConfig?.extra?.eas?.projectId;
        const { data: pushToken } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
        if (!pushToken) return;
        await fetchWithTimeout(buildApiUrl("/api/connect/user/push-token"), {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({ token: pushToken }),
        }, 8_000);
    } catch { /* best effort */ }
}

export function useFamilyRing(openFamilyCall: (callId: string) => void) {
    const pushFor = useRef<string>(""); // the user whose push address was given back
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
                { text: "Answer", onPress: () => openRef.current(callId) },
            ]);
        };

        const check = async () => {
            if (!alive || AppState.currentState !== "active") return;
            try {
                const { data } = await supabase.auth.getSession();
                const s = data?.session;
                if (!s?.access_token || (s.user as { is_anonymous?: boolean })?.is_anonymous) { hasFamily = null; return; }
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
                    void rememberPushAddress(s.access_token);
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
