// src/components/imotara/UpgradeSheet.tsx
// Native upgrade modal.
//   iOS     → Apple IAP via expo-iap (StoreKit 2). Requires App Store Connect products.
//   Android → Google Play Billing via expo-iap. Requires Play Console products.
//
// 💰 PRICES COME FROM THE STORE on both platforms (see payments/storePricing.ts). Android used
// to render a hardcoded rupee string from PLAN_DEFS, which meant a reprice in a
// console needed an app release to match. It no longer does.
//
// 🔴 THERE IS NO RAZORPAY PATH HERE, AND THERE MUST NOT BE ONE. Play policy
// requires Play Billing for digital content sold in a Play-distributed app, and
// Apple requires IAP for the same. A `doAndroidPurchase()` that opened Razorpay
// checkout used to live in this file — unreachable, nothing ever called it —
// and it was deleted on 2026-09-18 rather than left as a loaded gun.
// Connect SESSION MINUTES are the one exception and they live in
// ConnectScreen.tsx, covered by App Store rule 3.1.3(d). See
// `paymentPlatformGating.test.ts`, which fails the build if a call site returns.

import { openEmailSignIn, onEmailSignInClosed } from "../../auth/emailSignInBus";
import React, { useEffect, useRef, useState } from "react";
import { DEBUG_UI_ENABLED } from "../../config/debug";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    Modal,
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Platform,
    Linking
} from "react-native";
import type { Purchase, Product, ProductSubscription } from "expo-iap";
import { readStorePricing, introNote, storePaidPrice, androidOfferToken, iosSubscriptionGroup } from "../../payments/storePricing";
import { storeSkuFor } from "../../payments/upgradePlans";
import { appleAccountTokenFor } from "../../payments/appleAccountToken";
import {
    classifyAndroidVerifyResponse,
    isPendingPurchase,
    pendingPaymentMessage,
    PENDING_PAYMENT_TITLE,
    recoverAndroidPurchases,
} from "../../payments/androidPurchaseSafety";
import { appAlert } from "../../lib/tv/appAlert";
import { isTokenStoreBuying, isTokenV2Sku } from "../../payments/tokenStore";
let _iapMod: typeof import("expo-iap") | null = null;
try { _iapMod = require("expo-iap"); } catch { /* not available in dev builds */ }
const useIAP: typeof import("expo-iap")["useIAP"] = _iapMod?.useIAP ?? (() => ({ connected: false, products: [], subscriptions: [], availablePurchases: [], currentPurchase: undefined, currentPurchaseError: undefined, finishTransaction: async () => {}, getProducts: async () => {}, getSubscriptions: async () => {}, requestPurchase: async () => {}, requestSubscription: async () => {} } as any));
const getAvailablePurchases: typeof import("expo-iap")["getAvailablePurchases"] = _iapMod?.getAvailablePurchases ?? (async () => []);
// #267 D: StoreKit's "may this person still get the free week?" — iOS only; missing ⇒ never shown.
const isEligibleForIntroOfferIOS: ((groupId: string) => Promise<boolean>) | undefined = (_iapMod as any)?.isEligibleForIntroOfferIOS;
import { useColors } from "../../theme/ThemeContext";
import { useAuth } from "../../auth/AuthContext";
import { supabase } from "../../lib/supabase/client";
import { buildApiUrl } from "../../config/api";
import {
    PLAN_DEFS,
    TOKEN_PACK_DEFS,
    IOS_SUBSCRIPTION_SKUS,
    IOS_TOKEN_SKUS,
    iosSkuToProductId,
    ANDROID_SUBSCRIPTION_SKUS,
    ANDROID_TOKEN_SKUS,
    ANDROID_SUBSCRIPTION_SET,
    type PlanPeriod,
    type PlanDef,
    type ProductId,
} from "../../payments/upgradePlans";
import type { PurchaseIOS } from "expo-iap"; // type-only, no runtime cost
import { fromWebTier, normaliseTier, prettyTier } from "../../licensing/featureGates";

type Props = {
    visible: boolean;
    onClose: () => void;
    onPurchaseComplete: () => Promise<void>;
    currentTier?: string | null;
    /** #267 A: where "Back to chat" after a purchase goes. Opened from Settings or a panel ⇒ the
     *  caller takes the person to the chat; without it the sheet only closes (already on the chat). */
    onBackToChat?: () => void;
};

// ── Shared fetch helper ───────────────────────────────────────────────────────

// Wraps a fetch with a manual AbortController timeout.
// AbortSignal.timeout() is not available on Hermes (Android/iOS JS engine).
function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

// ── Android: Google Play Billing via expo-iap ─────────────────────────────────
// Used in onPurchaseSuccess when Platform.OS === 'android'.
// The actual purchase trigger happens via requestPurchase/requestSubscription in useIAP.

/**
 * 🔴 A GUEST IS NOT SIGNED IN (25 Oct 2026). On the phone a guest's session IS
 * the anonymous one, so `!!session?.access_token` called every guest signed in —
 * and a guest could pay Plus onto an identity that vanishes on reinstall. Guests
 * now see the quota card's "Upgrade" (their replies are counted since 1.6.0),
 * so the sheet must send them to sign in first. Same line AuthContext draws
 * between accessToken and anonymousAccessToken.
 */
function isRealAccount(session: { access_token?: string; user?: { is_anonymous?: boolean } } | null | undefined): boolean {
    return !!session?.access_token && session.user?.is_anonymous !== true;
}

async function verifyAndroidPurchase(
    productId: ProductId,
    purchaseToken: string,
    accessToken: string,
    // #44: the store price, for the payment RECORD only (Play's server API has none).
    paid: { paidMicros: number; paidCurrency: string } | null = null,
): Promise<{ ok: boolean; pending?: boolean; error?: string }> {
    const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
    };

    try {
        const res = await fetchWithTimeout(
            buildApiUrl("/api/payments/google-play/verify"),
            { method: "POST", headers, body: JSON.stringify({ productId, purchaseToken, ...(paid ?? {}) }) },
            30_000,
        );
        const data = await res.json().catch(() => ({}));
        // 🔴 27 Nov 2026: a PENDING payment answers 202 { pending: true } — it is not a failure.
        const outcome = classifyAndroidVerifyResponse(res.status, data);
        if (outcome.status === "ok") return { ok: true };
        if (outcome.status === "pending") return { ok: false, pending: true };
        return { ok: false, error: outcome.error };
    } catch {
        const polled = await pollLicenseStatus(headers, productId);
        if (polled) return { ok: true };
        return { ok: false, error: "Verification pending — tap Restore purchases to activate." };
    }
}

/**
 * Polls /api/license/status until the tier matches the purchased product,
 * or times out. Handles the case where the webhook grants the license
 * after verify-payment returns a non-ok status.
 */
async function pollLicenseStatus(
    headers: Record<string, string>,
    productId: ProductId,
): Promise<boolean> {
    const expectedTier = productId.startsWith("pro") ? "pro" : productId.startsWith("plus") ? "plus" : null;
    if (!expectedTier) return false; // token packs don't change tier

    const POLL_INTERVAL = 3000;
    const POLL_ATTEMPTS = 7; // 21s total

    for (let i = 0; i < POLL_ATTEMPTS; i++) {
        await new Promise(r => setTimeout(r, POLL_INTERVAL));
        try {
            const res = await fetchWithTimeout(
                buildApiUrl("/api/license/status"),
                { method: "GET", headers },
                8_000,
            );
            if (res.ok) {
                const data = await res.json();
                // 🔴 THE TIER IS AT `license.tier`, NOT `data.tier`.
                //
                // This read `data?.tier` — a field /api/license/status has never
                // sent. The response is { ok, mode, license: { tier }, org, user }.
                // So `tier` was always "", never matched, and this poll could
                // NEVER return true: it burned its full 21 seconds and reported
                // failure every single time.
                //
                // That matters because of WHERE it sits — the catch block for a
                // failed Play verification call. At that point the user HAS PAID,
                // Google has the money, and the webhook grants the licence
                // server-side. This poll exists to notice that and confirm the
                // purchase. Instead every such user was told "Verification
                // pending — tap Restore purchases to activate", moments after
                // paying. Reachable in production since the Play products went
                // live on 2026-09-30.
                //
                // 🔑 Same bug shipped on web in settings/page.tsx (fixed 474772f).
                // Two places, same mistake, both silently degrading to "free".
                // The reads at the bottom of this file already did it correctly.
                const tier = String(data?.license?.tier ?? "").toLowerCase();
                if (tier === expectedTier || tier === "pro") return true;
            }
        } catch {
            // Network hiccup — keep polling
        }
    }
    return false;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function UpgradeSheet({ visible, onClose, onPurchaseComplete, currentTier, onBackToChat }: Props) {
    const colors = useColors();
    const { signInWithGoogle, signInWithApple, appleSignInAvailable } = useAuth();
    const [period, setPeriod] = useState<PlanPeriod>("monthly");
    const [purchasing, setPurchasing] = useState<string | null>(null);
    const [restoring, setRestoring] = useState(false);
    // freshTier: read from AsyncStorage when the sheet opens to avoid stale HistoryContext tier.
    // SettingsContext.onAuthStateChange writes the authoritative tier to AsyncStorage, but
    // HistoryContext (which owns licenseTier state) doesn't re-read after that update.
    const [freshTier, setFreshTier] = useState<string | null>(currentTier ?? null);
    const [signingIn, setSigningIn] = useState(false);
    const [userEmail, setUserEmail] = useState<string | undefined>();
    const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null); // null = loading
    const [purchaseSuccess, setPurchaseSuccess] = useState<{ tierName: string; isTokenPack: boolean } | null>(null);
    // Ref mirrors isSignedIn so stale closures (e.g. the onSuccess callback captured
    // in promptSignIn before sign-in) always read the latest value via .current.
    const isSignedInRef = useRef<boolean | null>(null);
    // Caches the access token so onPurchaseSuccess never calls getSession() on the
    // hot path — Supabase's lock manager blocks concurrent getSession/refreshSession
    // calls, which would cause the spinner to hang indefinitely.
    const accessTokenRef = useRef<string | null>(null);
    // #361: the signed-in account's id, sent to Apple as appAccountToken (see appleAccountToken.ts).
    const userIdRef = useRef<string | null>(null);
    // #44: the latest store-product lookup, for onPurchaseSuccess (captured inside useIAP).
    const storeProductRef = useRef<(sku: string) => unknown>(() => undefined);
    const purchaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Single gate: once any purchase outcome is handled, all further events are ignored
    const purchaseOutcomeHandledRef = useRef(false);

    /**
     * 🔴 HOW LONG BEFORE WE TELL SOMEONE THEIR PURCHASE MIGHT HAVE FAILED.
     *
     * Observed on Android 2026-10-02, on the FIRST real Play purchase this app
     * has ever had: the old 60 s timer fired at 16:30:45, the purchase returned
     * at 16:30:51 and verified at 16:30:54. **The user was told "Your purchase
     * may have been received… tap Restore" six seconds BEFORE it succeeded**,
     * then congratulated moments later. iOS was worse still, at 40 s.
     *
     * ⚠️ THE WINDOW IS NOT OURS. Between requestPurchase() and the callback the
     * user is inside Google's or Apple's sheet — reading it, typing a card,
     * clearing 3-D Secure, waiting on a bank OTP, doing Face ID. Minutes are
     * ordinary. A bound tuned to the fast path turns a slow success into a
     * visible failure, on the one screen where that costs money.
     *
     * 🔑 It remains a real safety net: without it a callback that never arrives
     * (GMS absent, sheet dismissed with no event) would spin forever. It is
     * simply bounded to the worst realistic payment, not the typical one.
     */
    const PURCHASE_TIMEOUT_MS = 300_000;
    const isRestoringRef = useRef(false);
    // Email sign-in hides the Modal instead of unmounting the sheet — see signInWithEmailThenResume.
    const [hiddenForEmail, setHiddenForEmail] = useState(false);
    const emailResumeCleanupRef = useRef<(() => void) | null>(null);
    useEffect(() => () => { emailResumeCleanupRef.current?.(); }, []);
    // A tap while the signed-in answer is still loading waits for it (iOS guest race, 27 Nov 2026).
    const checkingSignInRef = useRef(false);
    // Polls the ref only — never supabase.auth here (its lock can hang while checkSession refreshes).
    const waitForSignedInAnswer = async (timeoutMs = 5_000) => {
        const until = Date.now() + timeoutMs;
        while (isSignedInRef.current === null && Date.now() < until) {
            await new Promise((r) => setTimeout(r, 100));
        }
    };
    const handleRestoreRef = useRef<() => Promise<void>>(async () => {});

    useEffect(() => {
        purchaseOutcomeHandledRef.current = false;
        async function checkSession() {
            let { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) {
                const { data: { session: refreshed } } = await supabase.auth.refreshSession();
                session = refreshed;
            }
            setUserEmail(session?.user?.email);
            setIsSignedIn(isRealAccount(session));
            isSignedInRef.current = isRealAccount(session);
            accessTokenRef.current = isRealAccount(session) ? session!.access_token : null;
            userIdRef.current = isRealAccount(session) ? session!.user?.id ?? null : null;

            // Read the freshest tier from AsyncStorage — avoids the stale React state
            // in HistoryContext when SettingsContext has already written a newer tier.
            try {
                const stored = await AsyncStorage.getItem("imotara_license_tier_v1");
                // normalise so a legacy "PREMIUM" renders as Plus, not as itself.
                setFreshTier(stored ? normaliseTier(stored) : (currentTier ?? null));
            } catch {
                setFreshTier(currentTier ?? null);
            }
        }
        checkSession();
    }, [visible, currentTier]);

    // Keep isSignedIn in sync with the global auth state (handles async deep-link OAuth)
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setIsSignedIn(isRealAccount(session));
            isSignedInRef.current = isRealAccount(session);
            accessTokenRef.current = isRealAccount(session) ? session!.access_token : null;
            userIdRef.current = isRealAccount(session) ? session!.user?.id ?? null : null;
            setUserEmail(session?.user?.email);
        });
        return () => subscription.unsubscribe();
    }, []);

    // ── expo-iap: handles both iOS (Apple IAP) and Android (Google Play Billing) ──
    const {
        connected,
        products,
        subscriptions,
        fetchProducts,
        requestPurchase,
        finishTransaction,
        restorePurchases,
    } = useIAP({
        onPurchaseSuccess: async (purchase: Purchase) => {
            // Handles BOTH iOS and Android
            if (DEBUG_UI_ENABLED) console.log("[IAP] onPurchaseSuccess:", purchase.productId, "gate=", purchaseOutcomeHandledRef.current);
            // 🔴 #361 step 28: a Day-0 token pack (tokens_v2_*) belongs to the app-wide token store
            // (payments/tokenStore.ts) — it may be for a FAMILY balance. Never verified, never finished
            // (consumed) here, and it does not take this sheet's gate.
            if (isTokenV2Sku(purchase.productId)) return;
            // Gate check first — whichever callback fires first (success or error) claims the gate.
            if (purchaseOutcomeHandledRef.current) return;
            purchaseOutcomeHandledRef.current = true;
            // Do NOT clear purchaseTimeoutRef here — keep it as last-resort safety net.
            // It will be cleared in finally once verification finishes or fails.

            let serverVerified = false;
            try {
                const productId = iosSkuToProductId(purchase.productId ?? "");
                if (!productId) {
                    // Unmapped product ID — still finish the transaction so it doesn't
                    // stay pending/unacknowledged (App Store/Play can auto-refund after
                    // 3 days). We don't know if this was a token pack or subscription;
                    // isConsumable: true is the safer guess — correct if it really was a
                    // token pack, and a harmless no-op (same as not calling it at all) if
                    // it was actually a subscription, since Android rejects consumeAsync
                    // on subscription purchase tokens.
                    try { await finishTransaction({ purchase, isConsumable: true }); } catch { /* ignore */ }
                    return;
                }

                const isTokenPack = productId.startsWith("tokens_");

                // Use the cached access token — avoids calling getSession() on the hot
                // path, which can block on Supabase's internal lock if checkSession() is
                // concurrently running a refreshSession() network call.
                let accessToken = accessTokenRef.current;

                // If the ref is still null the component just mounted — do a single timed
                // getSession() attempt (10 s) before giving up.
                if (!accessToken) {
                    if (DEBUG_UI_ENABLED) console.log("[IAP] accessToken not cached yet — attempting timed getSession");
                    try {
                        const result = await Promise.race([
                            supabase.auth.getSession(),
                            new Promise<never>((_, reject) =>
                                setTimeout(() => reject(new Error("session_timeout")), 10_000)),
                        ]);
                        accessToken = isRealAccount(result.data.session) ? result.data.session!.access_token : null;
                        if (accessToken) accessTokenRef.current = accessToken;
                    } catch (e) {
                        if (DEBUG_UI_ENABLED) console.log("[IAP] getSession timeout/error:", String(e));
                    }
                }

                if (!accessToken) {
                    if (DEBUG_UI_ENABLED) console.log("[IAP] no session — showing sign in required");
                    // iOS: finish so StoreKit stops re-delivering; restore re-reads it after sign-in.
                    // 🔴 Android (27 Nov 2026): NOT finished. An acknowledged Play purchase is never
                    // listed as unfinished again, so the launch sweep (androidPurchaseSafety.ts)
                    // could not grant it after sign-in. Unfinished, it is retried; unconfirmed for
                    // 3 days, Play refunds it by itself.
                    if (Platform.OS !== "android") {
                        try { await finishTransaction({ purchase, isConsumable: isTokenPack }); } catch { /* ignore */ }
                    }
                    appAlert(
                        "Sign in required",
                        "Please sign in and re-open the app to activate your purchase. Your payment is safe — tap 'Restore purchases' after signing in.",
                    );
                    return;
                }

                if (DEBUG_UI_ENABLED) console.log("[IAP] session: true user:", userEmail ?? "unknown platform:", Platform.OS);

                if (Platform.OS === "android") {
                    // ── Android: Google Play Billing verification ──────────────────
                    // 🔴 27 Nov 2026: a PENDING payment (UPI collect, cash, slow bank) is not
                    // paid yet. Nothing to verify, nothing to finish — say so calmly. When Google
                    // completes it, the launch sweep / Restore grants it (androidPurchaseSafety.ts).
                    if (isPendingPurchase(purchase)) {
                        appAlert(PENDING_PAYMENT_TITLE, pendingPaymentMessage(isTokenPack));
                        return;
                    }
                    const purchaseToken = (purchase as any).purchaseToken ?? (purchase as any).transactionReceipt ?? "";
                    if (!purchaseToken) {
                        // ⛔ Not finished: expo-iap cannot acknowledge without a token anyway, and
                        // an unverified purchase must stay retryable (27 Nov 2026).
                        appAlert("Purchase error", "No purchase token received. Please try again.");
                        return;
                    }
                    const androidResult = await verifyAndroidPurchase(
                        productId as ProductId,
                        purchaseToken,
                        accessToken,
                        storePaidPrice(storeProductRef.current(productId as string)),
                    );
                    if (androidResult.pending) {
                        appAlert(PENDING_PAYMENT_TITLE, pendingPaymentMessage(isTokenPack));
                        return;
                    }
                    if (!androidResult.ok) {
                        // 🔴 NEVER finish an unconfirmed purchase (27 Nov 2026). This used to
                        // acknowledge it "so Play doesn't auto-refund" — which made the failure
                        // permanent: an acknowledged purchase is never offered for retry, so the
                        // person paid and Plus never came. Left unfinished, the launch sweep and
                        // 'Restore previous plan' retry it; if it truly cannot be confirmed in
                        // 3 days, Play refunds it — the honest outcome.
                        appAlert("Verification failed", androidResult.error ?? "Your payment is safe. Tap 'Restore previous plan' to try again.");
                        return;
                    }
                    serverVerified = true;
                    try {
                        await finishTransaction({ purchase, isConsumable: isTokenPack });
                    } catch { /* safe to ignore */ }
                } else {
                    // ── iOS: Apple IAP verification ────────────────────────────────
                    const iosTransactionId = (purchase as PurchaseIOS).transactionId ?? purchase.id;
                    if (DEBUG_UI_ENABLED) console.log("[IAP] verifying transactionId:", iosTransactionId);
                    const verifyAbort = new AbortController();
                    const verifyAbortTimer = setTimeout(() => verifyAbort.abort(), 35_000);
                    let verifyRes: Response;
                    try {
                        verifyRes = await fetch(buildApiUrl("/api/license/verify-apple-purchase"), {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${accessToken}`,
                            },
                            body: JSON.stringify({ productId, transactionId: iosTransactionId }),
                            signal: verifyAbort.signal,
                        });
                    } finally {
                        clearTimeout(verifyAbortTimer);
                    }
                    if (DEBUG_UI_ENABLED) console.log("[IAP] verify response status:", verifyRes.status);
                    if (!verifyRes.ok) {
                        const errBody = await verifyRes.json().catch(() => ({})) as { error?: string };
                        appAlert(
                            "Verification failed",
                            `${errBody.error ?? "Unknown error"}. Re-open the app to retry, or tap 'Restore previous purchases'.`,
                        );
                        return;
                    }
                    serverVerified = true;
                    try {
                        await finishTransaction({ purchase, isConsumable: isTokenPack });
                    } catch { /* safe to ignore — transaction may already be finalized */ }
                }

                try { await onPurchaseComplete(); } catch { /* best-effort */ }
                const tierName = isTokenPack
                    ? "credits"
                    : prettyTier(fromWebTier(PLAN_DEFS.find((p) => p.id === productId)?.tier));
                setPurchaseSuccess({ tierName, isTokenPack });
            } catch (err) {
                if (DEBUG_UI_ENABLED) console.log("[IAP] onPurchaseSuccess catch:", String(err));
                if (serverVerified) {
                    appAlert(
                        "Purchase complete",
                        "Your payment was received. Please restart the app to activate your new plan.",
                    );
                } else {
                    appAlert(
                        "Verification failed",
                        "Could not reach the server. Re-open the app to retry, or tap 'Restore previous purchases'.",
                    );
                }
            } finally {
                // Clear the safety-net timeout and spinner together.
                if (purchaseTimeoutRef.current) { clearTimeout(purchaseTimeoutRef.current); purchaseTimeoutRef.current = null; }
                setPurchasing(null);
            }
        },
        onPurchaseError: (error) => {
            // Handle errors on both platforms
            const code = (error as any).code ?? "";
            const msg = (error as any).message ?? "";
            if (DEBUG_UI_ENABLED) console.log("[IAP] onPurchaseError:", code, msg, "gate=", purchaseOutcomeHandledRef.current);
            // #361 step 28: an error while the token store is buying is the token store's to show.
            if (isTokenStoreBuying() || isTokenV2Sku((error as any).productId)) return;
            // Gate check FIRST — if onPurchaseSuccess already claimed the gate, return
            // immediately without clearing the spinner (success handler owns it now).
            if (purchaseOutcomeHandledRef.current) return;
            purchaseOutcomeHandledRef.current = true;
            // We own the gate: clear timeout and spinner
            if (purchaseTimeoutRef.current) { clearTimeout(purchaseTimeoutRef.current); purchaseTimeoutRef.current = null; }
            setPurchasing(null);
            if (code === "E_USER_CANCELLED") return;

            const isAlreadyOwned =
                code === "E_ALREADY_OWNED" ||
                msg.toLowerCase().includes("already owned") ||
                msg.toLowerCase().includes("already purchased");
            if (isAlreadyOwned) {
                appAlert(
                    "Already subscribed",
                    "This plan is already active on your Apple account. Tap 'Restore previous purchases' below to link it to your profile.",
                    [{ text: "OK" }],
                );
                return;
            }
            appAlert("Purchase failed", msg || "Please try again.");
        },
    });

    useEffect(() => {
        if (!connected || !visible) return;
        if (Platform.OS === "ios") {
            fetchProducts({ skus: [...IOS_SUBSCRIPTION_SKUS], type: "subs" }).catch(() => {});
            fetchProducts({ skus: [...IOS_TOKEN_SKUS], type: "in-app" }).catch(() => {});
        } else if (Platform.OS === "android") {
            // Google Play Billing — fetch both subscription and in-app products
            fetchProducts({ skus: [...ANDROID_SUBSCRIPTION_SKUS], type: "subs" }).catch(() => {});
            fetchProducts({ skus: [...ANDROID_TOKEN_SKUS], type: "in-app" }).catch(() => {});
        }
    }, [connected, visible]);

    // expo-iap v3: in-app products → products[], auto-renewable → subscriptions[]
    // Both platforms populate these — the effect above fetches for Android too.
    const storeProduct = (sku: string): Product | ProductSubscription | undefined =>
        products.find((p) => p.id === sku) ?? subscriptions.find((s) => s.id === sku);
    // Keep ref current so onPurchaseSuccess can read the price (same pattern as handleRestoreRef).
    storeProductRef.current = storeProduct;

    // #267 D: ask StoreKit once per subscription group whether this person may still get the
    // introductory offer (the free week). Until it answers — or if it fails — no free-week line.
    const [introEligibleByGroup, setIntroEligibleByGroup] = useState<Record<string, boolean>>({});
    useEffect(() => {
        if (Platform.OS !== "ios" || !isEligibleForIntroOfferIOS) return;
        const groups = [...new Set(subscriptions.map((p) => iosSubscriptionGroup(p)).filter((g): g is string => !!g))]
            .filter((g) => !(g in introEligibleByGroup));
        if (groups.length === 0) return;
        let alive = true;
        for (const g of groups) {
            isEligibleForIntroOfferIOS(g)
                .then((ok) => { if (alive) setIntroEligibleByGroup((m) => ({ ...m, [g]: ok === true })); })
                .catch(() => { if (alive) setIntroEligibleByGroup((m) => ({ ...m, [g]: false })); });
        }
        return () => { alive = false; };
    }, [subscriptions, introEligibleByGroup]);

    /**
     * 💰 Prices come from the STORE on both platforms — see
     * `src/payments/storePricing.ts` for why, and for the pricing-phase trap
     * that made "Free" render as the plan's price.
     */
    const pricingFor = (sku: string, fallbackInr: number) => {
        const product = storeProduct(sku);
        const group = iosSubscriptionGroup(product);
        return readStorePricing(product, fallbackInr, group ? introEligibleByGroup[group] : undefined);
    };

    /**
     * 🔴 ONLY OFFER WHAT THE STORE WILL ACTUALLY SELL.
     *
     * Observed on Android 2026-10-02: the four credit packs were advertised with
     * prices, and none of them existed in Play Console. The device's own
     * Billing log said so plainly —
     *
     *     fetchProductsAndroid payload: {"type":"in-app","skus":["tokens_100",…]}
     *     fetchProductsAndroid result:  []
     *
     * — while the `subs` fetch in the same breath returned both plans. Tapping a
     * pack called requestPurchase() with a SKU Play has never heard of, and the
     * ₹49/₹99/₹199/₹499 on the buttons were the hardcoded `priceInr` fallbacks
     * from upgradePlans.ts, not store prices.
     *
     * 🔑 Advertising an unbuyable price is worse than offering nothing: the user
     * taps, it fails, and they conclude payment is broken.
     *
     * ⚠️ Deliberately a POSITIVE test (`is it in the store?`) rather than hiding
     * on a known-empty list. Before the fetch resolves this is empty and the
     * section is simply absent, then appears — a reveal, not a flash-and-vanish.
     * And if a product is ever deactivated in either console, this stops
     * advertising it without anyone needing to remember to edit the catalogue.
     */
    const sellableTokenPacks = TOKEN_PACK_DEFS.filter(
        (pack) => !!storeProduct(storeSkuFor(pack.id)),
    );

    // ── Sign-in prompt (shown when purchase attempted while logged out) ───────
    // On Android, WebBrowser.openAuthSessionAsync returns type:'dismiss' when the
    // OAuth redirect fires as a system deep-link intent. The session arrives async
    // via onAuthStateChange, not synchronously after signInWithGoogle() resolves.
    // We subscribe to onAuthStateChange BEFORE opening OAuth so we catch both paths.
    /**
     * 🔴 EMAIL SIGN-IN RESUMES THE PURCHASE, LIKE GOOGLE AND APPLE DO (27 Nov 2026).
     *
     * iOS cannot present the email sheet over this one, so it used to call onClose() — which
     * UNMOUNTS this sheet in every host, losing the purchase the person had tapped (and the
     * purchase listener with it). Now the sheet only HIDES its Modal, stays mounted, and when
     * the email sheet closes it comes back: signed in with a real account ⇒ the purchase (or
     * restore) carries on; closed without signing in ⇒ the sheet is simply back.
     */
    const signInWithEmailThenResume = (onSuccess: () => void) => {
        setHiddenForEmail(true);
        const unsubscribe = onEmailSignInClosed(() => {
            unsubscribe();
            emailResumeCleanupRef.current = null;
            // Give the email Modal its dismiss animation before the sheet presents again (iOS).
            setTimeout(() => {
                setHiddenForEmail(false);
                if (isSignedInRef.current === true && accessTokenRef.current) setTimeout(() => onSuccess(), 450);
            }, 450);
        });
        emailResumeCleanupRef.current = unsubscribe;
        setTimeout(() => openEmailSignIn(), 450);
    };

    const promptSignIn = (onSuccess: () => void) => {
        const doSignIn = async (method: "google" | "apple") => {
            setSigningIn(true);
            let resolved = false;
            let cleanupTimer: ReturnType<typeof setTimeout> | null = null;

            const resolve = (session: { access_token?: string; user?: { email?: string; is_anonymous?: boolean } } | null) => {
                if (resolved) return;
                resolved = true;
                if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = null; }
                subscription.unsubscribe();
                setUserEmail(session?.user?.email);
                setIsSignedIn(isRealAccount(session));
                isSignedInRef.current = isRealAccount(session);
                setSigningIn(false);
                // ⛔ An anonymous session event is not the sign-in we are waiting for.
                if (isRealAccount(session)) setTimeout(() => onSuccess(), 0);
            };

            const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
                if (resolved) return;
                if (event === "SIGNED_IN" && isRealAccount(session)) {
                    resolve(session);
                }
            });

            try {
                if (method === "google") {
                    const result = await signInWithGoogle();

                    if (!resolved) {
                        const { data: { session } } = await supabase.auth.getSession();
                        if (isRealAccount(session)) {
                            resolve(session);
                            return;
                        }

                        if (result.success) {
                            // iOS: session set synchronously — wait briefly for onAuthStateChange
                            cleanupTimer = setTimeout(() => {
                                if (!resolved) resolve(null);
                            }, 3000);
                        } else if (Platform.OS === "android") {
                            // Android: openAuthSessionAsync returns "dismiss" when the deep-link
                            // intent fires. The Linking handler in AuthContext calls setSession
                            // asynchronously — give it time to arrive.
                            cleanupTimer = setTimeout(() => {
                                if (!resolved) resolve(null);
                            }, 8000);
                        } else {
                            // iOS: user cancelled the browser — no session is coming
                            resolve(null);
                        }
                    }
                } else {
                    await signInWithApple();
                    if (!resolved) {
                        const { data: { session } } = await supabase.auth.getSession();
                        if (isRealAccount(session)) {
                            resolve(session);
                        } else {
                            // Apple sign-in resolves synchronously — if no session, it failed
                            resolve(null);
                        }
                    }
                }
            } catch {
                resolve(null);
                appAlert("Sign in failed", "Please try again.");
            }
        };

        const buttons: any[] = [
            { text: "Not now", style: "cancel" },
            { text: "Sign in with Google", onPress: () => doSignIn("google") },
        ];
        if (Platform.OS === "ios" && appleSignInAvailable) {
            buttons.push({ text: "Sign in with Apple", onPress: () => doSignIn("apple") });
        }
        // #134 (12 Nov 2026): any email address. iOS cannot present the email sheet over this one,
        // so close it first; once signed in, they come back to Upgrade and buy as a real account.
        buttons.push({ text: "Sign in with email", onPress: () => signInWithEmailThenResume(onSuccess) });
        appAlert(
            "Sign in to upgrade",
            "Sign in so your purchase is linked to your account and can be restored on any device.",
            buttons,
        );
    };

    const handleIosPurchase = async (sku: string, type: "subs" | "in-app") => {
        if (DEBUG_UI_ENABLED) console.log("[IAP] handleIosPurchase:", sku, "purchasing=", purchasing, "signingIn=", signingIn, "signedIn=", isSignedInRef.current);
        if (purchasing || signingIn || checkingSignInRef.current) return;
        // 🔴 27 Nov 2026: this only blocked `=== false`, so a tap while the answer was still
        // `null` (sheet just opened) went straight to Apple — a guest could pay onto an identity
        // that vanishes on reinstall. Wait for the answer, then require a REAL account — the
        // same rule as Android (signed in AND a real-account token).
        if (isSignedInRef.current === null) {
            checkingSignInRef.current = true;
            try { await waitForSignedInAnswer(); } finally { checkingSignInRef.current = false; }
        }
        if (isSignedInRef.current !== true || !accessTokenRef.current) {
            promptSignIn(() => handleIosPurchase(sku, type));
            return;
        }
        purchaseOutcomeHandledRef.current = false;
        setPurchasing(sku);
        // Safety net for a callback that never arrives (Sandbox delay, StoreKit
        // quirk). See PURCHASE_TIMEOUT_MS — this was 40 s, shorter even than
        // Android's 60 s, on a flow that routinely includes Face ID and an
        // App Store password prompt.
        purchaseTimeoutRef.current = setTimeout(() => {
            // Same gate as Android: never alarm a purchase already in flight.
            if (purchaseOutcomeHandledRef.current) return;
            setPurchasing(null);
            appAlert(
                "Taking longer than expected",
                "Your purchase may have been received. Tap 'Restore previous purchases' below to activate your plan.",
            );
        }, PURCHASE_TIMEOUT_MS);
        try {
            const appAccountToken = appleAccountTokenFor(userIdRef.current);
            await requestPurchase({ type, request: { apple: { sku, ...(appAccountToken ? { appAccountToken } : {}) } } });
        } catch (err: any) {
            if (purchaseTimeoutRef.current) { clearTimeout(purchaseTimeoutRef.current); purchaseTimeoutRef.current = null; }
            setPurchasing(null);
            const errCode = (err as any)?.code ?? "";
            const errMsg  = String((err as any)?.message ?? "");
            if (DEBUG_UI_ENABLED) console.log("[IAP] requestPurchase catch:", errCode, errMsg, "gate=", purchaseOutcomeHandledRef.current);
            // onPurchaseError fires as a separate event for the same failure.
            // Only show a dialog here if that callback hasn't already handled it.
            if (!purchaseOutcomeHandledRef.current && errCode !== "E_USER_CANCELLED") {
                purchaseOutcomeHandledRef.current = true;
                const isAlreadyOwned =
                    errCode === "E_ALREADY_OWNED" ||
                    errMsg.toLowerCase().includes("already owned") ||
                    errMsg.toLowerCase().includes("already purchased");
                if (isAlreadyOwned) {
                    appAlert(
                        "Already subscribed",
                        "This plan is already active on your Apple account. Tap 'Restore previous purchases' below to link it to your profile.",
                        [{ text: "OK" }],
                    );
                } else if (errMsg) {
                    appAlert("Purchase failed", errMsg);
                }
            }
        }
    };

    // ── Android: Google Play Billing via expo-iap ─────────────────────────────
    // The actual purchase result is handled in onPurchaseSuccess above.
    // This function just triggers the Google Play purchase sheet.
    const handleAndroidPurchase = async (productId: ProductId) => {
        if (purchasing || signingIn) return;
        if (isSignedInRef.current === false) {
            promptSignIn(() => handleAndroidPurchase(productId));
            return;
        }
        if (!accessTokenRef.current) {
            promptSignIn(() => handleAndroidPurchase(productId));
            return;
        }
        if (!connected) {
            appAlert("Store unavailable", "Google Play Billing is not connected. Please try again.");
            return;
        }
        setPurchasing(productId);
        purchaseOutcomeHandledRef.current = false;
        // Safety net for a callback that never arrives (GMS missing, Play sheet
        // closed without an event). See PURCHASE_TIMEOUT_MS for why it is long.
        purchaseTimeoutRef.current = setTimeout(() => {
            // 🔴 DO NOT ALARM SOMEONE WHOSE PURCHASE IS ALREADY BEING HANDLED.
            // onPurchaseSuccess sets this gate immediately, then awaits server
            // verification (up to 30 s), and only clears this timer in its
            // `finally`. Without this check the timer can fire DURING a
            // successful verification and tell the user it may have failed.
            if (purchaseOutcomeHandledRef.current) return;
            setPurchasing(null);
            appAlert(
                "Taking longer than expected",
                "Your purchase may have been received. Tap 'Restore previous plan' below to activate it.",
            );
        }, PURCHASE_TIMEOUT_MS);
        try {
            const isSubscription = ANDROID_SUBSCRIPTION_SET.has(productId);
            if (isSubscription) {
                // #238 (19 Dec 2026): buy the SAME offer the sheet shows (e.g. the free first week) — with no
                // offer given, Play took whichever offer came first.
                const offerToken = androidOfferToken(storeProduct(productId));
                await requestPurchase({
                    type: "subs",
                    request: { android: { skus: [productId], ...(offerToken ? { subscriptionOffers: [{ sku: productId, offerToken }] } : {}) } },
                });
            } else {
                await requestPurchase({ type: "in-app", request: { android: { skus: [productId] } } });
            }
            // Result handled in onPurchaseSuccess — purchaseTimeoutRef cleared + setPurchasing(null) there
        } catch (err: any) {
            if (purchaseTimeoutRef.current) { clearTimeout(purchaseTimeoutRef.current); purchaseTimeoutRef.current = null; }
            const msg = String(err?.message ?? err ?? "");
            if (!msg.toLowerCase().includes("cancel")) {
                appAlert("Purchase failed", msg || "Please try again.");
            }
            setPurchasing(null);
        }
    };

    const handlePlanPress = (plan: PlanDef) => {
        const sku = `com.imotara.imotara.${plan.id}`;
        if (Platform.OS === "ios") handleIosPurchase(sku, "subs");
        else handleAndroidPurchase(plan.id);
    };

    const handleTokenPress = (tokenId: ProductId) => {
        const sku = `com.imotara.imotara.${tokenId}`;
        if (Platform.OS === "ios") handleIosPurchase(sku, "in-app");
        else handleAndroidPurchase(tokenId);
    };

    // ── Restore purchases ──────────────────────────────────────────────────────
    // expo-iap's restorePurchases() skips onPurchaseSuccess (alsoPublishToEventListenerIOS: false).
    // We fetch available purchases directly and run each through our verification backend.
    const handleRestore = async () => {
        if (isRestoringRef.current) return;
        isRestoringRef.current = true;
        setRestoring(true);
        try {
            const available = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
            const subs = available.filter((p) => {
                const id = iosSkuToProductId(p.productId ?? "");
                return id && !id.startsWith("tokens_");
            });
            if (subs.length === 0) {
                appAlert("Nothing to restore", "No active subscriptions found for this Apple ID.");
                return;
            }
            let restored = 0;
            for (const purchase of subs) {
                const productId = iosSkuToProductId(purchase.productId ?? "");
                if (!productId) continue;
                let { data: { session } } = await supabase.auth.getSession();
                if (!session?.access_token) {
                    const { data: { session: refreshed } } = await supabase.auth.refreshSession();
                    session = refreshed;
                }
                if (!session || !isRealAccount(session)) {
                    appAlert("Sign in required", "Please sign in to restore your purchases.");
                    return;
                }
                const iosTransactionId = (purchase as any).transactionId ?? purchase.id;
                const restoreAbort = new AbortController();
                const restoreAbortTimer = setTimeout(() => restoreAbort.abort(), 35_000);
                let res: Response;
                try {
                    res = await fetch(buildApiUrl("/api/license/verify-apple-purchase"), {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
                        body: JSON.stringify({ productId, transactionId: iosTransactionId }),
                        signal: restoreAbort.signal,
                    });
                } finally {
                    clearTimeout(restoreAbortTimer);
                }
                if (res.ok) restored++;
            }
            if (restored > 0) {
                try { await onPurchaseComplete(); } catch { /* best-effort */ }
                onClose();
                appAlert("Restored!", "Your subscription has been activated.");
            } else {
                appAlert("Restore failed", "Could not verify your subscription. Please try again.");
            }
        } catch {
            appAlert("Restore failed", "Could not reach the server. Please try again.");
        } finally {
            isRestoringRef.current = false;
            setRestoring(false);
        }
    };

    // ── Android: Restore previous plan ─────────────────────────────────────────
    // 🔴 27 Nov 2026: this only READ /api/license/status, so a purchase our server had never
    // confirmed (verify failed, pending payment that has since completed, sheet closed at the
    // time) could never be recovered from here. It now first sends every unfinished Play
    // purchase to the server (recoverAndroidPurchases — finishes only what the server confirms),
    // then reads the status as before.
    const handleAndroidRestore = async () => {
        if (isRestoringRef.current) return;
        isRestoringRef.current = true;
        setRestoring(true);
        try {
            const token = accessTokenRef.current;
            if (!token) return;
            const recovered = await recoverAndroidPurchases(token);
            const res = await fetchWithTimeout(
                buildApiUrl("/api/license/status"),
                { method: "GET", headers: { Authorization: `Bearer ${token}` } },
                12_000,
            );
            if (res.ok) {
                const data = await res.json();
                const tier = String(data?.license?.tier ?? data?.tier ?? "free").toLowerCase();
                if (tier === "plus" || tier === "pro") {
                    appAlert("Plan restored", `Your ${prettyTier(fromWebTier(tier))} plan has been restored.`);
                    try { await onPurchaseComplete(); } catch { }
                } else if (recovered.grantedCredits > 0) {
                    appAlert("Credits added!", "Your credits have been added to your account.");
                    try { await onPurchaseComplete(); } catch { }
                } else if (recovered.pending > 0) {
                    appAlert(PENDING_PAYMENT_TITLE, pendingPaymentMessage(false));
                } else {
                    appAlert("No active plan found", "No active Imotara Plus subscription was found for this account.");
                }
            }
        } catch {
            appAlert("Restore failed", "Could not reach the server. Please check your connection and try again.");
        } finally {
            isRestoringRef.current = false;
            setRestoring(false);
        }
    };

    // Keep ref current so onPurchaseError (captured inside useIAP) can call it
    handleRestoreRef.current = handleRestore;

    // ── Render ─────────────────────────────────────────────────────────────────
    // Retired SKUs (plus_*) stay in PLAN_DEFS so restores still resolve them,
    // but must never be offered as a new purchase.
    const plansForPeriod = PLAN_DEFS.filter((p) => p.period === period && !p.retired);
    const iosLoading = Platform.OS === "ios" && !connected;

    return (
        <Modal visible={visible && !hiddenForEmail} supportedOrientations={["portrait", "landscape"]} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={{ flex: 1, backgroundColor: colors.background }}>
                {/* Header */}
                <View style={{
                    flexDirection: "row", alignItems: "center",
                    justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8,
                }}>
                    <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 20, fontWeight: "700", color: colors.textPrimary }}>
                            Upgrade Imotara
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}>
                            Current plan:{" "}
                            <Text style={{ fontWeight: "600", color: colors.textPrimary }}>
                                {/* was a third inline copy of prettyTier, with its own
                                    title-casing fallback that rendered EDU as "Edu" */}
                                {prettyTier(freshTier)}
                            </Text>
                        </Text>
                    </View>
                    <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Text style={{ fontSize: 26, color: colors.textSecondary, lineHeight: 28 }}>×</Text>
                    </TouchableOpacity>
                </View>

                {purchaseSuccess ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
                        <Text style={{ fontSize: 52, marginBottom: 16 }}>💙</Text>
                        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.textPrimary, marginBottom: 8, textAlign: "center" }}>
                            {purchaseSuccess.isTokenPack ? "Credits added!" : "You're all set!"}
                        </Text>
                        <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 32 }}>
                            {purchaseSuccess.isTokenPack
                                ? "Your credits have been added to your account."
                                : `Welcome to ${purchaseSuccess.tierName}. Enjoy unlimited replies and everything that comes with it.`}
                        </Text>
                        <TouchableOpacity
                            onPress={() => { setPurchaseSuccess(null); onClose(); onBackToChat?.(); }}
                            style={{ paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, backgroundColor: colors.primary }}
                        >
                            <Text style={{ color: colors.onPrimary, fontWeight: "700", fontSize: 15 }}>Back to chat</Text>
                        </TouchableOpacity>
                    </View>
                ) : iosLoading ? (
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 12 }}>
                            Connecting to App Store…
                        </Text>
                    </View>
                ) : (
                    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }}>
                        {/* Billing period toggle */}
                        <View style={{
                            flexDirection: "row",
                            backgroundColor: colors.surfaceSoft,
                            borderRadius: 12, padding: 4, marginBottom: 24, marginTop: 8,
                        }}>
                            {(["monthly", "annual"] as PlanPeriod[]).map((p) => (
                                <TouchableOpacity
                                    key={p}
                                    onPress={() => setPeriod(p)}
                                    style={{
                                        flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center",
                                        backgroundColor: period === p ? colors.primary : "transparent",
                                    }}
                                >
                                    <Text style={{
                                        fontSize: 13, fontWeight: "600",
                                        color: period === p ? colors.onPrimary : colors.textSecondary,
                                    }}>
                                        {p === "monthly" ? "Monthly" : "Annual  — Save 27%"}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {/* Plan cards */}
                        <View style={{ flexDirection: "row", gap: 12, marginBottom: 28 }}>
                            {plansForPeriod.map((plan) => {
                                // 🔴 Per-platform: Apple wants the bundle prefix, Play the bare
                                // id. The prefixed form was used for BOTH, so Android's price
                                // lookup never matched and fell back to the hardcoded ₹.
                                const sku = storeSkuFor(plan.id);
                                const isBusy = purchasing === sku || purchasing === plan.id;
                                const isPro = plan.tier === "pro";
                                const pricing = pricingFor(sku, plan.priceInr);
                                const displayPrice = pricing.regular;
                                const offerNote = introNote(pricing);
                                // 🔴 Never show the hardcoded ₹ fallback to someone the store
                                // would charge in another currency. `readStorePricing` returns
                                // `₹<priceInr>` with `fromStore: false` whenever the product has
                                // not arrived yet — correct in India, wrong in the other ~174
                                // markets, which since 2026-10-02/03 pay the agreed PPP band.
                                // A US reader would see ₹149 flash before $6.99.
                                //
                                // 🔑 Same rule the credit packs already follow (`f31a5e5`):
                                // say nothing rather than say a number the store will not honour.
                                // Packs can hide entirely; a PLAN card cannot — it is the
                                // conversion surface — so the card stays and only the figure waits.
                                const priceIsReal = pricing.fromStore;

                                // fromWebTier is the one vocabulary bridge — this used to
                                // hand-roll `plan.tier === "pro" ? "PREMIUM" : ...`.
                                // Use freshTier (read from AsyncStorage on open) to avoid stale
                                // React state from HistoryContext when the session tier has changed.
                                const planKey = fromWebTier(plan.tier);
                                const isCurrent = freshTier && planKey === String(freshTier).toUpperCase();
                                return (
                                    <View key={plan.id} style={{
                                        flex: 1, borderRadius: 16, padding: 16,
                                        borderWidth: isPro ? 1.5 : 1,
                                        borderColor: isCurrent ? colors.primary : isPro ? "#6366f1" : colors.border,
                                        backgroundColor: isPro ? "rgba(99,102,241,0.12)" : colors.surfaceSoft,
                                    }}>
                                        {isCurrent ? (
                                            <View style={{
                                                backgroundColor: colors.primary, borderRadius: 6,
                                                paddingHorizontal: 8, paddingVertical: 2,
                                                alignSelf: "flex-start", marginBottom: 8,
                                            }}>
                                                <Text style={{ fontSize: 10, fontWeight: "700", color: colors.onPrimary }}>YOUR PLAN</Text>
                                            </View>
                                        ) : isPro && (
                                            <View style={{
                                                backgroundColor: "#6366f1", borderRadius: 6,
                                                paddingHorizontal: 8, paddingVertical: 2,
                                                alignSelf: "flex-start", marginBottom: 8,
                                            }}>
                                                <Text style={{ fontSize: 10, fontWeight: "700", color: "#fff" }}>BEST VALUE</Text>
                                            </View>
                                        )}
                                        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginBottom: 4 }}>
                                            {prettyTier(fromWebTier(plan.tier))}
                                        </Text>
                                        <Text style={{
                                            fontSize: 22, fontWeight: "800", marginBottom: 2,
                                            color: priceIsReal ? colors.primary : colors.textSecondary,
                                        }}>
                                            {priceIsReal ? displayPrice : "—"}
                                        </Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 12 }}>
                                            {!priceIsReal
                                                ? "checking price…"
                                                : period !== "annual"
                                                ? "per month"
                                                // 🔴 The per-month breakdown is a RUPEE figure from
                                                // PLAN_DEFS. Showing "₹108/mo" under "$59.99" tells a
                                                // US reader two different prices, so it is only shown
                                                // when the store priced this in rupees too.
                                                : plan.monthlyPriceInr && priceIsReal && displayPrice.startsWith("₹")
                                                    ? `₹${plan.monthlyPriceInr}/mo billed annually`
                                                    : "billed annually"}
                                        </Text>
                                        {offerNote && priceIsReal ? (
                                            // The regular price stays the headline figure above; this
                                            // is the offer, never a substitute for the price.
                                            <Text style={{
                                                fontSize: 11, fontWeight: "700", color: "#6366f1",
                                                marginTop: -8, marginBottom: 12,
                                            }}>
                                                {offerNote}
                                            </Text>
                                        ) : null}
                                        {plan.features.map((f) => (
                                            <Text key={f} style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>
                                                {"✓ "}{f}
                                            </Text>
                                        ))}
                                        <TouchableOpacity
                                            onPress={() => { if (!isCurrent) handlePlanPress(plan); }}
                                            disabled={!!purchasing || !!isCurrent}
                                            style={{
                                                marginTop: 16, paddingVertical: 10, borderRadius: 10,
                                                backgroundColor: isCurrent
                                                    ? colors.surfaceSoft
                                                    : isPro ? "#6366f1" : "rgba(99,102,241,0.2)",
                                                alignItems: "center",
                                                opacity: (purchasing && !isBusy) ? 0.5 : 1,
                                                borderWidth: isCurrent ? 1 : 0,
                                                borderColor: isCurrent ? colors.primary : undefined,
                                            }}
                                        >
                                            {isBusy
                                                ? <ActivityIndicator size="small" color={isPro ? "#fff" : "#a5b4fc"} />
                                                : <Text style={{ fontSize: 13, fontWeight: "700", color: isCurrent ? colors.primary : isPro ? "#fff" : "#a5b4fc" }}>
                                                    {isCurrent ? "Current plan" : "Subscribe"}
                                                </Text>
                                            }
                                        </TouchableOpacity>
                                    </View>
                                );
                            })}
                        </View>

                        {/* Token packs — only those the store actually sells */}
                        {sellableTokenPacks.length > 0 && (
                          <>
                        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginBottom: 12 }}>
                            Top up with message credits
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 28 }}>
                            {sellableTokenPacks.map((pack) => {
                                const sku = storeSkuFor(pack.id);
                                const isBusy = purchasing === sku || purchasing === pack.id;
                                const displayPrice = pricingFor(sku, pack.priceInr).regular;
                                return (
                                    <TouchableOpacity
                                        key={pack.id}
                                        onPress={() => handleTokenPress(pack.id)}
                                        disabled={!!purchasing}
                                        style={{
                                            paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
                                            borderWidth: 1, borderColor: colors.border,
                                            backgroundColor: colors.surfaceSoft,
                                            alignItems: "center", flexGrow: 1, minWidth: "44%",
                                            opacity: purchasing && !isBusy ? 0.5 : 1,
                                        }}
                                    >
                                        {isBusy
                                            ? <ActivityIndicator size="small" color={colors.primary} />
                                            : <>
                                                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.textPrimary }}>
                                                    {pack.tokens.toLocaleString()} credits
                                                </Text>
                                                <Text style={{ fontSize: 12, color: colors.primary, marginTop: 2 }}>
                                                    {displayPrice}
                                                </Text>
                                            </>
                                        }
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                          </>
                        )}

                        {/* Enterprise & Institutional */}
                        <View style={{
                            borderRadius: 14, padding: 16, marginBottom: 20,
                            borderWidth: 1, borderColor: "rgba(167,139,250,0.25)",
                            backgroundColor: "rgba(167,139,250,0.07)",
                        }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.textPrimary }}>
                                    Enterprise &amp; Institutional
                                </Text>
                                <View style={{
                                    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20,
                                    backgroundColor: "rgba(167,139,250,0.2)", borderWidth: 1,
                                    borderColor: "rgba(167,139,250,0.3)",
                                }}>
                                    <Text style={{ fontSize: 9, fontWeight: "700", color: colors.accentSoft, letterSpacing: 0.5 }}>
                                        CUSTOM PRICING
                                    </Text>
                                </View>
                            </View>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginBottom: 10 }}>
                                For organisations, healthcare platforms, schools, and HR teams. Includes admin dashboard, multi-profile management, child-safe mode, SSO, and dedicated support.
                            </Text>
                            <TouchableOpacity
                                onPress={() => Linking.openURL("mailto:info@imotara.com?subject=Enterprise%20inquiry")}
                                style={{
                                    paddingVertical: 9, paddingHorizontal: 16, borderRadius: 10,
                                    backgroundColor: "rgba(139,92,246,0.3)", alignItems: "center",
                                    borderWidth: 1, borderColor: "rgba(167,139,250,0.3)",
                                }}
                            >
                                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.accentSoft }}>
                                    Contact us for Enterprise
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Feature comparison by tier */}
                        <View style={{ marginBottom: 20 }}>
                            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.textPrimary, marginBottom: 12 }}>
                                Compare plans
                            </Text>

                            {([
                                {
                                    tier: "Free",
                                    color: colors.textSecondary,
                                    badge: "#27272a",
                                    items: [
                                        "20 enhanced replies / day",
                                        "Unlimited on-device replies",
                                        "7-day history backup",
                                        "Basic TTS (device voice)",
                                        "Voice input (speech-to-text)",
                                        "20 emoji reactions on messages",
                                        "Companion emoji reactions",
                                        "Streak tracking",
                                        "Daily check-in reminder",
                                        "Encrypted account storage",
                                        "GDPR & data deletion request",
                                        "Community docs & FAQ",
                                        "Imotara Connect — browse & book human wellness companions",
                                        "Prepaid session minutes — recharge per companion",
                                        "Real-time session translation",
                                        "Scheduled sessions & companion favourites",
                                        "Session notes & ratings",
                                        "Connect session history — 7 days",
                                    ],
                                },
                                {
                                    // One paid plan since L10 — the two columns
                                    // that used to split these were Plus and Pro.
                                    tier: prettyTier("PREMIUM"),
                                    color: colors.indigo,
                                    badge: "rgba(99,102,241,0.15)",
                                    items: [
                                        "Unlimited cloud replies",
                                        "Unlimited history backup",
                                        // #132 F (12 Nov 2026): cross-device access and all companion tones
                                        // are free for everyone; companion modes and length control were never
                                        // built. Owner rule 17 Sep: reply quality + tone are tier-blind.
                                        // ⇒ plusListIsHonest.test.ts (mirrors the web upgrade page)
                                        "History search across dates",
                                        "Semantic history search",
                                        "Data export (JSON, CSV, PDF)",
                                        // #357 (owner 28 Dec 2026): the natural HD voice and language-matched voices are
                                        // free for everyone (VOICE_QUALITY_IS_TIER_BLIND) — Plus adds only the CHOICE.
                                        "Choose your voice, speed & pitch",
                                        "Emotion trends & mood graphs",
                                        "Conversation insights",
                                        "Weekly emotional summary",
                                        "Weekly insight digest (push)",
                                        "Monthly companion letter",
                                        "Letter archive (up to 24 saved)",
                                        "Listen to letters (TTS)",
                                        "React & reply to letters",
                                        "Long-term growth arc narrative",
                                        "Reply cadence controls",
                                        "Session duration stats",
                                        "Custom notification schedule",
                                        "Session token management",
                                        "Email & priority support",
                                        "Unlimited Connect session history",
                                    ],
                                },
                                {
                                    tier: "Enterprise",
                                    color: colors.accentSoft,
                                    badge: "rgba(139,92,246,0.15)",
                                    items: [
                                        "Everything in Imotara Plus",
                                        "Multi-profile management",
                                        "Child-safe mode",
                                        "Admin dashboard & analytics",
                                        "User & bulk provisioning",
                                        "SSO / SAML integration",
                                        "Audit logs",
                                        "API access",
                                        "Custom integrations & webhooks",
                                        "Institution branding",
                                        "Dedicated account manager",
                                        "SLA guarantee",
                                        "Onboarding assistance",
                                    ],
                                },
                            ] as const).map(({ tier, color, badge, items }) => (
                                <View key={tier} style={{
                                    marginBottom: 10, borderRadius: 12,
                                    borderWidth: 1, borderColor: colors.border,
                                    backgroundColor: colors.surface,
                                    overflow: "hidden",
                                }}>
                                    <View style={{
                                        paddingHorizontal: 12, paddingVertical: 8,
                                        backgroundColor: badge,
                                        borderBottomWidth: 1, borderBottomColor: colors.border,
                                    }}>
                                        <Text style={{ fontSize: 12, fontWeight: "700", color }}>
                                            {tier}
                                        </Text>
                                    </View>
                                    <View style={{ padding: 12, gap: 5 }}>
                                        {items.map((item) => (
                                            <View key={item} style={{ flexDirection: "row", gap: 7, alignItems: "flex-start" }}>
                                                <Text style={{ color, fontSize: 12, lineHeight: 18 }}>✓</Text>
                                                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, flex: 1 }}>
                                                    {item}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            ))}
                        </View>

                        {/* iOS: Restore purchases (App Store guideline requirement) */}
                        {Platform.OS === "ios" && (
                            <TouchableOpacity
                                onPress={handleRestore}
                                disabled={restoring}
                                style={{ alignItems: "center", paddingVertical: 8 }}
                            >
                                {restoring
                                    ? <ActivityIndicator size="small" color={colors.textSecondary} />
                                    : <Text style={{ fontSize: 12, color: colors.textSecondary, textDecorationLine: "underline" }}>
                                        Restore previous purchases
                                    </Text>
                                }
                            </TouchableOpacity>
                        )}

                        {/* Android: Restore plan via Supabase (sign in → fetch license) */}
                        {Platform.OS === "android" && (
                            <TouchableOpacity
                                disabled={restoring}
                                style={{ alignItems: "center", paddingVertical: 8 }}
                                onPress={() => {
                                    if (!isSignedIn) {
                                        // Prompt sign-in; once signed in, run the same restore.
                                        promptSignIn(() => { void handleAndroidRestore(); });
                                        return;
                                    }
                                    void handleAndroidRestore();
                                }}
                            >
                                {restoring
                                    ? <ActivityIndicator size="small" color={colors.textSecondary} />
                                    : <Text style={{ fontSize: 12, color: colors.textSecondary, textDecorationLine: "underline" }}>
                                        Restore previous plan
                                    </Text>
                                }
                            </TouchableOpacity>
                        )}

                        <Text style={{ fontSize: 11, color: colors.textSecondary, textAlign: "center", marginTop: 8 }}>
                            {Platform.OS === "ios"
                                ? "Subscriptions auto-renew monthly or annually at the price shown. Cancel anytime in iOS Settings → Subscriptions."
                                : "Subscriptions auto-renew monthly or annually at the price shown. Cancel anytime in Google Play → Subscriptions."}
                        </Text>
                        {Platform.OS === "ios" && (
                            <View style={{ flexDirection: "row", justifyContent: "center", gap: 16, marginTop: 10 }}>
                                <TouchableOpacity onPress={() => Linking.openURL("https://imotara.com/privacy")}>
                                    <Text style={{ fontSize: 11, color: colors.primary, textDecorationLine: "underline" }}>
                                        Privacy Policy
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => Linking.openURL("https://imotara.com/terms")}>
                                    <Text style={{ fontSize: 11, color: colors.primary, textDecorationLine: "underline" }}>
                                        Terms of Use
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </ScrollView>
                )}
            </View>
        </Modal>
    );
}
