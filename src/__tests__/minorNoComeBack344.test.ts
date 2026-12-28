// #344 ⑤ (WA ESHB 2225, owner 28 Dec 2026): no come-back reminders, invitations or "we miss you" for anyone under 18.
import fs from "fs";
import path from "path";
import { isMinorAgeForReminders } from "../notifications/checkInReminder";

const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

describe("#344 ⑤ under 18: no come-back prompts (app)", () => {
    it("knows who is under 18", () => {
        expect(isMinorAgeForReminders("13_17")).toBe(true);
        expect(isMinorAgeForReminders("under_13")).toBe(true);
        expect(isMinorAgeForReminders("18_24")).toBe(false);
        expect(isMinorAgeForReminders(undefined)).toBe(false);
    });
    it("blocks the daily reminder and the 'we miss you' nudge, and cancels what is scheduled", () => {
        const src = read("notifications/checkInReminder.ts");
        expect(src).toMatch(/scheduleCheckInReminderWithReason\([\s\S]{0,200}?\{\s*\n\s*\/\/ #344[^\n]*\n\s*if \(await isReminderMinor\(\)\) return \{ ok: false/);
        expect(src).toMatch(/if \(!enabled\) return;\s*\n\s*\/\/ #344[^\n]*\n\s*if \(await isReminderMinor\(\)\) return;/);
        expect(src).toMatch(/if \(minor\) \{\s*\n\s*await cancelCheckInReminder\(\)[\s\S]{0,80}await cancelInactivityReminder\(\)/);
    });
    it("the chat keeps the flag in step, never offers the invite card, and Settings hides the reminder", () => {
        const chat = read("screens/ChatScreen.tsx");
        expect(chat).toMatch(/setReminderAgeRange\(toneContext\?\.user\?\.ageTone \?\? toneContext\?\.user\?\.ageRange\)/);
        expect(chat).toMatch(/pastFirstDayRef\.current && !isMinorAgeRange\(/);
        const settings = read("screens/SettingsScreen.tsx");
        expect(settings).toMatch(/\{!isMinorAgeForReminders\([^)]*\) && \(\s*\n\s*<View ref=\{itemRef\("checkin_reminder"\)\}/);
    });
});
