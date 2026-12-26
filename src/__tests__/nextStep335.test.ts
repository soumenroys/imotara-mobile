// #335 in the app (owner 27 Dec 2026: "exactly as on the web" on phones and TV): the next step under the
// newest reply — offer + "✓ Yes", 2 next questions, rarely Your stars / Connect — from the same server
// step as the website. Guards: same words as the web (22 languages), the request, the rules for when it
// is asked, the history the model sees, and that the offer is read aloud only when nothing was stopped.
jest.mock("@react-native-async-storage/async-storage", () => {
    const m = new Map<string, string>();
    return { __esModule: true, default: { getItem: async (k: string) => m.get(k) ?? null, setItem: async (k: string, v: string) => { m.set(k, v); } } };
});
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));

import * as fs from "fs";
import * as path from "path";
import { cleanClientStep, contentWithOffer, fetchNextStep, lastUserText, nextStepEnabled, setNextStepEnabled, withinMs } from "../lib/nextStep";
import { nextStepStrings } from "../lib/nextStepStrings";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", "..", p), "utf8");
const LANGS = ["en", "bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur", "ar", "he", "es", "fr", "pt", "de", "ru", "id", "zh", "ja"];

describe("next step — words", () => {
    it("all 22 languages, fixed words, no 'AI' / bot words", () => {
        for (const l of LANGS) {
            const s = nextStepStrings(l);
            expect(s.yes.trim()).not.toBe("");
            if (l !== "en") expect(s).not.toBe(nextStepStrings("en")); // its own words, not the English fallback
            expect(JSON.stringify(s)).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
        }
        expect(nextStepStrings("bn").yes).toBe("হ্যাঁ, চলো");
        expect(nextStepStrings("xx")).toBe(nextStepStrings("en"));
    });
    it("word-for-word the website's file (when the website repo sits next to this one)", () => {
        const web = path.join(__dirname, "..", "..", "..", "imotaraapp", "src", "lib", "imotara", "nextStepStrings.ts");
        if (!fs.existsSync(web)) return; // CI has only this repo
        const mine = read("src/lib/nextStepStrings.ts").split("\n").slice(1).join("\n");
        expect(mine).toBe(fs.readFileSync(web, "utf8"));
    });
});

describe("next step — client", () => {
    it("cleans what the server sends (max 2 questions, known links only)", () => {
        expect(cleanClientStep({ offer: " Shall we? ", next: ["a", " ", "b", "c"], link: "x" })).toEqual({ offer: "Shall we?", next: ["a", "b"], link: null });
        expect(cleanClientStep({ offer: "", next: [], link: null })).toBeNull();
        expect(cleanClientStep({ next: [], link: "stars" })).toEqual({ offer: "", next: [], link: "stars" });
        expect(cleanClientStep(null)).toBeNull();
    });
    it("asks /api/chat-next with the app's token; no token or an error ⇒ nothing (the reply is never affected)", async () => {
        const f = jest.fn(async () => ({ ok: true, json: async () => ({ offer: "o", next: ["q1"], link: null }) }));
        (global as unknown as { fetch: unknown }).fetch = f;
        const base = { lang: "bn", userText: "u", reply: "r", prior: [], crisis: false, linkUsed: false, connectShown: false };
        expect(await fetchNextStep({ ...base, token: null })).toBeNull();
        expect(f).not.toHaveBeenCalled();
        expect(await fetchNextStep({ ...base, token: "T" })).toEqual({ offer: "o", next: ["q1"], link: null });
        const [url, init] = f.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
        expect(url).toBe("https://www.imotara.com/api/chat-next");
        expect(init.headers.Authorization).toBe("Bearer T");
        expect(JSON.parse(init.body)).toEqual(base);
        (global as unknown as { fetch: unknown }).fetch = jest.fn(async () => { throw new Error("offline"); });
        expect(await fetchNextStep({ ...base, token: "T" })).toBeNull();
    });
    it("on by default; Settings can turn it off", async () => {
        expect(await nextStepEnabled()).toBe(true);
        await setNextStepEnabled(false);
        expect(await nextStepEnabled()).toBe(false);
        await setNextStepEnabled(true);
        expect(await nextStepEnabled()).toBe(true);
    });
    it("the model sees the offer under an earlier reply, so 'Yes' makes sense", () => {
        expect(contentWithOffer("reply", { offer: "Shall we try?", next: [], link: null })).toBe("reply\n\nShall we try?");
        expect(contentWithOffer("reply", undefined)).toBe("reply");
        expect(lastUserText([{ from: "user", text: "a" }, { from: "bot", text: "b" }, { from: "user", text: "c" }, { from: "bot", text: "d" }])).toBe("c");
    });
    it("a slow step never holds the mic shut for long", async () => {
        jest.useFakeTimers();
        const p = withinMs(new Promise<string>(() => {}), 6000);
        jest.advanceTimersByTime(6000);
        await expect(p).resolves.toBeNull();
        jest.useRealTimers();
    });
});

describe("next step — wiring in chat", () => {
    const chat = read("src/screens/ChatScreen.tsx");
    it("asked only after a cloud reply, never on the first message, an unsent letter, or with a crisis line", () => {
        expect(chat).toMatch(/source === "cloud" && !unsentLetterSetup && !differentTipCrisis && detectMobileCrisisTier\(trimmed\) === 0 &&\s*messages\.some\(\(m\) => m\.from === "user"\) && \(await nextStepEnabled\(\)\)/);
        expect(chat).toMatch(/linkUsed: griefMode \|\| earlier\.some/);
        expect(chat).toMatch(/connectShown: showConnect === true/);
    });
    it("both reply paths send the offer with the history", () => {
        expect((chat.match(/contentWithOffer\(m\.text, m\.nextStep\)/g) ?? []).length).toBe(2);
    });
    it("the offer is read after the reply, before the mic reopens — never after anything stopped the voice", () => {
        expect(chat).toMatch(/const stillOurs = \(\) => startedGen !== null && speechGeneration\(\) === startedGen && mountedRef\.current;/);
        expect(chat).toMatch(/void settled\.then\(\(\) => speakOfferThenReopen\(startedGen\)\)/);
        expect(chat).toMatch(/setSpeakingMessageId\(null\); speakOfferThenReopen\(startedGen\); \}/);
        expect(chat).toMatch(/startedGen = speechGeneration\(\); setPreparingSpeechId\(null\); setSpeakingMessageId\(botMessage\.id\);/);
        // every path still reopens the mic
        const fn = chat.slice(chat.indexOf("const speakOfferThenReopen"), chat.indexOf("const shouldReadReplyAloud"));
        expect((fn.match(/reopenMicIfHandsfree\(\)/g) ?? []).length).toBeGreaterThanOrEqual(4);
    });
    it("shown under the newest reply only, never while a reply is written or with a crisis line; taps send like typing", () => {
        expect(chat).toMatch(/const shownNextStep = !isTyping && !differentTipCrisis && lastListMessage\?\.from === "bot" \? lastListMessage\.nextStep : undefined;/);
        expect(chat).toMatch(/const send = \(text: string\) => \{ haptic\.tap\(\); handleSendRef\.current\(text\); \};/);
        expect(chat).toMatch(/testID="next-step-yes"/);
        expect(chat).toMatch(/navigation\.navigate\("Stars" as never\)/);
        expect(chat).toMatch(/navigation\.navigate\("Connect" as never\)/);
    });
    it("Settings has the switch, shown only where the server says the step is on", () => {
        const set = read("src/screens/SettingsScreen.tsx");
        expect(set).toMatch(/nextStepAvailable\(accessToken \|\| nextStepGuest\)/);
        expect(set).toMatch(/\{nextStepShown && \(/);
        expect(set).toMatch(/void setNextStepEnabled\(v\)/);
    });
    it("TV voice-first screen shows the offer under the big reply (never with a crisis line)", () => {
        expect(chat).toMatch(/const replyText = answered && b \? \(crisis \? b\.text : contentWithOffer\(b\.text, b\.nextStep\)\) : greet;/);
    });
    it("the late-arriving step scrolls into view when it shows, never while someone reads back (TV test 27 Dec)", () => {
        expect(chat).toMatch(/const shownNextStep = !isTyping && !differentTipCrisis && lastListMessage\?\.from === "bot" \? lastListMessage\.nextStep : undefined;/);
        expect(chat).toMatch(/if \(!shownNextStep \|\| userScrolledUpRef\.current\) return;\s*pinToBottomUntilRef\.current = Date\.now\(\) \+ PIN_TO_BOTTOM_MS;\s*const t = setTimeout\(\(\) => \{ if \(!userScrolledUpRef\.current\) scrollViewRef\.current\?\.scrollToEnd\(\{ animated: true \}\); \}, 350\);\s*return \(\) => clearTimeout\(t\);\s*\}, \[shownNextStep\]\);/);
        expect(chat).toMatch(/const step = shownNextStep;/);
    });
    it("mobileTTS tells whether anything stopped the voice", () => {
        expect(read("src/lib/tts/mobileTTS.ts")).toMatch(/export function speechGeneration\(\): number \{\s*return _generation;/);
    });
});
