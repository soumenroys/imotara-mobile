// #191 (owner, 28 Nov 2026): the app's one-time question mirrors the website's.
import fs from "fs";
import path from "path";
import { EXIT_Q, EXIT_CHOICES, shouldAskExitQuestion, isGoodbye } from "../lib/exitQuestion";
import { FUNNEL_STEPS } from "../lib/analytics/visitTally";
import { keepTransientCards } from "../lib/chat/keepTransientCards";

const WEB = path.join(__dirname, "../../../imotaraapp/src/lib/imotara/exitQuestionStrings.ts");
const SCREEN = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");

describe("#191 app — same words as the website", () => {
  it("22 languages, all filled", () => {
    expect(Object.keys(EXIT_Q)).toHaveLength(22);
    for (const [l, s] of Object.entries(EXIT_Q)) for (const c of EXIT_CHOICES) expect(s.choices[c].trim().length).toBeGreaterThan(1);
  });
  (fs.existsSync(WEB) ? it : it.skip)("every question and choice appears word for word in the web file", () => {
    const w = fs.readFileSync(WEB, "utf8");
    for (const s of Object.values(EXIT_Q)) {
      expect(w).toContain(s.q);
      for (const c of EXIT_CHOICES) expect(w).toContain(s.choices[c]);
    }
  });
  it("same anonymous step numbers as the website", () => {
    expect(FUNNEL_STEPS).toMatchObject({ exitq_shown: 31, exitq_better_replies: 32, exitq_voice: 33, exitq_memory: 34, exitq_checkin: 35, exitq_other: 36, exitq_not_now: 37 });
  });
});

describe("#191 app — when", () => {
  const base = { seen: false, userMessageCount: 4, saidGoodbye: false, crisisInThread: false, otherCardShowing: false };
  it("4th message or goodbye; never twice, after a crisis, or beside another card", () => {
    expect(shouldAskExitQuestion(base)).toBe(true);
    expect(shouldAskExitQuestion({ ...base, userMessageCount: 1, saidGoodbye: true })).toBe(true);
    expect(shouldAskExitQuestion({ ...base, userMessageCount: 3 })).toBe(false);
    for (const k of ["seen", "crisisInThread", "otherCardShowing"] as const) expect(shouldAskExitQuestion({ ...base, [k]: true })).toBe(false);
  });
  it("goodbye = whole words (not 'sign' / 'ignore')", () => {
    expect(isGoodbye("ok bye")).toBe(true);
    expect(isGoodbye("শুভ রাত্রি")).toBe(true);
    expect(isGoodbye("my boss ignores me")).toBe(false);
  });
  it("the card survives a rebuild from history (trap: a card not in history is wiped)", () => {
    const card = { id: "exit-question-1", timestamp: 2, isExitQuestion: true };
    const out = keepTransientCards([{ id: "a", timestamp: 1 }, card], [{ id: "a", timestamp: 1 }], true);
    expect(out.some((m) => m.id === card.id)).toBe(true);
  });
  it("the screen never asks during hands-free, in the invite's turn, or while an invite card is open", () => {
    // owner 18 Dec 2026 (C): and never on the first day
    expect(SCREEN).toContain("if (!cloudQuotaHit && trailing.length === 0 && !handsfreeRef.current && !exitAskedRef.current && pastFirstDayRef.current) {");
    expect(SCREEN).toContain("otherCardShowing: messages.some((m) => m.isCheckInInvite || m.isExitQuestion || m.isShareLine),");
    expect(SCREEN).toContain("crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0),");
  });
});
