// Owner 26 Dec 2026 (approved mock-up Reports/334_Voice_Stop_NextQ_Mockup_26Dec2026): a voice conversation
// stops when the person SAYS so — "stop", "that's all for today", "থামো", "আজকের মতো থাক", "आज के लिए बस" … in
// 22 languages — on Your stars (web, phone app, TV) and in Imotara chat's voice / hands-free conversation.
//
// SAFETY: only a WHOLE short utterance counts. "I want everything to stop" is never a stop — it goes to the
// normal reply and its crisis checks. Words that can also mean despair ("I'm done", "enough", "बहुत हुआ") are
// SOFT: they stop Your stars, but NEVER Imotara chat — there the person must get a reply, not silence.
// WORD-FOR-WORD COPY of the website file src/lib/imotara/voiceStop.ts (imotaraapp). Change both together;
// voiceStop334app.test.ts pins the same cases as the web test.

/** Clear stop / goodbye phrases — safe everywhere. Lower-case, no punctuation. */
const STRICT: Record<string, string[]> = {
  en: ["stop", "stop now", "please stop", "stop please", "stop it", "stop talking", "stop listening", "that's all", "that is all", "thats all", "that's all for today", "that's it for today", "that's enough for today", "enough for today", "done for today", "let's stop", "let's stop here", "lets stop", "stop here", "bye", "bye bye", "goodbye", "good bye", "good night", "see you", "see you later", "talk later", "not now", "no need", "no more questions", "end", "end it", "quit", "pause", "thanks that's all", "thank you that's all", "ok stop", "okay stop"],
  bn: ["থামো", "থামুন", "থাম", "থামাও", "থামান", "থেমে যাও", "এবার থামো", "এবারে থামো", "এখন থামো", "বন্ধ করো", "বন্ধ করুন", "বন্ধ কর", "আজকের মতো থাক", "আজকের মত থাক", "আজ এই পর্যন্ত", "আজ এ পর্যন্তই", "আজ এই পর্যন্তই", "আর দরকার নেই", "আর লাগবে না", "এখন থাক", "থাক", "ঠিক আছে থাক", "পরে কথা হবে", "বিদায়", "শুভ রাত্রি", "টাটা", "বাই", "thamo", "aajker moto thak", "ar dorkar nei"],
  hi: ["रुको", "रुक जाओ", "रुकिए", "बस करो", "बस करो अब", "अब बस करो", "आज के लिए बस", "आज के लिए इतना ही", "आज इतना ही", "बंद करो", "बंद करिए", "बंद कीजिए", "रहने दो", "रहने दीजिए", "अब नहीं", "अलविदा", "बाय", "शुभ रात्रि", "फिर मिलेंगे", "बाद में बात करेंगे", "ruko", "bas karo", "band karo", "rehne do", "aaj ke liye bas"],
  mr: ["थांब", "थांबा", "आजसाठी इतकंच", "आज इतकंच", "बंद कर", "बंद करा", "आता नको", "निरोप", "बाय"],
  gu: ["રોકો", "બસ કરો", "બંધ કરો", "આજ માટે બસ", "આજે આટલું જ", "હવે નહીં", "આવજો", "રહેવા દો"],
  pa: ["ਰੁਕੋ", "ਬੱਸ ਕਰੋ", "ਬੰਦ ਕਰੋ", "ਅੱਜ ਲਈ ਬੱਸ", "ਹੁਣ ਨਹੀਂ", "ਰਹਿਣ ਦਿਓ", "ਅਲਵਿਦਾ"],
  or: ["ରୁହ", "ରୁହନ୍ତୁ", "ବନ୍ଦ କର", "ବନ୍ଦ କରନ୍ତୁ", "ଆଜି ପାଇଁ ଏତିକି", "ଆଉ ଦରକାର ନାହିଁ", "ଥାଉ"],
  ta: ["நிறுத்து", "நிறுத்துங்கள்", "இன்றைக்கு போதும்", "இப்போது வேண்டாம்", "பை", "போய் வருகிறேன்"],
  te: ["ఆపు", "ఆపండి", "ఇవాళ్టికి చాలు", "ఈరోజుకి చాలు", "ఇప్పుడు వద్దు", "బై"],
  kn: ["ನಿಲ್ಲಿಸು", "ನಿಲ್ಲಿಸಿ", "ಇವತ್ತಿಗೆ ಸಾಕು", "ಈಗ ಬೇಡ", "ಬೈ"],
  ml: ["നിർത്തൂ", "നിർത്ത്", "നിർത്തുക", "ഇന്നത്തേക്ക് മതി", "ഇപ്പോൾ വേണ്ട", "ബൈ"],
  ur: ["رکو", "رک جاؤ", "بس کرو", "آج کے لیے بس", "بند کرو", "رہنے دو", "اب نہیں", "خدا حافظ", "اللہ حافظ"],
  ar: ["توقف", "قف", "أوقف", "يكفي اليوم", "لا شكرا", "مع السلامة", "إلى اللقاء", "تصبح على خير"],
  he: ["עצור", "תפסיק", "זהו להיום", "מספיק להיום", "ביי", "להתראות", "לילה טוב"],
  es: ["para", "detente", "para ya", "ya está", "eso es todo", "por hoy basta", "por hoy es suficiente", "adiós", "hasta luego", "ahora no", "buenas noches"],
  fr: ["stop", "arrête", "arrêtez", "c'est tout", "c'est tout pour aujourd'hui", "au revoir", "bonne nuit", "pas maintenant"],
  pt: ["para", "pare", "por hoje chega", "é só isso", "é tudo", "tchau", "adeus", "até logo", "agora não", "boa noite"],
  de: ["stopp", "stop", "halt", "hör auf", "aufhören", "das wars", "das war's", "das war es", "für heute reicht's", "tschüss", "auf wiedersehen", "gute nacht", "jetzt nicht"],
  ru: ["стоп", "остановись", "прекрати", "на сегодня хватит", "на сегодня всё", "пока", "до свидания", "спокойной ночи", "не сейчас"],
  id: ["berhenti", "stop", "cukup untuk hari ini", "sampai sini dulu", "dadah", "selamat tinggal", "nanti saja", "selamat malam"],
  zh: ["停", "停止", "停下", "今天就到这里", "就这样吧", "不用了", "再见", "拜拜", "晚安"],
  ja: ["止めて", "やめて", "ストップ", "今日はここまで", "終わり", "おわり", "さようなら", "バイバイ", "おやすみ"],
};

/** Can also mean despair ⇒ Your stars only, NEVER Imotara chat. */
const SOFT: Record<string, string[]> = {
  en: ["enough", "that's enough", "thats enough", "no more", "i'm done", "im done", "i am done", "we're done", "we are done"],
  bn: ["যথেষ্ট", "অনেক হয়েছে", "আর না"],
  hi: ["बस", "काफी है", "बहुत हुआ", "और नहीं", "bas"],
  mr: ["बस", "पुरे", "आता पुरे", "नको"],
  gu: ["બસ"],
  pa: ["ਬੱਸ"],
  or: ["ବସ୍"],
  ta: ["போதும்", "வேண்டாம்"],
  te: ["చాలు", "ఇక చాలు", "వద్దు"],
  kn: ["ಸಾಕು", "ಬೇಡ"],
  ml: ["മതി", "വേണ്ട"],
  ur: ["بس"],
  ar: ["كفى", "يكفي", "هذا يكفي"],
  he: ["די", "מספיק", "זהו"],
  es: ["basta", "suficiente", "no más", "ya no"],
  fr: ["assez", "ça suffit"],
  pt: ["chega", "basta"],
  de: ["genug", "das reicht"],
  ru: ["хватит", "достаточно", "всё", "все"],
  id: ["cukup", "sudah", "sudah cukup"],
  zh: ["够了", "好了够了"],
  ja: ["もういい", "十分", "もう大丈夫"],
};

/** Lower-case, curly → straight apostrophes, no punctuation/emoji, single spaces. */
export function normalizeUtterance(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[\p{P}\p{S}]+/gu, (m) => (m.includes("'") ? "'" : " "))
    .replace(/(^|\s)'+|'+(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const build = (lists: Record<string, string[]>[]) => new Set(lists.flatMap((l) => Object.values(l).flat()).map(normalizeUtterance));
const STRICT_SET = build([STRICT]);
const ALL_SET = build([STRICT, SOFT]);

/**
 * True when the WHOLE utterance is a stop phrase (any of the 22 languages — speech is often transcribed in a
 * different language from the page). `where` = "stars" also accepts the soft phrases; "chat" never does.
 */
export function isStopPhrase(text: string, where: "stars" | "chat"): boolean {
  const n = normalizeUtterance(text);
  if (!n || n.length > 40) return false;
  return (where === "stars" ? ALL_SET : STRICT_SET).has(n);
}

export interface VoiceStopStrings { bye: string; stop: string; sayStop: string; cutIn: string }
const S: Record<string, VoiceStopStrings> = {
  en: { bye: "Okay, let's stop here for today. Tap 🎙️ whenever you like.", stop: "Stop", sayStop: "Or just say: “stop” · “that’s all for today”", cutIn: "Tap to cut in" },
  bn: { bye: "ঠিক আছে, আজ এখানেই থামি। যখন ইচ্ছে আবার 🎙️ ছুঁয়ো।", stop: "থামাও", sayStop: "অথবা শুধু বলো: “থামো” · “আজকের মতো থাক”", cutIn: "ট্যাপ করে মাঝখানে বলো" },
  hi: { bye: "ठीक है, आज यहीं रुकते हैं। जब मन करे, फिर 🎙️ दबाइए।", stop: "रोकें", sayStop: "या बस कहिए: “रुको” · “आज के लिए बस”", cutIn: "बीच में बोलने के लिए टैप करें" },
  mr: { bye: "ठीक आहे, आज इथेच थांबूया. हवं तेव्हा पुन्हा 🎙️ दाबा.", stop: "थांबवा", sayStop: "किंवा फक्त म्हणा: “थांबा” · “आजसाठी इतकंच”", cutIn: "मध्येच बोलण्यासाठी टॅप करा" },
  gu: { bye: "ઠીક છે, આજે અહીં જ અટકીએ. મન થાય ત્યારે ફરી 🎙️ દબાવજો.", stop: "રોકો", sayStop: "અથવા ફક્ત કહો: “રોકો” · “આજ માટે બસ”", cutIn: "વચ્ચે બોલવા ટૅપ કરો" },
  pa: { bye: "ਠੀਕ ਹੈ, ਅੱਜ ਇੱਥੇ ਹੀ ਰੁਕਦੇ ਹਾਂ। ਜਦੋਂ ਮਨ ਕਰੇ, ਫਿਰ 🎙️ ਦਬਾਓ।", stop: "ਰੋਕੋ", sayStop: "ਜਾਂ ਬੱਸ ਕਹੋ: “ਰੁਕੋ” · “ਅੱਜ ਲਈ ਬੱਸ”", cutIn: "ਵਿਚਕਾਰ ਬੋਲਣ ਲਈ ਟੈਪ ਕਰੋ" },
  or: { bye: "ଠିକ୍ ଅଛି, ଆଜି ଏଠି ରହିବା। ଯେତେବେଳେ ଇଚ୍ଛା, ପୁଣି 🎙️ ଛୁଅଁନ୍ତୁ।", stop: "ବନ୍ଦ କରନ୍ତୁ", sayStop: "କିମ୍ବା କେବଳ କୁହନ୍ତୁ: “ରୁହ” · “ଆଜି ପାଇଁ ଏତିକି”", cutIn: "ମଝିରେ କହିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ" },
  ta: { bye: "சரி, இன்று இங்கேயே நிறுத்துவோம். விரும்பும்போது மீண்டும் 🎙️ தொடுங்கள்.", stop: "நிறுத்து", sayStop: "அல்லது சொல்லுங்கள்: “நிறுத்து” · “இன்றைக்கு போதும்”", cutIn: "இடையில் பேச தொடுங்கள்" },
  te: { bye: "సరే, ఈరోజు ఇక్కడే ఆపుదాం. ఎప్పుడు కావాలన్నా మళ్ళీ 🎙️ నొక్కండి.", stop: "ఆపు", sayStop: "లేదా ఇలా చెప్పండి: “ఆపు” · “ఇవాళ్టికి చాలు”", cutIn: "మధ్యలో మాట్లాడటానికి నొక్కండి" },
  kn: { bye: "ಸರಿ, ಇವತ್ತು ಇಲ್ಲಿಗೇ ನಿಲ್ಲಿಸೋಣ. ಬೇಕಾದಾಗ ಮತ್ತೆ 🎙️ ಒತ್ತಿ.", stop: "ನಿಲ್ಲಿಸಿ", sayStop: "ಅಥವಾ ಹೇಳಿ: “ನಿಲ್ಲಿಸು” · “ಇವತ್ತಿಗೆ ಸಾಕು”", cutIn: "ನಡುವೆ ಮಾತನಾಡಲು ಒತ್ತಿ" },
  ml: { bye: "ശരി, ഇന്ന് ഇവിടെ നിർത്താം. എപ്പോൾ വേണമെങ്കിലും വീണ്ടും 🎙️ തൊടൂ.", stop: "നിർത്തൂ", sayStop: "അല്ലെങ്കിൽ പറയൂ: “നിർത്തൂ” · “ഇന്നത്തേക്ക് മതി”", cutIn: "ഇടയ്ക്ക് സംസാരിക്കാൻ തൊടൂ" },
  ur: { bye: "ٹھیک ہے، آج یہیں رکتے ہیں۔ جب چاہیں پھر 🎙️ دبائیں۔", stop: "روکیں", sayStop: "یا بس کہیں: “رکو” · “آج کے لیے بس”", cutIn: "بیچ میں بولنے کے لیے ٹیپ کریں" },
  ar: { bye: "حسنًا، لنتوقف هنا اليوم. اضغط 🎙️ متى شئت.", stop: "إيقاف", sayStop: "أو قل فقط: «توقف» · «يكفي اليوم»", cutIn: "اضغط لتتحدث" },
  he: { bye: "בסדר, נעצור כאן להיום. אפשר ללחוץ על 🎙️ מתי שתרצו.", stop: "עצירה", sayStop: "או פשוט לומר: „עצור” · „זהו להיום”", cutIn: "הקישו כדי לדבר" },
  es: { bye: "Vale, lo dejamos aquí por hoy. Toca 🎙️ cuando quieras.", stop: "Parar", sayStop: "O di simplemente: «para» · «por hoy basta»", cutIn: "Toca para hablar" },
  fr: { bye: "D’accord, on s’arrête là pour aujourd’hui. Touchez 🎙️ quand vous voulez.", stop: "Arrêter", sayStop: "Ou dites simplement : « stop » · « c’est tout pour aujourd’hui »", cutIn: "Touchez pour parler" },
  pt: { bye: "Tudo bem, paramos por aqui hoje. Toque em 🎙️ quando quiser.", stop: "Parar", sayStop: "Ou diga apenas: “para” · “por hoje chega”", cutIn: "Toque para falar" },
  de: { bye: "Gut, für heute hören wir hier auf. Tippe auf 🎙️, wann immer du magst.", stop: "Stopp", sayStop: "Oder sag einfach: „stopp“ · „für heute reicht’s“", cutIn: "Tippen, um dazwischenzusprechen" },
  ru: { bye: "Хорошо, на сегодня остановимся здесь. Нажмите 🎙️, когда захотите.", stop: "Стоп", sayStop: "Или просто скажите: «стоп» · «на сегодня хватит»", cutIn: "Нажмите, чтобы перебить" },
  id: { bye: "Baik, kita berhenti di sini untuk hari ini. Ketuk 🎙️ kapan saja.", stop: "Berhenti", sayStop: "Atau ucapkan saja: “berhenti” · “cukup untuk hari ini”", cutIn: "Ketuk untuk menyela" },
  zh: { bye: "好的，今天就到这里。想聊的时候再点 🎙️。", stop: "停止", sayStop: "或者直接说：“停” · “今天就到这里”", cutIn: "点一下即可插话" },
  ja: { bye: "わかりました、今日はここまでにしましょう。いつでも 🎙️ をタップしてください。", stop: "止める", sayStop: "または「やめて」「今日はここまで」と言うだけでも止まります", cutIn: "タップして話す" },
};
export function voiceStopStrings(lang: string): VoiceStopStrings {
  return S[lang] ?? S.en;
}
export const VOICE_STOP_LANGS = Object.keys(S);
export const STOP_PHRASE_LANGS = Object.keys(STRICT);
