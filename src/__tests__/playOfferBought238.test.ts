// #238 (19 Dec 2026): Android must BUY the Play offer the upgrade sheet SHOWS. expo-iap 3 names the list
// subscriptionOfferDetailsAndroid; we read only subscriptionOfferDetails and passed no offer, so Play took
// whichever offer came first (possibly full price while "free first week" was meant).
import fs from "fs";
import path from "path";
import { pickAndroidOffer, androidOfferToken, readStorePricing, storePaidPrice } from "../payments/storePricing";

const phase = (micros: number, period: string, formatted: string) => ({ priceAmountMicros: String(micros), billingPeriod: period, formattedPrice: formatted, priceCurrencyCode: "INR" });
const base = { basePlanId: "monthly", offerToken: "tok-base", offerTags: [], pricingPhases: { pricingPhaseList: [phase(149_000_000, "P1M", "₹149")] } };
const trial = { basePlanId: "monthly", offerId: "free-week", offerToken: "tok-trial", offerTags: [], pricingPhases: { pricingPhaseList: [phase(0, "P1W", "Free"), phase(149_000_000, "P1M", "₹149")] } };

describe("#238 the Play offer shown is the offer bought", () => {
  it("expo-iap 3 shape: base plan listed FIRST, the free week is still shown and bought", () => {
    const p = { id: "plus_monthly", subscriptionOfferDetailsAndroid: [base, trial] };
    expect(pickAndroidOffer(p)?.offerToken).toBe("tok-trial");
    expect(androidOfferToken(p)).toBe("tok-trial");
    const s = readStorePricing(p, 149);
    expect(s.introIsFree).toBe(true);
    expect(s.regular).toBe("₹149");
    expect(storePaidPrice(p)).toEqual({ paidMicros: 0, paidCurrency: "INR" });
  });
  it("older shape still works", () => {
    expect(androidOfferToken({ subscriptionOfferDetails: [base, trial] })).toBe("tok-trial");
  });
  it("no trial (not eligible / not configured): the base plan, at full price", () => {
    const p = { subscriptionOfferDetailsAndroid: [base] };
    expect(androidOfferToken(p)).toBe("tok-base");
    expect(readStorePricing(p, 149).intro).toBeUndefined();
    expect(storePaidPrice(p)).toEqual({ paidMicros: 149_000_000, paidCurrency: "INR" });
  });
  it("no offers at all: no token (Play's own default)", () => {
    expect(androidOfferToken({})).toBeUndefined();
    expect(androidOfferToken(undefined)).toBeUndefined();
    expect(androidOfferToken({ subscriptionOfferDetailsAndroid: [{ offerToken: "" }] })).toBeUndefined();
  });
  it("the purchase passes that offer to Play", () => {
    const src = fs.readFileSync(path.join(__dirname, "../components/imotara/UpgradeSheet.tsx"), "utf8");
    const i = src.indexOf("const handleAndroidPurchase");
    const body = src.slice(i, i + 3000);
    expect(body).toContain("androidOfferToken(storeProduct(productId))");
    expect(body).toMatch(/subscriptionOffers: \[\{ sku: productId, offerToken \}\]/);
  });
});
