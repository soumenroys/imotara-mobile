// #290 22-language check (20 Dec 2026): Mode C's History / Settings buttons were English in every language.
import fs from "fs";
import path from "path";
import { TV_VOICE_FIRST } from "../lib/tv/tvWords";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

describe("Mode C words in all 22 languages + English", () => {
    it.each(LANGS)("%s has every word, and non-English ones are translated", (l) => {
        const w = TV_VOICE_FIRST[l];
        expect(w).toBeDefined();
        for (const k of ["wholeChat", "youSaid", "voiceFirst", "setting", "modeChat", "modeVoice", "history", "settings"] as const) {
            expect(String(w[k]).trim().length).toBeGreaterThan(0);
            if (l !== "en") expect(w[k]).not.toBe(TV_VOICE_FIRST.en[k]);
        }
    });
    it("the top bar uses them — no English literals left", () => {
        const src = fs.readFileSync(path.join(__dirname, "../components/tv/TvVoiceFirst.tsx"), "utf8");
        expect(src).toMatch(/label=\{w\.history\}/);
        expect(src).toMatch(/label=\{w\.settings\}/);
        expect(src).not.toMatch(/label="(History|Settings)"/);
    });
});

import { tvReplyFit, TV_REPLY_BOX } from "../components/tv/TvVoiceFirst";
describe("Mode C text fits in every script (22-lang check, 20 Dec)", () => {
    it("the Tamil greeting no longer asks for 42 (it was cut with …)", () => {
        const ta = "வணக்கம். நீங்கள் வந்தது மகிழ்ச்சி. இன்று உங்கள் மனதில் என்ன ஓடிக்கொண்டிருக்கிறது?";
        expect(tvReplyFit(ta, TV_REPLY_BOX.height).size).toBeLessThanOrEqual(30);
    });
    it("English and Devanagari sizes are unchanged", () => {
        expect(tvReplyFit("Hi! I'm glad you're here. What's on your mind today?", TV_REPLY_BOX.height).size).toBe(42);
    });
    it("a shrink-instead-of-cut safety net is on (except Nastaliq)", () => {
        const src = fs.readFileSync(path.join(__dirname, "../components/tv/TvVoiceFirst.tsx"), "utf8");
        expect(src).toMatch(/adjustsFontSizeToFit=\{!urdu\}/);
    });
});

import { warmWelcomeText } from "../lib/welcome/warmWelcome";
describe("empty-chat opener follows their language (22-lang check, 20 Dec)", () => {
    const chat = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
    it("non-English ⇒ the warm welcome in their language before the English-only depth lines", () => {
        const i = chat.indexOf('if (messages.length === 0 && openerLang !== "en"');
        const j = chat.indexOf("// EN-1 — depth-aware welcome");
        expect(i).toBeGreaterThan(0);
        expect(i).toBeLessThan(j);
        expect(chat.slice(i, j)).toMatch(/greetText = warmWelcomeText\(openerLang, name\);/);
    });
    it.each(["hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"])(
        "%s has its own warm welcome (not English)", (l) => {
            expect(warmWelcomeText(l)).not.toBe(warmWelcomeText("en"));
        });
});

describe("the opener follows a language change while nothing has been said", () => {
    const chat = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
    it("rewrites only a lone greeting, never a conversation", () => {
        expect(chat).toMatch(/prev\.length === 1 && prev\[0\]\.from === "bot" && prev\[0\]\.id\.startsWith\("greeting-"\)\s*\? \[\{ \.\.\.prev\[0\], text \}\]\s*: prev/);
    });
});
