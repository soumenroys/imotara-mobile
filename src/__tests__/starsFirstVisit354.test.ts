// #354 (owner 28 Dec 2026): a first-time visitor (no session yet) must see ✨ Stars in the top switch,
// like the website — without the app making a guest account on open (#352).
import fs from "fs";
import path from "path";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("Stars for a first-time visitor (#354)", () => {
    const hook = read("screens/stars/useStarsAllowed.ts");
    const screen = read("screens/stars/StarsScreen.tsx");

    it("asks the server even with no session, and sends no empty Bearer", () => {
        expect(hook).not.toMatch(/if \(!token \|\|/);
        expect(hook).toMatch(/token \? \{ headers: \{ Authorization: `Bearer \$\{token\}` \} \} : \{\}/);
    });

    it("never makes a guest just by asking", () => {
        expect(hook).not.toMatch(/ensureGuestToken|signInAnonymously/);
    });

    it("opening Stars without a session makes the guest then (first use), only while focused", () => {
        expect(screen).toMatch(/useFocusEffect\(useCallback\(\(\) => \{\s*if \(!token && typeof ensureGuestToken === "function"\) ensureGuestToken\(\)/);
    });
});
