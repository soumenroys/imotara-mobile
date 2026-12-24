// #325: app questions on TV use a dialog whose main button holds the remote's focus; phones keep the system dialog.
import fs from "fs";
import path from "path";
import { Alert, Platform } from "react-native";

const SRC = path.join(__dirname, "..");
function walk(d: string, out: string[] = []): string[] {
    for (const f of fs.readdirSync(d)) {
        const p = path.join(d, f);
        if (fs.statSync(p).isDirectory()) { if (f !== "__tests__") walk(p, out); }
        else if (/\.(tsx?|jsx?)$/.test(f)) out.push(p);
    }
    return out;
}

describe("appAlert", () => {
    afterEach(() => { jest.restoreAllMocks(); jest.resetModules(); });

    it("phones/tablets: exactly the system dialog, same arguments", () => {
        const spy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
        const { appAlert } = require("../lib/tv/appAlert");
        const buttons = [{ text: "Stay", style: "cancel" }, { text: "End", style: "destructive", onPress: jest.fn() }];
        const opts = { cancelable: true };
        appAlert("End this conversation?", "It ends for both of you.", buttons, opts);
        expect(spy).toHaveBeenCalledWith("End this conversation?", "It ends for both of you.", buttons, opts);
    });

    it("TV: goes to the TV host (not the system dialog); waits if the host is not mounted yet", () => {
        const spy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
        const orig = Platform.isTV;
        Object.defineProperty(Platform, "isTV", { value: true, configurable: true });
        try {
            const m = require("../lib/tv/appAlert");
            m.appAlert("Voice input", "Microphone permission is needed.");
            const seen: any[] = [];
            const off = m.subscribeTvAlerts((a: any) => seen.push(a));
            expect(seen).toHaveLength(1);
            expect(seen[0].title).toBe("Voice input");
            expect(seen[0].buttons).toEqual([{ text: "OK" }]);
            m.appAlert("Again", undefined, [{ text: "No", style: "cancel" }, { text: "Yes" }]);
            expect(seen).toHaveLength(2);
            off();
            expect(spy).not.toHaveBeenCalled();
        } finally { Object.defineProperty(Platform, "isTV", { value: orig, configurable: true }); }
    });

    it("focus goes to the main button (last non-cancel); Back = cancel, or the lone notice button, else ignored", () => {
        const { mainButtonIndex, backButtonIndex } = require("../lib/tv/appAlert");
        const q = [{ text: "Stay", style: "cancel" }, { text: "End", style: "destructive" }];
        expect(mainButtonIndex(q)).toBe(1);
        expect(backButtonIndex(q)).toBe(0);
        expect(mainButtonIndex([{ text: "End" }, { text: "Cancel", style: "cancel" }])).toBe(0);
        expect(mainButtonIndex([{ text: "OK" }])).toBe(0);
        expect(backButtonIndex([{ text: "OK" }])).toBe(0);
        expect(backButtonIndex([{ text: "A" }, { text: "B" }])).toBeNull();
    });

    it("a destructive main button never holds the first focus when there is a Cancel", () => {
        const { focusButtonIndex } = require("../lib/tv/appAlert");
        expect(focusButtonIndex([{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive" }])).toBe(0);
        expect(focusButtonIndex([{ text: "Not now", style: "cancel" }, { text: "Open" }])).toBe(1);
        expect(focusButtonIndex([{ text: "Delete", style: "destructive" }])).toBe(0);
    });
});

describe("guard: no raw system dialog reaches the TV", () => {
    it("only appAlert itself (and Family, which has its own TV dialog) calls Alert.alert", () => {
        const allowed = new Set(["lib/tv/appAlert.ts", "screens/connect/family/FamilyModal.tsx"]);
        const bad = walk(SRC).filter((p) => /\bAlert\.alert\(/.test(fs.readFileSync(p, "utf8")))
            .map((p) => path.relative(SRC, p).split(path.sep).join("/")).filter((r) => !allowed.has(r));
        expect(bad).toEqual([]);
    });
    it("the TV host is mounted in the app, TV only", () => {
        const app = fs.readFileSync(path.join(SRC, "..", "App.tsx"), "utf8");
        expect(app).toMatch(/Platform\.isTV \? <TvAlertHost \/> : null/);
    });
    it("the host gives the main button the remote's focus and handles Back", () => {
        const h = fs.readFileSync(path.join(SRC, "components/tv/TvAlertHost.tsx"), "utf8");
        expect(h).toMatch(/hasTVPreferredFocus=\{i === first\}/);
        expect(h).toMatch(/onRequestClose=\{onBack\}/);
    });
});
