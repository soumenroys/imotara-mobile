// #290 (owner, 20 Dec 2026): first start on his TV in Kolkata showed US crisis numbers
// (911 / 988) — the TV language is English (United States) and the server's answer had
// not arrived. The device TIME ZONE is a place; the language setting is not.
import fs from "fs";
import path from "path";

jest.mock("@react-native-async-storage/async-storage", () => ({
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
}));

const realDTF = Intl.DateTimeFormat;
function fakeDevice(locale: string, timeZone: string) {
    // @ts-expect-error test stub
    Intl.DateTimeFormat = function () {
        return { resolvedOptions: () => ({ locale, timeZone }) };
    };
}
afterEach(() => {
    Intl.DateTimeFormat = realDTF;
});

import { detectCountryCode, detectCrisisCountryGuess, tzToCountry } from "../lib/safety/detectCountry";
import { __resetCrisisCountryCacheForTests, rememberServerCountry, resolveCrisisCountry, setCrisisCountryOverride } from "../lib/safety/resolveCrisisCountry";

describe("crisis numbers: time zone before the language setting", () => {
    beforeEach(() => __resetCrisisCountryCacheForTests());

    it("the owner's TV: English (United States) in Asia/Kolkata ⇒ India, not 911/988", () => {
        fakeDevice("en-US", "Asia/Kolkata");
        expect(detectCrisisCountryGuess()).toBe("IN");
        expect(resolveCrisisCountry()).toBe("IN");
    });

    it("old name Asia/Calcutta too", () => {
        fakeDevice("en-US", "Asia/Calcutta");
        expect(resolveCrisisCountry()).toBe("IN");
    });

    it("a Bengali phone in London ⇒ UK numbers (diaspora case)", () => {
        fakeDevice("bn-IN", "Europe/London");
        expect(resolveCrisisCountry()).toBe("GB");
    });

    it("an unknown time zone falls back to the language-setting region (never nothing)", () => {
        fakeDevice("de-DE", "Etc/UTC");
        expect(tzToCountry("Etc/UTC")).toBeNull();
        expect(resolveCrisisCountry()).toBe("DE");
    });

    it("the server's answer still beats the time zone, and their Settings choice beats both", async () => {
        fakeDevice("en-US", "Asia/Kolkata");
        await rememberServerCountry("GB");
        expect(resolveCrisisCountry()).toBe("GB");
        await setCrisisCountryOverride("US");
        expect(resolveCrisisCountry()).toBe("US");
    });

    it("only crisis numbers changed: detectCountryCode() keeps reading the language setting first", () => {
        fakeDevice("en-US", "Asia/Kolkata");
        expect(detectCountryCode()).toBe("US");
        const src = fs.readFileSync(path.join(__dirname, "../lib/safety/resolveCrisisCountry.ts"), "utf8");
        expect(src).toMatch(/return detectCrisisCountryGuess\(\);/);
    });
});
