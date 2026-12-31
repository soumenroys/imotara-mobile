// #368: TV only — shows an Imotara web page (crisis & safety, privacy, terms) inside the app, full screen.
// The remote's Back closes it. Only the pages in TV_VIEWABLE_PATHS load here; any other link is not followed.
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, View } from "react-native";
import { WebView } from "react-native-webview";
import { useColors, useTheme } from "../../theme/ThemeContext";
import { subscribeTvPages } from "../../lib/tv/openPage";

export function isImotaraPage(url: string): boolean {
    return /^https:\/\/(www\.)?imotara\.com(\/|$)/.test(url);
}

/**
 * #361 Phase 1 step 9→10 (31 Dec 2026): the TV viewer shows ONLY these pages — none of them can
 * buy anything. Every other link (upgrade, pricing, donate, chat…) is not followed, so a purchase
 * can never start outside the store inside the TV app (store rule for digital goods).
 */
export const TV_VIEWABLE_PATHS = ["/crisis-protocol", "/privacy", "/terms"] as const;
export function isTvViewablePage(url: string): boolean {
    const m = /^https:\/\/(?:www\.)?imotara\.com(\/[^?#]*)?(?:[?#].*)?$/.exec(url);
    if (!m) return false;
    const path = (m[1] ?? "/").replace(/\/+$/, "") || "/";
    return (TV_VIEWABLE_PATHS as readonly string[]).includes(path);
}

export default function TvPageHost() {
    const colors = useColors();
    const { isDark } = useTheme();
    const [url, setUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => subscribeTvPages((u) => { if (!isTvViewablePage(u)) return; setLoading(true); setUrl(u); }), []);
    if (!url) return null;
    return (
        <Modal visible transparent={false} animationType="fade" onRequestClose={() => setUrl(null)} supportedOrientations={["portrait", "landscape"]}>
            <View testID="tv-page-host" style={{ flex: 1, backgroundColor: isDark ? "#0b0a12" : "#ffffff" }}>
                <WebView
                    source={{ uri: url }}
                    onLoadEnd={() => setLoading(false)}
                    onShouldStartLoadWithRequest={(r) => isTvViewablePage(r.url)}
                    style={{ flex: 1, backgroundColor: "transparent" }}
                />
                {loading ? (
                    <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : null}
            </View>
        </Modal>
    );
}
