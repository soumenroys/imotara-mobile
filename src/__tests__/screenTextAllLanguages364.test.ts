// #364 (owner 31 Dec 2026, "Yes, same round"): the app's Settings, History and Trends in all 22 languages.
// Every language file has exactly the English keys, keeps every {placeholder}, has no empty words and never
// says "AI" / "bot" / "chatbot"; the loader list has one entry per file; the hook falls back to English.
jest.mock("../state/SettingsContext", () => ({ useSettings: () => ({}) }));
import * as fs from "fs";
import * as path from "path";
import { screenText, fmt } from "../lib/lang/screenText";
import { SCREEN_TEXT_LOADERS } from "../lib/lang/screenText/loaders";

const DIR = path.join(__dirname, "..", "lib", "lang", "screenText");
const SCREENS = ["settings", "history", "trends"];
const LANGS = ["bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "zh", "ja", "id", "es", "fr", "de", "pt", "ru"];
const load = (s: string, l: string) => JSON.parse(fs.readFileSync(path.join(DIR, s, `${l}.json`), "utf8")) as Record<string, string>;
const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join(",");
const AI_WORDS = /\b(AI|KI|IA|ИИ)\b|(^|[^\p{L}])(bot|chatbot|бот)($|[^\p{L}])|人工智能|人工知能|ذكاء اصطناعي|בינה מלאכותית|kecerdasan buatan|künstliche Intelligenz|intelligence artificielle|inteligencia artificial|inteligência artificial|искусственн/iu;

describe.each(SCREENS)("%s words", (screen) => {
    const en = load(screen, "en");

    it("English has no AI/bot words", () => {
        for (const v of Object.values(en)) expect(v).not.toMatch(AI_WORDS);
    });

    it.each(LANGS)("%s: same keys, same placeholders, nothing empty, no AI/bot, not just English", (lang) => {
        const d = load(screen, lang);
        expect(Object.keys(d)).toEqual(Object.keys(en));
        let same = 0;
        for (const [k, v] of Object.entries(en)) {
            expect(typeof d[k]).toBe("string");
            expect(d[k].trim().length).toBeGreaterThan(0);
            expect([k, ph(d[k])]).toEqual([k, ph(v)]);
            expect([k, d[k]]).not.toEqual([k, expect.stringMatching(AI_WORDS)]);
            if (d[k] === v) same++;
        }
        // a few brand / punctuation-only strings may stay identical — never most of the file
        expect(same).toBeLessThan(Object.keys(en).length * 0.08);
        if (lang === "kn") expect(JSON.stringify(d)).not.toContain("ಸಂಗಾತಿ"); // = spouse; companion is ಒಡನಾಡಿ
        // right-to-left files never carry letters of the other script (a slip seen in a draft)
        if (lang === "ar" || lang === "ur") expect(JSON.stringify(d)).not.toMatch(/[\u0590-\u05FF]/);
        if (lang === "he") expect(JSON.stringify(d)).not.toMatch(/[\u0600-\u06FF]/);
    });

    it("every language is in the loader list and loads", () => {
        expect(Object.keys(SCREEN_TEXT_LOADERS[screen] ?? {}).sort()).toEqual([...LANGS].sort());
        const bn = screenText(screen, "bn", en);
        expect(bn).toEqual({ ...en, ...load(screen, "bn") });
    });
});

describe("the hook's rules", () => {
    const en = { a: "Hello", b: "{n} days" };
    it("English, 'auto' and unknown languages stay English", () => {
        expect(screenText("history", "en", en)).toBe(en);
        expect(screenText("history", "auto", en)).toBe(en);
        expect(screenText("history", "xx", en)).toBe(en);
        expect(screenText("nosuchscreen", "bn", en)).toBe(en);
    });
    it("a key missing in a language falls back to English", () => {
        expect((screenText("history", "bn", en) as Record<string, string>).a).toBe("Hello");
    });
    it("fmt fills placeholders and leaves unknown ones", () => {
        expect(fmt("{n} days, {x}", { n: 3 })).toBe("3 days, {x}");
    });
});
