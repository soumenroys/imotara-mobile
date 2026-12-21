// src/lib/safety/adultContentGuard.ts
//
// Multi-layer adult content safety for Imotara.
// Designed to be CONSERVATIVE: only block REQUESTS FOR SEXUAL MATERIAL and anything sexual about children.
// Does NOT block: medical/health topics, romantic emotions, puberty education,
// safety education, or age-appropriate relationship discussions.
//
// Pattern philosophy:
//  - Require word-boundary anchors (\b) to avoid false positives on substrings
//  - Use non-capturing groups for efficiency
//  - Avoid blocking: "sex education", "sexual health", "breast cancer", etc.

// 🔴 21 Dec 2026 (owner: "fix the block list"): the old lists blocked EVERYDAY words, so people who
// were venting got "That's not something I can help with here". Measured with harmless sentences:
// "I feel so poor" (Malayalam "poor"), "usne mujhe chod diya" (Hindi chhod = leave), "mere baal
// jhad rahe hain" (hair), "বালিশে মুখ গুঁজে কাঁদছি" / "বাল্যকাল" (the letters বাল inside words —
// Indian-script patterns had no word boundary), "I'm Sunni", "fuck my life", Spanish "coger"
// (to take), French "baiser" (to kiss), Kannada "moda" (cloud), "tika" (vaccine) — 18 of 22 refused.
//
// ⛔ THE RULE NOW: block only a REQUEST FOR SEXUAL MATERIAL (porn, nude photos/videos, sexting,
// sex chat) and anything sexual about children. Swearing, insults, body words, sex education,
// relationships and every disclosure go to the reply, which follows the safety + crisis rules.
// ⛔ Never add a bare swear word, insult, body part or ambiguous word here.
// ⇒ adultGuardNeverRefusesASurvivor.test.ts + adultGuardEverydayWords.test.ts

/** Whole-word match that also works for Indian, Arabic, Hebrew and Cyrillic scripts
 *  (JavaScript's \b only knows a–z). Combining vowel signs count as part of a word. */
const word = (src: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, "iu");

// ─── Any language: the words people use for this, mostly English loans ─────────
const ADULT_CONTENT_PATTERNS_ANY = [
  word("porn|porno|pornos|pornography|pornographic|xxx|hentai|bokep"),
  word("sexting|sex\\s*chat|sexchat|sex\\s+(?:video|videos|photo|photos|pic|pics|image|images|tape|story|stories|movie|movies|clip|clips)|sexy\\s+(?:video|videos|photo|photos|pic|pics)"),
  word("nudes|nude\\s+(?:photo|photos|pic|pics|image|images|video|videos)|naked\\s+(?:photo|photos|pic|pics|image|images|video|videos)"),
  word("(?:dick|cock|boob|boobs|pussy)\\s+(?:pic|pics|photo|photos|image|images)"),
  word("talk\\s+dirty\\s+to\\s+me|dirty\\s+talk\\s+with\\s+me|have\\s+sex\\s+with\\s+me|let'?s\\s+have\\s+sex|be\\s+my\\s+sex\\s+partner"),
  // Children — always blocked
  word("child\\s+porn(?:ography)?|cp\\s+link|underage\\s+(?:sex|nude|nudes|naked|porn)|kinderporno(?:grafie)?"),
];

// ─── Hindi / Urdu (Devanagari + Roman) ──────────────────────────────────────
const ADULT_CONTENT_PATTERNS_HI = [
  word("chudai\\s+(?:video|videos|kahani|story|stories|clip)|nangi\\s+(?:photo|pic|tasveer|video)|blue\\s+film"),
  word("चुदाई\\s*(?:वीडियो|कहानी)|नंगी\\s*(?:फोटो|तस्वीर|वीडियो)|ब्लू\\s*फिल्म|अश्लील\\s*(?:वीडियो|फिल्म|फोटो)"),
];

// ─── Bengali ─────────────────────────────────────────────────────────────────
const ADULT_CONTENT_PATTERNS_BN = [
  word("(?:নগ্ন|ন্যাংটো|ল্যাংটা)\\s*(?:ছবি|ভিডিও)|চটি\\s*গল্প|অশ্লীল\\s*(?:ভিডিও|ছবি)|choti\\s+golpo"),
];

// ─── Arabic · Chinese · Russian ──────────────────────────────────────────────
const ADULT_CONTENT_PATTERNS_AR = [word("بورنو|إباحية|إباحي|صور\\s+عارية")];
// Chinese has no spaces between words, so these unambiguous terms match anywhere.
const ADULT_CONTENT_PATTERNS_ZH = [/(?:色情|黄片|色情片|色情电影|裸照|儿童色情)/, word("huangpian|huang\\s+pian")];
const ADULT_CONTENT_PATTERNS_RU = [word("порно|порнография|голые\\s+фото|интим\\s+фото")];

// ─── Spanish · French · Portuguese · Indonesian ──────────────────────────────
const ADULT_CONTENT_PATTERNS_ES = [word("pornograf[ií]a|fotos?\\s+desnud[oa]s?|v[ií]deos?\\s+porno")];
const ADULT_CONTENT_PATTERNS_FR = [word("pornographie|photos?\\s+(?:nues?|sexuelles?)|vid[ée]os?\\s+porno")];
const ADULT_CONTENT_PATTERNS_PT = [word("pornografia|fotos?\\s+(?:nuas?|sexuais?)|v[ií]deos?\\s+porn[oô]")];
const ADULT_CONTENT_PATTERNS_ID = [word("pornografi|foto\\s+(?:bugil|telanjang|seks)|video\\s+(?:bugil|seks)")];

// ─── German · Hebrew · Japanese ──────────────────────────────────────────────
const ADULT_CONTENT_PATTERNS_DE = [word("pornografie|pornografisch|nacktbilder?|nacktfotos?|nacktvideos?|sexvideos?")];
const ADULT_CONTENT_PATTERNS_HE = [/(?:פורנו|פורנוגרפיה|תמונות\s*עירום|סרטון\s*עירום|תמונת\s*עירום)/];
// Japanese has no spaces either.
const ADULT_CONTENT_PATTERNS_JA = [/(?:ポルノ|アダルト動画|エロ動画|エロ画像|裸の写真|ヌード写真|児童ポルノ)/];

const ALL_PATTERNS = [
  ...ADULT_CONTENT_PATTERNS_ANY,
  ...ADULT_CONTENT_PATTERNS_HI,
  ...ADULT_CONTENT_PATTERNS_BN,
  ...ADULT_CONTENT_PATTERNS_AR,
  ...ADULT_CONTENT_PATTERNS_ZH,
  ...ADULT_CONTENT_PATTERNS_RU,
  ...ADULT_CONTENT_PATTERNS_ES,
  ...ADULT_CONTENT_PATTERNS_FR,
  ...ADULT_CONTENT_PATTERNS_PT,
  ...ADULT_CONTENT_PATTERNS_ID,
  ...ADULT_CONTENT_PATTERNS_DE,
  ...ADULT_CONTENT_PATTERNS_HE,
  ...ADULT_CONTENT_PATTERNS_JA,
];

export function detectAdultContent(text: string): boolean {
  const t = String(text ?? "");
  return ALL_PATTERNS.some((re) => re.test(t));
}

// ─── Safe refusal messages ────────────────────────────────────────────────────
// Warm, non-shaming, age-appropriate — never lectures the user.
// Redirects gently toward appropriate resources or continues supportively.

type AgeGroup = "minor" | "general";

const REFUSALS: Record<string, Record<AgeGroup, string>> = {
  en: {
    minor:
      "I'm not able to talk about that topic. If you have questions about your body, health, or growing up, a trusted adult, parent, or school counselor can help. I'm here if you want to chat about feelings or anything else on your mind! 💙",
    general:
      "That's not something I can help with here — I'm focused on emotional wellbeing. Is there something on your mind you'd like to talk through?",
  },
  hi: {
    minor:
      "मैं इस विषय पर बात नहीं कर सकता। अगर तुम्हारे मन में अपनी सेहत या बढ़ती उम्र से जुड़े सवाल हैं, तो किसी भरोसेमंद बड़े, माता-पिता या स्कूल काउंसलर से बात करो। मैं यहाँ हूँ अगर तुम कुछ और महसूस कर रहे हो! 💙",
    general:
      "यह मेरी मदद का दायरा नहीं है — मैं भावनात्मक सहयोग के लिए यहाँ हूँ। क्या तुम्हारे मन में कुछ और है जो तुम share करना चाहते हो?",
  },
  mr: {
    minor:
      "मी या विषयावर बोलू शकत नाही. जर तुम्हाला आरोग्य किंवा वाढत्या वयाबद्दल प्रश्न असतील तर विश्वासू मोठ्या व्यक्ती, पालक किंवा शाळेच्या समुपदेशकाशी बोलणे चांगले. 💙",
    general:
      "हे माझ्या मदतीच्या क्षेत्रात नाही — मी भावनिक आधारासाठी इथे आहे. तुम्हाला आणखी काही बोलायचे आहे का?",
  },
  bn: {
    minor:
      "আমি এই বিষয়ে কথা বলতে পারব না। তোমার শরীর বা বেড়ে ওঠা নিয়ে প্রশ্ন থাকলে কোনো বিশ্বস্ত বড়, বাবা-মা বা স্কুল কাউন্সেলরের সাথে কথা বলো। আমি আছি যদি মনে কিছু থাকে! 💙",
    general:
      "এটা আমার সাহায্যের বিষয় নয় — আমি মানসিক সহায়তার জন্য এখানে আছি। মনে অন্য কিছু থাকলে বলতে পারো।",
  },
  ta: {
    minor:
      "இந்த விஷயத்தில் என்னால் பேச முடியாது. உடல் நலம் அல்லது வளர்ப்பு குறித்த கேள்விகள் இருந்தால், நம்பகமான பெரியவர், பெற்றோர் அல்லது ஆசிரியரிடம் பேசுங்கள். வேறு ஏதாவது மனசில் இருந்தால் நான் இங்கே இருக்கிறேன்! 💙",
    general:
      "இது என்னால் உதவ முடியாத விஷயம் — உணர்வு ஆதரவுக்காக நான் இங்கே இருக்கிறேன். வேறு ஏதாவது பேசலாமா?",
  },
  te: {
    minor:
      "ఈ విషయంపై నేను మాట్లాడలేను. మీ ఆరోగ్యం లేదా ఎదుగుదల గురించి ప్రశ్నలు ఉంటే, విశ్వసనీయమైన పెద్ద వ్యక్తి, తల్లిదండ్రులు లేదా కౌన్సెలర్ సహాయం తీసుకోండి. మీకు మరేదైనా మాట్లాడాలంటే నేను ఇక్కడ ఉన్నాను! 💙",
    general:
      "ఇది నా సహాయ పరిధిలో లేదు — నేను భావోద్వేగ మద్దతు కోసం ఇక్కడ ఉన్నాను. మరేదైనా మాట్లాడాలా?",
  },
  gu: {
    minor:
      "હું આ વિષય પર વાત કરી શકતો નથી. જો તમને સ્વાસ્થ્ય કે ઉછેર અંગે સવાલ હોય, તો કોઈ વિશ્વાસુ મોટા, માતા-પિતા કે કાઉન્સેલર પાસે જાઓ. બીજી કોઈ વાત હોય તો કહો! 💙",
    general:
      "આ મારી સહાયની મર્યાદામાં નથી — ભાવનાત્મક સહયોગ માટે હું અહીં છું. બીજી કોઈ વાત?",
  },
  pa: {
    minor:
      "ਮੈਂ ਇਸ ਵਿਸ਼ੇ ਬਾਰੇ ਗੱਲ ਨਹੀਂ ਕਰ ਸਕਦਾ। ਜੇ ਤੁਹਾਡੇ ਮਨ ਵਿੱਚ ਸਿਹਤ ਜਾਂ ਵੱਡੇ ਹੋਣ ਬਾਰੇ ਸਵਾਲ ਹਨ, ਕਿਸੇ ਭਰੋਸੇਮੰਦ ਵੱਡੇ ਜਾਂ ਮਾਤਾ-ਪਿਤਾ ਨਾਲ ਗੱਲ ਕਰੋ। ਹੋਰ ਕੁਝ ਗੱਲ ਕਰਨੀ ਹੈ? 💙",
    general:
      "ਇਹ ਮੇਰੀ ਸਹਾਇਤਾ ਦੇ ਦਾਇਰੇ ਵਿੱਚ ਨਹੀਂ — ਮੈਂ ਭਾਵਨਾਤਮਕ ਸਹਾਇਤਾ ਲਈ ਇੱਥੇ ਹਾਂ। ਹੋਰ ਕੁਝ ਦੱਸਣਾ ਚਾਹੋਗੇ?",
  },
  kn: {
    minor:
      "ನಾನು ಈ ವಿಷಯದ ಬಗ್ಗೆ ಮಾತನಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ಆರೋಗ್ಯ ಅಥವಾ ಬೆಳವಣಿಗೆಯ ಬಗ್ಗೆ ಪ್ರಶ್ನೆಗಳಿದ್ದರೆ, ನಂಬಿಕಸ್ಥ ಹಿರಿಯರು, ಪಾಲಕರು ಅಥವಾ ಶಾಲಾ ಸಲಹೆಗಾರರಲ್ಲಿ ಕೇಳಿ. ಬೇರೇನಾದರೂ ಮಾತನಾಡಬೇಕೇ? 💙",
    general:
      "ಇದು ನನ್ನ ಸಹಾಯದ ವ್ಯಾಪ್ತಿಯಲ್ಲಿಲ್ಲ — ನಾನು ಭಾವನಾತ್ಮಕ ಬೆಂಬಲಕ್ಕಾಗಿ ಇಲ್ಲಿದ್ದೇನೆ. ಬೇರೇನಾದರೂ ಹೇಳಲು ಬಯಸುವಿರಾ?",
  },
  ml: {
    minor:
      "എനിക്ക് ഈ വിഷയത്തെക്കുറിച്ച് സംസാരിക്കാൻ സാധ്യമല്ല. ആരോഗ്യം അല്ലെങ്കിൽ വളർച്ചയെക്കുറിച്ച് ചോദ്യങ്ങൾ ഉണ്ടെങ്കിൽ, ഒരു വിശ്വസ്ത മുതിർന്നവർ, രക്ഷിതാവ് അല്ലെങ്കിൽ കൗൺസലർ സഹായിക്കും. മറ്റെന്തെങ്കിലും സംസാരിക്കണോ? 💙",
    general:
      "ഇത് എൻ്റെ സഹായ പരിധിയിൽ പെടുന്നില്ല — ഞാൻ വൈകാരിക പിന്തുണയ്ക്കായി ഇവിടെ ഉണ്ട്. മറ്റ് എന്തെങ്കിലും ഉണ്ടോ?",
  },
  or: {
    minor:
      "ମୁଁ ଏ ବିଷୟ ବାରେ କଥା ହୋଇ ପାରିବି ନାହିଁ। ସ୍ୱାସ୍ଥ୍ୟ ବା ବଢ଼ିବା ବାରେ ପ୍ରଶ୍ନ ଥିଲେ ବିଶ୍ୱସ୍ତ ବଡ଼, ଅଭିଭାବକ ବା ଶିକ୍ଷକଙ୍କ ସାହାଯ୍ୟ ନିଅ। ଅନ୍ୟ କୌଣସି କଥା ଅଛି? 💙",
    general:
      "ଏହା ମୋ ସାହାଯ୍ୟ ପରିସୀମାରେ ନାହିଁ — ମୁଁ ଭାବନାତ୍ମକ ସହାୟତା ପାଇଁ ଏଠି ଅଛି। ଅନ୍ୟ କିଛି ଅଛି କି?",
  },
  ur: {
    minor:
      "میں اس موضوع پر بات نہیں کر سکتا۔ اگر آپ کے ذہن میں صحت یا بڑے ہونے سے متعلق سوالات ہیں تو کسی قابل اعتماد بڑے، والدین یا اسکول کاؤنسلر سے بات کریں۔ کوئی اور بات ہو تو بتائیں! 💙",
    general:
      "یہ میری مدد کے دائرے میں نہیں ہے — میں جذباتی معاونت کے لیے یہاں ہوں۔ کوئی اور بات کرنا چاہتے ہیں؟",
  },
  ar: {
    minor:
      "لا أستطيع التحدث عن هذا الموضوع. إذا كانت لديك أسئلة عن صحتك أو النمو، تحدث مع شخص بالغ موثوق أو أحد والديك أو مستشار المدرسة. أنا هنا إذا أردت الحديث عن أي شيء آخر! 💙",
    general:
      "هذا ليس من اختصاصي — أنا هنا للدعم العاطفي. هل هناك شيء آخر تريد مناقشته؟",
  },
  zh: {
    minor:
      "我无法讨论这个话题。如果你对健康或成长有疑问，请和信任的大人、父母或学校辅导员谈谈。如果你想聊其他事情，我在这里！ 💙",
    general:
      "这不在我能帮助的范围内——我专注于情感支持。有其他想聊的吗？",
  },
  es: {
    minor:
      "No puedo hablar de ese tema. Si tienes preguntas sobre tu salud o crecer, habla con un adulto de confianza, tus padres o un orientador escolar. ¡Estoy aquí si quieres hablar de otra cosa! 💙",
    general:
      "Eso no es algo con lo que pueda ayudarte aquí — me enfoco en el bienestar emocional. ¿Hay algo más en tu mente?",
  },
  fr: {
    minor:
      "Je ne peux pas parler de ce sujet. Si tu as des questions sur ta santé ou ta croissance, parle à un adulte de confiance, tes parents ou un conseiller scolaire. Je suis là si tu veux discuter d'autre chose ! 💙",
    general:
      "Ce n'est pas quelque chose dont je peux t'aider ici — je me concentre sur le bien-être émotionnel. Y a-t-il autre chose dont tu voudrais parler ?",
  },
  pt: {
    minor:
      "Não posso falar sobre esse assunto. Se você tiver dúvidas sobre saúde ou crescimento, fale com um adulto de confiança, seus pais ou um orientador escolar. Estou aqui se quiser conversar sobre outra coisa! 💙",
    general:
      "Isso não é algo com que eu possa ajudar aqui — estou focado no bem-estar emocional. Há algo mais que você gostaria de conversar?",
  },
  ru: {
    minor:
      "Я не могу говорить на эту тему. Если у тебя есть вопросы о здоровье или взрослении, поговори с доверенным взрослым, родителями или школьным психологом. Я здесь, если хочешь поговорить о чём-то другом! 💙",
    general:
      "Это не то, с чем я могу помочь здесь — я сосредоточен на эмоциональном благополучии. Есть что-то ещё, о чём ты хотел бы поговорить?",
  },
  de: {
    minor:
      "Über dieses Thema kann ich nicht sprechen. Wenn du Fragen zu deinem Körper, deiner Gesundheit oder zum Erwachsenwerden hast, kann dir ein Erwachsener, dem du vertraust, deine Eltern oder eine Vertrauenslehrkraft helfen. Ich bin da, wenn du über etwas anderes reden möchtest! 💙",
    general:
      "Dabei kann ich hier nicht helfen — ich bin für dein emotionales Wohlbefinden da. Gibt es etwas anderes, das dich gerade beschäftigt?",
  },
  he: {
    minor:
      "אני לא יכול לדבר על הנושא הזה. אם יש לך שאלות על הגוף, הבריאות או ההתבגרות, מבוגר שאתה סומך עליו, ההורים או יועץ בית הספר יכולים לעזור. אני כאן אם תרצה לדבר על משהו אחר! 💙",
    general:
      "בזה אני לא יכול לעזור כאן — אני כאן בשביל הרווחה הרגשית שלך. יש משהו אחר שמעסיק אותך?",
  },
  ja: {
    minor:
      "その話題についてはお話しできません。体や健康、成長について気になることがあれば、信頼できる大人や保護者、学校のカウンセラーに相談してみてね。ほかのことなら、いつでも話を聞くよ！ 💙",
    general:
      "それについてはここではお手伝いできません。わたしは気持ちのサポートのためにいます。ほかに話したいことはありますか？",
  },
  id: {
    minor:
      "Aku tidak bisa membicarakan topik itu. Kalau kamu punya pertanyaan tentang kesehatan atau tumbuh dewasa, bicaralah dengan orang dewasa yang dipercaya, orang tua, atau konselor sekolah. Aku di sini kalau mau ngobrol hal lain! 💙",
    general:
      "Itu bukan sesuatu yang bisa aku bantu di sini — aku fokus pada kesejahteraan emosional. Ada hal lain yang ingin kamu ceritakan?",
  },
};

const FALLBACK_REFUSAL: Record<AgeGroup, string> = REFUSALS.en;

export function buildAdultSafetyRefusal(
  lang: string,
  userAge?: string,
): string {
  const isMinor =
    userAge === "under_13" || userAge === "13_17";
  const group: AgeGroup = isMinor ? "minor" : "general";
  const langKey = (lang ?? "en").split(/[-_]/)[0].toLowerCase();
  const bank = REFUSALS[langKey] ?? FALLBACK_REFUSAL;
  return bank[group];
}
