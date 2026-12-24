// #325 (24 Dec 2026): one place for the app's questions and notices.
// Phones and tablets: exactly the system dialog (same arguments, nothing changes).
// TV: the system dialog opens with NO button focused, so OK on the remote did
// nothing until an arrow was pressed (Google TV test, 24 Dec). On TV the same
// question goes to <TvAlertHost/>, whose main button holds the remote's focus.
import { Alert, Platform, type AlertButton, type AlertOptions } from "react-native";

export type TvAlert = { id: number; title: string; message?: string; buttons: AlertButton[]; options?: AlertOptions };
type Listener = (a: TvAlert) => void;

let nextId = 1;
const listeners = new Set<Listener>();
const waiting: TvAlert[] = [];

/** TvAlertHost subscribes; questions raised before it mounts wait and are shown once it does. */
export function subscribeTvAlerts(fn: Listener): () => void {
    listeners.add(fn);
    while (waiting.length) fn(waiting.shift()!);
    return () => { listeners.delete(fn); };
}

/** Same signature as Alert.alert. */
export function appAlert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): void {
    if (!Platform.isTV) { Alert.alert(title, message, buttons, options); return; }
    const a: TvAlert = { id: nextId++, title, message, buttons: buttons && buttons.length ? buttons : [{ text: "OK" }], options };
    if (listeners.size === 0) { waiting.push(a); return; }
    for (const l of listeners) l(a);
}

/** The button that gets the remote's focus: the last one that is not "cancel" (Android puts the positive button last), else the last. */
export function mainButtonIndex(buttons: AlertButton[]): number {
    for (let i = buttons.length - 1; i >= 0; i--) if (buttons[i].style !== "cancel") return i;
    return buttons.length - 1;
}

/**
 * The button that holds the remote's focus when the dialog opens: the main one — except when the
 * main one is destructive (Delete, End, Sign out…) and there is a Cancel: then Cancel, so a single
 * OK can never delete something by accident.
 */
export function focusButtonIndex(buttons: AlertButton[]): number {
    const m = mainButtonIndex(buttons);
    const c = buttons.findIndex((b) => b.style === "cancel");
    return buttons[m]?.style === "destructive" && c >= 0 ? c : m;
}

/** What the remote's Back does: the "cancel" button if there is one; a lone button (a notice) is pressed; otherwise Back is ignored, like the system dialog. */
export function backButtonIndex(buttons: AlertButton[]): number | null {
    const c = buttons.findIndex((b) => b.style === "cancel");
    if (c >= 0) return c;
    return buttons.length === 1 ? 0 : null;
}
