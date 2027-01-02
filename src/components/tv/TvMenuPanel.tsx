// #368 (owner 31 Dec 2026, TV menu "A · Same as website"): on the TV the chat's ••• opens this panel instead of
// the old list — the same order as the website / phone ☰ menu (#364), sized for a TV and moved with the remote:
//   Plan · Upgrade   ⇥ Sign in with your phone
//   🌐 Language ▾                       ← one change here changes all of Imotara (#362)
//   EXPLORE IMOTARA  [Chat] [Your stars] [Yoga & mudras] [Stories] [Breathing] [Connect when on]
//   YOUR SPACE       History · Trends · Settings · Unsent letter · Grief & loss space · Share · Light ⇄ Dark
//   HELP & SAFETY    🛟 Crisis & safety
// The bottom bar stays exactly as it is. Every word follows the one Imotara language (22 languages).
// The focused item gets a clear outline (light and dark), like the TV alerts (#325).
import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACTIVE_ROW, menuColours } from "../../navigation/menuColors";
import { openPage } from "../../lib/tv/openPage";
import { useColors, useTheme } from "../../theme/ThemeContext";
import { useSettings } from "../../state/SettingsContext";
import { menuStrings, IMOTARA_LANGS, nativeName } from "../../navigation/menuStrings";
import { topBarStrings } from "../../navigation/topBarStrings";
import { langSheetStrings } from "../../navigation/langSheetStrings";
import { tvMenuStrings } from "../../navigation/tvMenuStrings";
import { TOKENS_ROUTE, exploreTiles, menuEntries, type ExploreTile } from "../../navigation/topBarModel";
import { useTokensOn } from "../../payments/useTokensOn";
import { openChangesNotice, useChangesNoticeMenu } from "../../notice/changesNotice";
import { TOKENS_EN } from "../../payments/tokenStatus";
import { openTokens } from "../../payments/tokensBus";
import { useTvMenuFlags } from "../../navigation/tvMenuFlags";
import { screenText } from "../../lib/lang/screenText";
import { shareCopy } from "../../lib/growth/shareImotara";

export const TV_CRISIS_PROTOCOL_URL = "https://www.imotara.com/crisis-protocol";
const SETTINGS_EN = { signInWithPhone: "Sign in with your phone", themeLight: "Light", themeDark: "Dark" };

type Props = {
    visible: boolean;
    onClose: () => void;
    current?: string;
    onNavigate: (route: string) => void;
    onBreathing: () => void;
    onUnsent: () => void;
    onShare: () => void;
    griefMode: boolean;
    onGrief: () => void;
    signedIn: boolean;
    onSignIn: () => void;
    onSignOut: () => void;
    planName: string;
    paid: boolean;
    onUpgrade: () => void;
};

/** One remote-focusable item with a clear outline when focused. */
function TvItem({ children, onPress, testID, label, style, preferred }: {
    children: React.ReactNode; onPress: () => void; testID?: string; label?: string; style?: object; preferred?: boolean;
}) {
    const colors = useColors();
    const [focused, setFocused] = useState(false);
    return (
        <Pressable onPress={onPress} testID={testID} accessibilityRole="button" accessibilityLabel={label}
            hasTVPreferredFocus={preferred} focusable
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={({ pressed }) => [{ borderWidth: 3, borderColor: focused ? colors.primary : "transparent", borderRadius: 14, opacity: pressed ? 0.85 : 1 }, style]}>
            {children}
        </Pressable>
    );
}

export default function TvMenuPanel(p: Props) {
    const colors = useColors();
    const { isDark, toggleTheme } = useTheme();
    const { width, height } = useWindowDimensions();
    const { toneContext, setToneContext } = useSettings() as any;
    const flags = useTvMenuFlags();
    const [langOpen, setLangOpen] = useState(false);
    const lang = toneContext?.user?.preferredLang;
    const m = menuStrings(lang);
    const t = topBarStrings(lang);
    const ls = langSheetStrings(lang);
    const tv = tvMenuStrings(lang);
    const st = screenText("settings", lang, SETTINGS_EN);
    const chosen = String(lang ?? "auto");
    const langLabel = chosen === "auto" ? "Auto" : nativeName(chosen);
    const tiles = exploreTiles({ starsAllowed: flags.starsAllowed, showYoga: flags.showYoga, showStories: flags.showStories, showConnect: flags.showConnect, m });
    // #361 step 28: tokens on ⇒ a "Tokens" row (the TV Tokens page, mock-up G) and no "Upgrade".
    const tokensOnNow = useTokensOn();
    const noticeLabel = useChangesNoticeMenu(); // #361 step 32: "What's changing" until Day 30
    const entries = menuEntries({ trendsBadge: flags.trendsBadge, t, m, tokensLabel: tokensOnNow ? screenText("tokens", lang, TOKENS_EN).menuTokens : undefined });
    const cardBg = isDark ? "#16131f" : "#ffffff";
    const fg = colors.textPrimary;
    const close = () => { setLangOpen(false); p.onClose(); };
    const then = (f: () => void) => () => { setLangOpen(false); p.onClose(); f(); };
    const openTile = (tile: ExploreTile) => (tile.key === "breathing" ? p.onBreathing() : p.onNavigate(tile.route));
    const pickLang = (code: string) => {
        setLangOpen(false);
        if (code === chosen) return;
        // the ONE Imotara language (#362): chat, voice, menus, Stars, Yoga, Stories all follow
        setToneContext?.({ ...(toneContext || {}), user: { ...(toneContext?.user || {}), preferredLang: code } });
    };
    const head = (label: string, testID?: string) => (
        <Text testID={testID} style={{ marginTop: 14, marginBottom: 6, marginLeft: 4, fontSize: 12, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", color: colors.textSecondary }}>{label}</Text>
    );
    // owner 02 Jan 2027, pick B (= website ☰): each row icon sits in a small square of its own colour;
    // the open screen's row is violet with a side bar. Text stays fg (readable in light and dark).
    const row = (key: string, icon: React.ReactNode, label: string, onPress: () => void, on = false) => (
        <TvItem key={key} onPress={onPress} testID={`tvmenu-${key}`} label={label} style={{ width: "49%" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 11, backgroundColor: on ? ACTIVE_ROW.bg(isDark) : "transparent" }}>
                {icon}
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: on ? "700" : "400", color: fg }}>{label}</Text>
                {on ? <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: ACTIVE_ROW.bar(isDark) }} /> : null}
            </View>
        </TvItem>
    );
    const ic = (name: keyof typeof Ionicons.glyphMap, key: string) => {
        const c = menuColours(key, isDark);
        return (
            <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.chip }}>
                <Ionicons name={name} size={20} color={c.icon} />
            </View>
        );
    };
    const emojiChip = (emoji: string, key: string) => (
        <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: menuColours(key, isDark).chip }}>
            <Text style={{ fontSize: 18 }}>{emoji}</Text>
        </View>
    );
    const panelW = Math.min(520, Math.round(width * 0.56));

    return (
        <Modal visible={p.visible} transparent animationType="fade" onRequestClose={() => (langOpen ? setLangOpen(false) : close())} supportedOrientations={["portrait", "landscape"]}>
            <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "flex-end" }}>
                <View testID="tvmenu-panel" style={{ marginTop: 16, marginRight: 20, width: panelW, maxHeight: height - 32, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: cardBg, overflow: "hidden" }}>
                    {langOpen ? (
                        <View testID="tvmenu-lang-sheet" style={{ padding: 16 }}>
                            <Text style={{ fontSize: 19, fontWeight: "700", color: fg }}>🌐 {ls.title}</Text>
                            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2, marginBottom: 10 }}>{ls.forAll}</Text>
                            <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                                {IMOTARA_LANGS.map((l, i) => {
                                    const on = l.code === chosen;
                                    return (
                                        <TvItem key={l.code} onPress={() => pickLang(l.code)} testID={`tvmenu-lang-${l.code}`} label={l.native}
                                            preferred={on || (chosen === "auto" && i === 0)}>
                                            <View style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : "transparent" }}>
                                                <Text style={{ fontSize: 16, fontWeight: on ? "700" : "500", color: on ? colors.onPrimary : fg }}>{l.native}</Text>
                                            </View>
                                        </TvItem>
                                    );
                                })}
                            </ScrollView>
                            <TvItem onPress={() => setLangOpen(false)} testID="tvmenu-lang-close" label={ls.close} style={{ alignSelf: "flex-end", marginTop: 10 }}>
                                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.primary, paddingVertical: 6, paddingHorizontal: 12 }}>{ls.close}</Text>
                            </TvItem>
                        </View>
                    ) : (
                        <ScrollView contentContainerStyle={{ padding: 14 }}>
                            <View testID="tvmenu-plan" style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, paddingBottom: 8, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                                <Text style={{ fontSize: 16, color: colors.textSecondary }}>{t.plan}:</Text>
                                <Text style={{ fontSize: 16, fontWeight: "700", color: fg }}>{p.paid ? `★ ${p.planName}` : p.planName}</Text>
                                {!p.paid && !tokensOnNow ? (
                                    <TvItem onPress={then(p.onUpgrade)} testID="tvmenu-upgrade" label={t.upgrade}>
                                        <Text style={{ fontSize: 16, fontWeight: "600", color: colors.primary, paddingHorizontal: 6, paddingVertical: 2 }}>· {t.upgrade} ›</Text>
                                    </TvItem>
                                ) : null}
                                <View style={{ flex: 1 }} />
                                <TvItem onPress={then(p.signedIn ? p.onSignOut : p.onSignIn)} testID={p.signedIn ? "tvmenu-signout" : "tvmenu-signin"} label={p.signedIn ? m.signOut : st.signInWithPhone}>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                                        {ic(p.signedIn ? "log-out-outline" : "log-in-outline", p.signedIn ? "Settings" : "unsent")}
                                        <Text style={{ fontSize: 16, fontWeight: "600", color: p.signedIn ? fg : colors.primary }}>{p.signedIn ? m.signOut : st.signInWithPhone}</Text>
                                    </View>
                                </TvItem>
                            </View>

                            <TvItem onPress={() => setLangOpen(true)} testID="tvmenu-language" label={`${ls.language}: ${langLabel}`} preferred style={{ marginTop: 10 }}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: isDark ? "rgba(139,92,246,0.45)" : "rgba(109,40,217,0.35)", backgroundColor: isDark ? "rgba(139,92,246,0.10)" : "rgba(109,40,217,0.04)" }}>
                                    <Text style={{ fontSize: 19 }}>🌐</Text>
                                    <Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: fg }}>{ls.language}</Text>
                                    <Text testID="tvmenu-language-value" style={{ fontSize: 17, fontWeight: "700", color: isDark ? "#ddd6fe" : "#6d28d9" }}>{langLabel} ▾</Text>
                                </View>
                            </TvItem>

                            {head(m.explore, "tvmenu-explore")}
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                                {tiles.map((tile) => {
                                    const on = tile.key !== "breathing" && tile.key !== "chat" && p.current === tile.route;
                                    const tc = menuColours(tile.key, isDark);
                                    return (
                                        <TvItem key={tile.key} onPress={then(() => openTile(tile))} testID={`tvmenu-tile-${tile.key}`} label={tile.label} style={{ width: "18.6%" }}>
                                            <View style={{ minHeight: 76, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, paddingHorizontal: 3, borderRadius: 11, borderWidth: on ? 2 : 1, borderColor: on ? tc.tileBorderOn : tc.tileBorder, backgroundColor: on ? tc.tileBgOn : tc.tileBg }}>
                                                <View style={{ padding: 5, borderRadius: 9, backgroundColor: tc.chip }}>
                                                    <Ionicons name={tile.icon} size={24} color={tc.icon} />
                                                </View>
                                                <Text numberOfLines={2} style={{ textAlign: "center", fontSize: 13, lineHeight: 16, color: fg }}>{tile.label}</Text>
                                            </View>
                                        </TvItem>
                                    );
                                })}
                            </View>

                            {head(m.yourSpace, "tvmenu-yourspace")}
                            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 2 }}>
                                {entries.map((e) => row(e.route.toLowerCase(), ic(e.icon, e.route), e.badge ? `${e.label} (${e.badge})` : e.label, then(() => (e.route === TOKENS_ROUTE ? void openTokens() : p.onNavigate(e.route))), p.current === e.route))}
                                {row("unsent", ic("pencil-outline", "unsent"), tv.unsent, then(p.onUnsent))}
                                {row("grief", ic(p.griefMode ? "heart" : "heart-outline", "grief"), p.griefMode ? tv.griefExit : tv.grief, then(p.onGrief), p.griefMode)}
                                {row("share", ic("share-social-outline", "share"), shareCopy(lang).menu, then(p.onShare))}
                                {row("theme", ic(isDark ? "sunny-outline" : "moon-outline", "theme"), `${st.themeLight} ⇄ ${st.themeDark}`, then(toggleTheme))}
                            </View>

                            {head(m.helpSafety)}
                            {noticeLabel ? (
                                <TvItem onPress={then(() => { openChangesNotice(); })} testID="tvmenu-whats-changing" label={noticeLabel}>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 10 }}>
                                        {emojiChip("📣", "notice")}
                                        <Text style={{ fontSize: 16, color: fg }}>{noticeLabel}</Text>
                                    </View>
                                </TvItem>
                            ) : null}
                            <TvItem onPress={then(() => openPage(TV_CRISIS_PROTOCOL_URL))} testID="tvmenu-crisis-protocol" label={m.crisis}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 10 }}>
                                    {emojiChip("🛟", "crisis")}
                                    <Text style={{ fontSize: 16, color: fg }}>{m.crisis}</Text>
                                </View>
                            </TvItem>
                        </ScrollView>
                    )}
                </View>
            </View>
        </Modal>
    );
}
