// #354 (owner 28 Dec 2026): words for the phone top bar's account button + account card + ☰ menu, in the
// person's chosen language (Settings → language; the 22 Imotara languages). Unknown ⇒ English.
import { composerLangOf } from "../lib/welcome/composerStrings";
import { normaliseTier } from "../licensing/featureGates";

export type TopBarStrings = {
    signIn: string; account: string; notSignedIn: string; onPhone: string; plan: string; freeLimit: string;
    google: string; apple: string; email: string; settings: string; signOut: string; signOutQ: string;
    signOutBody: string; cancel: string; signedWith: string; history: string; trends: string; connect: string;
    menu: string; upgrade: string; renews: string; switchAccount: string;
    crisis: string;
    yoga: string; yogaRetry: string;
};

const EN: TopBarStrings = {
    signIn: "Sign in", account: "Your account", notSignedIn: "Not signed in", onPhone: "Your chats stay on this phone only",
    plan: "Plan", freeLimit: "20 replies a day", google: "Continue with Google", apple: "Continue with Apple",
    email: "Use email", settings: "Settings & account", signOut: "Sign out", signOutQ: "Sign out?",
    signOutBody: "Cloud backup switches off when you sign out.", cancel: "Cancel", signedWith: "Signed in with {p}",
    history: "History", trends: "Trends", connect: "Connect", menu: "Menu",
    upgrade: "Upgrade", renews: "renews {d}", switchAccount: "Switch account",
    crisis: "Crisis & safety protocol",
    yoga: "Yoga & mudras", yogaRetry: "Could not load. Check your connection and tap ↻.",
};

const T: Record<string, TopBarStrings> = {
    en: EN,
    bn: { signIn: "সাইন ইন", account: "আপনার অ্যাকাউন্ট", notSignedIn: "সাইন ইন করা নেই", onPhone: "আপনার চ্যাট শুধু এই ফোনেই থাকে",
        plan: "প্ল্যান", freeLimit: "দিনে ২০টি উত্তর", google: "Google দিয়ে চালিয়ে যান", apple: "Apple দিয়ে চালিয়ে যান",
        email: "ইমেল দিয়ে", settings: "সেটিংস ও অ্যাকাউন্ট", signOut: "সাইন আউট", signOutQ: "সাইন আউট করবেন?",
        signOutBody: "সাইন আউট করলে ক্লাউড ব্যাকআপ বন্ধ হয়ে যায়।", cancel: "বাতিল", signedWith: "{p} দিয়ে সাইন ইন",
        history: "ইতিহাস", trends: "ট্রেন্ড", connect: "কানেক্ট", menu: "মেনু",
        upgrade: "আপগ্রেড", renews: "{d} নবীকরণ", switchAccount: "অ্যাকাউন্ট বদলান", crisis: "সংকট ও সুরক্ষা নীতি", yoga: "যোগ ও মুদ্রা", yogaRetry: "খোলা গেল না। ইন্টারনেট দেখে ↻ চাপুন।" },
    hi: { signIn: "साइन इन", account: "आपका खाता", notSignedIn: "साइन इन नहीं है", onPhone: "आपकी चैट सिर्फ़ इसी फ़ोन पर रहती है",
        plan: "प्लान", freeLimit: "रोज़ 20 जवाब", google: "Google से जारी रखें", apple: "Apple से जारी रखें",
        email: "ईमेल से", settings: "सेटिंग्स और खाता", signOut: "साइन आउट", signOutQ: "साइन आउट करें?",
        signOutBody: "साइन आउट करने पर क्लाउड बैकअप बंद हो जाता है।", cancel: "रद्द करें", signedWith: "{p} से साइन इन",
        history: "इतिहास", trends: "रुझान", connect: "कनेक्ट", menu: "मेनू",
        upgrade: "अपग्रेड", renews: "{d} को नवीनीकरण", switchAccount: "खाता बदलें", crisis: "संकट और सुरक्षा नीति", yoga: "योग और मुद्राएँ", yogaRetry: "खुल नहीं पाया। इंटरनेट देखकर ↻ दबाएँ।" },
    mr: { signIn: "साइन इन", account: "तुमचे खाते", notSignedIn: "साइन इन केलेले नाही", onPhone: "तुमच्या गप्पा फक्त याच फोनवर राहतात",
        plan: "प्लॅन", freeLimit: "दिवसाला 20 उत्तरे", google: "Google ने पुढे जा", apple: "Apple ने पुढे जा",
        email: "ईमेल वापरा", settings: "सेटिंग्ज आणि खाते", signOut: "साइन आउट", signOutQ: "साइन आउट करायचे?",
        signOutBody: "साइन आउट केल्यावर क्लाउड बॅकअप बंद होतो.", cancel: "रद्द करा", signedWith: "{p} ने साइन इन",
        history: "इतिहास", trends: "कल", connect: "कनेक्ट", menu: "मेनू",
        upgrade: "अपग्रेड", renews: "{d} ला नूतनीकरण", switchAccount: "खाते बदला", crisis: "संकट व सुरक्षा धोरण", yoga: "योग आणि मुद्रा", yogaRetry: "उघडता आले नाही. इंटरनेट तपासून ↻ दाबा." },
    gu: { signIn: "સાઇન ઇન", account: "તમારું ખાતું", notSignedIn: "સાઇન ઇન નથી", onPhone: "તમારી ચેટ ફક્ત આ ફોન પર જ રહે છે",
        plan: "પ્લાન", freeLimit: "દિવસના 20 જવાબ", google: "Google સાથે આગળ વધો", apple: "Apple સાથે આગળ વધો",
        email: "ઇમેઇલ વાપરો", settings: "સેટિંગ્સ અને ખાતું", signOut: "સાઇન આઉટ", signOutQ: "સાઇન આઉટ કરશો?",
        signOutBody: "સાઇન આઉટ કરવાથી ક્લાઉડ બેકઅપ બંધ થાય છે.", cancel: "રદ કરો", signedWith: "{p} વડે સાઇન ઇન",
        history: "ઇતિહાસ", trends: "વલણો", connect: "કનેક્ટ", menu: "મેનુ",
        upgrade: "અપગ્રેડ", renews: "{d} એ નવીકરણ", switchAccount: "ખાતું બદલો", crisis: "કટોકટી અને સલામતી નીતિ", yoga: "યોગ અને મુદ્રાઓ", yogaRetry: "ખુલી શક્યું નહીં. ઇન્ટરનેટ તપાસી ↻ દબાવો." },
    pa: { signIn: "ਸਾਈਨ ਇਨ", account: "ਤੁਹਾਡਾ ਖਾਤਾ", notSignedIn: "ਸਾਈਨ ਇਨ ਨਹੀਂ", onPhone: "ਤੁਹਾਡੀਆਂ ਗੱਲਾਂ ਸਿਰਫ਼ ਇਸੇ ਫ਼ੋਨ 'ਤੇ ਰਹਿੰਦੀਆਂ ਹਨ",
        plan: "ਪਲਾਨ", freeLimit: "ਰੋਜ਼ 20 ਜਵਾਬ", google: "Google ਨਾਲ ਜਾਰੀ ਰੱਖੋ", apple: "Apple ਨਾਲ ਜਾਰੀ ਰੱਖੋ",
        email: "ਈਮੇਲ ਵਰਤੋ", settings: "ਸੈਟਿੰਗਾਂ ਅਤੇ ਖਾਤਾ", signOut: "ਸਾਈਨ ਆਊਟ", signOutQ: "ਸਾਈਨ ਆਊਟ ਕਰਨਾ ਹੈ?",
        signOutBody: "ਸਾਈਨ ਆਊਟ ਕਰਨ 'ਤੇ ਕਲਾਊਡ ਬੈਕਅੱਪ ਬੰਦ ਹੋ ਜਾਂਦਾ ਹੈ।", cancel: "ਰੱਦ ਕਰੋ", signedWith: "{p} ਨਾਲ ਸਾਈਨ ਇਨ",
        history: "ਇਤਿਹਾਸ", trends: "ਰੁਝਾਨ", connect: "ਕਨੈਕਟ", menu: "ਮੀਨੂ",
        upgrade: "ਅੱਪਗ੍ਰੇਡ", renews: "{d} ਨੂੰ ਨਵੀਨੀਕਰਨ", switchAccount: "ਖਾਤਾ ਬਦਲੋ", crisis: "ਸੰਕਟ ਅਤੇ ਸੁਰੱਖਿਆ ਨੀਤੀ", yoga: "ਯੋਗ ਅਤੇ ਮੁਦਰਾਵਾਂ", yogaRetry: "ਖੁੱਲ੍ਹ ਨਹੀਂ ਸਕਿਆ। ਇੰਟਰਨੈੱਟ ਵੇਖ ਕੇ ↻ ਦਬਾਓ।" },
    or: { signIn: "ସାଇନ୍ ଇନ୍", account: "ଆପଣଙ୍କ ଖାତା", notSignedIn: "ସାଇନ୍ ଇନ୍ ହୋଇନାହିଁ", onPhone: "ଆପଣଙ୍କ ଚାଟ୍ କେବଳ ଏହି ଫୋନରେ ରହେ",
        plan: "ପ୍ଲାନ୍", freeLimit: "ଦିନକୁ ୨୦ଟି ଉତ୍ତର", google: "Google ସହ ଆଗକୁ ବଢନ୍ତୁ", apple: "Apple ସହ ଆଗକୁ ବଢନ୍ତୁ",
        email: "ଇମେଲ୍ ବ୍ୟବହାର କରନ୍ତୁ", settings: "ସେଟିଂସ୍ ଓ ଖାତା", signOut: "ସାଇନ୍ ଆଉଟ୍", signOutQ: "ସାଇନ୍ ଆଉଟ୍ କରିବେ?",
        signOutBody: "ସାଇନ୍ ଆଉଟ୍ କଲେ କ୍ଲାଉଡ୍ ବ୍ୟାକଅପ୍ ବନ୍ଦ ହୋଇଯାଏ।", cancel: "ବାତିଲ୍", signedWith: "{p} ସହ ସାଇନ୍ ଇନ୍",
        history: "ଇତିହାସ", trends: "ଧାରା", connect: "କନେକ୍ଟ", menu: "ମେନୁ",
        upgrade: "ଅପଗ୍ରେଡ୍", renews: "{d} ରେ ନବୀକରଣ", switchAccount: "ଖାତା ବଦଳାନ୍ତୁ", crisis: "ସଙ୍କଟ ଓ ସୁରକ୍ଷା ନୀତି", yoga: "ଯୋଗ ଓ ମୁଦ୍ରା", yogaRetry: "ଖୋଲିହେଲା ନାହିଁ। ଇଣ୍ଟରନେଟ ଦେଖି ↻ ଦବାନ୍ତୁ।" },
    ta: { signIn: "உள்நுழை", account: "உங்கள் கணக்கு", notSignedIn: "உள்நுழையவில்லை", onPhone: "உங்கள் உரையாடல்கள் இந்த போனில் மட்டுமே இருக்கும்",
        plan: "திட்டம்", freeLimit: "நாளுக்கு 20 பதில்கள்", google: "Google மூலம் தொடரவும்", apple: "Apple மூலம் தொடரவும்",
        email: "மின்னஞ்சல் பயன்படுத்து", settings: "அமைப்புகள் & கணக்கு", signOut: "வெளியேறு", signOutQ: "வெளியேறவா?",
        signOutBody: "வெளியேறினால் கிளவுட் பேக்கப் நின்றுவிடும்.", cancel: "ரத்து", signedWith: "{p} மூலம் உள்நுழைந்துள்ளீர்கள்",
        history: "வரலாறு", trends: "போக்குகள்", connect: "கனெக்ட்", menu: "மெனு",
        upgrade: "மேம்படுத்து", renews: "{d} அன்று புதுப்பிப்பு", switchAccount: "கணக்கை மாற்று", crisis: "நெருக்கடி & பாதுகாப்பு நெறிமுறை", yoga: "யோகா & முத்திரைகள்", yogaRetry: "திறக்க முடியவில்லை. இணையத்தைச் சரிபார்த்து ↻ அழுத்தவும்." },
    te: { signIn: "సైన్ ఇన్", account: "మీ ఖాతా", notSignedIn: "సైన్ ఇన్ కాలేదు", onPhone: "మీ చాట్‌లు ఈ ఫోన్‌లోనే ఉంటాయి",
        plan: "ప్లాన్", freeLimit: "రోజుకు 20 సమాధానాలు", google: "Google తో కొనసాగండి", apple: "Apple తో కొనసాగండి",
        email: "ఇమెయిల్ వాడండి", settings: "సెట్టింగ్‌లు & ఖాతా", signOut: "సైన్ అవుట్", signOutQ: "సైన్ అవుట్ చేయాలా?",
        signOutBody: "సైన్ అవుట్ చేస్తే క్లౌడ్ బ్యాకప్ ఆగిపోతుంది.", cancel: "రద్దు", signedWith: "{p} తో సైన్ ఇన్",
        history: "చరిత్ర", trends: "ధోరణులు", connect: "కనెక్ట్", menu: "మెనూ",
        upgrade: "అప్‌గ్రేడ్", renews: "{d}న పునరుద్ధరణ", switchAccount: "ఖాతా మార్చండి", crisis: "సంక్షోభం & భద్రతా విధానం", yoga: "యోగా & ముద్రలు", yogaRetry: "తెరవలేకపోయాం. ఇంటర్నెట్ చూసి ↻ నొక్కండి." },
    kn: { signIn: "ಸೈನ್ ಇನ್", account: "ನಿಮ್ಮ ಖಾತೆ", notSignedIn: "ಸೈನ್ ಇನ್ ಆಗಿಲ್ಲ", onPhone: "ನಿಮ್ಮ ಚಾಟ್‌ಗಳು ಈ ಫೋನ್‌ನಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತವೆ",
        plan: "ಪ್ಲಾನ್", freeLimit: "ದಿನಕ್ಕೆ 20 ಉತ್ತರಗಳು", google: "Google ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ", apple: "Apple ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ",
        email: "ಇಮೇಲ್ ಬಳಸಿ", settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಖಾತೆ", signOut: "ಸೈನ್ ಔಟ್", signOutQ: "ಸೈನ್ ಔಟ್ ಮಾಡಬೇಕೆ?",
        signOutBody: "ಸೈನ್ ಔಟ್ ಮಾಡಿದರೆ ಕ್ಲೌಡ್ ಬ್ಯಾಕಪ್ ನಿಲ್ಲುತ್ತದೆ.", cancel: "ರದ್ದು", signedWith: "{p} ಮೂಲಕ ಸೈನ್ ಇನ್",
        history: "ಇತಿಹಾಸ", trends: "ಪ್ರವೃತ್ತಿಗಳು", connect: "ಕನೆಕ್ಟ್", menu: "ಮೆನು",
        upgrade: "ಅಪ್‌ಗ್ರೇಡ್", renews: "{d} ರಂದು ನವೀಕರಣ", switchAccount: "ಖಾತೆ ಬದಲಿಸಿ", crisis: "ಬಿಕ್ಕಟ್ಟು ಮತ್ತು ಸುರಕ್ಷತಾ ನೀತಿ", yoga: "ಯೋಗ & ಮುದ್ರೆಗಳು", yogaRetry: "ತೆರೆಯಲಾಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ ↻ ಒತ್ತಿ." },
    ml: { signIn: "സൈൻ ഇൻ", account: "നിങ്ങളുടെ അക്കൗണ്ട്", notSignedIn: "സൈൻ ഇൻ ചെയ്തിട്ടില്ല", onPhone: "നിങ്ങളുടെ ചാറ്റുകൾ ഈ ഫോണിൽ മാത്രം",
        plan: "പ്ലാൻ", freeLimit: "ദിവസം 20 മറുപടികൾ", google: "Google വഴി തുടരുക", apple: "Apple വഴി തുടരുക",
        email: "ഇമെയിൽ ഉപയോഗിക്കുക", settings: "ക്രമീകരണങ്ങളും അക്കൗണ്ടും", signOut: "സൈൻ ഔട്ട്", signOutQ: "സൈൻ ഔട്ട് ചെയ്യണോ?",
        signOutBody: "സൈൻ ഔട്ട് ചെയ്താൽ ക്ലൗഡ് ബാക്കപ്പ് നിലയ്ക്കും.", cancel: "റദ്ദാക്കുക", signedWith: "{p} വഴി സൈൻ ഇൻ",
        history: "ചരിത്രം", trends: "പ്രവണതകൾ", connect: "കണക്ട്", menu: "മെനു",
        upgrade: "അപ്‌ഗ്രേഡ്", renews: "{d}-ന് പുതുക്കും", switchAccount: "അക്കൗണ്ട് മാറ്റുക", crisis: "പ്രതിസന്ധി & സുരക്ഷാ നയം", yoga: "യോഗയും മുദ്രകളും", yogaRetry: "തുറക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി ↻ അമർത്തുക." },
    ur: { signIn: "سائن ان", account: "آپ کا اکاؤنٹ", notSignedIn: "سائن ان نہیں", onPhone: "آپ کی چیٹ صرف اسی فون پر رہتی ہے",
        plan: "پلان", freeLimit: "روزانہ 20 جوابات", google: "Google کے ساتھ جاری رکھیں", apple: "Apple کے ساتھ جاری رکھیں",
        email: "ای میل استعمال کریں", settings: "ترتیبات اور اکاؤنٹ", signOut: "سائن آؤٹ", signOutQ: "سائن آؤٹ کریں؟",
        signOutBody: "سائن آؤٹ کرنے پر کلاؤڈ بیک اپ بند ہو جاتا ہے۔", cancel: "منسوخ", signedWith: "{p} سے سائن ان",
        history: "تاریخ", trends: "رجحانات", connect: "کنیکٹ", menu: "مینو",
        upgrade: "اپ گریڈ", renews: "{d} کو تجدید", switchAccount: "اکاؤنٹ بدلیں", crisis: "بحران اور حفاظتی طریقۂ کار", yoga: "یوگا اور مدرائیں", yogaRetry: "کھل نہیں سکا۔ انٹرنیٹ دیکھ کر ↻ دبائیں۔" },
    ar: { signIn: "تسجيل الدخول", account: "حسابك", notSignedIn: "لم تسجّل الدخول", onPhone: "محادثاتك تبقى على هذا الهاتف فقط",
        plan: "الخطة", freeLimit: "20 ردًا في اليوم", google: "المتابعة باستخدام Google", apple: "المتابعة باستخدام Apple",
        email: "استخدم البريد الإلكتروني", settings: "الإعدادات والحساب", signOut: "تسجيل الخروج", signOutQ: "تسجيل الخروج؟",
        signOutBody: "يتوقف النسخ الاحتياطي السحابي عند تسجيل الخروج.", cancel: "إلغاء", signedWith: "مسجّل عبر {p}",
        history: "السجل", trends: "الاتجاهات", connect: "تواصل", menu: "القائمة",
        upgrade: "ترقية", renews: "يتجدد في {d}", switchAccount: "تبديل الحساب", crisis: "بروتوكول الأزمات والسلامة", yoga: "اليوغا والمودرا", yogaRetry: "تعذّر الفتح. تحقّق من الاتصال واضغط ↻." },
    zh: { signIn: "登录", account: "你的账户", notSignedIn: "未登录", onPhone: "你的聊天只保存在这部手机上",
        plan: "方案", freeLimit: "每天 20 条回复", google: "使用 Google 继续", apple: "使用 Apple 继续",
        email: "使用邮箱", settings: "设置与账户", signOut: "退出登录", signOutQ: "要退出登录吗？",
        signOutBody: "退出登录后，云备份会关闭。", cancel: "取消", signedWith: "已通过 {p} 登录",
        history: "历史", trends: "趋势", connect: "连接", menu: "菜单",
        upgrade: "升级", renews: "{d} 续订", switchAccount: "切换账户", crisis: "危机与安全规程", yoga: "瑜伽与手印", yogaRetry: "无法打开。请检查网络后点 ↻。" },
    ja: { signIn: "ログイン", account: "あなたのアカウント", notSignedIn: "ログインしていません", onPhone: "会話はこの端末だけに保存されます",
        plan: "プラン", freeLimit: "1日20件の返信", google: "Google で続ける", apple: "Apple で続ける",
        email: "メールを使う", settings: "設定とアカウント", signOut: "ログアウト", signOutQ: "ログアウトしますか？",
        signOutBody: "ログアウトするとクラウドバックアップはオフになります。", cancel: "キャンセル", signedWith: "{p} でログイン中",
        history: "履歴", trends: "傾向", connect: "コネクト", menu: "メニュー",
        upgrade: "アップグレード", renews: "{d} に更新", switchAccount: "アカウントを切り替え", crisis: "危機・安全への対応方針", yoga: "ヨガとムドラ", yogaRetry: "開けませんでした。接続を確認して ↻ を押してください。" },
    es: { signIn: "Iniciar sesión", account: "Tu cuenta", notSignedIn: "Sin iniciar sesión", onPhone: "Tus chats se quedan solo en este teléfono",
        plan: "Plan", freeLimit: "20 respuestas al día", google: "Continuar con Google", apple: "Continuar con Apple",
        email: "Usar correo", settings: "Ajustes y cuenta", signOut: "Cerrar sesión", signOutQ: "¿Cerrar sesión?",
        signOutBody: "La copia en la nube se desactiva al cerrar sesión.", cancel: "Cancelar", signedWith: "Sesión con {p}",
        history: "Historial", trends: "Tendencias", connect: "Connect", menu: "Menú",
        upgrade: "Mejorar", renews: "se renueva el {d}", switchAccount: "Cambiar de cuenta", crisis: "Protocolo de crisis y seguridad", yoga: "Yoga y mudras", yogaRetry: "No se pudo abrir. Revisa tu conexión y toca ↻." },
    pt: { signIn: "Entrar", account: "Sua conta", notSignedIn: "Sem sessão iniciada", onPhone: "Suas conversas ficam só neste telefone",
        plan: "Plano", freeLimit: "20 respostas por dia", google: "Continuar com Google", apple: "Continuar com Apple",
        email: "Usar e-mail", settings: "Configurações e conta", signOut: "Sair", signOutQ: "Sair da conta?",
        signOutBody: "O backup na nuvem é desligado ao sair.", cancel: "Cancelar", signedWith: "Conectado com {p}",
        history: "Histórico", trends: "Tendências", connect: "Connect", menu: "Menu",
        upgrade: "Fazer upgrade", renews: "renova em {d}", switchAccount: "Trocar de conta", crisis: "Protocolo de crise e segurança", yoga: "Yoga e mudras", yogaRetry: "Não foi possível abrir. Verifique a conexão e toque em ↻." },
    fr: { signIn: "Se connecter", account: "Votre compte", notSignedIn: "Non connecté", onPhone: "Vos échanges restent sur ce téléphone uniquement",
        plan: "Formule", freeLimit: "20 réponses par jour", google: "Continuer avec Google", apple: "Continuer avec Apple",
        email: "Utiliser l'e-mail", settings: "Réglages et compte", signOut: "Se déconnecter", signOutQ: "Se déconnecter ?",
        signOutBody: "La sauvegarde dans le cloud s'arrête quand vous vous déconnectez.", cancel: "Annuler", signedWith: "Connecté avec {p}",
        history: "Historique", trends: "Tendances", connect: "Connect", menu: "Menu",
        upgrade: "Passer à Plus", renews: "renouvellement le {d}", switchAccount: "Changer de compte", crisis: "Protocole de crise et de sécurité", yoga: "Yoga et mudras", yogaRetry: "Impossible d'ouvrir. Vérifiez la connexion et touchez ↻." },
    de: { signIn: "Anmelden", account: "Dein Konto", notSignedIn: "Nicht angemeldet", onPhone: "Deine Chats bleiben nur auf diesem Telefon",
        plan: "Tarif", freeLimit: "20 Antworten pro Tag", google: "Weiter mit Google", apple: "Weiter mit Apple",
        email: "E-Mail verwenden", settings: "Einstellungen & Konto", signOut: "Abmelden", signOutQ: "Abmelden?",
        signOutBody: "Beim Abmelden wird die Cloud-Sicherung ausgeschaltet.", cancel: "Abbrechen", signedWith: "Angemeldet mit {p}",
        history: "Verlauf", trends: "Trends", connect: "Connect", menu: "Menü",
        upgrade: "Upgrade", renews: "verlängert sich am {d}", switchAccount: "Konto wechseln", crisis: "Krisen- & Sicherheitsprotokoll", yoga: "Yoga & Mudras", yogaRetry: "Konnte nicht öffnen. Verbindung prüfen und ↻ tippen." },
    ru: { signIn: "Войти", account: "Ваш аккаунт", notSignedIn: "Вход не выполнен", onPhone: "Ваши чаты хранятся только на этом телефоне",
        plan: "Тариф", freeLimit: "20 ответов в день", google: "Продолжить с Google", apple: "Продолжить с Apple",
        email: "Войти по почте", settings: "Настройки и аккаунт", signOut: "Выйти", signOutQ: "Выйти?",
        signOutBody: "После выхода облачная копия отключится.", cancel: "Отмена", signedWith: "Вход через {p}",
        history: "История", trends: "Тенденции", connect: "Connect", menu: "Меню",
        upgrade: "Улучшить", renews: "продление {d}", switchAccount: "Сменить аккаунт", crisis: "Протокол кризиса и безопасности", yoga: "Йога и мудры", yogaRetry: "Не удалось открыть. Проверьте интернет и нажмите ↻." },
    he: { signIn: "התחברות", account: "החשבון שלך", notSignedIn: "לא מחובר/ת", onPhone: "השיחות שלך נשמרות רק בטלפון הזה",
        plan: "תוכנית", freeLimit: "20 תשובות ביום", google: "המשך עם Google", apple: "המשך עם Apple",
        email: "שימוש בדוא״ל", settings: "הגדרות וחשבון", signOut: "התנתקות", signOutQ: "להתנתק?",
        signOutBody: "הגיבוי בענן נכבה כשמתנתקים.", cancel: "ביטול", signedWith: "מחובר/ת עם {p}",
        history: "היסטוריה", trends: "מגמות", connect: "Connect", menu: "תפריט",
        upgrade: "שדרוג", renews: "מתחדש ב־{d}", switchAccount: "החלפת חשבון", crisis: "נוהל משבר ובטיחות", yoga: "יוגה ומודרות", yogaRetry: "לא נפתח. בדקו את החיבור והקישו ↻." },
    id: { signIn: "Masuk", account: "Akun Anda", notSignedIn: "Belum masuk", onPhone: "Obrolan Anda hanya tersimpan di ponsel ini",
        plan: "Paket", freeLimit: "20 balasan per hari", google: "Lanjutkan dengan Google", apple: "Lanjutkan dengan Apple",
        email: "Pakai email", settings: "Pengaturan & akun", signOut: "Keluar", signOutQ: "Keluar?",
        signOutBody: "Cadangan cloud mati saat Anda keluar.", cancel: "Batal", signedWith: "Masuk dengan {p}",
        history: "Riwayat", trends: "Tren", connect: "Connect", menu: "Menu",
        upgrade: "Tingkatkan", renews: "diperpanjang {d}", switchAccount: "Ganti akun", crisis: "Protokol krisis & keamanan", yoga: "Yoga & mudra", yogaRetry: "Tidak bisa dibuka. Periksa koneksi lalu ketuk ↻." },
};

export const TOP_BAR_LANGS = Object.keys(T);

export function topBarStrings(lang: string | null | undefined): TopBarStrings {
    return T[composerLangOf(lang)] ?? EN;
}

/** Short tag under the avatar. Long tier names would not fit a 30px circle. */
export function tierTag(tier: unknown): string {
    const t = normaliseTier(tier);
    if (t === "ENTERPRISE") return "ORG";
    return t; // FREE · PLUS · FAMILY · EDU
}

/** Name shown on the card: the account's name, else the part of the email before @. */
export function accountName(user: { email?: string | null; user_metadata?: Record<string, unknown> | null } | null | undefined): string {
    const m = (user?.user_metadata ?? {}) as Record<string, unknown>;
    const n = [m.full_name, m.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
    if (n) return n.trim();
    return (user?.email ?? "").split("@")[0] || "";
}

export function initialOf(name: string, email?: string | null): string {
    const s = (name || email || "").trim();
    return s ? Array.from(s)[0].toUpperCase() : "";
}

export function providerName(p: unknown): string {
    const v = String(p ?? "").toLowerCase();
    if (v === "google") return "Google";
    if (v === "apple") return "Apple";
    if (v === "azure") return "Microsoft";
    if (v === "linkedin_oidc" || v === "linkedin") return "LinkedIn";
    return "email";
}
