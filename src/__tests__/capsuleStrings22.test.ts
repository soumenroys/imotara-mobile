/**
 * Owner 18 Dec 2026: the app's capsules in 22 languages + English.
 * The web keys are a copy of imotaraapp src/lib/imotara/capsuleStrings.ts; the app adds its own keys
 * (hide menu, trial strip, "last time" loop line, unsent-letter hint, tips).
 */
import { describe, it, expect } from "@jest/globals";
import {
    CAPSULE_STRINGS,
    getCapsuleStrings,
    capsuleThemeName,
    fillCapsule,
    type CapsuleStrings,
} from "../lib/welcome/capsuleStrings";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "zh", "ja", "es", "pt", "fr", "de", "ru", "he", "id"] as const;
const KEYS: (keyof Omit<CapsuleStrings, "themes" | "moods" | "appTips">)[] = [
    "tipTrends", "linkTrends", "tipCompanion", "linkSettings", "tipOffline", "tipUnsentLetter", "linkTryIt",
    "tipConnect", "linkConnect", "dismissTip", "loopHeader", "loopLine", "loopOpen", "loopLater", "loopSeed",
    "bellLabel", "bellEmpty", "close",
    "checkinAsk", "checkinSay", "growLine", "growLink", "handoffLine",
    // app-only
    "hideForNow", "hideForever", "cancel", "moreOptions", "menuAsk", "trialLastDay", "trialDaysLeft", "trialAfter",
    "trialUpgrade", "loopAppLine", "loopContinue", "dismissReminder", "unsentHint",
];
const THEMES = ["work_stress", "loneliness", "anxiety", "grief_loss", "relationship", "sleep", "self_worth", "family"] as const;
const MOODS = ["heavy", "unsettled", "somewhere", "okay", "good", "bright"] as const;
const TIPS = ["trends", "companion", "offline", "unsent_letter"] as const;
const SCRIPT: Record<string, RegExp> = {
    bn: /[\u0980-\u09FF]/, hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/,
    gu: /[\u0A80-\u0AFF]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/, pa: /[\u0A00-\u0A7F]/, or: /[\u0B00-\u0B7F]/,
    ur: /[\u0600-\u06FF]/, ar: /[\u0600-\u06FF]/, he: /[\u0590-\u05FF]/, ru: /[\u0400-\u04FF]/,
    zh: /[\u4E00-\u9FFF]/, ja: /[\u3040-\u30FF\u4E00-\u9FFF]/,
};
const nonEmpty = (v: unknown) => typeof v === "string" && v.trim().length > 0;

// Same values as the web's voiceStatusStrings.ts (the ⋮ menu on the voice status strip).
const WEB_VOICE_MENU: Record<string, { hideForNow: string; hideForever: string; cancel: string; moreOptions: string }> = {
    en: { hideForNow: "Hide for now", hideForever: "Hide forever", cancel: "Cancel", moreOptions: "More options" },
    hi: { hideForNow: "अभी के लिए छिपाएँ", hideForever: "हमेशा के लिए छिपाएँ", cancel: "रद्द करें", moreOptions: "और विकल्प" },
    bn: { hideForNow: "এখনকার মতো লুকান", hideForever: "চিরতরে লুকান", cancel: "বাতিল", moreOptions: "আরও বিকল্প" },
};

describe("capsule strings in 22 languages + English (app)", () => {
    it("has exactly the expected languages", () => {
        expect(Object.keys(CAPSULE_STRINGS).sort()).toEqual([...LANGS].sort());
    });

    for (const lang of LANGS) {
        describe(lang, () => {
            const s = CAPSULE_STRINGS[lang]!;
            it("every key is a non-empty string", () => {
                const missing = KEYS.filter((k) => !nonEmpty(s[k]));
                expect(missing).toEqual([]);
            });
            it("every theme, mood and app tip is present", () => {
                expect(THEMES.filter((t) => !nonEmpty(s.themes[t]))).toEqual([]);
                expect(Object.keys(s.moods).sort()).toEqual([...MOODS].sort());
                expect(MOODS.filter((m) => !nonEmpty(s.moods[m]))).toEqual([]);
                expect(Object.keys(s.appTips).sort()).toEqual([...TIPS].sort());
                expect(TIPS.filter((t) => !nonEmpty(s.appTips[t].message) || !nonEmpty(s.appTips[t].action))).toEqual([]);
            });
            it("keeps the placeholders", () => {
                expect(s.loopLine).toContain("{theme}");
                expect(s.loopLine).toContain("{n}");
                expect(s.loopSeed).toContain("{theme}");
                expect(s.tipOffline).toContain("{name}");
                expect(s.checkinSay).toContain("{mood}");
                expect(s.trialDaysLeft).toContain("{n}");
                expect(s.trialAfter).toContain("{name}");
                expect(s.loopAppLine).toContain("{theme}");
            });
            it("link labels keep their arrow", () => {
                expect(s.growLink.endsWith(" →")).toBe(true);
                expect(s.trialUpgrade.endsWith(" →")).toBe(true);
            });
            it("never says AI or names a provider", () => {
                const all = [
                    ...KEYS.map((k) => s[k]),
                    ...Object.values(s.themes),
                    ...Object.values(s.moods),
                    ...TIPS.flatMap((t) => [s.appTips[t].message, s.appTips[t].action]),
                ].join(" \n ");
                expect(all).not.toMatch(/\bAI\b/);
                expect(all).not.toMatch(/OpenAI|GPT/);
            });
            it("keeps the brand in Latin script", () => {
                expect(s.tipCompanion).toContain("Imotara");
            });
            if (lang !== "en") {
                it("is actually translated", () => {
                    const en = CAPSULE_STRINGS.en!;
                    for (const k of ["tipTrends", "loopLine", "bellEmpty", "checkinAsk", "growLine", "handoffLine", "trialAfter", "loopAppLine", "unsentHint"] as const) {
                        expect(s[k]).not.toBe(en[k]);
                    }
                    expect(s.appTips.trends.message).not.toBe(en.appTips.trends.message);
                });
            }
            if (SCRIPT[lang]) {
                it("is written in its own script", () => {
                    expect(s.tipUnsentLetter).toMatch(SCRIPT[lang]!);
                    expect(s.unsentHint).toMatch(SCRIPT[lang]!);
                });
            }
        });
    }

    it("the hide menu words are the web's voice-strip words (en/bn/hi)", () => {
        for (const [lang, want] of Object.entries(WEB_VOICE_MENU)) {
            const s = CAPSULE_STRINGS[lang]!;
            expect({ hideForNow: s.hideForNow, hideForever: s.hideForever, cancel: s.cancel, moreOptions: s.moreOptions }).toEqual(want);
        }
    });
});

describe("lookup helpers", () => {
    it("normalises region tags and falls back to English", () => {
        expect(getCapsuleStrings("bn-IN")).toBe(CAPSULE_STRINGS.bn);
        expect(getCapsuleStrings(" PT-br ")).toBe(CAPSULE_STRINGS.pt);
        expect(getCapsuleStrings("xx")).toBe(CAPSULE_STRINGS.en);
        expect(getCapsuleStrings(null)).toBe(CAPSULE_STRINGS.en);
        expect(getCapsuleStrings(undefined)).toBe(CAPSULE_STRINGS.en);
    });

    it("fillCapsule replaces known tokens and leaves unknown ones", () => {
        expect(fillCapsule(CAPSULE_STRINGS.en!.loopLine, { theme: "anxiety", n: 3 })).toBe(
            "I've noticed anxiety has come up across 3 conversations. Want to sit with it together?",
        );
        expect(fillCapsule("{name} and {other}", { name: "Mira" })).toBe("Mira and {other}");
        expect(fillCapsule(CAPSULE_STRINGS.bn!.checkinSay, { mood: CAPSULE_STRINGS.bn!.moods.heavy })).toBe("আজ মনের অবস্থা: ভারী।");
        expect(fillCapsule(CAPSULE_STRINGS.en!.trialDaysLeft, { n: 5 })).toBe("5 days left in your free trial");
    });

    it("capsuleThemeName gives the translated theme or the fallback", () => {
        expect(capsuleThemeName("bn", "loneliness", "x")).toBe("একাকীত্ব");
        expect(capsuleThemeName("hi-IN", "sleep", "x")).toBe(CAPSULE_STRINGS.hi!.themes.sleep);
        expect(capsuleThemeName("fr", "unknown_theme", "fallback")).toBe("fallback");
        expect(capsuleThemeName("fr", "toString", "fallback")).toBe("fallback");
    });
});
