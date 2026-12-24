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

// Talk pressed, the microphone is still opening (remote mic takes 2–8 s on some TVs) — wait.
export const TV_ONE_MOMENT: Readonly<Record<string, string>> = {
    en: "One moment…", hi: "एक पल…", bn: "এক মুহূর্ত…", mr: "एक क्षण…", ta: "ஒரு நொடி…",
    te: "ఒక్క క్షణం…", gu: "એક પળ…", pa: "ਇੱਕ ਪਲ…", kn: "ಒಂದು ಕ್ಷಣ…", ml: "ഒരു നിമിഷം…",
    or: "ଗୋଟିଏ ମୁହୂର୍ତ୍ତ…", ur: "ایک لمحہ…", ar: "لحظة…", he: "רגע…", ru: "Секунду…",
    zh: "请稍候…", ja: "少々お待ちください…", es: "Un momento…", fr: "Un instant…", de: "Einen Moment…",
    pt: "Um momento…", id: "Sebentar…",
};
export const tvOneMoment = (lang: string | null | undefined) => pick(TV_ONE_MOMENT, lang);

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

// A webcam is plugged in (the TV lists a USB video device) but the TV's camera system never
// offers it. Owner's Haier TV 24 Dec 2026: restarts and re-plugging did nothing, another USB
// port worked at once ⇒ tell the person the one thing that helped.
export const TV_CAMERA_PORT_TIP: Readonly<Record<string, string>> = {
    en: "Camera plugged in but not showing? Try another USB port on the TV.",
    hi: "कैमरा लगा है पर दिख नहीं रहा? टीवी के किसी दूसरे USB पोर्ट में लगाकर देखो।",
    bn: "ক্যামেরা লাগানো আছে কিন্তু দেখা যাচ্ছে না? টিভির অন্য একটা USB পোর্টে লাগিয়ে দেখো।",
    mr: "कॅमेरा लावलेला आहे पण दिसत नाही? टीव्हीच्या दुसऱ्या USB पोर्टमध्ये लावून पाहा.",
    ta: "கேமரா இணைக்கப்பட்டும் தெரியவில்லையா? டிவியின் வேறு USB போர்ட்டில் இணைத்துப் பாருங்கள்.",
    te: "కెమెరా పెట్టినా కనిపించడం లేదా? టీవీలోని మరో USB పోర్ట్‌లో పెట్టి చూడండి.",
    gu: "કૅમેરા લગાવ્યો છે પણ દેખાતો નથી? ટીવીના બીજા USB પોર્ટમાં લગાવી જુઓ.",
    pa: "ਕੈਮਰਾ ਲੱਗਾ ਹੈ ਪਰ ਦਿਖ ਨਹੀਂ ਰਿਹਾ? ਟੀਵੀ ਦੇ ਕਿਸੇ ਹੋਰ USB ਪੋਰਟ ਵਿੱਚ ਲਗਾ ਕੇ ਦੇਖੋ।",
    kn: "ಕ್ಯಾಮೆರಾ ಜೋಡಿಸಿದ್ದರೂ ಕಾಣುತ್ತಿಲ್ಲವೇ? ಟಿವಿಯ ಇನ್ನೊಂದು USB ಪೋರ್ಟ್‌ಗೆ ಜೋಡಿಸಿ ನೋಡಿ.",
    ml: "ക്യാമറ ഘടിപ്പിച്ചിട്ടും കാണുന്നില്ലേ? ടിവിയിലെ മറ്റൊരു USB പോർട്ടിൽ ഘടിപ്പിച്ചു നോക്കൂ.",
    or: "କ୍ୟାମେରା ଲଗାଯାଇଛି କିନ୍ତୁ ଦେଖାଯାଉନାହିଁ? ଟିଭିର ଅନ୍ୟ ଏକ USB ପୋର୍ଟରେ ଲଗାଇ ଦେଖ।",
    ur: "کیمرہ لگا ہے مگر نظر نہیں آ رہا؟ ٹی وی کے کسی دوسرے USB پورٹ میں لگا کر دیکھیں۔",
    ar: "الكاميرا موصولة لكنها لا تظهر؟ جرّب منفذ USB آخر في التلفاز.",
    he: "המצלמה מחוברת אבל לא מופיעה? כדאי לנסות יציאת USB אחרת בטלוויזיה.",
    ru: "Камера подключена, но не видна? Попробуйте другой USB-порт телевизора.",
    zh: "摄像头已插上但没有显示？请试试电视上的另一个 USB 接口。",
    ja: "カメラをつないでいるのに映りませんか？テレビの別の USB 端子に差してみてください。",
    es: "¿La cámara está conectada pero no aparece? Prueba otro puerto USB del televisor.",
    fr: "La caméra est branchée mais n'apparaît pas ? Essayez un autre port USB du téléviseur.",
    de: "Kamera angeschlossen, aber kein Bild? Versuche einen anderen USB-Anschluss am Fernseher.",
    pt: "A câmera está ligada mas não aparece? Tente outra porta USB da TV.",
    id: "Kamera sudah terpasang tapi tidak muncul? Coba colokkan ke port USB lain di TV.",
};
export const tvCameraPortTip = (lang: string | null | undefined) => pick(TV_CAMERA_PORT_TIP, lang);

// Talk pressed but the microphone gives pure digital silence — a remote without a mic and
// nothing plugged in (#290, owner 20 Dec: camera if possible, else a USB mic must work).
export const TV_NO_MIC: Readonly<Record<string, string>> = {
    en: "I can't hear anything. If your remote has no microphone, plug in a USB microphone or a webcam with a mic. You can also type.",
    hi: "मुझे कुछ सुनाई नहीं दे रहा। अगर तुम्हारे रिमोट में माइक्रोफ़ोन नहीं है, तो USB माइक्रोफ़ोन या माइक वाला वेबकैम लगाओ। तुम टाइप भी कर सकते हो।",
    bn: "আমি কিছু শুনতে পাচ্ছি না। তোমার রিমোটে মাইক্রোফোন না থাকলে একটা USB মাইক্রোফোন বা মাইক-সহ ওয়েবক্যাম লাগাও। চাইলে টাইপও করতে পারো।",
    mr: "मला काहीच ऐकू येत नाही. तुमच्या रिमोटमध्ये मायक्रोफोन नसेल, तर USB मायक्रोफोन किंवा माइक असलेला वेबकॅम लावा. तुम्ही टाइपही करू शकता.",
    ta: "எனக்கு எதுவும் கேட்கவில்லை. உங்கள் ரிமோட்டில் மைக்ரோஃபோன் இல்லையென்றால், USB மைக்ரோஃபோன் அல்லது மைக் உள்ள வெப்கேமை இணைக்கவும். நீங்கள் தட்டச்சும் செய்யலாம்.",
    te: "నాకు ఏమీ వినిపించడం లేదు. మీ రిమోట్‌లో మైక్రోఫోన్ లేకపోతే, USB మైక్రోఫోన్ లేదా మైక్ ఉన్న వెబ్‌క్యామ్‌ను పెట్టండి. మీరు టైప్ కూడా చేయవచ్చు.",
    gu: "મને કંઈ સંભળાતું નથી. તમારા રિમોટમાં માઇક્રોફોન ન હોય, તો USB માઇક્રોફોન અથવા માઇકવાળો વેબકૅમ લગાવો. તમે ટાઇપ પણ કરી શકો છો.",
    pa: "ਮੈਨੂੰ ਕੁਝ ਸੁਣਾਈ ਨਹੀਂ ਦੇ ਰਿਹਾ। ਜੇ ਤੁਹਾਡੇ ਰਿਮੋਟ ਵਿੱਚ ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਨਹੀਂ ਹੈ, ਤਾਂ USB ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਜਾਂ ਮਾਈਕ ਵਾਲਾ ਵੈੱਬਕੈਮ ਲਗਾਓ। ਤੁਸੀਂ ਟਾਈਪ ਵੀ ਕਰ ਸਕਦੇ ਹੋ।",
    kn: "ನನಗೆ ಏನೂ ಕೇಳಿಸುತ್ತಿಲ್ಲ. ನಿಮ್ಮ ರಿಮೋಟ್‌ನಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಇಲ್ಲದಿದ್ದರೆ, USB ಮೈಕ್ರೊಫೋನ್ ಅಥವಾ ಮೈಕ್ ಇರುವ ವೆಬ್‌ಕ್ಯಾಮ್ ಅನ್ನು ಜೋಡಿಸಿ. ನೀವು ಟೈಪ್ ಕೂಡ ಮಾಡಬಹುದು.",
    ml: "എനിക്ക് ഒന്നും കേൾക്കുന്നില്ല. നിങ്ങളുടെ റിമോട്ടിൽ മൈക്രോഫോൺ ഇല്ലെങ്കിൽ, USB മൈക്രോഫോണോ മൈക്കുള്ള വെബ്‌ക്യാമോ ഘടിപ്പിക്കൂ. നിങ്ങൾക്ക് ടൈപ്പ് ചെയ്യാനും കഴിയും.",
    or: "ମୁଁ କିଛି ଶୁଣିପାରୁନାହିଁ। ତୁମ ରିମୋଟରେ ମାଇକ୍ରୋଫୋନ ନ ଥିଲେ, ଗୋଟିଏ USB ମାଇକ୍ରୋଫୋନ କିମ୍ବା ମାଇକ ଥିବା ୱେବକ୍ୟାମ ଲଗାଅ। ଚାହିଁଲେ ଟାଇପ ମଧ୍ୟ କରିପାରିବ।",
    ur: "مجھے کچھ سنائی نہیں دے رہا۔ اگر آپ کے ریموٹ میں مائیکروفون نہیں ہے تو USB مائیکروفون یا مائیک والا ویب کیم لگائیں۔ آپ ٹائپ بھی کر سکتے ہیں۔",
    ar: "لا أسمع شيئًا. إذا لم يكن في جهاز التحكم ميكروفون، فوصِّل ميكروفون USB أو كاميرا ويب فيها ميكروفون. يمكنك الكتابة أيضًا.",
    he: "לא נשמע כלום. אם אין מיקרופון בשלט, אפשר לחבר מיקרופון USB או מצלמת רשת עם מיקרופון. אפשר גם להקליד.",
    ru: "Мне ничего не слышно. Если в пульте нет микрофона, подключите USB-микрофон или веб-камеру с микрофоном. Можно и напечатать.",
    zh: "我听不到任何声音。如果您的遥控器没有麦克风，请接上 USB 麦克风或带麦克风的摄像头。您也可以打字。",
    ja: "何も聞こえません。リモコンにマイクがない場合は、USBマイクかマイク付きのウェブカメラをつないでください。文字で入力することもできます。",
    es: "No oigo nada. Si tu control remoto no tiene micrófono, conecta un micrófono USB o una webcam con micrófono. También puedes escribir.",
    fr: "Je n'entends rien. Si votre télécommande n'a pas de micro, branchez un micro USB ou une webcam avec micro. Vous pouvez aussi écrire.",
    de: "Ich höre nichts. Wenn deine Fernbedienung kein Mikrofon hat, schließ ein USB-Mikrofon oder eine Webcam mit Mikrofon an. Du kannst auch tippen.",
    pt: "Não estou ouvindo nada. Se o seu controle remoto não tem microfone, conecte um microfone USB ou uma webcam com microfone. Você também pode digitar.",
    id: "Aku tidak mendengar apa pun. Kalau remote-mu tidak punya mikrofon, pasang mikrofon USB atau webcam yang ada mikrofonnya. Kamu juga bisa mengetik.",
};
export const tvNoMic = (lang: string | null | undefined) => pick(TV_NO_MIC, lang);

// "Sign in with your phone" on the TV (#290, owner 20 Dec: all phone ways + QR like Netflix).
export type TvPhoneSignInWords = {
    button: string;   // the entry button in the sign-in sheets / Settings
    title: string;
    scan: string;     // under the QR
    orType: string;   // before "imotara.com/tv" + the code
    waiting: string;
    done: string;
    failed: string;
    other: string;    // email instead
    close: string;
};

export const TV_PHONE_SIGN_IN: Readonly<Record<string, TvPhoneSignInWords>> = {
    en: { button: "Sign in with your phone", title: "Sign in with your phone", scan: "Scan with your phone's camera", orType: "Or open this on your phone and enter the code:", waiting: "Waiting for your phone…", done: "Signed in", failed: "Could not get a code. Check the internet and try again.", other: "Use email instead", close: "Not now" },
    hi: { button: "फ़ोन से साइन इन करो", title: "फ़ोन से साइन इन करो", scan: "फ़ोन के कैमरे से स्कैन करो", orType: "या फ़ोन पर यह खोलो और कोड डालो:", waiting: "फ़ोन का इंतज़ार है…", done: "साइन इन हो गया", failed: "कोड नहीं मिला। इंटरनेट देखो और फिर से कोशिश करो।", other: "ईमेल से करो", close: "अभी नहीं" },
    bn: { button: "ফোন দিয়ে সাইন ইন করো", title: "ফোন দিয়ে সাইন ইন করো", scan: "ফোনের ক্যামেরা দিয়ে স্ক্যান করো", orType: "অথবা ফোনে এটা খুলে কোডটা লেখো:", waiting: "ফোনের জন্য অপেক্ষা করছি…", done: "সাইন ইন হয়ে গেছে", failed: "কোড পাওয়া গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।", other: "ইমেল দিয়ে করো", close: "এখন না" },
    mr: { button: "फोनने साइन इन करा", title: "फोनने साइन इन करा", scan: "फोनच्या कॅमेऱ्याने स्कॅन करा", orType: "किंवा फोनवर हे उघडा आणि कोड टाका:", waiting: "फोनची वाट पाहत आहे…", done: "साइन इन झाले", failed: "कोड मिळाला नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.", other: "ईमेलने करा", close: "आत्ता नको" },
    ta: { button: "போன் மூலம் உள்நுழையுங்கள்", title: "போன் மூலம் உள்நுழையுங்கள்", scan: "போன் கேமராவால் ஸ்கேன் செய்யுங்கள்", orType: "அல்லது போனில் இதைத் திறந்து குறியீட்டை உள்ளிடுங்கள்:", waiting: "போனுக்காகக் காத்திருக்கிறது…", done: "உள்நுழைந்துவிட்டீர்கள்", failed: "குறியீடு கிடைக்கவில்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயலுங்கள்.", other: "மின்னஞ்சல் மூலம்", close: "இப்போது வேண்டாம்" },
    te: { button: "ఫోన్‌తో సైన్ ఇన్ చేయండి", title: "ఫోన్‌తో సైన్ ఇన్ చేయండి", scan: "ఫోన్ కెమెరాతో స్కాన్ చేయండి", orType: "లేదా ఫోన్‌లో ఇది తెరిచి కోడ్ నమోదు చేయండి:", waiting: "ఫోన్ కోసం ఎదురుచూస్తోంది…", done: "సైన్ ఇన్ అయింది", failed: "కోడ్ రాలేదు. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.", other: "ఈమెయిల్‌తో చేయండి", close: "ఇప్పుడు కాదు" },
    gu: { button: "ફોનથી સાઇન ઇન કરો", title: "ફોનથી સાઇન ઇન કરો", scan: "ફોનના કૅમેરાથી સ્કૅન કરો", orType: "અથવા ફોન પર આ ખોલો અને કોડ લખો:", waiting: "ફોનની રાહ જોઈએ છીએ…", done: "સાઇન ઇન થઈ ગયું", failed: "કોડ ન મળ્યો. ઇન્ટરનેટ તપાસી ફરી પ્રયાસ કરો.", other: "ઈમેલથી કરો", close: "હમણાં નહીં" },
    pa: { button: "ਫ਼ੋਨ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ", title: "ਫ਼ੋਨ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ", scan: "ਫ਼ੋਨ ਦੇ ਕੈਮਰੇ ਨਾਲ ਸਕੈਨ ਕਰੋ", orType: "ਜਾਂ ਫ਼ੋਨ 'ਤੇ ਇਹ ਖੋਲ੍ਹੋ ਅਤੇ ਕੋਡ ਪਾਓ:", waiting: "ਫ਼ੋਨ ਦੀ ਉਡੀਕ ਹੈ…", done: "ਸਾਈਨ ਇਨ ਹੋ ਗਿਆ", failed: "ਕੋਡ ਨਹੀਂ ਮਿਲਿਆ। ਇੰਟਰਨੈੱਟ ਦੇਖ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।", other: "ਈਮੇਲ ਨਾਲ ਕਰੋ", close: "ਹੁਣ ਨਹੀਂ" },
    kn: { button: "ಫೋನ್ ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ", title: "ಫೋನ್ ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ", scan: "ಫೋನ್ ಕ್ಯಾಮೆರಾದಿಂದ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ", orType: "ಅಥವಾ ಫೋನ್‌ನಲ್ಲಿ ಇದನ್ನು ತೆರೆದು ಕೋಡ್ ನಮೂದಿಸಿ:", waiting: "ಫೋನ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ…", done: "ಸೈನ್ ಇನ್ ಆಯಿತು", failed: "ಕೋಡ್ ಸಿಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", other: "ಇಮೇಲ್ ಮೂಲಕ", close: "ಈಗ ಬೇಡ" },
    ml: { button: "ഫോൺ വഴി സൈൻ ഇൻ ചെയ്യൂ", title: "ഫോൺ വഴി സൈൻ ഇൻ ചെയ്യൂ", scan: "ഫോൺ ക്യാമറ കൊണ്ട് സ്കാൻ ചെയ്യൂ", orType: "അല്ലെങ്കിൽ ഫോണിൽ ഇത് തുറന്ന് കോഡ് നൽകൂ:", waiting: "ഫോണിനായി കാത്തിരിക്കുന്നു…", done: "സൈൻ ഇൻ ആയി", failed: "കോഡ് കിട്ടിയില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കൂ.", other: "ഇമെയിൽ വഴി", close: "ഇപ്പോൾ വേണ്ട" },
    or: { button: "ଫୋନରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ", title: "ଫୋନରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ", scan: "ଫୋନ କ୍ୟାମେରାରେ ସ୍କାନ୍ କରନ୍ତୁ", orType: "କିମ୍ବା ଫୋନରେ ଏହା ଖୋଲି କୋଡ୍ ଦିଅନ୍ତୁ:", waiting: "ଫୋନ ପାଇଁ ଅପେକ୍ଷା…", done: "ସାଇନ୍ ଇନ୍ ହୋଇଗଲା", failed: "କୋଡ୍ ମିଳିଲା ନାହିଁ। ଇଣ୍ଟରନେଟ୍ ଦେଖି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।", other: "ଇମେଲରେ କରନ୍ତୁ", close: "ଏବେ ନୁହେଁ" },
    ur: { button: "فون سے سائن ان کریں", title: "فون سے سائن ان کریں", scan: "فون کے کیمرے سے اسکین کریں", orType: "یا فون پر یہ کھولیں اور کوڈ لکھیں:", waiting: "فون کا انتظار ہے…", done: "سائن ان ہو گیا", failed: "کوڈ نہیں ملا۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں۔", other: "ای میل سے کریں", close: "ابھی نہیں" },
    ar: { button: "سجّل الدخول بهاتفك", title: "سجّل الدخول بهاتفك", scan: "امسح الرمز بكاميرا هاتفك", orType: "أو افتح هذا على هاتفك وأدخل الرمز:", waiting: "في انتظار هاتفك…", done: "تم تسجيل الدخول", failed: "تعذّر الحصول على رمز. تحقّق من الإنترنت وحاول مرة أخرى.", other: "استخدم البريد الإلكتروني", close: "ليس الآن" },
    he: { button: "התחברות עם הטלפון", title: "התחברות עם הטלפון", scan: "סרקו עם מצלמת הטלפון", orType: "או פתחו את זה בטלפון והקלידו את הקוד:", waiting: "ממתינים לטלפון…", done: "מחובר", failed: "לא התקבל קוד. בדקו את האינטרנט ונסו שוב.", other: "התחברות עם אימייל", close: "לא עכשיו" },
    ru: { button: "Войти через телефон", title: "Вход через телефон", scan: "Отсканируйте камерой телефона", orType: "Или откройте это на телефоне и введите код:", waiting: "Ждём ваш телефон…", done: "Вход выполнен", failed: "Не удалось получить код. Проверьте интернет и попробуйте снова.", other: "Войти по email", close: "Не сейчас" },
    zh: { button: "用手机登录", title: "用手机登录", scan: "用手机相机扫描", orType: "或在手机上打开此网址并输入代码：", waiting: "正在等待你的手机…", done: "已登录", failed: "无法获取代码。请检查网络后重试。", other: "改用邮箱", close: "暂不" },
    ja: { button: "スマートフォンでサインイン", title: "スマートフォンでサインイン", scan: "スマートフォンのカメラでスキャン", orType: "またはスマートフォンでこちらを開き、コードを入力：", waiting: "スマートフォンを待っています…", done: "サインインしました", failed: "コードを取得できませんでした。インターネット接続を確認して、もう一度お試しください。", other: "メールでサインイン", close: "今はしない" },
    es: { button: "Inicia sesión con tu móvil", title: "Inicia sesión con tu móvil", scan: "Escanea con la cámara del móvil", orType: "O abre esto en tu móvil y escribe el código:", waiting: "Esperando a tu móvil…", done: "Sesión iniciada", failed: "No se pudo obtener un código. Revisa internet y vuelve a intentarlo.", other: "Usar email", close: "Ahora no" },
    fr: { button: "Se connecter avec son téléphone", title: "Connexion avec votre téléphone", scan: "Scannez avec l'appareil photo du téléphone", orType: "Ou ouvrez ceci sur votre téléphone et saisissez le code :", waiting: "En attente de votre téléphone…", done: "Connecté", failed: "Impossible d'obtenir un code. Vérifiez internet et réessayez.", other: "Utiliser l'e-mail", close: "Pas maintenant" },
    de: { button: "Mit dem Handy anmelden", title: "Mit dem Handy anmelden", scan: "Mit der Handykamera scannen", orType: "Oder öffne das auf dem Handy und gib den Code ein:", waiting: "Warte auf dein Handy…", done: "Angemeldet", failed: "Kein Code erhalten. Prüfe das Internet und versuche es erneut.", other: "Per E-Mail", close: "Nicht jetzt" },
    pt: { button: "Entrar com o celular", title: "Entrar com o celular", scan: "Escaneie com a câmera do celular", orType: "Ou abra isto no celular e digite o código:", waiting: "Aguardando o seu celular…", done: "Conectado", failed: "Não foi possível obter um código. Verifique a internet e tente de novo.", other: "Usar e-mail", close: "Agora não" },
    id: { button: "Masuk dengan ponsel", title: "Masuk dengan ponsel", scan: "Pindai dengan kamera ponsel", orType: "Atau buka ini di ponsel dan masukkan kodenya:", waiting: "Menunggu ponsel Anda…", done: "Sudah masuk", failed: "Gagal mendapat kode. Periksa internet lalu coba lagi.", other: "Pakai email", close: "Nanti saja" },
};

export function tvPhoneSignInWords(lang: string | null | undefined): TvPhoneSignInWords {
    const base = String(lang ?? "").toLowerCase().split(/[-_]/)[0];
    return TV_PHONE_SIGN_IN[base] ?? TV_PHONE_SIGN_IN.en;
}

// Mode C — "voice first" TV screen (#290, owner 20 Dec: mock-up C as a second mode).
export type TvVoiceFirstWords = {
    wholeChat: string;  // ◀ button: see the whole chat (screen B)
    youSaid: string;    // small line above the reply: You said: "…"
    voiceFirst: string; // button on screen B to go back to the voice-first screen
    setting: string;    // Settings row title
    modeChat: string;   // Settings choice B
    modeVoice: string;  // Settings choice C
    history: string;    // top-bar button (Mode C)
    settings: string;   // top-bar button (Mode C)
};
export const TV_VOICE_FIRST: Readonly<Record<string, TvVoiceFirstWords>> = {
    en: { wholeChat: "Whole chat", youSaid: "You said", voiceFirst: "Voice-first screen", setting: "TV screen", modeChat: "Chat + picture", modeVoice: "Voice first", history: "History", settings: "Settings" },
    hi: { wholeChat: "पूरी बातचीत", youSaid: "तुमने कहा", voiceFirst: "आवाज़ वाली स्क्रीन", setting: "टीवी स्क्रीन", modeChat: "चैट + तस्वीर", modeVoice: "आवाज़ पहले", history: "इतिहास", settings: "सेटिंग्स" },
    bn: { wholeChat: "পুরো কথোপকথন", youSaid: "তুমি বললে", voiceFirst: "কণ্ঠ-প্রধান স্ক্রিন", setting: "টিভি স্ক্রিন", modeChat: "চ্যাট + ছবি", modeVoice: "কণ্ঠ-প্রধান", history: "ইতিহাস", settings: "সেটিংস" },
    mr: { wholeChat: "संपूर्ण संभाषण", youSaid: "तुम्ही म्हणालात", voiceFirst: "आवाज-प्रधान स्क्रीन", setting: "टीव्ही स्क्रीन", modeChat: "चॅट + चित्र", modeVoice: "आवाज-प्रधान", history: "इतिहास", settings: "सेटिंग्ज" },
    ta: { wholeChat: "முழு உரையாடல்", youSaid: "நீங்கள் சொன்னது", voiceFirst: "குரல் முதன்மைத் திரை", setting: "டிவி திரை", modeChat: "உரையாடல் + படம்", modeVoice: "குரல் முதன்மை", history: "வரலாறு", settings: "அமைப்புகள்" },
    te: { wholeChat: "పూర్తి సంభాషణ", youSaid: "మీరు చెప్పింది", voiceFirst: "వాయిస్ ప్రధాన స్క్రీన్", setting: "టీవీ స్క్రీన్", modeChat: "చాట్ + చిత్రం", modeVoice: "వాయిస్ ప్రధానం", history: "చరిత్ర", settings: "సెట్టింగ్‌లు" },
    gu: { wholeChat: "આખી વાતચીત", youSaid: "તમે કહ્યું", voiceFirst: "અવાજ-પ્રધાન સ્ક્રીન", setting: "ટીવી સ્ક્રીન", modeChat: "ચેટ + ચિત્ર", modeVoice: "અવાજ-પ્રધાન", history: "ઇતિહાસ", settings: "સેટિંગ્સ" },
    pa: { wholeChat: "ਪੂਰੀ ਗੱਲਬਾਤ", youSaid: "ਤੁਸੀਂ ਕਿਹਾ", voiceFirst: "ਆਵਾਜ਼-ਪ੍ਰਧਾਨ ਸਕ੍ਰੀਨ", setting: "ਟੀਵੀ ਸਕ੍ਰੀਨ", modeChat: "ਚੈਟ + ਤਸਵੀਰ", modeVoice: "ਆਵਾਜ਼-ਪ੍ਰਧਾਨ", history: "ਇਤਿਹਾਸ", settings: "ਸੈਟਿੰਗਾਂ" },
    kn: { wholeChat: "ಪೂರ್ಣ ಸಂಭಾಷಣೆ", youSaid: "ನೀವು ಹೇಳಿದ್ದು", voiceFirst: "ಧ್ವನಿ-ಪ್ರಧಾನ ಪರದೆ", setting: "ಟಿವಿ ಪರದೆ", modeChat: "ಚಾಟ್ + ಚಿತ್ರ", modeVoice: "ಧ್ವನಿ-ಪ್ರಧಾನ", history: "ಇತಿಹಾಸ", settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು" },
    ml: { wholeChat: "മുഴുവൻ സംഭാഷണം", youSaid: "നിങ്ങൾ പറഞ്ഞത്", voiceFirst: "ശബ്ദ-പ്രധാന സ്ക്രീൻ", setting: "ടിവി സ്ക്രീൻ", modeChat: "ചാറ്റ് + ചിത്രം", modeVoice: "ശബ്ദ-പ്രധാനം", history: "ചരിത്രം", settings: "ക്രമീകരണങ്ങൾ" },
    or: { wholeChat: "ସମ୍ପୂର୍ଣ୍ଣ କଥାବାର୍ତ୍ତା", youSaid: "ତୁମେ କହିଲ", voiceFirst: "ସ୍ୱର-ପ୍ରଧାନ ସ୍କ୍ରିନ୍", setting: "ଟିଭି ସ୍କ୍ରିନ୍", modeChat: "ଚାଟ୍ + ଛବି", modeVoice: "ସ୍ୱର-ପ୍ରଧାନ", history: "ଇତିହାସ", settings: "ସେଟିଂସ୍" },
    ur: { wholeChat: "پوری گفتگو", youSaid: "آپ نے کہا", voiceFirst: "آواز والی اسکرین", setting: "ٹی وی اسکرین", modeChat: "چیٹ + تصویر", modeVoice: "آواز پہلے", history: "سرگزشت", settings: "ترتیبات" },
    ar: { wholeChat: "المحادثة كاملة", youSaid: "ما قلته", voiceFirst: "شاشة الصوت أولًا", setting: "شاشة التلفاز", modeChat: "محادثة + صورة", modeVoice: "الصوت أولًا", history: "السجل", settings: "الإعدادات" },
    he: { wholeChat: "כל השיחה", youSaid: "מה שאמרת", voiceFirst: "מסך קולי", setting: "מסך הטלוויזיה", modeChat: "צ'אט + תמונה", modeVoice: "קול קודם", history: "היסטוריה", settings: "הגדרות" },
    ru: { wholeChat: "Весь разговор", youSaid: "Вы сказали", voiceFirst: "Голосовой экран", setting: "Экран ТВ", modeChat: "Чат + картинка", modeVoice: "Сначала голос", history: "История", settings: "Настройки" },
    zh: { wholeChat: "完整对话", youSaid: "你说", voiceFirst: "语音优先界面", setting: "电视屏幕", modeChat: "聊天 + 图片", modeVoice: "语音优先", history: "历史记录", settings: "设置" },
    ja: { wholeChat: "会話全体", youSaid: "あなたの言葉", voiceFirst: "音声中心の画面", setting: "テレビ画面", modeChat: "チャット + 絵", modeVoice: "音声中心", history: "履歴", settings: "設定" },
    es: { wholeChat: "Toda la conversación", youSaid: "Dijiste", voiceFirst: "Pantalla de voz", setting: "Pantalla de TV", modeChat: "Chat + imagen", modeVoice: "Primero la voz", history: "Historial", settings: "Ajustes" },
    fr: { wholeChat: "Toute la conversation", youSaid: "Vous avez dit", voiceFirst: "Écran vocal", setting: "Écran TV", modeChat: "Discussion + image", modeVoice: "La voix d'abord", history: "Historique", settings: "Paramètres" },
    de: { wholeChat: "Ganzer Chat", youSaid: "Du hast gesagt", voiceFirst: "Sprach-Bildschirm", setting: "TV-Bildschirm", modeChat: "Chat + Bild", modeVoice: "Sprache zuerst", history: "Verlauf", settings: "Einstellungen" },
    pt: { wholeChat: "Conversa inteira", youSaid: "Você disse", voiceFirst: "Tela de voz", setting: "Tela da TV", modeChat: "Chat + imagem", modeVoice: "Voz primeiro", history: "Histórico", settings: "Configurações" },
    id: { wholeChat: "Seluruh obrolan", youSaid: "Kamu bilang", voiceFirst: "Layar suara", setting: "Layar TV", modeChat: "Obrolan + gambar", modeVoice: "Suara dulu", history: "Riwayat", settings: "Pengaturan" },
};
export function tvVoiceFirstWords(lang: string | null | undefined): TvVoiceFirstWords {
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return TV_VOICE_FIRST[base] ?? TV_VOICE_FIRST.en;
}
