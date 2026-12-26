// src/lib/imotara/imotaraDifferentStrings.ts — COPY of the website file (imotaraapp, same path); keep both identical
// #214 (owner, 29 Nov 2026): from the first open — and now and then after — the person should feel
// that Imotara is NOT a general chat window. Owner approved ①+②+④ and the English wording as written:
//   ① one line on the first-visit welcome screen (ConsentGate, under the warm line)
//   ② "Why Imotara is different" — ONE rotating tip under the chat header: never on the first day,
//      at most once a day, closable; the order is decided HERE in code (a menu handed to a model is
//      not a rotation), and after the first round it comes back only every few days
//   ④ a one-time grey line under a reply — ONLY when a calm / happy feeling was noticed
//      (owner: "Only when not distressed"): never with sadness, fear, anger, loneliness or stress,
//      never in a conversation with a crisis signal, never beside another card.
//
// ⛔ Never name another product. ⛔ No "AI" word (owner, 27 Nov) — "a general Q&A app" vs "a companion" (owner 26 Dec: never "chatbot", #327).
// ⚠️ HONEST claims only: replies are still made by software (the welcome screen says so) ⇒ these
//    lines say "made differently / made for feelings", never "not software". Every tip is a feature
//    the product really has: emotion-aware replies, country crisis numbers first, 22 languages by
//    text or voice, companion name + style, gentle questions, mood check-ins.
// Register: ① follows the welcome screen (consentCopy: Sie, vous, Anda, Hebrew plural, Imotara in
// the local script); ②/④ follow the chat cards (exitQuestionStrings: du, kamu, "Imotara" in Latin).

export const DIFFERENT_TIP_COUNT = 6;

export type DifferentStrings = {
  /** ① welcome screen line */
  welcome: string;
  /** ② tip strip title */
  tipTitle: string;
  /** ② the six tips, in rotation order */
  tips: readonly [string, string, string, string, string, string];
  /** ④ one-time line under a reply */
  hint: string;
  /** accessible label of the ✕ */
  close: string;
};

export const DIFFERENT: Record<string, DifferentStrings> = {
  en: {
    welcome: "Your private companion. Imotara is made for how you feel: it notices emotions, puts your safety first, and talks with you in your language.",
    tipTitle: "Why Imotara is different",
    tips: [
      "A general Q&A app answers questions. Imotara listens for how you feel.",
      "If you say you are in danger, Imotara shows help numbers for your country first.",
      "Talk in any of 22 languages, by typing or by voice.",
      "Give your companion a name and a way of talking, and every reply follows it.",
      "Gentle questions, not lectures. Imotara gives you room to think.",
      "Short check-ins help you see how your mood changes over time.",
    ],
    hint: "Imotara noticed how you're feeling, not just your words. A general Q&A app would only answer the words.",
    close: "Close",
  },
  hi: {
    welcome: "तुम्हारा निजी साथी। इमोतारा तुम्हारी भावनाओं के लिए बना है: यह भावनाओं को समझता है, तुम्हारी सुरक्षा को सबसे पहले रखता है, और तुम्हारी भाषा में बात करता है।",
    tipTitle: "Imotara अलग क्यों है",
    tips: [
      "आम सवाल-जवाब ऐप सवालों के जवाब देता है। Imotara सुनता है कि तुम्हें कैसा महसूस हो रहा है।",
      "अगर तुम कहो कि तुम ख़तरे में हो, तो Imotara सबसे पहले तुम्हारे देश के हेल्पलाइन नंबर दिखाता है।",
      "22 भाषाओं में से किसी में भी बात करो — लिखकर या बोलकर।",
      "अपने साथी को एक नाम और बात करने का अंदाज़ दो — हर जवाब उसी के मुताबिक़ होगा।",
      "नरम सवाल, भाषण नहीं। Imotara तुम्हें सोचने की जगह देता है।",
      "छोटे-छोटे चेक-इन से तुम देख पाते हो कि समय के साथ तुम्हारा मूड कैसे बदलता है।",
    ],
    hint: "Imotara ने तुम्हारे शब्दों के साथ तुम्हारी भावना भी समझी। आम सवाल-जवाब ऐप सिर्फ़ शब्दों का जवाब देता।",
    close: "बंद करो",
  },
  mr: {
    welcome: "तुमचा खासगी सोबती. इमोतारा तुमच्या भावनांसाठी बनवला आहे: तो भावना ओळखतो, तुमच्या सुरक्षिततेला सर्वात आधी ठेवतो, आणि तुमच्या भाषेत बोलतो.",
    tipTitle: "Imotara वेगळा का आहे",
    tips: [
      "सामान्य प्रश्नोत्तर ॲप प्रश्नांची उत्तरं देतं. Imotara तुम्हाला कसं वाटतंय ते ऐकतो.",
      "तुम्ही धोक्यात आहात असं म्हटलंत, तर Imotara आधी तुमच्या देशातील मदत क्रमांक दाखवतो.",
      "22 भाषांपैकी कोणत्याही भाषेत बोला — लिहून किंवा बोलून.",
      "तुमच्या सोबत्याला एक नाव आणि बोलण्याची पद्धत द्या — प्रत्येक उत्तर त्यानुसार असेल.",
      "हळुवार प्रश्न, उपदेश नाही. Imotara तुम्हाला विचार करायला जागा देतो.",
      "छोट्या चेक-इनमुळे तुमचा मूड काळानुसार कसा बदलतो ते दिसतं.",
    ],
    hint: "Imotara ने तुमच्या शब्दांसोबत तुमची भावनाही ओळखली. सामान्य प्रश्नोत्तर ॲप फक्त शब्दांना उत्तर देईल.",
    close: "बंद करा",
  },
  bn: {
    welcome: "তোমার ব্যক্তিগত সঙ্গী। ইমোতারা তৈরি তোমার অনুভূতির জন্য: এটি অনুভূতি বুঝতে পারে, তোমার নিরাপত্তাকে সবার আগে রাখে, আর তোমার ভাষায় কথা বলে।",
    tipTitle: "Imotara কেন আলাদা",
    tips: [
      "সাধারণ প্রশ্নোত্তর অ্যাপ প্রশ্নের উত্তর দেয়। Imotara শোনে তুমি কেমন বোধ করছ।",
      "তুমি বিপদে আছ বললে, Imotara সবার আগে তোমার দেশের হেল্পলাইন নম্বর দেখায়।",
      "২২টি ভাষার যেকোনোটিতে কথা বলো — লিখে বা মুখে বলে।",
      "তোমার সঙ্গীকে একটা নাম আর কথা বলার ধরন দাও — প্রতিটি উত্তর সেভাবেই আসবে।",
      "নরম প্রশ্ন, উপদেশ নয়। Imotara তোমাকে ভাবার জায়গা দেয়।",
      "ছোট ছোট চেক-ইনে দেখতে পাবে সময়ের সঙ্গে তোমার মন কীভাবে বদলায়।",
    ],
    hint: "Imotara তোমার কথার সঙ্গে তোমার অনুভূতিও বুঝেছে। সাধারণ প্রশ্নোত্তর অ্যাপ শুধু কথাগুলোর উত্তর দিত।",
    close: "বন্ধ করো",
  },
  ta: {
    welcome: "உங்கள் தனிப்பட்ட துணை. இமோதாரா உங்கள் உணர்வுகளுக்காக உருவாக்கப்பட்டது: இது உணர்வுகளைக் கவனிக்கிறது, உங்கள் பாதுகாப்பை முதன்மையாக வைக்கிறது, உங்கள் மொழியில் பேசுகிறது.",
    tipTitle: "Imotara ஏன் வேறுபட்டது",
    tips: [
      "சாதாரண கேள்வி-பதில் செயலி கேள்விகளுக்குப் பதில் சொல்கிறது. நீங்கள் எப்படி உணர்கிறீர்கள் என்பதை Imotara கேட்கிறது.",
      "நீங்கள் ஆபத்தில் இருப்பதாகச் சொன்னால், Imotara முதலில் உங்கள் நாட்டின் உதவி எண்களைக் காட்டுகிறது.",
      "22 மொழிகளில் எதிலும் பேசுங்கள் — தட்டச்சு செய்தோ குரலிலோ.",
      "உங்கள் துணைக்கு ஒரு பெயரும் பேசும் விதமும் கொடுங்கள் — ஒவ்வொரு பதிலும் அதன்படி வரும்.",
      "மென்மையான கேள்விகள், அறிவுரைப் பேச்சு அல்ல. Imotara நீங்கள் சிந்திக்க இடம் தருகிறது.",
      "சிறு செக்-இன்கள் உங்கள் மனநிலை காலப்போக்கில் எப்படி மாறுகிறது என்பதைக் காட்டும்.",
    ],
    hint: "Imotara உங்கள் வார்த்தைகளை மட்டுமல்ல, உங்கள் உணர்வையும் கவனித்தது. சாதாரண கேள்வி-பதில் செயலி வார்த்தைகளுக்கு மட்டுமே பதில் சொல்லும்.",
    close: "மூடு",
  },
  te: {
    welcome: "మీ వ్యక్తిగత తోడు. ఇమోతారా మీ భావాల కోసం తయారైంది: ఇది భావాలను గమనిస్తుంది, మీ భద్రతకు మొదటి ప్రాధాన్యం ఇస్తుంది, మీ భాషలో మాట్లాడుతుంది.",
    tipTitle: "Imotara ఎందుకు భిన్నమైనది",
    tips: [
      "సాధారణ ప్రశ్న-జవాబు యాప్ ప్రశ్నలకు సమాధానాలు ఇస్తుంది. మీరు ఎలా భావిస్తున్నారో Imotara వింటుంది.",
      "మీరు ప్రమాదంలో ఉన్నారని చెబితే, Imotara ముందుగా మీ దేశపు సహాయ నంబర్లను చూపిస్తుంది.",
      "22 భాషల్లో దేనిలోనైనా మాట్లాడండి — టైప్ చేసి లేదా గొంతుతో.",
      "మీ తోడుకు ఒక పేరు, మాట్లాడే తీరు ఇవ్వండి — ప్రతి సమాధానం దాని ప్రకారమే ఉంటుంది.",
      "మృదువైన ప్రశ్నలు, ఉపన్యాసాలు కాదు. Imotara మీకు ఆలోచించే చోటు ఇస్తుంది.",
      "చిన్న చెక్-ఇన్‌లతో మీ మూడ్ కాలక్రమేణా ఎలా మారుతుందో చూడవచ్చు.",
    ],
    hint: "Imotara మీ మాటలనే కాదు, మీ భావాన్నీ గమనించింది. సాధారణ ప్రశ్న-జవాబు యాప్ మాటలకు మాత్రమే జవాబిస్తుంది.",
    close: "మూసివేయి",
  },
  kn: {
    welcome: "ನಿಮ್ಮ ಖಾಸಗಿ ಜೊತೆಗಾರ. ಇಮೋತಾರಾ ನಿಮ್ಮ ಭಾವನೆಗಳಿಗಾಗಿ ಮಾಡಲ್ಪಟ್ಟಿದೆ: ಇದು ಭಾವನೆಗಳನ್ನು ಗಮನಿಸುತ್ತದೆ, ನಿಮ್ಮ ಸುರಕ್ಷತೆಗೆ ಮೊದಲ ಆದ್ಯತೆ ನೀಡುತ್ತದೆ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡುತ್ತದೆ.",
    tipTitle: "Imotara ಏಕೆ ಭಿನ್ನ",
    tips: [
      "ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೋತ್ತರ ಆ್ಯಪ್ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರ ನೀಡುತ್ತದೆ. ನಿಮಗೆ ಹೇಗನಿಸುತ್ತಿದೆ ಎಂಬುದನ್ನು Imotara ಕೇಳುತ್ತದೆ.",
      "ನೀವು ಅಪಾಯದಲ್ಲಿದ್ದೀರಿ ಎಂದು ಹೇಳಿದರೆ, Imotara ಮೊದಲು ನಿಮ್ಮ ದೇಶದ ಸಹಾಯವಾಣಿ ಸಂಖ್ಯೆಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.",
      "22 ಭಾಷೆಗಳಲ್ಲಿ ಯಾವುದರಲ್ಲಾದರೂ ಮಾತನಾಡಿ — ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಧ್ವನಿಯಲ್ಲಿ.",
      "ನಿಮ್ಮ ಸಂಗಾತಿಗೆ ಒಂದು ಹೆಸರು ಮತ್ತು ಮಾತನಾಡುವ ಶೈಲಿ ನೀಡಿ — ಪ್ರತಿ ಉತ್ತರ ಅದರಂತೆಯೇ ಇರುತ್ತದೆ.",
      "ಮೃದುವಾದ ಪ್ರಶ್ನೆಗಳು, ಉಪದೇಶವಲ್ಲ. Imotara ನಿಮಗೆ ಯೋಚಿಸಲು ಅವಕಾಶ ನೀಡುತ್ತದೆ.",
      "ಸಣ್ಣ ಚೆಕ್-ಇನ್‌ಗಳಿಂದ ನಿಮ್ಮ ಮನಸ್ಥಿತಿ ಕಾಲಕ್ರಮೇಣ ಹೇಗೆ ಬದಲಾಗುತ್ತದೆ ಎಂದು ನೋಡಬಹುದು.",
    ],
    hint: "Imotara ನಿಮ್ಮ ಮಾತುಗಳನ್ನು ಮಾತ್ರವಲ್ಲ, ನಿಮ್ಮ ಭಾವನೆಯನ್ನೂ ಗಮನಿಸಿತು. ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೋತ್ತರ ಆ್ಯಪ್ ಮಾತುಗಳಿಗೆ ಮಾತ್ರ ಉತ್ತರಿಸುತ್ತಿತ್ತು.",
    close: "ಮುಚ್ಚಿ",
  },
  ml: {
    welcome: "നിങ്ങളുടെ സ്വകാര്യ കൂട്ട്. ഇമോതാര നിങ്ങളുടെ വികാരങ്ങൾക്കായി നിർമ്മിച്ചതാണ്: ഇത് വികാരങ്ങൾ ശ്രദ്ധിക്കുന്നു, നിങ്ങളുടെ സുരക്ഷയ്ക്ക് മുൻഗണന നൽകുന്നു, നിങ്ങളുടെ ഭാഷയിൽ സംസാരിക്കുന്നു.",
    tipTitle: "Imotara എന്തുകൊണ്ട് വ്യത്യസ്തമാണ്",
    tips: [
      "സാധാരണ ചോദ്യോത്തര ആപ്പ് ചോദ്യങ്ങൾക്ക് ഉത്തരം നൽകുന്നു. നിങ്ങൾക്ക് എങ്ങനെ തോന്നുന്നു എന്ന് Imotara കേൾക്കുന്നു.",
      "നിങ്ങൾ അപകടത്തിലാണെന്ന് പറഞ്ഞാൽ, Imotara ആദ്യം നിങ്ങളുടെ രാജ്യത്തെ സഹായ നമ്പറുകൾ കാണിക്കുന്നു.",
      "22 ഭാഷകളിൽ ഏതിലും സംസാരിക്കാം — ടൈപ്പ് ചെയ്തോ ശബ്ദത്തിലൂടെയോ.",
      "നിങ്ങളുടെ കൂട്ടുകാരന് ഒരു പേരും സംസാരരീതിയും നൽകൂ — ഓരോ മറുപടിയും അതനുസരിച്ചായിരിക്കും.",
      "സൗമ്യമായ ചോദ്യങ്ങൾ, ഉപദേശപ്രസംഗമല്ല. Imotara നിങ്ങൾക്ക് ചിന്തിക്കാൻ ഇടം നൽകുന്നു.",
      "ചെറിയ ചെക്ക്-ഇന്നുകളിലൂടെ നിങ്ങളുടെ മാനസികാവസ്ഥ കാലക്രമേണ എങ്ങനെ മാറുന്നുവെന്ന് കാണാം.",
    ],
    hint: "Imotara നിങ്ങളുടെ വാക്കുകൾ മാത്രമല്ല, നിങ്ങളുടെ വികാരവും ശ്രദ്ധിച്ചു. ഒരു സാധാരണ ചോദ്യോത്തര ആപ്പ് വാക്കുകൾക്ക് മാത്രം മറുപടി നൽകുമായിരുന്നു.",
    close: "അടയ്ക്കുക",
  },
  gu: {
    welcome: "તમારો અંગત સાથી. ઇમોતારા તમારી લાગણીઓ માટે બનાવાયો છે: તે લાગણીઓને ઓળખે છે, તમારી સલામતીને સૌથી પહેલા રાખે છે, અને તમારી ભાષામાં વાત કરે છે.",
    tipTitle: "Imotara કેમ અલગ છે",
    tips: [
      "સામાન્ય પ્રશ્નોત્તર ઍપ પ્રશ્નોના જવાબ આપે છે. Imotara સાંભળે છે કે તમે કેવું અનુભવો છો.",
      "જો તમે કહો કે તમે જોખમમાં છો, તો Imotara સૌથી પહેલા તમારા દેશના હેલ્પલાઇન નંબર બતાવે છે.",
      "22 ભાષાઓમાંથી કોઈ પણમાં વાત કરો — લખીને કે બોલીને.",
      "તમારા સાથીને એક નામ અને વાત કરવાની રીત આપો — દરેક જવાબ એ પ્રમાણે જ આવશે.",
      "નરમ પ્રશ્નો, ઉપદેશ નહીં. Imotara તમને વિચારવાની જગ્યા આપે છે.",
      "નાના ચેક-ઇનથી તમે જોઈ શકો છો કે સમય સાથે તમારો મૂડ કેવી રીતે બદલાય છે.",
    ],
    hint: "Imotaraએ તમારા શબ્દોની સાથે તમારી લાગણી પણ ઓળખી. સામાન્ય પ્રશ્નોત્તર ઍપ ફક્ત શબ્દોનો જ જવાબ આપત.",
    close: "બંધ કરો",
  },
  pa: {
    welcome: "ਤੁਹਾਡਾ ਨਿੱਜੀ ਸਾਥੀ। ਇਮੋਤਾਰਾ ਤੁਹਾਡੀਆਂ ਭਾਵਨਾਵਾਂ ਲਈ ਬਣਿਆ ਹੈ: ਇਹ ਭਾਵਨਾਵਾਂ ਨੂੰ ਸਮਝਦਾ ਹੈ, ਤੁਹਾਡੀ ਸੁਰੱਖਿਆ ਨੂੰ ਸਭ ਤੋਂ ਪਹਿਲਾਂ ਰੱਖਦਾ ਹੈ, ਅਤੇ ਤੁਹਾਡੀ ਭਾਸ਼ਾ ਵਿੱਚ ਗੱਲ ਕਰਦਾ ਹੈ।",
    tipTitle: "Imotara ਵੱਖਰਾ ਕਿਉਂ ਹੈ",
    tips: [
      "ਆਮ ਸਵਾਲ-ਜਵਾਬ ਐਪ ਸਵਾਲਾਂ ਦੇ ਜਵਾਬ ਦਿੰਦੀ ਹੈ। Imotara ਸੁਣਦਾ ਹੈ ਕਿ ਤੁਸੀਂ ਕਿਵੇਂ ਮਹਿਸੂਸ ਕਰ ਰਹੇ ਹੋ।",
      "ਜੇ ਤੁਸੀਂ ਕਹੋ ਕਿ ਤੁਸੀਂ ਖ਼ਤਰੇ ਵਿੱਚ ਹੋ, ਤਾਂ Imotara ਸਭ ਤੋਂ ਪਹਿਲਾਂ ਤੁਹਾਡੇ ਦੇਸ਼ ਦੇ ਹੈਲਪਲਾਈਨ ਨੰਬਰ ਦਿਖਾਉਂਦਾ ਹੈ।",
      "22 ਭਾਸ਼ਾਵਾਂ ਵਿੱਚੋਂ ਕਿਸੇ ਵਿੱਚ ਵੀ ਗੱਲ ਕਰੋ — ਲਿਖ ਕੇ ਜਾਂ ਬੋਲ ਕੇ।",
      "ਆਪਣੇ ਸਾਥੀ ਨੂੰ ਇੱਕ ਨਾਮ ਅਤੇ ਗੱਲ ਕਰਨ ਦਾ ਅੰਦਾਜ਼ ਦਿਓ — ਹਰ ਜਵਾਬ ਉਸੇ ਮੁਤਾਬਕ ਹੋਵੇਗਾ।",
      "ਨਰਮ ਸਵਾਲ, ਭਾਸ਼ਣ ਨਹੀਂ। Imotara ਤੁਹਾਨੂੰ ਸੋਚਣ ਦੀ ਥਾਂ ਦਿੰਦਾ ਹੈ।",
      "ਛੋਟੇ ਚੈੱਕ-ਇਨ ਨਾਲ ਤੁਸੀਂ ਦੇਖ ਸਕਦੇ ਹੋ ਕਿ ਸਮੇਂ ਨਾਲ ਤੁਹਾਡਾ ਮੂਡ ਕਿਵੇਂ ਬਦਲਦਾ ਹੈ।",
    ],
    hint: "Imotara ਨੇ ਤੁਹਾਡੇ ਸ਼ਬਦਾਂ ਦੇ ਨਾਲ ਤੁਹਾਡੀ ਭਾਵਨਾ ਵੀ ਸਮਝੀ। ਆਮ ਸਵਾਲ-ਜਵਾਬ ਐਪ ਸਿਰਫ਼ ਸ਼ਬਦਾਂ ਦਾ ਜਵਾਬ ਦਿੰਦੀ।",
    close: "ਬੰਦ ਕਰੋ",
  },
  or: {
    welcome: "ତୁମର ବ୍ୟକ୍ତିଗତ ସାଥୀ। ଇମୋତାରା ତୁମ ଭାବନା ପାଇଁ ତିଆରି: ଏହା ଭାବନା ବୁଝେ, ତୁମ ସୁରକ୍ଷାକୁ ସବୁଠାରୁ ଆଗରେ ରଖେ, ଏବଂ ତୁମ ଭାଷାରେ କଥା ହୁଏ।",
    tipTitle: "Imotara କାହିଁକି ଅଲଗା",
    tips: [
      "ସାଧାରଣ ପ୍ରଶ୍ନୋତ୍ତର ଆପ୍ ପ୍ରଶ୍ନର ଉତ୍ତର ଦିଏ। Imotara ଶୁଣେ ତୁମେ କିପରି ଅନୁଭବ କରୁଛ।",
      "ତୁମେ ବିପଦରେ ଅଛ ବୋଲି କହିଲେ, Imotara ପ୍ରଥମେ ତୁମ ଦେଶର ହେଲ୍ପଲାଇନ୍ ନମ୍ବର ଦେଖାଏ।",
      "22ଟି ଭାଷା ମଧ୍ୟରୁ ଯେକୌଣସିରେ କଥା ହୁଅ — ଲେଖି କିମ୍ବା କହି।",
      "ତୁମ ସାଥୀକୁ ଗୋଟିଏ ନାମ ଓ କଥା କହିବାର ଢଙ୍ଗ ଦିଅ — ପ୍ରତ୍ୟେକ ଉତ୍ତର ସେହି ଅନୁସାରେ ଆସିବ।",
      "କୋମଳ ପ୍ରଶ୍ନ, ଉପଦେଶ ନୁହେଁ। Imotara ତୁମକୁ ଭାବିବାର ସ୍ଥାନ ଦିଏ।",
      "ଛୋଟ ଚେକ୍-ଇନ୍ ଦ୍ୱାରା ତୁମେ ଦେଖିପାରିବ ସମୟ ସହ ତୁମ ମନୋଭାବ କିପରି ବଦଳେ।",
    ],
    hint: "Imotara ତୁମ କଥା ସହିତ ତୁମ ଭାବନା ମଧ୍ୟ ବୁଝିଲା। ସାଧାରଣ ପ୍ରଶ୍ନୋତ୍ତର ଆପ୍ କେବଳ କଥାର ଉତ୍ତର ଦେଇଥାନ୍ତା।",
    close: "ବନ୍ଦ କର",
  },
  ur: {
    welcome: "تمہارا ذاتی ساتھی۔ اموتارا تمہارے احساسات کے لیے بنا ہے: یہ احساسات کو سمجھتا ہے، تمہاری حفاظت کو سب سے پہلے رکھتا ہے، اور تمہاری زبان میں بات کرتا ہے۔",
    tipTitle: "Imotara مختلف کیوں ہے",
    tips: [
      "عام سوال جواب ایپ سوالوں کے جواب دیتی ہے۔ Imotara سنتا ہے کہ تم کیسا محسوس کر رہے ہو۔",
      "اگر تم کہو کہ تم خطرے میں ہو، تو Imotara سب سے پہلے تمہارے ملک کے ہیلپ لائن نمبر دکھاتا ہے۔",
      "22 زبانوں میں سے کسی میں بھی بات کرو — لکھ کر یا بول کر۔",
      "اپنے ساتھی کو ایک نام اور بات کرنے کا انداز دو — ہر جواب اسی کے مطابق ہوگا۔",
      "نرم سوال، لیکچر نہیں۔ Imotara تمہیں سوچنے کی جگہ دیتا ہے۔",
      "چھوٹے چیک اِن سے تم دیکھ سکتے ہو کہ وقت کے ساتھ تمہارا موڈ کیسے بدلتا ہے۔",
    ],
    hint: "Imotara نے تمہارے الفاظ کے ساتھ تمہارا احساس بھی سمجھا۔ عام سوال جواب ایپ صرف الفاظ کا جواب دیتی۔",
    close: "بند کرو",
  },
  ar: {
    welcome: "رفيقتك الخاصة. إيموتارا مصمَّمة لما تشعر به: تلاحظ المشاعر، وتضع سلامتك أولًا، وتتحدث معك بلغتك.",
    tipTitle: "لماذا Imotara مختلفة",
    tips: [
      "تطبيق الأسئلة والأجوبة العادي يجيب عن الأسئلة. أمّا Imotara فتصغي إلى ما تشعر به.",
      "إذا قلت إنك في خطر، تعرض Imotara أولًا أرقام المساعدة في بلدك.",
      "تحدّث بأيٍّ من 22 لغة، كتابةً أو بالصوت.",
      "امنح رفيقك اسمًا وطريقة في الكلام، وسيتبعها كل رد.",
      "أسئلة لطيفة، لا محاضرات. Imotara تمنحك مساحة للتفكير.",
      "تساعدك الوقفات القصيرة لتسجيل حالتك على رؤية كيف يتغيّر مزاجك مع الوقت.",
    ],
    hint: "لاحظت Imotara ما تشعر به، لا كلماتك فقط. تطبيق الأسئلة والأجوبة العادي كان سيجيب عن الكلمات وحدها.",
    close: "إغلاق",
  },
  he: {
    welcome: "המלווה הפרטית שלכם. אימוטרה נבנתה בשביל מה שאתם מרגישים: היא שמה לב לרגשות, שמה את הביטחון שלכם במקום הראשון ומדברת איתכם בשפה שלכם.",
    tipTitle: "למה Imotara שונה",
    tips: [
      "אפליקציה כללית של שאלות ותשובות עונה על שאלות. Imotara מקשיבה לאיך שמרגישים.",
      "כשאומרים שנמצאים בסכנה, Imotara מציגה קודם כול את מספרי העזרה במדינה שלך.",
      "אפשר לדבר בכל אחת מ־22 שפות, בהקלדה או בקול.",
      "אפשר לתת לבן או לבת הלוויה שם וסגנון דיבור, וכל תשובה תלך לפיהם.",
      "שאלות עדינות, לא הרצאות. Imotara נותנת מקום לחשוב.",
      "צ׳ק־אינים קצרים עוזרים לראות איך מצב הרוח משתנה לאורך זמן.",
    ],
    hint: "Imotara שמה לב לאיך שמרגישים, לא רק למילים. אפליקציה כללית של שאלות ותשובות הייתה עונה רק על המילים.",
    close: "סגירה",
  },
  de: {
    welcome: "Dein privater Begleiter. Imotara ist für das gemacht, was du fühlst: Es achtet auf Gefühle, stellt deine Sicherheit an erste Stelle und spricht mit dir in deiner Sprache.",
    tipTitle: "Was Imotara anders macht",
    tips: [
      "Eine gewöhnliche Frage-Antwort-App beantwortet Fragen. Imotara hört darauf, wie es dir geht.",
      "Wenn du sagst, dass du in Gefahr bist, zeigt Imotara zuerst die Hilfenummern für dein Land.",
      "Sprich in einer von 22 Sprachen – tippend oder mit deiner Stimme.",
      "Gib deinem Begleiter einen Namen und eine Art zu sprechen – jede Antwort richtet sich danach.",
      "Sanfte Fragen statt Vorträge. Imotara lässt dir Raum zum Nachdenken.",
      "Kurze Check-ins zeigen dir, wie sich deine Stimmung mit der Zeit verändert.",
    ],
    hint: "Imotara hat bemerkt, wie es dir geht – nicht nur deine Worte. Eine gewöhnliche Frage-Antwort-App hätte nur auf die Worte geantwortet.",
    close: "Schließen",
  },
  ja: {
    welcome: "あなただけのプライベートな話し相手。Imotara は気持ちのために作られています。感情に気づき、あなたの安全を第一にし、あなたの言葉で話します。",
    tipTitle: "Imotara がちがう理由",
    tips: [
      "ふつうの質問応答アプリは質問に答えます。Imotara はあなたの気持ちに耳を傾けます。",
      "危険な状態だと伝えると、Imotara はまずあなたの国の相談窓口の番号を表示します。",
      "22の言語のどれでも話せます。文字でも、声でも。",
      "話し相手に名前と話し方を決めると、どの返事もそれに沿います。",
      "お説教ではなく、やさしい問いかけ。Imotara は考えるための余白をくれます。",
      "短いチェックインで、気分が時間とともにどう変わるかが見えてきます。",
    ],
    hint: "Imotara は言葉だけでなく、あなたの気持ちにも気づきました。ふつうの質問応答アプリなら言葉にだけ答えていたでしょう。",
    close: "閉じる",
  },
  es: {
    welcome: "Tu compañía privada. Imotara está hecho para lo que sientes: nota las emociones, pone tu seguridad primero y habla contigo en tu idioma.",
    tipTitle: "Por qué Imotara es diferente",
    tips: [
      "Una app cualquiera de preguntas y respuestas responde preguntas. Imotara escucha cómo te sientes.",
      "Si dices que estás en peligro, Imotara te muestra primero los números de ayuda de tu país.",
      "Habla en cualquiera de 22 idiomas, escribiendo o con tu voz.",
      "Dale a tu acompañante un nombre y una forma de hablar, y cada respuesta la seguirá.",
      "Preguntas suaves, no sermones. Imotara te deja espacio para pensar.",
      "Los registros breves te ayudan a ver cómo cambia tu ánimo con el tiempo.",
    ],
    hint: "Imotara notó cómo te sientes, no solo tus palabras. Una app cualquiera de preguntas y respuestas solo habría respondido a las palabras.",
    close: "Cerrar",
  },
  fr: {
    welcome: "Votre compagnon privé. Imotara est fait pour ce que vous ressentez : il remarque les émotions, place votre sécurité en premier et vous parle dans votre langue.",
    tipTitle: "Ce qui rend Imotara différent",
    tips: [
      "Une appli ordinaire de questions-réponses répond à des questions. Imotara est à l'écoute de ce que vous ressentez.",
      "Si vous dites être en danger, Imotara affiche d'abord les numéros d'aide de votre pays.",
      "Parlez dans l'une des 22 langues, par écrit ou à voix haute.",
      "Donnez à votre compagnon un nom et une façon de parler : chaque réponse s'y tiendra.",
      "Des questions douces, pas des leçons. Imotara vous laisse de la place pour réfléchir.",
      "De courts bilans vous aident à voir comment votre humeur évolue avec le temps.",
    ],
    hint: "Imotara a remarqué ce que vous ressentez, pas seulement vos mots. Une appli ordinaire de questions-réponses n'aurait répondu qu'aux mots.",
    close: "Fermer",
  },
  pt: {
    welcome: "O seu companheiro privado. O Imotara foi feito para o que sente: repara nas emoções, coloca a sua segurança em primeiro lugar e fala consigo na sua língua.",
    tipTitle: "Por que o Imotara é diferente",
    tips: [
      "Uma app comum de perguntas e respostas responde a perguntas. O Imotara escuta como você se sente.",
      "Se você disser que está em perigo, o Imotara mostra primeiro os números de ajuda do seu país.",
      "Converse em qualquer um de 22 idiomas, digitando ou por voz.",
      "Dê ao seu companheiro um nome e um jeito de falar, e cada resposta vai segui-lo.",
      "Perguntas gentis, não sermões. O Imotara dá espaço para você pensar.",
      "Registros curtos ajudam você a ver como o seu humor muda com o tempo.",
    ],
    hint: "O Imotara percebeu como você se sente, não só as suas palavras. Uma app comum de perguntas e respostas responderia apenas às palavras.",
    close: "Fechar",
  },
  ru: {
    welcome: "Ваш личный собеседник. Imotara создан для ваших чувств: он замечает эмоции, ставит вашу безопасность на первое место и говорит с вами на вашем языке.",
    tipTitle: "Чем Imotara отличается",
    tips: [
      "Обычное приложение вопросов и ответов отвечает на вопросы. Imotara прислушивается к тому, что вы чувствуете.",
      "Если вы скажете, что вам грозит опасность, Imotara сначала покажет номера помощи в вашей стране.",
      "Говорите на любом из 22 языков — текстом или голосом.",
      "Дайте своему собеседнику имя и манеру речи — каждый ответ будет им следовать.",
      "Мягкие вопросы, а не нотации. Imotara даёт вам время подумать.",
      "Короткие отметки настроения помогают увидеть, как оно меняется со временем.",
    ],
    hint: "Imotara заметил, что вы чувствуете, а не только ваши слова. Обычное приложение вопросов и ответов ответило бы только на слова.",
    close: "Закрыть",
  },
  zh: {
    welcome: "您的私人陪伴。Imotara 为您的感受而生：它留意情绪，把您的安全放在第一位，并用您的语言和您交谈。",
    tipTitle: "Imotara 有什么不同",
    tips: [
      "普通问答应用回答问题。Imotara 倾听您的感受。",
      "如果您说自己有危险，Imotara 会先显示您所在国家的求助电话。",
      "可以用 22 种语言中的任何一种交谈，打字或语音都行。",
      "给您的陪伴者起个名字、定个说话方式，每一条回复都会照着来。",
      "温和的提问，而不是说教。Imotara 给您留出思考的空间。",
      "简短的心情记录，让您看到情绪如何随时间变化。",
    ],
    hint: "Imotara 留意到了您的感受，而不只是您的字句。普通问答应用只会回应字面意思。",
    close: "关闭",
  },
  id: {
    welcome: "Teman pribadimu. Imotara dibuat untuk apa yang kamu rasakan: memperhatikan emosi, mengutamakan keselamatanmu, dan berbicara dalam bahasamu.",
    tipTitle: "Mengapa Imotara berbeda",
    tips: [
      "Aplikasi tanya-jawab biasa menjawab pertanyaan. Imotara mendengarkan apa yang kamu rasakan.",
      "Jika kamu bilang sedang dalam bahaya, Imotara lebih dulu menampilkan nomor bantuan di negaramu.",
      "Bicara dalam salah satu dari 22 bahasa, lewat ketikan atau suara.",
      "Beri temanmu nama dan gaya bicara, dan setiap balasan akan mengikutinya.",
      "Pertanyaan yang lembut, bukan ceramah. Imotara memberimu ruang untuk berpikir.",
      "Check-in singkat membantumu melihat bagaimana suasana hatimu berubah dari waktu ke waktu.",
    ],
    hint: "Imotara memperhatikan perasaanmu, bukan hanya kata-katamu. Aplikasi tanya-jawab biasa hanya akan menjawab kata-katanya.",
    close: "Tutup",
  },
};

export function getDifferentStrings(lang?: string | null): DifferentStrings {
  const base = (lang ?? "").split(/[-_]/)[0].toLowerCase();
  return DIFFERENT[base] ?? DIFFERENT.en;
}

// ── ② the rotating tip ────────────────────────────────────────────────────────

export const DIFFERENT_TIP_KEY = "imotara.differentTip.v1";

/** After the first round of six, a tip comes back only every this many days. */
export const DIFFERENT_TIP_GAP_AFTER_ROUND = 3;

export type DifferentTipState = {
  /** Day (YYYY-MM-DD) this device first saw the chat — no tip on that day. */
  first: string;
  /** Day the last tip was shown, or "" if never. */
  last: string;
  /** How many tips have been shown in total. */
  shown: number;
};

export function parseDifferentTipState(raw: string | null): DifferentTipState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<DifferentTipState>;
    if (typeof v?.first !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.first)) return null;
    return {
      first: v.first,
      last: typeof v.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.last) ? v.last : "",
      shown: Number.isInteger(v.shown) && (v.shown as number) >= 0 ? (v.shown as number) : 0,
    };
  } catch {
    return null;
  }
}

function dayNumber(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/**
 * Which tip (0–5) to show today, or null for none. Rotation is decided in code:
 * tip = shown % 6, so every person sees all six in order before any repeats.
 * ⛔ never on the first day · ⛔ at most once a day · after the first round, every 3 days.
 */
export function pickDifferentTip(state: DifferentTipState | null, today: string): number | null {
  if (!state) return null; // first sight — the caller records `first` and shows nothing
  if (state.first === today) return null;
  if (state.last === today) return null;
  if (state.shown >= DIFFERENT_TIP_COUNT && state.last) {
    if (dayNumber(today) - dayNumber(state.last) < DIFFERENT_TIP_GAP_AFTER_ROUND) return null;
  }
  return state.shown % DIFFERENT_TIP_COUNT;
}

// ── ④ the one-time line under a reply ────────────────────────────────────────

export const FEELING_HINT_KEY = "imotara.feelingHint.v1";

/** Calm / happy feelings only (owner: "Only when not distressed"). Anything else ⇒ no hint. */
const CALM_FEELINGS = new Set([
  "joy", "happy", "happiness", "gratitude", "grateful", "calm", "relief", "relieved",
  "hope", "hopeful", "love", "content", "contentment", "proud", "pride", "excited", "excitement", "surprise",
]);

export function isCalmFeeling(emotion?: string | null): boolean {
  return CALM_FEELINGS.has(String(emotion ?? "").trim().toLowerCase());
}

/** Once per device; only a calm/happy feeling; never after a crisis; never beside another card; never on the first reply. */
export function shouldShowFeelingHint(a: {
  seen: boolean;
  emotion?: string | null;
  crisisInThread: boolean;
  otherCardShowing: boolean;
  userMessageCount: number;
}): boolean {
  if (a.seen || a.crisisInThread || a.otherCardShowing) return false;
  if (a.userMessageCount < 2) return false;
  return isCalmFeeling(a.emotion);
}
