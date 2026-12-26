// #334 (owner 26 Dec 2026, option A + "✨ Stars" tab after Trends): Your stars inside the app.
// The tab opens the web page made for the app (/embed/stars) in an embedded browser. These guard
// the address, which pages may load inside, the events we accept, the TV gate, the hidden tab and
// the chat hand-off ("Talk about this" puts a first line in the box, never sends it).
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));
jest.mock("../auth/AuthContext", () => ({ useAuth: () => ({}) }));
jest.mock("../screens/connect/calls/CallScreenModal", () => ({
    originOf: (u: string) => { const m = u.match(/^(https?:\/\/[^/?#]+)/i); return m ? m[1].toLowerCase() : ""; },
    tokenScript: () => "",
}));

import * as fs from "fs";
import * as path from "path";
import { starsPageUrl, starsToken, isAllowedStarsUrl, opensOutside, parseStarsEvent } from "../screens/stars/StarsScreen";
import { starsTabPossible } from "../screens/stars/useStarsAllowed";
import { setPendingChatDraft, takePendingChatDraft } from "../lib/chatDraft";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
const ORIGIN = "https://www.imotara.com";

describe("the Your stars page", () => {
    it("opens /embed/stars, never with the token in the address", () => {
        expect(starsPageUrl()).toBe(`${ORIGIN}/embed/stars`);
        expect(starsPageUrl()).not.toMatch(/token|#t=/);
    });
    it("uses the account first, else the guest identity", () => {
        expect(starsToken("acc", "guest")).toBe("acc");
        expect(starsToken(null, "guest")).toBe("guest");
        expect(starsToken(null, null)).toBeNull();
    });
    it("only our own /embed/ pages load inside", () => {
        expect(isAllowedStarsUrl(`${ORIGIN}/embed/stars`, ORIGIN)).toBe(true);
        expect(isAllowedStarsUrl("about:blank", ORIGIN)).toBe(true);
        expect(isAllowedStarsUrl(`${ORIGIN}/stars`, ORIGIN)).toBe(false);
        expect(isAllowedStarsUrl(`${ORIGIN}/chat`, ORIGIN)).toBe(false);
        expect(isAllowedStarsUrl("https://evil.example/embed/stars", ORIGIN)).toBe(false);
    });
    it("mail to us and outside pages open outside the app", () => {
        expect(opensOutside("mailto:social@imotara.com")).toBe(true);
        expect(opensOutside("https://www.openstreetmap.org/copyright")).toBe(true);
        expect(opensOutside("javascript:alert(1)")).toBe(false);
    });
});

describe("events from the page", () => {
    it("accepts talk / upgrade / ready / not-allowed only", () => {
        expect(parseStarsEvent(JSON.stringify({ type: "talk", text: "How will March go?" })))
            .toEqual({ type: "talk", text: "How will March go?" });
        expect(parseStarsEvent(JSON.stringify({ type: "upgrade", to: "plus" }))).toEqual({ type: "upgrade", to: "plus" });
        expect(parseStarsEvent(JSON.stringify({ type: "upgrade", to: "elsewhere" }))).toBeNull();
        expect(parseStarsEvent(JSON.stringify({ type: "ready" }))).toEqual({ type: "ready" });
        expect(parseStarsEvent(JSON.stringify({ type: "pay", amount: 1 }))).toBeNull();
        expect(parseStarsEvent("not json")).toBeNull();
    });
    it("a talk line is cut to 600 characters", () => {
        const e = parseStarsEvent(JSON.stringify({ type: "talk", text: "x".repeat(900) }));
        expect(e && e.type === "talk" && e.text.length).toBe(600);
    });
});

describe("the tab", () => {
    it("never on TV (comes in the update after)", () => {
        expect(starsTabPossible(true)).toBe(false);
        expect(starsTabPossible(false)).toBe(true);
    });
    it("sits after Trends, hidden unless the server allows this account", () => {
        const nav = strip(read("navigation/RootNavigator.tsx"));
        const trends = nav.indexOf('name="Trends"');
        const stars = nav.indexOf('name="Stars"');
        expect(trends).toBeGreaterThan(-1);
        expect(stars).toBeGreaterThan(trends);
        expect(nav).toMatch(/useStarsAllowed\(/);
        expect(nav.slice(stars, stars + 800)).toMatch(/starsAllowed/);
    });
    it("asks /api/astro/access with the app's own sign-in", () => {
        const hook = strip(read("screens/stars/useStarsAllowed.ts"));
        expect(hook).toMatch(/\/api\/astro\/access/);
        expect(hook).toMatch(/Authorization: `Bearer \$\{token\}`/);
    });
});

describe("Talk about this ⇒ chat box", () => {
    it("the draft is handed over once, then gone", () => {
        setPendingChatDraft("How will my career go in March?");
        expect(takePendingChatDraft()).toBe("How will my career go in March?");
        expect(takePendingChatDraft()).toBe("");
    });
    it("the chat puts it in the box and does not send it", () => {
        const chat = strip(read("screens/ChatScreen.tsx"));
        const i = chat.indexOf("takePendingChatDraft()");
        expect(i).toBeGreaterThan(-1);
        const near = chat.slice(i, i + 200);
        expect(near).toMatch(/setInput\(handed\)/);
        expect(near).not.toMatch(/send|handleSend/i);
    });
});

describe("voice on Your stars inside the app", () => {
    it("the embedded page may use the microphone (ask by voice) and play answers", () => {
        const scr = strip(read("screens/stars/StarsScreen.tsx"));
        expect(scr).toMatch(/mediaCapturePermissionGrantType="grant"/);
        expect(scr).toMatch(/allowsInlineMediaPlayback/);
    });
});
