// 🔴 Owner 01 Jan 2027 (TestFlight 1.8.2, iPhone): menus opened once, then nothing opened again; the language
// list never appeared. iOS cannot show a window while another is open or still closing, and a window removed
// while still showing can stay stuck, invisible, on top. Two rules, guarded here:
//   1. windows are hidden with visible={false}, never removed while showing (no bare `<Modal visible ` on phones);
//   2. from the ☰ menu / account card, the next window opens only after the menu has closed (closeThen + onDismiss).
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

const SRC = join(__dirname, "..");
const files = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? (f === "__tests__" ? [] : files(p)) : p.endsWith(".tsx") ? [p] : [];
});

describe("iPhone windows never get stuck", () => {
    it("no phone window is always-visible and removed to close (TV-only TvPageHost excepted)", () => {
        const bad = files(SRC).filter((p) => !p.endsWith("TvPageHost.tsx") && /<Modal\s+visible(\s|>)(?!=)/.test(readFileSync(p, "utf8")));
        expect(bad.map((p) => p.replace(SRC, ""))).toEqual([]);
    });
    it("Tokens and the notice stay mounted and hide with visible", () => {
        expect(readFileSync(join(SRC, "components/imotara/TokensHost.tsx"), "utf8")).toContain("<Modal visible={visible}");
        expect(readFileSync(join(SRC, "notice/ChangesNoticeModal.tsx"), "utf8")).toContain("<Modal visible={open}");
    });
    it("the ☰ menu and account card open the next window only after closing", () => {
        const s = readFileSync(join(SRC, "navigation/TopSwitchBar.tsx"), "utf8");
        expect(s).toContain("onPress={() => closeThen(() => setLangOpen(true))}");
        expect(s).toContain("closeThen(() => { void openTokens(); })");
        expect(s).toContain("closeThen(() => { openChangesNotice(); })");
        expect(s).toContain("closeThen(() => { void signInWithGoogle?.(); })");
        expect(s).toContain("closeThen(() => { void signInWithApple?.(); })");
        expect(s).toContain("closeThen(() => { openEmailSignIn(); })");
        expect((s.match(/onDismiss=\{runAfterClose\}/g) ?? []).length).toBe(2);
        expect(s).not.toMatch(/onPress=\{\(\) => setLangOpen\(true\)\}/);
    });
    // owner 01 Jan 2027 (2nd report): swipe-in plan panel → top-up froze the app on iPhone.
    it("Tokens is never opened from inside another window without closing it first", () => {
        const panel = readFileSync(join(SRC, "components/imotara/PlanSupportQuickPanel.tsx"), "utf8");
        // 3rd report (screen recording): even close-then-open failed there — Tokens now lives INSIDE the panel's window
        expect(panel).toContain("onPress={() => { if (tokensOnNow) setShowTokens(true); else setShowUpgrade(true); }}");
        expect(panel).toContain("<TokensScreen");
        expect(panel).not.toMatch(/openTokens(AfterClose)?\(/);
        const chat = readFileSync(join(SRC, "screens/ChatScreen.tsx"), "utf8");
        expect(chat).toContain('setBellOpen(false); setTimeout(() => openBuy(), Platform.OS === "ios" ? 700 : 350);');
        // every file that opens Tokens AND has its own window must go through a close-first path
        // (checked by hand: TopSwitchBar closeThen · TvMenuPanel then() · ChatScreen/Settings buttons sit on the screen, not in a window)
        const direct = files(SRC).filter((p) => {
            const t = readFileSync(p, "utf8");
            return /void openTokens\(\)/.test(t) && /<Modal/.test(t) && !/TopSwitchBar|TvMenuPanel|ChatScreen|SettingsScreen/.test(p);
        });
        expect(direct.map((p) => p.replace(SRC, ""))).toEqual([]);
    });
    // owner 01 Jan 2027 (3rd report): panel → View plans still froze on iPhone. The panel's Apple tip jar
    // (useIAP) ENDED the app-wide store connection when the panel closed, just as Tokens opened on it.
    it("no screen closing ends the app-wide store connection (expo-iap patched)", () => {
        const root = join(SRC, "..");
        const patch = readFileSync(join(root, "patches/expo-iap+3.4.13.patch"), "utf8");
        expect(patch).toMatch(/^-\s+endConnection\(\);/m);
        const built = readFileSync(join(root, "node_modules/expo-iap/build/useIAP.js"), "utf8");
        const cleanup = built.slice(built.indexOf("initIapWithSubscriptions();"), built.indexOf("}, [initIapWithSubscriptions]);"));
        expect(cleanup).not.toMatch(/^\s*endConnection\(\);/m);
    });
});
