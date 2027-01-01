// #309 (owner 24 Dec 2026: build the app part for 1.8.1): Connect → Family in the app.
// Family is the web page made for the app (/embed/family) in an embedded browser,
// like the calls (#281). These guard the rules around it: the address, the events
// we accept, Android-only money, the ring tap, age sync, 13–17 and family-only sign-up.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));

import * as fs from "fs";
import * as path from "path";
import {
    familyPageUrl, familyPaysHere, isAllowedFamilyUrl, isCallPage, parseFamilyEvent,
    browserFallbackOffered, refusedMessage,
} from "../screens/connect/family/FamilyModal";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
const ORIGIN = "https://www.imotara.com";

describe("the Family page address", () => {
    it("Android opens the list (money allowed), iPhone with ?pay=0", () => {
        expect(familyPageUrl(null, "android")).toBe(`${ORIGIN}/embed/family?store=1`); // #361 step 28: ?store=1 = this app buys token packs in its store
        expect(familyPageUrl(null, "ios")).toBe(`${ORIGIN}/embed/family?pay=0&store=1`);
    });
    it("a ring tap opens that one conversation", () => {
        expect(familyPageUrl("11111111-2222-3333-4444-555555555555", "android"))
            .toBe(`${ORIGIN}/embed/family/call/11111111-2222-3333-4444-555555555555`);
        expect(familyPageUrl("a/b", "ios")).toBe(`${ORIGIN}/embed/family/call/a%2Fb?pay=0`);
    });
    it("never puts the token in the address", () => {
        expect(familyPageUrl("x", "android")).not.toMatch(/token|#t=/);
    });
    it("money only on Android", () => {
        expect(familyPaysHere("android")).toBe(true);
        expect(familyPaysHere("ios")).toBe(false);
        expect(familyPaysHere("web")).toBe(false);
    });
});

describe("only our own /embed/ pages load inside", () => {
    it("allows the family pages, refuses the rest of the site and other sites", () => {
        expect(isAllowedFamilyUrl(`${ORIGIN}/embed/family`, ORIGIN)).toBe(true);
        expect(isAllowedFamilyUrl(`${ORIGIN}/embed/family/call/x?pay=0`, ORIGIN)).toBe(true);
        expect(isAllowedFamilyUrl("about:blank", ORIGIN)).toBe(true);
        expect(isAllowedFamilyUrl(`${ORIGIN}/connect/register`, ORIGIN)).toBe(false);
        expect(isAllowedFamilyUrl(`${ORIGIN}/`, ORIGIN)).toBe(false);
        expect(isAllowedFamilyUrl("https://evil.example/embed/family", ORIGIN)).toBe(false);
        expect(isAllowedFamilyUrl("https://checkout.razorpay.com/v1/checkout.js", ORIGIN)).toBe(false);
    });
    it("knows a conversation page from the list", () => {
        expect(isCallPage(`${ORIGIN}/embed/family/call/abc`)).toBe(true);
        expect(isCallPage(`${ORIGIN}/embed/family`)).toBe(false);
    });
});

describe("events from the page", () => {
    it("accepts a well-formed pay request only", () => {
        expect(parseFamilyEvent(JSON.stringify({ type: "pay", order: { key: "rzp_x", orderId: "order_1", amountPaise: 20000 }, description: "Family balance with Ma" })))
            .toEqual({ type: "pay", order: { key: "rzp_x", orderId: "order_1", amountPaise: 20000 }, description: "Family balance with Ma" });
        expect(parseFamilyEvent(JSON.stringify({ type: "pay", order: { key: "rzp_x", orderId: "order_1", amountPaise: -5 } }))).toBeNull();
        expect(parseFamilyEvent(JSON.stringify({ type: "pay", order: { orderId: "order_1", amountPaise: 100 } }))).toBeNull();
        expect(parseFamilyEvent(JSON.stringify({ type: "pay" }))).toBeNull();
    });
    it("accepts the media ask for audio / video only", () => {
        expect(parseFamilyEvent('{"type":"need-media","mode":"video"}')).toEqual({ type: "need-media", mode: "video" });
        expect(parseFamilyEvent('{"type":"need-media","mode":"screen"}')).toBeNull();
    });
    it("ignores anything else", () => {
        expect(parseFamilyEvent('{"type":"register"}')).toEqual({ type: "register" });
        expect(parseFamilyEvent('{"type":"family-status","status":"active"}')).toEqual({ type: "family-status", status: "active" });
        expect(parseFamilyEvent('{"type":"navigate","to":"https://x"}')).toBeNull();
        expect(parseFamilyEvent("not json")).toBeNull();
    });
});

describe("Connect screen wiring", () => {
    const connect = strip(read("screens/connect/ConnectScreen.tsx"));
    const nav = strip(read("navigation/RootNavigator.tsx"));

    it("has a Family button that opens the Family screen (and registers for rings)", () => {
        expect(connect).toMatch(/<Text style=\{s\.tabLabel\}>Family<\/Text>/);
        const open = connect.slice(connect.indexOf("const openFamily = useCallback"));
        expect(open.slice(0, 600)).toMatch(/registerUserPushToken\(accessToken\)/);
    });
    it("a family ring tap opens that call — once per tap, only a real call id", () => {
        expect(nav).toMatch(/data\?\.type !== "family_call"/);
        expect(nav).toMatch(/\/\^\[0-9a-f-\]\{36\}\$\/i\.test\(data\.call_id\)/);
        expect(nav).toMatch(/FAMILY_TAP_KEY/);
        expect(nav).toMatch(/navRef\.navigate\("Connect", \{ familyCallId: callId/);
        expect(connect).toMatch(/route\.params\?\.familyCallId/);
    });
    it("sends the age choice to the server — only an explicit one (never undoes the website's)", () => {
        const sync = connect.slice(connect.indexOf("const ageSynced = useRef"), connect.indexOf("const s = styles(colors);"));
        expect(sync).toMatch(/\/api\/connect\/user\/age-gate/);
        expect(sync).toMatch(/typeof userAgeRange !== "string" \|\| !userAgeRange\) return;/);
        expect(sync).toMatch(/restricted = userAgeRange === "under_13" \|\| userAgeRange === "13_17"/);
        expect(sync).toMatch(/ageRange: restricted \? userAgeRange : null/);
    });
    it("13–17: Family only (no companions), family-only registration; under 13: none", () => {
        const teen = connect.slice(connect.indexOf('if (userAgeRange === "13_17") {'), connect.indexOf('if (userAgeRange === "under_13") {'));
        expect(teen).toMatch(/familyOnlyForced/);
        expect(teen).toMatch(/openFamily\(\)/);
        expect(teen).not.toMatch(/BrowseTab|ProfileView/);
        expect(connect).toMatch(/if \(userAgeRange === "under_13"\) \{\s*return \(/);
    });
    it("family-only sign-up sends family_only and skips price, payout and tax", () => {
        // raw file: a "image/*" string confuses the comment strip around the submit body
        expect(read("screens/connect/ConnectScreen.tsx")).toMatch(/\.\.\.\(familyOnly \? \{ family_only: true \} : \{\}\)/);
        expect(read("screens/connect/ConnectScreen.tsx")).toMatch(/if \(familyOnly\) step3Valid = docsValid;/);
        expect(read("screens/connect/ConnectScreen.tsx")).toMatch(/consent4 && \(familyOnly \|\| consent5\)/);
        expect(read("screens/connect/ConnectScreen.tsx")).toMatch(/const familyOnly = familyOnlyForced \|\| familyOnlyChoice;/);
    });
});

describe("TV (owner 24 Dec: Family shows on TV too)", () => {
    it("never offers a phone browser on TV (most TVs have none)", () => {
        expect(browserFallbackOffered(true)).toBe(false);
        expect(browserFallbackOffered(false)).toBe(true);
    });
    it("tells a TV user to chat or use the phone app — no Settings / browser advice", () => {
        const tv = refusedMessage("video", true);
        expect(tv).toMatch(/many TVs have none/);
        expect(tv).toMatch(/use the Imotara app on your phone/);
        expect(tv).not.toMatch(/browser|Settings/);
        expect(refusedMessage("audio", false)).toMatch(/phone's browser/);
    });
});

describe("Family on TV: the remote can answer every question (24 Dec TV emulator test)", () => {
    const src = require("fs").readFileSync(require("path").join(__dirname, "../screens/connect/family/FamilyModal.tsx"), "utf8") as string;
    it("TV uses its own dialog whose main button holds the remote's focus; phones keep the system dialog", () => {
        expect(src).toMatch(/if \(Platform\.isTV\) \{ setTvAsk\(/);
        expect(src).toMatch(/\{\.\.\.\(b\.main \? tvFirstFocus : \{\}\)\}/);
        expect(src).toMatch(/Alert\.alert\(title, message, buttons\.map/);
    });
    it("every question in Family goes through it (no other system dialog except the load error)", () => {
        expect((src.match(/Alert\.alert\(/g) ?? []).length).toBe(2);
    });
    it("Back closes an open TV question first", () => {
        expect(src).toMatch(/onRequestClose=\{\(\) => \(addTokensFor \? \(setAddTokensFor\(null\), send\(\{ type: "tokens-result" \}\)\) : tvAsk \? setTvAsk\(null\) : goBack\(\)\)\}/); // #361 step 28: the token sheet closes first
    });
    it("End stays red on iPhone", () => {
        expect(src).toMatch(/"End", main: true, destructive: true/);
    });
});

describe("#326 owner 24 Dec: no microphone/camera ⇒ warn, the chosen price stays", () => {
    it("phone and TV messages say the call keeps its price", () => {
        expect(refusedMessage("audio", false)).toMatch(/It stays an audio call at its price per minute\./);
        expect(refusedMessage("video", true)).toMatch(/It stays a video call at its price per minute\./);
        expect(refusedMessage("video", true)).not.toMatch(/browser/);
    });
});

describe("screen stays on during a family conversation (owner OK 24 Dec)", () => {
    it("only while visible, on a call page, and active", () => {
        const { familyKeepAwake } = require("../screens/connect/family/FamilyModal");
        const call = "https://www.imotara.com/embed/family/call/abc";
        expect(familyKeepAwake(true, call, "active")).toBe(true);
        expect(familyKeepAwake(true, call, "ringing")).toBe(false);
        expect(familyKeepAwake(true, call, "ended")).toBe(false);
        expect(familyKeepAwake(true, "https://www.imotara.com/embed/family", "active")).toBe(false);
        expect(familyKeepAwake(false, call, "active")).toBe(false);
    });
    it("uses expo-keep-awake with its own tag and lets go after", () => {
        const src = require("fs").readFileSync(require("path").join(__dirname, "../screens/connect/family/FamilyModal.tsx"), "utf8");
        expect(src).toContain("useKeepAwakeWhile(familyKeepAwake(visible, pageUrl, status), FAMILY_AWAKE_TAG)");
        const lib = require("fs").readFileSync(require("path").join(__dirname, "../lib/keepAwake.ts"), "utf8");
        expect(lib).toContain("activateKeepAwakeAsync(tag)");
        expect(lib).toContain("deactivateKeepAwake(tag)");
    });
    it("Connect sessions keep the screen on only while active (#281)", () => {
        const cs = require("fs").readFileSync(require("path").join(__dirname, "../screens/connect/ConnectScreen.tsx"), "utf8");
        expect(cs).toContain('useKeepAwakeWhile(status === "active", SESSION_AWAKE_TAG)');
    });
});

describe("rings on every device (owner 24 Dec): the TV page says how to hear calls", () => {
    it("the TV opens Family with ?tv=1 (Android TV pays, so no pay=0)", () => {
        expect(familyPageUrl(null, "android", true)).toBe(`${ORIGIN}/embed/family?tv=1&store=1`);
        expect(familyPageUrl(null, "android", false)).toBe(`${ORIGIN}/embed/family?store=1`);
        expect(familyPageUrl(null, "ios", false)).toBe(`${ORIGIN}/embed/family?pay=0&store=1`);
    });
    it("every device that opens Family saves its ring address", () => {
        const cs = require("fs").readFileSync(require("path").join(__dirname, "../screens/connect/ConnectScreen.tsx"), "utf8");
        expect(cs).toMatch(/setFamily\(\{ callId \}\);[\s\S]{0,200}registerUserPushToken\(accessToken\)/);
    });
});
