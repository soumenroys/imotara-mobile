// Option A (owner, 13 Dec 2026) — PLAY WHILE DOWNLOADING. BEHAVIOUR with a fake network and fake
// players (silent, no audio). The new path may only change WHEN sound starts — never which words,
// which voice, or whether a reply is spoken. Every failure of it must land on the old path.

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ea = require("expo-audio");
import { speakMessage, stopSpeaking } from "../lib/tts/mobileTTS";

// A fake phone with an English device voice that records what it was asked to say.
const mockSpoken: string[] = [];
jest.mock("expo-speech", () => ({
    speak: (t: string, opts: any) => { mockSpoken.push(t); opts?.onDone?.(); },
    stop: () => {},
    isSpeakingAsync: async () => false,
    getAvailableVoicesAsync: async () => [{ identifier: "en-x", name: "en-x", language: "en-US", quality: "Default" }],
    maxSpeechInputLength: 4000,
}));

type Call = { url: string; body: any };
let calls: Call[] = [];
let ticketAnswer: (body: any) => any;
const realFetch = global.fetch;

const audioRes = () => ({
    ok: true, status: 200,
    headers: { get: (h: string) => ({ "content-type": "audio/mpeg", "x-imotara-speed": "applied" } as any)[h.toLowerCase()] ?? null },
    arrayBuffer: async () => new ArrayBuffer(8),
});
const jsonRes = (j: any) => ({
    ok: true, status: 200,
    headers: { get: (h: string) => (h.toLowerCase() === "content-type" ? "application/json" : null) },
    json: async () => j,
});
const errRes = (status: number) => ({ ok: false, status, headers: { get: () => "application/json" }, json: async () => ({}) });

beforeEach(() => {
    calls = [];
    ea.__players.length = 0;
    ea.__controls.refuseUri = null;
    let n = 0;
    ticketAnswer = () => jsonRes({ url: `/api/tts?t=sealed${n++}`, speedApplied: true, expiresInMs: 120000 });
    (global as any).fetch = jest.fn(async (url: string, init: any) => {
        const u = String(url);
        const body = init?.body ? JSON.parse(init.body) : undefined;
        calls.push({ url: u, body });
        if (u.endsWith("/api/tts?ticket=1")) return ticketAnswer(body);
        if (u.endsWith("/api/tts")) return audioRes();
        throw new Error("unexpected fetch " + u);
    });
});
afterEach(() => { stopSpeaking(); (global as any).fetch = realFetch; ea.__controls.refuseUri = null; });

const tick = () => new Promise((r) => setTimeout(r, 0));
async function drive(done: () => boolean, budget = 400) {
    for (let i = 0; i < budget && !done(); i++) {
        await tick();
        for (const p of ea.__players) {
            if (p.playing && !p.__finished) {
                p.__finished = true;
                p.playing = false;
                for (const l of [...p.listeners]) l({ isLoaded: true, playing: false, didJustFinish: true, currentTime: 1, duration: 1, loop: false });
            }
        }
    }
}
const streamed = () => ea.__players.filter((p: any) => typeof p.source?.uri === "string" && p.source.uri.includes("/api/tts?t="));
const fromFile = () => ea.__players.filter((p: any) => typeof p.source?.uri === "string" && !p.source.uri.includes("/api/tts?t="));

const TWO = "আমি তোমার কথা শুনছি। আজ দিনটা খুব ভারী লাগছে, তাই না? একটু থামো, শ্বাস নাও, আমি এখানে আছি। তুমি যা বলবে আমি মন দিয়ে শুনব, তাড়া নেই।";

describe("🔑 the FIRST clip is played from its sealed link; later clips are downloaded ahead, as before", () => {
    it("chunk 0 streams, the rest download; same body as before, words unchanged, in order", async () => {
        let done = false;
        void speakMessage("m1", TWO, "male", "bn", () => { done = true; }, 0.95, 1.0, "tok");
        await drive(() => done);
        expect(done).toBe(true);
        const tts = calls.filter((c) => /\/api\/tts(\?ticket=1)?$/.test(c.url));
        expect(tts.length).toBeGreaterThanOrEqual(2);
        expect(tts[0].url.endsWith("?ticket=1")).toBe(true);                          // first clip: sealed link
        expect(tts.slice(1).every((c) => c.url.endsWith("/api/tts"))).toBe(true);     // the rest: downloaded
        expect(tts.map((c) => c.body.text).join(" ").replace(/\s+/g, " ")).toBe(TWO);
        expect(tts.map((c) => c.body.chunkIndex)).toEqual(tts.map((_, i) => i));     // quota counts the reply once
        expect(tts.every((c) => c.body.speed === 0.95 && c.body.lang === "bn" && c.body.gender === "male")).toBe(true);
        expect(streamed().length).toBe(1);
        expect(streamed()[0].source.uri).toMatch(/\/api\/tts\?t=sealed0$/);
        expect(streamed()[0].rate).toBe(1);                                          // Azure made the speed — no stretch
        expect(streamed()[0].removed).toBe(true);                                    // released after playing
        expect(fromFile().length).toBe(tts.length - 1);
    });
});

describe("⚖️ every failure of the new path lands on the old one", () => {
    it("an OLDER server answers ?ticket=1 with audio ⇒ that audio is played, no second request", async () => {
        ticketAnswer = () => audioRes();
        let done = false;
        void speakMessage("m2", "Short one.", "female", "en", () => { done = true; }, 0.95, 1.0, "tok");
        await drive(() => done);
        expect(done).toBe(true);
        expect(calls.length).toBe(1);
        expect(fromFile().length).toBe(1);
        expect(streamed().length).toBe(0);
    });

    it.each([404, 405, 413, 503])("ticket refused with %i ⇒ that chunk is downloaded the old way", async (status) => {
        ticketAnswer = () => errRes(status);
        let done = false;
        void speakMessage("m3", "Short one.", "female", "en", () => { done = true; }, 0.95, 1.0, "tok");
        await drive(() => done);
        expect(done).toBe(true);
        expect(calls.map((c) => c.url.replace(/^.*\/api/, "/api"))).toEqual(["/api/tts?ticket=1", "/api/tts"]);
        expect(calls[1].body).toEqual(calls[0].body);                               // identical request
        expect(fromFile().length).toBe(1);
    });

    it("the player cannot open the link ⇒ downloaded the old way, still spoken", async () => {
        ea.__controls.refuseUri = /\/api\/tts\?t=/;
        let done = false;
        void speakMessage("m4", "Short one.", "female", "en", () => { done = true; }, 0.95, 1.0, "tok");
        await drive(() => done);
        expect(done).toBe(true);
        expect(calls.map((c) => c.url.replace(/^.*\/api/, "/api"))).toEqual(["/api/tts?ticket=1", "/api/tts"]);
        expect(fromFile().length).toBe(1);
    });

    it("⛔ 429 (daily voice allowance) is NOT retried the old way — the quota notice still fires", async () => {
        ticketAnswer = () => errRes(429);
        let quota = false;
        void speakMessage("m5", "Short one.", "female", "en", () => {}, 0.95, 1.0, undefined, undefined, true, undefined, undefined, () => { quota = true; });
        await drive(() => quota, 50);
        expect(quota).toBe(true);
        expect(calls.filter((c) => c.url.includes("/api/tts")).length).toBe(1);
    });
});

describe("🛑 stop", () => {
    it("pressing stop while the first clip plays releases it — nothing plays later", async () => {
        void speakMessage("m6", TWO, "male", "bn", () => {}, 0.95, 1.0, "tok");
        for (let i = 0; i < 40 && !(streamed()[0]?.playing); i++) await tick();
        expect(streamed()[0].playing).toBe(true);
        stopSpeaking();
        for (let i = 0; i < 10; i++) await tick();
        expect(streamed()[0].removed).toBe(true);
        expect(ea.__players.some((p: any) => p.playing)).toBe(false);
    });
    it("a stop while the first clip is still LOADING drops it when it arrives", async () => {
        let release: (v: any) => void = () => {};
        ticketAnswer = () => new Promise((r) => { release = r; });
        void speakMessage("m8", "Short one.", "female", "en", () => {}, 0.95, 1.0, "tok");
        for (let i = 0; i < 10; i++) await tick();
        stopSpeaking();
        release(jsonRes({ url: "/api/tts?t=late", speedApplied: true }));
        for (let i = 0; i < 10; i++) await tick();
        expect(ea.__players.some((p: any) => p.playing)).toBe(false);
        expect(ea.__players.every((p: any) => p.removed)).toBe(true);
    });
});

describe("🔴 a stalled stream cannot hang the reply", () => {
    it("no progress for 10 s ⇒ the rest is spoken by the device voice and onDone still fires", async () => {
        jest.useFakeTimers({ doNotFake: ["setImmediate", "nextTick"] });
        try {
            mockSpoken.length = 0;
            let done = false;
            void speakMessage("m7", "Short one.", "female", "en", () => { done = true; }, 0.95, 1.0, "tok");
            for (let i = 0; i < 40 && !(streamed()[0]?.playing); i++) { await Promise.resolve(); jest.advanceTimersByTime(1); await Promise.resolve(); }
            expect(streamed()[0]?.playing).toBe(true);
            jest.advanceTimersByTime(12_000);          // the clip never finishes, position never moves
            for (let i = 0; i < 40 && !done; i++) { await Promise.resolve(); jest.advanceTimersByTime(100); }
            for (let i = 0; i < 200 && !done; i++) { await Promise.resolve(); jest.advanceTimersByTime(50); }
            expect(streamed()[0].removed).toBe(true);           // the stuck clip is released
            expect(mockSpoken).toEqual(["Short one."]);             // the unheard words, in the device voice
            expect(done).toBe(true);                            // the reply ends — spinner clears, mic re-arms
        } finally {
            jest.useRealTimers();
        }
    });
});
