// Owner 31 Dec 2026: "if light theme, everything light; if dark, everything dark — don't mix".
// The pages inside the app (Stars, Yoga, Stories) get the APP's own light/dark choice; the TV stays dark.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));
jest.mock("../auth/AuthContext", () => ({ useAuth: () => ({}) }));
jest.mock("../state/SettingsContext", () => ({ useSettings: () => ({}) }));
jest.mock("../theme/ThemeContext", () => ({ useColors: () => ({}), useTheme: () => ({ isDark: true }) }));
jest.mock("../screens/connect/calls/CallScreenModal", () => ({
    originOf: (u: string) => { const m = u.match(/^(https?:\/\/[^/?#]+)/i); return m ? m[1].toLowerCase() : ""; },
    tokenScript: () => "",
}));

import * as fs from "fs";
import * as path from "path";
import { starsPageUrl } from "../screens/stars/StarsScreen";
import { yogaPageUrl } from "../screens/yoga/YogaScreen";
import { storiesPageUrl } from "../screens/stories/StoriesScreen";

const O = "https://www.imotara.com";
const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("pages inside the app follow the app's light/dark", () => {
    it("phones pass the theme", () => {
        expect(starsPageUrl(false, "light")).toBe(`${O}/embed/stars?theme=light`);
        expect(starsPageUrl(false, "dark")).toBe(`${O}/embed/stars?theme=dark`);
        // #367 check (owner 31 Dec 2026): Stars opened in English inside a Bengali app ⇒ it gets the app's language too
        expect(starsPageUrl(false, "light", "bn")).toBe(`${O}/embed/stars?lang=bn&theme=light`);
        expect(starsPageUrl(true, "dark", "hi")).toBe(`${O}/embed/stars?tv=1&lang=hi&theme=dark`);
        expect(starsPageUrl(false, "dark", "auto")).toBe(`${O}/embed/stars?theme=dark`);
        expect(read("screens/stars/StarsScreen.tsx")).toMatch(/starsPageUrl\(Platform\.isTV === true, dark \? "dark" : "light", lang\), \[dark, lang\]/);
        // and the app's own heading above the page is in the app's language too (was English "Your stars")
        expect(read("screens/stars/StarsScreen.tsx")).toMatch(/✨ \{menuStrings\(lang\)\.stars\}/);
        expect(yogaPageUrl("bn", false, "light")).toBe(`${O}/embed/yoga?lang=bn&theme=light`);
        expect(storiesPageUrl("hi", false, "dark")).toBe(`${O}/embed/stories?lang=hi&theme=dark`);
    });
    it("#368 the TV follows the app's light/dark too (owner 31 Dec 2026: light = everything light)", () => {
        expect(starsPageUrl(true, "light")).toBe(`${O}/embed/stars?tv=1&theme=light`);
        expect(starsPageUrl(true, "dark")).toBe(`${O}/embed/stars?tv=1&theme=dark`);
        expect(yogaPageUrl("bn", true, "light")).toBe(`${O}/embed/yoga?lang=bn&tv=1&theme=light`);
        expect(storiesPageUrl("bn", true, "light")).toBe(`${O}/embed/stories?lang=bn&tv=1&theme=light`);
    });
    it("each screen reads the app theme and rebuilds the page when it changes", () => {
        for (const f of ["screens/stars/StarsScreen.tsx", "screens/yoga/YogaScreen.tsx", "screens/stories/StoriesScreen.tsx"]) {
            const s = read(f);
            expect(s).toMatch(/useTheme\(\)/);
            expect(s).toMatch(/key=\{startUrl\}/);
        }
        // the Stars frame around the page is no longer always dark
        expect(read("screens/stars/StarsScreen.tsx")).toMatch(/dark \? "#0b0b10" : "#f8fafc"/);
    });
});
