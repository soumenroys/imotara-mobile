// Option A (owner, 13 Dec 2026) — BEHAVIOUR, not source shape: with a fake network and fake players,
// the early-speech controller must (1) start before the reply has finished arriving, (2) speak
// EXACTLY the final reply's words, never a word the server repaired, (3) fall back to the old path
// when nothing could be spoken early, (4) stop dead when the reply is thrown away. Silent: no audio.

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ea = require("expo-audio");
import { startStreamingSpeech, stopSpeaking } from "../lib/tts/mobileTTS";

type Req = { text: string; speed?: number; chunkIndex?: number };
let requests: Req[] = [];
const realFetch = global.fetch;

beforeEach(() => {
    requests = [];
    ea.__players.length = 0;
    (global as any).fetch = jest.fn(async (url: string, init: any) => {
        if (/\/api\/tts(\?ticket=1)?$/.test(String(url))) {   // old-server answer (audio) to either address
            requests.push(JSON.parse(init.body));
            return { ok: true, status: 200, headers: { get: (h: string) => (h.toLowerCase() === "x-imotara-speed" ? "applied" : null) }, arrayBuffer: async () => new ArrayBuffer(8) };
        }
        throw new Error("unexpected fetch " + url);
    });
});
afterEach(() => { stopSpeaking(); (global as any).fetch = realFetch; });

const tick = () => new Promise((r) => setTimeout(r, 0));
/** Let every playing fake player finish, repeatedly, until `done()` or the budget runs out. */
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
const words = (s: string) => s.replace(/\s+/g, " ").trim();
const spoken = () => words(requests.map((r) => r.text).join(" "));

function make(lang: string) {
    const ev = { done: 0, start: 0 };
    const live = startStreamingSpeech({
        gender: "female", lang, rate: 0.95, pitch: 1, accessToken: "t", useNeuralVoice: true,
        onStart: () => { ev.start++; }, onDone: () => { ev.done++; },
    });
    live.setMessageId("b-stream-1");
    return { live, ev };
}

describe("speaks while the reply is still arriving", () => {
    it("Bengali: the first finished sentence is requested BEFORE the reply ends; the words are the final reply's", async () => {
        const final = "আমি তোমার কথা শুনছি। আজ দিনটা খুব ভারী লাগছে, তাই না? একটু বলো, কী হয়েছিল।";
        const { live, ev } = make("bn");
        // tokens arrive
        let acc = "";
        for (const piece of ["আমি তোমার ", "কথা শুনছি। ", "আজ দিনটা ", "খুব ভারী"]) { acc += piece; live.update(acc); await tick(); }
        expect(requests.length).toBe(1);                       // started early
        expect(requests[0].text).toBe("আমি তোমার কথা শুনছি।");
        expect(requests[0].chunkIndex).toBe(0);                 // the guest quota counts this reply once
        expect(requests[0].speed).toBe(0.95);                   // speed made by Azure…
        for (const piece of [" লাগছে, তাই না? ", "একটু বলো, কী হয়েছিল।"]) { acc += piece; live.update(acc); await tick(); }
        live.finish(final);
        await drive(() => ev.done > 0);
        expect(ev.done).toBe(1);
        expect(ev.start).toBe(1);
        expect(spoken()).toBe(words(final));
        // …so the phone plays it unstretched (no time-stretch ⇒ no metallic warble)
        for (const p of ea.__players) expect(p.rate).toBe(1);
    });

    it("English: early too, and long replies are gathered into few chunks (fewer joins)", async () => {
        const s = "I'm really glad you told me. ";
        const final = (s.repeat(12)).trim();
        const { live, ev } = make("en");
        let acc = "";
        for (const ch of final.match(/.{1,7}/gs)!) { acc += ch; live.update(acc); await tick(); }
        live.finish(final);
        await drive(() => ev.done > 0);
        expect(spoken()).toBe(words(final));
        // old path: ⌈(354-110)/240⌉+1 = 3 clips; early speech adds at most a couple of joins at the start
        expect(requests.length).toBeLessThanOrEqual(5);
    });
});

describe("never speaks a word the server could still repair (#197)", () => {
    it("an English word in a Bengali reply: early speech pauses there, the rest comes from the REPAIRED text", async () => {
        const streamed = "তোমার কথা শুনছি। তুমি syllabus নিয়ে ভাবছো। আর কিছু মনে আসছে?";
        const repaired = "তোমার কথা শুনছি। তুমি সিলেবাস নিয়ে ভাবছো। আর কিছু মনে আসছে?";
        const { live, ev } = make("bn");
        let acc = "";
        for (const piece of streamed.split(/(?<= )/)) { acc += piece; live.update(acc); await tick(); }
        expect(requests.map((r) => r.text)).toEqual(["তোমার কথা শুনছি।"]); // only the clean part, early
        live.finish(repaired);
        await drive(() => ev.done > 0);
        expect(spoken()).toBe(words(repaired));
        expect(requests.some((r) => /syllabus/.test(r.text))).toBe(false);
    });

    it("a romanized reply waits for the whole text (transliteration), then the old path speaks it", async () => {
        const final = "Ami tomar kotha shunchi. Ektu bolo ki hoyeche.";
        const { live, ev } = make("bn");
        let acc = "";
        for (const piece of final.split(/(?<= )/)) { acc += piece; live.update(acc); await tick(); }
        expect(requests.length).toBe(0);                        // nothing early
        live.finish(final);
        expect(live.startedEarly).toBe(false);
    });
});

describe("the old path and stopping", () => {
    it("a one-sentence reply with no ending mark: nothing early ⇒ handed to speakMessage, same words", async () => {
        const final = "আমি আছি";
        const { live, ev } = make("bn");
        live.update(final);
        await tick();
        expect(requests.length).toBe(0);
        live.finish(final);
        await drive(() => ev.done > 0);
        expect(ev.done).toBe(1);
        expect(spoken()).toBe(final);
    });

    it("thrown away mid-reply (stream failed / undo): stops, no onDone, no more requests", async () => {
        const { live, ev } = make("en");
        live.update("First sentence here. Second one is ");
        await tick();
        expect(requests.length).toBe(1);
        live.abandon();
        live.update("First sentence here. Second one is coming. Third.");
        live.finish("First sentence here. Second one is coming. Third.");
        await drive(() => false, 30);
        expect(ev.done).toBe(0);
        expect(requests.length).toBe(1);
    });

    it("the person presses stop: it stays stopped when the reply finishes", async () => {
        const { live, ev } = make("en");
        live.update("First sentence here. Second ");
        await tick();
        stopSpeaking();
        live.finish("First sentence here. Second sentence. Third sentence.");
        await drive(() => false, 30);
        expect(requests.length).toBe(1);
        expect(ev.done).toBe(0);
    });
});
