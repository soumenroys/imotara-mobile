// src/lib/welcome/composerStrings.ts
// The chat text box in the person's language (owner, 18 Dec 2026: "টেক্সট বক্সের প্লেসহোল্ডারটা ২২টা ভাষায় করো"),
// plus the app's top line (owner 19 Dec: "দুটোই করো"). Owner 19 Dec: the box says you can type OR speak; Bengali starts with তুমি. The first-time "Just talk" line is gone on both (19 Dec).
// ⚠️ Same file in the web repo (src/lib/imotara/composerStrings.ts) — keep them identical.
// English stays exactly as before; other languages get their own words.

export type ComposerStrings = {
  /** The empty box, when there is no microphone (a web browser without speech). */
  placeholder: string;
  /** The empty box when the mic is there: "type OR speak" (owner 19 Dec 2026). */
  placeholderVoice: string;
  /** The empty box before the very first message: an example of how to start. */
  tryExample: string;
  /** Same, when the mic is there: "type or say: '…'". */
  tryExampleVoice: string;
  /** While the microphone records — {s} = seconds so far. */
  recording: string;
  /** While the voice becomes text. */
  transcribing: string;
  /** Screen-reader name of the box. */
  a11yLabel: string;
  /** The app's line under "Imotara" at the top of the chat. */
  tagline: string;
};

export const COMPOSER_STRINGS: Record<string, ComposerStrings> = {
  en: {
    placeholder: "Type something you feel…",
    placeholderVoice: "Type or speak what you feel…",
    tryExample: "Try: 'I've been feeling anxious about work lately'",
    tryExampleVoice: "Type or say: 'I've been feeling anxious about work lately'",
    recording: "Recording… {s}s",
    transcribing: "Transcribing voice…",
    a11yLabel: "Type your message",
    tagline: "A calm space to talk about your feelings.",
  },
  hi: {
    placeholder: "आप जो महसूस कर रहे हैं, लिखिए…",
    placeholderVoice: "लिखिए या बोलिए, जो भी महसूस हो रहा है…",
    tryExample: "जैसे: 'आजकल काम को लेकर बेचैनी हो रही है'",
    tryExampleVoice: "लिखिए या बोलिए, जैसे: 'आजकल काम को लेकर बेचैनी हो रही है'",
    recording: "रिकॉर्ड हो रहा है… {s} सेकंड",
    transcribing: "आवाज़ को लिखा जा रहा है…",
    a11yLabel: "अपना संदेश लिखें",
    tagline: "अपनी भावनाओं के बारे में बात करने की एक शांत जगह।",
  },
  bn: {
    placeholder: "মনে যা আসছে, লেখো…",
    placeholderVoice: "লেখো বা বলো, মনে যা আসছে…",
    tryExample: "যেমন: 'ইদানীং কাজ নিয়ে খুব দুশ্চিন্তা হচ্ছে'",
    tryExampleVoice: "লেখো বা বলো, যেমন: 'ইদানীং কাজ নিয়ে খুব দুশ্চিন্তা হচ্ছে'",
    recording: "রেকর্ড হচ্ছে… {s} সেকেন্ড",
    transcribing: "কথাগুলো লেখায় বদলানো হচ্ছে…",
    a11yLabel: "বার্তা লেখার জায়গা",
    tagline: "মনের কথা বলার একটা শান্ত জায়গা।",
  },
  mr: {
    placeholder: "मनात जे आहे ते लिहा…",
    placeholderVoice: "लिहा किंवा बोला, मनात जे आहे ते…",
    tryExample: "उदा.: 'हल्ली कामाची खूप काळजी वाटतेय'",
    tryExampleVoice: "लिहा किंवा बोला, उदा.: 'हल्ली कामाची खूप काळजी वाटतेय'",
    recording: "रेकॉर्ड होत आहे… {s} सेकंद",
    transcribing: "आवाज लिखित स्वरूपात येत आहे…",
    a11yLabel: "तुमचा संदेश लिहा",
    tagline: "भावनांबद्दल बोलण्यासाठी एक शांत जागा.",
  },
  ta: {
    placeholder: "மனதில் உள்ளதை எழுதுங்கள்…",
    placeholderVoice: "எழுதுங்கள் அல்லது பேசுங்கள்…",
    tryExample: "உதாரணம்: 'சமீபத்தில் வேலையைப் பற்றி கவலையாக இருக்கிறது'",
    tryExampleVoice: "எழுதுங்கள் அல்லது பேசுங்கள், உதாரணம்: 'சமீபத்தில் வேலையைப் பற்றி கவலையாக இருக்கிறது'",
    recording: "பதிவாகிறது… {s} வினாடி",
    transcribing: "குரல் எழுத்தாக மாறுகிறது…",
    a11yLabel: "உங்கள் செய்தியை எழுதுங்கள்",
    tagline: "உங்கள் உணர்வுகளைப் பற்றிப் பேச ஓர் அமைதியான இடம்.",
  },
  te: {
    placeholder: "మనసులో ఉన్నది రాయండి…",
    placeholderVoice: "రాయండి లేదా మాట్లాడండి…",
    tryExample: "ఉదా: 'ఈ మధ్య పని గురించి ఆందోళనగా ఉంది'",
    tryExampleVoice: "రాయండి లేదా మాట్లాడండి, ఉదా: 'ఈ మధ్య పని గురించి ఆందోళనగా ఉంది'",
    recording: "రికార్డ్ అవుతోంది… {s} సెకన్లు",
    transcribing: "మాటలు అక్షరాలుగా మారుతున్నాయి…",
    a11yLabel: "మీ సందేశం రాయండి",
    tagline: "మీ భావాల గురించి మాట్లాడుకునే ప్రశాంతమైన చోటు.",
  },
  gu: {
    placeholder: "મનમાં જે છે તે લખો…",
    placeholderVoice: "લખો કે બોલો, મનમાં જે છે તે…",
    tryExample: "દા.ત.: 'હમણાંથી કામને લઈને ચિંતા થાય છે'",
    tryExampleVoice: "લખો કે બોલો, દા.ત.: 'હમણાંથી કામને લઈને ચિંતા થાય છે'",
    recording: "રેકોર્ડ થઈ રહ્યું છે… {s} સેકન્ડ",
    transcribing: "અવાજ લખાણમાં ફેરવાઈ રહ્યો છે…",
    a11yLabel: "તમારો સંદેશ લખો",
    tagline: "તમારી લાગણીઓ વિશે વાત કરવાની એક શાંત જગ્યા.",
  },
  kn: {
    placeholder: "ಮನಸ್ಸಿನಲ್ಲಿರುವುದನ್ನು ಬರೆಯಿರಿ…",
    placeholderVoice: "ಬರೆಯಿರಿ ಅಥವಾ ಮಾತನಾಡಿ…",
    tryExample: "ಉದಾ: 'ಇತ್ತೀಚೆಗೆ ಕೆಲಸದ ಬಗ್ಗೆ ಆತಂಕವಾಗುತ್ತಿದೆ'",
    tryExampleVoice: "ಬರೆಯಿರಿ ಅಥವಾ ಮಾತನಾಡಿ, ಉದಾ: 'ಇತ್ತೀಚೆಗೆ ಕೆಲಸದ ಬಗ್ಗೆ ಆತಂಕವಾಗುತ್ತಿದೆ'",
    recording: "ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ… {s} ಸೆಕೆಂಡ್",
    transcribing: "ಧ್ವನಿಯನ್ನು ಬರಹಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗುತ್ತಿದೆ…",
    a11yLabel: "ನಿಮ್ಮ ಸಂದೇಶ ಬರೆಯಿರಿ",
    tagline: "ನಿಮ್ಮ ಭಾವನೆಗಳ ಬಗ್ಗೆ ಮಾತನಾಡಲು ಒಂದು ಶಾಂತ ಸ್ಥಳ.",
  },
  ml: {
    placeholder: "മനസ്സിലുള്ളത് എഴുതൂ…",
    placeholderVoice: "എഴുതൂ, അല്ലെങ്കിൽ പറയൂ — മനസ്സിലുള്ളത്…",
    tryExample: "ഉദാ: 'ഈയിടെയായി ജോലിയെക്കുറിച്ച് വല്ലാത്ത ആശങ്കയാണ്'",
    tryExampleVoice: "എഴുതൂ, അല്ലെങ്കിൽ പറയൂ — ഉദാ: 'ഈയിടെയായി ജോലിയെക്കുറിച്ച് വല്ലാത്ത ആശങ്കയാണ്'",
    recording: "റെക്കോർഡ് ചെയ്യുന്നു… {s} സെക്കൻഡ്",
    transcribing: "ശബ്ദം എഴുത്താക്കുന്നു…",
    a11yLabel: "നിങ്ങളുടെ സന്ദേശം എഴുതൂ",
    tagline: "നിങ്ങളുടെ വികാരങ്ങളെക്കുറിച്ച് സംസാരിക്കാൻ ഒരു ശാന്തമായ ഇടം.",
  },
  pa: {
    placeholder: "ਮਨ ਵਿੱਚ ਜੋ ਹੈ, ਲਿਖੋ…",
    placeholderVoice: "ਲਿਖੋ ਜਾਂ ਬੋਲੋ, ਮਨ ਵਿੱਚ ਜੋ ਹੈ…",
    tryExample: "ਜਿਵੇਂ: 'ਅੱਜਕੱਲ੍ਹ ਕੰਮ ਨੂੰ ਲੈ ਕੇ ਬੇਚੈਨੀ ਰਹਿੰਦੀ ਹੈ'",
    tryExampleVoice: "ਲਿਖੋ ਜਾਂ ਬੋਲੋ, ਜਿਵੇਂ: 'ਅੱਜਕੱਲ੍ਹ ਕੰਮ ਨੂੰ ਲੈ ਕੇ ਬੇਚੈਨੀ ਰਹਿੰਦੀ ਹੈ'",
    recording: "ਰਿਕਾਰਡ ਹੋ ਰਿਹਾ ਹੈ… {s} ਸਕਿੰਟ",
    transcribing: "ਆਵਾਜ਼ ਨੂੰ ਲਿਖਤ ਵਿੱਚ ਬਦਲਿਆ ਜਾ ਰਿਹਾ ਹੈ…",
    a11yLabel: "ਆਪਣਾ ਸੁਨੇਹਾ ਲਿਖੋ",
    tagline: "ਆਪਣੀਆਂ ਭਾਵਨਾਵਾਂ ਬਾਰੇ ਗੱਲ ਕਰਨ ਲਈ ਇੱਕ ਸ਼ਾਂਤ ਥਾਂ।",
  },
  or: {
    placeholder: "ମନରେ ଯାହା ଅଛି, ଲେଖନ୍ତୁ…",
    placeholderVoice: "ଲେଖନ୍ତୁ ବା କୁହନ୍ତୁ, ମନରେ ଯାହା ଅଛି…",
    tryExample: "ଯେମିତି: 'ଆଜିକାଲି କାମକୁ ନେଇ ବହୁତ ଚିନ୍ତା ହେଉଛି'",
    tryExampleVoice: "ଲେଖନ୍ତୁ ବା କୁହନ୍ତୁ, ଯେମିତି: 'ଆଜିକାଲି କାମକୁ ନେଇ ବହୁତ ଚିନ୍ତା ହେଉଛି'",
    recording: "ରେକର୍ଡ ହେଉଛି… {s} ସେକେଣ୍ଡ",
    transcribing: "ସ୍ୱରକୁ ଲେଖାରେ ବଦଳାଯାଉଛି…",
    a11yLabel: "ଆପଣଙ୍କ ବାର୍ତ୍ତା ଲେଖନ୍ତୁ",
    tagline: "ନିଜ ଭାବନା ବିଷୟରେ କଥା ହେବାକୁ ଏକ ଶାନ୍ତ ଜାଗା।",
  },
  ur: {
    placeholder: "دل میں جو ہے، لکھیں…",
    placeholderVoice: "لکھیں یا بولیں، دل میں جو ہے…",
    tryExample: "جیسے: 'آج کل کام کو لے کر بےچینی رہتی ہے'",
    tryExampleVoice: "لکھیں یا بولیں، جیسے: 'آج کل کام کو لے کر بےچینی رہتی ہے'",
    recording: "ریکارڈ ہو رہا ہے… {s} سیکنڈ",
    transcribing: "آواز کو تحریر میں بدلا جا رہا ہے…",
    a11yLabel: "اپنا پیغام لکھیں",
    tagline: "اپنے احساسات کے بارے میں بات کرنے کی ایک پُرسکون جگہ۔",
  },
  ar: {
    placeholder: "اكتب ما تشعر به…",
    placeholderVoice: "اكتب أو تحدّث عمّا تشعر به…",
    tryExample: "مثلاً: «أشعر بالقلق بشأن العمل مؤخراً»",
    tryExampleVoice: "اكتب أو تحدّث، مثلاً: «أشعر بالقلق بشأن العمل مؤخراً»",
    recording: "جارٍ التسجيل… {s} ث",
    transcribing: "جارٍ تحويل صوتك إلى نص…",
    a11yLabel: "اكتب رسالتك",
    tagline: "مساحة هادئة للحديث عن مشاعرك.",
  },
  zh: {
    placeholder: "写下您此刻的感受…",
    placeholderVoice: "打字或说话，说说您此刻的感受…",
    tryExample: "试试：“最近工作让我很焦虑”",
    tryExampleVoice: "打字或说话，比如：“最近工作让我很焦虑”",
    recording: "正在录音… {s} 秒",
    transcribing: "正在把语音转成文字…",
    a11yLabel: "输入您的消息",
    tagline: "一个可以安心倾诉感受的平静空间。",
  },
  ja: {
    placeholder: "いまの気持ちを書いてみてください…",
    placeholderVoice: "いまの気持ちを、書くか話してください…",
    tryExample: "例：「最近、仕事のことで不安なんです」",
    tryExampleVoice: "書くか話してください。例：「最近、仕事のことで不安なんです」",
    recording: "録音中… {s}秒",
    transcribing: "音声を文字にしています…",
    a11yLabel: "メッセージを入力",
    tagline: "気持ちを話せる、穏やかな場所。",
  },
  es: {
    placeholder: "Escribe lo que sientes…",
    placeholderVoice: "Escribe o habla de lo que sientes…",
    tryExample: "Prueba: «Últimamente el trabajo me tiene con ansiedad»",
    tryExampleVoice: "Escribe o habla, por ejemplo: «Últimamente el trabajo me tiene con ansiedad»",
    recording: "Grabando… {s} s",
    transcribing: "Pasando tu voz a texto…",
    a11yLabel: "Escribe tu mensaje",
    tagline: "Un espacio tranquilo para hablar de lo que sientes.",
  },
  pt: {
    placeholder: "Escreva o que você está sentindo…",
    placeholderVoice: "Escreva ou fale o que você sente…",
    tryExample: "Experimente: 'Ultimamente sinto ansiedade com o trabalho'",
    tryExampleVoice: "Escreva ou fale, por exemplo: 'Ultimamente sinto ansiedade com o trabalho'",
    recording: "Gravando… {s} s",
    transcribing: "Transformando sua voz em texto…",
    a11yLabel: "Escreva sua mensagem",
    tagline: "Um espaço tranquilo para falar sobre o que você sente.",
  },
  fr: {
    placeholder: "Écrivez ce que vous ressentez…",
    placeholderVoice: "Écrivez ou dites ce que vous ressentez…",
    tryExample: "Par exemple : « Ces temps-ci, le travail m'angoisse »",
    tryExampleVoice: "Écrivez ou parlez, par exemple : « Ces temps-ci, le travail m'angoisse »",
    recording: "Enregistrement… {s} s",
    transcribing: "Transcription de votre voix…",
    a11yLabel: "Écrivez votre message",
    tagline: "Un espace calme pour parler de ce que vous ressentez.",
  },
  de: {
    placeholder: "Schreib, was du fühlst…",
    placeholderVoice: "Schreib oder sprich, was du fühlst…",
    tryExample: "Zum Beispiel: „In letzter Zeit macht mir die Arbeit Sorgen“",
    tryExampleVoice: "Schreib oder sprich, zum Beispiel: „In letzter Zeit macht mir die Arbeit Sorgen“",
    recording: "Aufnahme läuft… {s} s",
    transcribing: "Deine Stimme wird zu Text…",
    a11yLabel: "Schreib deine Nachricht",
    tagline: "Ein ruhiger Ort, um über deine Gefühle zu sprechen.",
  },
  ru: {
    placeholder: "Напишите, что вы чувствуете…",
    placeholderVoice: "Пишите или говорите…",
    tryExample: "Например: «В последнее время меня тревожит работа»",
    tryExampleVoice: "Напишите или скажите, например: «В последнее время меня тревожит работа»",
    recording: "Идёт запись… {s} с",
    transcribing: "Превращаем голос в текст…",
    a11yLabel: "Напишите сообщение",
    tagline: "Спокойное место, чтобы поговорить о своих чувствах.",
  },
  he: {
    placeholder: "כתבו מה שאתם מרגישים…",
    placeholderVoice: "כתבו או דברו על מה שאתם מרגישים…",
    tryExample: "למשל: 'לאחרונה העבודה מלחיצה אותי'",
    tryExampleVoice: "כתבו או דברו, למשל: 'לאחרונה העבודה מלחיצה אותי'",
    recording: "הקלטה… {s} שניות",
    transcribing: "הקול הופך לטקסט…",
    a11yLabel: "כתבו הודעה",
    tagline: "מקום רגוע לדבר על מה שאתם מרגישים.",
  },
  id: {
    placeholder: "Tulis apa yang kamu rasakan…",
    placeholderVoice: "Tulis atau ucapkan perasaanmu…",
    tryExample: "Coba: 'Belakangan ini aku cemas soal pekerjaan'",
    tryExampleVoice: "Tulis atau ucapkan, misalnya: 'Belakangan ini aku cemas soal pekerjaan'",
    recording: "Merekam… {s} dtk",
    transcribing: "Mengubah suaramu jadi teks…",
    a11yLabel: "Tulis pesanmu",
    tagline: "Ruang tenang untuk bercerita tentang perasaanmu.",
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
