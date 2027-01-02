// src/screens/yoga/YogaScreen.tsx
// #358 (owner 28 Dec 2026: free, ☰ menu, voice guided): "Yoga & mudras" INSIDE the app. Like Your stars it
// opens the web page made for the app (/embed/yoga) in an embedded browser, signed in with the app's own
// token (no cookies, no site menus), so practices, pictures, safety checks, the spoken guide and all 22
// languages are always the same as the website. The page follows the language chosen in Settings (?lang=).
// • Only our own /embed/ pages load inside; mail and other links open outside.
// • "Talk to Imotara" ⇒ the app's chat (nothing is sent by itself).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Text, TouchableOpacity, View } from "react-native";
import { StatusFallback } from "../../components/imotara/StatusLine";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useScreenTopInset } from "../../navigation/topBarModel";
import { topBarStrings } from "../../navigation/topBarStrings";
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

export type YogaPageEvent =
    | { type: "ready" } | { type: "talk"; text: string }
    // TV only: the remote's mic, and "Back pressed on the page's first screen" (leave the tab)
    | { type: "voice"; lang: string } | { type: "voiceStop" } | { type: "leave" }
    // #361 step 28: the page's "Buy" (natural voice / guided voice) ⇒ the app's Tokens screen
    | { type: "upgrade" };

/** The page in the person's language (two-letter code only; anything else ⇒ the page's own English). TV adds tv=1. */
export function yogaPageUrl(lang: string | null | undefined, isTV: boolean = Platform.isTV === true, theme?: "light" | "dark", ageRange?: string | null): string {
    const l = String(lang ?? "").trim().toLowerCase();
    // Owner 02 Jan 2027 (#358): under 18 ⇒ the page shows only the gentle set. Only the two under-18
    // values are ever sent (nothing for adults or "prefer not to say").
    const age = ageRange === "13_17" || ageRange === "under_13" ? ageRange : "";
    // Owner 31 Dec 2026: the page follows the APP's light/dark (never mixed); TV is always dark.
    const q = [/^[a-z]{2}$/.test(l) ? `lang=${l}` : "", isTV ? "tv=1" : "", theme ? `theme=${theme}` : "", age ? `age=${age}` : ""].filter(Boolean).join("&");
    return buildApiUrl(q ? `/embed/yoga?${q}` : "/embed/yoga");
}

export function parseYogaEvent(raw: string): YogaPageEvent | null {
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
    const ageRange = toneContext?.user?.ageRange ?? toneContext?.user?.ageTone;
    const t = topBarStrings(lang);
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const webRef = useRef<WebHandle | null>(null);
    const { isDark } = useTheme() as any;
    const theme = isDark === false ? "light" : "dark";
    const startUrl = useMemo(() => yogaPageUrl(lang, Platform.isTV === true, theme, ageRange), [lang, theme, ageRange]);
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

    // ── TV: the remote's Back key steps back inside the page; on its first screen the page says "leave" ──
    useFocusEffect(useCallback(() => {
        if (!Platform.isTV) return undefined;
        const sub = BackHandler.addEventListener("hardwareBackPress", () => { tell({ type: "back" }); return true; });
        return () => sub.remove();
    }, [tell]));

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parseYogaEvent(ev.nativeEvent.data);
        if (!e) return;
        if (e.type === "talk") { if (e.text) setPendingChatDraft(e.text); navigation.navigate("Chat"); }
        else if (e.type === "upgrade") openBuyFromPage(navigation);
        else if (e.type === "leave" && Platform.isTV) { if (navigation.canGoBack()) navigation.goBack(); else navigation.navigate("Chat"); }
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
                <Text testID="yoga-title" style={{ flex: 1, color: colors?.textPrimary ?? "#f4f4f5", fontSize: 16, fontWeight: "600" }}>🧘 {t.yoga}</Text>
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
