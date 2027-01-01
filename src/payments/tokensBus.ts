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
/** Screens that show a balance re-read it after a purchase. */
export function onTokensChanged(fn: () => void): () => void {
    changeListeners.add(fn);
    return () => { changeListeners.delete(fn); };
}
export function tokensChanged(): void { changeListeners.forEach((l) => { try { l(); } catch { /* ignore */ } }); }
