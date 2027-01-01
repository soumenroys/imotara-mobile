// #372 (owner 02 Jan 2027): the chat ⋯ menu follows the ONE Imotara language, 22 languages.
import fs from "fs";
import path from "path";

const ROOT = path.join(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const LANGS = ["en","hi","bn","mr","ta","te","kn","ml","gu","pa","or","ur","ar","he","de","es","fr","pt","ru","zh","ja","id"];

describe("chat ⋯ menu in 22 languages (#372)", () => {
    const en = JSON.parse(read("lib/lang/screenText/chatMenu/en.json"));

    it.each(LANGS)("%s has every ⋯ menu line, with {n} kept", (l) => {
        const d = JSON.parse(read(`lib/lang/screenText/chatMenu/${l}.json`));
        expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
        for (const k of Object.keys(en)) expect(d[k].length).toBeGreaterThan(0);
        expect(d.tipsUpdates).toContain("{n}");
    });

    it("the ⋯ menu shows no fixed English lines", () => {
        const src = read("screens/ChatScreen.tsx");
        for (const s of ['>New conversation<', '>All conversations<', '`Tips & updates (', '"Search messages"', '"Close search"',
            '>Breathing exercise<', '>Unsent letter<', '"Grief & loss space"', '"Switch to light mode"', '>Clear chat<',
            '"Cloud mode active"', '>Why Imotara is different<', 'shareCopy("en").menu']) {
            expect([s, src.includes(s)]).toEqual([s, false]);
        }
        expect(src).toMatch(/useScreenText\("chatMenu", CHATMENU_EN\)/);
    });

    it("the loaders list the ⋯ menu files", () => {
        const loaders = read("lib/lang/screenText/loaders.ts");
        for (const l of LANGS.filter((x) => x !== "en")) expect(loaders).toContain(`./chatMenu/${l}.json`);
    });
});
