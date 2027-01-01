// src/screens/stars/StarsScreen.tsx
// #334 (owner 26 Dec 2026, option A + "✨ Stars" tab after Trends): "Your stars" INSIDE the app.
// Like Connect calls / Family it opens the web page made for the app (/embed/stars) in an embedded
// browser, signed in with the app's own token (no cookies, no site menus). Everything — Western,
// Vedic, KP, life trends, 22 languages, the professional-astrologer line — is that same page, so
// it is always in step with the website.
// • Only our own /embed/ pages load inside. mailto: (social@) and other links open outside.
// • "Talk about this with Imotara" ⇒ the app's chat, first line in the box (never sent by itself).
// • "Recharge" / "See Plus" ⇒ Settings → Your plan (the phone's own payment flow).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Platform, Text, TouchableOpacity, View } from "react-native";
import { StatusFallback } from "../../components/imotara/StatusLine";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useScreenTopInset } from "../../navigation/topBarModel";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../auth/AuthContext";
import { buildApiUrl } from "../../config/api";
import { originOf, tokenScript } from "../connect/calls/CallScreenModal";
import { setPendingChatDraft, takePendingStarsDraft } from "../../lib/chatDraft";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { useTheme } from "../../theme/ThemeContext";
import { useSettings } from "../../state/SettingsContext";
import { menuStrings } from "../../navigation/menuStrings";
import { useTvMicInput } from "../../hooks/useTvMicInput";
import { openTokens } from "../../payments/tokensBus";

// #334 TV (owner 26 Dec 2026, mock-up option A): on a TV the page shows its remote-friendly layout and asks
// the app to listen; the TV's own mic (USB, else the remote — the same recorder the TV chat uses) hears the
// question and the words go back to the page. Phones keep the page's own microphone. Picked once per process.
const useDeviceVoiceInput = Platform.isTV ? useTvMicInput : useVoiceInput;

// Same typing workaround as CallScreenModal (react-native-webview 14 vs RN 0.88 types).
const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebHandle> }>;
type WebHandle = { postMessage(m: string): void; reload(): void };

export type StarsPageEvent =
    | { type: "ready" }
    | { type: "not-allowed" }
    | { type: "talk"; text: string }
    | { type: "upgrade"; to: "credits" | "plus" }
    | { type: "voice"; lang: string }
    | { type: "voiceStop" };

/** Owner 31 Dec 2026: the page follows the APP's light/dark choice (never mixed). TV is always dark.
 *  #362/#367 (owner 31 Dec 2026, one language everywhere): and the APP's language (two-letter code only; anything
 *  else ⇒ none, the page's own default) — without it the page opened in English inside a Bengali app. */
export function starsPageUrl(isTV: boolean = Platform.isTV === true, theme?: "light" | "dark", lang?: string | null): string {
    const l = String(lang ?? "").trim().toLowerCase();
    const q = [isTV ? "tv=1" : "", /^[a-z]{2}$/.test(l) ? `lang=${l}` : "", theme ? `theme=${theme}` : ""].filter(Boolean).join("&");
    return buildApiUrl(q ? `/embed/stars?${q}` : "/embed/stars");
}

/** The sign-in to use: a real account first, else the guest identity. */
export function starsToken(accessToken: string | null, anonymousAccessToken: string | null): string | null {
    return accessToken || anonymousAccessToken || null;
}

/** Only our own /embed/ pages may load inside (anything else is refused, and links open outside). */
export function isAllowedStarsUrl(url: string, origin: string): boolean {
    if (url === "about:blank") return true;
    if (originOf(url) !== origin) return false;
    return url.slice(origin.length).startsWith("/embed/");
}

/** #361 step 28: an Imotara page that BUYS (tokens, upgrade, pricing, donate) is never opened from a page
 *  inside the app — not in it, not in the browser (store rule for digital goods). The app's own Tokens
 *  screen opens instead. */
export function isBuyPage(url: string, origin: string): boolean {
    if (originOf(url) !== origin) return false;
    return /^\/(tokens|upgrade|pricing|donate|checkout)(\/|\?|#|$)/.test(url.slice(origin.length));
}

/** The page's "Buy" / "Top up" / "See Plus": the Tokens screen while tokens are on, else Settings' plan row (as before). */
export function openBuyFromPage(navigation: { navigate: (...a: any[]) => void }): void {
    void openTokens().then((ok) => { if (!ok) navigation.navigate("Settings", { focus: "upgrade_plan" }); });
}

/** Links the page may open OUTSIDE the app: mail to us, and http(s) pages (e.g. the map credit). */
export function opensOutside(url: string): boolean {
    return /^mailto:/i.test(url) || /^https?:\/\//i.test(url);
}

export function parseStarsEvent(raw: string): StarsPageEvent | null {
    try {
        const m = JSON.parse(raw);
        if (!m || typeof m.type !== "string") return null;
        if (m.type === "talk") return { type: "talk", text: String(m.text ?? "").slice(0, 600) };
        if (m.type === "upgrade") return m.to === "credits" || m.to === "plus" ? { type: "upgrade", to: m.to } : null;
        if (m.type === "ready" || m.type === "not-allowed") return { type: m.type };
        if (m.type === "voice") return { type: "voice", lang: /^[a-z]{2}$/.test(String(m.lang ?? "")) ? String(m.lang) : "en" };
        if (m.type === "voiceStop") return { type: "voiceStop" };
        return null;
    } catch {
        return null;
    }
}

/** Puts the chat's topic where the Your stars page reads it when it opens (sessionStorage, same key as the web). */
export function starsDraftScript(text: string): string {
    const t = String(text ?? "").trim().slice(0, 300);
    if (!t) return "";
    return `try{sessionStorage.setItem("imotara.starsDraft.v1",${JSON.stringify(t).replace(/</g, "\\u003c")})}catch(e){};true;`;
}

/** The account id inside a sign-in token (JWT "sub"), or "" — only to tell one person from another; the server verifies. */
export function tokenPerson(token: string | null | undefined): string {
    try {
        const part = String(token ?? "").split(".")[1];
        if (!part) return "";
        const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
        const sub = JSON.parse(globalThis.atob ? globalThis.atob(b64) : "")?.sub;
        return typeof sub === "string" ? sub : "";
    } catch {
        return "";
    }
}

/**
 * Owner 27 Dec 2026 — privacy: Your stars belongs to ONE sign-in. A different person on this phone (sign-out ⇒
 * fresh guest, or another account) gets a brand-new page (keyed by the person), opened with THEIR token —
 * never the previous person's page, and never a reload that reuses the previous person's token.
 */
export default function StarsScreen() {
    const { accessToken, anonymousAccessToken, ensureGuestToken } = useAuth() as any;
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const person = tokenPerson(token) || (token ? "unknown" : "none");
    // #354 (owner 28 Dec): Stars shows for a first-time visitor too (no session yet). Opening Stars is a
    // first use, like the first message or the mic: the guest identity is made HERE, never on app open (#352).
    useFocusEffect(useCallback(() => {
        if (!token && typeof ensureGuestToken === "function") ensureGuestToken().catch(() => {});
    }, [token, ensureGuestToken]));
    return <StarsForOnePerson key={person} />;
}

function StarsForOnePerson() {
    const navigation = useNavigation<any>();
    const topInset = useScreenTopInset();
    const { accessToken, anonymousAccessToken } = useAuth() as any;
    const token = starsToken(accessToken ?? null, anonymousAccessToken ?? null);
    const webRef = useRef<WebHandle | null>(null);
    const { isDark } = useTheme() as any;
    const dark = Platform.isTV || isDark !== false;
    const { toneContext } = useSettings() as any;
    const lang = toneContext?.user?.preferredLang;
    const startUrl = useMemo(() => starsPageUrl(Platform.isTV === true, dark ? "dark" : "light", lang), [dark, lang]);
    const bg = dark ? "#0b0b10" : "#f8fafc";
    const origin = useMemo(() => originOf(startUrl), [startUrl]);
    const [failed, setFailed] = useState(false);
    // The token at the moment the page opens; later ones are sent as messages.
    const firstToken = useRef<string | null>(null);
    if (firstToken.current === null && token) firstToken.current = token;

    useEffect(() => {
        if (!token || token === firstToken.current) return;
        webRef.current?.postMessage(JSON.stringify({ type: "token", token }));
    }, [token]);

    // #335 (web parity, owner 27 Dec 2026): chat's "See what your stars say about this" brings the person's
    // topic — into the page's question box (the person still presses Send). First open: put where the page
    // reads it on load (this tab's storage, never the address); page already open: sent as a message.
    const [draftScript, setDraftScript] = useState(() => starsDraftScript(takePendingStarsDraft()));
    const loadedRef = useRef(false);
    useFocusEffect(useCallback(() => {
        const d = takePendingStarsDraft();
        if (d && loadedRef.current) webRef.current?.postMessage(JSON.stringify({ type: "starsDraft", text: d }));
        else if (d) setDraftScript(starsDraftScript(d));
    }, []));

    // ── TV microphone for the page's 🎙️ (phones never get "voice" from the page) ──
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

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parseStarsEvent(ev.nativeEvent.data);
        if (!e) return;
        if (e.type === "talk") { setPendingChatDraft(e.text); navigation.navigate("Chat"); }
        else if (e.type === "upgrade") openBuyFromPage(navigation);
        else if (e.type === "voice" && Platform.isTV) {
            setVoiceLang(e.lang);
            tell({ type: "voiceState", listening: true });
            void voiceRef.current.startRecording().then((ok) => { if (!ok) tell({ type: "voiceText", text: "" }); });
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

    const first = firstToken.current;
    return (
        <View style={{ flex: 1, backgroundColor: bg, paddingTop: topInset }}>
            {!Platform.isTV && <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text style={{ flex: 1, color: dark ? "#f4f4f5" : "#18181b", fontSize: 16, fontWeight: "600" }} testID="stars-title">✨ {menuStrings(lang).stars}</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Reload" onPress={() => { setFailed(false); webRef.current?.reload(); }} style={{ padding: 4 }}>
                    <Ionicons name="refresh" size={18} color={dark ? "#a1a1aa" : "#52525b"} />
                </TouchableOpacity>
            </View>}
            {first && !failed ? (
                <Web
                    ref={webRef}
                    key={startUrl}
                    source={{ uri: startUrl }}
                    originWhitelist={["*"]}
                    onShouldStartLoadWithRequest={onRequest}
                    injectedJavaScriptBeforeContentLoaded={tokenScript(first) + draftScript}
                    onLoadEnd={() => { loadedRef.current = true; setDraftScript(""); }}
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
                            <StatusFallback k="openingStars" />
                        </View>
                    )}
                    onError={() => setFailed(true)}
                />
            ) : (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
                    {failed
                        ? <Text style={{ color: dark ? "#d4d4d8" : "#3f3f46", textAlign: "center" }}>Your stars could not load. Please check your connection and tap ↻.</Text>
                        : <StatusFallback k="openingStars" />}
                </View>
            )}
        </View>
    );
}
