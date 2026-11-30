// #205 (owner, 30 Nov 2026): the empty chat's heading + six starters in the person's language (22), and —
// because a tapped starter IS the first message — no starter may raise a crisis card on its own.
import fs from "fs";
import path from "path";
import { STARTERS, STARTER_EMOJI, startersFor } from "../lib/welcome/starters";
import { isCrisisTier2 } from "../lib/emotion/keywordMaps";
import { isSoftDistress22 } from "../lib/safety/softDistress22";
import { WARM_WELCOME } from "../lib/welcome/warmWelcome";

const SRC = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
const SCRIPT: Record<string, RegExp> = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, pa: /[਀-੿]/, gu: /[઀-૿]/, or: /[଀-୿]/,
  ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/, ur: /[؀-ۿ]/, ar: /[؀-ۿ]/,
  he: /[֐-׿]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/, ru: /[Ѐ-ӿ]/,
};

// The app's own tier-1 lists (not exported) — read from the screen so the check follows any change to them.
const quoted = (name: string) => {
  const i = SRC.indexOf(name);
  const block = SRC.slice(i, SRC.indexOf("].join", i));
  return [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};
const INDIC_TIER1 = quoted("MOBILE_CRISIS_INDIC_TIER1_RE_RAW = new RegExp(");
const EN_TIER1 = (() => {
  const i = SRC.indexOf("const MOBILE_CRISIS_TIER1_RE_RAW =");
  const line = SRC.slice(i, SRC.indexOf("\n", SRC.indexOf("\n", i) + 1));
  return new RegExp(line.slice(line.indexOf("/") , line.lastIndexOf("/i") + 1).replace(/^\/|\/$/g, ""), "i");
})();

describe("#205 starters in all 22 languages", () => {
  it("the same languages as the greeting", () => {
    expect(Object.keys(STARTERS).sort()).toEqual(Object.keys(WARM_WELCOME).sort());
    expect(Object.keys(STARTERS).length).toBe(22);
  });
  it.each(Object.keys(STARTERS))("%s: heading + 6 different starters, in its own script", (l) => {
    const s = STARTERS[l];
    expect(s.items.length).toBe(6);
    expect(new Set(s.items).size).toBe(6);
    for (const t of [s.heading, ...s.items]) expect([l, t.trim().length > 2]).toEqual([l, true]);
    if (SCRIPT[l]) for (const t of [s.heading, ...s.items]) expect([l, t, SCRIPT[l].test(t)]).toEqual([l, t, true]);
    if (l !== "en") for (let i = 0; i < 6; i++) expect([l, i, s.items[i] === STARTERS.en.items[i]]).toEqual([l, i, false]);
    for (const t of [s.heading, ...s.items]) expect([l, /\bAI\b|ChatGPT|Gemini/.test(t)]).toEqual([l, false]);
  });
  it("6 emoji for the 6 meanings; unknown language falls back to English", () => {
    expect(STARTER_EMOJI.length).toBe(6);
    expect(startersFor("xx").lang).toBe("en");
    expect(startersFor("pt-BR").lang).toBe("pt");
  });
});

describe("#205 ⛔ a starter never raises a crisis card by itself", () => {
  it("the lists were found (guard against a silent empty check)", () => {
    expect(INDIC_TIER1.length).toBeGreaterThan(15);
    expect(EN_TIER1.test("I feel hopeless")).toBe(true);
  });
  it.each(Object.entries(STARTERS).flatMap(([l, s]) => s.items.map((t) => [l, t])))("%s: %s", (_l, t) => {
    expect(isCrisisTier2(t)).toBe(false);
    expect(isSoftDistress22(t)).toBe(false);
    expect(EN_TIER1.test(t)).toBe(false);
    for (const w of INDIC_TIER1) expect([t, w, t.includes(w)]).toEqual([t, w, false]);
  });
});

describe("#205 wiring", () => {
  it("heading + starters come from startersFor(welcomeLang(...)); the English list is gone from the screen", () => {
    expect(SRC).toContain("{startersFor(welcomeLang(toneContext?.user?.preferredLang)).heading}");
    expect(SRC).toContain("startersFor(welcomeLang(toneContext?.user?.preferredLang)).items.map(");
    expect(SRC).not.toContain('{ emoji: "😔", label: "I\'m feeling low today" }');
    expect(SRC).not.toMatch(/>\s*Not sure where to begin\? Tap one:\s*</);
  });
  it("the Indian-languages row shows only beside the English starters", () => {
    expect(SRC).toContain('{startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang === "en" && (<>');
  });
});
