// #361 Phase 1 step 9: the iPhone purchase carries the account id as Apple's appAccountToken.
import { readFileSync } from "fs";
import { join } from "path";
import { appleAccountTokenFor } from "../payments/appleAccountToken";

describe("#361 appAccountToken", () => {
  it("a real account id (UUID) is sent, lower-case", () => {
    expect(appleAccountTokenFor("11111111-2222-4333-8444-55555555AAAA")).toBe("11111111-2222-4333-8444-55555555aaaa");
  });
  it("no id / not a UUID ⇒ nothing sent (purchase works as before)", () => {
    expect(appleAccountTokenFor(null)).toBeUndefined();
    expect(appleAccountTokenFor("")).toBeUndefined();
    expect(appleAccountTokenFor("guest")).toBeUndefined();
  });
  it("UpgradeSheet passes it into the Apple purchase request", () => {
    const s = readFileSync(join(__dirname, "../components/imotara/UpgradeSheet.tsx"), "utf8");
    expect(s).toMatch(/const appAccountToken = appleAccountTokenFor\(userIdRef\.current\);/);
    expect(s).toMatch(/apple: \{ sku, \.\.\.\(appAccountToken \? \{ appAccountToken \} : \{\}\) \}/);
    expect((s.match(/userIdRef\.current = isRealAccount\(session\)/g) ?? []).length).toBe(2);
  });
});
