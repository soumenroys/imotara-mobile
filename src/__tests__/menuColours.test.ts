// Owner 02 Jan 2027, pick B (= website ☰ 4754f953): every ☰ tile and row has its own colour, phones and TV.
import fs from "fs";
import path from "path";
import { menuColours, toneFor } from "../navigation/menuColors";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("☰ menu colours (pick B)", () => {
    it("gives each Explore tile and menu row its own colour, same as the website", () => {
        expect(toneFor("chat")).toBe("violet");
        expect(toneFor("stars")).toBe("amber");
        expect(toneFor("yoga")).toBe("emerald");
        expect(toneFor("stories")).toBe("rose");
        expect(toneFor("breathing")).toBe("sky");
        expect(toneFor("connect")).toBe("teal");
        expect(toneFor("History")).toBe("blue");
        expect(toneFor("crisis")).toBe("red");
        const tiles = ["chat", "stars", "yoga", "stories", "breathing", "connect"].map(toneFor);
        expect(new Set(tiles).size).toBe(tiles.length);
    });
    it("uses a darker icon on light and a lighter icon on dark", () => {
        expect(menuColours("chat", false).icon).toBe("#7c3aed");
        expect(menuColours("chat", true).icon).toBe("#c4b5fd");
        expect(menuColours("chat", true).tileBg).toMatch(/^rgba\(139,92,246,/);
    });
    it("phone and TV menus both use the colour list; row text is never tinted", () => {
        const phone = read("navigation/TopSwitchBar.tsx");
        const tv = read("components/tv/TvMenuPanel.tsx");
        for (const src of [phone, tv]) {
            expect(src).toContain("menuColours(tile.key, isDark)");
            expect(src).toContain("ACTIVE_ROW.bg(isDark)");
        }
        expect(phone).not.toContain("color: on ? colors.primary : colors.textPrimary }}>{e.label}");
    });
});
