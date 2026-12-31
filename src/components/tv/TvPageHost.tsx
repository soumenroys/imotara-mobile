// #368: TV only — shows an Imotara web page (crisis & safety, privacy, terms) inside the app, full screen.
// The remote's Back closes it. Only www.imotara.com pages load here; any other link is not followed.
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, View } from "react-native";
import { WebView } from "react-native-webview";
import { useColors, useTheme } from "../../theme/ThemeContext";
import { subscribeTvPages } from "../../lib/tv/openPage";

export function isImotaraPage(url: string): boolean {
    return /^https:\/\/(www\.)?imotara\.com(\/|$)/.test(url);
}

export default function TvPageHost() {
    const colors = useColors();
    const { isDark } = useTheme();
    const [url, setUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => subscribeTvPages((u) => { setLoading(true); setUrl(u); }), []);
    if (!url) return null;
    return (
        <Modal visible transparent={false} animationType="fade" onRequestClose={() => setUrl(null)} supportedOrientations={["portrait", "landscape"]}>
            <View testID="tv-page-host" style={{ flex: 1, backgroundColor: isDark ? "#0b0a12" : "#ffffff" }}>
                <WebView
                    source={{ uri: url }}
                    onLoadEnd={() => setLoading(false)}
                    onShouldStartLoadWithRequest={(r) => isImotaraPage(r.url)}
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
