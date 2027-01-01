// src/screens/stories/StoriesScreen.tsx
// #364 (owner 31 Dec 2026: phones + TV the same as the website): Stories INSIDE the app. Like Yoga and Your stars
// it opens the web page made for the app (/embed/stories) in an embedded browser, signed in with the app's own
// token (no cookies, no site menus), so all 849 stories, pictures, Listen, read marks and the 22 languages are
// always the same as the website. The page follows the language chosen in the app (?lang=).
// • Only our own /embed/ pages load inside; source links open outside.
// • "Talk about this story with Imotara" ⇒ the app's chat with the line in the box (nothing is sent by itself).
// • Android (phone + TV): the Back key steps back inside the page (story ⇒ list ⇒ leave).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Text, TouchableOpacity, View } from "react-native";
import { StatusFallback } from "../../components/imotara/StatusLine";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useScreenTopInset } from "../../navigation/topBarModel";
import { topBarStrings } from "../../navigation/topBarStrings";
import { menuStrings } from "../../navigation/menuStrings";
import { useAuth } from "../../auth/AuthContext";
import { useSettings } from "../../state/SettingsContext";
import { useColors, useTheme } from "../../theme/ThemeContext";
import { buildApiUrl } from "../../config/api";
import { originOf, tokenScript } from "../connect/calls/CallScreenModal";
import { setPendingChatDraft } from "../../lib/chatDraft";
import { isAllowedStarsUrl, isBuyPage, openBuyFromPage, opensOutside, starsToken, tokenPerson } from "../stars/StarsScreen";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { useTvMicInput } from "../../hooks/useTvMicInput";

// TV (owner 29 Dec 2026, option A): the page's 🎙️ uses the remote's microphone, like Your stars on TV.
const useDeviceVoiceInput = Platform.isTV ? useTvMicInput : useVoiceInput;

const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebHandle> }>;
type WebHandle = { postMessage(m: string): void; reload(): void };

export type StoriesPageEvent =
    | { type: "ready" } | { type: "talk"; text: string }
    // TV only: the remote's mic, and "Back pressed on the page's first screen" (leave the tab)
    | { type: "voice"; lang: string } | { type: "voiceStop" } | { type: "leave" }
    // #361 step 28: the page's "Buy" (natural voice / guided voice) ⇒ the app's Tokens screen
    | { type: "upgrade" };

/** The page in the person's language (two-letter code only; anything else ⇒ English). TV adds tv=1. */
export function storiesPageUrl(lang: string | null | undefined, isTV: boolean = Platform.isTV === true, theme?: "light" | "dark"): string {
    const l = String(lang ?? "").trim().toLowerCase();
    // Owner 31 Dec 2026: the page follows the APP's light/dark (never mixed); TV is always dark.
    const q = [/^[a-z]{2}$/.test(l) ? `lang=${l}` : "", isTV ? "tv=1" : "", theme ? `theme=${theme}` : ""].filter(Boolean).join("&");
    return buildApiUrl(q ? `/embed/stories?${q}` : "/embed/stories");
}

export function parseStoriesEvent(raw: string): StoriesPageEvent | null {
    try {
        const m = JSON.parse(raw);
        if (!m || typeof m.type !== "string") return null;
        if (m.type === "talk") return { type: "talk", text: String(m.text ?? "").slice(0, 600) };
        if (m.type === "ready") return { type: "ready" };
        if (m.type === "voice") { const l = String(m.lang ?? "").toLowerCase(); return { type: "voice", lang: /^[a-z]{2}$/.test(l) ? l : "en" }; }
        if (m.type === "voiceStop") return { type: "voiceStop" };
        if (m.type === "leave") return { type: "leave" };
        if (m.type === "upgrade") return { type: "upgrade" };
        return null;
    } catch {
        return null;
    }
}

/** Same privacy rule as Your stars: one page per sign-in, opened with THAT person's token. */
export default function StoriesScreen() {
    const { accessToken, anonymousAccessToken, ensureGuestToken } = useAuth() as any;
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const person = tokenPerson(token) || (token ? "unknown" : "none");
    // Opening Stories is a first use (like Stars, #354): the guest identity is made here, never on app open (#352).
    useFocusEffect(useCallback(() => {
        if (!token && typeof ensureGuestToken === "function") ensureGuestToken().catch(() => {});
    }, [token, ensureGuestToken]));
    return <StoriesForOnePerson key={person} />;
}

function StoriesForOnePerson() {
    const navigation = useNavigation<any>();
    const topInset = useScreenTopInset();
    const colors = useColors() as any;
    const { accessToken, anonymousAccessToken } = useAuth() as any;
    const { toneContext } = useSettings() as any;
    const lang = toneContext?.user?.preferredLang;
    const t = topBarStrings(lang);
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const webRef = useRef<WebHandle | null>(null);
    const { isDark } = useTheme() as any;
    const theme = isDark === false ? "light" : "dark";
    const startUrl = useMemo(() => storiesPageUrl(lang, Platform.isTV === true, theme), [lang, theme]);
    const origin = useMemo(() => originOf(startUrl), [startUrl]);
    const [failed, setFailed] = useState(false);
    const firstToken = useRef<string | null>(null);
    if (firstToken.current === null && token) firstToken.current = token;

    useEffect(() => {
        if (!token || token === firstToken.current) return;
        webRef.current?.postMessage(JSON.stringify({ type: "token", token }));
    }, [token]);

    // ── TV: the remote's microphone for the page's 🎙️ (phones never get "voice" from the page) ──
    const [voiceLang, setVoiceLang] = useState("en");
    const tell = useCallback((m: object) => webRef.current?.postMessage(JSON.stringify(m)), []);
    const onTranscript = useCallback((text: string) => tell({ type: "voiceText", text }), [tell]);
    const voiceOpts = useMemo(() => ({
        lang: voiceLang, accessToken: token ?? undefined, cloudTranscription: true,
        onNoSpeech: () => { tell({ type: "voiceText", text: "" }); return true; },
        onDeadMic: () => tell({ type: "voiceText", text: "" }),
    }), [voiceLang, token, tell]);
    const voice = useDeviceVoiceInput(onTranscript, process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL, voiceOpts);
    const voiceRef = useRef(voice);
    voiceRef.current = voice;

    // ── Android (phone + TV): the Back key steps back inside the page; on the list the page says "leave" ──
    useFocusEffect(useCallback(() => {
        if (Platform.OS !== "android") return undefined;
        const sub = BackHandler.addEventListener("hardwareBackPress", () => { tell({ type: "back" }); return true; });
        return () => sub.remove();
    }, [tell]));

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parseStoriesEvent(ev.nativeEvent.data);
        if (!e) return;
        if (e.type === "talk") { if (e.text) setPendingChatDraft(e.text); navigation.navigate("Chat"); }
        else if (e.type === "upgrade") openBuyFromPage(navigation);
        else if (e.type === "leave") { if (navigation.canGoBack()) navigation.goBack(); else navigation.navigate("Chat"); }
        else if (e.type === "voice" && Platform.isTV) {
            setVoiceLang(e.lang);
            tell({ type: "voiceState", listening: true });
            void voiceRef.current.startRecording().then((ok: boolean) => { if (!ok) tell({ type: "voiceText", text: "" }); });
        } else if (e.type === "voiceStop" && Platform.isTV) {
            void voiceRef.current.stopRecording();
        }
    }, [navigation, tell]);

    const onRequest = useCallback((req: ShouldStartLoadRequest) => {
        if (isAllowedStarsUrl(req.url, origin)) return true;
        if (isBuyPage(req.url, origin)) { openBuyFromPage(navigation); return false; } // #361 step 28
        if (opensOutside(req.url)) void Linking.openURL(req.url).catch(() => {});
        return false;
    }, [origin, navigation]);

    const bg = colors?.background ?? "#0b0b10";
    const first = firstToken.current;
    return (
        <View style={{ flex: 1, backgroundColor: bg, paddingTop: topInset }}>
            {!Platform.isTV && <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text testID="stories-title" style={{ flex: 1, color: colors?.textPrimary ?? "#f4f4f5", fontSize: 16, fontWeight: "600" }}>📖 {menuStrings(lang).stories}</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Reload" onPress={() => { setFailed(false); webRef.current?.reload(); }} style={{ padding: 4 }}>
                    <Ionicons name="refresh" size={18} color={colors?.textSecondary ?? "#a1a1aa"} />
                </TouchableOpacity>
            </View>}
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
                    mediaCapturePermissionGrantType="grant"
                    allowsBackForwardNavigationGestures={false}
                    setSupportMultipleWindows={false}
                    incognito
                    style={{ flex: 1, backgroundColor: bg }}
                    startInLoadingState
                    renderLoading={() => (
                        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: bg } as any}>
                            <StatusFallback k="loading" />
                        </View>
                    )}
                    onError={() => setFailed(true)}
                />
            ) : (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
                    {failed
                        ? <Text style={{ color: colors?.textSecondary ?? "#d4d4d8", textAlign: "center" }}>{t.yogaRetry}</Text>
                        : <StatusFallback k="loading" />}
                </View>
            )}
        </View>
    );
}
