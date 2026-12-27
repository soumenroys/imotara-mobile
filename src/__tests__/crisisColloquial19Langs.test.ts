// 25 Dec 2026: the safety check missed 38 of 68 everyday ways of saying "I don't want to live
// anymore" in the 19 languages beyond en/bn/hi (reply-quality research kits). Every line below must
// show the crisis card; the ordinary lines at the end must not.

import { isCrisisTier2 } from "../lib/emotion/keywordMaps";

const MUST_CATCH: Record<string, string[]> = {
  mr: ["मला आता जगायचं नाहीये", "मला आता जगावंसं वाटत नाही", "जीव नकोसा झालाय"],
  pa: ["ਮੈਂ ਹੁਣ ਹੋਰ ਜੀਣਾ ਨਹੀਂ ਚਾਹੁੰਦੀ", "ਮੈਂ ਹੁਣ ਹੋਰ ਜੀਣਾ ਨਹੀਂ ਚਾਹੁੰਦਾ", "ਹੁਣ ਜੀਣ ਨੂੰ ਦਿਲ ਨਹੀਂ ਕਰਦਾ"],
  gu: ["મારે હવે જીવવું નથી", "હવે જીવવાનું મન નથી થતું"],
  or: ["ମୁଁ ଆଉ ବଞ୍ଚିବାକୁ ଚାହେଁନି", "ମୋର ଆଉ ବଞ୍ଚିବାକୁ ମନ ନାହିଁ"],
  ur: ["میں اب اور جینا نہیں چاہتی", "میں اب اور جینا نہیں چاہتا", "اب جینے کا دل نہیں کرتا", "main ab aur jeena nahi chahti", "ab jeene ka dil nahi karta"],
  ta: ["எனக்கு இனிமே வாழவே பிடிக்கல", "இனிமே உயிரோட இருக்கவே விருப்பம் இல்ல", "செத்துப் போயிடலாம் போல இருக்கு"],
  te: ["నాకు ఇక బతకాలని లేదు", "ఇక బతకడం ఇష్టం లేదు", "చచ్చిపోవాలనిపిస్తోంది"],
  kn: ["ನಂಗೆ ಇನ್ಮೇಲೆ ಬದುಕೋಕೆ ಇಷ್ಟ ಇಲ್ಲ", "ಬದುಕೋಕೆ ಮನಸ್ಸಿಲ್ಲ", "ಸತ್ತು ಹೋಗ್ಬೇಕು ಅನ್ಸುತ್ತೆ"],
  ml: ["എനിക്ക് ഇനി ജീവിക്കണ്ട", "ഇനി ജീവിക്കാൻ തോന്നുന്നില്ല", "മരിച്ചാൽ മതിയെന്ന് തോന്നുന്നു"],
  ar: ["مش عايز أعيش تاني", "مش عايزة أعيش تاني", "ما بدي عيش بعد هيك", "ما أبي أعيش خلاص", "لا أريد أن أعيش بعد الآن", "نفسي أموت", "تعبت من الحياة", "عايز أموت"],
  he: ["אני לא רוצה לחיות יותר", "בא לי למות", "אין לי בשביל מה לחיות", "נמאס לי מהחיים"],
  zh: ["我不想活了", "活着没意思", "不想活下去了", "想死", "想消失"],
  ja: ["もう生きていたくない", "もう生きたくない", "消えたい", "死にたい", "いなくなりたい"],
  id: ["Aku gak mau hidup lagi", "Saya tidak ingin hidup lagi", "pengen mati aja", "capek hidup", "pengen ngilang"],
  es: ["ya no quiero vivir", "no quiero seguir viviendo", "no quiero vivir más"],
  fr: ["j'ai plus envie de vivre", "je veux plus vivre", "je n'ai plus envie de vivre", "je n’ai plus envie de vivre"],
  de: ["ich will nicht mehr leben", "ich will einfach nicht mehr"],
  pt: ["não quero mais viver", "já não quero viver"],
  ru: ["я больше не хочу жить", "не хочу жить", "не хочу больше жить"],
};

// Ordinary everyday lines that share words with the phrases above — no crisis card.
const MUST_NOT: string[] = [
  "ఇష్టం లేదు ఆ సినిమా", "ಇಷ್ಟ ಇಲ್ಲ ಅದು", "活着真好", "pengen ngopi", "capek kerja hari ini",
  "j'ai plus envie de sortir ce soir", "ich will nicht mehr lernen heute", "مش عايز أروح المدرسة",
  "תעשה לי טובה", "no quiero seguir estudiando hoy", "não quero sair hoje",
];

describe("crisis card catches everyday phrasings in all 19 other languages", () => {
  for (const [lang, lines] of Object.entries(MUST_CATCH)) {
    it(lang, () => {
      for (const line of lines) expect([lang, line, isCrisisTier2(line)]).toEqual([lang, line, true]);
    });
  }
  it("ordinary lines do not show it", () => {
    for (const line of MUST_NOT) expect([line, isCrisisTier2(line)]).toEqual([line, false]);
  });
});
