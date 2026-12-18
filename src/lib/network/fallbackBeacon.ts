// src/lib/network/fallbackBeacon.ts
//
// #235 (owner, 10 Dec 2026): "it says the network is not available while every
// other app works, and answers on the device." We could not say how often that
// happens: history keeps no cloud/local mark, and the server never sees a reply
// that was made on the phone. This sends ONE count-only line when it happens.
//
// ⛔ COUNTS ONLY. No words, no user id, no device id, no token — only which
// platform, why, and what the connectivity check said at that moment. The same
// promise as the X-Imotara-Platform header (fetchWithTimeout.ts): nothing here
// can identify anybody.
//
// 🔑 Plain fetch, NOT fetchWithTimeout: that one refuses to send while the app
// believes it is offline — and a beacon that ARRIVES while the app believed it
// was offline is precisely the evidence of a false "offline" we need.
// Fire-and-forget: it never delays, changes or blocks a reply.

import { Platform } from "react-native";
import { IMOTARA_API_BASE_URL } from "../../config/api";
import { APP_VERSION } from "../../config/appVersion";
import { getConnectivity, getOfflineKind } from "./online";

export type FallbackReason = "quota" | "offline" | "timeout" | "unreachable" | "server";

export function reportReplyFallback(reason: FallbackReason): void {
  try {
    const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "unknown";
    const connectivity = getConnectivity();
    const offlineKind = getOfflineKind() ?? "none";
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5_000);
    fetch(`${IMOTARA_API_BASE_URL}/api/reply-fallback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Imotara-Platform": platform,
        "X-Imotara-Version": APP_VERSION,
      },
      body: JSON.stringify({ platform, reason, connectivity, offlineKind }),
      signal: ctrl.signal,
    })
      .catch(() => { /* truly offline: nothing to count, nothing to do */ })
      .finally(() => clearTimeout(t));
  } catch {
    /* never let counting touch the reply */
  }
}
