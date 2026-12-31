// #344 (owner 28 Dec 2026, mock-up A; Washington ESHB 2225 from 1 Jan 2027): a quiet grey line in the
// chat — "ⓘ Just so you know: Imotara isn't a person. …" (option B, 29 Dec) (or the person's own name for their companion) — at the start of each visit and again after
// 3 hours of continued chat (1 hour if the person said 13–17). Phone, tablet and TV share ChatScreen.
import fs from "fs";
import path from "path";
import { CONSENT_COPY_BY_LANG } from "../lib/legal/consentCopy";
import { SOFTWARE_NOTICE_BY_LANG, softwareNoticeBefore, isMinorAgeRange } from "../lib/legal/softwareNotice";

const MIN = 60 * 1000;
const CHAT = fs.readFileSync(path.join(__dirname, "..", "screens", "ChatScreen.tsx"), "utf8");

describe("#344 software line in the app's chat", () => {
    it("22 languages, same set as the welcome screen, no 'AI'/'bot'", () => {
        expect(Object.keys(SOFTWARE_NOTICE_BY_LANG).sort()).toEqual(Object.keys(CONSENT_COPY_BY_LANG).sort());
        for (const [k, v] of Object.entries(SOFTWARE_NOTICE_BY_LANG)) expect([k, /\bAI\b|bot/i.test(v)]).toEqual([k, false]);
    });

    it("every 3 h for adults, every hour for 13–17", () => {
        const steady = Array.from({ length: 25 }, (_, i) => i * 10 * MIN);
        expect([...softwareNoticeBefore(steady, false)]).toEqual([0, 18]);
        expect([...softwareNoticeBefore(steady, true)]).toEqual([0, 6, 12, 18, 24]);
        // #370 (owner 31 Dec 2026, "Minimum"): only the latest visit carries the line
        expect([...softwareNoticeBefore([0, 2 * 3600_000, 5 * 3600_000], false)]).toEqual([2]);
        expect(isMinorAgeRange("13_17")).toBe(true);
        expect(isMinorAgeRange("prefer_not")).toBe(false);
    });

    it("ChatScreen draws it above the marked rows, using the person's age range", () => {
        expect(CHAT).toContain("softwareNoticeBefore(listMessages.map((m) => m.timestamp), softwareNoticeMinor)");
        expect(CHAT).toContain("isMinorAgeRange(toneContext?.user?.ageTone ?? toneContext?.user?.ageRange)");
        expect(CHAT).toContain("softwareNoticeAt.has(index) && row ? <View>{renderSoftwareNotice()}{row}</View>");
        expect(CHAT).toContain('testID="software-notice"');
        expect(CHAT).toContain("softwareNoticeText(softwareNoticeLang, effectiveCompanionName)");
    });
});
