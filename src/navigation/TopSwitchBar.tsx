// #354 (owner 28 Dec 2026, design C + "one bar, name in switch" + account variant A): phones have NO
// bottom tab bar and the chat has NO second header row. One slim bar at the top instead:
//   ☰ (History · Trends · Connect when on · Settings)   [ Imotara | Stars ]   account   ⋯ (chat only)
// account = first letter in a circle + tiny FREE/PLUS tag (gold ring when paid); not signed in = "Sign in".
// Tapping it opens the account card (name, email, plan, Settings & account, Sign out) or the sign-in choices.
// It is the tab navigator's own tabBar (tabBarPosition "top"), so every screen stays registered and
// every existing navigate("History") etc. keeps working. TV keeps its old bottom bar (unchanged).
import React, { useState } from "react";
import { Modal, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useAuth } from "../auth/AuthContext";
import { appAlert } from "../lib/tv/appAlert";
import { openEmailSignIn } from "../auth/emailSignInBus";
import { useHistoryStore } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { prettyTier } from "../licensing/featureGates";
import { accountName, initialOf, providerName, tierTag, topBarStrings } from "./topBarStrings";
import { openChatCompanion, openChatMenu } from "./chatBridge";

import { TOP_BAR_HEIGHT, menuEntries, switchEntries } from "./topBarModel";

type Colors = { background: string; surfaceSoft: string; border: string; primary: string; textPrimary: string; textSecondary: string };

export default function TopSwitchBar({
    state, navigation, colors, isDark, starsAllowed, showConnect, trendsBadge,
}: BottomTabBarProps & { colors: Colors; isDark: boolean; starsAllowed: boolean; showConnect: boolean; trendsBadge: number }) {
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const narrow = width < 380;
    const [menuOpen, setMenuOpen] = useState(false);
    const [cardOpen, setCardOpen] = useState(false);
    const { user, signOut, signInWithGoogle, signInWithApple, appleSignInAvailable } = useAuth() as any;
    const { displayLicenseTier } = useHistoryStore() as any;
    const { toneContext } = useSettings() as any;
    const t = topBarStrings(toneContext?.user?.preferredLang);
    const companionName = String(toneContext?.companion?.name ?? "").trim() || "Imotara";
    const current = state.routes[state.index]?.name;
    const go = (route: string) => { setMenuOpen(false); setCardOpen(false); if (route !== current) navigation.navigate(route as never); };
    const entries = menuEntries({ showConnect, trendsBadge, t });
    const menuActive = entries.some((e) => e.route === current);
    const iconBtn = { width: 40, height: 40, borderRadius: 20, alignItems: "center" as const, justifyContent: "center" as const };
    const signedIn = !!user;
    const name = accountName(user);
    const tag = tierTag(displayLicenseTier);
    const paid = tag !== "FREE";
    const gold = "#e8b84a";
    const cardBg = isDark ? "#16131f" : "#ffffff";
    const rowStyle = ({ pressed }: { pressed: boolean }) => ({ flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" });

    const confirmSignOut = () => {
        appAlert(t.signOutQ, t.signOutBody, [
            { text: t.cancel, style: "cancel" },
            { text: t.signOut, style: "destructive", onPress: () => { setCardOpen(false); void signOut?.(); } },
        ]);
    };

    return (
        <View style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ height: TOP_BAR_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: 6, gap: 4 }}>
                <Pressable onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel={t.menu}
                    testID="topbar-menu" hitSlop={6} style={iconBtn}>
                    <Ionicons name="menu-outline" size={26} color={menuActive ? colors.primary : colors.textPrimary} />
                    {trendsBadge > 0 ? <View style={{ position: "absolute", top: 8, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} /> : null}
                </Pressable>

                <View accessibilityRole="tablist" style={{ flexShrink: 1, flexDirection: "row", padding: 3, borderRadius: 999, backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }}>
                    {/* Stars stays MOUNTED (hidden) until allowed: adding a new view to the bar while the person is
                        typing closed the Android keyboard (the first letter makes the guest ⇒ Stars appears). */}
                    {switchEntries(true, companionName).map((e) => {
                        const on = current === e.route;
                        const hidden = e.route === "Stars" && !starsAllowed;
                        // Tapping the Imotara pill while already in the chat opens the companion panel (as the old title did).
                        const press = () => (on && e.route === "Chat" ? openChatCompanion() : go(e.route));
                        return (
                            <Pressable key={e.route} onPress={press} accessibilityRole="tab"
                                accessibilityState={{ selected: on }} accessibilityLabel={e.label} testID={`topbar-${e.route.toLowerCase()}`}
                                style={{ ...(hidden ? { display: "none" as const } : {}), flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 7, paddingHorizontal: narrow ? 12 : 14, borderRadius: 999, backgroundColor: on ? colors.primary : "transparent" }}>
                                {narrow ? null : <Ionicons name={on ? e.icon : (`${e.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={15} color={on ? "#0b0b10" : colors.textSecondary} />}
                                <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: on ? "700" : "500", color: on ? "#0b0b10" : colors.textSecondary }}>{e.label}</Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={{ flex: 1 }} />

                {signedIn ? (
                    <Pressable onPress={() => setCardOpen(true)} accessibilityRole="button"
                        accessibilityLabel={`${t.account}: ${name || user?.email || ""}, ${prettyTier(displayLicenseTier)}`}
                        testID="topbar-account" hitSlop={6} style={{ width: 42, height: 44, alignItems: "center", justifyContent: "center" }}>
                        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: paid ? gold : colors.border, backgroundColor: isDark ? "#2a2540" : "#ece8f8" }}>
                            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>{initialOf(name, user?.email) || "•"}</Text>
                        </View>
                        <View testID="topbar-plan-tag" style={{ position: "absolute", bottom: 0, paddingHorizontal: 4, borderRadius: 6, backgroundColor: paid ? gold : (isDark ? "#3a3550" : "#dcd6ee") }}>
                            <Text style={{ fontSize: 8, fontWeight: "800", letterSpacing: 0.4, color: paid ? "#1a1406" : colors.textPrimary }}>{tag}</Text>
                        </View>
                    </Pressable>
                ) : (
                    <Pressable onPress={() => setCardOpen(true)} accessibilityRole="button" accessibilityLabel={t.signIn}
                        testID="topbar-signin" hitSlop={6}
                        style={{ flexShrink: 0, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.primary }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>{t.signIn}</Text>
                    </Pressable>
                )}

                {current === "Chat" ? (
                    <Pressable onPress={() => openChatMenu()} accessibilityRole="button" accessibilityLabel="More"
                        testID="topbar-more" hitSlop={6} style={{ ...iconBtn, width: 36 }}>
                        <Ionicons name="ellipsis-vertical" size={20} color={colors.textPrimary} />
                    </Pressable>
                ) : null}
            </View>

            <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu">
                    <Pressable onPress={() => {}} style={{ marginTop: insets.top + TOP_BAR_HEIGHT, marginLeft: insets.left + 10, width: 250, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, paddingVertical: 6 }}>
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

            {/* Account card — signed in: who + plan + Settings & account + Sign out · not signed in: the easy sign-in choices */}
            <Modal visible={cardOpen} transparent animationType="fade" onRequestClose={() => setCardOpen(false)}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={() => setCardOpen(false)} accessibilityLabel="Close">
                    <Pressable onPress={() => {}} testID="topbar-account-card" style={{ marginTop: insets.top + TOP_BAR_HEIGHT, alignSelf: "flex-end", marginRight: insets.right + 10, width: Math.min(300, width - 20), borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, paddingVertical: 6 }}>
                        {signedIn ? (
                            <>
                                <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                                    {name ? <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary }}>{name}</Text> : null}
                                    {user?.email ? <Text numberOfLines={1} style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>{user.email}</Text> : null}
                                    <Text style={{ marginTop: 2, fontSize: 12, color: colors.textSecondary }}>{t.signedWith.replace("{p}", providerName(user?.app_metadata?.provider))}</Text>
                                    <View style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <Text style={{ fontSize: 13, color: colors.textSecondary }}>{t.plan}</Text>
                                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: paid ? gold : (isDark ? "#3a3550" : "#dcd6ee") }}>
                                            <Text style={{ fontSize: 12, fontWeight: "700", color: paid ? "#1a1406" : colors.textPrimary }}>{prettyTier(displayLicenseTier)}</Text>
                                        </View>
                                    </View>
                                </View>
                                <Pressable onPress={() => go("Settings")} testID="topbar-card-settings" accessibilityRole="button" style={rowStyle}>
                                    <Ionicons name="settings-outline" size={20} color={colors.textPrimary} />
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.settings}</Text>
                                </Pressable>
                                <Pressable onPress={confirmSignOut} testID="topbar-card-signout" accessibilityRole="button" style={rowStyle}>
                                    <Ionicons name="log-out-outline" size={20} color={colors.textPrimary} />
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.signOut}</Text>
                                </Pressable>
                            </>
                        ) : (
                            <>
                                <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary }}>{t.notSignedIn}</Text>
                                    <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>{t.onPhone}</Text>
                                    <Text style={{ marginTop: 8, fontSize: 13, color: colors.textSecondary }}>{t.plan}: {prettyTier(displayLicenseTier)}{paid ? "" : ` · ${t.freeLimit}`}</Text>
                                </View>
                                <Pressable onPress={() => { setCardOpen(false); void signInWithGoogle?.(); }} testID="topbar-card-google" accessibilityRole="button" style={rowStyle}>
                                    <Ionicons name="logo-google" size={20} color={colors.textPrimary} />
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.google}</Text>
                                </Pressable>
                                {Platform.OS === "ios" && appleSignInAvailable ? (
                                    <Pressable onPress={() => { setCardOpen(false); void signInWithApple?.(); }} testID="topbar-card-apple" accessibilityRole="button" style={rowStyle}>
                                        <Ionicons name="logo-apple" size={20} color={colors.textPrimary} />
                                        <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.apple}</Text>
                                    </Pressable>
                                ) : null}
                                <Pressable onPress={() => { setCardOpen(false); openEmailSignIn(); }} testID="topbar-card-email" accessibilityRole="button" style={rowStyle}>
                                    <Ionicons name="mail-outline" size={20} color={colors.textPrimary} />
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.email}</Text>
                                </Pressable>
                            </>
                        )}
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}
