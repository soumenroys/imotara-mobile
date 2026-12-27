// src/screens/connect/calls/CallScreenModal.tsx
// #281 (owner 22 Dec 2026, option B): the Connect audio/video call INSIDE the app.
// It opens the web call page made for the app (/embed/call/[id]) in a full-screen
// embedded browser — the same call screen that was tested on the web — signed in
// with the app's own token (no cookies, no site menus).
// • The chat and the billing ticks stay on the session screen underneath.
// • If the phone refuses the microphone (or, for video, the camera), the call
//   cannot run here: we offer the phone's own browser instead (option A), token
//   after "#" (never sent to any server; the page wipes it at once).
// • Calls are never recorded.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, PermissionsAndroid, type Permission, Platform, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { buildApiUrl } from "../../../config/api";
import { appAlert } from "../../../lib/tv/appAlert";

export type CallMode = "audio" | "video";

// react-native-webview 14's prop types collapse to `never` against this React
// Native's types (19 + 0.88); the component itself is fine. Use it untyped here
// and keep our own props checked in this file.
const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebHandle> }>;
type WebHandle = { postMessage(m: string): void };

type PageEvent =
    | { type: "ready" }
    | { type: "phase"; phase: string }
    | { type: "media-refused"; name?: string }
    | { type: "ended" }
    | { type: "not-callable"; reason?: string };

/** The page address for this session (exported for tests). */
export function callPageUrl(sessionId: string, role: "user" | "companion", otherLabel: string): string {
    const q = `role=${role}&other=${encodeURIComponent(otherLabel.slice(0, 60))}`;
    return buildApiUrl(`/embed/call/${encodeURIComponent(sessionId)}?${q}`);
}

/** Origin of the page — the embedded browser may only stay on it. */
export function originOf(url: string): string {
    const m = url.match(/^(https?:\/\/[^/?#]+)/i);
    return m ? m[1].toLowerCase() : "";
}

/** Script that hands the token to the page before it loads (JSON-escaped). */
export function tokenScript(token: string): string {
    return `window.__IMOTARA_APP_TOKEN = ${JSON.stringify(token)}; true;`;
}

/** Parse a message from the page; anything else → null. */
export function parsePageEvent(raw: string): PageEvent | null {
    try {
        const m = JSON.parse(raw);
        if (!m || typeof m.type !== "string") return null;
        if (["ready", "phase", "media-refused", "ended", "not-callable"].includes(m.type)) return m as PageEvent;
        return null;
    } catch {
        return null;
    }
}

/** Android asks the person for the microphone (and camera for video) first. */
async function androidAllowed(mode: CallMode): Promise<boolean> {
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

export default function CallScreenModal({
    visible, sessionId, mode, role, otherLabel, accessToken, colors, insets, lowTimeSecs = null, onClose,
}: {
    visible: boolean;
    sessionId: string;
    mode: CallMode;
    role: "user" | "companion";
    otherLabel: string;
    accessToken: string | null;
    colors: any;
    insets: { top: number; bottom: number };
    /** The person's time is nearly up (seconds left) — null hides the notice. */
    lowTimeSecs?: number | null;
    onClose: () => void;
}) {
    const webRef = useRef<WebHandle | null>(null);
    const [allowed, setAllowed] = useState<boolean | null>(null);
    const [phase, setPhase] = useState<string>("idle");
    const url = useMemo(() => callPageUrl(sessionId, role, otherLabel), [sessionId, role, otherLabel]);
    const origin = useMemo(() => originOf(url), [url]);
    // The token at the moment the page opens; later ones are sent as messages.
    const firstToken = useRef<string | null>(null);
    if (visible && firstToken.current === null && accessToken) firstToken.current = accessToken;
    if (!visible) firstToken.current = null;

    const openInBrowser = useCallback(async () => {
        if (!accessToken) return;
        try {
            await WebBrowser.openBrowserAsync(`${url}#t=${encodeURIComponent(accessToken)}`);
        } catch { /* the person can try again from the session screen */ }
    }, [url, accessToken]);

    const offerBrowser = useCallback((why: string) => {
        appAlert(
            mode === "video" ? "Video call" : "Audio call",
            `${why}\n\nYou can allow it in your phone's Settings for Imotara, or open the call in your phone's browser instead. The chat stays open here.`,
            [
                { text: "Not now", style: "cancel" },
                { text: "Open in browser", onPress: () => { void openInBrowser(); } },
            ],
        );
    }, [mode, openInBrowser]);

    // Callbacks from the parent may change every render — keep the latest in refs
    // so asking for permissions runs once per opening.
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    const offerRef = useRef(offerBrowser);
    offerRef.current = offerBrowser;

    // Ask the phone first (Android); iPhone asks inside the page.
    useEffect(() => {
        if (!visible) { setAllowed(null); setPhase("idle"); return; }
        let stop = false;
        void androidAllowed(mode).then((ok) => {
            if (stop) return;
            setAllowed(ok);
            if (!ok) {
                closeRef.current();
                offerRef.current(mode === "video"
                    ? "The call needs your microphone and camera, and the phone did not allow them."
                    : "The call needs your microphone, and the phone did not allow it.");
            }
        });
        return () => { stop = true; };
    }, [visible, mode]);

    // A renewed sign-in token goes to the open page.
    useEffect(() => {
        if (!visible || !accessToken || accessToken === firstToken.current) return;
        webRef.current?.postMessage(JSON.stringify({ type: "token", token: accessToken }));
    }, [visible, accessToken]);

    // #305: our own Leave button asks the page to hang up properly first, so the
    // other side sees at once that this person left; the page answers "left".
    // If it does not answer quickly, close anyway.
    const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);
    const leaveProperly = useCallback(() => {
        webRef.current?.postMessage(JSON.stringify({ type: "leave" }));
        if (leaveTimer.current) clearTimeout(leaveTimer.current);
        leaveTimer.current = setTimeout(() => { leaveTimer.current = null; onClose(); }, 1500);
    }, [onClose]);

    const onMessage = useCallback((ev: WebViewMessageEvent) => {
        const e = parsePageEvent(ev.nativeEvent.data);
        if (!e) return;
        if (e.type === "phase") {
            setPhase(e.phase);
            if (e.phase === "left") {
                if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
                onClose();
            }
        } else if (e.type === "media-refused") {
            onClose();
            offerBrowser(mode === "video"
                ? "The call could not use your microphone or camera."
                : "The call could not use your microphone.");
        } else if (e.type === "ended") {
            onClose();
        } else if (e.type === "not-callable") {
            onClose();
            appAlert("Call", "This call could not be opened. Please try again from the session screen.");
        }
    }, [mode, onClose, offerBrowser]);

    const confirmLeave = useCallback(() => {
        if (phase !== "in-call" && phase !== "connecting") { onClose(); return; }
        appAlert(
            "Leave the call?",
            "The session keeps running — End session on the chat screen stops it.",
            [
                { text: "Stay", style: "cancel" },
                { text: "Leave call", style: "destructive", onPress: leaveProperly },
            ],
        );
    }, [phase, onClose, leaveProperly]);

    const token = firstToken.current;

    return (
        <Modal supportedOrientations={["portrait", "landscape"]} visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={confirmLeave}>
            <View style={{ flex: 1, backgroundColor: "#000", paddingTop: insets.top }}>
                <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Leave the call and go back to the chat"
                        onPress={confirmLeave}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingRight: 8 }}>
                        <Ionicons name="chevron-down" size={20} color="#e4e4e7" />
                        <Text style={{ color: "#e4e4e7", fontSize: 13 }}>Chat</Text>
                    </TouchableOpacity>
                    <Text style={{ flex: 1, textAlign: "center", color: "#a1a1aa", fontSize: 12 }}>
                        {mode === "video" ? "Video call" : "Audio call"} · never recorded
                    </Text>
                    <View style={{ width: 56 }} />
                </View>
                {lowTimeSecs !== null && lowTimeSecs > 0 && (
                    <View style={{ backgroundColor: "rgba(248,113,113,0.15)", paddingVertical: 6, paddingHorizontal: 12 }}>
                        <Text style={{ color: "#fca5a5", fontSize: 12, textAlign: "center" }}>
                            Less than 2 minutes left. To add time, go to the chat (top left) — you can join the call again after.
                        </Text>
                    </View>
                )}
                {allowed && token ? (
                    <Web
                        ref={webRef}
                        source={{ uri: url }}
                        originWhitelist={[origin]}
                        onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => originOf(req.url) === origin || req.url === "about:blank"}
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
                        style={{ flex: 1, backgroundColor: "#000" }}
                        startInLoadingState
                        renderLoading={() => (
                            <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#000" } as any}>
                                <ActivityIndicator color={colors?.primary ?? "#a78bfa"} />
                            </View>
                        )}
                        onError={() => { onClose(); appAlert("Call", "The call screen could not load. Please check your connection and try again."); }}
                    />
                ) : (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                        <ActivityIndicator color={colors?.primary ?? "#a78bfa"} />
                    </View>
                )}
                <View style={{ height: insets.bottom }} />
            </View>
        </Modal>
    );
}
