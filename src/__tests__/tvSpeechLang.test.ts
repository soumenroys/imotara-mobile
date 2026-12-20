import { TV_SPEECH_LOCALES, tvSpeechLocale } from "../lib/tv/tvSpeechLang";
import { LANG_NATIVE_NAMES } from "../lib/voiceFirst";

/**
 * #290 (20 Dec 2026): on TV the words come from the system speech service,
 * which needs a BCP-47 tag. Every language Imotara chats in must have one,
 * and "auto" must NEVER become English.
 */
describe("TV speech language tags (#290)", () => {
    it("covers every language the app offers — all 22", () => {
        const codes = LANG_NATIVE_NAMES.map((l) => l.code);
        expect(codes).toHaveLength(22);
        for (const c of codes) expect(TV_SPEECH_LOCALES[c]).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    });

    it("maps each language to its own language tag (no copy-paste slips)", () => {
        for (const [code, tag] of Object.entries(TV_SPEECH_LOCALES)) {
            expect(tag.split("-")[0]).toBe(code);
        }
    });

    it("uses India's variant for the Indian languages", () => {
        for (const c of ["hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur"]) {
            expect(tvSpeechLocale(c)).toBe(`${c}-IN`);
        }
    });

    it("leaves 'auto', empty and unknown to the TV's own language — never English", () => {
        for (const v of ["auto", "", null, undefined, "xx"]) expect(tvSpeechLocale(v as any)).toBe("");
    });

    it("accepts region-tagged and upper-case codes", () => {
        expect(tvSpeechLocale("bn-BD")).toBe("bn-IN");
        expect(tvSpeechLocale("HI")).toBe("hi-IN");
        expect(tvSpeechLocale("pt_PT")).toBe("pt-BR");
    });
});

describe("tvNeedsSpeechLang (owner's TV 20 Dec: auto ⇒ Bengali heard as English)", () => {
    const { tvNeedsSpeechLang } = require("../lib/tv/tvSpeechLang");
    it("asks when the language is auto, empty or unknown", () => {
        for (const v of ["auto", "", null, undefined, "xx"]) expect(tvNeedsSpeechLang(v)).toBe(true);
    });
    it("never asks once a real language is chosen (all 22)", () => {
        const { LANG_NATIVE_NAMES } = require("../lib/voiceFirst");
        for (const l of LANG_NATIVE_NAMES) expect(tvNeedsSpeechLang(l.code)).toBe(false);
    });
    it("ChatScreen asks on TV even after 'Mixed' and asks in its own window on TV, without 'Mixed'", () => {
        const src = require("fs").readFileSync(require("path").join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
        expect(src).toMatch(/Platform\.isTV && tvNeedsSpeechLang\(toneContext\?\.user\?\.preferredLang\)/);
        expect(src).toMatch(/\{askVoiceLang && !Platform\.isTV && \(/);
        const tv = src.slice(src.indexOf("{Platform.isTV && (\n        <Modal visible={askVoiceLang}"));
        expect(tv.length).toBeGreaterThan(100);
        const block = tv.slice(0, tv.indexOf("</Modal>"));
        expect(block).toMatch(/hasTVPreferredFocus=/);
        expect(block).not.toMatch(/mixedLang|pickVoiceLang\(null\)/);
    });
});

describe("TV get-ready word (remote warm-up, owner 20 Dec)", () => {
    const { TV_GET_READY, tvGetReady, TV_REMOTE_WARMUP_MS } = require("../lib/tv/tvGetReady");
    it("has a word for all 22 languages + English, never empty, no 'AI'", () => {
        const { LANG_NATIVE_NAMES } = require("../lib/voiceFirst");
        for (const l of LANG_NATIVE_NAMES) {
            expect(TV_GET_READY[l.code]).toBeTruthy();
            expect(TV_GET_READY[l.code]).not.toMatch(/\bAI\b/);
        }
        expect(tvGetReady("auto")).toBe(TV_GET_READY.en);
        expect(tvGetReady("bn-IN")).toBe(TV_GET_READY.bn);
    });
    it("waits longer than the remote's measured warm-up (2.1–2.5 s)", () => {
        expect(TV_REMOTE_WARMUP_MS).toBeGreaterThanOrEqual(2500);
        expect(TV_REMOTE_WARMUP_MS).toBeLessThanOrEqual(3500);
    });
});
