// #356 (owner 28 Dec 2026, mock-up B): the first welcome screen is compact so Continue shows without
// scrolling — but EVERY line stays ("each line was written deliberately"). Spacing only + 💛 beside the title.
import fs from "fs";
import path from "path";

const GATE = fs.readFileSync(path.join(__dirname, "..", "components", "legal", "ConsentGate.tsx"), "utf8");

describe("#356 compact welcome keeps every line", () => {
    it("still shows heart, title, warm line, companion line, disclaimer, software line, help card, age/terms, Continue", () => {
        for (const bit of ["💛", "{copy.title}", "{copy.warm}", "{different.welcome}", "{copy.body}", "{copy.software}",
            "{copy.emergencyLead}", "emergencyLabel(lang)", "copy.agree", "{copy.termsLabel}", "{copy.privacyLabel}", "{copy.cta}"]) {
            expect([bit, GATE.includes(bit)]).toEqual([bit, true]);
        }
    });

    it("the disclaimer and the software line are one paragraph (no gap), disclaimer first", () => {
        expect(GATE).toContain("<Text style={styles.disclaimer}>{copy.body} {copy.software}</Text>");
    });

    it("the 💛 sits beside the title (no separate halo block)", () => {
        expect(GATE).toMatch(/<Text style=\{styles\.title\}><Text style=\{styles\.heart\}>💛<\/Text> \{copy\.title\}<\/Text>/);
        expect(GATE).not.toMatch(/haloWrap|styles\.halo\b/);
    });
});
