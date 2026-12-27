// #214 (owner, 29 Nov 2026): the app part — ① welcome line, ② rotating tip, ④ one-time feeling
// hint (calm/happy only). Same wording and rules as the website (imotaraapp, same file names).
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import {
  DIFFERENT,
  DIFFERENT_TIP_COUNT,
  getDifferentStrings,
  pickDifferentTip,
  shouldShowFeelingHint,
} from "../lib/imotara/imotaraDifferentStrings";
import { CONSENT_COPY_BY_LANG } from "../lib/legal/consentCopy";
import { FUNNEL_STEPS } from "../lib/analytics/visitTally";
import { keepTransientCards } from "../lib/chat/keepTransientCards";

const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
const PAGE = read("screens/ChatScreen.tsx");
const GATE = read("components/legal/ConsentGate.tsx");
const WEB = join(__dirname, "../../../imotaraapp/src/lib/imotara/imotaraDifferentStrings.ts");

describe("#214 the words", () => {
  it("same 22 languages as the welcome screen, every field filled, six different tips", () => {
    expect(Object.keys(DIFFERENT).sort()).toEqual(Object.keys(CONSENT_COPY_BY_LANG).sort());
    for (const [k, d] of Object.entries(DIFFERENT)) {
      expect([k, d.tips.length]).toEqual([k, DIFFERENT_TIP_COUNT]);
      expect(new Set(d.tips).size).toBe(DIFFERENT_TIP_COUNT);
      for (const line of [d.welcome, d.tipTitle, d.hint, d.close, ...d.tips]) expect([k, line.trim().length > 1]).toEqual([k, true]);
    }
  });
  it("English exactly as the owner approved", () => {
    expect(DIFFERENT.en.welcome).toBe("Your private companion. Imotara is made for how you feel: it notices emotions, puts your safety first, and talks with you in your language.");
    expect(DIFFERENT.en.hint).toBe("Imotara noticed how you're feeling, not just your words. A general Q&A app would only answer the words.");
  });
  it("⛔ no 'AI', no other product's name — in any language", () => {
    const banned = /\bAI\b|ChatGPT|Gemini|Claude|OpenAI|\bGPT|Copilot|Siri|Alexa|এআই|एआई|ذكاء اصطناعي|人工智能|人工知能|KI\b|\bIA\b|ИИ|בינה מלאכותית|kecerdasan buatan/;
    for (const [k, d] of Object.entries(DIFFERENT))
      for (const line of [d.welcome, d.tipTitle, d.hint, ...d.tips]) expect([k, banned.test(line)]).toEqual([k, false]);
  });
  (existsSync(WEB) ? it : it.skip)("the app's copy is IDENTICAL to the website's (only the header line differs)", () => {
    const body = (s: string) => s.split("\n").slice(1).join("\n");
    expect(body(read("lib/imotara/imotaraDifferentStrings.ts"))).toBe(body(readFileSync(WEB, "utf8")));
  });
  it("fallbacks", () => {
    expect(getDifferentStrings("auto")).toBe(DIFFERENT.en);
    expect(getDifferentStrings("bn-IN")).toBe(DIFFERENT.bn);
  });
});

describe("#214 rules (shared with the web)", () => {
  it("tip: never on the first day, once a day", () => {
    expect(pickDifferentTip({ first: "2026-12-01", last: "", shown: 0 }, "2026-12-01")).toBeNull();
    expect(pickDifferentTip({ first: "2026-12-01", last: "", shown: 0 }, "2026-12-02")).toBe(0);
  });
  it("hint: the app's emotion buckets — 'joy' yes; sad / stressed / angry / confused / neutral no", () => {
    const base = { seen: false, crisisInThread: false, otherCardShowing: false, userMessageCount: 2 };
    expect(shouldShowFeelingHint({ ...base, emotion: "joy" })).toBe(true);
    for (const e of ["sad", "stressed", "angry", "confused", "neutral", undefined])
      expect([e, shouldShowFeelingHint({ ...base, emotion: e })]).toEqual([e, false]);
    expect(shouldShowFeelingHint({ ...base, emotion: "joy", crisisInThread: true })).toBe(false);
  });
});

describe("#214 wiring", () => {
  it("① on the welcome screen right after the warm line, the software line still there", () => {
    const warm = GATE.indexOf("{copy.warm}");
    const diff = GATE.indexOf("{different.welcome}");
    expect(diff).toBeGreaterThan(warm);
    expect(diff).toBeLessThan(GATE.indexOf("{copy.body}"));
    expect(GATE).toContain("{copy.software}");
  });
  it("② one card at a time, never with a crisis, counted only after 1.5 s on screen", () => {
    // owner 18 Dec 2026 (A–G): it now waits behind the 🔔 with the other tips — still never with a crisis
    expect(PAGE).toContain("const differentTipVisible = differentTip !== null && !differentTipClosed && !differentTipCrisis;");
    expect(PAGE).toContain('["differentTip", bell_differentTip, true],');
    const rec = PAGE.slice(PAGE.indexOf("if (!differentTipVisible || differentTipRecordedRef.current) return;"), PAGE.indexOf("}, [differentTipVisible]);"));
    expect(rec).toContain("}, 1500);");
    expect(rec).toContain("return () => clearTimeout(timer);");
    expect(rec).toContain('tallyFunnel("different_tip_shown")');
    expect(PAGE).toContain('tallyFunnel("different_tip_close")');
  });
  it("⚠️ the tip's state lines did not swallow the next declaration (29 Nov)", () => {
    expect(PAGE).toMatch(/exhaustive-deps\n {2}const \[showUpgradeSheet, setShowUpgradeSheet\]/);
  });
  it("④ only when no other card was added this turn, never hands-free, crisis checked", () => {
    const eff = PAGE.slice(PAGE.indexOf("#214 ④ (owner"), PAGE.indexOf("never let the hint get in the way"));
    expect(eff).toContain("if (trailing.length === 0 && !handsfreeRef.current && !feelingHintRef.current)");
    expect(eff).toContain("emotion: finalEmotion ?? userEmotion,");
    expect(eff).toContain("crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0)");
    expect(eff).toContain('tallyFunnel("feeling_hint_shown")');
    // it comes AFTER the invite and the exit question, so it can never take their turn
    expect(PAGE.indexOf("#214 ④ (owner")).toBeGreaterThan(PAGE.indexOf("💬 #191 (owner"));
  });
  it("④ survives the chat being rebuilt from history (11 Nov trap)", () => {
    const prev = [{ id: "a", timestamp: 1 }, { id: "h", timestamp: 2, isFeelingHint: true }];
    expect(keepTransientCards(prev, [{ id: "a", timestamp: 1 }], true).map((m) => m.id)).toEqual(["a", "h"]);
  });
  it("after a reply the list stays pinned while it grows (the hint ended behind the chips, 29 Nov)", () => {
    const at = PAGE.indexOf("appendOnce(prev, [...extraMessages, botMessage, ...trailing])");
    const after = PAGE.slice(at, at + 900);
    expect(after).toContain("pinToBottomUntilRef.current = Date.now() + PIN_TO_BOTTOM_MS;");
    expect(PAGE).toMatch(/onScrollBeginDrag=\{\(\) => \{[\s\S]{0,200}pinToBottomUntilRef\.current = 0;/);
  });
  it("counted with the website's numbers", () => {
    expect(FUNNEL_STEPS).toMatchObject({ different_tip_shown: 38, different_tip_close: 39, feeling_hint_shown: 40 });
  });
});
