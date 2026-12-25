// #331 (owner OK 25 Dec 2026): scheduled bookings — same rules as the web
// (imotaraapp src/lib/connect/scheduled.ts). The server decides; this only
// drives what the screen shows.
//   pending + confirmed_at NULL  = request, waiting for the companion
//   pending + confirmed_at SET   = confirmed booking, not started yet
//   active                       = started at the meeting time

export const START_EARLY_MIN = 10;
export const DEFAULT_DURATION_MIN = 60;

export type ScheduledRow = {
    type?: string | null;
    status?: string | null;
    scheduled_at?: string | null;
    scheduled_duration_min?: number | null;
    confirmed_at?: string | null;
};

export type StartState = "too_early" | "open" | "missed";

export function startState(row: ScheduledRow, now = Date.now()): StartState {
    if (!row.scheduled_at) return "open";
    const at = Date.parse(row.scheduled_at);
    if (Number.isNaN(at)) return "open";
    const d = row.scheduled_duration_min;
    const dur = Number.isInteger(d) && (d as number) >= 5 ? (d as number) : DEFAULT_DURATION_MIN;
    if (now < at - START_EARLY_MIN * 60_000) return "too_early";
    if (!row.confirmed_at && now > at) return "missed"; // a request nobody confirmed lapses at its time
    if (now > at + dur * 60_000) return "missed";
    return "open";
}

/** A booking (request or confirmed) — waits for its time, never for an instant answer. */
export function isBooking(row: ScheduledRow): boolean {
    return row.type === "scheduled" && row.status === "pending";
}

export function isConfirmedBooking(row: ScheduledRow): boolean {
    return isBooking(row) && !!row.confirmed_at;
}

/** "Sat 26 Dec, 6:00 pm" in this device's time zone. */
export function formatWhen(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
        return d.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    } catch {
        return d.toLocaleString();
    }
}

export function startOpensAt(iso: string): string {
    return new Date(Date.parse(iso) - START_EARLY_MIN * 60_000).toISOString();
}
