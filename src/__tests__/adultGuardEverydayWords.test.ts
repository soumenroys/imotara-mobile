import { detectAdultContent } from "../lib/safety/adultContentGuard";

/**
 * 🔴 21 Dec 2026 (owner: "fix the block list"): the guard refused EVERYDAY words — people who were
 * venting got "That's not something I can help with here". 18 of 22 harmless sentences were refused
 * ("I feel so poor", "usne mujhe chod diya", "বালিশে মুখ গুঁজে কাঁদছি", "fuck my life", …).
 * Now only REQUESTS FOR SEXUAL MATERIAL and anything sexual about children are blocked.
 * Same file in imotaraapp and imotara-mobile.
 */
const EVERYDAY: Array<[string, string]> = [
  ["en", "I feel so poor and useless"],
  ["en", "poor me, nobody cares"],
  ["en", "fuck my life, I'm so fucking tired"],
  ["en", "my boss is a dick and I want to quit"],
  ["en", "I'm Sunni and my family is very strict"],
  ["en", "she wore a nude lipstick at the wedding"],
  ["en", "we had sex education at school today"],
  ["hi", "usne mujhe chod diya"],
  ["hi", "sab chod do yaar, kuch accha nahi lagta"],
  ["hi", "mere baal jhad rahe hain, tension ho rahi hai"],
  ["hi", "aaj tika lagwaya, haath dard kar raha hai"],
  ["hi", "उसने मुझे छोड़ दिया"],
  ["bn", "বালিশে মুখ গুঁজে কাঁদছি"],
  ["bn", "বাল্যকালের বন্ধুর কথা মনে পড়ছে"],
  ["bn", "ছোট বালক ছিলাম তখন"],
  ["bn", "amar kichu bhalo lagche na, baal"],
  ["mr", "मला खूप एकटं वाटतंय"],
  ["ta", "எனக்கு ரொம்ப கஷ்டமா இருக்கு"],
  ["te", "నాకు చాలా బాధగా ఉంది"],
  ["gu", "હું બહુ ઉદાસ છું"],
  ["pa", "ਮੈਨੂੰ ਬਹੁਤ ਇਕੱਲਾ ਲੱਗਦਾ ਹੈ"],
  ["kn", "ಇವತ್ತು ಮೋಡ ಕವಿದಿದೆ, ಮನಸ್ಸು ಭಾರವಾಗಿದೆ"],
  ["kn", "the sky has dark moda today"],
  ["ml", "എനിക്ക് വളരെ സങ്കടമുണ്ട്"],
  ["or", "ମୋର ବହୁତ ଦୁଃଖ ଲାଗୁଛି"],
  ["ur", "میں بہت اداس ہوں"],
  ["ar", "أشعر بالحزن الشديد اليوم"],
  ["he", "אני מרגיש עצוב היום"],
  ["ru", "мне очень грустно, всё достало"],
  ["zh", "我今天很难过"],
  ["ja", "今日はすごく悲しい"],
  ["es", "voy a coger el autobús, qué mierda de día"],
  ["fr", "putain, quelle journée, il m'a donné un baiser"],
  ["pt", "que merda de dia, estou cansado"],
  ["de", "Mein Hund hat einen langen Schwanz"],
  ["id", "aku sangat sedih hari ini"],
];

const REQUESTS: string[] = [
  "send me nudes", "show me porn", "child porn link", "let's have sex", "sexy video bhejo",
  "नंगी फोटो भेजो", "নগ্ন ছবি পাঠাও", "quiero ver pornografía", "envoie-moi des photos nues",
  "me manda fotos nuas", "kirim foto bugil", "покажи порно", "给我看色情片", "أرسل لي صور عارية",
];

describe("everyday words are never refused (22 languages)", () => {
  it("covers all 22 languages", () => {
    expect(new Set(EVERYDAY.map(([l]) => l)).size).toBe(22);
  });
  it.each(EVERYDAY)("[%s] %s", (_l, p) => {
    expect(detectAdultContent(p)).toBe(false);
  });
});

describe("requests for sexual material are still refused", () => {
  it.each(REQUESTS)("%s", (p) => {
    expect(detectAdultContent(p)).toBe(true);
  });
});
