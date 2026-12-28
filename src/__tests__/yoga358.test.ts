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
import { menuEntries } from "../navigation/topBarModel";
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
        expect(parseYogaEvent('{"type":"upgrade","to":"plus"}')).toBeNull();
        expect(parseYogaEvent("not json")).toBeNull();
    });
    it("shows only when the website says { on: true }", () => {
        expect(isYogaOnReply({ on: true })).toBe(true);
        expect(isYogaOnReply({ on: false })).toBe(false);
        expect(isYogaOnReply({ on: "true" })).toBe(false);
        expect(isYogaOnReply(null)).toBe(false);
    });
    it("is a phone ☰ row only (TV keeps its bottom bar)", () => {
        expect(yogaMenuPossible(false)).toBe(true);
        expect(yogaMenuPossible(true)).toBe(false);
    });
});

describe("the ☰ row", () => {
    it("sits after Trends only when on", () => {
        const off = menuEntries({ showConnect: false, trendsBadge: 0 }).map((e) => e.route);
        expect(off).not.toContain("Yoga");
        const on = menuEntries({ showConnect: false, trendsBadge: 0, showYoga: true }).map((e) => e.route);
        expect(on).toEqual(["History", "Trends", "Yoga", "Settings"]);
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
    it("the Yoga screen is registered but never a tab button", () => {
        expect(nav).toMatch(/name="Yoga"[\s\S]{0,80}component=\{YogaScreen\}[\s\S]{0,200}tabBarButton: \(\) => null/);
        expect(nav).toMatch(/showYoga=\{yogaAllowed\}/);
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
