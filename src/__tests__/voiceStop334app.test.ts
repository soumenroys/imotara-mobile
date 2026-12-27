// #334 (owner 26 Dec 2026): every voice loop stops by a button AND by a spoken stop phrase (22 languages).
// The app's src/lib/voiceStop.ts is a word-for-word copy of the website's; these pin the same cases as the
// website test (voiceStop334.test.ts) plus the app chat wiring.
import * as fs from "fs";
import * as path from "path";
import { isStopPhrase, normalizeUtterance, voiceStopStrings, VOICE_STOP_LANGS, STOP_PHRASE_LANGS } from "../lib/voiceStop";

const LANGS = ["en", "bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur", "ar", "he", "es", "fr", "pt", "de", "ru", "id", "zh", "ja"];
const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("voice stop phrases (app copy)", () => {
    it("covers all 22 languages (phrases + screen text)", () => {
        expect([...VOICE_STOP_LANGS].sort()).toEqual([...LANGS].sort());
        expect([...STOP_PHRASE_LANGS].sort()).toEqual([...LANGS].sort());
    });

    it("the owner's own examples stop in chat", () => {
        for (const s of ["আজকের মতো থাক", "আর দরকার নেই", "এবারে থামো", "থামো।", "Stop!", "That’s all for today.", "आज के लिए बस", "रुको"]) {
            expect(isStopPhrase(s, "chat")).toBe(true);
        }
    });

    it("the suggested phrases really stop, in every language", () => {
        for (const l of LANGS) {
            const said = voiceStopStrings(l).sayStop.match(/[“«„「]([^”»“」]+)[”»“」]/g) ?? [];
            expect(said.length).toBeGreaterThanOrEqual(1);
            for (const q of said) expect(isStopPhrase(q.slice(1, -1), "chat")).toBe(true);
        }
    });

    it("only the whole utterance counts — longer sentences go to the normal reply + crisis checks", () => {
        for (const s of ["I want everything to stop", "please make the pain stop", "আমি সব থামিয়ে দিতে চাই", "আর বাঁচার দরকার নেই", "मैं सब कुछ बंद करना चाहता हूँ", "", "   "]) {
            expect(isStopPhrase(s, "chat")).toBe(false);
        }
    });

    it("despair-like words NEVER stop Imotara chat (they must get a reply)", () => {
        for (const s of ["I'm done", "I’m done.", "enough", "that's enough", "যথেষ্ট", "बहुत हुआ", "хватит", "basta"]) {
            expect(isStopPhrase(s, "chat")).toBe(false);
        }
    });

    it("normalises curly apostrophes, punctuation and spacing; unknown language ⇒ English", () => {
        expect(normalizeUtterance("  That’s   ALL!! ")).toBe("that's all");
        expect(normalizeUtterance("থামো।")).toBe("থামো");
        expect(voiceStopStrings("xx")).toEqual(voiceStopStrings("en"));
    });

    it("the copy says where its twin lives", () => {
        expect(read("lib/voiceStop.ts")).toMatch(/WORD-FOR-WORD COPY of the website file src\/lib\/imotara\/voiceStop\.ts/);
    });
});

describe("app chat wiring", () => {
    const s = read("screens/ChatScreen.tsx");
    const at = s.indexOf("const onTranscript = useCallback(");
    const body = s.slice(at, at + 2600);

    it("hands-free / voice mode check the STRICT chat list BEFORE anything is sent", () => {
        expect(body).toMatch(/\(handsfreeRef\.current \|\| inputModeRef\.current === "voice"\) && isStopPhrase\(text, "chat"\)/);
        expect(body.indexOf("isStopPhrase(text")).toBeLessThan(body.indexOf("handleSendRef.current(text)"));
        expect(s).not.toMatch(/isStopPhrase\([^)]*"stars"\)/);
    });

    it("a spoken stop silences the voice, sends nothing and says the goodbye line", () => {
        const from = body.indexOf("isStopPhrase(text");
        const stop = body.slice(from, body.indexOf("if (handsfreeRef.current) {\n", from));
        expect(stop).toMatch(/stopSpeaking\(\);/);
        expect(stop).toMatch(/voiceStopStrings\(voiceUiLangRef\.current\)\.bye/);
        expect(stop).toMatch(/return;/);
        expect(stop).not.toMatch(/handleSend/);
    });
});
