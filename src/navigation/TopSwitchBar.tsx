// #354 (owner 28 Dec 2026, design C + "one bar, name in switch" + account variant A): phones have NO
// bottom tab bar and the chat has NO second header row. One slim bar at the top instead:
//   ☰ (History · Trends · Connect when on · Settings)   [ Imotara | Stars ]   account   ⋯ (chat only)
// account = first letter in a circle + tiny FREE/PLUS tag (gold ring when paid); not signed in = "Sign in".
// Tapping it opens the account card (name, email, plan, Settings & account, Sign out) or the sign-in choices.
// It is the tab navigator's own tabBar (tabBarPosition "top"), so every screen stays registered and
// every existing navigate("History") etc. keeps working. TV keeps its old bottom bar (unchanged).
import React, { useCallback, useRef, useState } from "react";
import { useTokensOn } from "../payments/useTokensOn";
import { TOKENS_EN } from "../payments/tokenStatus";
import { openTokens } from "../payments/tokensBus";
import { openChangesNotice, useChangesNoticeMenu } from "../notice/changesNotice";
import { screenText } from "../lib/lang/screenText";
import { Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useAuth } from "../auth/AuthContext";
import { appAlert } from "../lib/tv/appAlert";
import { openEmailSignIn } from "../auth/emailSignInBus";
import { useHistoryStore } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { prettyTier } from "../licensing/featureGates";
import { accountName, initialOf, providerName, tierTag, topBarStrings } from "./topBarStrings";
import { openChatBreathing, openChatCompanion, openChatMenu, openChatUpgrade, useChatTipsWaiting } from "./chatBridge";
import { IMOTARA_LANGS, menuStrings, nativeName } from "./menuStrings";
import { langSheetStrings } from "./langSheetStrings";

import { ACTIVE_ROW, menuColours } from "./menuColors";
import { TOKENS_ROUTE, TOP_BAR_HEIGHT, exploreTiles, menuEntries, switchEntries, type ExploreTile } from "./topBarModel";

type Colors = { background: string; surfaceSoft: string; border: string; primary: string; onPrimary: string; textPrimary: string; textSecondary: string };

// Colours from the approved mock-up (acct354 · A): filled indigo letter circle, green ring = Free, gold ring = paid.
export const AVATAR_FILL = "#4f46e5";
export const RING_FREE = "#22c55e";
export const GOLD = "#fbbf24";
export const CRISIS_PROTOCOL_URL = "https://www.imotara.com/crisis-protocol";

function Avatar({ letter, paid, size }: { letter: string; paid: boolean; size: number }) {
    return (
        <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: AVATAR_FILL, borderWidth: 2, borderColor: paid ? GOLD : RING_FREE }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: Math.round(size * 0.45) }}>{letter || "•"}</Text>
        </View>
    );
}

export default function TopSwitchBar({
    state, navigation, colors, isDark, starsAllowed, showConnect, trendsBadge, showYoga = false, showStories = false,
}: BottomTabBarProps & { colors: Colors; isDark: boolean; starsAllowed: boolean; showConnect: boolean; trendsBadge: number; showYoga?: boolean; showStories?: boolean }) {
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const narrow = width < 380;
    const [menuOpen, setMenuOpen] = useState(false);
    const [cardOpen, setCardOpen] = useState(false);
    const [langOpen, setLangOpen] = useState(false);
    // 🔴 iPhone (owner 01 Jan, TestFlight 1.8.2): iOS cannot show a new window (language list, Tokens, a sign-in
    // sheet, the notice, the browser) while the ☰ menu or the account card is still open or still closing — the
    // refused window stayed stuck, invisible, on top, and after that NO tap opened anything. So: close first, and
    // open the next thing only once the menu has really gone (Modal onDismiss on iOS; a short wait as a backstop).
    const afterClose = useRef<null | (() => void)>(null);
    const runAfterClose = useCallback(() => { const f = afterClose.current; afterClose.current = null; f?.(); }, []);
    const closeThen = (fn: () => void) => {
        afterClose.current = fn;
        setMenuOpen(false); setCardOpen(false);
        setTimeout(() => { if (afterClose.current === fn) runAfterClose(); }, Platform.OS === "ios" ? 700 : 0);
    };
    const { user, signOut, signInWithGoogle, signInWithApple, appleSignInAvailable } = useAuth() as any;
    const { displayLicenseTier } = useHistoryStore() as any;
    const { toneContext, setToneContext, licenseExpiresAt } = useSettings() as any;
    const tipsWaiting = useChatTipsWaiting();
    const lang = toneContext?.user?.preferredLang;
    const t = topBarStrings(lang);
    // #364 (owner 31 Dec 2026, design A = the website): menu words + the 🌐 row's words, 22 languages.
    const m = menuStrings(lang);
    const ls = langSheetStrings(lang);
    const chosenLang = String(lang ?? "auto");
    const langLabel = chosenLang === "auto" ? "Auto" : nativeName(chosenLang);
    const companionName = String(toneContext?.companion?.name ?? "").trim() || "Imotara";
    const current = state.routes[state.index]?.name;
    // #361 step 28: tokens on ⇒ a "Tokens" row, and no "Upgrade" (Plus is not sold with tokens).
    const tokensOnNow = useTokensOn();
    const noticeLabel = useChangesNoticeMenu(); // #361 step 32: "What's changing" until Day 30
    const go = (route: string) => {
        if (route === TOKENS_ROUTE) { closeThen(() => { void openTokens(); }); return; }
        setMenuOpen(false); setCardOpen(false);
        if (route !== current) navigation.navigate(route as never);
    };
    const entries = menuEntries({ trendsBadge, t, m, tokensLabel: tokensOnNow ? screenText("tokens", lang, TOKENS_EN).menuTokens : undefined });
    const tiles = exploreTiles({ starsAllowed, showYoga, showStories, showConnect, m });
    const menuActive = entries.some((e) => e.route === current) || ["Yoga", "Stories", "Connect"].includes(String(current));
    const pickLang = (code: string) => {
        setLangOpen(false);
        if (code === chosenLang) return;
        // the ONE Imotara language (#362): chat replies, voice, menus, Stars, Yoga, Stories all follow
        setToneContext?.({ ...(toneContext || {}), user: { ...(toneContext?.user || {}), preferredLang: code } });
    };
    const openTile = (tile: ExploreTile) => {
        if (tile.key !== "breathing") { go(tile.route); return; }
        if (current !== "Chat") navigation.navigate("Chat" as never);
        closeThen(() => { setTimeout(() => { openChatBreathing(); }, current === "Chat" ? 0 : 350); });
    };
    const sectionHead = (label: string, testID?: string) => (
        <Text testID={testID} style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: colors.textSecondary }}>{label}</Text>
    );
    const iconBtn = { width: 40, height: 40, borderRadius: 20, alignItems: "center" as const, justifyContent: "center" as const };
    const signedIn = !!user;
    const name = accountName(user);
    const letter = initialOf(name, user?.email);
    const tag = tierTag(displayLicenseTier);
    const paid = tag !== "FREE";
    const planName = prettyTier(displayLicenseTier);
    const renewDate = (() => {
        if (!paid || !licenseExpiresAt) return "";
        const d = new Date(licenseExpiresAt);
        if (isNaN(d.getTime())) return "";
        try { return d.toLocaleDateString(lang || "en", { day: "numeric", month: "short" }); } catch { return d.toDateString().slice(4, 10); }
    })();
    const cardBg = isDark ? "#16131f" : "#ffffff";
    const boxBg = isDark ? "#211d30" : "#f1eff8";
    const danger = "#f87171";
    const rowStyle = ({ pressed }: { pressed: boolean }) => ({ flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 11, paddingHorizontal: 6, borderRadius: 10, backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" });
    // owner 02 Jan 2027, pick B (= website ☰): a row icon sits in a small square of its own colour
    const chip = (key: string, icon: keyof typeof Ionicons.glyphMap | React.ReactNode, size = 18) => {
        const c = menuColours(key, isDark);
        return (
            <View style={{ width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.chip }}>
                {typeof icon === "string" ? <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={size} color={c.icon} /> : icon}
            </View>
        );
    };
    const bigBtn = (primary: boolean) => ({ pressed }: { pressed: boolean }) => ({ flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8, marginTop: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: primary ? "#2563eb" : colors.border, backgroundColor: primary ? "#2563eb" : "transparent", opacity: pressed ? 0.8 : 1 });

    const confirmSignOut = (then?: () => void) => {
        appAlert(t.signOutQ, t.signOutBody, [
            { text: t.cancel, style: "cancel" },
            { text: t.signOut, style: "destructive", onPress: () => { setCardOpen(false); void Promise.resolve(signOut?.()).then(() => then?.()); } },
        ]);
    };
    const upgrade = () => {
        if (current !== "Chat") navigation.navigate("Chat" as never);
        closeThen(() => { setTimeout(() => { if (!openChatUpgrade()) navigation.navigate("Settings" as never); }, current === "Chat" ? 0 : 350); });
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
                    {switchEntries(true, companionName, m.starsShort).map((e) => {
                        const on = current === e.route;
                        const hidden = e.route === "Stars" && !starsAllowed;
                        // Tapping the Imotara pill while already in the chat opens the companion panel (as the old title did).
                        const press = () => (on && e.route === "Chat" ? openChatCompanion() : go(e.route));
                        return (
                            <Pressable key={e.route} onPress={press} accessibilityRole="tab"
                                accessibilityState={{ selected: on }} accessibilityLabel={e.label} testID={`topbar-${e.route.toLowerCase()}`}
                                style={{ ...(hidden ? { display: "none" as const } : {}), flexShrink: 1, flexDirection: "row", alignItems: "center", gap: narrow ? 4 : 6, paddingVertical: 7, paddingHorizontal: narrow ? 10 : 14, borderRadius: 999, backgroundColor: on ? colors.primary : "transparent" }}>
                                {/* mock-up: the small 💬 / ✨ icon is always there, also on small phones */}
                                <Ionicons name={on ? e.icon : (`${e.icon}-outline` as keyof typeof Ionicons.glyphMap)} size={narrow ? 14 : 15} color={on ? colors.onPrimary : colors.textSecondary} />
                                <Text numberOfLines={1} style={{ fontSize: narrow ? 14 : 15, fontWeight: on ? "700" : "500", color: on ? colors.onPrimary : colors.textSecondary }}>{e.label}</Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={{ flex: 1 }} />

                {signedIn ? (
                    <Pressable onPress={() => setCardOpen(true)} accessibilityRole="button"
                        accessibilityLabel={`${t.account}: ${name || user?.email || ""}, ${planName}`}
                        testID="topbar-account" hitSlop={6} style={{ width: 40, height: 46, alignItems: "center", justifyContent: "center" }}>
                        <Avatar letter={letter} paid={paid} size={30} />
                        <View testID="topbar-plan-tag" style={{ position: "absolute", bottom: 0, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 5, backgroundColor: paid ? GOLD : "#3a3550" }}>
                            <Text style={{ fontSize: 8, fontWeight: "800", letterSpacing: 0.3, color: paid ? "#1a1200" : "#dddddd" }}>{tag}</Text>
                        </View>
                    </Pressable>
                ) : (
                    <Pressable onPress={() => setCardOpen(true)} accessibilityRole="button" accessibilityLabel={t.signIn}
                        testID="topbar-signin" hitSlop={6}
                        style={{ flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: narrow ? 8 : 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.primary }}>
                        <Ionicons name="log-in-outline" size={narrow ? 15 : 16} color={colors.primary} />
                        <Text numberOfLines={1} style={{ fontSize: narrow ? 13 : 14, fontWeight: "700", color: colors.primary }}>{t.signIn}</Text>
                    </Pressable>
                )}

                {current === "Chat" ? (
                    <Pressable onPress={() => openChatMenu()} accessibilityRole="button" accessibilityLabel="More"
                        testID="topbar-more" hitSlop={6} style={{ ...iconBtn, width: 36 }}>
                        <Ionicons name="ellipsis-horizontal" size={22} color={colors.textPrimary} />
                        {tipsWaiting > 0 ? <View testID="topbar-more-dot" style={{ position: "absolute", top: 8, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: RING_FREE }} /> : null}
                    </Pressable>
                ) : null}
            </View>

            {/* ☰ — mock-up: "Plan: Free · Upgrade ›" on top, then History · Trends · Connect (when on) · Settings & account */}
            <Modal visible={menuOpen} transparent animationType="fade" onDismiss={runAfterClose} onRequestClose={() => setMenuOpen(false)} supportedOrientations={["portrait", "landscape"]}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu">
                    <Pressable onPress={() => {}} testID="topbar-menu-panel" style={{ marginTop: insets.top + TOP_BAR_HEIGHT, marginLeft: insets.left + 10, width: Math.min(312, width - 20), maxHeight: height - insets.top - insets.bottom - TOP_BAR_HEIGHT - 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, overflow: "hidden" }}>
                        <ScrollView contentContainerStyle={{ paddingVertical: 6 }} bounces={false}>
                        <View testID="topbar-menu-plan" style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                            <Text style={{ fontSize: 15, color: colors.textSecondary }}>{t.plan}:</Text>
                            <Text style={{ fontSize: 15, fontWeight: "700", color: paid ? GOLD : colors.textPrimary }}>{paid ? `★ ${planName}` : planName}</Text>
                            {!paid && !tokensOnNow ? (
                                <Pressable onPress={upgrade} testID="topbar-menu-upgrade" accessibilityRole="button" hitSlop={8}>
                                    <Text style={{ fontSize: 15, color: colors.primary, fontWeight: "600" }}>· {t.upgrade} ›</Text>
                                </Pressable>
                            ) : null}
                        </View>
                        {/* #362/#364: the language first — one change here changes all of Imotara */}
                        <Pressable onPress={() => closeThen(() => setLangOpen(true))} testID="topbar-menu-language" accessibilityRole="button" accessibilityLabel={`${ls.language}: ${langLabel}`}
                            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 10, marginTop: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: isDark ? "rgba(139,92,246,0.45)" : "rgba(109,40,217,0.35)", backgroundColor: pressed ? (isDark ? "rgba(139,92,246,0.18)" : "rgba(109,40,217,0.08)") : (isDark ? "rgba(139,92,246,0.10)" : "rgba(109,40,217,0.04)") })}>
                            <Text style={{ fontSize: 17 }}>🌐</Text>
                            <Text style={{ flex: 1, fontSize: 15, fontWeight: "600", color: colors.textPrimary }}>{ls.language}</Text>
                            <Text testID="topbar-menu-language-value" style={{ fontSize: 15, fontWeight: "700", color: isDark ? "#ddd6fe" : "#6d28d9" }}>{langLabel} ▾</Text>
                        </Pressable>
                        {sectionHead(m.explore, "topbar-menu-explore")}
                        <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, gap: 6 }}>
                            {tiles.map((tile) => {
                                const on = tile.key !== "breathing" && tile.key !== "chat" && current === tile.route;
                                const tc = menuColours(tile.key, isDark);
                                return (
                                    <Pressable key={tile.key} onPress={() => openTile(tile)} accessibilityRole="button" accessibilityLabel={tile.label}
                                        testID={`topbar-tile-${tile.key}`}
                                        style={({ pressed }) => ({ width: "31.5%", minHeight: 74, alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? tc.tileBorderOn : tc.tileBorder, backgroundColor: on || pressed ? tc.tileBgOn : tc.tileBg })}>
                                        <View style={{ padding: 5, borderRadius: 9, backgroundColor: tc.chip }}>
                                            <Ionicons name={tile.icon} size={22} color={tc.icon} />
                                        </View>
                                        <Text numberOfLines={2} style={{ textAlign: "center", fontSize: 12, lineHeight: 15, fontWeight: on ? "700" : "500", color: colors.textPrimary }}>
                                            {tile.label}{tile.isNew ? <Text style={{ fontSize: 9, fontWeight: "800", color: RING_FREE }}>{"  NEW"}</Text> : null}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                        <View style={{ height: 0.5, backgroundColor: colors.border, marginTop: 10 }} />
                        {sectionHead(m.yourSpace)}
                        {entries.map((e) => {
                            const on = current === e.route;
                            return (
                                <Pressable key={e.route} onPress={() => go(e.route)} accessibilityRole="button" accessibilityLabel={e.label}
                                    testID={`topbar-menu-${e.route.toLowerCase()}`}
                                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: on ? ACTIVE_ROW.bg(isDark) : pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" })}>
                                    {chip(e.route, e.icon)}
                                    <Text style={{ flex: 1, fontSize: 16, fontWeight: on ? "700" : "500", color: colors.textPrimary }}>{e.label}</Text>
                                    {e.badge ? (
                                        <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                                            <Text style={{ color: colors.onPrimary, fontSize: 11, fontWeight: "700" }}>{e.badge}</Text>
                                        </View>
                                    ) : null}
                                    {on ? <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: ACTIVE_ROW.bar(isDark) }} /> : null}
                                </Pressable>
                            );
                        })}
                        <View style={{ height: 0.5, backgroundColor: colors.border, marginTop: 4 }} />
                        {sectionHead(m.helpSafety)}
                        {noticeLabel ? (
                            <Pressable onPress={() => closeThen(() => { openChangesNotice(); })}
                                accessibilityRole="button" accessibilityLabel={noticeLabel} testID="topbar-menu-whats-changing"
                                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" })}>
                                {chip("notice", "megaphone-outline")}
                                <Text style={{ flex: 1, fontSize: 16, fontWeight: "500", color: colors.textPrimary }}>{noticeLabel}</Text>
                            </Pressable>
                        ) : null}
                        {/* #344 ③ (owner 28 Dec, WA ESHB 2225 §5): the published crisis & self-harm protocol, opened inside the app */}
                        <Pressable onPress={() => closeThen(() => { void WebBrowser.openBrowserAsync(CRISIS_PROTOCOL_URL); })}
                            accessibilityRole="link" accessibilityLabel={m.crisis} testID="topbar-menu-crisis-protocol"
                            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" })}>
                            {chip("crisis", <Text style={{ fontSize: 17 }}>🛟</Text>)}
                            <Text style={{ flex: 1, fontSize: 16, fontWeight: "500", color: colors.textPrimary }}>{m.crisis}</Text>
                        </Pressable>
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* #364: the 🌐 list — the 22 languages, each in its own script (same list as the website and Settings) */}
            <Modal visible={langOpen} transparent animationType="fade" onRequestClose={() => setLangOpen(false)} supportedOrientations={["portrait", "landscape"]}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 16 }} onPress={() => setLangOpen(false)} accessibilityLabel={ls.close}>
                    <Pressable onPress={() => {}} testID="topbar-lang-sheet" style={{ width: Math.min(420, width - 32), maxHeight: height - insets.top - insets.bottom - 48, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, padding: 16 }}>
                        <Text style={{ fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>🌐 {ls.title}</Text>
                        <Text style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 2, marginBottom: 12 }}>{ls.forAll}</Text>
                        <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                            {IMOTARA_LANGS.map((l) => {
                                const on = l.code === chosenLang;
                                return (
                                    <Pressable key={l.code} onPress={() => pickLang(l.code)} testID={`topbar-lang-${l.code}`} accessibilityRole="button" accessibilityState={{ selected: on }}
                                        style={({ pressed }) => ({ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : pressed ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") : "transparent" })}>
                                        <Text style={{ fontSize: 15, fontWeight: on ? "700" : "500", color: on ? colors.onPrimary : colors.textPrimary }}>{l.native}</Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                        <Pressable onPress={() => setLangOpen(false)} testID="topbar-lang-close" accessibilityRole="button" style={{ alignSelf: "flex-end", marginTop: 12, paddingVertical: 8, paddingHorizontal: 14 }}>
                            <Text style={{ fontSize: 15, fontWeight: "600", color: colors.primary }}>{ls.close}</Text>
                        </Pressable>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* Account card — mock-up acct354: signed in = avatar + who + plan box + Settings & account · Switch account · Sign out (red);
                not signed in = person icon + "chats stay on this phone" + plan box + Google (blue) · Apple (iOS) · email */}
            <Modal visible={cardOpen} transparent animationType="fade" onDismiss={runAfterClose} onRequestClose={() => setCardOpen(false)} supportedOrientations={["portrait", "landscape"]}>
                <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={() => setCardOpen(false)} accessibilityLabel="Close">
                    <Pressable onPress={() => {}} testID="topbar-account-card" style={{ marginTop: insets.top + TOP_BAR_HEIGHT, alignSelf: "flex-end", marginRight: insets.right + 10, width: Math.min(330, width - 20), borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, padding: 14 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 }}>
                            {signedIn ? <Avatar letter={letter} paid={paid} size={44} /> : (
                                <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: isDark ? "#25213a" : "#ece8f8", borderWidth: 2, borderColor: isDark ? "#555" : "#ccc" }}>
                                    <Ionicons name="person-outline" size={22} color={colors.textPrimary} />
                                </View>
                            )}
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary }}>{signedIn ? (name || user?.email) : t.notSignedIn}</Text>
                                {signedIn ? (
                                    <>
                                        {user?.email && name ? <Text numberOfLines={1} style={{ fontSize: 12.5, color: colors.textSecondary }}>{user.email}</Text> : null}
                                        <Text numberOfLines={1} style={{ fontSize: 12.5, color: colors.textSecondary }}>{t.signedWith.replace("{p}", providerName(user?.app_metadata?.provider))}</Text>
                                    </>
                                ) : <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>{t.onPhone}</Text>}
                            </View>
                        </View>
                        <View testID="topbar-card-plan" style={{ flexDirection: "row", alignItems: "baseline", gap: 8, backgroundColor: boxBg, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, marginBottom: 6 }}>
                            <Text style={{ fontSize: 14, color: colors.textSecondary }}>{t.plan}</Text>
                            <Text style={{ fontSize: 14, fontWeight: "700", color: paid ? GOLD : colors.textPrimary }}>{paid ? `★ ${planName}` : planName}</Text>
                            <Text style={{ marginLeft: "auto", fontSize: 12, color: colors.textSecondary }}>{paid ? (renewDate ? t.renews.replace("{d}", renewDate) : "") : t.freeLimit}</Text>
                        </View>
                        {signedIn ? (
                            <>
                                <Pressable onPress={() => go("Settings")} testID="topbar-card-settings" accessibilityRole="button" style={rowStyle}>
                                    {chip("Settings", "settings-outline", 17)}
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.settings}</Text>
                                </Pressable>
                                <Pressable onPress={() => confirmSignOut(() => setCardOpen(true))} testID="topbar-card-switch" accessibilityRole="button" style={rowStyle}>
                                    {chip("unsent", "swap-horizontal-outline", 17)}
                                    <Text style={{ fontSize: 15, color: colors.textPrimary }}>{t.switchAccount}</Text>
                                </Pressable>
                                <Pressable onPress={() => confirmSignOut()} testID="topbar-card-signout" accessibilityRole="button" style={rowStyle}>
                                    {chip("crisis", "log-out-outline", 17)}
                                    <Text style={{ fontSize: 15, color: danger }}>{t.signOut}</Text>
                                </Pressable>
                            </>
                        ) : (
                            <>
                                <Pressable onPress={() => closeThen(() => { void signInWithGoogle?.(); })} testID="topbar-card-google" accessibilityRole="button" style={bigBtn(true)}>
                                    <Ionicons name="logo-google" size={18} color="#fff" />
                                    <Text style={{ fontSize: 15, fontWeight: "600", color: "#fff" }}>{t.google}</Text>
                                </Pressable>
                                {Platform.OS === "ios" && appleSignInAvailable ? (
                                    <Pressable onPress={() => closeThen(() => { void signInWithApple?.(); })} testID="topbar-card-apple" accessibilityRole="button" style={bigBtn(false)}>
                                        <Ionicons name="logo-apple" size={18} color={colors.textPrimary} />
                                        <Text style={{ fontSize: 15, fontWeight: "600", color: colors.textPrimary }}>{t.apple}</Text>
                                    </Pressable>
                                ) : null}
                                <Pressable onPress={() => closeThen(() => { openEmailSignIn(); })} testID="topbar-card-email" accessibilityRole="button" style={bigBtn(false)}>
                                    <Ionicons name="mail-outline" size={18} color={colors.textPrimary} />
                                    <Text style={{ fontSize: 15, fontWeight: "600", color: colors.textPrimary }}>{t.email}</Text>
                                </Pressable>
                            </>
                        )}
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}
