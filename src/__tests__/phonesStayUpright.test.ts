// 🔑 Owner, 29 Nov 2026: phones stay upright; tablets and an opened foldable turn freely.
import { readFileSync } from "fs";
import { join } from "path";
import { isPhoneSized } from "../lib/orientationRule";
const NAV = readFileSync(join(__dirname, "..", "navigation/RootNavigator.tsx"), "utf8");
const ORI = readFileSync(join(__dirname, "..", "lib/orientation.ts"), "utf8");

describe("phones upright, tablets free", () => {
  it("phones (and a folded cover screen) are phones; iPads, Android tablets and an opened foldable are not", () => {
    expect(isPhoneSized(375, 667)).toBe(true);   // iPhone SE
    expect(isPhoneSized(440, 956)).toBe(true);   // iPhone Pro Max
    expect(isPhoneSized(956, 440)).toBe(true);   // …held sideways
    expect(isPhoneSized(344, 882)).toBe(true);   // Galaxy Z Fold cover screen
    expect(isPhoneSized(744, 1133)).toBe(false); // iPad mini
    expect(isPhoneSized(1280, 800)).toBe(false); // Android tablet
    expect(isPhoneSized(673, 841)).toBe(false);  // Pixel Fold opened
  });
  it("locks phones to portrait, unlocks otherwise, and re-checks when the screen changes (fold/unfold)", () => {
    expect(ORI).toContain("ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)");
    expect(ORI).toContain("ScreenOrientation.unlockAsync()");
    expect(ORI).toContain('Dimensions.addEventListener("change", apply)');
    expect(NAV).toContain("useEffect(() => keepPhonesUpright(), []);");
  });
  it("never locks a TV upright (#290: a 1080p TV is 960×540 dp and was letterboxed as a 'phone')", () => {
    expect(isPhoneSized(960, 540)).toBe(true); // the size alone looks like a phone held sideways…
    expect(ORI).toContain("const phone = !Platform.isTV && isPhoneSized(width, height);"); // …so the TV check comes first
  });
});
