/**
 * #196 "Share Imotara" in the app (owner, 1 Dec 2026: ① ❤️ + ② thank-you, words as proposed, menu yes, next release).
 * Same words and rules as the website — this file proves the two copies cannot drift.
 */
import fs from "fs";
import path from "path";

jest.mock("react-native", () => ({
  Platform: { OS: "ios", select: (o: Record<string, unknown>) => o.ios ?? o.default },
  Share: { share: jest.fn(async () => ({ action: "sharedAction" })), dismissedAction: "dismissedAction" },
}));

import { SHARE_COPY, SHARE_URL, isThanks, shareCopy, shareImotara, shareMessage, shouldOfferShare } from "../lib/growth/shareImotara";
import { keepTransientCards } from "../lib/chat/keepTransientCards";
import { FUNNEL_STEPS } from "../lib/analytics/visitTally";

const WEB = path.join(__dirname, "..", "..", "..", "imotaraapp", "src", "lib", "growth", "shareImotara.ts");
const LANGS = ["en", "bn", "hi", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

describe("#196 words", () => {
  it("22 languages, every string filled", () => {
    for (const l of LANGS) for (const k of ["line", "button", "text", "copied", "menu"] as const) expect(SHARE_COPY[l][k].trim().length).toBeGreaterThan(0);
  });
  it("the friend's note is the approved English text with the link", () => {
    expect(shareMessage("en")).toBe(`Thought this might help: Imotara — a private, quiet place to talk about how you feel, in 22 languages. Free to try: ${SHARE_URL}`);
  });
  (fs.existsSync(WEB) ? it : it.skip)("words and rules are IDENTICAL to the website copy", () => {
    const strip = (src: string) => src.slice(src.indexOf("export const SHARE_LINE_KEY"), src.indexOf("/** Open the"));
    expect(strip(fs.readFileSync(path.join(__dirname, "..", "lib", "growth", "shareImotara.ts"), "utf8")))
      .toBe(strip(fs.readFileSync(WEB, "utf8")));
  });
  it("RTL for ar/he/ur", () => { for (const l of ["ar", "he", "ur"]) expect(shareCopy(l).dir).toBe("rtl"); });
});

describe("#196 thanks / rules", () => {
  it.each(["thank you", "ধন্যবাদ", "धन्यवाद", "شكرا", "спасибо", "谢谢", "ありがとう", "gracias", "terima kasih"])("thanks: %s", (t) => expect(isThanks(t)).toBe(true));
  it.each(["no thanks", "ty", "I feel empty", ""])("not thanks: %s", (t) => expect(isThanks(t)).toBe(false));
  const base = { lastShownDay: null, firstDay: "2026-11-20", today: "2026-12-01", crisisInThread: false, otherCardShowing: false };
  it("allowed on a calm, returning day", () => expect(shouldOfferShare(base)).toBe(true));
  it("⛔ crisis / other card / first day / within 30 days", () => {
    expect(shouldOfferShare({ ...base, crisisInThread: true })).toBe(false);
    expect(shouldOfferShare({ ...base, otherCardShowing: true })).toBe(false);
    expect(shouldOfferShare({ ...base, firstDay: "2026-12-01" })).toBe(false);
    expect(shouldOfferShare({ ...base, lastShownDay: "2026-11-15" })).toBe(false);
  });
  it("the phone's share sheet gets exactly the note", async () => {
    const { Share } = jest.requireMock("react-native");
    await expect(shareImotara("bn")).resolves.toBe("shared");
    expect(Share.share).toHaveBeenCalledWith({ message: shareMessage("bn") });
  });
});

describe("#196 wiring", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "screens", "ChatScreen.tsx"), "utf8");
  it("steps 41–44 match the website", () => {
    expect([FUNNEL_STEPS.share_shown, FUNNEL_STEPS.share_click, FUNNEL_STEPS.share_menu_click, FUNNEL_STEPS.share_arrival]).toEqual([41, 42, 43, 44]);
  });
  it("❤️ and thank-you both go through the one rule check", () => {
    expect(src).toMatch(/if \(emoji === "heart"\) setTimeout\(\(\) => offerShareOnHeartRef\.current\(messageId\)/);
    expect(src).toMatch(/isThanks\(trimmed\)[\s\S]{0,200}shareLineFor\(messages, trimmed\)/);
    expect(src).toMatch(/async function shareLineFor[\s\S]{0,400}handsfreeRef\.current[\s\S]{0,600}shouldOfferShare\(/);
  });
  it("the exit question and feeling hint step aside for it; the line survives a history rebuild", () => {
    expect(src.match(/m\.isShareLine\)/g)?.length).toBeGreaterThanOrEqual(2);
    const kept = keepTransientCards([{ id: "s", timestamp: 2, isShareLine: true }], [{ id: "a", timestamp: 1 }], true);
    expect(kept.map((m) => m.id)).toEqual(["a", "s"]);
  });
  it("a menu item exists", () => expect(src).toMatch(/tallyFunnel\("share_menu_click"\)/));
});
