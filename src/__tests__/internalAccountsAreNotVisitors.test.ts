// #297 (owner 21 Dec 2026): the owner named the internal accounts (team + family). While one is signed
// in, the phone's anonymous visit tally sends nothing — the same rule as the website.
import * as fs from "fs";
import * as path from "path";

jest.mock("@react-native-async-storage/async-storage", () => {
    let store: Record<string, string> = {};
    return {
        __esModule: true,
        default: {
            getItem: jest.fn(async (k: string) => (k in store ? store[k] : null)),
            setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
            clear: () => { store = {}; },
        },
    };
});

describe("an internal account stops the phone's visit tally", () => {
    let fetchMock: jest.Mock;
    beforeEach(() => {
        jest.resetModules();
        fetchMock = jest.fn(() => Promise.resolve({ ok: true }));
        (global as any).fetch = fetchMock;
    });

    it("only the server-set flag counts", () => {
        const { isInternalAccount } = require("../lib/analytics/visitTally");
        expect(isInternalAccount({ app_metadata: { imotara_internal: true } })).toBe(true);
        expect(isInternalAccount({ app_metadata: { imotara_internal: "true" } })).toBe(false);
        expect(isInternalAccount({ app_metadata: { provider: "google" } })).toBe(false);
        expect(isInternalAccount(null)).toBe(false);
    });

    it("a visitor's counts are sent; after an internal account signs in, nothing is", () => {
        const t = require("../lib/analytics/visitTally");
        t.sendEvents([{ kind: "visit_age", bucket: 0, delta: 1 }]);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        t.noteSignedInUser({ app_metadata: { provider: "google" } });
        t.sendEvents([{ kind: "visit_age", bucket: 0, delta: 1 }]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        t.noteSignedInUser({ app_metadata: { imotara_internal: true } });
        expect(t.isInternalDevice()).toBe(true);
        t.sendEvents([{ kind: "visit_age", bucket: 0, delta: 1 }]);
        t.sendEvents([{ kind: "funnel", bucket: 47, delta: 1 }]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        // signing out does not unmark the phone
        t.noteSignedInUser(null);
        t.sendEvents([{ kind: "visit_age", bucket: 0, delta: 1 }]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("the sign-in code reports every session to the tally, and no email is in the app", () => {
        const auth = fs.readFileSync(path.join(__dirname, "../auth/AuthContext.tsx"), "utf8");
        expect(auth).toMatch(/noteSignedInUser\(s\?\.user\)/);
        const tally = fs.readFileSync(path.join(__dirname, "../lib/analytics/visitTally.ts"), "utf8");
        expect(tally).not.toMatch(/@[a-z0-9.-]+\.(com|in|org)/i);
    });
});
