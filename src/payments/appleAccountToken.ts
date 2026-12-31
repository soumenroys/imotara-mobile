// src/payments/appleAccountToken.ts
//
// #361 Phase 1 step 9 (31 Dec 2026): every Apple purchase carries the account id as Apple's
// appAccountToken. Apple signs it into the transaction, and the server refuses a transaction that
// was made for another account. Only a real UUID is sent (Apple requires one); else nothing — the
// purchase then works exactly as before.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function appleAccountTokenFor(userId: string | null | undefined): string | undefined {
    if (!userId || !UUID.test(userId)) return undefined;
    return userId.toLowerCase();
}
