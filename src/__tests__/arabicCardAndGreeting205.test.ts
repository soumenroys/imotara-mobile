// #205 (29 Nov 2026, iPhone simulator, Arabic chosen): (1) the serious crisis card showed "Emergency" in English
// beside 112 inside an otherwise Arabic card; (2) the first-screen Arabic greeting wrapped onto a LEFT-aligned line.
import fs from "fs";
import path from "path";
import { emergencyLabel } from "../lib/safety/emergencyLabel";
import { textIsRtl } from "../lib/lang/rtlLangs";
import { WARM_WELCOME } from "../lib/welcome/warmWelcome";

const SRC = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");

describe("#205 the crisis card's emergency line is in the card's language", () => {
  it("the card uses emergencyLabel(lang), not the resource's English label", () => {
    expect(SRC).toContain("if (resources.emergency) lines.push({ label: emergencyLabel(lang), number: resources.emergency.contact });");
    expect(SRC).not.toContain("lines.push({ label: resources.emergency.label");
  });
  it.each([["ar", "الطوارئ"], ["he", "חירום"], ["ur", "ہنگامی سروس"], ["bn", "জরুরি পরিষেবা"], ["en", "Emergency"]])(
    "%s ⇒ %s", (l, w) => expect(emergencyLabel(l)).toBe(w));
});

describe("#205 a right-to-left greeting is right-aligned", () => {
  it("the greeting text gets the same rtl rule as the message bubbles", () => {
    const i = SRC.indexOf("const greet = warmWelcomeText(");
    expect(i).toBeGreaterThan(0);
    expect(SRC.slice(i, i + 400)).toContain('textIsRtl(greet) ? { textAlign: "right", writingDirection: "rtl" } : null');
  });
  it.each(["ar", "he", "ur"])("%s greeting reads as right-to-left", (l) => {
    const w = (WARM_WELCOME as Record<string, { hello: string }>)[l];
    expect(w).toBeTruthy();
    expect(textIsRtl(w.hello)).toBe(true);
  });
});
