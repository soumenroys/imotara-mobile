// src/lib/welcome/composerStrings.ts
// The chat text box in the person's language (owner, 18 Dec 2026: "টেক্সট বক্সের প্লেসহোল্ডারটা ২২টা ভাষায় করো").
// ⚠️ Same file in the web repo (src/lib/imotara/composerStrings.ts) — keep them identical.
// English stays exactly as before; other languages get their own words.

export type ComposerStrings = {
  /** The empty box. */
  placeholder: string;
  /** The empty box before the very first message: an example of how to start. */
  tryExample: string;
  /** While the microphone records — {s} = seconds so far. */
  recording: string;
  /** While the voice becomes text. */
  transcribing: string;
  /** Screen-reader name of the box. */
  a11yLabel: string;
  /** First-time line under the box (app) — {name} = the companion's name. */
  justTalk: string;
};

export const COMPOSER_STRINGS: Record<string, ComposerStrings> = {
  en: {
    placeholder: "Type something you feel…",
    tryExample: "Try: 'I've been feeling anxious about work lately'",
    recording: "Recording… {s}s",
    transcribing: "Transcribing voice…",
    a11yLabel: "Type your message",
    justTalk: "Just talk — {name} listens without judgment.",
  },
  hi: {
    placeholder: "आप जो महसूस कर रहे हैं, लिखिए…",
    tryExample: "जैसे: 'आजकल काम को लेकर बेचैनी हो रही है'",
    recording: "रिकॉर्ड हो रहा है… {s} सेकंड",
    transcribing: "आवाज़ को लिखा जा रहा है…",
    a11yLabel: "अपना संदेश लिखें",
    justTalk: "बेझिझक कहिए — {name} के साथ यहाँ कोई परख नहीं।",
  },
  bn: {
    placeholder: "মনে যা আসছে, লেখো…",
    tryExample: "যেমন: 'ইদানীং কাজ নিয়ে খুব দুশ্চিন্তা হচ্ছে'",
    recording: "রেকর্ড হচ্ছে… {s} সেকেন্ড",
    transcribing: "কথাগুলো লেখায় বদলানো হচ্ছে…",
    a11yLabel: "তোমার কথা লেখো",
    justTalk: "শুধু বলো — {name} কোনো বিচার না করে শোনে।",
  },
  mr: {
    placeholder: "मनात जे आहे ते लिहा…",
    tryExample: "उदा.: 'हल्ली कामाची खूप काळजी वाटतेय'",
    recording: "रेकॉर्ड होत आहे… {s} सेकंद",
    transcribing: "आवाज लिखित स्वरूपात येत आहे…",
    a11yLabel: "तुमचा संदेश लिहा",
    justTalk: "फक्त बोला — इथे {name} तुम्हाला जज करणार नाही.",
  },
  ta: {
    placeholder: "மனதில் உள்ளதை எழுதுங்கள்…",
    tryExample: "உதாரணம்: 'சமீபத்தில் வேலையைப் பற்றி கவலையாக இருக்கிறது'",
    recording: "பதிவாகிறது… {s} வினாடி",
    transcribing: "குரல் எழுத்தாக மாறுகிறது…",
    a11yLabel: "உங்கள் செய்தியை எழுதுங்கள்",
    justTalk: "பேசுங்கள் — {name} எந்தத் தீர்ப்பும் இல்லாமல் கேட்கும்.",
  },
  te: {
    placeholder: "మనసులో ఉన్నది రాయండి…",
    tryExample: "ఉదా: 'ఈ మధ్య పని గురించి ఆందోళనగా ఉంది'",
    recording: "రికార్డ్ అవుతోంది… {s} సెకన్లు",
    transcribing: "మాటలు అక్షరాలుగా మారుతున్నాయి…",
    a11yLabel: "మీ సందేశం రాయండి",
    justTalk: "మాట్లాడండి — {name} ఎలాంటి తీర్పు లేకుండా వింటుంది.",
  },
  gu: {
    placeholder: "મનમાં જે છે તે લખો…",
    tryExample: "દા.ત.: 'હમણાંથી કામને લઈને ચિંતા થાય છે'",
    recording: "રેકોર્ડ થઈ રહ્યું છે… {s} સેકન્ડ",
    transcribing: "અવાજ લખાણમાં ફેરવાઈ રહ્યો છે…",
    a11yLabel: "તમારો સંદેશ લખો",
    justTalk: "બસ વાત કરો — {name} કોઈ ન્યાય કર્યા વિના સાંભળે છે.",
  },
  kn: {
    placeholder: "ಮನಸ್ಸಿನಲ್ಲಿರುವುದನ್ನು ಬರೆಯಿರಿ…",
    tryExample: "ಉದಾ: 'ಇತ್ತೀಚೆಗೆ ಕೆಲಸದ ಬಗ್ಗೆ ಆತಂಕವಾಗುತ್ತಿದೆ'",
    recording: "ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ… {s} ಸೆಕೆಂಡ್",
    transcribing: "ಧ್ವನಿಯನ್ನು ಬರಹಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗುತ್ತಿದೆ…",
    a11yLabel: "ನಿಮ್ಮ ಸಂದೇಶ ಬರೆಯಿರಿ",
    justTalk: "ಮಾತನಾಡಿ — {name} ಯಾವುದೇ ತೀರ್ಪು ಇಲ್ಲದೆ ಕೇಳುತ್ತದೆ.",
  },
  ml: {
    placeholder: "മനസ്സിലുള്ളത് എഴുതൂ…",
    tryExample: "ഉദാ: 'ഈയിടെയായി ജോലിയെക്കുറിച്ച് വല്ലാത്ത ആശങ്കയാണ്'",
    recording: "റെക്കോർഡ് ചെയ്യുന്നു… {s} സെക്കൻഡ്",
    transcribing: "ശബ്ദം എഴുത്താക്കുന്നു…",
    a11yLabel: "നിങ്ങളുടെ സന്ദേശം എഴുതൂ",
    justTalk: "സംസാരിക്കൂ — {name} വിധിക്കാതെ കേൾക്കും.",
  },
  pa: {
    placeholder: "ਮਨ ਵਿੱਚ ਜੋ ਹੈ, ਲਿਖੋ…",
    tryExample: "ਜਿਵੇਂ: 'ਅੱਜਕੱਲ੍ਹ ਕੰਮ ਨੂੰ ਲੈ ਕੇ ਬੇਚੈਨੀ ਰਹਿੰਦੀ ਹੈ'",
    recording: "ਰਿਕਾਰਡ ਹੋ ਰਿਹਾ ਹੈ… {s} ਸਕਿੰਟ",
    transcribing: "ਆਵਾਜ਼ ਨੂੰ ਲਿਖਤ ਵਿੱਚ ਬਦਲਿਆ ਜਾ ਰਿਹਾ ਹੈ…",
    a11yLabel: "ਆਪਣਾ ਸੁਨੇਹਾ ਲਿਖੋ",
    justTalk: "ਬੇਝਿਜਕ ਕਹੋ — {name} ਨਾਲ ਇੱਥੇ ਕੋਈ ਪਰਖ ਨਹੀਂ।",
  },
  or: {
    placeholder: "ମନରେ ଯାହା ଅଛି, ଲେଖନ୍ତୁ…",
    tryExample: "ଯେମିତି: 'ଆଜିକାଲି କାମକୁ ନେଇ ବହୁତ ଚିନ୍ତା ହେଉଛି'",
    recording: "ରେକର୍ଡ ହେଉଛି… {s} ସେକେଣ୍ଡ",
    transcribing: "ସ୍ୱରକୁ ଲେଖାରେ ବଦଳାଯାଉଛି…",
    a11yLabel: "ଆପଣଙ୍କ ବାର୍ତ୍ତା ଲେଖନ୍ତୁ",
    justTalk: "କେବଳ କୁହନ୍ତୁ — {name} କୌଣସି ବିଚାର ନକରି ଶୁଣେ।",
  },
  ur: {
    placeholder: "دل میں جو ہے، لکھیں…",
    tryExample: "جیسے: 'آج کل کام کو لے کر بےچینی رہتی ہے'",
    recording: "ریکارڈ ہو رہا ہے… {s} سیکنڈ",
    transcribing: "آواز کو تحریر میں بدلا جا رہا ہے…",
    a11yLabel: "اپنا پیغام لکھیں",
    justTalk: "بےجھجک کہیں — {name} کے ساتھ یہاں کوئی پرکھ نہیں۔",
  },
  ar: {
    placeholder: "اكتب ما تشعر به…",
    tryExample: "مثلاً: «أشعر بالقلق بشأن العمل مؤخراً»",
    recording: "جارٍ التسجيل… {s} ث",
    transcribing: "جارٍ تحويل صوتك إلى نص…",
    a11yLabel: "اكتب رسالتك",
    justTalk: "تحدّث فحسب — {name} يستمع إليك دون أحكام.",
  },
  zh: {
    placeholder: "写下您此刻的感受…",
    tryExample: "试试：“最近工作让我很焦虑”",
    recording: "正在录音… {s} 秒",
    transcribing: "正在把语音转成文字…",
    a11yLabel: "输入您的消息",
    justTalk: "尽管说吧 —— {name} 会倾听，不加评判。",
  },
  ja: {
    placeholder: "いまの気持ちを書いてみてください…",
    tryExample: "例：「最近、仕事のことで不安なんです」",
    recording: "録音中… {s}秒",
    transcribing: "音声を文字にしています…",
    a11yLabel: "メッセージを入力",
    justTalk: "気軽に話してください — {name}は否定せずに聴きます。",
  },
  es: {
    placeholder: "Escribe lo que sientes…",
    tryExample: "Prueba: «Últimamente el trabajo me tiene con ansiedad»",
    recording: "Grabando… {s} s",
    transcribing: "Pasando tu voz a texto…",
    a11yLabel: "Escribe tu mensaje",
    justTalk: "Solo habla — {name} te escucha sin juzgarte.",
  },
  pt: {
    placeholder: "Escreva o que você está sentindo…",
    tryExample: "Experimente: 'Ultimamente sinto ansiedade com o trabalho'",
    recording: "Gravando… {s} s",
    transcribing: "Transformando sua voz em texto…",
    a11yLabel: "Escreva sua mensagem",
    justTalk: "É só falar — {name} escuta sem julgar.",
  },
  fr: {
    placeholder: "Écrivez ce que vous ressentez…",
    tryExample: "Par exemple : « Ces temps-ci, le travail m'angoisse »",
    recording: "Enregistrement… {s} s",
    transcribing: "Transcription de votre voix…",
    a11yLabel: "Écrivez votre message",
    justTalk: "Parlez simplement — {name} vous écoute sans jugement.",
  },
  de: {
    placeholder: "Schreib, was du fühlst…",
    tryExample: "Zum Beispiel: „In letzter Zeit macht mir die Arbeit Sorgen“",
    recording: "Aufnahme läuft… {s} s",
    transcribing: "Deine Stimme wird zu Text…",
    a11yLabel: "Schreib deine Nachricht",
    justTalk: "Erzähl einfach — {name} hört zu, ohne zu urteilen.",
  },
  ru: {
    placeholder: "Напишите, что вы чувствуете…",
    tryExample: "Например: «В последнее время меня тревожит работа»",
    recording: "Идёт запись… {s} с",
    transcribing: "Превращаем голос в текст…",
    a11yLabel: "Напишите сообщение",
    justTalk: "Просто говорите — {name} выслушает без осуждения.",
  },
  he: {
    placeholder: "כתבו מה שאתם מרגישים…",
    tryExample: "למשל: 'לאחרונה העבודה מלחיצה אותי'",
    recording: "הקלטה… {s} שניות",
    transcribing: "הקול הופך לטקסט…",
    a11yLabel: "כתבו הודעה",
    justTalk: "פשוט דברו — {name} מקשיב בלי לשפוט.",
  },
  id: {
    placeholder: "Tulis apa yang kamu rasakan…",
    tryExample: "Coba: 'Belakangan ini aku cemas soal pekerjaan'",
    recording: "Merekam… {s} dtk",
    transcribing: "Mengubah suaramu jadi teks…",
    a11yLabel: "Tulis pesanmu",
    justTalk: "Bicara saja — {name} mendengarkan tanpa menghakimi.",
  },
};

export const COMPOSER_RTL = new Set(["ar", "ur", "he"]);

export function composerLangOf(lang: string | null | undefined): string {
  const base = String(lang ?? "en").toLowerCase().split(/[-_]/)[0];
  return COMPOSER_STRINGS[base] ? base : "en";
}

export function getComposerStrings(lang: string | null | undefined): ComposerStrings {
  return COMPOSER_STRINGS[composerLangOf(lang)];
}

export function fillComposer(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
