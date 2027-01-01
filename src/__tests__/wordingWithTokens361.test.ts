// #361 step 33 (owner OK 01 Jan 2027, mock-up item 6): with tokens on, Settings says "restore purchases"
// (no plans any more) and the token line shows the person's own digits (Bengali ৬ …), as the website.
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { localDigits } from "../lib/lang/localDigits";
import { tokenChatLine } from "../payments/tokenStatus";

const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");

describe("own digits", () => {
  it("bn / mr / ar use their digits, the rest keep 0–9", () => {
    expect(localDigits("6 of 6", "bn")).toBe("৬ of ৬");
    expect(localDigits("12", "mr")).toBe("१२");
    expect(localDigits("60", "ar")).toBe("٦٠");
    expect(localDigits("6 of 6", "hi")).toBe("6 of 6");
    expect(localDigits("6 of 6", undefined)).toBe("6 of 6");
  });
  it("the chat line uses them when a language is given; unchanged without one", () => {
    const s = { enabled: true, signedIn: true, guest: false, freeRepliesLeft: 6, dailyFreeReplies: 6, balances: { total: 60 }, prices: { chatReply: 6 } } as never;
    const t = { lineFree: "আজ ফ্রি: {total}টির মধ্যে {left}টি বাকি · {n} টোকেন · {p}", buy: "কেনো" } as never;
    expect(tokenChatLine(s, t, "bn")!.text).toBe("আজ ফ্রি: ৬টির মধ্যে ৬টি বাকি · ৬০ টোকেন · ৬");
    expect(tokenChatLine(s, t)!.text).toBe("আজ ফ্রি: 6টির মধ্যে 6টি বাকি · 60 টোকেন · 6");
    expect(read("src/screens/ChatScreen.tsx")).toContain("tokenChatLine(tokStatus, tokT, composerLangOf(toneContext?.user?.preferredLang))");
    expect(read("src/components/imotara/TokensHost.tsx")).toContain("localDigits(tokenFmt(t.lineGuest");
  });
});

describe("Settings sign-in line", () => {
  it("'restore purchases' in all 22 languages, shown only with tokens on", () => {
    const dir = join(__dirname, "..", "lib", "lang", "screenText", "settings");
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBe(22);
    for (const f of files) {
      const j = JSON.parse(readFileSync(join(dir, f), "utf8"));
      expect(typeof j.signInOrRestorePurchases).toBe("string");
      expect(j.signInOrRestorePurchases.length).toBeGreaterThan(5);
      expect(j.signInOrRestorePurchases).not.toBe(j.signInOrRestore);
    }
    expect(read("src/screens/SettingsScreen.tsx")).toContain("tokensOnNow ? t.signInOrRestorePurchases : t.signInOrRestore");
  });
});
