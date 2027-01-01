// src/screens/connect/family/FamilyModal.tsx
// #309 (owner 24 Dec 2026: build the app part for 1.8.1): Connect → Family INSIDE
// the app. Like the calls (#281, option B) it opens the web page made for the app
// (/embed/family) full-screen, signed in with the app's own token (no cookies, no
// site menus): the family code, add by code/email, Accept/Decline, the linked
// family, the shared balance, prices, the family schedule, and chat/audio/video.
// • Money (ANDROID ONLY — owner 24 Dec): the page asks us to pay ({type:"pay"});
//   we open the phone's own payment sheet and hand the result back
//   ({type:"pay-result"}); the server checks the payment's signature before
//   anything is added. iPhone: no "Add money" (?pay=0) — a balance spent over many
//   calls may count as stored credit under Apple's rules; the balance is shared, so
//   it is added from Android or the website, and the iPhone user's calls use it.
// • Audio/video: the page asks first ({type:"need-media", mode}); Android asks the
//   person for the microphone (and camera); iPhone asks inside the page.
// • If the phone refuses them inside the app, we offer the phone's own browser
//   (token after "#", never sent to any server; the page wipes it at once).
// • Calls are never recorded.
import { setFamilyScreenOpen } from "./familyScreenFlag";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, PermissionsAndroid, type Permission, Platform, Text, TouchableOpacity, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest, WebViewNavigation } from "react-native-webview/lib/WebViewTypes";
import * as WebBrowser from "expo-web-browser";
import { useKeepAwakeWhile, FAMILY_AWAKE_TAG } from "../../../lib/keepAwake";
import { Ionicons } from "@expo/vector-icons";
import { buildApiUrl } from "../../../config/api";
import { originOf, tokenScript } from "../calls/CallScreenModal";
import { tvFirstFocus } from "../../../lib/tv/tvFocus";

// Same typing workaround as CallScreenModal (react-native-webview 14 vs RN 0.88 types).
const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebHandle> }>;
type WebHandle = { postMessage(m: string): void };

// #361 step 28: loaded only when "Add tokens" is pressed (it pulls in the app's language + store code).
function FamilyTokensSheetLazy(p: { linkId: string; onDone: () => void }) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sheet = require("./FamilyTokensSheet").default as React.ComponentType<{ linkId: string; onDone: () => void }>;
    return <Sheet {...p} />;
}

export type FamilyPageEvent =
    | { type: "ready"; callId?: string }
    | { type: "register" }
    | { type: "pay"; order: { key: string; orderId: string; amountPaise: number }; description: string }
    // #361 step 28: tokens on ⇒ the page asks for the app's own store sheet for this link
    | { type: "addTokens"; linkId: string }
    | { type: "need-media"; mode: "audio" | "video" }
    | { type: "family-status"; status: string }
    | { type: "phase"; phase: string }
    | { type: "media-refused" };

/** Money is added in the app on Android only (owner 24 Dec). */
export function familyPaysHere(os: string = Platform.OS): boolean {
    return os === "android";
}

/** The page to open: the Family list, or one conversation (from a ring). */
export function familyPageUrl(callId?: string | null, os: string = Platform.OS, isTV: boolean = Platform.isTV === true): string {
    // ?pay=0 iPhone (no Add money) · ?tv=1 TV (owner 24 Dec: "keep Imotara open to hear calls")
    // ?store=1 (#361 step 28): this app buys token packs with its own store (FamilyTokensSheet)
    const parts = [familyPaysHere(os) ? "" : "pay=0", isTV ? "tv=1" : "", callId ? "" : "store=1"].filter(Boolean);
    const q = parts.length ? `?${parts.join("&")}` : "";
    return buildApiUrl(callId ? `/embed/family/call/${encodeURIComponent(callId)}${q}` : `/embed/family${q}`);
}

/** Only our own /embed/ pages may load inside (anything else is refused). */
export function isAllowedFamilyUrl(url: string, origin: string): boolean {
    if (url === "about:blank") return true;
    if (originOf(url) !== origin) return false;
    const path = url.slice(origin.length);
    return path.startsWith("/embed/");
}

/** Parse a message from the page; anything else → null. */
export function parseFamilyEvent(raw: string): FamilyPageEvent | null {
    try {
        const m = JSON.parse(raw);
        if (!m || typeof m.type !== "string") return null;
        if (m.type === "pay") {
            const o = m.order;
            if (!o || typeof o.key !== "string" || typeof o.orderId !== "string" || !Number.isFinite(o.amountPaise) || o.amountPaise <= 0) return null;
            return { type: "pay", order: { key: o.key, orderId: o.orderId, amountPaise: Math.round(o.amountPaise) }, description: String(m.description ?? "").slice(0, 120) };
        }
        if (m.type === "addTokens") {
            const id = String(m.linkId ?? "");
            return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? { type: "addTokens", linkId: id } : null;
        }
        if (m.type === "need-media") return m.mode === "video" || m.mode === "audio" ? { type: "need-media", mode: m.mode } : null;
        if (["ready", "register", "family-status", "phase", "media-refused"].includes(m.type)) return m as FamilyPageEvent;
        return null;
    } catch {
        return null;
    }
}

/** A conversation page (not the list)? */
export function isCallPage(url: string): boolean {
    return /\/embed\/family\/call\//.test(url);
}

/** Screen stays on only while a conversation is on (not on the list, not when ringing or ended). */
export function familyKeepAwake(visible: boolean, pageUrl: string, status: string): boolean {
    return visible && isCallPage(pageUrl) && status === "active";
}

/** Most TVs have no web browser (owner 24 Dec: Family shows on TV too) ⇒ no "Open in browser" there. */
export function browserFallbackOffered(isTV: boolean = Platform.isTV === true): boolean {
    return !isTV;
}

/** What to tell the person when the phone/TV refused the microphone (or camera). */
export function refusedMessage(mode: "audio" | "video", isTV: boolean): string {
    const need = mode === "video" ? "The call needs a microphone and camera" : "The call needs a microphone";
    // Owner 24 Dec (#326): the call keeps the price chosen when it started — say so.
    const price = `It stays ${mode === "video" ? "a video" : "an audio"} call at its price per minute.`;
    return isTV
        ? `${need}, and this TV did not allow ${mode === "video" ? "them" : "it"} (many TVs have none). ${price} You can keep talking by text here, or use the Imotara app on your phone.`
        : `${need}, and the phone did not allow ${mode === "video" ? "them" : "it"}. ${price}\n\nYou can keep talking by text, allow it in your phone's Settings for Imotara, or open the call in your phone's browser instead.`;
}

async function androidAllowed(mode: "audio" | "video"): Promise<boolean> {
    if (Platform.OS !== "android") return true;
    const wanted: Permission[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    if (mode === "video") wanted.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    try {
        const res = await PermissionsAndroid.requestMultiple(wanted);
        const micOk = res[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
        const camOk = mode !== "video" || res[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED;
        return micOk && camOk;
    } catch {
        return false;
    }
}

export default function FamilyModal({ visible, callId = null, accessToken, colors, insets, onClose, onRegister }: {
    visible: boolean;
    /** Open this conversation straight away (a tap on a family ring). */
    callId?: string | null;
    accessToken: string | null;
    colors: any;
    insets: { top: number; bottom: number };
    onClose: () => void;
    /** "Register in Connect" on the page ⇒ the app's own registration. */
    onRegister: () => void;
}) {
    const webRef = useRef<WebHandle | null>(null);
    const startUrl = useMemo(() => familyPageUrl(callId), [callId]);
    const origin = useMemo(() => originOf(startUrl), [startUrl]);
    const [pageUrl, setPageUrl] = useState(startUrl);
    const [status, setStatus] = useState<string>("");
    const [addTokensFor, setAddTokensFor] = useState<string | null>(null);
    const paying = useRef(false);
    // The token at the moment the page opens; later ones are sent as messages.
    const firstToken = useRef<string | null>(null);
    if (visible && firstToken.current === null && accessToken) firstToken.current = accessToken;
    if (!visible) firstToken.current = null;

    useEffect(() => { if (visible) { setPageUrl(startUrl); setStatus(""); } }, [visible, startUrl]);
    // #332 F1: while Family is open its own page shows the call — the app-wide ring stays quiet.
    useEffect(() => { setFamilyScreenOpen(visible); return () => setFamilyScreenOpen(false); }, [visible]);

    // Owner OK 24 Dec: keep the screen on ONLY while a family conversation is on.
    // Screen-off test (Android emulator): the page stopped saying "still here" and
    // the call was cut as "nobody connected" (and minutes went unbilled).
    useKeepAwakeWhile(familyKeepAwake(visible, pageUrl, status), FAMILY_AWAKE_TAG);

    // A question for the person. Phones: the system dialog. TV: our own small
    // dialog whose main button holds the remote's focus — the system dialog
    // opened with NO button focused, so OK on the remote did nothing (24 Dec
    // TV emulator test).
    type AskButton = { text: string; onPress?: () => void; cancel?: boolean; destructive?: boolean; main?: boolean };
    const [tvAsk, setTvAsk] = useState<{ title: string; message: string; buttons: AskButton[] } | null>(null);
    const ask = useCallback((title: string, message: string, buttons: AskButton[]) => {
        if (Platform.isTV) { setTvAsk({ title, message, buttons }); return; }
        Alert.alert(title, message, buttons.map((b) => ({ text: b.text, onPress: b.onPress, style: b.cancel ? "cancel" as const : b.destructive ? "destructive" as const : undefined })));
    }, []);

    const send = useCallback((m: Record<string, unknown>) => {
        webRef.current?.postMessage(JSON.stringify(m));
    }, []);

    // A renewed sign-in token goes to the open page.
    useEffect(() => {
        if (!visible || !accessToken || accessToken === firstToken.current) return;
        send({ type: "token", token: accessToken });
    }, [visible, accessToken, send]);

    const openInBrowser = useCallback(async () => {
        if (!accessToken) return;
        try {
            await WebBrowser.openBrowserAsync(`${pageUrl}#t=${encodeURIComponent(accessToken)}`);
        } catch { /* they can try again */ }
    }, [pageUrl, accessToken]);

    const pay = useCallback(async (order: { key: string; orderId: string; amountPaise: number }, description: string) => {
        if (paying.current) return;
        if (!familyPaysHere()) { send({ type: "pay-result", ok: false, error: "Payment cancelled." }); return; }
        paying.current = true;
        try {
            const RazorpayCheckout = require("react-native-razorpay").default;
            const r = await RazorpayCheckout.open({
                key: order.key,
                order_id: order.orderId,
                amount: String(order.amountPaise),
                currency: "INR",
                name: "Imotara Connect",
                description: description || "Family balance",
                theme: { color: "#6366f1" },
            });
            send({
                type: "pay-result", ok: true,
                paid: { razorpay_payment_id: r?.razorpay_payment_id, razorpay_order_id: r?.razorpay_order_id, razorpay_signature: r?.razorpay_signature },
            });
        } catch (err: any) {
            const cancelled = err?.code === 0 || String(err?.description ?? "").toLowerCase().includes("cancel");
            send({ type: "pay-result", ok: false, error: cancelled ? "Payment cancelled." : "Payment failed. Please try again." });
        } finally {
            paying.current = false;
        }
    }, [send]);

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parseFamilyEvent(ev.nativeEvent.data);
        if (!e) return;
        if (e.type === "pay") void pay(e.order, e.description);
        else if (e.type === "addTokens") setAddTokensFor(e.linkId);
        else if (e.type === "register") { onClose(); onRegister(); }
        else if (e.type === "family-status") setStatus(e.status);
        else if (e.type === "need-media") {
            void androidAllowed(e.mode).then((ok) => {
                send({ type: "media", ok });
                if (!ok) {
                    const tv = !browserFallbackOffered();
                    ask(e.mode === "video" ? "Video call" : "Audio call", refusedMessage(e.mode, tv),
                        tv ? [{ text: "OK", main: true }]
                           : [{ text: "Not now", cancel: true }, { text: "Open in browser", main: true, onPress: () => { void openInBrowser(); } }]);
                }
            });
        } else if (e.type === "media-refused") {
            if (!browserFallbackOffered()) {
                ask("Call", "The call could not use a microphone or camera on this TV. It stays at the price chosen. You can keep talking by text here, or use the Imotara app on your phone.", [{ text: "OK", main: true }]);
            } else {
                ask("Call", "The call could not use your microphone or camera here. It stays at the price chosen. You can keep talking by text, or open it in your phone's browser instead.",
                    [{ text: "Not now", cancel: true }, { text: "Open in browser", main: true, onPress: () => { void openInBrowser(); } }]);
            }
        }
    }, [pay, onClose, onRegister, send, openInBrowser, ask]);

    // Back: on a conversation that is still on, ask first — ending it stops the
    // charge for both; on the list, close.
    const goBack = useCallback(() => {
        if (isCallPage(pageUrl) && (status === "active" || status === "ringing")) {
            ask(
                status === "ringing" ? "Stop calling?" : "End this conversation?",
                "It ends for both of you, and the charge stops.",
                [
                    { text: "Stay", cancel: true },
                    { text: status === "ringing" ? "Stop" : "End", main: true, destructive: true, onPress: () => send({ type: "end" }) },
                ],
            );
            return;
        }
        if (isCallPage(pageUrl) && !callId) { send({ type: "back" }); return; }
        onClose();
    }, [pageUrl, status, callId, send, onClose, ask]);

    const token = firstToken.current;
    const onCall = isCallPage(pageUrl);

    return (
        <Modal supportedOrientations={["portrait", "landscape"]} visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => (addTokensFor ? (setAddTokensFor(null), send({ type: "tokens-result" })) : tvAsk ? setTvAsk(null) : goBack())}>
            <View style={{ flex: 1, backgroundColor: "#0b0b10", paddingTop: insets.top }}>
                <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={onCall ? "Back to Family" : "Back to Connect"}
                        onPress={goBack}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingRight: 8 }}>
                        <Ionicons name="arrow-back" size={20} color="#e4e4e7" />
                        <Text style={{ color: "#e4e4e7", fontSize: 13 }}>{onCall && !callId ? "Family" : "Connect"}</Text>
                    </TouchableOpacity>
                    <Text style={{ flex: 1, textAlign: "center", color: "#a1a1aa", fontSize: 12 }}>
                        {onCall ? "Family · never recorded" : "Family"}
                    </Text>
                    <View style={{ width: 72 }} />
                </View>
                {visible && token ? (
                    <Web
                        ref={webRef}
                        source={{ uri: startUrl }}
                        originWhitelist={[origin]}
                        onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => isAllowedFamilyUrl(req.url, origin)}
                        onNavigationStateChange={(n: WebViewNavigation) => { if (n?.url) setPageUrl(n.url); }}
                        injectedJavaScriptBeforeContentLoaded={tokenScript(token)}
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
                        style={{ flex: 1, backgroundColor: "#0b0b10" }}
                        startInLoadingState
                        renderLoading={() => (
                            <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#0b0b10" } as any}>
                                <ActivityIndicator color={colors?.primary ?? "#a78bfa"} />
                            </View>
                        )}
                        onError={() => { onClose(); Alert.alert("Family", "Family could not load. Please check your connection and try again."); }}
                    />
                ) : (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                        <ActivityIndicator color={colors?.primary ?? "#a78bfa"} />
                    </View>
                )}
                <View style={{ height: insets.bottom }} />
                {addTokensFor ? (
                    <FamilyTokensSheetLazy linkId={addTokensFor} onDone={() => { setAddTokensFor(null); send({ type: "tokens-result" }); }} />
                ) : null}
                {tvAsk && (
                    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }}>
                        <View accessibilityRole="alert" style={{ width: "60%", maxWidth: 720, backgroundColor: "#1c1c24", borderRadius: 16, padding: 28, gap: 14 }}>
                            <Text style={{ color: "#f4f4f5", fontSize: 22, fontWeight: "600" }}>{tvAsk.title}</Text>
                            <Text style={{ color: "#d4d4d8", fontSize: 18, lineHeight: 26 }}>{tvAsk.message}</Text>
                            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
                                {tvAsk.buttons.map((b) => (
                                    <TouchableOpacity key={b.text} accessibilityRole="button"
                                        {...(b.main ? tvFirstFocus : {})}
                                        onPress={() => { setTvAsk(null); b.onPress?.(); }}
                                        style={{ paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, backgroundColor: b.main ? "#7c3aed" : "#3f3f46" }}>
                                        <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "600" }}>{b.text}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>
                )}
            </View>
        </Modal>
    );
}
