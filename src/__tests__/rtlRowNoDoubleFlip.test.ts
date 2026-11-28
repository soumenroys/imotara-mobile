// 28 Nov 2026: cards that reverse their row for Arabic/Hebrew/Urdu must not reverse it AGAIN when the
// whole app is already laid out right-to-left (I18nManager.isRTL after the language takes effect).
import { readFileSync } from "fs";
import { join } from "path";
const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

describe("RTL rows: reverse only when the language differs from the app's layout direction", () => {
  it("crisis card", () => {
    const c = src("screens/ChatScreen.tsx");
    expect(c).toContain("const flipRow = rtl !== I18nManager.isRTL;");
    expect(c).toContain('const rowDir: "row" | "row-reverse" = flipRow ? "row-reverse" : "row";');
    expect(c).toContain("const dismissMargin = flipRow ? { marginEnd: 8 } : { marginStart: 8 };");
    expect(c).not.toContain('const rowDir: "row" | "row-reverse" = rtl ? "row-reverse" : "row";');
  });
  it.each(["components/imotara/CheckInInviteCard.tsx", "components/imotara/UpdateAvailableBanner.tsx"])("%s", (f) => {
    const c = src(f);
    expect(c).toContain('flexDirection: rtl !== I18nManager.isRTL ? "row-reverse" : "row"');
    expect(c).not.toContain('flexDirection: rtl ? "row-reverse"');
  });
});
