/**
 * #361 tokens, Phase 1 step 5: one ID per message, made where the message is sent and passed
 * unchanged to every route that may answer it (chat-reply stream, retry, /api/respond fallback),
 * so the server charges each message once (web lib/imotara/claimReply.ts).
 */
export function newMessageId(): string {
  try {
    const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
    if (c?.randomUUID) return c.randomUUID();
  } catch { /* fall through */ }
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
