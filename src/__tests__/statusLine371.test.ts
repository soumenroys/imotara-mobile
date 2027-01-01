// #371 (owner 01 Jan 2027, look A "one live line"): wherever the app loads or works, a live status line says what
// is happening, in the person's language — same words as the website. Stars / Stories / Yoga inside the app
// are the website's pages, so their reading / voice lines come from the website itself.
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");
const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "de", "es", "fr", "pt", "ru", "zh", "ja", "id"];
const DIR = "src/lib/lang/screenText/status";

describe("#371 status words", () => {
    const en = JSON.parse(read(`${DIR}/en.json`));
    it("has all 22 languages and a loader", () => {
        const files = readdirSync(join(__dirname, "..", "..", DIR)).map((f) => f.replace(".json", ""));
        for (const l of LANGS) expect(files).toContain(l);
        expect(read("src/lib/lang/screenText/loaders.ts")).toMatch(/status: \{/);
    });
    it.each(LANGS)("%s: same keys as English, none empty, no banned words", (l) => {
        const t = JSON.parse(read(`${DIR}/${l}.json`));
        expect(Object.keys(t).sort()).toEqual(Object.keys(en).sort());
        for (const v of Object.values(t)) {
            expect(String(v).trim().length).toBeGreaterThan(0);
            expect(String(v)).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
        }
    });
});

describe("#371 where the line shows", () => {
    it("chat: opening + understanding / writing next to the dots", () => {
        const s = read("src/screens/ChatScreen.tsx");
        expect(s).toContain('testID="chat-open-status"');
        expect(s).toContain('testID="chat-reply-status"');
        expect(s).toMatch(/useSteps\(isTyping, \[statusT\.understanding, statusT\.writingReply\]/);
        expect(s).toMatch(/useSteps\(!initialLoadDone, \[statusT\.openingImotara, statusT\.loadingChats\]/);
    });
    it("History, Trends, Tokens, and the Stars / Stories / Yoga wrappers — no bare spinners left", () => {
        expect(read("src/screens/HistoryScreen.tsx")).toContain('<StatusFallback k="loadingHistory" />');
        expect(read("src/screens/TrendsScreen.tsx")).toContain('<StatusFallback k="loadingTrends" />');
        expect(read("src/screens/stars/StarsScreen.tsx")).toContain('<StatusFallback k="openingStars" />');
        for (const f of ["src/screens/stories/StoriesScreen.tsx", "src/screens/yoga/YogaScreen.tsx", "src/screens/stars/StarsScreen.tsx"]) {
            expect(read(f)).not.toContain("<ActivityIndicator");
        }
        const tok = read("src/components/imotara/TokensHost.tsx");
        expect(tok).toContain("status === null && !statusTried ? <StatusFallback");
    });
    it("is announced to screen readers and the dot rests for reduced motion", () => {
        const s = read("src/components/imotara/StatusLine.tsx");
        expect(s).toContain('accessibilityLiveRegion="polite"');
        expect(s).toContain("shouldLoopDecoration(reduceMotion)");
    });
    it("words match the website's when both repos are side by side", () => {
        const web = join(__dirname, "..", "..", "..", "imotaraapp", "src", "lib", "lang", "pageText", "status");
        let webFiles: string[] = [];
        try { webFiles = readdirSync(web); } catch { return; } // CI has only this repo
        for (const f of webFiles) {
            expect(JSON.parse(readFileSync(join(web, f), "utf8"))).toEqual(JSON.parse(read(`${DIR}/${f}`)));
        }
    });
});
