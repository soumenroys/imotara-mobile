// src/screens/yoga/YogaScreen.tsx
// #358 (owner 28 Dec 2026: free, ☰ menu, voice guided): "Yoga & mudras" INSIDE the app. Like Your stars it
// opens the web page made for the app (/embed/yoga) in an embedded browser, signed in with the app's own
// token (no cookies, no site menus), so practices, pictures, safety checks, the spoken guide and all 22
// languages are always the same as the website. The page follows the language chosen in Settings (?lang=).
// • Only our own /embed/ pages load inside; mail and other links open outside.
// • "Talk to Imotara" ⇒ the app's chat (nothing is sent by itself).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Text, TouchableOpacity, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useScreenTopInset } from "../../navigation/topBarModel";
import { topBarStrings } from "../../navigation/topBarStrings";
import { useAuth } from "../../auth/AuthContext";
import { useSettings } from "../../state/SettingsContext";
import { useColors } from "../../theme/ThemeContext";
import { buildApiUrl } from "../../config/api";
import { originOf, tokenScript } from "../connect/calls/CallScreenModal";
import { setPendingChatDraft } from "../../lib/chatDraft";
import { isAllowedStarsUrl, opensOutside, starsToken, tokenPerson } from "../stars/StarsScreen";

const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebHandle> }>;
type WebHandle = { postMessage(m: string): void; reload(): void };

export type YogaPageEvent = { type: "ready" } | { type: "talk"; text: string };

/** The page in the person's language (two-letter code only; anything else ⇒ the page's own English). */
export function yogaPageUrl(lang: string | null | undefined): string {
    const l = String(lang ?? "").trim().toLowerCase();
    return buildApiUrl(/^[a-z]{2}$/.test(l) ? `/embed/yoga?lang=${l}` : "/embed/yoga");
}

export function parseYogaEvent(raw: string): YogaPageEvent | null {
    try {
        const m = JSON.parse(raw);
        if (!m || typeof m.type !== "string") return null;
        if (m.type === "talk") return { type: "talk", text: String(m.text ?? "").slice(0, 600) };
        if (m.type === "ready") return { type: "ready" };
        return null;
    } catch {
        return null;
    }
}

/** Same privacy rule as Your stars: one page per sign-in, opened with THAT person's token. */
export default function YogaScreen() {
    const { accessToken, anonymousAccessToken, ensureGuestToken } = useAuth() as any;
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const person = tokenPerson(token) || (token ? "unknown" : "none");
    // Opening Yoga is a first use (like Stars, #354): the guest identity is made here, never on app open (#352).
    useFocusEffect(useCallback(() => {
        if (!token && typeof ensureGuestToken === "function") ensureGuestToken().catch(() => {});
    }, [token, ensureGuestToken]));
    return <YogaForOnePerson key={person} />;
}

function YogaForOnePerson() {
    const navigation = useNavigation<any>();
    const topInset = useScreenTopInset();
    const colors = useColors() as any;
    const { accessToken, anonymousAccessToken } = useAuth() as any;
    const { toneContext } = useSettings() as any;
    const lang = toneContext?.user?.preferredLang;
    const t = topBarStrings(lang);
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const webRef = useRef<WebHandle | null>(null);
    const startUrl = useMemo(() => yogaPageUrl(lang), [lang]);
    const origin = useMemo(() => originOf(startUrl), [startUrl]);
    const [failed, setFailed] = useState(false);
    const firstToken = useRef<string | null>(null);
    if (firstToken.current === null && token) firstToken.current = token;

    useEffect(() => {
        if (!token || token === firstToken.current) return;
        webRef.current?.postMessage(JSON.stringify({ type: "token", token }));
    }, [token]);

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parseYogaEvent(ev.nativeEvent.data);
        if (e?.type === "talk") { if (e.text) setPendingChatDraft(e.text); navigation.navigate("Chat"); }
    }, [navigation]);

    const onRequest = useCallback((req: ShouldStartLoadRequest) => {
        if (isAllowedStarsUrl(req.url, origin)) return true;
        if (opensOutside(req.url)) void Linking.openURL(req.url).catch(() => {});
        return false;
    }, [origin]);

    const bg = colors?.background ?? "#0b0b10";
    const first = firstToken.current;
    return (
        <View style={{ flex: 1, backgroundColor: bg, paddingTop: topInset }}>
            <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text testID="yoga-title" style={{ flex: 1, color: colors?.textPrimary ?? "#f4f4f5", fontSize: 16, fontWeight: "600" }}>🧘 {t.yoga}</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Reload" onPress={() => { setFailed(false); webRef.current?.reload(); }} style={{ padding: 4 }}>
                    <Ionicons name="refresh" size={18} color={colors?.textSecondary ?? "#a1a1aa"} />
                </TouchableOpacity>
            </View>
            {first && !failed ? (
                <Web
                    key={startUrl}
                    ref={webRef}
                    source={{ uri: startUrl }}
                    originWhitelist={["*"]}
                    onShouldStartLoadWithRequest={onRequest}
                    injectedJavaScriptBeforeContentLoaded={tokenScript(first)}
                    injectedJavaScriptBeforeContentLoadedForMainFrameOnly
                    onMessage={onMessage}
                    javaScriptEnabled
                    domStorageEnabled
                    allowsInlineMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    allowsBackForwardNavigationGestures={false}
                    setSupportMultipleWindows={false}
                    incognito
                    style={{ flex: 1, backgroundColor: bg }}
                    startInLoadingState
                    renderLoading={() => (
                        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: bg } as any}>
                            <ActivityIndicator color={colors?.primary} />
                        </View>
                    )}
                    onError={() => setFailed(true)}
                />
            ) : (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
                    {failed
                        ? <Text style={{ color: colors?.textSecondary ?? "#d4d4d8", textAlign: "center" }}>{t.yogaRetry}</Text>
                        : <ActivityIndicator color={colors?.primary} />}
                </View>
            )}
        </View>
    );
}
