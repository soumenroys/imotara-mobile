// #368 (owner 31 Dec 2026, TV menu "A · Same as website"): the TV ••• opens a website-style panel.
import fs from "fs";
import path from "path";
import { tvMenuStrings, TV_MENU_LANGS } from "../navigation/tvMenuStrings";
import { MENU_LANG_CODES } from "../navigation/menuStrings";

const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

describe("#368 TV menu = the website menu", () => {
    it("has its own words in all 22 Imotara languages", () => {
        expect(TV_MENU_LANGS.length).toBe(22);
        for (const code of MENU_LANG_CODES) expect(TV_MENU_LANGS).toContain(code);
        expect(tvMenuStrings("bn").unsent).toBe("না-পাঠানো চিঠি");
        expect(tvMenuStrings("bn").grief).toBe("শোক ও হারানোর জায়গা");
        expect(tvMenuStrings("auto").unsent).toBe("Unsent letter");
        for (const code of TV_MENU_LANGS) {
            const t = tvMenuStrings(code);
            expect(t.unsent && t.grief && t.griefExit).toBeTruthy();
            expect(`${t.unsent} ${t.grief} ${t.griefExit}`).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
        }
    });

    it("the panel follows the website order: plan + phone sign-in, 🌐 language, Explore tiles, Your space, Help & safety", () => {
        const s = read("components/tv/TvMenuPanel.tsx");
        const order = ['testID="tvmenu-plan"', 'testID="tvmenu-language"', '"tvmenu-explore"', '"tvmenu-yourspace"', 'testID="tvmenu-crisis-protocol"'];
        const at = order.map((k) => s.indexOf(k));
        at.forEach((i) => expect(i).toBeGreaterThan(-1));
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        // the same tile + row lists as the phone ☰ menu, and the ONE language for everything (#362)
        expect(s).toMatch(/exploreTiles\(/);
        expect(s).toMatch(/menuEntries\(/);
        expect(s).toMatch(/preferredLang: code/);
        expect(s).toMatch(/IMOTARA_LANGS\.map/);
        // chat extras that used to be in the old TV list are all still here
        for (const k of ['"unsent"', '"grief"', '"share"', '"theme"']) expect(s).toContain(`row(${k}`);
        // remote: the language row is focused first and every item shows a focus outline
        expect(s).toMatch(/testID="tvmenu-language"[^>]*preferred/);
        expect(s).toMatch(/onFocus=\{\(\) => setFocused\(true\)\}/);
        expect(s).not.toMatch(/\bAI\b/);
    });

    it("only the TV uses it; phones keep their ••• list", () => {
        const c = read("screens/ChatScreen.tsx");
        expect(c).toMatch(/\{Platform\.isTV \? \(\s*<TvMenuPanel/);
        expect(c).toMatch(/visible=\{showHeaderMenu && !Platform\.isTV\}/);
        // phone sign-in on TV lands on "Sign in with your phone" (#290)
        expect(c).toMatch(/onSignIn=\{\(\) => navigation\.navigate\("Settings", \{ focus: TV_SIGNIN_FOCUS \}\)\}/);
    });

    it("the navigator gives the panel the same switches as the phone menu", () => {
        const r = read("navigation/RootNavigator.tsx");
        expect(r).toMatch(/<TvMenuFlagsContext\.Provider value=\{\{ starsAllowed, showYoga: yogaAllowed, showStories: storiesAllowed, showConnect: !!showConnect, trendsBadge \}\}>/);
    });
});
