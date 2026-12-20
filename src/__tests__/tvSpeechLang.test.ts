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

describe("TV guided listening (owner 20 Dec: first words lost, cut off at pauses)", () => {
    const g = require("../lib/tv/tvGetReady");
    const { LANG_NATIVE_NAMES } = require("../lib/voiceFirst");
    it("wait / speak / keep-talking words exist for all 22 languages + English, no 'AI'", () => {
        for (const table of [g.TV_GET_READY, g.TV_SPEAK_NOW, g.TV_KEEP_TALKING]) {
            for (const l of LANG_NATIVE_NAMES) {
                expect(table[l.code]).toBeTruthy();
                expect(table[l.code]).not.toMatch(/\bAI\b/);
            }
        }
        for (const l of LANG_NATIVE_NAMES) expect(g.TV_KEEP_TALKING[l.code]).toContain("OK");
        expect(g.tvGetReady("auto")).toBe(g.TV_GET_READY.en);
        expect(g.tvSpeakNow("bn-IN")).toBe(g.TV_SPEAK_NOW.bn);
        expect(g.tvKeepTalking("xx")).toBe(g.TV_KEEP_TALKING.en);
    });
    it("joins the rounds of one turn into one message", () => {
        const { joinRounds } = require("../hooks/useTvVoiceInput");
        expect(joinRounds(["আমি আজ", " একটু ক্লান্ত "])).toBe("আমি আজ একটু ক্লান্ত");
        expect(joinRounds(["", "  "])).toBe("");
    });
    it("the hook keeps listening after a pause and only OK / a silent round / the caps end the turn", () => {
        const src = require("fs").readFileSync(require("path").join(__dirname, "../hooks/useTvVoiceInput.ts"), "utf8");
        // only OK (userStop), 2 quiet rounds in a row, or the caps end a turn
        expect(src.match(/!userStopRef\.current &&\s+silentRoundsRef\.current < TV_SILENT_ROUNDS_END &&\s+roundsRef\.current < TV_MAX_ROUNDS/g)?.length).toBe(2);
        const h = require("../hooks/useTvVoiceInput");
        expect(h.TV_SILENT_ROUNDS_END).toBe(2);
        // "Speak now" never before the remote's measured 2.2–2.4 s warm-up
        expect(h.tvSpeakDelay(100)).toBeGreaterThanOrEqual(2500);
        expect(h.tvSpeakDelay(3338)).toBeGreaterThanOrEqual(4371); // cold round: voice arrived at 4.37 s
        const { TV_MAX_ROUNDS, TV_MAX_TURN_MS } = require("../hooks/useTvVoiceInput");
        expect(TV_MAX_ROUNDS).toBeGreaterThan(1);
        expect(TV_MAX_TURN_MS).toBeLessThanOrEqual(120_000);
    });
    it("the TV module reports when sound starts arriving", () => {
        const kt = require("fs").readFileSync(require("path").join(__dirname,
            "../../modules/imotara-tv-speech/android/src/main/java/expo/modules/imotaratvspeech/ImotaraTvSpeechModule.kt"), "utf8");
        expect(kt).toMatch(/sendEvent\("onAudio"/);
    });
});
