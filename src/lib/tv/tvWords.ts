// Words on the TV Talk panel (board #290, 20 Dec 2026) — all 22 languages + English.
// Shown while a voice is heard — pauses are fine, OK sends.
export const TV_KEEP_TALKING: Readonly<Record<string, string>> = {
    en: "Keep talking… press OK when done",
    hi: "बोलते रहो… पूरा होने पर OK दबाओ",
    bn: "বলতে থাকো… শেষ হলে OK চাপো",
    mr: "बोलत राहा… झाल्यावर OK दाबा",
    ta: "தொடர்ந்து பேசுங்கள்… முடிந்ததும் OK அழுத்துங்கள்",
    te: "మాట్లాడుతూ ఉండండి… అయ్యాక OK నొక్కండి",
    gu: "બોલતા રહો… પૂરું થાય ત્યારે OK દબાવો",
    pa: "ਬੋਲਦੇ ਰਹੋ… ਪੂਰਾ ਹੋਣ 'ਤੇ OK ਦਬਾਓ",
    kn: "ಮಾತನಾಡುತ್ತಿರಿ… ಮುಗಿದ ಮೇಲೆ OK ಒತ್ತಿ",
    ml: "സംസാരിച്ചോളൂ… കഴിഞ്ഞാൽ OK അമർത്തൂ",
    or: "କହିଚାଲ… ଶେଷ ହେଲେ OK ଦବାଅ",
    ur: "بولتے رہیں… مکمل ہونے پر OK دبائیں",
    ar: "تابع الكلام… واضغط OK عند الانتهاء",
    he: "אפשר להמשיך לדבר… בסוף לוחצים OK",
    ru: "Говорите… в конце нажмите OK",
    zh: "请继续说…说完按 OK",
    ja: "続けてどうぞ…終わったら OK を押してください",
    es: "Sigue hablando… al terminar, pulsa OK",
    fr: "Continuez… appuyez sur OK à la fin",
    de: "Sprich weiter… am Ende OK drücken",
    pt: "Continue falando… no fim, aperte OK",
    id: "Silakan lanjut… tekan OK jika selesai",
};

function pick(table: Readonly<Record<string, string>>, lang: string | null | undefined): string {
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return table[base] ?? table.en;
}
export const tvKeepTalking = (lang: string | null | undefined) => pick(TV_KEEP_TALKING, lang);

// Under the TV self-view (webcam): only a mirror, nothing recorded.
export const TV_SELF_VIEW_NOTE: Readonly<Record<string, string>> = {
    en: "Only on this screen · nothing is recorded",
    hi: "सिर्फ़ इस स्क्रीन पर · कुछ भी रिकॉर्ड नहीं होता",
    bn: "শুধু এই স্ক্রিনে · কিছুই রেকর্ড হয় না",
    mr: "फक्त या स्क्रीनवर · काहीही रेकॉर्ड होत नाही",
    ta: "இந்தத் திரையில் மட்டும் · எதுவும் பதிவாகாது",
    te: "ఈ తెరపై మాత్రమే · ఏదీ రికార్డ్ కాదు",
    gu: "ફક્ત આ સ્ક્રીન પર · કંઈ રેકોર્ડ થતું નથી",
    pa: "ਸਿਰਫ਼ ਇਸ ਸਕ੍ਰੀਨ 'ਤੇ · ਕੁਝ ਵੀ ਰਿਕਾਰਡ ਨਹੀਂ ਹੁੰਦਾ",
    kn: "ಈ ಪರದೆಯಲ್ಲಿ ಮಾತ್ರ · ಏನೂ ರೆಕಾರ್ಡ್ ಆಗುವುದಿಲ್ಲ",
    ml: "ഈ സ്ക്രീനിൽ മാത്രം · ഒന്നും റെക്കോർഡ് ചെയ്യുന്നില്ല",
    or: "କେବଳ ଏହି ସ୍କ୍ରିନରେ · କିଛି ରେକର୍ଡ ହୁଏ ନାହିଁ",
    ur: "صرف اس اسکرین پر · کچھ بھی ریکارڈ نہیں ہوتا",
    ar: "على هذه الشاشة فقط · لا يُسجَّل شيء",
    he: "רק על המסך הזה · שום דבר לא מוקלט",
    ru: "Только на этом экране · ничего не записывается",
    zh: "仅显示在此屏幕上 · 不会录制任何内容",
    ja: "この画面に映るだけ · 録画はされません",
    es: "Solo en esta pantalla · no se graba nada",
    fr: "Seulement sur cet écran · rien n'est enregistré",
    de: "Nur auf diesem Bildschirm · nichts wird aufgezeichnet",
    pt: "Só nesta tela · nada é gravado",
    id: "Hanya di layar ini · tidak ada yang direkam",
};
export const tvSelfViewNote = (lang: string | null | undefined) => pick(TV_SELF_VIEW_NOTE, lang);
