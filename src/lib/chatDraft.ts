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
