// #354 (owner 28 Dec 2026, design C): phones have no bottom tab bar — ☰ · Chat | Stars · person icon at the top.
import fs from "fs";
import path from "path";
import { exploreTiles, menuEntries, switchEntries } from "../navigation/topBarModel";
import { accountName, initialOf, providerName, tierTag, topBarStrings, TOP_BAR_LANGS } from "../navigation/topBarStrings";

const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

describe("#354 top bar", () => {
  it("the switch is Chat | Stars, Stars only when allowed", () => {
    expect(switchEntries(true).map((e) => e.route)).toEqual(["Chat", "Stars"]);
    expect(switchEntries(false).map((e) => e.route)).toEqual(["Chat"]);
    // owner: one bar, the NAME in the switch — "Imotara" unless the companion was renamed
    expect(switchEntries(true)[0].label).toBe("Imotara");
    expect(switchEntries(true, "Mira")[0].label).toBe("Mira");
  });

  it("☰ holds History, Trends and Settings; Connect (only when switched on) is an Explore tile (#364) — nothing lost", () => {
    expect(menuEntries({ trendsBadge: 0 }).map((e) => e.route)).toEqual(["History", "Trends", "Settings"]);
    expect(exploreTiles({ starsAllowed: false, showConnect: true }).map((e) => e.route)).toContain("Connect");
    expect(exploreTiles({ starsAllowed: false, showConnect: false }).map((e) => e.route)).not.toContain("Connect");
    expect(menuEntries({ trendsBadge: 2 })[1].badge).toBe(2);
  });

  it("phones use it as the tab bar at the top; TV keeps its old bottom bar", () => {
    const nav = read("navigation/RootNavigator.tsx");
    expect(nav).toMatch(/const phoneTopBar = !Platform\.isTV;/);
    expect(nav).toMatch(/tabBar=\{phoneTopBar \? \(p\) => \(/);
    expect(nav).toMatch(/tabBarPosition: "top" as const, headerStatusBarHeight: 0/);
    // every screen is still registered, so navigate("History") etc. keep working
    for (const n of ["Chat", "History", "Trends", "Stars", "Connect", "Settings"]) expect(nav).toContain(`name="${n}"`);
  });

  it("screens below the bar do not add the status-bar inset twice; popups keep the real one", () => {
    expect(read("screens/ChatScreen.tsx")).toMatch(/paddingTop: screenTopInset, paddingBottom: iPadKeyboardLift \|\| \(keyboardVisible \|\| Platform\.isTV \? 0 : insets\.bottom\)/);
    expect(read("screens/stars/StarsScreen.tsx")).toMatch(/paddingTop: topInset \}/);
    expect(read("screens/connect/ConnectScreen.tsx")).toMatch(/const insets = \{ \.\.\.safeInsets, top: screenTop \};/);
  });

  it("account words exist in all 22 languages, every key filled", () => {
    const want = ["en","hi","bn","mr","ta","te","gu","kn","ml","pa","or","ur","ar","zh","ja","es","pt","fr","de","ru","he","id"];
    expect([...TOP_BAR_LANGS].sort()).toEqual([...want].sort());
    const keys = Object.keys(topBarStrings("en"));
    for (const l of want) {
      const t = topBarStrings(l) as Record<string, string>;
      for (const k of keys) expect(typeof t[k] === "string" && t[k].trim().length > 0).toBe(true);
      expect(t.signedWith).toContain("{p}");
    }
    expect(topBarStrings("bn-IN").signIn).toBe("সাইন ইন");
    expect(topBarStrings("xx").signIn).toBe("Sign in");
  });

  it("no AI / bot words in the account texts", () => {
    for (const l of TOP_BAR_LANGS) for (const v of Object.values(topBarStrings(l))) expect(v).not.toMatch(/\b(AI|chatbot|bot)\b/);
  });

  it("plan tag + name + first letter", () => {
    expect(tierTag("FREE")).toBe("FREE");
    expect(tierTag("PREMIUM")).toBe("PLUS");
    expect(tierTag("pro")).toBe("PLUS");
    expect(tierTag(undefined)).toBe("FREE");
    expect(accountName({ email: "asha@x.com", user_metadata: { full_name: "Asha Sen" } })).toBe("Asha Sen");
    expect(accountName({ email: "asha@x.com", user_metadata: {} })).toBe("asha");
    expect(accountName(null)).toBe("");
    expect(initialOf("asha")).toBe("A");
    expect(initialOf("", "zed@x.com")).toBe("Z");
    expect(initialOf("সৌমেন")).toBe("স");
    expect(providerName("google")).toBe("Google");
    expect(providerName("email")).toBe("email");
  });

  it("the bar: account avatar or Sign in, ⋯ only on the chat, no person icon", () => {
    const bar = read("navigation/TopSwitchBar.tsx");
    expect(bar).toContain('testID="topbar-account"');
    expect(bar).toContain('testID="topbar-signin"');
    expect(bar).toContain('testID="topbar-plan-tag"');
    expect(bar).toMatch(/current === "Chat" \? \(\s*<Pressable onPress=\{\(\) => openChatMenu\(\)\}/);
    expect(bar).not.toContain("topbar-person");
    // sign-in choices: Google, Apple only on iOS when available, email sheet
    expect(bar).toMatch(/Platform\.OS === "ios" && appleSignInAvailable/);
    expect(bar).toContain("openEmailSignIn()");
    expect(bar).toContain("displayLicenseTier");
  });

  it("chat: the second header row is TV-only; its items live in ⋯; sign in/out not repeated on phones", () => {
    const chat = read("screens/ChatScreen.tsx");
    expect(chat).toMatch(/\{!phoneTopBar \? \(<>/);
    for (const id of ["chatmenu-new", "chatmenu-threads", "chatmenu-tips", "chatmenu-why"]) expect(chat).toContain(`testID="${id}"`);
    expect(chat).toMatch(/registerChatActions\(\{/);
    expect(chat).toMatch(/maxHeight: Math\.max\(240, winHeight - insets\.top - 52 - insets\.bottom - 16\)/);
    expect(chat).toContain("#354: phones sign in / out from the account button in the top bar");
  });

  it("iPhone keyboard: the chat tells KeyboardAvoidingView it sits below the bar", () => {
    const chat = read("screens/ChatScreen.tsx");
    expect(chat).toMatch(/keyboardVerticalOffset=\{Platform\.OS === "ios" && phoneTopBar \? topBarBottom\(insets\.top\) : 0\}/);
    expect(read("navigation/topBarModel.ts")).toMatch(/return insetTop \+ TOP_BAR_HEIGHT \+ 1;/);
  });

  it("Android keyboard: Stars pill stays mounted (hidden) so it appearing never closes the keyboard", () => {
    const bar = read("navigation/TopSwitchBar.tsx");
    expect(bar).toContain("switchEntries(true, companionName, m.starsShort)");
    expect(bar).toMatch(/const hidden = e\.route === "Stars" && !starsAllowed;/);
    expect(bar).toMatch(/hidden \? \{ display: "none" as const \}/);
  });

  it("matches the approved mock-up (acct354 A + chat option 2)", () => {
    const bar = read("navigation/TopSwitchBar.tsx");
    // filled indigo letter circle, green ring Free / gold ring paid; FREE / PLUS tag colours
    expect(bar).toContain('AVATAR_FILL = "#4f46e5"');
    expect(bar).toContain('RING_FREE = "#22c55e"');
    expect(bar).toContain('GOLD = "#fbbf24"');
    // 💬 / ✨ icons always in the pills (also on small phones)
    expect(bar).not.toMatch(/narrow \? null : <Ionicons/);
    // Sign in has its icon; ⋯ is horizontal with a tips dot
    expect(bar).toContain('name="log-in-outline"');
    expect(bar).toContain('name="ellipsis-horizontal"');
    expect(bar).toContain('testID="topbar-more-dot"');
    // ☰: Plan row with Upgrade on top
    expect(bar).toContain('testID="topbar-menu-plan"');
    expect(bar).toContain('testID="topbar-menu-upgrade"');
    // card: plan box, Switch account, Sign out; guest: Google / Apple (iOS) / email buttons
    for (const id of ["topbar-card-plan", "topbar-card-switch", "topbar-card-signout", "topbar-card-google", "topbar-card-email"]) expect(bar).toContain(`testID="${id}"`);
  });

  it("chat ⋯ order: New · All · Tips · … · Share … · Clear · status · Why last (phones)", () => {
    const chat = read("screens/ChatScreen.tsx");
    const at = (k: string) => chat.indexOf(k);
    expect(at('testID="chatmenu-new"')).toBeLessThan(at('testID="chatmenu-threads"'));
    expect(at('testID="chatmenu-threads"')).toBeLessThan(at('testID="chatmenu-tips"'));
    expect(at('testID="chatmenu-tips"')).toBeLessThan(at("{/* Search */}"));
    expect(at("{/* Unsent Letter */}")).toBeLessThan(at("{/* #196 (owner, 1 Dec 2026): Share Imotara"));
    expect(at("{/* Clear chat */}")).toBeLessThan(at('testID="chatmenu-why"'));
    // #361 step 28: ☰ "Upgrade" goes through openBuy — the Tokens screen while tokens are on, else the same sheet.
        expect(chat).toMatch(/openUpgrade: \(\) => openBuyRef\.current\(\)/);
        expect(chat).toMatch(/const openBuy = \(\) => \{ if \(tokensOnNow\)[^\n]*else setShowUpgradeSheet\(true\); \};/);
    expect(chat).toMatch(/setChatTipsWaiting\(phoneTopBar \? bellItems\.length : 0\)/);
  });
});
