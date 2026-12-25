// src/auth/forgetPushToken.ts
// #332 F6: at sign-out, tell the server to forget THIS device's push address
// for the person signing out — on a shared TV or tablet, family calls and
// Connect notices for the person who left kept ringing for the next one.
// Never asks for notification permission, never blocks sign-out for long
// (4 s at most), never throws.
import { Platform } from "react-native";
import { buildApiUrl } from "../config/api";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";

const LIMIT_MS = 4_000;

export async function forgetPushToken(accessToken: string | null | undefined): Promise<void> {
    if (!accessToken || Platform.OS === "web") return;
    // The WHOLE step is capped (reading the push address can stall offline or
    // on a device without Google services) — sign-out never waits longer.
    await Promise.race([
        forget(accessToken),
        new Promise<void>((resolve) => setTimeout(resolve, LIMIT_MS)),
    ]);
}

async function forget(accessToken: string): Promise<void> {
    try {
        const Notifications = require("expo-notifications");
        const perm = await Notifications.getPermissionsAsync();
        if (!perm?.granted) return; // no permission ⇒ this device never registered one
        const Constants = require("expo-constants");
        const projectId = Constants.default?.expoConfig?.extra?.eas?.projectId
            ?? Constants.expoConfig?.extra?.eas?.projectId;
        const { data: pushToken } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
        if (!pushToken) return;
        await fetchWithTimeout(buildApiUrl("/api/connect/user/push-token"), {
            method: "DELETE",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({ token: pushToken }),
        }, LIMIT_MS);
    } catch { /* best effort */ }
}
