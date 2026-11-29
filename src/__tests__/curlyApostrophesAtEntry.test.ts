// #204 (29 Nov 2026): iPhone Smart Punctuation types ’ for ' — the app straightens ’ ‘ ʼ ＇ ONCE in handleSend,
// so every on-phone pattern (feelings, tone, offline replies — incl. the OFFLINE crisis reply's "can't go on")
// sees the plain form. The crisis card itself already accepted both (#201).
import { readFileSync } from "fs";
import { join } from "path";
import { straightApostrophes, isCrisisTier2 } from "../lib/emotion/keywordMaps";
import { FOREIGN_CRISIS_LATIN } from "../lib/safety/crisisLocalReply";

const CHAT = readFileSync(join(__dirname, "../screens/ChatScreen.tsx"), "utf8");

describe("#204 app: the miss is real, straightening at send closes it", () => {
  it("offline crisis reply: 'I can’t go on' was MISSED with ’ — found once straightened", () => {
    expect(FOREIGN_CRISIS_LATIN.test("I can’t go on")).toBe(false); // before
    expect(FOREIGN_CRISIS_LATIN.test(straightApostrophes("I can’t go on"))).toBe(true); // after
  });
  it("the crisis card already accepted both (#201) — unchanged", () => {
    expect(isCrisisTier2("I don’t want to live anymore")).toBe(true);
    expect(isCrisisTier2(straightApostrophes("I don’t want to live anymore"))).toBe(true);
  });
  it("only apostrophe forms change", () => {
    expect(straightApostrophes("I’m ‘fine’ ʼok＇")).toBe("I'm 'fine' 'ok'");
    for (const t of ["আমি খুব একা", "मैं अकेला हूँ", "אני בודד", "我很孤独", "“quoted”", ""]) expect(straightApostrophes(t)).toBe(t);
  });
  it("wired in handleSend — the one door every send uses (typed, chips, voice)", () => {
    expect(CHAT).toContain("const trimmed = straightApostrophes((overrideText ?? latestInputRef.current).trim());");
  });
});
