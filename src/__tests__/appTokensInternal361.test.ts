// #361 step 30 (owner 01 Jan 2027): a signed-in real account asks /api/tokens/on?me=1 with its token, so
// the server can open the token screens early for our internal accounts only (App Review). Guests and
// signed-out devices ask the plain shared answer, exactly as before.
jest.mock("react-native", () => ({ Platform: { OS: "android", isTV: false }, AppState: { addEventListener: () => ({ remove() {} }) } }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));

import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { __resetTokensOnMemo, onTokensOnChange, setTokensOnAccount, tokensOn } from "../payments/tokenStatus";
import { tokensAllFeatures } from "../licensing/featureGates";

const fw = fetchWithTimeout as unknown as jest.Mock;
const answer = (on: boolean) => ({ ok: true, json: async () => ({ on }) });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("tokensOn per account", () => {
    beforeEach(() => { fw.mockReset(); __resetTokensOnMemo(); });

    it("signed out / guest: the plain URL, no token sent", async () => {
        fw.mockResolvedValue(answer(false));
        expect(await tokensOn(1_000)).toBe(false);
        expect(fw.mock.calls[0][0]).toBe("https://www.imotara.com/api/tokens/on");
        expect(fw.mock.calls[0][1]).toEqual({});
    });

    it("a signed-in account asks ?me=1 with its token; an internal 'on' opens the gates and tells listeners", async () => {
        const seen: boolean[] = [];
        onTokensOnChange((v) => seen.push(v));
        fw.mockResolvedValue(answer(true));
        setTokensOnAccount("tokA", "user-1");
        await flush();
        expect(fw.mock.calls[0][0]).toBe("https://www.imotara.com/api/tokens/on?me=1");
        expect(fw.mock.calls[0][1]).toEqual({ headers: { Authorization: "Bearer tokA" } });
        expect(await tokensOn()).toBe(true); // memo
        expect(fw).toHaveBeenCalledTimes(1);
        expect(tokensAllFeatures()).toBe(true);
        expect(seen).toEqual([true]);
    });

    it("sign-out forgets the account's answer at once and asks the shared one", async () => {
        const seen: boolean[] = [];
        onTokensOnChange((v) => seen.push(v));
        fw.mockResolvedValueOnce(answer(true));
        setTokensOnAccount("tokA", "user-1");
        await flush();
        fw.mockResolvedValueOnce(answer(false));
        setTokensOnAccount(null, null);
        await flush();
        expect(fw.mock.calls[1][0]).toBe("https://www.imotara.com/api/tokens/on");
        expect(tokensAllFeatures()).toBe(false);
        expect(seen).toEqual([true, false]);
    });

    it("the same account again does not ask twice; a token without an account id is treated as signed out", async () => {
        fw.mockResolvedValue(answer(false));
        setTokensOnAccount("tokA", "user-1");
        setTokensOnAccount("tokA2", "user-1"); // refreshed token, same person
        await flush();
        expect(fw).toHaveBeenCalledTimes(1);
        __resetTokensOnMemo(); fw.mockClear();
        setTokensOnAccount("tok", null);
        await tokensOn(5_000);
        expect(fw.mock.calls.every((c) => c[0] === "https://www.imotara.com/api/tokens/on")).toBe(true);
    });
});
