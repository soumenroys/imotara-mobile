// #281/#282 (owner 22 Dec 2026, option B): Connect calls INSIDE the app.
// The call screen is the web page made for the app (/embed/call/[id]) in an
// embedded browser; these guard the small rules around it.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));

import * as fs from "fs";
import * as path from "path";
import { callPageUrl, originOf, tokenScript, parsePageEvent } from "../screens/connect/calls/CallScreenModal";
import { minuteStep, pickCallAndNotes, pricePerMin, MODE_LABEL } from "../screens/connect/calls/sessionMode";
import { consentLine, notesText } from "../screens/connect/calls/SessionNotes";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("call page address", () => {
    it("opens the app's call page with role and the other person's label", () => {
        const u = callPageUrl("abc-123", "user", "Asha");
        expect(u).toBe("https://www.imotara.com/embed/call/abc-123?role=user&other=Asha");
        expect(callPageUrl("x", "companion", "the person")).toContain("role=companion&other=the%20person");
    });
    it("never puts the token in the address (only the fallback browser gets it after #)", () => {
        expect(callPageUrl("x", "user", "A")).not.toMatch(/token|#t=/);
    });
    it("stays on the one origin", () => {
        expect(originOf("https://www.imotara.com/embed/call/x?y=1")).toBe("https://www.imotara.com");
        expect(originOf("https://evil.example/https://www.imotara.com")).toBe("https://evil.example");
    });
    it("hands the token over JSON-escaped (no script injection from a strange token)", () => {
        const s = tokenScript('a"; alert(1); "');
        expect(s).toBe('window.__IMOTARA_APP_TOKEN = "a\\"; alert(1); \\""; true;');
    });
    it("understands only the page's own events", () => {
        expect(parsePageEvent('{"type":"media-refused","name":"NotAllowedError"}')).toEqual({ type: "media-refused", name: "NotAllowedError" });
        expect(parsePageEvent('{"type":"phase","phase":"left"}')).toEqual({ type: "phase", phase: "left" });
        expect(parsePageEvent('{"type":"navigate","to":"x"}')).toBeNull();
        expect(parsePageEvent("not json")).toBeNull();
    });
});

describe("call minutes (same maths as the web)", () => {
    it("a call minute uses (companion rate + call charge) ÷ chat price of the balance", () => {
        expect(pricePerMin("video", 10, 0.5)).toBe(10.5);
        expect(minuteStep({ mode: "video", mode_rate_per_min: 10, call_charge_per_min: 0.5, rate_per_min: 5 }, false)).toBe(2.1);
    });
    it("translated chat uses 1.1, plain chat 1", () => {
        expect(minuteStep({ mode: "chat", rate_per_min: 5 }, true)).toBe(1.1);
        expect(minuteStep({ mode: null, rate_per_min: 5 }, false)).toBe(1);
    });
    it("a broken price never makes the countdown divide by zero", () => {
        expect(minuteStep({ mode: "audio", mode_rate_per_min: 10, call_charge_per_min: 0.5, rate_per_min: 0 }, false)).toBe(1);
        // #305: call price not arrived yet ⇒ 0 ("not known") — the countdown shows "—"
        expect(minuteStep({ mode: "video", rate_per_min: 10 }, false)).toBe(0);
    });
    it("takes only call + notes fields from a session row", () => {
        expect(pickCallAndNotes({ mode: "audio", notes_status: "ready", amount_charged: 9, user_id: "u" }))
            .toEqual({ mode: "audio", notes_status: "ready" });
    });
    it("labels match the web", () => {
        expect(MODE_LABEL).toEqual({ chat: "Chat", audio: "Audio call", video: "Video call" });
    });
});

describe("session notes words (same as the web)", () => {
    it("says what happens for each side", () => {
        expect(consentLine({ isUser: true, mine: false, theirs: false, isCall: false })).toBe("A written summary after the session — only if you both say yes.");
        expect(consentLine({ isUser: true, mine: true, theirs: false, isCall: false })).toBe("You said yes · waiting for your companion.");
        expect(consentLine({ isUser: false, mine: false, theirs: true, isCall: true })).toBe("The person would like a written summary.");
        expect(consentLine({ isUser: true, mine: true, theirs: true, isCall: true })).toMatch(/sound is not kept/);
    });
    it("the saved copy marks spoken lines and names the other side", () => {
        const t = notesText("Summary.", [
            { at: "2026-12-22T10:00:00Z", who: "me", kind: "chat", text: "Hi", translated: null },
            { at: "2026-12-22T10:01:00Z", who: "other", kind: "speech", text: "Hello", translated: "নমস্কার" },
        ], "Asha");
        expect(t).toMatch(/^Session notes \(written automatically — check them\)/);
        expect(t).toMatch(/You: Hi/);
        expect(t).toMatch(/Asha \(spoken\): Hello\n {10}\(নমস্কার\)/);
    });
});

describe("rules in the screens", () => {
    const connect = read("screens/connect/ConnectScreen.tsx");
    const call = read("screens/connect/calls/CallScreenModal.tsx");
    const notes = read("screens/connect/calls/SessionNotes.tsx");
    it("the companion never sees the person's money (Used / Balance)", () => {
        expect(connect).toMatch(/\.\.\.\(isConsultantView \? \[\] : \[\s*\{ label: "Used"/);
    });
    it("no vendor name where people read (owner 21 Dec)", () => {
        for (const src of [call, notes]) expect(src).not.toMatch(/Azure|Microsoft|100ms|OpenAI|Razorpay/);
        // Code names (the payment module, its ceiling constant) are fine; text is not.
        const shown = connect.split("\n").filter((l) => /Razorpay/.test(l)
            && !/^\s*(\/\/|\*|\{?\/\*)/.test(l)
            && !/require\("react-native-razorpay"\)|RazorpayCheckout\.open|RAZORPAY_MAX_INR =/.test(l));
        expect(shown).toEqual([]);
    });
    it("a refused microphone/camera offers the phone's browser, never a silent call", () => {
        expect(call).toMatch(/media-refused/);
        expect(call).toMatch(/openBrowserAsync\(`\$\{url\}#t=\$\{encodeURIComponent\(accessToken\)\}`\)/);
    });
    it("a lost billing tick is retried, a 'too soon' reply raises no alarm", () => {
        expect(connect).toMatch(/tickRetryRef\.current = setTimeout\(/);
        expect(connect).toMatch(/res\.status === 429 \|\| d\?\.error === "tick_too_soon"\) return;/);
    });
});
