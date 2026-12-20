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
