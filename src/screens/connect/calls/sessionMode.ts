// src/screens/connect/calls/sessionMode.ts
// #281/#282: small pure helpers for call sessions in the app (same maths as the
// web's src/lib/connect/callPricing.ts — keep them in step).

export type SessionMode = "chat" | "audio" | "video";

export const TRANSLATION_MINUTE_FACTOR = 1.1;

export function isCallMode(m: unknown): m is "audio" | "video" {
    return m === "audio" || m === "video";
}

/** Price of one minute: chat = companion rate; call = companion rate + call charge. */
export function pricePerMin(mode: SessionMode, modeRate: number, callCharge: number): number {
    const rate = Math.max(0, Number(modeRate) || 0);
    if (mode === "chat") return +rate.toFixed(4);
    return +(rate + Math.max(0, Number(callCharge) || 0)).toFixed(4);
}

/**
 * Bought chat-minutes one real minute uses (the balance is kept in those).
 * Call: minute price ÷ chat price paid. Translated chat: 1.1. Otherwise 1.
 * 0 = a call whose price is not known yet.
 */
export function minuteStep(s: {
    mode?: string | null;
    mode_rate_per_min?: number | null;
    call_charge_per_min?: number | null;
    rate_per_min?: number | null;
}, translationOn: boolean): number {
    if (isCallMode(s.mode)) {
        // #305: the call price has not arrived yet (first second of the screen) —
        // 0 = "not known yet"; the countdown shows "—" instead of a chat-rate figure.
        if (s.mode_rate_per_min == null) return 0;
        const price = pricePerMin(s.mode, Number(s.mode_rate_per_min ?? 0), Number(s.call_charge_per_min ?? 0));
        const chat = Number(s.rate_per_min ?? 0);
        if (price <= 0 || !Number.isFinite(chat) || chat <= 0) return 1;
        return +(price / chat).toFixed(4);
    }
    return translationOn ? TRANSLATION_MINUTE_FACTOR : 1;
}

const CALL_AND_NOTES_KEYS = [
    "mode", "mode_rate_per_min", "call_charge_per_min",
    "notes_available", "notes_user_ok", "notes_companion_ok", "notes_status", "notes_charge", "notes_estimate_30min",
] as const;

/** Only the call + notes fields of a session row (absent ones are left out). */
export function pickCallAndNotes(row: Record<string, unknown> | null | undefined): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (!row) return out;
    for (const k of CALL_AND_NOTES_KEYS) if (row[k] !== undefined) out[k] = row[k];
    return out;
}

export const MODE_LABEL: Record<SessionMode, string> = { chat: "Chat", audio: "Audio call", video: "Video call" };
