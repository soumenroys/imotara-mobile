// #336 (found 27 Dec 2026 in the #335 app test, pre-existing): a NEW guest's first Imotara reply could vanish
// from chat + history. When the guest's sign-up finished it got its link id, the history store cleared and
// reloaded from the phone, and a reply landing in that moment was replaced by the stored copy (3 of 14 fresh
// runs with instant replies). Now the SAME guest's switch carries over what was on screen + what arrived during
// the reload; every other switch carries nothing (#94: never one person's chats in another's).
// ⚠️ No render harness for HistoryContext (see signOutHidesAccountChats.test.ts) ⇒ the rule is tested as a pure
// helper and the wiring is pinned by text.
import { readFileSync } from "fs";

import { carriesOverOnScopeSwitch, mergeGuestIntoAccount } from "../state/historyScope";

const SRC = readFileSync("src/state/HistoryContext.tsx", "utf8");
const guest = (chatLinkKey = "") => ({ accountScope: "", chatLinkKey });

describe("which scope switches carry the chat over (#336)", () => {
    it("the guest's first link id (sign-up finishing) ⇒ carried", () => {
        expect(carriesOverOnScopeSwitch(guest(""), guest("anon-1"))).toBe(true);
    });
    it("a guest signing in to a real account ⇒ carried (guest chats move into the account anyway, #135)", () => {
        expect(carriesOverOnScopeSwitch(guest("anon-1"), { accountScope: "acct:u1", chatLinkKey: "anon-1" })).toBe(true);
        expect(carriesOverOnScopeSwitch(guest(""), { accountScope: "acct:u1", chatLinkKey: "" })).toBe(true);
    });
    it("never across people: sign-out, account → account, a linked guest's link changing, first load", () => {
        expect(carriesOverOnScopeSwitch({ accountScope: "acct:u1", chatLinkKey: "u1" }, guest("u1"))).toBe(false);
        expect(carriesOverOnScopeSwitch({ accountScope: "acct:u1", chatLinkKey: "u1" }, { accountScope: "acct:u2", chatLinkKey: "u1" })).toBe(false);
        expect(carriesOverOnScopeSwitch(guest("anon-1"), guest("anon-2"))).toBe(false);
        expect(carriesOverOnScopeSwitch(guest("anon-1"), guest(""))).toBe(false);
        expect(carriesOverOnScopeSwitch(null, guest("anon-1"))).toBe(false);
        expect(carriesOverOnScopeSwitch({ accountScope: null, chatLinkKey: "" }, guest("anon-1"))).toBe(false);
        expect(carriesOverOnScopeSwitch(guest(""), { accountScope: null, chatLinkKey: "anon-1" })).toBe(false);
    });
    it("the reply that landed mid-reload is put back once, in time order", () => {
        const stored = [{ id: "u1", timestamp: 10 }];
        const carried = [{ id: "u1", timestamp: 10 }, { id: "r1", timestamp: 20 }];
        expect(mergeGuestIntoAccount(stored, carried).map((i) => i.id)).toEqual(["u1", "r1"]);
    });
});

describe("HistoryContext wiring (#336)", () => {
    const loadAt = SRC.indexOf("const load = async () => {");
    const load = SRC.slice(loadAt, SRC.indexOf("load();", loadAt));

    it("decides BEFORE clearing, from the previous scope, and snapshots what is on screen", () => {
        const decide = load.indexOf("carriesOverOnScopeSwitch(prevScopeRef.current, nextScope)");
        expect(decide).toBeGreaterThan(-1);
        expect(decide).toBeLessThan(load.indexOf("setHistory([]);"));
        expect(load).toMatch(/carryRef\.current = carry \? \[\.\.\.historyRef\.current\] : null;/);
    });
    it("puts the carried items back AFTER the stored history is set, only if this load is still current", () => {
        const back = load.indexOf("setHistory((prev) => mergeGuestIntoAccount(prev, extra))");
        expect(back).toBeGreaterThan(load.indexOf("setHistory(merged);"));
        expect(back).toBeLessThan(load.indexOf("// 2) License tier"));
        expect(load).toMatch(/if \(carryRef\.current && !cancelled\) \{/);
    });
    it("a reply added while the same guest's history reloads is collected", () => {
        const add = SRC.slice(SRC.indexOf("const addToHistory = useCallback("), SRC.indexOf("const clearHistory = useCallback("));
        expect(add).toMatch(/carryRef\.current\?\.push\(normalized\);/);
    });
});
