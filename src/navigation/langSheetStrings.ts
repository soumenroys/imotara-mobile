// #364 (owner 31 Dec 2026): the words of the 🌐 language row and its list, in all 22 languages — copied from
// the website's src/lib/lang/langSheetStrings.ts (keep the two in step). "{name}" = the chosen language's own
// name. No "AI" / "bot" words.

export interface LangSheetUi {
  /** the button's label for screen readers and the ☰ row */
  language: string;
  title: string;
  /** under the title: the choice is for every part of Imotara */
  forAll: string;
  /** after a change; "{name}" = language name */
  done: string;
  close: string;
}

const T: Record<string, LangSheetUi> = {
  en: { language: "Language", title: "Choose your language", forAll: "for all of Imotara", done: "All of Imotara is now in {name}.", close: "Close" },
  bn: { language: "ভাষা", title: "তোমার ভাষা বেছে নাও", forAll: "পুরো Imotara-র জন্য", done: "এখন পুরো Imotara {name} ভাষায়।", close: "বন্ধ করো" },
  hi: { language: "भाषा", title: "अपनी भाषा चुनें", forAll: "पूरे Imotara के लिए", done: "अब पूरा Imotara {name} में है।", close: "बंद करें" },
  mr: { language: "भाषा", title: "तुमची भाषा निवडा", forAll: "संपूर्ण Imotara साठी", done: "आता संपूर्ण Imotara {name} मध्ये आहे.", close: "बंद करा" },
  ta: { language: "மொழி", title: "உங்கள் மொழியைத் தேர்ந்தெடுங்கள்", forAll: "Imotara முழுவதற்கும்", done: "இப்போது Imotara முழுவதும் {name} மொழியில் உள்ளது.", close: "மூடு" },
  te: { language: "భాష", title: "మీ భాషను ఎంచుకోండి", forAll: "Imotara మొత్తానికి", done: "ఇప్పుడు Imotara మొత్తం {name} భాషలో ఉంది.", close: "మూసివేయి" },
  kn: { language: "ಭಾಷೆ", title: "ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ", forAll: "ಇಡೀ Imotaraಗೆ", done: "ಈಗ ಇಡೀ Imotara {name} ಭಾಷೆಯಲ್ಲಿದೆ.", close: "ಮುಚ್ಚಿ" },
  ml: { language: "ഭാഷ", title: "നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കൂ", forAll: "Imotara മുഴുവനും", done: "ഇപ്പോൾ Imotara മുഴുവൻ {name} ഭാഷയിലാണ്.", close: "അടയ്ക്കുക" },
  gu: { language: "ભાષા", title: "તમારી ભાષા પસંદ કરો", forAll: "આખા Imotara માટે", done: "હવે આખું Imotara {name} ભાષામાં છે.", close: "બંધ કરો" },
  pa: { language: "ਭਾਸ਼ਾ", title: "ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ", forAll: "ਪੂਰੇ Imotara ਲਈ", done: "ਹੁਣ ਪੂਰਾ Imotara {name} ਵਿੱਚ ਹੈ।", close: "ਬੰਦ ਕਰੋ" },
  or: { language: "ଭାଷା", title: "ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ", forAll: "ସମଗ୍ର Imotara ପାଇଁ", done: "ଏବେ ସମଗ୍ର Imotara {name} ଭାଷାରେ ଅଛି।", close: "ବନ୍ଦ କରନ୍ତୁ" },
  ur: { language: "زبان", title: "اپنی زبان منتخب کریں", forAll: "پورے Imotara کے لیے", done: "اب پورا Imotara {name} میں ہے۔", close: "بند کریں" },
  ar: { language: "اللغة", title: "اختر لغتك", forAll: "لكل Imotara", done: "أصبح Imotara كله الآن باللغة {name}.", close: "إغلاق" },
  he: { language: "שפה", title: "בחרו את השפה שלכם", forAll: "לכל Imotara", done: "כל Imotara עכשיו בשפה: {name}.", close: "סגירה" },
  zh: { language: "语言", title: "选择你的语言", forAll: "适用于整个 Imotara", done: "整个 Imotara 现在使用{name}。", close: "关闭" },
  ja: { language: "言語", title: "言語を選んでください", forAll: "Imotara 全体に適用されます", done: "Imotara 全体が{name}になりました。", close: "閉じる" },
  id: { language: "Bahasa", title: "Pilih bahasamu", forAll: "untuk seluruh Imotara", done: "Seluruh Imotara sekarang dalam {name}.", close: "Tutup" },
  es: { language: "Idioma", title: "Elige tu idioma", forAll: "para todo Imotara", done: "Todo Imotara está ahora en {name}.", close: "Cerrar" },
  fr: { language: "Langue", title: "Choisissez votre langue", forAll: "pour tout Imotara", done: "Tout Imotara est maintenant en {name}.", close: "Fermer" },
  de: { language: "Sprache", title: "Wähle deine Sprache", forAll: "für ganz Imotara", done: "Ganz Imotara ist jetzt auf {name}.", close: "Schließen" },
  pt: { language: "Idioma", title: "Escolha o seu idioma", forAll: "para todo o Imotara", done: "Todo o Imotara está agora em {name}.", close: "Fechar" },
  ru: { language: "Язык", title: "Выберите язык", forAll: "для всего Imotara", done: "Теперь весь Imotara на языке: {name}.", close: "Закрыть" },
};

export function langSheetStrings(lang: string | null | undefined): LangSheetUi {
  return T[String(lang ?? "")] ?? T.en;
}

export const LANG_SHEET_CODES = Object.keys(T);
