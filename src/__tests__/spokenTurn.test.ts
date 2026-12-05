// #229 — the app counts spoken messages in a row so the server can keep the
// first replies of a spoken conversation short. Typed messages send nothing new.
import { nextSpokenState, spokenFields, SPOKEN_GAP_MS } from "../lib/chat/spokenTurn";
import * as fs from "fs";
import * as path from "path";

const t0 = 1_796_400_000_000;

describe("spoken turn counter", () => {
  it("counts spoken messages in a row: 1, 2, 3 …", () => {
    let s = nextSpokenState(null, true, t0);
    expect(s.count).toBe(1);
    s = nextSpokenState(s, true, t0 + 60_000);
    expect(s.count).toBe(2);
    s = nextSpokenState(s, true, t0 + 120_000);
    expect(s.count).toBe(3);
  });
  it("a typed message starts it over", () => {
    let s = nextSpokenState(null, true, t0);
    s = nextSpokenState(s, true, t0 + 1000);
    s = nextSpokenState(s, false, t0 + 2000);
    expect(s.count).toBe(0);
    s = nextSpokenState(s, true, t0 + 3000);
    expect(s.count).toBe(1);
  });
  it("a long pause starts a new spoken conversation", () => {
    let s = nextSpokenState(null, true, t0);
    s = nextSpokenState(s, true, t0 + SPOKEN_GAP_MS + 1);
    expect(s.count).toBe(1);
    s = nextSpokenState(s, true, t0 + SPOKEN_GAP_MS + 2);
    expect(s.count).toBe(2);
  });
  it("a clock that jumps backwards starts over (never a wrong high count)", () => {
    const s = nextSpokenState({ count: 4, lastAt: t0 }, true, t0 - 5000);
    expect(s.count).toBe(1);
  });
  it("typed ⇒ no new fields at all (server replies exactly as before)", () => {
    expect(spokenFields(nextSpokenState(null, false, t0), false)).toEqual({});
    expect(spokenFields({ count: 3, lastAt: t0 }, false)).toEqual({});
  });
  it("spoken ⇒ spoken + spokenTurn", () => {
    expect(spokenFields({ count: 2, lastAt: t0 }, true)).toEqual({ spoken: true, spokenTurn: 2 });
  });
});

// The wiring: both ways a reply is asked for carry the fields, and only the
// mic / hands-free paths mark a message as spoken.
describe("ChatScreen wiring", () => {
  const src = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
  const client = fs.readFileSync(path.join(__dirname, "../api/aiClient.ts"), "utf8");
  it("the hands-free send and the voice-mode send mark the message as spoken", () => {
    const onTranscript = src.slice(src.indexOf("const onTranscript = useCallback"), src.indexOf("const deliver = () =>") + 900);
    expect((onTranscript.match(/pendingSpokenRef\.current = true/g) ?? []).length).toBe(2);
  });
  it("handleSend reads the mark once and clears it before anything can return early", () => {
    const hs = src.slice(src.indexOf("const handleSend = (overrideText?: string) => {"));
    const read = hs.indexOf("pendingSpokenRef.current = false");
    const firstReturn = hs.indexOf("return;");
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThan(firstReturn);
  });
  it("the streaming payload and the fallback call both carry the fields", () => {
    expect(src).toMatch(/\.\.\.spokenExtra,\n\s+connectVisible: showConnect === true,\n\s+\};/);
    expect(src).toMatch(/spoken: spokenExtra, \/\/ #229\n\s+timeoutMs: apiTimeoutMs,\n\s+connectVisible: showConnect === true,\n\s+\}\);/);
    expect(client).toMatch(/\.\.\.\(opts\?\.spoken\?\.spoken === true/);
  });
});
