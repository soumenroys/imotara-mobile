// #361 Phase 1 step 10: the TV in-app page viewer shows only pages that cannot buy anything.
import { readFileSync } from "fs";
import { join } from "path";

jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("../theme/ThemeContext", () => ({ useColors: () => ({}), useTheme: () => ({ isDark: false }) }));
import { isTvViewablePage } from "../components/tv/TvPageHost";

describe("#361 TV page viewer — no checkout pages", () => {
  it.each([
    "https://www.imotara.com/crisis-protocol",
    "https://www.imotara.com/privacy",
    "https://www.imotara.com/terms",
    "https://imotara.com/terms/",
    "https://www.imotara.com/privacy#cookies",
    "https://www.imotara.com/terms?lang=hi",
  ])("shows %s", (u) => expect(isTvViewablePage(u)).toBe(true));

  it.each([
    "https://www.imotara.com/upgrade",
    "https://www.imotara.com/pricing",
    "https://www.imotara.com/pricing/corporate",
    "https://www.imotara.com/donate",
    "https://www.imotara.com/settings",
    "https://www.imotara.com/chat",
    "https://www.imotara.com/",
    "https://www.imotara.com/privacy-extra",
    "https://www.imotara.com/terms/../upgrade",
    "http://www.imotara.com/privacy",
    "https://www.imotara.com.evil.example/privacy",
    "https://checkout.razorpay.com/v1/checkout.js",
  ])("never shows %s", (u) => expect(isTvViewablePage(u)).toBe(false));

  it("the viewer uses the rule for the first page and for every link", () => {
    const s = readFileSync(join(__dirname, "../components/tv/TvPageHost.tsx"), "utf8");
    expect(s).toMatch(/onShouldStartLoadWithRequest=\{\(r\) => isTvViewablePage\(r\.url\)\}/);
    expect(s).toMatch(/if \(!isTvViewablePage\(u\)\) return;/);
  });
});
