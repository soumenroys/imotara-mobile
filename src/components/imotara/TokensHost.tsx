// #361 step 28 (01 Jan 2027): the app's Tokens screen (mock-ups A Android, B iPhone, G TV) — ☰ → Tokens, the
// chat's "Buy" / "Add tokens", and "Buy" on the web pages shown inside the app all open it via openTokens().
// Mounted once at the app root (App.tsx), so it opens over any tab. It also starts the app-wide token
// store (payments/tokenStore.ts) and tells it which account is signed in (real accounts only).
//
// ⛔ Only while the server's tokens switch is on — off (production today) ⇒ openTokens() does nothing and
//    the old upgrade sheet stays as it is. Never a web or rupee payment: Google Play / App Store only.
// ⛔ The TV shows no donate button, no "manage subscription" and no web links (it has no browser).
import React, { useCallback, useEffect, useState } from "react";
import { localDigits } from "../../lib/lang/localDigits";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { StatusFallback } from "./StatusLine";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "../../theme/ThemeContext";
import { useAuth } from "../../auth/AuthContext";
import { openEmailSignIn } from "../../auth/emailSignInBus";
import { useScreenText } from "../../lib/lang/screenText";
import TokenPackPicker from "./TokenPackPicker";
import { useTokenBuying } from "../../payments/useTokenBuying";
import { checkUnfinishedTokenPurchases, setTokenStoreAccount, startTokenStore } from "../../payments/tokenStore";
import { setTokensOpener, tokensChanged } from "../../payments/tokensBus";
import {
    TOKENS_EN, fetchTokenHistory, fetchTokenStatus, setTokensOnAccount, tokenFmt, tokenLineWhen, tokenReasonLabel,
    type TokenHistoryLine, type TokenStatus,
} from "../../payments/tokenStatus";

// openTokens / onTokensChanged / tokensChanged live in payments/tokensBus.ts (light, no sign-in imports).
export { openTokens, onTokensChanged, tokensChanged } from "../../payments/tokensBus";

export default function TokensHost() {
    const { accessToken, user } = useAuth() as any;
    const [visible, setVisible] = useState(false);

    // The store listener runs for the whole app life; the account follows sign-in / sign-out.
    useEffect(() => { startTokenStore(); }, []);
    useEffect(() => {
        setTokenStoreAccount(accessToken ?? null, accessToken ? (user?.id ?? null) : null);
        setTokensOnAccount(accessToken ?? null, accessToken ? (user?.id ?? null) : null); // #361 step 30
    }, [accessToken, user?.id]);
    useEffect(() => {
        setTokensOpener(() => setVisible(true));
        return () => setTokensOpener(null);
    }, []);

    // 🔴 iPhone (owner 01 Jan, TestFlight 1.8.2): the window stays mounted and is HIDDEN with visible={false}.
    // Removing a window while it is still showing left a dead window on top on iOS, and then no menu opened.
    const close = () => setVisible(false);
    return (
        <Modal visible={visible} animationType={Platform.isTV ? "fade" : "slide"} onRequestClose={close} supportedOrientations={["portrait", "landscape"]}>
            {visible ? <TokensScreen onClose={close} /> : null}
        </Modal>
    );
}

// #372 (owner 01 Jan 2027, screen recording): exported so a window that is already open (the swipe-in plan
// panel) can show Tokens INSIDE itself — iPhone refused a second window on top and the invisible one froze
// every tap. onEmailSignIn lets that host close itself first before the email sign-in window opens.
export function TokensScreen({ onClose, onEmailSignIn }: { onClose: () => void; onEmailSignIn?: () => void }) {
    const c = useColors();
    const insets = useSafeAreaInsets();
    const tv = Platform.isTV;
    const fs = tv ? 1.5 : 1;
    const { accessToken, anonymousAccessToken, signInWithGoogle, signInWithApple, appleSignInAvailable } = useAuth() as any;
    const { t, lang } = useScreenText("tokens", TOKENS_EN);
    const [status, setStatus] = useState<TokenStatus | null>(null);
    const [statusTried, setStatusTried] = useState(false); // #371: the loading line never stays after a failed load
    const [lines, setLines] = useState<TokenHistoryLine[] | null | undefined>(undefined);

    const reload = useCallback(() => {
        void fetchTokenStatus(accessToken ?? anonymousAccessToken ?? null).then((s) => { if (s) setStatus(s); setStatusTried(true); });
        if (accessToken) void fetchTokenHistory(accessToken, 20).then(setLines); else setLines(undefined);
    }, [accessToken, anonymousAccessToken]);
    useEffect(() => { reload(); }, [reload]);

    const buying = useTokenBuying(t, { onAdded: () => { reload(); tokensChanged(); } });
    const signedIn = !!accessToken && status?.signedIn !== false && status?.guest !== true;
    const reply = status?.prices?.chatReply ?? 6;
    const welcome = status?.prices?.welcomeTokens ?? 60;
    const freeDay = status?.dailyFreeReplies ?? status?.prices?.freeRepliesPerDay ?? 6;

    const h = (size: number, extra: object = {}) => ({ color: c.textPrimary, fontSize: size * fs, ...extra });
    const sub = (size = 13) => ({ color: c.textSecondary, fontSize: size * fs });
    const card = { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: 16, padding: 14 * fs, marginTop: 12 * fs };

    return (
        <>
            <View testID="tokens-screen" style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
                <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10 }}>
                    <Pressable testID="tokens-back" accessibilityRole="button" focusable onPress={onClose} hitSlop={12}
                        style={({ focused }: any) => ({ paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, borderWidth: focused ? 2 : 0, borderColor: c.primary })}>
                        <Text style={h(16, { color: c.primary })}>{Platform.OS === "ios" ? "‹ " : "← "}{t.back}</Text>
                    </Pressable>
                    <Text style={h(18, { fontWeight: "700", marginLeft: 12 })}>{t.title}{tv && status?.balances ? ` · ${status.balances.total.toLocaleString("en-IN")}` : ""}</Text>
                </View>
                <ScrollView contentContainerStyle={{ paddingHorizontal: 16 * (tv ? 3 : 1), paddingBottom: 32 + insets.bottom, maxWidth: tv ? 1100 : 640, width: "100%", alignSelf: "center" }}>
                    {status && !status.enabled ? <Text style={sub(15)}>{t.notYet}</Text> : null}
                    {/* #371: a live line while the balance loads (it showed "—" with no sign of work) */}
                    {status === null && !statusTried ? <StatusFallback k="loadingTokens" testID="tokens-status" /> : null}

                    {/* balance */}
                    {!tv ? (
                        <View style={card}>
                            <Text style={sub()}>{t.yourBalance}</Text>
                            <Text testID="tokens-balance" style={h(28, { fontWeight: "800", marginTop: 2 })}>
                                {signedIn && status?.balances ? localDigits(tokenFmt(t.nTokens, { n: status.balances.total.toLocaleString("en-IN") }), lang) : "—"}
                            </Text>
                            {signedIn && status?.unlimitedToday ? <Text style={sub()}>{t.noLimitToday}</Text> : null}
                            {signedIn && !status?.unlimitedToday && status?.freeRepliesLeft != null && status?.dailyFreeReplies != null ? (
                                <Text style={sub()}>{localDigits(tokenFmt(t.freeTodayLeft, { left: status.freeRepliesLeft, total: status.dailyFreeReplies, p: reply }), lang)}</Text>
                            ) : null}
                        </View>
                    ) : status?.freeRepliesLeft != null && status?.dailyFreeReplies != null ? (
                        <Text style={sub(15)}>{localDigits(tokenFmt(t.lineGuest, { left: status.freeRepliesLeft, total: status.dailyFreeReplies }), lang)}</Text>
                    ) : null}

                    {/* buy — or sign in first (a purchase never lands on a guest) */}
                    <View style={card}>
                        <Text style={h(15, { fontWeight: "700", marginBottom: 10 })}>{t.packsLabel}</Text>
                        {signedIn ? (
                            <>
                                <TokenPackPicker t={t} prices={buying.prices} selected={buying.selected} onSelect={buying.setSelected}
                                    onBuy={() => { void buying.buy(); }} busy={buying.busy} />
                                <Text style={[sub(12), { marginTop: 10 }]}>{Platform.OS === "ios" ? t.chargedApple : t.chargedPlay}</Text>
                                {!tv ? (
                                    <Pressable testID="tokens-restore" accessibilityRole="button" onPress={() => { void checkUnfinishedTokenPurchases().then(reload); }} style={{ marginTop: 10 }}>
                                        <Text style={{ color: c.primary, fontSize: 13 }}>{t.restore}</Text>
                                    </Pressable>
                                ) : null}
                            </>
                        ) : (
                            <>
                                <Text style={sub(14)}>{tokenFmt(t.signInForWelcome, { w: welcome, f: freeDay })}</Text>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                                    {!tv ? (
                                        <Pressable accessibilityRole="button" onPress={() => { void signInWithGoogle?.().then(reload); }} style={{ borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: c.primary }}>
                                            <Text style={{ color: c.onPrimary, fontWeight: "700" }}>Google</Text>
                                        </Pressable>
                                    ) : null}
                                    {Platform.OS === "ios" && appleSignInAvailable ? (
                                        <Pressable accessibilityRole="button" onPress={() => { void signInWithApple?.().then(reload); }} style={{ borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: c.textPrimary }}>
                                            <Text style={{ color: c.background, fontWeight: "700" }}>Apple</Text>
                                        </Pressable>
                                    ) : null}
                                    <Pressable accessibilityRole="button" focusable hasTVPreferredFocus={tv} onPress={() => { if (onEmailSignIn) { onEmailSignIn(); return; } onClose(); openEmailSignIn(); }}
                                        style={({ focused }: any) => ({ borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, borderWidth: focused ? 3 : 1, borderColor: c.primary })}>
                                        <Text style={{ color: c.primary, fontWeight: "700", fontSize: 14 * fs }}>{t.signIn}</Text>
                                    </Pressable>
                                </View>
                            </>
                        )}
                    </View>

                    {/* history — what was used, never what was said */}
                    {signedIn ? (
                        <View style={card}>
                            <Text style={h(15, { fontWeight: "700" })}>{tv ? t.tvRecent : t.history}</Text>
                            {!tv ? <Text style={sub(12)}>{t.historyNote}</Text> : null}
                            {lines === null ? <Text style={[sub(), { marginTop: 8 }]}>{t.historyFailed}</Text> : null}
                            {lines && lines.length === 0 ? <Text style={[sub(), { marginTop: 8 }]}>{t.nothingYet}</Text> : null}
                            {(lines ?? []).slice(0, tv ? 4 : 20).map((l, i) => (
                                <View key={`${l.at}-${i}`} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 7 * fs, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, marginTop: i ? 0 : 8 }}>
                                    <Text style={h(14)}>{tokenLineWhen(l.at, new Date(), t, lang)} · {tokenReasonLabel(l.reason, l.pack, t)}</Text>
                                    <Text style={h(14, { fontWeight: "700", color: l.delta > 0 ? c.success : c.textPrimary })}>{l.delta > 0 ? `+${l.delta}` : `−${Math.abs(l.delta)}`}</Text>
                                </View>
                            ))}
                        </View>
                    ) : null}

                    {/* what tokens pay for + the free way to talk */}
                    {status?.prices ? (
                        <View style={card}>
                            <Text style={h(15, { fontWeight: "700", marginBottom: 6 })}>{t.whatFor}</Text>
                            <Text style={sub()}>{tokenFmt(t.payChat, { n: reply })}</Text>
                            <Text style={sub()}>{tokenFmt(t.payStars, { q: status.prices.starsQuestion ?? 18, r: status.prices.starsOtherReading ?? 6 })}</Text>
                            <Text style={sub()}>{tokenFmt(t.payMindset, { n: status.prices.mindsetInsight ?? 18 })}</Text>
                            <Text style={sub()}>{tokenFmt(t.payVoice, { s: status.prices.storyVoice ?? 8, y: status.prices.yogaVoice ?? 5 })}</Text>
                            <Text style={sub()}>{tokenFmt(t.payFamily, { c: status.prices.familyChatPerMinute ?? 1, a: status.prices.familyAudioPerMinute ?? 2, v: status.prices.familyVideoPerMinute ?? 3 })}</Text>
                            <Text style={[sub(), { marginTop: 8, color: c.textPrimary }]}>{t.alwaysFree}</Text>
                        </View>
                    ) : null}
                </ScrollView>
            </View>
        </>
    );
}
