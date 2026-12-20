// #290: every TV sign-in entry opens the ONE "sign in with your phone" screen (TvPhoneSignIn),
// mounted once in App.tsx — same idea as auth/emailSignInBus.ts.
type Listener = () => void;
const listeners = new Set<Listener>();

export function openTvPhoneSignIn(): void {
    listeners.forEach((l) => l());
}
export function onOpenTvPhoneSignIn(l: Listener): () => void {
    listeners.add(l);
    return () => { listeners.delete(l); };
}

/** #290: Settings focus id — chat ••• → "Sign in" on a TV lands ON "Sign in with your phone". */
export const TV_SIGNIN_FOCUS = "tv_signin";
