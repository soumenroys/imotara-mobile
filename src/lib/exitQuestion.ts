// src/lib/exitQuestion.ts
// #191 (owner, 28 Nov 2026): ONE gentle question, once per device — "What would make Imotara more
// useful for you?" — on a goodbye or from the person's 4th message. Tap one choice; counted
// ANONYMOUSLY (funnel steps 31–37, no words, no identity).
// ⛔ MIRROR of imotaraapp/src/lib/imotara/exitQuestionStrings.ts — the 22 languages must stay the same
//    on both (exitQuestionAppLikeWeb.test.ts). Never after a crisis · never beside the check-in invite ·
//    never during hands-free voice (it needs a tap) · a card under a reply, never inside one.
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ExitChoice = "better_replies" | "voice" | "memory" | "checkin" | "other";
export const EXIT_CHOICES: readonly ExitChoice[] = ["better_replies", "voice", "memory", "checkin", "other"];

export type ExitStrings = { q: string; choices: Record<ExitChoice, string>; notNow: string; thanks: string };

export const EXIT_Q: Record<string, ExitStrings> = {
  en: { q: "One quick question: what would make Imotara more useful for you?", choices: { better_replies: "Replies that understand me better", voice: "Talking by voice", memory: "Remembering what I said", checkin: "A daily check-in", other: "Something else" }, notNow: "Not now", thanks: "Thank you — that helps." },
  hi: { q: "एक छोटा-सा सवाल: Imotara को तुम्हारे लिए और उपयोगी क्या बनाएगा?", choices: { better_replies: "जवाब जो मुझे बेहतर समझें", voice: "बोलकर बात करना", memory: "मेरी कही बातें याद रखना", checkin: "रोज़ का हालचाल", other: "कुछ और" }, notNow: "अभी नहीं", thanks: "धन्यवाद — इससे मदद मिलेगी।" },
  bn: { q: "একটা ছোট প্রশ্ন: Imotara-কে তোমার জন্য আরও কাজের কী করে তুলবে?", choices: { better_replies: "এমন উত্তর যা আমাকে আরও ভালো বোঝে", voice: "কথা বলে কথা বলা", memory: "আমার বলা কথা মনে রাখা", checkin: "রোজ একবার খোঁজ নেওয়া", other: "অন্য কিছু" }, notNow: "এখন নয়", thanks: "ধন্যবাদ — এতে সাহায্য হবে।" },
  mr: { q: "एक छोटा प्रश्न: Imotara तुमच्यासाठी अधिक उपयोगी कशामुळे होईल?", choices: { better_replies: "मला अधिक चांगलं समजणारी उत्तरं", voice: "बोलून संवाद", memory: "मी सांगितलेलं लक्षात ठेवणं", checkin: "रोजची विचारपूस", other: "काहीतरी वेगळं" }, notNow: "आत्ता नको", thanks: "धन्यवाद — याची मदत होईल." },
  ta: { q: "ஒரு சின்ன கேள்வி: Imotara உங்களுக்கு இன்னும் பயனுள்ளதாக இருக்க எது உதவும்?", choices: { better_replies: "என்னை இன்னும் நன்றாகப் புரிந்துகொள்ளும் பதில்கள்", voice: "பேசி உரையாடுவது", memory: "நான் சொன்னதை நினைவில் வைப்பது", checkin: "தினமும் ஒரு நலம் விசாரிப்பு", other: "வேறு ஏதாவது" }, notNow: "இப்போது வேண்டாம்", thanks: "நன்றி — இது உதவும்." },
  te: { q: "ఒక చిన్న ప్రశ్న: Imotara మీకు ఇంకా ఉపయోగకరంగా ఉండాలంటే ఏం కావాలి?", choices: { better_replies: "నన్ను ఇంకా బాగా అర్థం చేసుకునే సమాధానాలు", voice: "మాట్లాడి సంభాషించడం", memory: "నేను చెప్పినది గుర్తుంచుకోవడం", checkin: "రోజూ ఒకసారి యోగక్షేమాలు", other: "ఇంకేదైనా" }, notNow: "ఇప్పుడు వద్దు", thanks: "ధన్యవాదాలు — ఇది సహాయపడుతుంది." },
  gu: { q: "એક નાનો પ્રશ્ન: Imotaraને તમારા માટે વધુ ઉપયોગી શું બનાવશે?", choices: { better_replies: "મને વધુ સારી રીતે સમજે એવા જવાબ", voice: "બોલીને વાત કરવી", memory: "મેં કહેલું યાદ રાખવું", checkin: "રોજ એક વાર ખબરઅંતર", other: "બીજું કંઈક" }, notNow: "હમણાં નહીં", thanks: "આભાર — આનાથી મદદ મળશે." },
  kn: { q: "ಒಂದು ಸಣ್ಣ ಪ್ರಶ್ನೆ: Imotara ನಿಮಗೆ ಇನ್ನಷ್ಟು ಉಪಯುಕ್ತವಾಗಲು ಏನು ಬೇಕು?", choices: { better_replies: "ನನ್ನನ್ನು ಇನ್ನಷ್ಟು ಚೆನ್ನಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವ ಉತ್ತರಗಳು", voice: "ಮಾತನಾಡಿ ಸಂಭಾಷಿಸುವುದು", memory: "ನಾನು ಹೇಳಿದ್ದನ್ನು ನೆನಪಿಡುವುದು", checkin: "ದಿನಕ್ಕೊಮ್ಮೆ ಕ್ಷೇಮ ವಿಚಾರಣೆ", other: "ಬೇರೆ ಏನಾದರೂ" }, notNow: "ಈಗ ಬೇಡ", thanks: "ಧನ್ಯವಾದಗಳು — ಇದು ಸಹಾಯ ಮಾಡುತ್ತದೆ." },
  ml: { q: "ഒരു ചെറിയ ചോദ്യം: Imotara നിങ്ങൾക്ക് കൂടുതൽ ഉപകാരപ്പെടാൻ എന്താണ് വേണ്ടത്?", choices: { better_replies: "എന്നെ കൂടുതൽ നന്നായി മനസ്സിലാക്കുന്ന മറുപടികൾ", voice: "സംസാരിച്ച് സംവദിക്കുക", memory: "ഞാൻ പറഞ്ഞത് ഓർത്തുവയ്ക്കുക", checkin: "ദിവസവും ഒരു വിശേഷം ചോദിക്കൽ", other: "മറ്റെന്തെങ്കിലും" }, notNow: "ഇപ്പോൾ വേണ്ട", thanks: "നന്ദി — ഇത് സഹായിക്കും." },
  pa: { q: "ਇੱਕ ਛੋਟਾ ਸਵਾਲ: Imotara ਨੂੰ ਤੁਹਾਡੇ ਲਈ ਹੋਰ ਲਾਭਦਾਇਕ ਕੀ ਬਣਾਏਗਾ?", choices: { better_replies: "ਜਵਾਬ ਜੋ ਮੈਨੂੰ ਬਿਹਤਰ ਸਮਝਣ", voice: "ਬੋਲ ਕੇ ਗੱਲ ਕਰਨਾ", memory: "ਮੇਰੀਆਂ ਕਹੀਆਂ ਗੱਲਾਂ ਯਾਦ ਰੱਖਣਾ", checkin: "ਰੋਜ਼ ਇੱਕ ਵਾਰ ਹਾਲ-ਚਾਲ ਪੁੱਛਣਾ", other: "ਕੁਝ ਹੋਰ" }, notNow: "ਹੁਣ ਨਹੀਂ", thanks: "ਧੰਨਵਾਦ — ਇਸ ਨਾਲ ਮਦਦ ਮਿਲੇਗੀ।" },
  or: { q: "ଗୋଟିଏ ଛୋଟ ପ୍ରଶ୍ନ: Imotaraକୁ ତୁମ ପାଇଁ ଅଧିକ ଉପଯୋଗୀ କ'ଣ କରିବ?", choices: { better_replies: "ମୋତେ ଭଲ ଭାବେ ବୁଝୁଥିବା ଉତ୍ତର", voice: "କଥା କହି ଆଲୋଚନା", memory: "ମୁଁ କହିଥିବା କଥା ମନେ ରଖିବା", checkin: "ପ୍ରତିଦିନ ଥରେ ଖବର ବୁଝିବା", other: "ଆଉ କିଛି" }, notNow: "ଏବେ ନୁହେଁ", thanks: "ଧନ୍ୟବାଦ — ଏହା ସାହାଯ୍ୟ କରିବ।" },
  ur: { q: "ایک چھوٹا سا سوال: Imotara کو تمہارے لیے مزید مفید کیا بنائے گا؟", choices: { better_replies: "ایسے جواب جو مجھے بہتر سمجھیں", voice: "بول کر بات کرنا", memory: "میری کہی باتیں یاد رکھنا", checkin: "روزانہ حال احوال پوچھنا", other: "کچھ اور" }, notNow: "ابھی نہیں", thanks: "شکریہ — اس سے مدد ملے گی۔" },
  ar: { q: "سؤال سريع: ما الذي يجعل Imotara أكثر فائدة لك؟", choices: { better_replies: "ردود تفهمني بشكل أفضل", voice: "التحدث بالصوت", memory: "تذكّر ما قلته", checkin: "سؤال يومي عن حالي", other: "شيء آخر" }, notNow: "ليس الآن", thanks: "شكرًا — هذا يساعدنا." },
  ru: { q: "Один короткий вопрос: что сделало бы Imotara полезнее для вас?", choices: { better_replies: "Ответы, которые лучше меня понимают", voice: "Разговор голосом", memory: "Чтобы помнили, что я говорил(а)", checkin: "Ежедневный вопрос, как я", other: "Что-то другое" }, notNow: "Не сейчас", thanks: "Спасибо — это нам поможет." },
  zh: { q: "一个小问题：怎样能让 Imotara 对您更有用？", choices: { better_replies: "更懂我的回复", voice: "用语音交谈", memory: "记住我说过的话", checkin: "每天问候一次", other: "其他" }, notNow: "以后再说", thanks: "谢谢——这很有帮助。" },
  ja: { q: "ひとつだけ質問です：Imotara がもっと役に立つには、何があるといいですか？", choices: { better_replies: "もっと分かってくれる返事", voice: "声で話せること", memory: "話したことを覚えていること", checkin: "毎日の声かけ", other: "その他" }, notNow: "今はいい", thanks: "ありがとうございます。参考にします。" },
  es: { q: "Una pregunta rápida: ¿qué haría que Imotara te fuera más útil?", choices: { better_replies: "Respuestas que me entiendan mejor", voice: "Hablar por voz", memory: "Que recuerde lo que dije", checkin: "Un saludo diario", other: "Otra cosa" }, notNow: "Ahora no", thanks: "Gracias, nos ayuda mucho." },
  fr: { q: "Une petite question : qu'est-ce qui rendrait Imotara plus utile pour vous ?", choices: { better_replies: "Des réponses qui me comprennent mieux", voice: "Parler à voix haute", memory: "Se souvenir de ce que j'ai dit", checkin: "Un petit mot chaque jour", other: "Autre chose" }, notNow: "Pas maintenant", thanks: "Merci, cela nous aide." },
  de: { q: "Eine kurze Frage: Was würde Imotara für dich nützlicher machen?", choices: { better_replies: "Antworten, die mich besser verstehen", voice: "Per Stimme sprechen", memory: "Sich merken, was ich gesagt habe", checkin: "Ein täglicher Check-in", other: "Etwas anderes" }, notNow: "Nicht jetzt", thanks: "Danke, das hilft uns." },
  pt: { q: "Uma pergunta rápida: o que tornaria o Imotara mais útil para você?", choices: { better_replies: "Respostas que me entendam melhor", voice: "Conversar por voz", memory: "Lembrar do que eu disse", checkin: "Um oi todos os dias", other: "Outra coisa" }, notNow: "Agora não", thanks: "Obrigado, isso ajuda." },
  id: { q: "Satu pertanyaan singkat: apa yang membuat Imotara lebih berguna untukmu?", choices: { better_replies: "Balasan yang lebih memahamiku", voice: "Bicara lewat suara", memory: "Mengingat apa yang kukatakan", checkin: "Sapaan setiap hari", other: "Hal lain" }, notNow: "Nanti saja", thanks: "Terima kasih, ini membantu." },
  he: { q: "שאלה קצרה: מה יהפוך את Imotara לשימושי יותר עבורך?", choices: { better_replies: "תשובות שמבינות אותי טוב יותר", voice: "לדבר בקול", memory: "לזכור מה שאמרתי", checkin: "בדיקה יומית איך אני", other: "משהו אחר" }, notNow: "לא עכשיו", thanks: "תודה — זה עוזר לנו." },
};

export function getExitStrings(lang?: string | null): ExitStrings {
  const base = (lang ?? "").split(/[-_]/)[0].toLowerCase();
  return EXIT_Q[base] ?? EXIT_Q.en;
}


export const EXIT_Q_KEY = "imotara.exitQuestion.v1";

export async function exitQuestionSeen(): Promise<boolean> {
  try { return Boolean(await AsyncStorage.getItem(EXIT_Q_KEY)); } catch { return true; } // unknown ⇒ never
}
export async function markExitQuestionSeen(): Promise<void> {
  try { await AsyncStorage.setItem(EXIT_Q_KEY, new Date().toISOString().slice(0, 10)); } catch { /* best effort */ }
}

/** Once per device; only on a goodbye or from the 4th message; never after a crisis or beside another card. */
export function shouldAskExitQuestion(a: { seen: boolean; userMessageCount: number; saidGoodbye: boolean; crisisInThread: boolean; otherCardShowing: boolean }): boolean {
  if (a.seen || a.crisisInThread || a.otherCardShowing) return false;
  return a.saidGoodbye || a.userMessageCount >= 4;
}

/**
 * A goodbye in the person's own words — WHOLE words / phrases only (unlike the substring check in
 * /api/chat-reply, #199, where "gn" matched "sign" and "ignore"). Only decides when to show this card.
 */
const GOODBYE_LATIN = /\b(bye|goodbye|good night|gotta go|talk (to you )?later|see you|ttyl|signing off|alvida|shubh ratri|shubho ratri|phir milenge|kal milte|hasta luego|buenas noches|nos vemos|bonne nuit|à bientôt|a bientot|gute nacht|tschüss|tschuss|boa noite|até logo|ate logo|sampai jumpa|selamat malam|do svidaniya)\b/i;
const GOODBYE_NATIVE = /(शुभ रात्रि|अलविदा|फिर मिलेंगे|শুভ রাত্রি|শুভরাত্রি|বিদায়|পরে কথা হবে|শুভ রাত্রী|शुभ रात्री|परत भेटू|இனிய இரவு|போய் வருகிறேன்|శుభ రాత్రి|మళ్ళీ కలుద్దాం|શુભ રાત્રિ|ಶುಭ ರಾತ್ರಿ|ಮತ್ತೆ ಸಿಗೋಣ|ശുഭ രാത്രി|വീണ്ടും കാണാം|ਸ਼ੁਭ ਰਾਤ|ਅਲਵਿਦਾ|ଶୁଭ ରାତ୍ରି|خدا حافظ|خداحافظ|اللہ حافظ|شب بخیر|مع السلامة|تصبح على خير|إلى اللقاء|再见|晚安|回头见|またね|おやすみ|さようなら|до свидания|спокойной ночи|להתראות|לילה טוב)/;

export function isGoodbye(text: string): boolean {
  const t = (text ?? "").trim();
  if (!t || t.length > 160) return false; // a long message that mentions "bye" is a story, not a goodbye
  return GOODBYE_LATIN.test(t) || GOODBYE_NATIVE.test(t);
}
