// src/state/historyScope.ts — pure helpers for WHERE history is kept on the phone.
// ⇒ src/__tests__/signOutHidesAccountChats.test.ts

/**
 * 🔑 #94 (owner, 14 Nov 2026): "keep, but hide". Each REAL account keeps its own history
 * on this phone under `${base}:acct:<user id>`; a guest (signed out / anonymous) uses the
 * old scoped key. Signing out therefore hides the account's chats from the next person,
 * and signing in again shows them. Chats written as a guest MOVE into the account at
 * sign-in (#135). accountScope: "" = guest · "acct:<id>" = account.
 */
export function storageKeyFor(base: string, accountScope: string, chatLinkKey: unknown, localUserScopeId: unknown) {
    if (accountScope) return `${base}:${accountScope}`;
    // The pre-#94 guest layout (same as HistoryContext scopedKey).
    const scope = String(chatLinkKey ?? "").trim();
    if (scope) return `${base}:${scope}`;
    const local = String(localUserScopeId ?? "").trim();
    return local ? `${base}:local:${local}` : `${base}:local`;
}

/** Account items first, then guest items not already there; oldest → newest. */
export function mergeGuestIntoAccount<T extends { id: string; timestamp?: number }>(account: T[], guest: T[]): T[] {
    const seen = new Set(account.map((i) => i.id));
    const merged = [...account, ...guest.filter((i) => !seen.has(i.id))];
    return merged
        .map((item, index) => ({ item, index }))
        .sort((a, b) => ((a.item.timestamp ?? 0) - (b.item.timestamp ?? 0)) || (a.index - b.index))
        .map((x) => x.item);
}

/**
 * #336 (found 27 Dec 2026 in the #335 app test): when a NEW guest's sign-up finishes, the guest gets its link id
 * (chatLinkKey "" → its id), history clears and reloads from the phone — and a reply that landed in that moment
 * was dropped. The same happens at a real sign-in (guest → "acct:<id>").
 *
 * In exactly those two switches the person is the SAME (a guest whose chats already move along: pre-link history
 * into the linked key, guest chats into the account, #135), so what was on screen and what arrived during the
 * reload is carried over. Every other switch (sign-out, one account → another, any link change of a linked guest)
 * carries NOTHING — one person's chats must never appear in another's (#94).
 */
export interface HistoryScopeState { accountScope: string | null; chatLinkKey: string }
export function carriesOverOnScopeSwitch(prev: HistoryScopeState | null, next: HistoryScopeState): boolean {
    if (!prev || prev.accountScope !== "") return false; // only FROM a guest
    if (next.accountScope && next.accountScope.startsWith("acct:")) return true; // guest signs in ⇒ chats move in
    return next.accountScope === "" && !prev.chatLinkKey && !!next.chatLinkKey; // the guest's first link id
}
