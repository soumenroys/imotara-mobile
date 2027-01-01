/**
 * 📣 #361 step 32 (owner 01 Jan 2027, card design A): the 30-day "What's changing" notice in the apps.
 * The website builds the words; the app shows the card at the top of the chat, one menu row (phone ☰ and
 * TV menu) and a native full notice — only while the website says show:true.
 */
import { readFileSync } from "fs";
import { join } from "path";

jest.mock("@react-native-async-storage/async-storage", () => {
    const store: Record<string, string> = {};
    return { __esModule: true, default: {
        getItem: jest.fn(async (k: string) => store[k] ?? null),
        setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
    } };
});
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
const mockFetch = jest.fn();
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: (...a: unknown[]) => mockFetch(...a) }));

import {
    fetchChangesNotice, getChangesNotice, markNoticeSeen, noticeSeen, noticeSeenKey, noticeUrlPath, openChangesNotice,
    parseNotice, setChangesNotice, showChangesCard, subscribeOpenChangesNotice, type ChangesNotice,
} from "../notice/changesNotice";

const N: ChangesNotice = {
    version: "361-1", lang: "en", groups: ["A"],
    dates: { notice: "2027-01-06T18:30:00.000Z", day0: "2027-02-05T18:30:00.000Z", day30: "2027-03-07T18:30:00.000Z" },
    card: { title: "What's changing at Imotara", lead: "lead", free: "free", mine: "mine", see: "See what changes", got: "Got it" },
    page: { title: "t", hello: "Hello,", intro: "i", sections: [{ head: "h", lines: ["a"], list: true }, { head: "For you", lines: ["m"], mine: true }],
        links: [{ label: "Terms", href: "https://www.imotara.com/terms" }, { label: "Refund Policy", href: "https://www.imotara.com/refunds" }],
        contact: "c", thanks: "Thank you", sign: "Imotara" },
    menu: "What's changing",
};
const src = (...p: string[]) => readFileSync(join(__dirname, "..", ...p), "utf8");

describe("the website's answer", () => {
    it("show:false, errors and odd shapes ⇒ no notice", () => {
        expect(parseNotice({ ok: true, show: false })).toBeNull();
        expect(parseNotice(null)).toBeNull();
        expect(parseNotice({ ok: true, show: true, notice: { version: "x" } })).toBeNull();
        expect(parseNotice({ ok: true, show: true, notice: { ...N, menu: "" } })).toBeNull();
        expect(parseNotice({ ok: true, show: true, notice: N })).toEqual(N);
    });
    it("asks with language, time zone and app version; preview only when asked", () => {
        expect(noticeUrlPath("bn", "Europe/Berlin", "1.8.2+182")).toBe("/api/notice/changes?lang=bn&tz=Europe%2FBerlin&app=1.8.2%2B182");
        expect(noticeUrlPath("en", "Asia/Kolkata", "1.8.2", true)).toMatch(/&preview=1$/);
    });
    it("sends the account's token; offline ⇒ null, never a throw", async () => {
        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, show: true, notice: N }) });
        expect(await fetchChangesNotice({ bearer: "tok", lang: "en", tz: "Asia/Kolkata", app: "1.8.2" })).toEqual(N);
        expect(mockFetch.mock.calls[0][1]).toEqual({ headers: { Authorization: "Bearer tok" } });
        mockFetch.mockRejectedValueOnce(new Error("offline"));
        expect(await fetchChangesNotice({ bearer: null, lang: "en", tz: "Asia/Kolkata", app: "1.8.2" })).toBeNull();
        mockFetch.mockResolvedValueOnce({ ok: false, json: async () => ({}) });
        expect(await fetchChangesNotice({ bearer: null, lang: "en", tz: "Asia/Kolkata", app: "1.8.2" })).toBeNull();
    });
});

describe("card, seen, open", () => {
    it("card only until seen or until the person sends something after it appeared", () => {
        expect(showChangesCard({ notice: N, seen: false, shownAt: 1000, lastUserAt: 900 })).toBe(true); // old messages (even loaded later)
        expect(showChangesCard({ notice: N, seen: true, shownAt: 1000, lastUserAt: 0 })).toBe(false);
        expect(showChangesCard({ notice: N, seen: false, shownAt: 1000, lastUserAt: 1001 })).toBe(false);
        expect(showChangesCard({ notice: null, seen: false, shownAt: 1000, lastUserAt: 0 })).toBe(false);
        expect(showChangesCard({ notice: N, seen: false, shownAt: null, lastUserAt: 0 })).toBe(false);
    });
    it("seen is per notice version, same key as the website", async () => {
        expect(noticeSeenKey("361-1")).toBe("imotara.notice.361-1.seen");
        expect(await noticeSeen("361-1")).toBe(false);
        markNoticeSeen("361-1");
        await Promise.resolve();
        expect(await noticeSeen("361-1")).toBe(true);
    });
    it("opening needs a notice; opening marks it seen", async () => {
        const opened = jest.fn();
        const off = subscribeOpenChangesNotice(opened);
        setChangesNotice(null);
        expect(openChangesNotice()).toBe(false);
        setChangesNotice({ ...N, version: "361-2" });
        expect(getChangesNotice()?.version).toBe("361-2");
        expect(openChangesNotice()).toBe(true);
        expect(opened).toHaveBeenCalledTimes(1);
        await Promise.resolve();
        expect(await noticeSeen("361-2")).toBe(true);
        off();
        setChangesNotice(null);
    });
});

describe("wiring (phone, tablet, TV)", () => {
    const chat = src("screens", "ChatScreen.tsx");
    it("chat asks once per account/language, with the guest token only if one exists (never makes a guest)", () => {
        expect(chat).toMatch(/fetchChangesNotice\(\{ bearer, lang: noticeLang, tz, app: APP_VERSION, preview: __DEV__ \}\)/);
        expect(chat).toMatch(/\}, \[accessToken, anonymousAccessToken, noticeLang\]\);/);
        const block = chat.slice(chat.indexOf("#361 step 32 (owner 01 Jan 2027, card design A): the 30-day"), chat.indexOf("const dismissChanges"));
        expect(block).not.toMatch(/ensureGuestToken/);
    });
    it("card A sits above the message list; on TV it is compact and the remote starts on 'See'", () => {
        const card = chat.indexOf('testID="changes-notice-card"');
        expect(card).toBeGreaterThan(0);
        expect(card).toBeLessThan(chat.indexOf("ref={scrollViewRef}"));
        const cardBlock = chat.slice(card, chat.indexOf('testID="changes-notice-got"'));
        expect(cardBlock).toMatch(/testID="changes-notice-see" accessibilityRole="button" hasTVPreferredFocus=\{tv\}/);
        expect(cardBlock).toMatch(/\{!tv \? <Text[^\n]*\{c\.free\}/);
    });
    it("one card at a time: 'welcome back' waits while the notice card shows", () => {
        expect(chat).toMatch(/\{chatCard === "welcomeBack" && welcomeBack && !changesCardOn && \(\(\) => \{/);
    });
    it("menu rows only while the notice is on, first in Help & safety", () => {
        for (const f of [src("navigation", "TopSwitchBar.tsx"), src("components", "tv", "TvMenuPanel.tsx")]) {
            expect(f).toMatch(/const noticeLabel = useChangesNoticeMenu\(\);/);
            expect(f).toMatch(/\{noticeLabel \? \(/);
            const head = f.indexOf("(m.helpSafety)}");
            const row = f.indexOf("whats-changing");
            expect(row).toBeGreaterThan(head);
            expect(row).toBeLessThan(f.indexOf("crisis-protocol\"", head));
        }
    });
    it("full notice is native, mounted once, under the TV page viewer; TV never links what it can't show", () => {
        const app = src("..", "App.tsx");
        expect(app.indexOf("<ChangesNoticeModal />")).toBeGreaterThan(0);
        expect(app.indexOf("<ChangesNoticeModal />")).toBeLessThan(app.indexOf("<TvPageHost />"));
        const modal = src("notice", "ChangesNoticeModal.tsx");
        expect(modal).toMatch(/const links = tv \? n\.page\.links\.filter\(\(l\) => isTvViewablePage\(l\.href\)\) : n\.page\.links;/);
        expect(modal).not.toMatch(/WebView|openBrowserAsync|Linking\.openURL/);
    });
    it("no 'AI' / bot words in the app-side notice code users read", () => {
        const modal = src("notice", "ChangesNoticeModal.tsx");
        expect(modal).not.toMatch(/\b(AI|chatbot|bot)\b/);
    });
});
