// #334 app: another screen (Your stars → "Talk about this with Imotara") hands a first line to the chat.
// The chat puts it in the message box when it comes into view — the person reads it and presses Send.
// Kept in memory only (never stored, never sent).
let pending = "";

export function setPendingChatDraft(text: string): void {
    pending = String(text ?? "").slice(0, 600);
}

/** The waiting draft, once (then it is gone). */
export function takePendingChatDraft(): string {
    const d = pending;
    pending = "";
    return d;
}

// #335 (web parity, owner 27 Dec 2026): chat → Your stars carries the person's topic the same way — the
// Your stars page puts it in its question box and the person still presses Send. Memory only.
let starsPending = "";

export function setPendingStarsDraft(text: string): void {
    starsPending = String(text ?? "").trim().slice(0, 300);
}

/** The waiting Your stars draft, once (then it is gone). */
export function takePendingStarsDraft(): string {
    const d = starsPending;
    starsPending = "";
    return d;
}
