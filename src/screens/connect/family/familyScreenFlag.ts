// #332 F1: whether the Family screen is open right now (its own page shows the
// call, so the app-wide ring stays quiet). No imports on purpose — FamilyModal
// familyRing and RootNavigator use it.
let open = false;
export function setFamilyScreenOpen(v: boolean) { open = v; }
export function isFamilyScreenOpen() { return open; }

// Family calls already shown (a prompt or a tapped notification) — each one once.
const shownCalls = new Set<string>();
export function markFamilyCallShown(id: string) { shownCalls.add(id); }
export function wasFamilyCallShown(id: string) { return shownCalls.has(id); }
