// src/lib/voiceFirst.ts
// #185 "Voice first" (owner, 28 Nov 2026) — the app's message box opens in VOICE mode where speech can
// work: a big "Tap to talk", "Type instead" and a speaker on/off. ⛔ MIRROR of
// imotaraapp/src/lib/imotara/voiceFirstStrings.ts (22 languages, same rules) — voiceFirstAppLikeWeb.test.ts.
// ⛔ Nothing records until a tap. Replies read aloud in voice mode unless the speaker is off.
// ⛔ Typing stays the default for Punjabi and Odia, and when online transcription is off (on a phone
//    that switches the microphone off). Hands-free and every voice setting are unchanged.

export type InputMode = "voice" | "type";

export type VoiceFirstStrings = {
    tap: string;        // big mic label
    listening: string;  // while the mic is open
    typeInstead: string;
    useVoice: string;   // switch back from typing (full words — screen readers)
    talk: string;       // the same, short: the "Talk" button in the empty Send slot
    whichLang: string;  // asked once, the first time the mic is used with no language chosen
    mixedLang: string;  // …the "Auto" answer
    speakerOn: string;  // replies will be read aloud
    speakerOff: string; // replies will not be read aloud
    thinking: string;   // voice conversation: their words were sent, the reply is coming
    speaking: string;   // voice conversation: the reply is being read aloud — a tap cuts it short
};

export const VOICE_FIRST: Record<string, VoiceFirstStrings> = {
    en: { tap: "Tap to talk", listening: "Listening… tap to stop", typeInstead: "Type instead", useVoice: "Talk instead", talk: "Talk", whichLang: "Which language will you speak?", mixedLang: "Mixed / not sure", speakerOn: "Replies read aloud", speakerOff: "Replies not read aloud", thinking: "Thinking…", speaking: "Speaking… tap to interrupt" },
    hi: { tap: "बोलने के लिए टैप करो", listening: "सुन रही हूँ… रोकने के लिए टैप करो", typeInstead: "टाइप करो", useVoice: "बोलकर बात करो", talk: "बोलो", whichLang: "तुम्हें किस भाषा में बोलना है?", mixedLang: "मिली-जुली / पता नहीं", speakerOn: "जवाब सुनाए जाएँगे", speakerOff: "जवाब नहीं सुनाए जाएँगे", thinking: "सोच रही हूँ…", speaking: "बोल रही हूँ… रोकने के लिए टैप करो" },
    bn: { tap: "কথা বলতে ট্যাপ করো", listening: "শুনছি… থামাতে ট্যাপ করো", typeInstead: "টাইপ করো", useVoice: "কথা বলে জানাও", talk: "বলো", whichLang: "তুমি কোন ভাষায় বলবে?", mixedLang: "মিশিয়ে / নিশ্চিত নই", speakerOn: "উত্তর পড়ে শোনানো হবে", speakerOff: "উত্তর পড়ে শোনানো হবে না", thinking: "ভাবছি…", speaking: "বলছি… থামাতে ট্যাপ করো" },
    mr: { tap: "बोलण्यासाठी टॅप करा", listening: "ऐकत आहे… थांबवण्यासाठी टॅप करा", typeInstead: "टाइप करा", useVoice: "बोलून सांगा", talk: "बोला", whichLang: "तुम्ही कोणत्या भाषेत बोलाल?", mixedLang: "मिश्र / खात्री नाही", speakerOn: "उत्तरे वाचून दाखवली जातील", speakerOff: "उत्तरे वाचून दाखवली जाणार नाहीत", thinking: "विचार करत आहे…", speaking: "बोलत आहे… थांबवण्यासाठी टॅप करा" },
    ta: { tap: "பேச தட்டவும்", listening: "கேட்கிறேன்… நிறுத்த தட்டவும்", typeInstead: "தட்டச்சு செய்யவும்", useVoice: "பேசி சொல்லவும்", talk: "பேசு", whichLang: "எந்த மொழியில் பேசுவீர்கள்?", mixedLang: "கலந்து / தெரியவில்லை", speakerOn: "பதில்கள் வாசித்துக் காட்டப்படும்", speakerOff: "பதில்கள் வாசிக்கப்படாது", thinking: "யோசிக்கிறேன்…", speaking: "பேசுகிறேன்… நிறுத்த தட்டவும்" },
    te: { tap: "మాట్లాడటానికి నొక్కండి", listening: "వింటున్నాను… ఆపడానికి నొక్కండి", typeInstead: "టైప్ చేయండి", useVoice: "మాట్లాడి చెప్పండి", talk: "మాట్లాడు", whichLang: "మీరు ఏ భాషలో మాట్లాడతారు?", mixedLang: "కలిపి / ఖచ్చితంగా తెలియదు", speakerOn: "సమాధానాలు చదివి వినిపిస్తాయి", speakerOff: "సమాధానాలు చదివి వినిపించవు", thinking: "ఆలోచిస్తున్నాను…", speaking: "మాట్లాడుతున్నాను… ఆపడానికి నొక్కండి" },
    gu: { tap: "બોલવા માટે ટેપ કરો", listening: "સાંભળું છું… રોકવા માટે ટેપ કરો", typeInstead: "ટાઇપ કરો", useVoice: "બોલીને કહો", talk: "બોલો", whichLang: "તમે કઈ ભાષામાં બોલશો?", mixedLang: "મિશ્ર / ખાતરી નથી", speakerOn: "જવાબ વાંચીને સંભળાવાશે", speakerOff: "જવાબ વાંચીને નહીં સંભળાવાય", thinking: "વિચારું છું…", speaking: "બોલું છું… રોકવા માટે ટેપ કરો" },
    kn: { tap: "ಮಾತನಾಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ", listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ", typeInstead: "ಟೈಪ್ ಮಾಡಿ", useVoice: "ಮಾತನಾಡಿ ಹೇಳಿ", talk: "ಮಾತಾಡಿ", whichLang: "ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡುತ್ತೀರಿ?", mixedLang: "ಮಿಶ್ರ / ಖಚಿತವಿಲ್ಲ", speakerOn: "ಉತ್ತರಗಳನ್ನು ಓದಿ ಕೇಳಿಸಲಾಗುತ್ತದೆ", speakerOff: "ಉತ್ತರಗಳನ್ನು ಓದಿ ಕೇಳಿಸುವುದಿಲ್ಲ", thinking: "ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…", speaking: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ" },
    ml: { tap: "സംസാരിക്കാൻ ടാപ്പ് ചെയ്യുക", listening: "കേൾക്കുന്നു… നിർത്താൻ ടാപ്പ് ചെയ്യുക", typeInstead: "ടൈപ്പ് ചെയ്യുക", useVoice: "സംസാരിച്ച് പറയുക", talk: "സംസാരിക്കൂ", whichLang: "ഏത് ഭാഷയിലാണ് നിങ്ങൾ സംസാരിക്കുക?", mixedLang: "കലർന്ന് / ഉറപ്പില്ല", speakerOn: "മറുപടികൾ വായിച്ചു കേൾപ്പിക്കും", speakerOff: "മറുപടികൾ വായിച്ചു കേൾപ്പിക്കില്ല", thinking: "ആലോചിക്കുന്നു…", speaking: "സംസാരിക്കുന്നു… നിർത്താൻ ടാപ്പ് ചെയ്യുക" },
    pa: { tap: "ਬੋਲਣ ਲਈ ਟੈਪ ਕਰੋ", listening: "ਸੁਣ ਰਹੀ ਹਾਂ… ਰੋਕਣ ਲਈ ਟੈਪ ਕਰੋ", typeInstead: "ਟਾਈਪ ਕਰੋ", useVoice: "ਬੋਲ ਕੇ ਦੱਸੋ", talk: "ਬੋਲੋ", whichLang: "ਤੁਸੀਂ ਕਿਹੜੀ ਭਾਸ਼ਾ ਵਿੱਚ ਬੋਲੋਗੇ?", mixedLang: "ਮਿਲੀ-ਜੁਲੀ / ਪੱਕਾ ਨਹੀਂ", speakerOn: "ਜਵਾਬ ਪੜ੍ਹ ਕੇ ਸੁਣਾਏ ਜਾਣਗੇ", speakerOff: "ਜਵਾਬ ਪੜ੍ਹ ਕੇ ਨਹੀਂ ਸੁਣਾਏ ਜਾਣਗੇ", thinking: "ਸੋਚ ਰਹੀ ਹਾਂ…", speaking: "ਬੋਲ ਰਹੀ ਹਾਂ… ਰੋਕਣ ਲਈ ਟੈਪ ਕਰੋ" },
    or: { tap: "କଥା କହିବାକୁ ଟ୍ୟାପ୍ କର", listening: "ଶୁଣୁଛି… ବନ୍ଦ କରିବାକୁ ଟ୍ୟାପ୍ କର", typeInstead: "ଟାଇପ୍ କର", useVoice: "କଥା କହି ଜଣାଅ", talk: "କୁହ", whichLang: "ତୁମେ କେଉଁ ଭାଷାରେ କହିବ?", mixedLang: "ମିଶ୍ରିତ / ନିଶ୍ଚିତ ନୁହେଁ", speakerOn: "ଉତ୍ତର ପଢ଼ି ଶୁଣାଯିବ", speakerOff: "ଉତ୍ତର ପଢ଼ି ଶୁଣାଯିବ ନାହିଁ", thinking: "ଭାବୁଛି…", speaking: "କହୁଛି… ବନ୍ଦ କରିବାକୁ ଟ୍ୟାପ୍ କର" },
    ur: { tap: "بولنے کے لیے ٹیپ کرو", listening: "سن رہی ہوں… روکنے کے لیے ٹیپ کرو", typeInstead: "ٹائپ کرو", useVoice: "بول کر بتاؤ", talk: "بولو", whichLang: "تم کس زبان میں بولو گے؟", mixedLang: "ملی جلی / یقین نہیں", speakerOn: "جواب پڑھ کر سنائے جائیں گے", speakerOff: "جواب پڑھ کر نہیں سنائے جائیں گے", thinking: "سوچ رہی ہوں…", speaking: "بول رہی ہوں… روکنے کے لیے ٹیپ کرو" },
    ar: { tap: "انقر للتحدث", listening: "أستمع… انقر للإيقاف", typeInstead: "اكتب بدلًا من ذلك", useVoice: "تحدّث بدلًا من ذلك", talk: "تحدّث", whichLang: "بأي لغة ستتحدث؟", mixedLang: "مختلطة / لست متأكدًا", speakerOn: "ستُقرأ الردود بصوت عالٍ", speakerOff: "لن تُقرأ الردود بصوت عالٍ", thinking: "أفكّر…", speaking: "أتحدّث… انقر للإيقاف" },
    ru: { tap: "Нажмите, чтобы говорить", listening: "Слушаю… нажмите, чтобы остановить", typeInstead: "Напечатать", useVoice: "Сказать голосом", talk: "Голосом", whichLang: "На каком языке вы будете говорить?", mixedLang: "Смешанный / не уверен", speakerOn: "Ответы читаются вслух", speakerOff: "Ответы не читаются вслух", thinking: "Думаю…", speaking: "Говорю… нажмите, чтобы остановить" },
    zh: { tap: "点击说话", listening: "正在聆听…点击停止", typeInstead: "改为打字", useVoice: "改为语音", talk: "说话", whichLang: "您会说哪种语言？", mixedLang: "混合 / 不确定", speakerOn: "回复会朗读出来", speakerOff: "回复不会朗读", thinking: "正在思考…", speaking: "正在说话…点击停止" },
    ja: { tap: "タップして話す", listening: "聞いています… タップで停止", typeInstead: "入力にする", useVoice: "音声にする", talk: "話す", whichLang: "何語で話しますか？", mixedLang: "混在 / わからない", speakerOn: "返事を読み上げます", speakerOff: "返事を読み上げません", thinking: "考えています…", speaking: "話しています… タップで停止" },
    es: { tap: "Toca para hablar", listening: "Escuchando… toca para parar", typeInstead: "Escribir", useVoice: "Hablar", talk: "Hablar", whichLang: "¿En qué idioma vas a hablar?", mixedLang: "Mezcla / no estoy seguro", speakerOn: "Respuestas en voz alta", speakerOff: "Respuestas sin voz", thinking: "Pensando…", speaking: "Hablando… toca para parar" },
    fr: { tap: "Touchez pour parler", listening: "J'écoute… touchez pour arrêter", typeInstead: "Écrire plutôt", useVoice: "Parler plutôt", talk: "Parler", whichLang: "Dans quelle langue allez-vous parler ?", mixedLang: "Mélange / pas sûr", speakerOn: "Réponses lues à voix haute", speakerOff: "Réponses non lues à voix haute", thinking: "Je réfléchis…", speaking: "Je parle… touchez pour arrêter" },
    de: { tap: "Tippen zum Sprechen", listening: "Ich höre zu… tippen zum Stoppen", typeInstead: "Lieber tippen", useVoice: "Lieber sprechen", talk: "Sprechen", whichLang: "In welcher Sprache sprichst du?", mixedLang: "Gemischt / nicht sicher", speakerOn: "Antworten werden vorgelesen", speakerOff: "Antworten werden nicht vorgelesen", thinking: "Ich überlege…", speaking: "Ich spreche… tippen zum Stoppen" },
    pt: { tap: "Toque para falar", listening: "Ouvindo… toque para parar", typeInstead: "Digitar", useVoice: "Falar", talk: "Falar", whichLang: "Em que idioma você vai falar?", mixedLang: "Misturado / não sei", speakerOn: "Respostas lidas em voz alta", speakerOff: "Respostas sem leitura em voz alta", thinking: "Pensando…", speaking: "Falando… toque para parar" },
    id: { tap: "Ketuk untuk bicara", listening: "Mendengarkan… ketuk untuk berhenti", typeInstead: "Ketik saja", useVoice: "Bicara saja", talk: "Bicara", whichLang: "Bahasa apa yang akan kamu gunakan?", mixedLang: "Campuran / tidak yakin", speakerOn: "Balasan dibacakan", speakerOff: "Balasan tidak dibacakan", thinking: "Berpikir…", speaking: "Berbicara… ketuk untuk berhenti" },
    he: { tap: "הקישו כדי לדבר", listening: "מקשיבה… הקישו כדי לעצור", typeInstead: "להקליד במקום", useVoice: "לדבר במקום", talk: "לדבר", whichLang: "באיזו שפה תדברו?", mixedLang: "מעורב / לא בטוח", speakerOn: "התשובות יוקראו בקול", speakerOff: "התשובות לא יוקראו בקול", thinking: "חושבת…", speaking: "מדברת… הקישו כדי לעצור" },
};

export function getVoiceFirstStrings(lang?: string | null): VoiceFirstStrings {
    const base = (lang ?? "").split(/[-_]/)[0].toLowerCase();
    return VOICE_FIRST[base] ?? VOICE_FIRST.en;
}

/** Languages where typing stays the default (speech recognition unreliable). */
export const TYPE_FIRST_LANGS = new Set(["pa", "or"]);

export const INPUT_MODE_KEY = "imotara.inputMode.v1";
export const VOICE_READ_ALOUD_KEY = "imotara.voiceMode.readAloud.v1";

/**
 * The mode the message box opens in. A saved choice always wins. With none:
 * voice where it can work, typing otherwise.
 */
export function initialInputMode(args: { saved: string | null; speechSupported: boolean; lang?: string | null }): InputMode {
    if (args.saved === "voice" || args.saved === "type") return args.saved;
    const base = (args.lang ?? "").split(/[-_]/)[0].toLowerCase();
    if (!args.speechSupported || TYPE_FIRST_LANGS.has(base)) return "type";
    return "voice";
}

/** Read aloud in voice mode unless the person switched the speaker off. */
export function voiceReadAloudOn(saved: string | null): boolean {
    return saved !== "0";
}

/**
 * 🔑 Owner, 29 Nov 2026: the FIRST spoken sentence was mis-heard while the language was "Auto" (real Bengali
 * came back in Tamil/Telugu script — the speech model guesses between similar languages). So the first time
 * the mic is tapped with no language chosen, ask once; the answer becomes the person's language (used for
 * the speech hint, the replies and the voice). "Mixed / not sure" keeps Auto. Never asked again.
 */
export const VOICE_LANG_ASKED_KEY = "imotara.voiceLangAsked.v1";

/** Each language in its own script, Indian languages first. */
export const LANG_NATIVE_NAMES: ReadonlyArray<{ code: string; name: string }> = [
    { code: "bn", name: "বাংলা" }, { code: "hi", name: "हिन्दी" }, { code: "en", name: "English" },
    { code: "mr", name: "मराठी" }, { code: "ta", name: "தமிழ்" }, { code: "te", name: "తెలుగు" },
    { code: "gu", name: "ગુજરાતી" }, { code: "kn", name: "ಕನ್ನಡ" }, { code: "ml", name: "മലയാളം" },
    { code: "pa", name: "ਪੰਜਾਬੀ" }, { code: "or", name: "ଓଡ଼ିଆ" }, { code: "ur", name: "اردو" },
    { code: "ar", name: "العربية" }, { code: "he", name: "עברית" }, { code: "ru", name: "Русский" },
    { code: "zh", name: "中文" }, { code: "ja", name: "日本語" }, { code: "es", name: "Español" },
    { code: "fr", name: "Français" }, { code: "de", name: "Deutsch" }, { code: "pt", name: "Português" },
    { code: "id", name: "Bahasa Indonesia" },
];

/** Ask "which language will you speak?" — only while no language is chosen and it was never answered. */
export function needsVoiceLangChoice(preferredLang: string | null | undefined, asked: string | null): boolean {
    const p = (preferredLang ?? "").trim().toLowerCase();
    return (p === "" || p === "auto") && asked !== "1";
}
