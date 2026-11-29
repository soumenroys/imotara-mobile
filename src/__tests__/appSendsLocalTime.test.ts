// #213 / #211 app part (owner, 29 Nov 2026): the app sends the person's local hour + minute, the same
// fields the website sends, so a reply never calls 3:50 at night "a quiet afternoon".
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { withLocalTime } from "../api/aiClient";

const CLIENT = readFileSync(join(__dirname, "../api/aiClient.ts"), "utf8");
const SERVER = join(__dirname, "../../../imotaraapp/src/lib/imotara/replyNameAndTime.ts");

describe("#213 local time in every reply request", () => {
  it("adds the hour and minute of the phone's clock — nothing else", () => {
    const out = withLocalTime({ lang: "en" }, new Date(2026, 10, 29, 3, 50));
    expect(out).toEqual({ lang: "en", clientLocalHour: 3, clientLocalMinute: 50 });
  });
  it("midnight is 0, not missing", () => {
    expect(withLocalTime({}, new Date(2026, 10, 29, 0, 5))).toEqual({ clientLocalHour: 0, clientLocalMinute: 5 });
  });
  it("both chat-reply requests carry it (stream AND fallback)", () => {
    expect(CLIENT).toContain("body: JSON.stringify(withLocalTime(payload)),");
    expect(CLIENT).toContain("body: JSON.stringify(withLocalTime(chatReplyPayload)),");
  });
  (existsSync(SERVER) ? it : it.skip)("the server reads exactly these field names", () => {
    const s = readFileSync(SERVER, "utf8");
    expect(s).toContain("b.clientLocalHour");
    expect(s).toContain("b.clientLocalMinute");
  });
});

describe("#213 the REAL request function sends it (fake network, real code path)", () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; jest.useRealTimers(); });
  it("streamChatReply posts clientLocalHour / clientLocalMinute from the phone's clock", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 29, 3, 50), doNotFake: ["setTimeout", "clearTimeout", "setImmediate", "queueMicrotask"] });
    const bodies: string[] = [];
    global.fetch = jest.fn(async (_url: unknown, init?: { body?: string }) => {
      bodies.push(String(init?.body ?? ""));
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => "", json: async () => ({ text: "ok" }) } as unknown as Response;
    }) as unknown as typeof fetch;
    jest.resetModules();
    jest.doMock("expo/fetch", () => { throw new Error("no expo/fetch in tests"); });
    const { streamChatReply } = require("../api/aiClient");
    await streamChatReply({ messages: [{ role: "user", content: "hi" }], lang: "en" }, undefined, () => {}, 2000).catch(() => {});
    expect(bodies.length).toBeGreaterThan(0);
    const sent = JSON.parse(bodies[0]);
    expect([sent.clientLocalHour, sent.clientLocalMinute, sent.lang]).toEqual([3, 50, "en"]);
  });
});
