// #354 (owner 28 Dec 2026, design C): phones have NO bottom tab bar. One slim bar at the top instead:
//   ☰ (History · Trends · Connect when on · Settings)   [ Chat | Stars ]   person icon (Settings)
// It is the tab navigator's own tabBar (tabBarPosition "top"), so every screen stays registered and
// every existing navigate("History") etc. keeps working. TV keeps its old bottom bar (unchanged).
import React, { createContext, useContext, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

// Screens draw below this bar, so they must NOT add the status-bar inset again.
// Full-screen popups (Modal) still use the real inset from useSafeAreaInsets().
export const TopBarContext = createContext(false);
export function useScreenTopInset(): number {
    const insets = useSafeAreaInsets();
    return useContext(TopBarContext) ? 0 : insets.top;
}

export const TOP_BAR_HEIGHT = 52;

type Colors = { background: string; surfaceSoft: string; border: string; primary: string; textPrimary: string; textSecondary: string };

export type MenuEntry = { route: string; label: string; icon: keyof typeof Ionicons.glyphMap; badge?: number };

export function menuEntries(opts: { showConnect: boolean; trendsBadge: number }): MenuEntry[] {
    return [
        { route: "History", label: "History", icon: "time-outline" },
        { route: "Trends", label: "Trends", icon: "bar-chart-outline", badge: opts.trendsBadge > 0 ? opts.trendsBadge : undefined },
        ...(opts.showConnect ? [{ route: "Connect", label: "Connect", icon: "people-outline" as const }] : []),
        { route: "Settings", label: "Settings", icon: "settings-outline" },
    ];
}

export function switchEntries(starsAllowed: boolean): MenuEntry[] {
    return [
        { route: "Chat", label: "Chat", icon: "chatbubble-ellipses" },
        ...(starsAllowed ? [{ route: "Stars", label: "Stars", icon: "sparkles" as const }] : []),
    ];
}

export default function TopSwitchBar({
    state, navigation, colors, isDark, starsAllowed, showConnect, trendsBadge,
}: BottomTabBarProps & { colors: Colors; isDark: boolean; starsAllowed: boolean; showConnect: boolean; trendsBadge: number }) {
    const insets = useSafeAreaInsets();
    const [menuOpen, setMenuOpen] = useState(false);
    const current = state.routes[state.index]?.name;
    const go = (route: string) => { setMenuOpen(false); if (route !== current) navigation.navigate(route as never); };
    const entries = menuEntries({ showConnect, trendsBadge });
    const menuActive = entries.some((e) => e.route === current);
    const iconBtn = { width: 40, height: 40, borderRadius: 20, alignItems: "center" as const, justifyContent: "center" as const };

    return (
        <View style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ height: TOP_BAR_HEIGHT, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 }}>
                <Pressable onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="Open menu"
                    testID="topbar-menu" hitSlop={6} style={iconBtn}>
                    <Ionicons name="menu-outline" size={26} color={menuActive ? colors.primary : colors.textPrimary} />
                    {trendsBadge > 0 ? <View style={{ position: "absolute", top: 8, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} /> : null}
                </Pressable>

                <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 3, borderRadius: 999, backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }}>
                    {switchEntries(starsAllowed).map((e) => {
                        const on = current === e.route;
                        return (
                            <Pressable key={e.route} onPress={() => go(e.route)} accessibilityRole="tab"
                                accessibilityState={{ selected: on }} accessibilityLabel={e.label} testID={`topbar-${e.route.toLowerCase()}`}
                                style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 16, borderRadius: 999, backgroundColor: on ? colors.primary : "transparent" }}>
                                <Ionicons name={on ? e.icon : (`${e.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={16} color={on ? "#0b0b10" : colors.textSecondary} />
                                <Text style={{ fontSize: 15, fontWeight: on ? "700" : "500", color: on ? "#0b0b10" : colors.textSecondary }}>{e.label}</Text>
                            </Pressable>
                        );
                    })}
                </View>

                <Pressable onPress={() => go("Settings")} accessibilityRole="button" accessibilityLabel="Your account and settings"
                    testID="topbar-person" hitSlop={6} style={iconBtn}>
                    <Ionicons name={current === "Settings" ? "person-circle" : "person-circle-outline"} size={28} color={current === "Settings" ? colors.primary : colors.textPrimary} />
                </Pressable>
            </View>

            <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu">
                    <Pressable onPress={() => {}} style={{ marginTop: insets.top + TOP_BAR_HEIGHT, marginLeft: insets.left + 10, width: 250, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: isDark ? "#16131f" : "#ffffff", paddingVertical: 6 }}>
                        {entries.map((e) => {
                            const on = current === e.route;
                            return (
                                <Pressable key={e.route} onPress={() => go(e.route)} accessibilityRole="button" accessibilityLabel={e.label}
                                    testID={`topbar-menu-${e.route.toLowerCase()}`}
                                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed || on ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" })}>
                                    <Ionicons name={e.icon} size={22} color={on ? colors.primary : colors.textPrimary} />
                                    <Text style={{ flex: 1, fontSize: 16, fontWeight: on ? "700" : "500", color: on ? colors.primary : colors.textPrimary }}>{e.label}</Text>
                                    {e.badge ? (
                                        <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                                            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{e.badge}</Text>
                                        </View>
                                    ) : null}
                                </Pressable>
                            );
                        })}
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}
