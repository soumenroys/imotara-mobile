// #357 (owner 28 Dec 2026): the natural voice is free for everyone (VOICE_QUALITY_IS_TIER_BLIND) — upgrade texts
// must sell only the CHOICE of voice, speed and pitch. Text only; the chosen voices are untouched.
import fs from "fs";
import path from "path";

const files = [
  "payments/upgradePlans.ts",
  "components/imotara/UpgradeSheet.tsx",
  "screens/SettingsScreen.tsx",
  "components/imotara/PlanSupportQuickPanel.tsx",
].map((f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"));

describe("upgrade texts do not sell the free voice", () => {
  it.each(["Natural-sounding voices", "HD natural voices", "natural-sounding voices, and more", "and natural-sounding voices"])(
    "no upgrade text says %s",
    (claim) => {
      for (const f of files) expect(f).not.toContain(claim);
    },
  );
  it("the voice ships as a free default", () => {
    const chat = fs.readFileSync(path.join(__dirname, "..", "screens/ChatScreen.tsx"), "utf8");
    expect(chat).toMatch(/const VOICE_QUALITY_IS_TIER_BLIND = true;/);
  });
});
