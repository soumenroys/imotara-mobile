// #361 step 32: the full "What's changing" notice, inside the app (phone, tablet, TV) — the same words as
// www.imotara.com/whats-changing, built by the website for THIS person (their lines highlighted).
// Native, not a web page: the browser sheet isn't signed in, so it would show someone else's lines.
// Mounted once (App.tsx). Opened by the chat card's "See what changes" and the menu rows.
// TV: Back closes it; only the links the TV can show (Terms, Privacy) are offered — TV has no browser.
import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors, useTheme } from "../theme/ThemeContext";
import { openPage } from "../lib/tv/openPage";
import { isTvViewablePage } from "../components/tv/TvPageHost";
import { RTL_LANGS, getChangesNotice, subscribeChangesNotice, subscribeOpenChangesNotice, type ChangesNotice } from "./changesNotice";

export default function ChangesNoticeModal() {
    const colors = useColors();
    const { isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState(false);
    const [n, setN] = useState<ChangesNotice | null>(getChangesNotice());
    useEffect(() => subscribeChangesNotice((x) => { setN(x); if (!x) setOpen(false); }), []);
    useEffect(() => subscribeOpenChangesNotice(() => setOpen(true)), []);
    // 🔴 iPhone (owner 01 Jan, TestFlight 1.8.2): the window stays mounted and is hidden with visible={false} —
    // removing a window while it was still showing left a dead window on top on iOS (no menu opened after).
    if (!n) return <Modal visible={false} onRequestClose={() => setOpen(false)} supportedOrientations={["portrait", "landscape"]}><View /></Modal>;

    const tv = Platform.isTV;
    const rtl = RTL_LANGS.includes(n.lang);
    const dir = { writingDirection: rtl ? ("rtl" as const) : ("ltr" as const), textAlign: rtl ? ("right" as const) : ("left" as const) };
    const fs = (phone: number) => (tv ? Math.round(phone * 1.3) : phone);
    const links = tv ? n.page.links.filter((l) => isTvViewablePage(l.href)) : n.page.links;
    const close = () => setOpen(false);

    return (
        <Modal visible={open} animationType="slide" onRequestClose={close} supportedOrientations={["portrait", "landscape"]}>
            <View testID="changes-notice-screen" style={{ flex: 1, backgroundColor: isDark ? "#0b0a12" : "#ffffff", paddingTop: insets.top, paddingBottom: insets.bottom }}>
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={n.card.got} testID="changes-notice-close"
                        hasTVPreferredFocus={tv} focusable
                        style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: focused ? 2 : 0, borderColor: colors.primary, opacity: pressed ? 0.7 : 1 })}>
                        <Text style={{ fontSize: fs(15), fontWeight: "600", color: colors.primary }}>{rtl ? "→" : "←"} Imotara</Text>
                    </Pressable>
                </View>
                <ScrollView contentContainerStyle={{ paddingHorizontal: tv ? 64 : 20, paddingVertical: 20, maxWidth: 820, width: "100%", alignSelf: "center" }}>
                    <Text style={[{ fontSize: fs(24), fontWeight: "700", color: colors.textPrimary, marginBottom: 14 }, dir]}>{n.page.title}</Text>
                    <Text style={[{ fontSize: fs(15), color: colors.textPrimary, marginBottom: 6 }, dir]}>{n.page.hello}</Text>
                    <Text style={[{ fontSize: fs(15), lineHeight: fs(22), color: colors.textPrimary, marginBottom: 8 }, dir]}>{n.page.intro}</Text>
                    {n.page.sections.map((s, i) => (
                        <View key={i} testID={s.mine ? "changes-notice-mine" : undefined}
                            style={s.mine
                                ? { marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: "rgba(139,92,246,0.45)", backgroundColor: isDark ? "rgba(139,92,246,0.14)" : "rgba(139,92,246,0.08)", padding: 14 }
                                : { marginTop: s.head ? 18 : 4 }}>
                            {s.head ? <Text style={[{ fontSize: fs(16), fontWeight: "700", color: colors.textPrimary, marginBottom: 6 }, dir]}>{s.head}</Text> : null}
                            {s.lines.map((l, j) => (
                                <View key={j} style={{ flexDirection: rtl ? "row-reverse" : "row", marginTop: 3 }}>
                                    {s.list ? <Text style={{ fontSize: fs(15), color: colors.textPrimary, width: 16, textAlign: "center" }}>•</Text> : null}
                                    <Text style={[{ flex: 1, fontSize: fs(15), lineHeight: fs(22), color: colors.textPrimary }, dir]}>{l}</Text>
                                </View>
                            ))}
                        </View>
                    ))}
                    {links.length > 0 ? (
                        <View style={{ flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", gap: 16, marginTop: 14 }}>
                            {links.map((l) => (
                                <Pressable key={l.href} onPress={() => openPage(l.href)} accessibilityRole="link" focusable
                                    style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => ({ opacity: pressed ? 0.7 : 1, borderRadius: 8, paddingHorizontal: 2, borderWidth: focused ? 2 : 0, borderColor: colors.primary })}>
                                    <Text style={{ fontSize: fs(15), fontWeight: "600", color: "#8b5cf6" }}>{l.label}</Text>
                                </Pressable>
                            ))}
                        </View>
                    ) : null}
                    <Text style={[{ fontSize: fs(15), lineHeight: fs(22), color: colors.textPrimary, marginTop: 18 }, dir]}>{n.page.contact}</Text>
                    <Text style={[{ fontSize: fs(15), color: colors.textPrimary, marginTop: 14 }, dir]}>{n.page.thanks}</Text>
                    <Text style={[{ fontSize: fs(15), fontWeight: "700", color: colors.textPrimary, marginTop: 2, marginBottom: 24 }, dir]}>{n.page.sign}</Text>
                </ScrollView>
            </View>
        </Modal>
    );
}
