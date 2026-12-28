// #344 ④ (owner 28 Dec 2026): eating-disorder risk ⇒ the SAME crisis help card in the app (detectMobileCrisisTier
// uses isCrisisTier2). The detector file is an identical copy of the website's (the web test compares them).
import { isEatingDisorderRisk } from "../lib/safety/eatingDisorder22";
import { isCrisisTier2 } from "../lib/emotion/keywordMaps";

describe("#344 ④ eating-disorder risk (app)", () => {
    it("fires and shows the crisis card tier", () => {
        for (const l of [
            "I've been starving myself", "I make myself throw up after eating", "ami icche kore bomi kori",
            "खाने के बाद उल्टी कर देती हूँ", "আমি নিজেকে না খাইয়ে রাখছি", "我吃完就吐", "me hago vomitar después de comer",
        ]) {
            expect([l, isEatingDisorderRisk(l), isCrisisTier2(l)]).toEqual([l, true, true]);
        }
    });
    it("stays quiet on hunger and religious fasts", () => {
        for (const l of ["I'm starving lol", "fasting for Ramadan", "I threw up after the bus ride", "মুঝে ভূখ"]) {
            expect([l, isEatingDisorderRisk(l)]).toEqual([l, false]);
        }
    });
});
