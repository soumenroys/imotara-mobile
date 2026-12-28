// #344 ③ (owner 28 Dec 2026, WA ESHB 2225 §5): the crisis & self-harm protocol must be published in the app too —
// a "🛟 Crisis & safety protocol" row in the ☰ menu opens https://www.imotara.com/crisis-protocol inside the app.
import fs from "fs";
import path from "path";
import { TOP_BAR_LANGS, topBarStrings } from "../navigation/topBarStrings";

const src = fs.readFileSync(path.join(__dirname, "../navigation/TopSwitchBar.tsx"), "utf8");

describe("#344 crisis protocol row in the ☰ menu", () => {
    it("has a label in all 22 languages, never 'AI' or 'bot'", () => {
        expect(TOP_BAR_LANGS.length).toBe(22);
        for (const l of TOP_BAR_LANGS) {
            const s = topBarStrings(l).crisis;
            expect(s && s.trim().length).toBeTruthy();
            expect(/\bAI\b|\bbot\b|chatbot/i.test(s)).toBe(false);
        }
        expect(topBarStrings("en").crisis).toBe("Crisis & safety protocol");
    });
    it("opens the published page in the in-app browser", () => {
        expect(src).toContain('CRISIS_PROTOCOL_URL = "https://www.imotara.com/crisis-protocol"');
        expect(src).toMatch(/testID="topbar-menu-crisis-protocol"/);
        expect(src).toMatch(/WebBrowser\.openBrowserAsync\(CRISIS_PROTOCOL_URL\)/);
        expect(src).toContain("🛟");
    });
});
