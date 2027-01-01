// src/payments/tokenStore.ts
//
// #361 step 28 (01 Jan 2027): buying the Day-0 token packs (tokens_v2_100 / 250 / 600 / 1800) in the app —
// Google Play on Android phone, tablet and TV; the App Store on iPhone and iPad. Never a web or rupee
// payment inside the app.
//
// 🔑 ONE store listener for these packs, for the whole app (startTokenStore(), called once at the root).
//    The old upgrade sheet (Plus + tokens_100…) keeps its own listener and IGNORES tokens_v2_* — so a pack
//    bought for a FAMILY balance is never verified as a personal one first (the first verify wins the
//    payment claim on the server, so the wrong one would have been final).
// 🔑 A pack bought for a family balance: the family link id is remembered on the phone (AsyncStorage,
//    per product) BEFORE the store sheet opens, and sent with the verify call — also when the purchase
//    only finishes on a later launch (pending payment, app killed). The server decides (tokens on, live
//    link, one of its two people); otherwise the tokens land in the buyer's own balance and it says so.
// 🔑 Unfinished purchases are checked on every launch, iPhone too (Android already had its sweep):
//    checkUnfinishedTokenPurchases().
// ⛔ A purchase is finished (consumed) ONLY after our server confirms it. Unconfirmed ⇒ left for the
//    next launch; Play refunds by itself after 3 days if it truly can't be confirmed.

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Purchase } from "expo-iap";
import { buildApiUrl } from "../config/api";
import { appleAccountTokenFor } from "./appleAccountToken";
import { storePaidPrice } from "./storePricing";
import { classifyAndroidVerifyResponse, isPendingPurchase } from "./androidPurchaseSafety";

let _iapMod: typeof import("expo-iap") | null = null;
try { _iapMod = require("expo-iap"); } catch { /* not available in some dev builds */ }

const IOS_BUNDLE = "com.imotara.imotara";
export const TOKEN_V2_IDS = ["tokens_v2_100", "tokens_v2_250", "tokens_v2_600", "tokens_v2_1800"] as const;
export type TokenV2Id = (typeof TOKEN_V2_IDS)[number];

/** The id THIS platform's store knows a pack by (Apple: bundle-prefixed; Play: bare). */
export function tokenV2Sku(id: TokenV2Id, os: string = Platform.OS): string {
    return os === "ios" ? `${IOS_BUNDLE}.${id}` : id;
}
/** Store id ⇒ our pack id, or null for anything that is not a Day-0 pack. */
export function tokenV2IdOf(sku: string | null | undefined): TokenV2Id | null {
    const id = String(sku ?? "").replace(`${IOS_BUNDLE}.`, "");
    return (TOKEN_V2_IDS as readonly string[]).includes(id) ? (id as TokenV2Id) : null;
}
export function isTokenV2Sku(sku: string | null | undefined): boolean {
    return tokenV2IdOf(sku) !== null;
}

// ── The family link a purchase is for (kept on the phone until the server confirms) ─────────────────────
const FAMILY_KEY = "imotara.tokens.familyFor.v1";
const FAMILY_KEEP_MS = 4 * 24 * 3600_000; // Play gives a pending payment up to 3 days

type FamilyMemory = Record<string, { linkId: string; at: number }>;
async function readFamily(): Promise<FamilyMemory> {
    try {
        const raw = await AsyncStorage.getItem(FAMILY_KEY);
        const v = raw ? JSON.parse(raw) : {};
        return v && typeof v === "object" ? (v as FamilyMemory) : {};
    } catch { return {}; }
}
async function writeFamily(m: FamilyMemory): Promise<void> {
    try { await AsyncStorage.setItem(FAMILY_KEY, JSON.stringify(m)); } catch { /* best effort */ }
}
export async function rememberFamilyPurchase(id: TokenV2Id, linkId: string | null): Promise<void> {
    const m = await readFamily();
    if (linkId) m[id] = { linkId, at: Date.now() }; else delete m[id];
    await writeFamily(m);
}
export async function familyLinkFor(id: TokenV2Id, now: number = Date.now()): Promise<string | null> {
    const e = (await readFamily())[id];
    return e && now - e.at < FAMILY_KEEP_MS ? e.linkId : null;
}
async function forgetFamily(id: TokenV2Id): Promise<void> {
    const m = await readFamily();
    if (m[id]) { delete m[id]; await writeFamily(m); }
}

// ── What happened (screens listen) ──────────────────────────────────────────────────────────────────────
export type TokenBuyOutcome =
    | { kind: "added"; id: TokenV2Id; tokens: number; family: boolean; personal: boolean }
    | { kind: "pending"; id: TokenV2Id; askToBuy?: boolean }
    | { kind: "cancelled" }
    | { kind: "failed"; id?: TokenV2Id; error?: string };

type Listener = (o: TokenBuyOutcome) => void;
const listeners = new Set<Listener>();
export function onTokenBuyOutcome(fn: Listener): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}
function emit(o: TokenBuyOutcome) {
    for (const fn of [...listeners]) { try { fn(o); } catch { /* a screen's handler never breaks the store */ } }
}

// ── Access token (set by the app root from AuthContext: real accounts only, never a guest) ─────────────
let accessToken: string | null = null;
let userId: string | null = null;
export function setTokenStoreAccount(token: string | null, id: string | null): void {
    accessToken = token;
    userId = id;
    if (token) void checkUnfinishedTokenPurchases();
}

// ── Server check ────────────────────────────────────────────────────────────────────────────────────────
type VerifyDeps = { fetchImpl: typeof fetch; os: string };
function withTimeout(fetchImpl: typeof fetch, url: string, init: RequestInit, ms: number): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    return fetchImpl(url, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

export type VerifyResult =
    | { status: "ok"; tokens: number; family: boolean; personal: boolean }
    | { status: "pending" }
    | { status: "failed"; error?: string };

/** Sends one store purchase of a Day-0 pack to our server. Never throws. */
export async function verifyTokenPurchase(
    purchase: Purchase,
    token: string,
    familyLinkId: string | null,
    product: unknown = undefined,
    deps: VerifyDeps = { fetchImpl: fetch, os: Platform.OS },
): Promise<VerifyResult> {
    const id = tokenV2IdOf(purchase.productId);
    if (!id) return { status: "failed", error: "unknown product" };
    const family = familyLinkId ? { familyLinkId } : {};
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
    try {
        if (deps.os === "android") {
            const purchaseToken = (purchase as any).purchaseToken ?? (purchase as any).transactionReceipt ?? "";
            if (!purchaseToken) return { status: "failed", error: "no purchase token" };
            const res = await withTimeout(deps.fetchImpl, buildApiUrl("/api/payments/google-play/verify"), {
                method: "POST", headers,
                body: JSON.stringify({ productId: id, purchaseToken, ...(storePaidPrice(product) ?? {}), ...family }),
            }, 30_000);
            const data = await res.json().catch(() => ({}));
            const outcome = classifyAndroidVerifyResponse(res.status, data);
            if (outcome.status === "pending") return { status: "pending" };
            if (outcome.status !== "ok") return { status: "failed", error: outcome.error };
            return okOf(data, id);
        }
        const transactionId = (purchase as any).transactionId ?? purchase.id;
        const res = await withTimeout(deps.fetchImpl, buildApiUrl("/api/license/verify-apple-purchase"), {
            method: "POST", headers,
            body: JSON.stringify({ productId: id, transactionId, ...family }),
        }, 35_000);
        const data = await res.json().catch(() => ({})) as { ok?: boolean; error?: string };
        if (!res.ok || data.ok !== true) return { status: "failed", error: data.error };
        return okOf(data, id);
    } catch {
        return { status: "failed", error: "network" };
    }
}
function okOf(data: any, id: TokenV2Id): VerifyResult {
    const packTokens = Number(id.replace("tokens_v2_", ""));
    const tokens = Number.isFinite(Number(data?.tokensAdded)) && Number(data?.tokensAdded) > 0 ? Number(data.tokensAdded) : packTokens;
    return { status: "ok", tokens, family: data?.family === true, personal: data?.personal === true };
}

// ── One purchase from the store (the listener, or the launch check) ─────────────────────────────────────
const inFlight = new Set<string>();
const lastProduct = new Map<string, unknown>();

export async function handleTokenPurchase(purchase: Purchase, deps?: {
    finishTransaction: (a: { purchase: Purchase; isConsumable: boolean }) => Promise<unknown>;
    verify?: typeof verifyTokenPurchase;
}): Promise<void> {
    const id = tokenV2IdOf(purchase.productId);
    if (!id) return;
    const key = String((purchase as any).purchaseToken ?? (purchase as any).transactionId ?? purchase.id ?? id);
    if (inFlight.has(key)) return;
    inFlight.add(key);
    try {
        // A payment still waiting (UPI collect, Ask to Buy): nothing to verify yet, nothing to finish.
        if (isPendingPurchase(purchase) || (purchase as any).purchaseState === "deferred") {
            emit({ kind: "pending", id, askToBuy: Platform.OS === "ios" });
            return;
        }
        const token = accessToken;
        if (!token) {
            // Left unfinished: after sign-in the launch check sends it (never onto a guest).
            emit({ kind: "failed", id, error: "sign_in" });
            return;
        }
        const verify = deps?.verify ?? verifyTokenPurchase;
        const r = await verify(purchase, token, await familyLinkFor(id), lastProduct.get(id));
        if (r.status === "pending") { emit({ kind: "pending", id }); return; }
        if (r.status !== "ok") { emit({ kind: "failed", id, error: r.error }); return; }
        const finish = deps?.finishTransaction ?? ((a) => _iapMod ? _iapMod.finishTransaction(a) : Promise.resolve());
        try { await finish({ purchase, isConsumable: true }); } catch { /* granted; the store retries the finish */ }
        await forgetFamily(id);
        emit({ kind: "added", id, tokens: r.tokens, family: r.family, personal: r.personal });
    } finally {
        inFlight.delete(key);
    }
}

// ── Start once at the app root ──────────────────────────────────────────────────────────────────────────
let started = false;
export function startTokenStore(): void {
    if (started || !_iapMod) return;
    started = true;
    const iap = _iapMod;
    try {
        iap.purchaseUpdatedListener((p: Purchase) => {
            if (isTokenV2Sku(p.productId)) { buying = false; void handleTokenPurchase(p); }
        });
        iap.purchaseErrorListener((e: any) => {
            if (!buying) return; // another sheet's purchase
            const code = String(e?.code ?? "");
            buying = false;
            emit(/cancel/i.test(code) || /cancel/i.test(String(e?.message ?? "")) ? { kind: "cancelled" } : { kind: "failed", error: String(e?.message ?? "") });
        });
    } catch { /* store unavailable — the buttons say so */ }
}

let connecting: Promise<boolean> | null = null;
async function ensureConnected(): Promise<boolean> {
    if (!_iapMod) return false;
    if (!connecting) connecting = _iapMod.initConnection().then(() => true, () => { connecting = null; return false; });
    return connecting;
}

/** The store's own price text for each pack (its currency); packs the store does not sell are left out. */
export async function fetchTokenPackPrices(): Promise<Partial<Record<TokenV2Id, string>>> {
    const out: Partial<Record<TokenV2Id, string>> = {};
    if (!(await ensureConnected()) || !_iapMod) return out;
    try {
        const list = await _iapMod.fetchProducts({ skus: TOKEN_V2_IDS.map((i) => tokenV2Sku(i)), type: "in-app" } as any);
        for (const p of (Array.isArray(list) ? list : []) as any[]) {
            const id = tokenV2IdOf(p?.id);
            if (id && typeof p?.displayPrice === "string") { out[id] = p.displayPrice; lastProduct.set(id, p); }
        }
    } catch { /* nothing shown as buyable */ }
    return out;
}

let buying = false;
/** True while the token store's own purchase sheet is open (other sheets leave its errors alone). */
export function isTokenStoreBuying(): boolean { return buying; }
/** Opens the store's own purchase sheet. familyLinkId ⇒ for that family balance (the server decides). */
export async function buyTokenPack(id: TokenV2Id, opts: { familyLinkId?: string | null } = {}): Promise<"started" | "sign_in" | "no_store"> {
    if (!accessToken) return "sign_in";
    if (!(await ensureConnected()) || !_iapMod) return "no_store";
    await rememberFamilyPurchase(id, opts.familyLinkId ?? null);
    buying = true;
    try {
        if (Platform.OS === "ios") {
            const appAccountToken = appleAccountTokenFor(userId);
            await _iapMod.requestPurchase({ type: "in-app", request: { apple: { sku: tokenV2Sku(id), ...(appAccountToken ? { appAccountToken } : {}) } } } as any);
        } else {
            await _iapMod.requestPurchase({ type: "in-app", request: { android: { skus: [id] } } } as any);
        }
        return "started";
    } catch (err: any) {
        buying = false;
        const msg = String(err?.message ?? err ?? "");
        emit(/cancel/i.test(msg) || /cancel/i.test(String(err?.code ?? "")) ? { kind: "cancelled" } : { kind: "failed", id, error: msg });
        return "started";
    }
}

let checking = false;
/** Every launch (and after sign-in): Day-0 pack purchases the store still lists as unfinished. iPhone + Android. */
export async function checkUnfinishedTokenPurchases(): Promise<void> {
    if (checking || !accessToken || !_iapMod) return;
    checking = true;
    try {
        if (!(await ensureConnected())) return;
        // iPhone: StoreKit's UNFINISHED transactions only (a finished pack is never sent twice).
        // Android: Play lists only purchases not yet consumed.
        const iap = _iapMod as any;
        const all = (Platform.OS === "ios"
            ? await (iap.getPendingTransactionsIOS ? iap.getPendingTransactionsIOS() : [])
            : await _iapMod.getAvailablePurchases()) as Purchase[];
        for (const p of all ?? []) if (isTokenV2Sku(p.productId)) await handleTokenPurchase(p);
    } catch { /* offline or no store: the next launch tries again */ } finally {
        checking = false;
    }
}

/** Tests only. */
export function __resetTokenStoreForTests(): void {
    started = false; buying = false; checking = false; connecting = null; accessToken = null; userId = null;
    listeners.clear(); inFlight.clear(); lastProduct.clear();
}
export function __setTokenStoreAccountForTests(token: string | null, id: string | null): void {
    accessToken = token; userId = id;
}
