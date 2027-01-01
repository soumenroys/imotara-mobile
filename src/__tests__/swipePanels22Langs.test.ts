// #372 (owner 02 Jan 2027): both swipe panels (Plan & Support, Your Companion) follow the ONE Imotara
// language, with the same words as Settings (screenText/settings).
import fs from "fs";
import path from "path";

const ROOT = path.join(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const LANGS = ["en","hi","bn","mr","ta","te","kn","ml","gu","pa","or","ur","ar","he","de","es","fr","pt","ru","zh","ja","id"];
const NEW_KEYS = ["panelPlanTitle","currentPlanLabel","planFreeHint","sectionUpgrade","sectionInsights","voicePreviewYours","preferredLanguage","companionPersona"];

describe("swipe panels in 22 languages (#372)", () => {
    const panels = ["components/imotara/PlanSupportQuickPanel.tsx", "components/imotara/CompanionQuickPanel.tsx"];

    it.each(panels)("%s reads its words from screenText settings", (p) => {
        const src = read(p);
        expect(src).toMatch(/useScreenText\("settings", SETTINGS_EN\)/);
    });

    it.each(panels)("%s has no fixed English on screen", (p) => {
        const code = read(p).split("\n").filter((l) => !l.trim().startsWith("//") && !l.includes("y=")).join("\n");
        // Text between JSX tags that starts with a capital letter = a fixed English line.
        expect(code.match(/>\s*[A-Z][a-z]+(?: [a-z&]+)+\s*</g) ?? []).toEqual([]);
        for (const s of ["Plan & Support", "Your Companion", "View plans", "Personal info", "Prefer not\"", "Companion persona", "Memory limit"]) {
            expect(code).not.toContain(s);
        }
    });

    it.each(LANGS)("%s has every new panel line", (l) => {
        const d = JSON.parse(read(`lib/lang/screenText/settings/${l}.json`));
        for (const k of NEW_KEYS) expect(typeof d[k] === "string" && d[k].length > 0).toBe(true);
    });

    it("every translated line in the panels keeps its {placeholders}", () => {
        const en = JSON.parse(read("lib/lang/screenText/settings/en.json"));
        for (const l of LANGS) {
            const d = JSON.parse(read(`lib/lang/screenText/settings/${l}.json`));
            for (const k of ["managedBy", "planRenews", "planExpired", "toneIntro", "toneMismatch", "avatarChooseHint"]) {
                const want = (en[k].match(/\{\w+\}/g) ?? []).sort();
                expect([l, k, (d[k].match(/\{\w+\}/g) ?? []).sort()]).toEqual([l, k, want]);
            }
        }
    });
});
