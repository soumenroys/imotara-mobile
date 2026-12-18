// #254 (18 Dec 2026, same as the website): on Auto, typed Spanish / French / Portuguese / Indonesian / German were
// answered in ENGLISH (the app sent lang "en"). The reply language and the reading voice must follow what they
// wrote, and English writers must keep English. The detector file is identical to the website's.
import fs from "fs";
import path from "path";
import { detectReplyLatinLang } from "../lib/lang/replyLatinLang";
import { earlySpeechBlocker } from "../lib/tts/earlySpeech";
import { resolveReplyLang } from "../api/aiClient";
import { detectMessageLang } from "../lib/tts/mobileTTS";

const SAME = {
  es: [
    "Me quedo hasta tarde todos los días y aun así siento que voy atrasado.",
    "Estoy muy cansada y no sé qué hacer con mi vida.",
    "Hoy no tengo ganas de nada, pero quiero hablar.",
  ],
  fr: [
    "Je reste tard tous les jours et je me sens quand même en retard.",
    "Je suis très fatiguée et je ne sais pas quoi faire.",
    "C'est dur en ce moment, j'ai l'impression que personne ne m'écoute.",
  ],
  pt: [
    "Fico até tarde todo dia e ainda assim sinto que estou atrasado.",
    "Estou muito cansada e não sei o que fazer.",
    "Hoje eu não quero falar com ninguém.",
  ],
  id: [
    "Tiap hari pulang malam tapi tetap merasa ketinggalan.",
    "Aku capek banget dan tidak tahu harus bagaimana.",
    "Saya merasa sendiri dan sedih hari ini.",
  ],
  de: [
    "Ich bleibe jeden Tag lange und fühle mich trotzdem hinterher.",
    "Ich bin so müde und weiß nicht mehr weiter.",
    "Heute ist mir alles zu viel, aber ich will reden.",
  ],
} as const;

const ENGLISH = [
  "I stay late every day and still feel behind.",
  "I want to die",
  "I feel like nada today, just tired.",
  "My boss said que sera sera and I lost it.",
  "Ana is my friend and she is sad",
  "ok",
  "hello",
  "I'm so tired of everything, nobody gets it.",
];

describe("#254 app: the reply language of a Latin-script message", () => {
  for (const [lang, lines] of Object.entries(SAME)) {
    it(`${lang}: detector, reply language on Auto and reading voice`, () => {
      for (const t of lines) {
        expect(detectReplyLatinLang(t)).toBe(lang);
        expect(resolveReplyLang(t, "auto")).toBe(lang);
        expect(resolveReplyLang(t, null)).toBe(lang);
        expect(detectMessageLang(t, "en")).toBe(lang);
      }
    });
  }
  it("English and short or unclear messages keep English", () => {
    for (const t of ENGLISH) {
      expect(detectReplyLatinLang(t)).toBeNull();
      expect(resolveReplyLang(t, "auto")).toBe("en");
      expect(detectMessageLang(t, "en")).toBe("en");
    }
  });
  it("a language the person chose still wins", () => {
    expect(resolveReplyLang(SAME.es[0], "bn")).toBe("bn");
  });
  it("Bengali script is still decided by script detection", () => {
    expect(resolveReplyLang("আমি আজ খুব ক্লান্ত", "auto")).toBe("bn");
  });
  const web = path.join(__dirname, "../../../imotaraapp/src/lib/lang/replyLatinLang.ts");
  (fs.existsSync(web) ? it : it.skip)("the detector file is identical to the website's", () => {
    expect(fs.readFileSync(path.join(__dirname, "../lib/lang/replyLatinLang.ts"), "utf8")).toBe(fs.readFileSync(web, "utf8"));
  });
});

describe("#254 app: early reading of a Latin reply on Auto", () => {
  it("a Spanish reply to a Spanish message may start while it arrives", () => {
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", "es")).toBeNull();
  });
  it("still waits when the person's message was in another language", () => {
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", "en")).toBe("romanized-or-other");
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", undefined)).toBe("romanized-or-other");
  });
  it("romanised Indian replies still wait", () => {
    expect(earlySpeechBlocker("ami bujhte parchi", "bn", "en", "bn")).toBe("romanized-or-other");
  });
  it("English is unchanged", () => {
    expect(earlySpeechBlocker("I hear you.", "en", "en", "en")).toBeNull();
  });
});
