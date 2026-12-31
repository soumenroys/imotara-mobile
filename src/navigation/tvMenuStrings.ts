// #368 (owner 31 Dec 2026, TV menu "A · Same as website"): the few TV menu words that no other file has yet.
// Everything else in the TV ••• panel comes from menuStrings (the website menu words), topBarStrings,
// the Settings screen words (sign in with your phone, Light / Dark) and shareCopy — all 22 languages.
export interface TvMenuUi { unsent: string; grief: string; griefExit: string }

const T: Record<string, TvMenuUi> = {
  en: { unsent: "Unsent letter", grief: "Grief & loss space", griefExit: "Leave grief & loss space" },
  bn: { unsent: "না-পাঠানো চিঠি", grief: "শোক ও হারানোর জায়গা", griefExit: "শোকের জায়গা থেকে বেরোও" },
  hi: { unsent: "बिना भेजा ख़त", grief: "दुख और खोने की जगह", griefExit: "दुख की जगह से बाहर आओ" },
  mr: { unsent: "न पाठवलेलं पत्र", grief: "दुःख आणि गमावण्याची जागा", griefExit: "दुःखाच्या जागेतून बाहेर या" },
  gu: { unsent: "ન મોકલેલો પત્ર", grief: "શોક અને ગુમાવવાની જગ્યા", griefExit: "શોકની જગ્યામાંથી બહાર આવો" },
  pa: { unsent: "ਨਾ ਭੇਜੀ ਚਿੱਠੀ", grief: "ਦੁੱਖ ਅਤੇ ਗੁਆਉਣ ਦੀ ਥਾਂ", griefExit: "ਦੁੱਖ ਦੀ ਥਾਂ ਤੋਂ ਬਾਹਰ ਆਓ" },
  or: { unsent: "ପଠାଯାଇନଥିବା ଚିଠି", grief: "ଶୋକ ଓ ହରାଇବାର ସ୍ଥାନ", griefExit: "ଶୋକ ସ୍ଥାନରୁ ବାହାରନ୍ତୁ" },
  ta: { unsent: "அனுப்பாத கடிதம்", grief: "துயரமும் இழப்பும் பேசும் இடம்", griefExit: "துயர இடத்திலிருந்து வெளியேறு" },
  te: { unsent: "పంపని ఉత్తరం", grief: "దుఃఖం, కోల్పోయిన బాధ కోసం చోటు", griefExit: "దుఃఖ చోటు నుంచి బయటకు" },
  kn: { unsent: "ಕಳುಹಿಸದ ಪತ್ರ", grief: "ದುಃಖ ಮತ್ತು ಕಳೆದುಕೊಂಡ ನೋವಿನ ಸ್ಥಳ", griefExit: "ದುಃಖದ ಸ್ಥಳದಿಂದ ಹೊರಬನ್ನಿ" },
  ml: { unsent: "അയയ്ക്കാത്ത കത്ത്", grief: "ദുഃഖവും നഷ്ടവും പങ്കിടാനുള്ള ഇടം", griefExit: "ദുഃഖ ഇടത്തിൽ നിന്ന് പുറത്തുകടക്കുക" },
  ur: { unsent: "نہ بھیجا گیا خط", grief: "غم اور بچھڑنے کی جگہ", griefExit: "غم کی جگہ سے باہر آئیں" },
  ar: { unsent: "رسالة لم تُرسل", grief: "مساحة الحزن والفقد", griefExit: "الخروج من مساحة الحزن" },
  he: { unsent: "מכתב שלא נשלח", grief: "מרחב לאבל ואובדן", griefExit: "יציאה ממרחב האבל" },
  es: { unsent: "Carta no enviada", grief: "Espacio de duelo y pérdida", griefExit: "Salir del espacio de duelo" },
  fr: { unsent: "Lettre jamais envoyée", grief: "Espace deuil et perte", griefExit: "Quitter l'espace deuil" },
  pt: { unsent: "Carta não enviada", grief: "Espaço de luto e perda", griefExit: "Sair do espaço de luto" },
  de: { unsent: "Ungesendeter Brief", grief: "Raum für Trauer und Verlust", griefExit: "Trauerraum verlassen" },
  ru: { unsent: "Неотправленное письмо", grief: "Место для горя и утраты", griefExit: "Выйти из места для горя" },
  id: { unsent: "Surat yang tak terkirim", grief: "Ruang duka dan kehilangan", griefExit: "Keluar dari ruang duka" },
  zh: { unsent: "未寄出的信", grief: "悲伤与失去的空间", griefExit: "离开悲伤空间" },
  ja: { unsent: "送らない手紙", grief: "悲しみと喪失の場所", griefExit: "悲しみの場所を出る" },
};

export const TV_MENU_LANGS = Object.keys(T);

export function tvMenuStrings(lang: string | null | undefined): TvMenuUi {
  const code = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
  return T[code] ?? T.en;
}
