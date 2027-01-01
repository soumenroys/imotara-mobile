// #361 step 28 (01 Jan 2027): token packs in the apps — Google Play / App Store only, family packs, the
// unfinished-purchase check on every launch (iPhone too), the chat card/line, Plus gates and the TV rules.
import * as fs from "fs";
import * as path from "path";

jest.mock("react-native", () => ({ Platform: { OS: "android", isTV: false }, AppState: { addEventListener: () => ({ remove() {} }) } }));
jest.mock("expo-iap", () => ({
    finishTransaction: jest.fn(async () => undefined),
    initConnection: jest.fn(async () => true),
    getAvailablePurchases: jest.fn(async () => []),
    purchaseUpdatedListener: jest.fn(),
    purchaseErrorListener: jest.fn(),
    requestPurchase: jest.fn(async () => undefined),
    fetchProducts: jest.fn(async () => []),
}));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));

import {
    TOKEN_V2_IDS, tokenV2Sku, tokenV2IdOf, isTokenV2Sku, verifyTokenPurchase, handleTokenPurchase,
    rememberFamilyPurchase, familyLinkFor, __resetTokenStoreForTests, __setTokenStoreAccountForTests, onTokenBuyOutcome,
} from "../payments/tokenStore";
import { tokenChatLine, tokenReasonLabel, TOKENS_EN } from "../payments/tokenStatus";
import { outcomeMessage } from "../payments/useTokenBuying";
import { gate, setTokensAllFeatures } from "../licensing/featureGates";
import { iosSkuToProductId } from "../payments/upgradePlans";

const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const LINK = "11111111-2222-3333-4444-555555555555";

function fakeFetch(status: number, body: unknown) {
    const calls: { url: string; body: any }[] = [];
    const fn = (async (url: string, init: any) => {
        calls.push({ url, body: JSON.parse(init.body) });
        return { status, ok: status >= 200 && status < 300, json: async () => body } as any;
    }) as unknown as typeof fetch;
    return { fn, calls };
}

beforeEach(() => __resetTokenStoreForTests());

describe("the Day-0 packs and their store ids", () => {
    it("Apple uses the bundle-prefixed id, Play the bare one; only tokens_v2_* count", () => {
        expect(TOKEN_V2_IDS).toEqual(["tokens_v2_100", "tokens_v2_250", "tokens_v2_600", "tokens_v2_1800"]);
        expect(tokenV2Sku("tokens_v2_250", "ios")).toBe("com.imotara.imotara.tokens_v2_250");
        expect(tokenV2Sku("tokens_v2_250", "android")).toBe("tokens_v2_250");
        expect(tokenV2IdOf("com.imotara.imotara.tokens_v2_600")).toBe("tokens_v2_600");
        expect(isTokenV2Sku("tokens_250")).toBe(false);
        expect(isTokenV2Sku("plus_monthly")).toBe(false);
    });
    it("the old sheet and the old Android sweep never take a Day-0 pack (it may be for a family balance)", () => {
        expect(iosSkuToProductId("tokens_v2_250")).toBeNull(); // ⇒ androidPurchaseSafety skips it
        const sheet = read("src/components/imotara/UpgradeSheet.tsx");
        const skip = sheet.indexOf("if (isTokenV2Sku(purchase.productId)) return;");
        expect(skip).toBeGreaterThan(0);
        expect(skip).toBeLessThan(sheet.indexOf("purchaseOutcomeHandledRef.current = true;", sheet.indexOf("onPurchaseSuccess")));
        expect(sheet).toMatch(/if \(isTokenStoreBuying\(\) \|\| isTokenV2Sku\(\(error as any\)\.productId\)\) return;/);
    });
});

describe("the server check", () => {
    it("Android: purchase token + the family link; a family answer is read back", async () => {
        const f = fakeFetch(200, { ok: true, family: true, personal: false, tokensAdded: 250 });
        const r = await verifyTokenPurchase({ productId: "tokens_v2_250", purchaseToken: "tok_abcdefghijklmnopqrstuvwxyz" } as any, "bearer", LINK, undefined, { fetchImpl: f.fn, os: "android" });
        expect(r).toEqual({ status: "ok", tokens: 250, family: true, personal: false });
        expect(f.calls[0].url).toBe("https://www.imotara.com/api/payments/google-play/verify");
        expect(f.calls[0].body).toMatchObject({ productId: "tokens_v2_250", purchaseToken: "tok_abcdefghijklmnopqrstuvwxyz", familyLinkId: LINK });
    });
    it("iPhone: transaction id; no family ⇒ no familyLinkId sent", async () => {
        const f = fakeFetch(200, { ok: true, tier: "free", tokenBalance: 310 });
        const r = await verifyTokenPurchase({ productId: "com.imotara.imotara.tokens_v2_100", transactionId: "2000000123" } as any, "bearer", null, undefined, { fetchImpl: f.fn, os: "ios" });
        expect(r).toEqual({ status: "ok", tokens: 100, family: false, personal: false });
        expect(f.calls[0].url).toBe("https://www.imotara.com/api/license/verify-apple-purchase");
        expect(f.calls[0].body).toEqual({ productId: "tokens_v2_100", transactionId: "2000000123" });
    });
    it("a refusal or a pending payment is never ok", async () => {
        const bad = fakeFetch(409, { ok: false, error: "This purchase belongs to another account." });
        expect((await verifyTokenPurchase({ productId: "tokens_v2_100", transactionId: "1" } as any, "b", null, undefined, { fetchImpl: bad.fn, os: "ios" })).status).toBe("failed");
        const pend = fakeFetch(202, { ok: false, pending: true });
        expect((await verifyTokenPurchase({ productId: "tokens_v2_100", purchaseToken: "tok_abcdefghijklmnopqrstuvwxyz" } as any, "b", null, undefined, { fetchImpl: pend.fn, os: "android" })).status).toBe("pending");
    });
});

describe("one purchase: finished ONLY after our server confirms", () => {
    const P = { productId: "tokens_v2_250", purchaseToken: "tok_abcdefghijklmnopqrstuvwxyz", purchaseState: "purchased" } as any;
    it("ok ⇒ finished as consumable, the family memory is forgotten, 'added' is told", async () => {
        __setTokenStoreAccountForTests("bearer", "u1");
        await rememberFamilyPurchase("tokens_v2_250", LINK);
        const seen: any[] = []; onTokenBuyOutcome((o) => seen.push(o));
        const finish = jest.fn(async () => undefined);
        const verify = jest.fn(async (_p: any, _t: string, fam: string | null) => ({ status: "ok" as const, tokens: 250, family: fam === LINK, personal: false }));
        await handleTokenPurchase(P, { finishTransaction: finish, verify: verify as any });
        expect(verify.mock.calls[0][2]).toBe(LINK);
        expect(finish).toHaveBeenCalledWith({ purchase: P, isConsumable: true });
        expect(await familyLinkFor("tokens_v2_250")).toBeNull();
        expect(seen).toEqual([{ kind: "added", id: "tokens_v2_250", tokens: 250, family: true, personal: false }]);
    });
    it("failed ⇒ NOT finished (next launch retries); the family memory stays", async () => {
        __setTokenStoreAccountForTests("bearer", "u1");
        await rememberFamilyPurchase("tokens_v2_250", LINK);
        const finish = jest.fn(async () => undefined);
        await handleTokenPurchase(P, { finishTransaction: finish, verify: (async () => ({ status: "failed" })) as any });
        expect(finish).not.toHaveBeenCalled();
        expect(await familyLinkFor("tokens_v2_250")).toBe(LINK);
    });
    it("no real account (guest / signed out) ⇒ nothing sent, nothing finished", async () => {
        const finish = jest.fn(async () => undefined);
        const verify = jest.fn();
        await handleTokenPurchase(P, { finishTransaction: finish, verify: verify as any });
        expect(verify).not.toHaveBeenCalled();
        expect(finish).not.toHaveBeenCalled();
    });
    it("a pending payment (UPI collect, Ask to Buy) ⇒ nothing sent, nothing finished", async () => {
        __setTokenStoreAccountForTests("bearer", "u1");
        const finish = jest.fn(async () => undefined);
        const verify = jest.fn();
        await handleTokenPurchase({ ...P, purchaseState: "pending" }, { finishTransaction: finish, verify: verify as any });
        expect(verify).not.toHaveBeenCalled();
        expect(finish).not.toHaveBeenCalled();
    });
    it("the family memory expires after 4 days", async () => {
        await rememberFamilyPurchase("tokens_v2_600", LINK);
        expect(await familyLinkFor("tokens_v2_600", Date.now() + 5 * 24 * 3600_000)).toBeNull();
    });
});

describe("the store code", () => {
    const store = read("src/payments/tokenStore.ts");
    it("unfinished purchases are checked on every launch / sign-in — iPhone with StoreKit's unfinished list", () => {
        expect(store).toMatch(/if \(token\) void checkUnfinishedTokenPurchases\(\);/);
        expect(store).toMatch(/getPendingTransactionsIOS/);
    });
    it("never a web or rupee payment; the iPhone purchase carries the account token", () => {
        for (const f of ["src/payments/tokenStore.ts", "src/components/imotara/TokensHost.tsx", "src/components/imotara/TokenPackPicker.tsx", "src/screens/connect/family/FamilyTokensSheet.tsx"]) {
            expect(read(f)).not.toMatch(/razorpay|openBrowserAsync|Linking\.openURL/i);
        }
        expect(store).toMatch(/apple: \{ sku: tokenV2Sku\(id\), \.\.\.\(appAccountToken \? \{ appAccountToken \} : \{\}\) \}/);
    });
    it("mounted once at the app root", () => {
        expect(read("App.tsx")).toMatch(/<TokensHost \/>/);
    });
});

describe("words (22 languages, same as the website plus the app's own)", () => {
    const dir = path.join(ROOT, "src/lib/lang/screenText/tokens");
    const en = JSON.parse(fs.readFileSync(path.join(dir, "en.json"), "utf8")) as Record<string, string>;
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    it("every language has every key and the same placeholders; no AI words", () => {
        const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
        expect(files).toHaveLength(22);
        for (const f of files) {
            const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Record<string, string>;
            expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
            for (const k of Object.keys(en)) expect([f, k, ph(d[k])]).toEqual([f, k, ph(en[k])]);
            for (const v of Object.values(d)) expect(v).not.toMatch(/\b(AI|chatbot|bot)\b/);
        }
        expect(en.tvOutSpoken).toBe("Today's free replies are used. You can keep talking — replies made on this TV stay free — or add tokens from the menu.");
    });
    it("the website's words are the same (app adds only its own keys)", () => {
        const web = path.join(ROOT, "..", "imotaraapp", "src/lib/lang/pageText/tokens/en.json");
        if (!fs.existsSync(web)) return;
        const w = JSON.parse(fs.readFileSync(web, "utf8")) as Record<string, string>;
        for (const k of Object.keys(w)) expect([k, en[k]]).toEqual([k, w[k]]);
    });
});

describe("what the chat and the screens say", () => {
    const S = { enabled: true, signedIn: true, guest: false, freeRepliesLeft: 0, dailyFreeReplies: 6, balances: { total: 12 }, prices: { chatReply: 6 } };
    it("line under the box: amber when the free replies are used and little is left; guests are offered sign-in", () => {
        expect(tokenChatLine({ ...S }, TOKENS_EN)).toMatchObject({ amber: true, action: "buy", text: "Free replies used today · 12 tokens — about 2 replies left" });
        expect(tokenChatLine({ ...S, signedIn: false }, TOKENS_EN)).toMatchObject({ action: "sign_in" });
        expect(tokenChatLine({ enabled: false }, TOKENS_EN)).toBeNull();
        expect(tokenReasonLabel("pack", "tokens_v2_1800")).toBe("Pack 1,800");
    });
    it("after a purchase: family, or honestly 'your own balance' when the link was not live", () => {
        const t = TOKENS_EN;
        expect(outcomeMessage({ kind: "added", id: "tokens_v2_250", tokens: 250, family: true, personal: false }, t, true)?.title).toBe("+250 tokens added to the family balance");
        expect(outcomeMessage({ kind: "added", id: "tokens_v2_250", tokens: 250, family: false, personal: true }, t, true)?.body).toMatch(/your own balance/);
        expect(outcomeMessage({ kind: "pending", id: "tokens_v2_250", askToBuy: true }, t, false)?.body).toBe(t.askToBuy);
        expect(outcomeMessage({ kind: "cancelled" }, t, false)).toBeNull();
    });
    it("chat: tokens on ⇒ the new card (crisis line always there), the TV says the short line once", () => {
        const chat = read("src/screens/ChatScreen.tsx");
        expect(chat).toMatch(/if \(message\.isQuotaNotice && tokensOnNow\)/);
        expect(chat).toMatch(/testID="chat-tokens-crisis"/);
        expect(chat).toMatch(/if \(tokensOnNow && tvVoiceOn\) void speakReplyIfEnabled\(\{ id: `quota-voice-\$\{Date\.now\(\)\}`, text: tokT\.tvOutSpoken \}/);
    });
});

describe("Plus gates and the TV", () => {
    afterEach(() => setTokensAllFeatures(false));
    it("tokens on ⇒ every feature open and no 7-day history cut; family / school dashboards keep their real tiers", () => {
        expect(gate("HISTORY_DAYS_LIMIT", "FREE")).toEqual({ enabled: true, params: { days: 7 } });
        setTokensAllFeatures(true);
        expect(gate("HISTORY_DAYS_LIMIT", "FREE")).toEqual({ enabled: true, params: { days: Infinity } });
        expect(gate("GROWTH_ARC" as any, "FREE").enabled).toBe(true);
        expect(gate("ADMIN_DASHBOARD" as any, "FREE").enabled).toBe(false);
    });
    it("history is never pruned before the tokens answer", () => {
        expect(read("src/state/HistoryContext.tsx")).toMatch(/if \(!tokensKnown\) return;\s*\n\s*\n\s*const g = gate\("HISTORY_DAYS_LIMIT"/);
    });
    it("TV with tokens on: no donate, no manage subscription, no restore link; ☰ has 'Tokens' and no 'Upgrade'", () => {
        const settings = read("src/screens/SettingsScreen.tsx");
        expect(settings).toMatch(/!orgId && licenseTier && licenseTier !== "FREE" && !\(Platform\.isTV && tokensOnNow\)/);
        expect(settings).toMatch(/\{!\(Platform\.isTV && tokensOnNow\) && <AppSurface/);
        expect(read("src/components/imotara/TokensHost.tsx")).toMatch(/\{!tv \? \(\s*<Pressable testID="tokens-restore"/);
        expect(read("src/components/tv/TvMenuPanel.tsx")).toMatch(/!p\.paid && !tokensOnNow/);
        expect(read("src/navigation/TopSwitchBar.tsx")).toMatch(/!paid && !tokensOnNow/);
    });
});
