// #361 step 28: store prices + one purchase at a time, with the outcome said in the person's language.
// Shared by the Tokens screen and the family "Add tokens" sheet.
import { useCallback, useEffect, useRef, useState } from "react";
import { appAlert } from "../lib/tv/appAlert";
import { buyTokenPack, fetchTokenPackPrices, onTokenBuyOutcome, type TokenBuyOutcome, type TokenV2Id } from "./tokenStore";
import { tokenFmt, type TokensText } from "./tokenStatus";

export type TokenBuying = {
    prices: Partial<Record<TokenV2Id, string>> | null;
    selected: TokenV2Id;
    setSelected: (id: TokenV2Id) => void;
    busy: boolean;
    buy: () => Promise<"started" | "sign_in" | "no_store">;
    lastAdded: Extract<TokenBuyOutcome, { kind: "added" }> | null;
};

/** What the person is told after a purchase (pure, tested). */
export function outcomeMessage(o: TokenBuyOutcome, t: TokensText, familyFlow: boolean): { title: string; body: string } | null {
    switch (o.kind) {
        case "added":
            if (o.personal && familyFlow) return { title: tokenFmt(t.added, { n: o.tokens }), body: tokenFmt(t.familyPersonal, { n: o.tokens }) };
            if (o.family) return { title: tokenFmt(t.familyAdded, { n: o.tokens }), body: "" };
            return { title: tokenFmt(t.added, { n: o.tokens }), body: "" };
        case "pending":
            return { title: t.title, body: o.askToBuy ? t.askToBuy : t.paidPending };
        case "cancelled":
            return null; // they closed the store's own sheet — nothing to say
        case "failed":
            if (o.error === "sign_in") return { title: t.title, body: t.signInFirst };
            return { title: t.title, body: t.payFailed };
    }
}

export function useTokenBuying(t: TokensText, opts: { familyLinkId?: string | null; onAdded?: () => void } = {}): TokenBuying {
    const [prices, setPrices] = useState<Partial<Record<TokenV2Id, string>> | null>(null);
    const [selected, setSelected] = useState<TokenV2Id>("tokens_v2_250");
    const [busy, setBusy] = useState(false);
    const [lastAdded, setLastAdded] = useState<TokenBuying["lastAdded"]>(null);
    const mine = useRef(false); // this screen started the purchase
    const tRef = useRef(t); tRef.current = t;
    const onAddedRef = useRef(opts.onAdded); onAddedRef.current = opts.onAdded;
    const family = !!opts.familyLinkId;

    useEffect(() => {
        let alive = true;
        void fetchTokenPackPrices().then((p) => { if (alive) setPrices(p); });
        return () => { alive = false; };
    }, []);

    useEffect(() => onTokenBuyOutcome((o) => {
        if (o.kind === "added") { setLastAdded(o); onAddedRef.current?.(); }
        if (!mine.current && o.kind !== "added") return; // another screen's purchase
        mine.current = false;
        setBusy(false);
        const m = outcomeMessage(o, tRef.current, family);
        if (m && o.kind !== "added") appAlert(m.title, m.body);
    }), [family]);

    const buy = useCallback(async () => {
        if (busy) return "started" as const;
        setBusy(true);
        mine.current = true;
        // Safety net: a store sheet that never answers must not leave the button spinning (no alarm —
        // a purchase that does finish later is still added and announced).
        setTimeout(() => { if (mine.current) { mine.current = false; setBusy(false); } }, 5 * 60_000);
        const r = await buyTokenPack(selected, { familyLinkId: opts.familyLinkId ?? null });
        if (r !== "started") {
            mine.current = false;
            setBusy(false);
            if (r === "no_store") appAlert(t.title, t.storeNotReady);
        }
        return r;
    }, [busy, selected, opts.familyLinkId, t]);

    return { prices, selected, setSelected, busy, buy, lastAdded };
}
