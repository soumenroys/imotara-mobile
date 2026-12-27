// #354 (owner 28 Dec 2026, design C): phones have no bottom tab bar — ☰ · Chat | Stars · person icon at the top.
import fs from "fs";
import path from "path";
import { menuEntries, switchEntries } from "../navigation/TopSwitchBar";

const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

describe("#354 top bar", () => {
  it("the switch is Chat | Stars, Stars only when allowed", () => {
    expect(switchEntries(true).map((e) => e.route)).toEqual(["Chat", "Stars"]);
    expect(switchEntries(false).map((e) => e.route)).toEqual(["Chat"]);
  });

  it("☰ holds History, Trends, Connect (only when switched on) and Settings — nothing lost", () => {
    expect(menuEntries({ showConnect: false, trendsBadge: 0 }).map((e) => e.route)).toEqual(["History", "Trends", "Settings"]);
    expect(menuEntries({ showConnect: true, trendsBadge: 2 }).map((e) => e.route)).toEqual(["History", "Trends", "Connect", "Settings"]);
    expect(menuEntries({ showConnect: false, trendsBadge: 2 })[1].badge).toBe(2);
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
});
