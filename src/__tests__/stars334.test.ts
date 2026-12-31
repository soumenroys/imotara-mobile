// #334 (owner 26 Dec 2026, option A + "✨ Stars" tab after Trends): Your stars inside the app.
// The tab opens the web page made for the app (/embed/stars) in an embedded browser. These guard
// the address, which pages may load inside, the events we accept, the TV gate, the hidden tab and
// the chat hand-off ("Talk about this" puts a first line in the box, never sends it).
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));
jest.mock("../auth/AuthContext", () => ({ useAuth: () => ({}) }));
jest.mock("../state/SettingsContext", () => ({ useSettings: () => ({}) }));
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
    it("on TV too (owner 26 Dec, option A) — the TV gets the remote-friendly page", () => {
        expect(starsTabPossible(true)).toBe(true);
        expect(starsTabPossible(false)).toBe(true);
        expect(starsPageUrl(true)).toBe(`${ORIGIN}/embed/stars?tv=1`);
        expect(starsPageUrl(false)).toBe(`${ORIGIN}/embed/stars`);
        expect(isAllowedStarsUrl(`${ORIGIN}/embed/stars?tv=1`, ORIGIN)).toBe(true);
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

describe("TV microphone for the page (#334 option A)", () => {
    const src = strip(read("screens/stars/StarsScreen.tsx"));
    it("accepts only voice / voiceStop with a 2-letter language", () => {
        expect(parseStarsEvent(JSON.stringify({ type: "voice", lang: "bn" }))).toEqual({ type: "voice", lang: "bn" });
        expect(parseStarsEvent(JSON.stringify({ type: "voice", lang: "<script>" }))).toEqual({ type: "voice", lang: "en" });
        expect(parseStarsEvent(JSON.stringify({ type: "voiceStop" }))).toEqual({ type: "voiceStop" });
    });
    it("uses the TV chat's recorder on TV only, picked once; the mic opens only on a TV", () => {
        expect(src).toMatch(/const useDeviceVoiceInput = Platform\.isTV \? useTvMicInput : useVoiceInput;/);
        expect(src).toMatch(/e\.type === "voice" && Platform\.isTV/);
        expect(src).toMatch(/e\.type === "voiceStop" && Platform\.isTV/);
    });
    it("words go back to the page; nothing heard still ends the listening state; never logged", () => {
        expect(src).toMatch(/tell\(\{ type: "voiceText", text \}\)/);
        expect(src).toMatch(/onNoSpeech: \(\) => \{ tell\(\{ type: "voiceText", text: "" \}\)/);
        expect(src).toMatch(/onDeadMic: \(\) => tell\(\{ type: "voiceText", text: "" \}\)/);
        expect(src).not.toMatch(/console\.[a-z]+\([^)]*text/);
    });
    it("answers can be read aloud without a tap (TV remote)", () => {
        expect(src).toMatch(/mediaPlaybackRequiresUserAction=\{false\}/);
    });
});

// #335 (web parity, owner 27 Dec 2026): chat's "See what your stars say about this" carries the topic.
describe("chat → Your stars carries the topic (never in the address)", () => {
    const { starsDraftScript } = require("../screens/stars/StarsScreen");
    const { setPendingStarsDraft, takePendingStarsDraft } = require("../lib/chatDraft");
    it("first open: put in the tab's storage under the website's key; nothing for an empty topic", () => {
        expect(starsDraftScript("")).toBe("");
        const s = starsDraftScript("Will my job change? </script>");
        expect(s).toContain('sessionStorage.setItem("imotara.starsDraft.v1",');
        expect(s).not.toContain("</script>");
        expect(s.endsWith("true;")).toBe(true);
    });
    it("taken once", () => {
        setPendingStarsDraft("  my exams  ");
        expect(takePendingStarsDraft()).toBe("my exams");
        expect(takePendingStarsDraft()).toBe("");
    });
    it("page already open ⇒ sent as a message; the storage script is dropped after the first load", () => {
        const src = fs.readFileSync(path.join(__dirname, "..", "screens", "stars", "StarsScreen.tsx"), "utf8");
        expect(src).toMatch(/if \(d && loadedRef\.current\) webRef\.current\?\.postMessage\(JSON\.stringify\(\{ type: "starsDraft", text: d \}\)\);/);
        expect(src).toMatch(/onLoadEnd=\{\(\) => \{ loadedRef\.current = true; setDraftScript\(""\); \}\}/);
        expect(src).not.toMatch(/starsPageUrl\([^)]*draft/i);
    });
});

// Owner 27 Dec 2026 — privacy: a different person on the phone gets a brand-new Your stars page.
describe("Your stars — one page per person", () => {
    const { tokenPerson } = require("../screens/stars/StarsScreen");
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const jwt = (sub: string, iat = 1) => `${enc({ alg: "HS256" })}.${enc({ sub, iat })}.x`;
    it("reads who the token belongs to; a renewal keeps the same person", () => {
        expect(tokenPerson(jwt("a", 1))).toBe("a");
        expect(tokenPerson(jwt("a", 2))).toBe(tokenPerson(jwt("a", 1)));
        expect(tokenPerson(jwt("b"))).not.toBe(tokenPerson(jwt("a")));
        expect(tokenPerson("junk")).toBe("");
    });
    it("the page is keyed by the person", () => {
        const src = require("fs").readFileSync(require("path").join(__dirname, "../screens/stars/StarsScreen.tsx"), "utf8");
        expect(src).toMatch(/<StarsForOnePerson key=\{person\} \/>/);
    });
});
