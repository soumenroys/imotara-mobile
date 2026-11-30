// #205 (30 Nov 2026): Punjabi replies in English letters were read aloud in a Hindi voice (0/3 on the app).
// Read-aloud only — the reply-language detector is deliberately unchanged.
import fs from "fs";
import path from "path";
import { detectMessageLang } from "../lib/tts/mobileTTS";
import { detectLangFromRomanHints } from "../api/aiClient";
import { looksRomanPunjabi } from "../lib/tts/punjabiRomanVoice";

const PA = [
  "Main samajh sakda haan, tusi aaj bahut thakke hoye ho. Ki hoya, mainu dasso.",
  "Tusi kalle nahi ho, main ithe haan. Hun kiddan lag reha hai?",
  "Tuhada din kiddan gaya? Kuch gal karni hai taan dasso, main sun reha haan.",
];
const HI = [
  "Main samajh sakta hoon, aaj aapka mann bahut bhaari hai. Kya hua, mujhe batao.",
  "Aap akele nahi ho, main yahin hoon. Abhi kaisa lag raha hai?",
  "Aaj ka din kaisa gaya? Kuch baat karni ho to batao, main sun raha hoon.",
  "Koi baat nahi, dheere dheere sab theek hoga. Haan, main samajhta hoon.",
  "Tum jo mehsoos kar rahe ho woh bilkul samajh mein aata hai. Ghar pe sab kaise hain?",
];
const OR = ["Tume eka nuha, mu ethi achhi. Kemiti laguchhi ebe?", "Aaji tumara dina kemiti gala? Kichhi kahibaku chahuchha?"];

describe("#205 Punjabi in English letters gets the Punjabi voice", () => {
  it.each(PA)("%s", (t) => {
    expect(detectMessageLang(t, "en")).toBe("pa");
    expect(detectMessageLang(t, "hi")).toBe("pa");
  });
});

describe("#205 Hindi, Odia and English keep their voices", () => {
  it.each(HI)("hi: %s", (t) => { expect(looksRomanPunjabi(t)).toBe(false); expect(detectMessageLang(t, "en")).toBe("hi"); });
  it.each(OR)("or: %s", (t) => expect(detectMessageLang(t, "en")).toBe("or"));
  it("English stays with the app setting", () => expect(detectMessageLang("I hear you, that sounds really hard.", "en")).toBe("en"));
  it("text already in Gurmukhi is unaffected", () => expect(detectMessageLang("ਤੁਸੀਂ ਇਕੱਲੇ ਨਹੀਂ ਹੋ", "en")).toBe("pa"));
});

describe("#205 the REPLY-language detector is untouched", () => {
  it("still reads these as Hindi (only the voice changed)", () => {
    for (const t of PA) expect(detectLangFromRomanHints(t)).toBe("hi");
  });
  it("same Punjabi word list as the website copy (when both checkouts exist)", () => {
    const web = path.join(__dirname, "../../../imotaraapp/src/lib/azure-tts/punjabiRomanVoice.ts");
    if (!fs.existsSync(web)) return;
    const re = (s: string) => (s.match(/const PUNJABI_ONLY = .*$/m) ?? [""])[0];
    expect(re(fs.readFileSync(web, "utf8"))).toBe(re(fs.readFileSync(path.join(__dirname, "../lib/tts/punjabiRomanVoice.ts"), "utf8")));
  });
});
