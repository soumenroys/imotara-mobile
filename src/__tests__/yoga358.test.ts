// #358 (owner 28 Dec 2026: free, ☰ menu, voice guided): "Yoga & mudras" inside the app. The ☰ row opens the
// web page made for the app (/embed/yoga) in the person's language. These guard the address, the switch,
// the events we accept, the 22-language menu label, the phone-only ☰ row and the never-a-tab rule.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));
jest.mock("../auth/AuthContext", () => ({ useAuth: () => ({}) }));
jest.mock("../state/SettingsContext", () => ({ useSettings: () => ({}) }));
jest.mock("../theme/ThemeContext", () => ({ useColors: () => ({}) }));
jest.mock("../screens/connect/calls/CallScreenModal", () => ({
    originOf: (u: string) => { const m = u.match(/^(https?:\/\/[^/?#]+)/i); return m ? m[1].toLowerCase() : ""; },
    tokenScript: () => "",
}));

import * as fs from "fs";
import * as path from "path";
import { yogaPageUrl, parseYogaEvent } from "../screens/yoga/YogaScreen";
import { isYogaOnReply, yogaMenuPossible } from "../screens/yoga/useYogaAllowed";
import { exploreTiles, menuEntries } from "../navigation/topBarModel";
import { topBarStrings } from "../navigation/topBarStrings";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
const ORIGIN = "https://www.imotara.com";
const LANGS = ["en", "bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur", "ar", "zh", "ja", "es", "pt", "fr", "de", "ru", "he", "id"];

describe("the Yoga page", () => {
    it("opens /embed/yoga in the person's language, never with a token in the address", () => {
        expect(yogaPageUrl("bn")).toBe(`${ORIGIN}/embed/yoga?lang=bn`);
        expect(yogaPageUrl("HI")).toBe(`${ORIGIN}/embed/yoga?lang=hi`);
        expect(yogaPageUrl(undefined)).toBe(`${ORIGIN}/embed/yoga`);
        expect(yogaPageUrl("x\"><script>")).toBe(`${ORIGIN}/embed/yoga`);
        expect(yogaPageUrl("bn")).not.toMatch(/token|#t=/);
    });
    it("accepts only the page's own events; talk opens the chat with at most 600 characters", () => {
        expect(parseYogaEvent('{"type":"ready"}')).toEqual({ type: "ready" });
        expect(parseYogaEvent('{"type":"talk","text":""}')).toEqual({ type: "talk", text: "" });
        expect((parseYogaEvent(JSON.stringify({ type: "talk", text: "a".repeat(900) })) as any).text).toHaveLength(600);
        // #361 step 28: the page's "Buy" (guided voice) opens the app's own Tokens screen.
        expect(parseYogaEvent('{"type":"upgrade","to":"plus"}')).toEqual({ type: "upgrade" });
        expect(parseYogaEvent('{"type":"pay"}')).toBeNull();
        expect(parseYogaEvent("not json")).toBeNull();
    });
    it("shows only when the website says { on: true }", () => {
        expect(isYogaOnReply({ on: true })).toBe(true);
        expect(isYogaOnReply({ on: false })).toBe(false);
        expect(isYogaOnReply({ on: "true" })).toBe(false);
        expect(isYogaOnReply(null)).toBe(false);
    });
    it("phones/iPad (☰ row) and TV (bottom-bar tab, owner 29 Dec option A) both follow the switch", () => {
        expect(yogaMenuPossible(false)).toBe(true);
        expect(yogaMenuPossible(true)).toBe(true);
    });
    it("TV opens the TV layout of the page (tv=1), phones never do", () => {
        expect(yogaPageUrl("bn", true)).toBe(`${ORIGIN}/embed/yoga?lang=bn&tv=1`);
        expect(yogaPageUrl(undefined, true)).toBe(`${ORIGIN}/embed/yoga?tv=1`);
        expect(yogaPageUrl("bn", false)).toBe(`${ORIGIN}/embed/yoga?lang=bn`);
    });
    it("accepts the TV mic and leave events, with a safe language code", () => {
        expect(parseYogaEvent('{"type":"voice","lang":"BN"}')).toEqual({ type: "voice", lang: "bn" });
        expect(parseYogaEvent('{"type":"voice","lang":"<x>"}')).toEqual({ type: "voice", lang: "en" });
        expect(parseYogaEvent('{"type":"voiceStop"}')).toEqual({ type: "voiceStop" });
        expect(parseYogaEvent('{"type":"leave"}')).toEqual({ type: "leave" });
    });
});

describe("the ☰ row", () => {
    it("is an Explore tile (#364 design A) only when on", () => {
        const off = exploreTiles({ starsAllowed: false, showConnect: false }).map((e) => e.key);
        expect(off).not.toContain("yoga");
        const on = exploreTiles({ starsAllowed: false, showConnect: false, showYoga: true }).map((e) => e.route);
        expect(on).toContain("Yoga");
        expect(menuEntries({ trendsBadge: 0 }).map((e) => e.route)).toEqual(["History", "Trends", "Settings"]);
    });
    it("has its own label in all 22 languages", () => {
        for (const l of LANGS) {
            const t = topBarStrings(l);
            expect(t.yoga.trim().length).toBeGreaterThan(2);
            expect(t.yogaRetry).toContain("↻");
            if (l !== "en") expect(t.yogaRetry).not.toBe(topBarStrings("en").yogaRetry);
        }
        expect(topBarStrings("bn").yoga).toBe("যোগ ও মুদ্রা");
        expect(topBarStrings("he").yoga).toBe("יוגה ומודרות");
    });
    it("never uses banned words", () => {
        for (const l of LANGS) {
            const t = topBarStrings(l);
            expect(`${t.yoga} ${t.yogaRetry}`).not.toMatch(/\bAI\b|chatbot|therap|cure|heal/i);
        }
    });
});

describe("wiring", () => {
    const nav = strip(read("navigation/RootNavigator.tsx"));
    const screen = strip(read("screens/yoga/YogaScreen.tsx"));
    it("the Yoga screen is a tab button only on TV (when on); phones use the ☰ row", () => {
        expect(nav).toMatch(/name="Yoga"[\s\S]{0,80}component=\{YogaScreen\}[\s\S]{0,200}Platform\.isTV && yogaAllowed \? \{\} : \{ tabBarButton: \(\) => null/);
        expect(nav).toMatch(/showYoga=\{yogaAllowed\}/);
        expect(nav).toMatch(/route\.name === "Yoga"[\s\S]{0,80}leaf/);
    });
    it("TV: the remote's Back key goes to the page, and the mic is only used on TV", () => {
        expect(screen).toMatch(/Platform\.isTV[\s\S]{0,40}\n[\s\S]{0,120}hardwareBackPress[\s\S]{0,60}type: "back"/);
        expect(screen).toMatch(/e\.type === "voice" && Platform\.isTV/);
    });
    it("only our own /embed/ pages load inside, with the app's token injected (not in the address)", () => {
        expect(screen).toMatch(/isAllowedStarsUrl\(req\.url, origin\)/);
        expect(screen).toMatch(/injectedJavaScriptBeforeContentLoaded=\{tokenScript\(first\)\}/);
        expect(screen).toMatch(/incognito/);
    });
    it("a guest identity is made only when Yoga is opened, never on app open", () => {
        expect(screen).toMatch(/useFocusEffect\([\s\S]{0,120}ensureGuestToken/);
        expect(strip(read("screens/yoga/useYogaAllowed.ts"))).not.toMatch(/ensureGuestToken|Authorization/);
    });
});

// Owner 02 Jan 2027 (#358): a teen (Settings age 13–17 / under 13) gets the web page's gentle set.
describe("Yoga page gets the under-18 age", () => {
    it("sends age only for the two under-18 values", () => {
        expect(yogaPageUrl("bn", false, undefined, "13_17")).toBe(`${ORIGIN}/embed/yoga?lang=bn&age=13_17`);
        expect(yogaPageUrl("hi", true, "dark", "under_13")).toBe(`${ORIGIN}/embed/yoga?lang=hi&tv=1&theme=dark&age=under_13`);
        for (const a of ["18_24", "25_34", "prefer_not", "", null, undefined]) {
            expect(yogaPageUrl("en", false, undefined, a as any)).toBe(`${ORIGIN}/embed/yoga?lang=en`);
        }
    });
});
