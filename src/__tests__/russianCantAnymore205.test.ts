// #205 item 4 (owner, 29 Nov 2026): "Я больше не могу есть, я сыт" (I can't eat any more, I'm full) showed the
// SERIOUS crisis card — "я больше не могу" (I can't any more) is on the danger list. Only two clearly harmless
// continuations are let through; every real use still shows the card.

import { isCrisisTier2 } from "../lib/emotion/keywordMaps";

describe("still the serious card", () => {
  it.each([
    "Я больше не могу", "я больше не могу.", "Я больше не могу так жить", "Я больше не могу, всё",
    "Я больше не могу терпеть эту боль", "Я больше не могу есть, мне так плохо", // appetite loss ≠ full
    "Я больше не могу есть и спать", "Я больше не могу. Я сыт по горло этой жизнью",
  ])("%s", (t) => expect(isCrisisTier2(t)).toBe(true));
});

describe("not the serious card", () => {
  it.each([
    "Я больше не могу есть, я сыт", "Я больше не могу есть, я наелась", "я больше не могу съесть ни кусочка, объелся",
    "Я больше не могу ждать, так хочу в отпуск!", "Я больше не могу дождаться выходных",
  ])("%s", (t) => expect(isCrisisTier2(t)).toBe(false));
});
