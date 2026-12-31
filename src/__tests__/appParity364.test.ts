// #364 (owner 31 Dec 2026): phones (Android + iPhone) and TV = the website — ☰ menu design A, the 🌐 row,
// Stories (TV tab), every language name in its own script.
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
import { storiesPageUrl, parseStoriesEvent } from "../screens/stories/StoriesScreen";
import { isStoriesOnReply } from "../screens/stories/useStoriesAllowed";
import { exploreTiles, menuEntries, switchEntries } from "../navigation/topBarModel";
import { IMOTARA_LANGS, MENU_LANG_CODES, menuStrings, nativeName } from "../navigation/menuStrings";
import { LANG_SHEET_CODES, langSheetStrings } from "../navigation/langSheetStrings";

const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const LANGS = ["en", "bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "zh", "ja", "id", "es", "fr", "de", "pt", "ru"];

describe("#364 menu words = the website's, 22 languages", () => {
    it("every language has every word, none empty, no 'AI'/'bot'", () => {
        expect([...MENU_LANG_CODES].sort()).toEqual([...LANGS].sort());
        expect([...LANG_SHEET_CODES].sort()).toEqual([...LANGS].sort());
        const keys = Object.keys(menuStrings("en"));
        for (const l of LANGS) {
            const m = menuStrings(l) as unknown as Record<string, string>;
            for (const k of keys) {
                expect(typeof m[k]).toBe("string");
                expect(m[k].trim().length).toBeGreaterThan(0);
                expect(m[k]).not.toMatch(/\bAI\b/);
                expect(m[k]).not.toMatch(/(^|[^\p{L}])(bot|chatbot)($|[^\p{L}])/iu);
            }
            expect(langSheetStrings(l).language.trim().length).toBeGreaterThan(0);
        }
        expect(menuStrings("bn").stories).toBe("গল্প");
        expect(menuStrings("xx").stories).toBe("Stories");
        expect(langSheetStrings("auto").language).toBe("Language");
    });

    it("the same words as the website's file (kept in step)", () => {
        const web = path.join(__dirname, "..", "..", "..", "imotaraapp", "src", "lib", "imotara", "menuStrings.ts");
        if (!fs.existsSync(web)) return; // CI has only this repo
        const strip = (s: string) => s.slice(s.indexOf("const T:"), s.indexOf("export function menuStrings"));
        expect(strip(read("navigation/menuStrings.ts"))).toBe(strip(fs.readFileSync(web, "utf8")));
    });

    it("22 language names, each in its own script (no 'Bengali')", () => {
        expect(IMOTARA_LANGS.map((l) => l.code).sort()).toEqual([...LANGS].sort());
        expect(nativeName("bn")).toBe("বাংলা");
        expect(nativeName("hi")).toBe("हिन्दी");
        expect(nativeName("ar")).toBe("العربية");
        for (const f of ["screens/SettingsScreen.tsx", "components/imotara/CompanionQuickPanel.tsx"]) {
            const src = read(f);
            expect(src).toContain("nativeName(");
            expect(src).not.toMatch(/label: "Bengali"|\["bn","Bengali"\]/);
        }
    });
});

describe("#364 ☰ design A", () => {
    it("Explore tiles in the website's order, each only when on", () => {
        const all = exploreTiles({ starsAllowed: true, showYoga: true, showStories: true, showConnect: true, m: menuStrings("bn") });
        expect(all.map((x) => x.key)).toEqual(["chat", "stars", "yoga", "stories", "breathing", "connect"]);
        expect(all.map((x) => x.label)).toEqual(["চ্যাট", "তোমার তারা", "যোগ ও মুদ্রা", "গল্প", "শ্বাসের অনুশীলন", "কানেক্ট"]);
        expect(all.find((x) => x.key === "stories")?.isNew).toBe(true);
        const none = exploreTiles({ starsAllowed: false, showConnect: false });
        expect(none.map((x) => x.key)).toEqual(["chat", "breathing"]);
        expect(none.find((x) => x.key === "breathing")?.route).toBe("Chat");
    });

    it("Your space = History · Trends · Settings; the switch says Stars in the person's language", () => {
        expect(menuEntries({ trendsBadge: 0, m: menuStrings("hi") }).map((e) => e.label)).toEqual(["इतिहास", "रुझान", "सेटिंग्स"].map((x, i) => (i === 1 ? expect.any(String) : x)));
        expect(switchEntries(true, "Imotara", menuStrings("bn").starsShort)[1].label).toBe("তারা");
    });

    it("the bar: 🌐 row first, tiles, Your space, Help & safety (crisis kept), language list of 22", () => {
        const bar = read("navigation/TopSwitchBar.tsx");
        const order = ['testID="topbar-menu-plan"', 'testID="topbar-menu-language"', '"topbar-menu-explore"', "topbar-tile-", "m.yourSpace", "m.helpSafety", 'testID="topbar-menu-crisis-protocol"'];
        let at = -1;
        for (const o of order) { const i = bar.indexOf(o); expect(i).toBeGreaterThan(at); at = i; }
        expect(bar).toContain("IMOTARA_LANGS.map");
        expect(bar).toContain("preferredLang: code");
        expect(bar).toContain("openChatBreathing()");
        // the menu scrolls on small phones / landscape
        expect(bar).toMatch(/maxHeight: height - insets\.top/);
    });

    it("the chat opens breathing from the ☰ tile", () => {
        expect(read("screens/ChatScreen.tsx")).toMatch(/openBreathing: \(\) => setBreathingVisible\(true\)/);
        expect(read("navigation/chatBridge.ts")).toContain("export function openChatBreathing()");
    });
});

describe("#364 Stories in the app", () => {
    it("loads the website's in-app page in the person's language; TV adds tv=1", () => {
        expect(storiesPageUrl("bn", false)).toBe("https://www.imotara.com/embed/stories?lang=bn");
        expect(storiesPageUrl("auto", false)).toBe("https://www.imotara.com/embed/stories");
        expect(storiesPageUrl("hi", true)).toBe("https://www.imotara.com/embed/stories?lang=hi&tv=1");
        expect(storiesPageUrl("<x>", false)).toBe("https://www.imotara.com/embed/stories");
    });

    it("understands only the page's known messages", () => {
        expect(parseStoriesEvent('{"type":"talk","text":"hi"}')).toEqual({ type: "talk", text: "hi" });
        expect(parseStoriesEvent('{"type":"leave"}')).toEqual({ type: "leave" });
        expect(parseStoriesEvent('{"type":"eval"}')).toBeNull();
        expect(parseStoriesEvent("not json")).toBeNull();
        expect(isStoriesOnReply({ on: true })).toBe(true);
        expect(isStoriesOnReply({ on: false })).toBe(false);
        expect(isStoriesOnReply(null)).toBe(false);
    });

    it("is a registered screen (☰ tile on phones, a tab after Yoga on TV when on), linkable", () => {
        const nav = read("navigation/RootNavigator.tsx");
        expect(nav).toContain('name="Stories"');
        expect(nav).toContain('Stories: "stories"');
        expect(nav.indexOf('name="Stories"')).toBeGreaterThan(nav.indexOf('name="Yoga"'));
        expect(nav).toMatch(/Platform\.isTV && storiesAllowed \? \{\} : \{ tabBarButton: \(\) => null/);
        expect(nav).toContain("showStories={storiesAllowed}");
        // TV tab titles follow the one language
        expect(nav).toContain("title: m.stories");
        expect(nav).toContain("title: m.history");
    });
});
