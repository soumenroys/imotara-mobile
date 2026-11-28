// 🔑 Owner, 29 Nov 2026: a long-press on a capsule opens the SAME menu as its ⋮.
import { readFileSync } from "fs";
import { join } from "path";
const CHAT = readFileSync(join(__dirname, "..", "screens/ChatScreen.tsx"), "utf8");

const dotsLabels = [...CHAT.matchAll(/onPress=\{\(\) => showCapsuleMenu\(\s*"([^"]+)"/g)].map((m) => m[1]);
const holdLabels = [...CHAT.matchAll(/<View \{\.\.\.holdToOpen\(\(\) => showCapsuleMenu\(\s*"([^"]+)"/g)].map((m) => m[1]);

describe("capsule long-press = the ⋮ menu", () => {
  it("every capsule with a ⋮ menu also opens it on a long-press — except the Undo strip", () => {
    const expected = dotsLabels.filter((l) => l !== "Message undo");
    expect(expected.length).toBeGreaterThanOrEqual(8);
    expect([...holdLabels].sort()).toEqual([...expected].sort());
  });
  it("⛔ the Undo strip has no hold: a slow press on Undo must always undo", () => {
    const a = CHAT.indexOf("{/* Message undo toast");
    const blk = CHAT.slice(a, CHAT.indexOf("{/* Sentiment seed chips", a));
    expect(blk).not.toContain("holdToOpen");
    expect(blk).not.toContain("swallowHold");
    expect(blk).toContain("onPress={handleUndo}");
  });
  it("buttons inside a held capsule open the menu instead of acting (400 ms < the capsule's 450 ms)", () => {
    expect(CHAT).toContain("}, 450);");
    const chips = CHAT.slice(CHAT.indexOf("{/* Sentiment seed chips"), CHAT.indexOf("{/* 🌿 #16 C"));
    expect(chips).toContain("<TouchableOpacity delayLongPress={400} onLongPress={swallowHold}");
  });
  it("moving the finger (a scroll) cancels the hold; the menu never opens twice from one gesture", () => {
    expect(CHAT).toMatch(/Math\.abs\(e\.nativeEvent\.pageX - st\.x\) > 10 \|\| Math\.abs\(e\.nativeEvent\.pageY - st\.y\) > 10\)\) cancelCapsuleHold\(\)/);
    expect(CHAT).toContain("if (now - lastCapsuleMenuAtRef.current < 800) return;");
  });
});
