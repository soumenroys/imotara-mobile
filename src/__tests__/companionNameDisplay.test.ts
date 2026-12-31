/**
 * The companion's chosen name is used where the COMPANION speaks; the product
 * name stays where the PRODUCT is meant.
 *
 * Owner, 2026-09-16: "if user specify the companion name in the setting page,
 * still the texts are showing in this app as 'Imotara'".
 *
 * The trap this file guards is that "Imotara" is two different things wearing
 * one word — the companion's default name AND the brand. A blanket rename would
 * turn "[Imotara] Bug Report" into "[Maya] Bug Report", tell someone to log
 * into their "Maya account", and export a journal from a product that does not
 * exist. So every string here was classified by hand, and the brand ones are
 * pinned as UNCHANGED just as firmly as the companion ones are pinned as changed.
 */
import fs from "fs";
import { withEnglishWords } from "./settingsWordsInEnglish";
import path from "path";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
const CHAT = strip(read("screens/ChatScreen.tsx"));
const SETTINGS = strip(withEnglishWords(read("screens/SettingsScreen.tsx")));
const VOICE = strip(read("hooks/useVoiceInput.ts"));

describe("companion-voice strings follow the chosen name", () => {
    it("the low-mood hint helpers take the name instead of hardcoding it", () => {
        expect(CHAT).toMatch(/function getLocalMoodHint\(text: string, companionName = "Imotara"\)/);
        expect(CHAT).toMatch(/function getLocalMoodHintWithPrimary\(text: string, companionName = "Imotara"\)/);
        // all three occurrences of the sad hint use the parameter
        const hits = CHAT.match(/It's okay to feel this way — \$\{companionName\} is here with you\./g) ?? [];
        expect(hits).toHaveLength(3);
        expect(CHAT).not.toMatch(/It's okay to feel this way — Imotara is here with you\./);
    });

    it("...and every in-component call passes the effective name", () => {
        expect(CHAT).toMatch(/getLocalMoodHintWithPrimary\(trimmed, effectiveCompanionName\)/);
        expect(CHAT).toMatch(/getLocalMoodHint\(latestUserMessage\.text, effectiveCompanionName\)/);
        // the memo must re-run when the name changes, or the old name lingers
        expect(CHAT).toMatch(/\[emotionInsightsEnabled, latestUserMessage, effectiveCompanionName\]/);
    });

    it.each([
        ["offline banner",   /You're offline — \$\{effectiveCompanionName\} will reply using on-device mode/],
        // RE-POINTED 26 Oct 2026: the grey empty-state line became the warm welcome bubble,
        // which is labelled with the companion's name (lib/welcome/warmWelcome).
        // RE-POINTED 29 Nov 2026 (#205): the greeting text moved into a small block so an Arabic / Hebrew / Urdu
        // greeting can be right-aligned; it still sits directly under the companion's name.
        ["empty-state welcome", /marginBottom: 2 \}\}>\s*\{effectiveCompanionName\}\s*<\/Text>[\s\S]{0,400}?const greet = warmWelcomeText\(/],
        // "Just talk — {name} listens without judgment." first-time line REMOVED 19 Dec 2026 (owner: same as web, clean first screen).
        ["unsent letter",    /— \{effectiveCompanionName\} will/],
        ["grief space",      /Grief &amp; Loss space — \{effectiveCompanionName\} will hold this with you/],
        // owner 18 Dec 2026: now in 22 languages (lib/welcome/capsuleStrings trialAfter) — the name still fills {name}
        ["trial notice",     /fillCapsule\(capsuleUi\.trialAfter, \{ name: effectiveCompanionName \}\)/],
    ])("%s speaks as the companion", (_label, re) => {
        expect(CHAT).toMatch(re);
    });
});

describe("⚠️ brand strings are UNCHANGED — the product is still called Imotara", () => {
    it.each([
        ["chat export header", /Imotara Chat Export/],
        ["share sheet title",  /title: "Imotara Chat"/],
        ["account instruction", /login into Imotara account from Settings/],
        // REMOVED 26 Oct 2026: "Welcome to Imotara." no longer exists — the empty chat now
        // opens with the COMPANION speaking (warm welcome), so there is no product line to pin.
        ["error log prefix",   /"Imotara mobile AI error:"/],
    ])("%s still says Imotara", (_label, re) => {
        expect(CHAT).toMatch(re);
    });
});

describe("Whisper is hinted with the companion's name, not the product's", () => {
    it("useVoiceInput accepts and forwards the companion name", () => {
        expect(VOICE).toMatch(/companionName\?: string;/);
        expect(VOICE).toMatch(/parameters: \{ lang, \.\.\.\(companionName \? \{ companionName \} : \{\}\) \}/);
        expect(VOICE).toMatch(/companionNameRef\.current\)/);
    });

    it("ChatScreen supplies it — via state, because toneContext is declared later", () => {
        // Reading toneContext directly at the useVoiceInput call is a TS2448
        // (used before declaration). The bridge state is what makes it work.
        expect(CHAT).toMatch(/companionName: voiceCompanionName,/);
        expect(CHAT).toMatch(/setVoiceCompanionName\(toneContext\?\.companion\?\.name\?\.trim\(\) \|\| undefined\)/);
    });
});

describe("Settings speaks the companion's name too (2026-09-16)", () => {
    // Stage 1 scoped itself to chat, which left Settings saying "Imotara will
    // forget what it has learned about you" one line below the field where the
    // person had just typed "Maya" — the most jarring possible place for the
    // inconsistency, because it is exactly where they renamed it.
    it("derives the name once, the same way ChatScreen does", () => {
        expect(SETTINGS).toMatch(
            /const effectiveCompanionName = toneContext\?\.companion\?\.name\?\.trim\(\) \|\| "Imotara";/,
        );
    });

    it.each([
        // #364: the sentences live in settings/en.json with a {name} slot, filled with effectiveCompanionName.
        ["clear-memory confirmation", /fmt\("\{name\} will forget what it has learned about you[^"]*", \{ name: effectiveCompanionName \}\)/],
        ["hands-free description",    /fmt\("Speak → \{name\} types, replies, and reads aloud[^"]*", \{ name: effectiveCompanionName \}\)/],
        ["tone-context disclaimer",   /fmt\("[^"]*\{name\} will not pretend to be a real person[^"]*", \{ name: effectiveCompanionName \}\)/],
    ])("%s uses the chosen name", (_label, re) => {
        expect(SETTINGS).toMatch(re);
    });

    it("⚠️ leaves the BRAND strings on the same screen alone", () => {
        // These name the product, not the companion. Renaming them would be a
        // straightforward bug — "Support Maya 🇮🇳" is not a thing.
        for (const brand of [
            "Support Imotara",
            "How to use Imotara",
            "Imotara Mobile.",
            "Join Imotara Movement",
        ]) {
            expect(SETTINGS).toContain(brand);
        }
    });
});
