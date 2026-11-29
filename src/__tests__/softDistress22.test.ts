// #222 (owner, 29 Nov 2026: "add it to the app's 1.7.8"): the app's gentle crisis card (tier 1) fired for
// English + a short Indic list only — the same gap the website had. Same sentences as the web test.
import fs from "fs";
import path from "path";
import { isSoftDistress22, SOFT_DISTRESS_LANGS } from "../lib/safety/softDistress22";

const POS: Record<string, string[]> = {
  en: ["Everything feels too heavy, I can't cope anymore", "I feel so lonely tonight", "I can’t bear it anymore"],
  hi: ["मुझे बहुत अकेलापन लग रहा है, मैं अब और नहीं सह सकता", "आज बहुत अकेला महसूस हो रहा है"],
  mr: ["मला खूप एकटं वाटतंय, मी आता सहन करू शकत नाही"], bn: ["আমার খুব একা লাগছে, আর পারছি না"],
  pa: ["ਮੈਨੂੰ ਬਹੁਤ ਇਕੱਲਾ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ, ਹੁਣ ਹੋਰ ਨਹੀਂ ਸਹਿ ਸਕਦਾ"], gu: ["મને ખૂબ એકલું લાગે છે, હવે સહન નથી થતું"],
  or: ["ମୋତେ ବହୁତ ଏକୁଟିଆ ଲାଗୁଛି, ଆଉ ସହି ପାରୁନି"], ta: ["எனக்கு ரொம்ப தனிமையா இருக்கு, இனி தாங்க முடியல"],
  te: ["నాకు చాలా ఒంటరిగా ఉంది, ఇక భరించలేను"], kn: ["ನನಗೆ ತುಂಬಾ ಒಂಟಿಯಾಗಿದೆ, ಇನ್ನು ಸಹಿಸಲಾಗುತ್ತಿಲ್ಲ"],
  ml: ["എനിക്ക് വളരെ ഒറ്റപ്പെടൽ തോന്നുന്നു, ഇനി സഹിക്കാൻ വയ്യ"],
  ur: ["مجھے بہت اکیلا محسوس ہو رہا ہے، اب اور برداشت نہیں ہوتا", "میں بہت ناامید ہوں"],
  ar: ["أشعر بالوحدة الشديدة، لم أعد أحتمل", "أنا وحيد جداً", "فقدت الأمل في كل شيء"],
  he: ["אני מרגיש בודד מאוד, אני לא יכול יותר", "אני מרגישה חסרת תקווה"],
  ja: ["とても孤独で、もう耐えられない", "もう限界です"], zh: ["我觉得很孤独，再也受不了了", "我真的撑不下去了", "感觉没有希望了"],
  ru: ["Мне очень одиноко, я больше не могу", "Я чувствую себя никчёмной", "Я никому не нужна"],
  es: ["Me siento muy solo, ya no puedo más", "Estoy sola y sin esperanza", "Me siento desesperanzada"],
  fr: ["Je me sens très seul, je n’en peux plus", "Je suis désespérée", "Je me sens seule ce soir"],
  de: ["Ich fühle mich so allein, ich kann nicht mehr", "Alles ist sinnlos", "Ich kann einfach nicht mehr."],
  pt: ["Eu me sinto muito sozinho, não aguento mais", "Estou sem esperança", "Me sinto sozinha"],
  id: ["Aku merasa sangat kesepian, aku tidak kuat lagi", "Aku putus asa"],
};

const NEG = [
  "Solo quiero hablar contigo", "Es el único camino", "No puedo ir mañana", "Estoy soltero y feliz", "No puedo más que esperar",
  "C'est le seul film que j'aime", "Je suis seulement fatigué du trajet", "Je ne peux pas venir",
  "Ich kann nicht mehr warten, ich freue mich so!", "Ich bin allein zu Hause und lese", "Estou sozinho em casa vendo um filme? Não, com amigos",
  "Aku sendiri yang membuatnya", "Aku tidak akan menyerah", "Aku tidak kuat lagi angkat kotak ini", "Мне нужно больше времени",
  "我今天很开心", "这个价格没有希望降了吗", "今日はいい天気ですね", "この宿題、ちょっと難しい", "היום היה יום טוב", "אין לי זמן עכשיו",
  "לא יכול יותר לחכות למסיבה", "لا أملك سيارة", "أنا سعيد اليوم", "یہ ڈرامہ بہت اچھا ہے", "آج موسم اچھا ہے", "ଆଜି ଭଲ ଦିନ",
  "आज मौसम अच्छा है", "आज छान दिवस होता", "ਅੱਜ ਦਿਨ ਚੰਗਾ ਸੀ", "આજે સરસ દિવસ છે", "ഇന്ന് നല്ല ദിവസമായിരുന്നു", "இன்று நல்ல நாள்",
  "ఈ రోజు బాగుంది", "ಇಂದು ಒಳ್ಳೆಯ ದಿನ", "আজ দিনটা ভালো ছিল", "Hello, how are you?", "Thank you so much", "", "Hoy fue un buen día",
  "Hoje foi um bom dia", "I am a Lonely Planet fan, booking a trip!",
];

describe("#222 (app) the gentle card fires in all 22 languages", () => {
  it("every language has examples here", () => {
    expect(Object.keys(POS).length).toBe(22);
    for (const l of SOFT_DISTRESS_LANGS) expect(Object.keys(POS)).toContain(l);
  });
  it.each(Object.entries(POS).flatMap(([l, ts]) => ts.map((t) => [l, t])))("%s: %s", (_l, t) => {
    expect(isSoftDistress22(t)).toBe(true);
  });
});

describe("#222 (app) ordinary sentences — including the tricky words — do NOT", () => {
  it.each(NEG)("%s", (t) => expect(isSoftDistress22(t)).toBe(false));
});

describe("#222 (app) wiring", () => {
  const SRC = fs.readFileSync(path.join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
  it("detectMobileCrisisTier asks isSoftDistress22 for tier 1 — the ONE function every card / gate uses", () => {
    const i = SRC.indexOf("function detectMobileCrisisTier(");
    const body = SRC.slice(i, SRC.indexOf("\n}\n", i));
    expect(body).toContain("isSoftDistress22(text)");
    expect(body.indexOf("isCrisisTier2(text)")).toBeLessThan(body.indexOf("isSoftDistress22(text)")); // danger first
  });
  it("same list as the website (checked when the web checkout is next to this one)", () => {
    const web = path.join(__dirname, "../../../imotaraapp/src/lib/safety/softDistress22.ts");
    if (!fs.existsSync(web)) return; // CI has only this repo
    const strip = (s: string) => s.split("\n").slice(1).join("\n").replace('"@/lib/emotion/keywordMaps"', '"../emotion/keywordMaps"');
    expect(strip(fs.readFileSync(path.join(__dirname, "../lib/safety/softDistress22.ts"), "utf8"))).toBe(strip(fs.readFileSync(web, "utf8")));
  });
});
