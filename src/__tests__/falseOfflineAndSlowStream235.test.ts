/**
 * #235 (owner, 10 Dec 2026): "Imotara says the network is not available while
 * every other app works, and replies on the device."
 *
 * Found by reading the code, 10 Dec:
 *  ① "offline" came from a reachability CHECK (Android's 'validated' flag, the
 *    iOS /api/health probe) — and fetchWithTimeout then refused to send ANY
 *    request, so nothing could ever succeed and clear it. Self-locking.
 *  ② the chat stream — the most frequent request — never reported success.
 *  ③ the stream had ONE 20s timer for the whole reply: a reply still arriving
 *    on a slow line was killed, its words deleted, and the reply asked again.
 */

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => () => {}), configure: jest.fn() },
}));

// The app streams through expo/fetch; route it to the stub installed per test.
jest.mock("expo/fetch", () => ({ fetch: (...a: unknown[]) => (globalThis.fetch as (...x: unknown[]) => unknown)(...a) }));

import fs from "fs";
import path from "path";
import {
  __setConnectivityForTest, isDefinitelyOffline, getConnectivity, getOfflineKind,
} from "../lib/network/online";
import { fetchWithTimeout, OfflineError } from "../lib/network/fetchWithTimeout";
import { streamChatReply, salvageStreamedReply } from "../api/aiClient";

const realFetch = globalThis.fetch;
afterEach(() => {
  __setConnectivityForTest("unknown");
  globalThis.fetch = realFetch;
  jest.restoreAllMocks();
});

const enc = new TextEncoder();
const sse = (t: string) => enc.encode(`data: ${JSON.stringify({ t })}\n`);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A streaming response whose chunks arrive with the given gaps (ms). */
function streamingResponse(chunks: Array<{ gap: number; bytes: Uint8Array }>, signal?: AbortSignal) {
  let i = 0;
  return {
    ok: true,
    headers: { get: () => "text/event-stream" },
    body: {
      getReader: () => ({
        read: async () => {
          if (i >= chunks.length) return { done: true, value: undefined };
          const c = chunks[i++];
          await new Promise<void>((resolve, reject) => {
            const t = setTimeout(resolve, c.gap);
            signal?.addEventListener("abort", () => { clearTimeout(t); const e = new Error("Aborted"); e.name = "AbortError"; reject(e); });
          });
          return { done: false, value: c.bytes };
        },
      }),
    },
  };
}

describe("① a failed reachability CHECK no longer stops the app from trying", () => {
  it("'unreachable' (network present, check failed) is NOT definitely offline", () => {
    __setConnectivityForTest("offline", "unreachable");
    expect(getConnectivity()).toBe("offline"); // the banner may still say so…
    expect(isDefinitelyOffline()).toBe(false); // …but requests are tried
    expect(getOfflineKind()).toBe("unreachable");
  });

  it("'no_connection' (the OS says no network) still fails at once — UX-10 kept", async () => {
    const spy = jest.fn();
    globalThis.fetch = spy as never;
    __setConnectivityForTest("offline", "no_connection");
    await expect(fetchWithTimeout("https://example.com", {})).rejects.toBeInstanceOf(OfflineError);
    expect(spy).not.toHaveBeenCalled();
  });

  it("🔑 with 'unreachable' the request is SENT, and its success clears the false offline", async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: true })) as never;
    __setConnectivityForTest("offline", "unreachable");
    await fetchWithTimeout("https://example.com", {});
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(getConnectivity()).toBe("online");
  });
});

describe("② the chat stream counts as proof the network works", () => {
  it("a stream answer clears a stale 'offline'", async () => {
    __setConnectivityForTest("offline", "unreachable");
    globalThis.fetch = jest.fn(async (_u: unknown, init: { signal?: AbortSignal }) =>
      streamingResponse([{ gap: 5, bytes: sse("Hello there.") }, { gap: 5, bytes: enc.encode("data: [DONE]\n") }], init?.signal)) as never;
    const r = await streamChatReply({}, undefined, () => {}, 500);
    expect(r.ok).toBe(true);
    expect(getConnectivity()).toBe("online");
  });
});

describe("③ slow line: the window is 'nothing arrived', not 'everything arrived'", () => {
  it("a reply that takes LONGER than the timeout overall, but keeps arriving, is kept whole", async () => {
    // 6 chunks × 120ms = 720ms total, timeout 300ms: the old single timer killed this.
    const chunks = ["I hear you. ", "That sounds ", "really heavy. ", "I'm here. ", "Tell me more."]
      .map((t) => ({ gap: 120, bytes: sse(t) }));
    chunks.push({ gap: 120, bytes: enc.encode("data: [DONE]\n") });
    globalThis.fetch = jest.fn(async (_u: unknown, init: { signal?: AbortSignal }) => streamingResponse(chunks, init?.signal)) as never;
    const r = await streamChatReply({}, undefined, () => {}, 300);
    expect(r.ok).toBe(true);
    expect(r.text).toBe("I hear you. That sounds really heavy. I'm here. Tell me more.");
  });

  it("a line that goes silent still fails within the timeout", async () => {
    const chunks = [{ gap: 10, bytes: sse("I hear you. ") }, { gap: 5_000, bytes: sse("never") }];
    globalThis.fetch = jest.fn(async (_u: unknown, init: { signal?: AbortSignal }) => streamingResponse(chunks, init?.signal)) as never;
    const started = Date.now();
    const r = await streamChatReply({}, undefined, () => {}, 300);
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(r.ok).toBe(false);
    expect(r.failureKind).toBe("timeout");
  });

  it("🔑 words already shown are handed back (to the last finished sentence), not deleted", async () => {
    const chunks = [{ gap: 10, bytes: sse("I hear you. That sounds really ") }, { gap: 5_000, bytes: sse("heavy.") }];
    globalThis.fetch = jest.fn(async (_u: unknown, init: { signal?: AbortSignal }) => streamingResponse(chunks, init?.signal)) as never;
    const r = await streamChatReply({}, undefined, () => {}, 300);
    expect(r.partialText).toBe("I hear you.");
  });

  it("the person's own Undo still discards everything", async () => {
    const ctrl = new AbortController();
    const chunks = [{ gap: 10, bytes: sse("I hear you. More") }, { gap: 5_000, bytes: sse("x") }];
    globalThis.fetch = jest.fn(async (_u: unknown, init: { signal?: AbortSignal }) => streamingResponse(chunks, init?.signal)) as never;
    const p = streamChatReply({}, undefined, () => {}, 2_000, ctrl.signal);
    await wait(60);
    ctrl.abort();
    const r = await p;
    expect(r.partialText).toBeUndefined();
  });
});

describe("salvage keeps short native-script replies (same floor as web)", () => {
  it.each([
    ["ঠিক আছে। আমি", "ঠিক আছে।"],
    ["Take care. And", "Take care."],
    ["no full stop at all", ""],
    ["Ok. ", ""], // under the 8-char floor
  ])("%s → %s", (input, out) => {
    expect(salvageStreamedReply(input)).toBe(out);
  });
});

describe("the fallback count carries NO words and NO identity", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/lib/network/fallbackBeacon.ts"), "utf8");
  it("its body is exactly platform, reason, connectivity, offlineKind", () => {
    expect(src).toMatch(/body: JSON\.stringify\(\{ platform, reason, connectivity, offlineKind \}\)/);
    expect(src).not.toMatch(/Authorization|userId|accessToken|message|text:/);
  });
  it("it is sent even while the app believes it is offline (plain fetch, not fetchWithTimeout)", () => {
    expect(src).not.toMatch(/fetchWithTimeout\(/);
  });
});
