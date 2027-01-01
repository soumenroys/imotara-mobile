// #361 step 28: "open the Tokens screen" and "a balance changed" from anywhere — no screen or sign-in imports,
// so any screen (and its tests) can use it. TokensHost (App root) registers the opener.
import { tokensOn } from "./tokenStatus";

let opener: (() => void) | null = null;
const changeListeners = new Set<() => void>();

/** TokensHost only. */
export function setTokensOpener(fn: (() => void) | null): void { opener = fn; }

/** Opens the Tokens screen. false ⇒ not opened (tokens are off, or the host is not mounted). */
export async function openTokens(): Promise<boolean> {
    if (!opener || !(await tokensOn())) return false;
    opener();
    return true;
}
/**
 * 🔴 iPhone (owner 01 Jan 2027, TestFlight 1.8.2): opening Tokens from INSIDE another window (the swipe-in
 * plan panel, the 🔔 list) froze the whole app — iOS cannot show a new window while another is open or still
 * closing; the refused one stayed stuck, invisible, on top and took every tap. So: close the caller's window
 * first, then open Tokens after `waitMs` (callers pass 700 on iOS, 0 elsewhere). false ⇒ nothing was closed.
 */
export async function openTokensAfterClose(close: () => void, waitMs: number): Promise<boolean> {
    if (!opener || !(await tokensOn())) return false;
    close();
    setTimeout(() => { opener?.(); }, waitMs);
    return true;
}
/** Screens that show a balance re-read it after a purchase. */
export function onTokensChanged(fn: () => void): () => void {
    changeListeners.add(fn);
    return () => { changeListeners.delete(fn); };
}
export function tokensChanged(): void { changeListeners.forEach((l) => { try { l(); } catch { /* ignore */ } }); }
