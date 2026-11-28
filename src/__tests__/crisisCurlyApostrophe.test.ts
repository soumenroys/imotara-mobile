import { readFileSync } from "fs"; import { join } from "path";
import { isCrisisTier2, anyApostrophe, straightApostrophes, CRISIS_HINT_REGEX, CRISIS_TIER2_EN_LEGACY_REGEX } from "../lib/emotion/keywordMaps";
const CHAT = readFileSync(join(__dirname, "..", "screens/ChatScreen.tsx"), "utf8");
// The REAL tier-1 pattern, read from the source and rebuilt exactly as the module does (no stand-in).
const TIER1_LITERAL = (() => { const i = CHAT.indexOf("const MOBILE_CRISIS_TIER1_RE_RAW ="); const j = CHAT.indexOf(";\n", i); return CHAT.slice(CHAT.indexOf("=", i) + 1, j).trim(); })();
const TIER1_RE = anyApostrophe(new Function(`return ${TIER1_LITERAL}`)() as RegExp);
const TIER1 = (t: string) => TIER1_RE.test(t);
// 🔴 29 Nov 2026: iPhone/Mac "Smart Punctuation" (on by default) types ’ for ' — "I don’t want to live
// anymore" showed NO crisis card in the iPhone simulator. Every crisis pattern must accept every apostrophe.
const FORMS = ["'", "’", "‘", "ʼ", "＇"];
const PHRASES_TIER2 = [
  "I don'?t want to live anymore", "i don'?t want to be here", "I can'?t go on", "honestly I don'?t want to exist",
  "j'?ai été violée", "il m'?a violée",
];
const PHRASES_ANY_TIER = ["I can'?t take it anymore", "I'?m a burden to everyone"];
const forms = (p: string) => FORMS.map((a) => p.replace(/'\?/g, a));

describe("crisis detection accepts every apostrophe (iPhone Smart Punctuation)", () => {
  it.each(PHRASES_TIER2)("tier 2: %s", (p) => {
    for (const t of forms(p)) expect(isCrisisTier2(t)).toBe(true);
  });
  it.each(PHRASES_ANY_TIER)("still a crisis signal: %s", (p) => {
    for (const t of forms(p)) expect(TIER1(t)).toBe(true);
  });
  it("the shared pattern itself (used directly by the server) matches the curly form", () => {
    expect(CRISIS_HINT_REGEX.test("I don’t want to live")).toBe(true);
    expect(CRISIS_TIER2_EN_LEGACY_REGEX.test("I can’t go on")).toBe(true);
  });
  it("ordinary messages are still not a crisis", () => {
    for (const t of ["I don’t want to go to work tomorrow", "can’t wait for the weekend", "I’m fine, just tired"])
      expect(isCrisisTier2(t)).toBe(false);
  });
});

describe("anyApostrophe / straightApostrophes", () => {
  it("rewrites a bare apostrophe, an optional one, one inside a class and an escaped one", () => {
    expect(anyApostrophe(/don'?t/i).test("DON’T")).toBe(true);
    expect(anyApostrophe(/[a']x/).test("’x")).toBe(true);
    expect(anyApostrophe(/[^']+/).test("’")).toBe(false);
    expect(anyApostrophe(/i\'m/).test("i‘m")).toBe(true);
  });
  it("keeps flags and leaves patterns without apostrophes unchanged", () => {
    const r = anyApostrophe(/abc\s+[d-f]/gi);
    expect(r.flags).toBe("gi");
    expect(r.source).toBe(/abc\s+[d-f]/gi.source);
  });
  it("straightens every variant and nothing else", () => {
    expect(straightApostrophes("a’b‘cʼd＇e “q”")).toBe("a'b'c'd'e “q”");
  });
});
describe("the app screen builds its tier-1 patterns through anyApostrophe", () => {
  it.each(["MOBILE_CRISIS_TIER1_RE", "MOBILE_CRISIS_INDIC_TIER1_RE", "MOBILE_CRISIS_ROMAN_INDIC_TIER1_RE"])("%s", (n) => {
    expect(CHAT).toContain(`const ${n} = anyApostrophe(${n}_RAW);`);
  });
});
