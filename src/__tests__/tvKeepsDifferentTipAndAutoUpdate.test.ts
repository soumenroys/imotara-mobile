// 🔑 OWNER 20 Dec 2026 (critical): the TV app keeps the phone's "why Imotara is different" (#214)
// and the automatic update (store "new version" notice + over-the-air update).
import fs from "fs";
import path from "path";

jest.mock("expo-updates", () => ({ isEnabled: false }));
import { shouldCheckTvUpdate, TV_UPDATE_CHECK_EVERY_MS } from "../hooks/useTvApplyUpdate";
import { TV_IDLE_CLEAR_MS } from "../hooks/useTvIdleClear";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const chat = read("screens/ChatScreen.tsx");
const voiceFirst = read("components/tv/TvVoiceFirst.tsx");
const banner = read("components/imotara/UpdateAvailableBanner.tsx");
const hook = read("hooks/useTvApplyUpdate.ts");
const consent = read("components/legal/ConsentGate.tsx");

describe("why Imotara is different — on TV too", () => {
    it("welcome-screen line ① is not hidden on TV", () => {
        expect(consent).toMatch(/getDifferentStrings/);
        expect(consent).not.toMatch(/isTV[^\n]{0,80}different/i);
    });
    it("the 🔔 (which holds the rotating tip ②) is never hidden on TV in the chat header", () => {
        expect(chat).toMatch(/\{bellItems\.length > 0 && \(/);
        expect(chat).not.toMatch(/!Platform\.isTV && bellItems/);
    });
    it("voice-first (Mode C) shows the 🔔 too, opening the same sheet, only while something waits", () => {
        expect(voiceFirst).toMatch(/bell\?: \{ label: string; onPress: \(\) => void \} \| null/);
        expect(voiceFirst).toMatch(/icon="notifications-outline" onPress=\{bell\.onPress\}/);
        expect(chat).toMatch(/bell=\{bellItems\.length > 0 \? \{ label: capsuleUi\.bellLabel, onPress: \(\) => setBellOpen\(true\) \} : null\}/);
    });
});

describe("store 'new version' notice — reachable by the remote", () => {
    it("the remote lands on Update at once (TV only)", () => {
        expect(banner).toMatch(/hasTVPreferredFocus=\{Platform\.isTV\}/);
    });
    it("phones keep their sizes (TV scale is 1 on phones)", () => {
        expect(banner).toMatch(/const tv = Platform\.isTV \? 1\.4 : 1;/);
    });
});

describe("over-the-air update applied on TV while nobody is using it", () => {
    const now = 10 * TV_UPDATE_CHECK_EVERY_MS;
    const base = { now, lastActivity: now - TV_IDLE_CLEAR_MS, lastCheck: now - TV_UPDATE_CHECK_EVERY_MS, busy: false, enabled: true };
    it("checks after 6 h when the TV has been quiet 2 min", () => {
        expect(shouldCheckTvUpdate(base)).toBe(true);
    });
    it("never while busy, never while someone is active, never more often than 6 h, never on phones", () => {
        expect(shouldCheckTvUpdate({ ...base, busy: true })).toBe(false);
        expect(shouldCheckTvUpdate({ ...base, lastActivity: now - 1000 })).toBe(false);
        expect(shouldCheckTvUpdate({ ...base, lastCheck: now - 1000 })).toBe(false);
        expect(shouldCheckTvUpdate({ ...base, enabled: false })).toBe(false);
    });
    it("restarts only if still quiet and on screen, and is wired TV-only", () => {
        expect(hook).toMatch(/if \(fetched\.isNew && quiet\(\) && AppState\.currentState === "active"\) \{\s*await Updates\.reloadAsync\(\);/);
        expect(chat).toMatch(/useTvApplyUpdate\(\{\s*enabled: Platform\.isTV,/);
    });
});
