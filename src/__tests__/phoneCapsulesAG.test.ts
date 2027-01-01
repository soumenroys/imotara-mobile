/**
 * 🔑 Owner 18 Dec 2026 ("এবার অ্যাপে একই কাজ করো"): the app gets the same A–G as the phone website —
 * one card in the chat (welcome back › check-in invite › survey), none on day one, folded away while
 * writing and done once sent; the two English greetings gone; everything else behind a 🔔; every ⋮
 * offers Hide for now · Hide forever · Cancel in the person's language. ⛔ The crisis card is never a capsule.
 */
import { readFileSync } from "fs";
import { join } from "path";

const store: Record<string, string> = {};
jest.mock("@react-native-async-storage/async-storage", () => ({
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
}));

import {
    CAPSULE_OFF_KEY, isPastFirstDay, parseCapsulesOff, phoneChatCard, phoneVisibleMessages, readCapsulesOff, writeCapsuleOff,
} from "../lib/welcome/phoneCapsules";

const chat = readFileSync(join(__dirname, "..", "screens", "ChatScreen.tsx"), "utf8");
const disc = readFileSync(join(__dirname, "..", "components", "chat", "DiscoveryCard.tsx"), "utf8");

describe("the rules (same as the website)", () => {
    it("C — day one is not past the first day; unknown first day = first day", () => {
        expect(isPastFirstDay(null, "2026-12-18")).toBe(false);
        expect(isPastFirstDay("2026-12-18", "2026-12-18")).toBe(false);
        expect(isPastFirstDay("2026-12-17", "2026-12-18")).toBe(true);
    });
    it("A — welcome back › invite › survey; B — none while writing", () => {
        const all = { welcomeBack: true, invite: true, exitQuestion: true, drafting: false };
        expect(phoneChatCard(all)).toBe("welcomeBack");
        expect(phoneChatCard({ ...all, welcomeBack: false })).toBe("checkinInvite");
        expect(phoneChatCard({ ...all, welcomeBack: false, invite: false })).toBe("exitQuestion");
        expect(phoneChatCard({ ...all, drafting: true })).toBeNull();
    });
    it("the list: extras out, the invite/survey only while they are the card", () => {
        const msgs = [{ id: "a" }, { id: "i", isCheckInInvite: true }, { id: "s", isShareLine: true }, { id: "f", isFeelingHint: true }, { id: "q", isExitQuestion: true }];
        expect(phoneVisibleMessages(msgs, "checkinInvite").map((m) => m.id)).toEqual(["a", "i"]);
        expect(phoneVisibleMessages(msgs, "welcomeBack").map((m) => m.id)).toEqual(["a"]);
        expect(phoneVisibleMessages(msgs, null).map((m) => m.id)).toEqual(["a"]);
        const plain: { id: string; isShareLine?: boolean }[] = [{ id: "a" }, { id: "b" }];
        expect(phoneVisibleMessages(plain, null)).toBe(plain); // no redraw for nothing
    });
    it("G — Hide forever is remembered, each name once; a broken value hides nothing", async () => {
        await writeCapsuleOff("discovery"); await writeCapsuleOff("discovery"); await writeCapsuleOff("openLoop");
        expect(await readCapsulesOff()).toEqual(["discovery", "openLoop"]);
        expect(store[CAPSULE_OFF_KEY]).toBe('["discovery","openLoop"]');
        expect(parseCapsulesOff("{oops")).toEqual([]);
    });
});

describe("the chat screen", () => {
    it("C — the invite and the survey are not offered on day one", () => {
        expect(chat).toMatch(/if \(!cloudQuotaHit && !inviteOfferedRef\.current && pastFirstDayRef\.current(?: && [^{]+)?\) \{/);
        expect(chat).toMatch(/!handsfreeRef\.current && !exitAskedRef\.current && pastFirstDayRef\.current\) \{/);
    });
    it("A · B — one card; the welcome card only as that card; invite/survey removed on send", () => {
        expect(chat).toMatch(/\{chatCard === "welcomeBack" && welcomeBack && (?:!changesCardOn && )?\(\(\) => \{/);
        expect(chat).toMatch(/welcomeBack: Boolean\(welcomeBack\) && pastFirstDay,/);
        expect(chat).toMatch(/data=\{listMessages\}/);
        expect(chat).toMatch(/void noteMessageSent\(\);\n[^\n]*\n\s*setMessages\(\(prev\) => \(prev\.some\(\(m\) => m\.isCheckInInvite \|\| m\.isExitQuestion\)/);
    });
    it("D — the two English greetings never take the banner place", () => {
        expect(chat).not.toMatch(/return "returnGreeting";/);
        expect(chat).not.toMatch(/return "sessionGreeting";/);
    });
    it("E — the tips wait behind the 🔔 (only shown when something is there), never in the chat", () => {
        for (const n of ["moodGlimpse", "trialCountdown", "openLoop", "unsentHint", "differentTip", "discovery"]) {
            expect(chat).toContain(`const bell_${n}: React.ReactNode = (`);
            expect(chat).toContain(`{/* ${n}: behind the 🔔`);
        }
        expect(chat).toMatch(/\{bellItems\.length > 0 && \(\s*<TouchableOpacity/);
        expect(chat).toContain('testID="capsule-bell-sheet"');
        expect(chat).toMatch(/\["shareLine", shareLineMsg \? renderShareLine\(shareLineMsg, true\) : null, true\]/);
    });
    it("F · G — tips, trial, loop, hint and the ⋮ menu in the person's language", () => {
        expect(chat).not.toMatch(/Last time you were exploring|days left in your free trial|Sounds like there's something you might want|text: "Dismiss forever"|appAlert\(label, "What would you like to do\?"/);
        expect(chat).toMatch(/appAlert\(capsuleUi\.menuAsk, undefined, buttons\)/);
        expect(disc).toMatch(/cs\.appTips\[cardId\]/);
        expect(chat).toMatch(/lang=\{chatSurface\}/);
    });
    it("⛔ crisis cards stay in the conversation", () => {
        expect(chat).toMatch(/dismissedCrisisCards/);
        expect(chat).not.toMatch(/bell_crisis/);
    });
});
