// #290 (owner 20 Dec 2026): "sign in with your phone" on the TV, the way Netflix does it — TV only.
// The TV shows a QR (and imotara.com/tv + a short code); the person signs in on their phone ANY way
// (Google, email, password…) and approves; this screen's polling then receives a one-time token and
// the TV is signed in to the same account. Server: web repo lib/auth/tvSignIn.ts (api/tv/*).
//
// ⛔ The device code is a secret between this screen and the server — never shown, never logged.
// ⛔ Logs: outcomes only.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, Text, View } from "react-native";
import { buildApiUrl } from "../../config/api";
import { fetchWithTimeout } from "../../lib/fetchWithTimeout";
import { useAuth } from "../../auth/AuthContext";
import { openEmailSignIn } from "../../auth/emailSignInBus";
import { useSettings } from "../../state/SettingsContext";
import { onOpenTvPhoneSignIn } from "../../lib/tv/tvPhoneSignInBus";
import { tvPhoneSignInWords } from "../../lib/tv/tvWords";

type Code = { deviceCode: string; userCode: string; verifyUrl: string; qrPng: string; interval: number; expiresIn: number };
type View_ = { kind: "loading" } | { kind: "code"; code: Code } | { kind: "failed" } | { kind: "done" };

function uiLang(preferred?: string | null): string {
    if (preferred && preferred !== "auto") return preferred;
    try { return new Intl.DateTimeFormat().resolvedOptions().locale.split(/[-_]/)[0] || "en"; } catch { return "en"; }
}

async function postJson(path: string, body: unknown): Promise<{ status: number; json: any }> {
    const r = await fetchWithTimeout(buildApiUrl(path), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    }, 15_000);
    let json: any = null;
    try { json = await r.json(); } catch { /* empty */ }
    return { status: r.status, json };
}

function TvButton({ label, onPress, first }: { label: string; onPress: () => void; first?: boolean }) {
    const [focused, setFocused] = useState(false);
    return (
        <Pressable
            focusable
            hasTVPreferredFocus={first}
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            style={{
                paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, minWidth: 220, alignItems: "center",
                backgroundColor: focused ? "#ffffff" : "rgba(255,255,255,0.12)",
                borderWidth: 2, borderColor: focused ? "#ffffff" : "rgba(255,255,255,0.3)",
                transform: [{ scale: focused ? 1.05 : 1 }],
            }}
        >
            <Text style={{ fontSize: 20, fontWeight: "600", color: focused ? "#1a1a2e" : "#ffffff" }}>{label}</Text>
        </Pressable>
    );
}

export default function TvPhoneSignIn() {
    const { signInWithTvToken } = useAuth();
    const { toneContext } = useSettings();
    const w = tvPhoneSignInWords(uiLang(toneContext?.user?.preferredLang));
    const [visible, setVisible] = useState(false);
    const [view, setView] = useState<View_>({ kind: "loading" });
    const run = useRef(0); // bumps on every open/close — stale loops stop themselves

    useEffect(() => onOpenTvPhoneSignIn(() => setVisible(true)), []);

    const close = useCallback(() => { run.current++; setVisible(false); }, []);

    const start = useCallback(async () => {
        const my = ++run.current;
        const alive = () => run.current === my;
        const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
        let failures = 0;
        while (alive()) {
            setView({ kind: "loading" });
            let code: Code | null = null;
            try {
                const r = await postJson("/api/tv/code", {});
                if (r.status === 200 && r.json?.deviceCode) code = r.json as Code;
            } catch { /* below */ }
            if (!alive()) return;
            if (!code) {
                failures++;
                setView({ kind: "failed" });
                console.log("[TvPhoneSignIn] no code");
                await sleep(Math.min(30_000, 5000 * failures));
                continue;
            }
            failures = 0;
            setView({ kind: "code", code });
            const until = Date.now() + code.expiresIn * 1000;
            // Poll until approved, expired, or this screen closes. A failed poll just tries again.
            while (alive() && Date.now() < until) {
                await sleep(Math.max(2, code.interval) * 1000);
                if (!alive()) return;
                let st: any = null;
                try { st = (await postJson("/api/tv/token", { deviceCode: code.deviceCode })).json; } catch { /* network blip */ }
                if (!alive()) return;
                if (st?.status === "expired") break;
                if (st?.status === "approved" && typeof st.tokenHash === "string") {
                    const res = await signInWithTvToken(st.tokenHash);
                    if (!alive()) return;
                    console.log("[TvPhoneSignIn] approved:", res.ok ? "signed in" : "token refused");
                    if (res.ok) {
                        setView({ kind: "done" });
                        await sleep(1500);
                        if (alive()) close();
                        return;
                    }
                    break; // refused ⇒ fresh code
                }
            }
            // expired (or refused) ⇒ a fresh code, as long as the screen is open
        }
    }, [close, signInWithTvToken]);

    useEffect(() => {
        if (visible) void start();
        return () => { run.current++; };
    }, [visible, start]);

    if (!Platform.isTV || !visible) return null;

    const host = view.kind === "code" ? view.code.verifyUrl.replace(/^https?:\/\//, "").replace(/^www\./, "") : "";
    return (
        <Modal supportedOrientations={["portrait", "landscape"]} transparent visible animationType="fade" onRequestClose={close}>
            <View style={{ flex: 1, backgroundColor: "rgba(10,8,20,0.94)", alignItems: "center", justifyContent: "center", padding: 32 }}>
                <Text style={{ fontSize: 34, fontWeight: "700", color: "#ffffff", marginBottom: 24, textAlign: "center" }}>📱 {w.title}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 48 }}>
                    <View style={{ width: 300, height: 300, borderRadius: 24, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", padding: 14 }}>
                        {view.kind === "code" ? (
                            <Image source={{ uri: view.code.qrPng }} style={{ width: 272, height: 272 }} resizeMode="contain" accessibilityIgnoresInvertColors />
                        ) : view.kind === "done" ? (
                            <Text style={{ fontSize: 80 }}>✅</Text>
                        ) : (
                            <ActivityIndicator size="large" color="#1a1a2e" />
                        )}
                    </View>
                    <View style={{ maxWidth: 520, gap: 14 }}>
                        {view.kind === "done" ? (
                            <Text style={{ fontSize: 30, fontWeight: "700", color: "#ffffff" }}>{w.done}</Text>
                        ) : view.kind === "failed" ? (
                            <Text style={{ fontSize: 22, color: "#fde68a" }}>{w.failed}</Text>
                        ) : (
                            <>
                                <Text style={{ fontSize: 22, color: "#ffffff" }}>{w.scan}</Text>
                                <Text style={{ fontSize: 18, color: "rgba(255,255,255,0.75)", marginTop: 8 }}>{w.orType}</Text>
                                <Text style={{ fontSize: 26, fontWeight: "600", color: "#7dd3fc" }}>{host || " "}</Text>
                                <Text style={{ fontSize: 48, fontWeight: "800", letterSpacing: 6, color: "#ffffff" }}>
                                    {view.kind === "code" ? view.code.userCode : "····-····"}
                                </Text>
                                <Text style={{ fontSize: 18, color: "rgba(255,255,255,0.6)" }}>{w.waiting}</Text>
                            </>
                        )}
                    </View>
                </View>
                {view.kind !== "done" ? (
                    <View style={{ flexDirection: "row", gap: 20, marginTop: 36 }}>
                        <TvButton first label={w.other} onPress={() => { close(); openEmailSignIn(); }} />
                        <TvButton label={w.close} onPress={close} />
                    </View>
                ) : null}
            </View>
        </Modal>
    );
}
