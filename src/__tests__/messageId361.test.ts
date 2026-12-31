import { readFileSync } from "fs";
import { join } from "path";
import { newMessageId } from "../lib/chat/messageId";

// #361 tokens, Phase 1 step 5: ONE id per message on the stream, the retry and the /api/respond
// fallback, so the server charges a message once (web docs/sql/tokens_p1_claim_reply.sql).
const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

describe("one id per message", () => {
  it("makes a fresh id the server accepts (8–100 plain characters)", () => {
    const a = newMessageId();
    const b = newMessageId();
    expect(a).not.toBe(b);
    for (const id of [a, b]) expect(id).toMatch(/^[A-Za-z0-9_.:-]{8,100}$/);
  });
  it("still works when the phone has no crypto.randomUUID", () => {
    const g = globalThis as { crypto?: unknown };
    const saved = g.crypto;
    try {
      Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true, writable: true });
      expect(newMessageId()).toMatch(/^m-[a-z0-9]+-[a-z0-9]+$/);
    } finally {
      Object.defineProperty(globalThis, "crypto", { value: saved, configurable: true, writable: true });
    }
  });
  it("the chat screen sends the same id to the stream and to callImotaraAI", () => {
    const s = read("screens/ChatScreen.tsx");
    expect(s).toMatch(/const sendMessageId = newMessageId\(\);\s+const cloudPayload: Record<string, unknown> = \{\s+messageId: sendMessageId,/);
    expect(s).toMatch(/remote = await callImotaraAI\(aiMessage, \{\s+messageId: sendMessageId,/);
  });
  it("callImotaraAI sends that id to chat-reply AND the /api/respond fallback", () => {
    const s = read("api/aiClient.ts");
    expect(s).toMatch(/const messageId = opts\?\.messageId \|\| newMessageId\(\);/);
    expect(s).toMatch(/messageId, \/\/ #361\n\s+\/\/ #17 \(26 Nov 2026\): see CallAIOptions\.connectVisible/);
    expect(s).toMatch(/requestId,\s+messageId, \/\/ #361: never charged twice for one message/);
  });
});
