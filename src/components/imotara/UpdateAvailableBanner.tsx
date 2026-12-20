// src/components/imotara/UpdateAvailableBanner.tsx
// "A new version of Imotara is available — Update / Not now" (owner, 7 Nov 2026).
// Rules + words ⇒ lib/update/updatePrompt.ts. Shown by RootNavigator, never on
// a first open. "Update" opens the store page; "Not now" hides it until the
// next open.

import React from "react";
import { I18nManager, Linking, Platform, Text, TouchableOpacity, View } from "react-native";
import { isRtlLang } from "../../lib/lang/rtlLangs";
import { STORE_URL, type StorePlatform } from "../../lib/update/updatePrompt";

type Colors = { surface: string; textPrimary: string };

export async function openStorePage(platform: StorePlatform): Promise<void> {
    const { app, web } = STORE_URL[platform];
    try {
        await Linking.openURL(app);
    } catch {
        // No store app on this phone (or the scheme is blocked) ⇒ the store's web page.
        Linking.openURL(web).catch(() => {});
    }
}

export default function UpdateAvailableBanner(props: {
    top: number;
    colors: Colors;
    strings: { lang: string; title: string; update: string; later: string };
    onUpdate: () => void;
    onLater: () => void;
}) {
    const rtl = isRtlLang(props.strings.lang);
    const tv = Platform.isTV ? 1.4 : 1; // 📺 readable from the sofa; phones unchanged
    const align = { writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" } as const;
    return (
        <View
            accessibilityRole="alert"
            style={{
                position: "absolute", left: 12, right: 12, top: props.top + 8, zIndex: 50, elevation: 8,
                ...(Platform.isTV ? { left: "25%" as const, right: "25%" as const, top: 24 } : {}),
                borderRadius: 16, borderWidth: 1, borderColor: "rgba(139,92,246,0.35)",
                backgroundColor: props.colors.surface, paddingHorizontal: 14, paddingVertical: 12,
                shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
            }}
        >
            <Text style={{ fontSize: 14 * tv, fontWeight: "600", color: props.colors.textPrimary, ...align }}>
                ✨ {props.strings.title}
            </Text>
            <View style={{ flexDirection: rtl !== I18nManager.isRTL ? "row-reverse" : "row", marginTop: 10, gap: 8 }}>{/* no double flip in an app already laid out right-to-left */}
                <TouchableOpacity
                    onPress={props.onUpdate}
                    accessibilityRole="button"
                    // 📺 OWNER 20 Dec 2026 (critical): on TV the remote lands on "Update" at once — otherwise focus stays on Talk and the notice can't be reached.
                    hasTVPreferredFocus={Platform.isTV}
                    style={{ borderRadius: 12, paddingHorizontal: 16 * tv, paddingVertical: 8 * tv, backgroundColor: "#7c3aed" }}
                >
                    <Text style={{ fontSize: 13 * tv, fontWeight: "600", color: "#ffffff" }}>{props.strings.update}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={props.onLater}
                    accessibilityRole="button"
                    style={{ borderRadius: 12, paddingHorizontal: 16 * tv, paddingVertical: 8 * tv, borderWidth: 1, borderColor: "rgba(139,92,246,0.35)" }}
                >
                    <Text style={{ fontSize: 13 * tv, fontWeight: "600", color: props.colors.textPrimary }}>{props.strings.later}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

export const STORE_PLATFORM: StorePlatform | null =
    Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : null;
