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

describe("🔑 the player gets the sealed link, not a finished download", () => {
    it("every chunk is played from its link, same body as before, words unchanged, in order", async () => {
        let done = false;
        void speakMessage("m1", TWO, "male", "bn", () => { done = true; }, 0.95, 1.0, "tok");
        await drive(() => done);
        expect(done).toBe(true);
        const tickets = calls.filter((c) => c.url.endsWith("?ticket=1"));
        expect(tickets.length).toBeGreaterThanOrEqual(2);
        expect(calls.some((c) => c.url.endsWith("/api/tts"))).toBe(false);          // no plain download needed
        expect(tickets.map((c) => c.body.text).join(" ").replace(/\s+/g, " ")).toBe(TWO);
        expect(tickets.map((c) => c.body.chunkIndex)).toEqual(tickets.map((_, i) => i)); // quota counts the reply once
        expect(tickets.every((c) => c.body.speed === 0.95 && c.body.lang === "bn" && c.body.gender === "male")).toBe(true);
        expect(streamed().length).toBe(tickets.length);
        expect(streamed().map((p: any) => p.source.uri)).toEqual(tickets.map((_, i) => `https://imotaraapp.vercel.app/api/tts?t=sealed${i}`.replace("https://imotaraapp.vercel.app", (process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ?? "https://imotaraapp.vercel.app").replace(/\/$/, ""))));
        expect(streamed().every((p: any) => p.rate === 1)).toBe(true);              // Azure made the speed — no stretch
        expect(streamed().every((p: any) => p.removed)).toBe(true);                 // every clip released after playing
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
    it("pressing stop releases the playing clip AND the one loaded ahead — nothing plays later", async () => {
        void speakMessage("m6", TWO, "male", "bn", () => {}, 0.95, 1.0, "tok");
        for (let i = 0; i < 40 && streamed().length < 2; i++) await tick();
        expect(streamed().length).toBe(2);              // chunk 1 playing, chunk 2 loaded ahead
        expect(streamed()[1].playing).toBe(false);
        stopSpeaking();
        for (let i = 0; i < 10; i++) await tick();
        expect(streamed().every((p: any) => p.removed)).toBe(true);
        expect(streamed().some((p: any) => p.playing)).toBe(false);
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
