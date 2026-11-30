// src/lib/welcome/starters.ts
//
// #205 (owner, 30 Nov 2026 — "the app's first screen in the person's language"): with a non-English language
// chosen, the empty chat still said "Not sure where to begin? Tap one:" and offered six ENGLISH starters, and the
// "Or try in your language" row listed only Indian languages. Now the heading + six starters come in the
// language the greeting already speaks (welcomeLang in ChatScreen: chosen language, else the phone's).
//
// ⚠️ A starter IS the person's first message (tapping sends it), so:
//   • first person, natural, gender-neutral where the language marks gender (he / ar / fr / es / pt / ru / mr / pa);
//   • ⛔ none may contain a crisis or soft-distress phrase — a starter must never raise the crisis card on its own
//     (checked against isCrisisTier2 + isSoftDistress22 in starters22.test.ts; the app's Indic tier-1 words are
//     checked there too).
// Same 6 meanings in the same order in every language: low · stressed · upset · stuck · talk · good news.

export type StarterSet = { heading: string; items: [string, string, string, string, string, string] };

export const STARTER_EMOJI = ["😔", "😰", "😡", "😕", "💬", "🌟"] as const;

export const STARTERS: Record<string, StarterSet> = {
  en: { heading: "Not sure where to begin? Tap one:", items: [
    "I'm feeling low today", "I'm stressed and overwhelmed", "Something really upset me",
    "I feel stuck and don't know what to do", "I just need to talk", "Something good happened today"] },
  hi: { heading: "समझ नहीं आ रहा कहाँ से शुरू करें? इनमें से एक चुनें:", items: [
    "आज मेरा मन उदास है", "मुझ पर बहुत तनाव है, सब कुछ भारी लग रहा है", "किसी बात ने मुझे बहुत परेशान किया है",
    "मैं उलझन में हूँ, समझ नहीं आ रहा क्या करूँ", "मुझे बस किसी से बात करनी है", "आज कुछ अच्छा हुआ"] },
  mr: { heading: "कुठून सुरुवात करावी कळत नाहीये? यापैकी एक निवडा:", items: [
    "आज माझं मन उदास आहे", "मला खूप ताण आलाय, सगळं जड वाटतंय", "एका गोष्टीने मला खूप त्रास झालाय",
    "अडकल्यासारखं वाटतंय, काय करावं कळत नाही", "मला फक्त कोणाशी तरी बोलायचंय", "आज काहीतरी छान घडलं"] },
  bn: { heading: "কোথা থেকে শুরু করবে বুঝতে পারছ না? একটা বেছে নাও:", items: [
    "আজ মনটা খারাপ লাগছে", "খুব চাপে আছি, সব কিছু ভারী লাগছে", "একটা ব্যাপারে খুব কষ্ট পেয়েছি",
    "আটকে গেছি, কী করব বুঝতে পারছি না", "শুধু কারও সঙ্গে কথা বলতে চাই", "আজ ভালো কিছু হয়েছে"] },
  ta: { heading: "எங்கே தொடங்குவது என்று தெரியவில்லையா? ஒன்றைத் தொடுங்கள்:", items: [
    "இன்று மனசு சரியில்லை", "ரொம்ப மன அழுத்தமா இருக்கு, எல்லாம் பாரமா இருக்கு", "ஒரு விஷயம் என்னை ரொம்ப வருத்தப்படுத்திச்சு",
    "என்ன செய்யறதுன்னு தெரியல, மாட்டிக்கிட்ட மாதிரி இருக்கு", "யார்கிட்டயாவது பேசணும்", "இன்னைக்கு ஒரு நல்ல விஷயம் நடந்துச்சு"] },
  te: { heading: "ఎక్కడ మొదలుపెట్టాలో తెలియట్లేదా? ఒకటి ఎంచుకోండి:", items: [
    "ఈరోజు మనసు బాగోలేదు", "చాలా ఒత్తిడిగా ఉంది, అంతా భారంగా అనిపిస్తోంది", "ఒక విషయం నన్ను చాలా బాధపెట్టింది",
    "ఏం చేయాలో తెలియట్లేదు, ఇరుక్కుపోయినట్టు ఉంది", "ఎవరితోనైనా మాట్లాడాలని ఉంది", "ఈరోజు ఒక మంచి విషయం జరిగింది"] },
  kn: { heading: "ಎಲ್ಲಿಂದ ಶುರು ಮಾಡಬೇಕು ಗೊತ್ತಾಗುತ್ತಿಲ್ಲವೇ? ಒಂದನ್ನು ಆರಿಸಿ:", items: [
    "ಇವತ್ತು ಮನಸ್ಸು ಸರಿಯಿಲ್ಲ", "ತುಂಬಾ ಒತ್ತಡದಲ್ಲಿದ್ದೇನೆ, ಎಲ್ಲವೂ ಭಾರವೆನಿಸುತ್ತಿದೆ", "ಒಂದು ವಿಷಯ ನನಗೆ ತುಂಬಾ ಬೇಸರ ತಂದಿದೆ",
    "ಏನು ಮಾಡಬೇಕು ಗೊತ್ತಾಗುತ್ತಿಲ್ಲ, ಸಿಕ್ಕಿಹಾಕಿಕೊಂಡಂತಿದೆ", "ಯಾರ ಜೊತೆಯಾದರೂ ಮಾತನಾಡಬೇಕು", "ಇವತ್ತು ಒಂದು ಒಳ್ಳೆಯ ವಿಷಯ ನಡೆಯಿತು"] },
  ml: { heading: "എവിടെ തുടങ്ങണമെന്ന് അറിയില്ലേ? ഒന്ന് തിരഞ്ഞെടുക്കൂ:", items: [
    "ഇന്ന് മനസ്സ് ശരിയല്ല", "വല്ലാത്ത സമ്മർദ്ദമുണ്ട്, എല്ലാം ഭാരമായി തോന്നുന്നു", "ഒരു കാര്യം എന്നെ വല്ലാതെ വിഷമിപ്പിച്ചു",
    "എന്ത് ചെയ്യണമെന്ന് അറിയില്ല, കുടുങ്ങിയ പോലെ", "ആരോടെങ്കിലും ഒന്ന് സംസാരിക്കണം", "ഇന്ന് ഒരു നല്ല കാര്യം സംഭവിച്ചു"] },
  gu: { heading: "ક્યાંથી શરૂ કરવું સમજાતું નથી? એક પસંદ કરો:", items: [
    "આજે મન ઉદાસ છે", "ખૂબ તણાવ છે, બધું ભારે લાગે છે", "એક વાતે મને ખૂબ દુઃખ પહોંચાડ્યું",
    "શું કરવું સમજાતું નથી, ફસાઈ ગયા જેવું લાગે છે", "બસ કોઈની સાથે વાત કરવી છે", "આજે કંઈક સારું થયું"] },
  pa: { heading: "ਸਮਝ ਨਹੀਂ ਆ ਰਿਹਾ ਕਿੱਥੋਂ ਸ਼ੁਰੂ ਕਰੀਏ? ਇੱਕ ਚੁਣੋ:", items: [
    "ਅੱਜ ਮਨ ਉਦਾਸ ਹੈ", "ਬਹੁਤ ਤਣਾਅ ਹੈ, ਸਭ ਕੁਝ ਭਾਰੀ ਲੱਗ ਰਿਹਾ ਹੈ", "ਕਿਸੇ ਗੱਲ ਨੇ ਮੈਨੂੰ ਬਹੁਤ ਦੁਖੀ ਕੀਤਾ ਹੈ",
    "ਸਮਝ ਨਹੀਂ ਆ ਰਿਹਾ ਕੀ ਕਰਾਂ", "ਬੱਸ ਕਿਸੇ ਨਾਲ ਗੱਲ ਕਰਨੀ ਹੈ", "ਅੱਜ ਕੁਝ ਚੰਗਾ ਹੋਇਆ"] },
  or: { heading: "କେଉଁଠୁ ଆରମ୍ଭ କରିବେ ଜାଣିପାରୁନାହାନ୍ତି? ଗୋଟିଏ ବାଛନ୍ତୁ:", items: [
    "ଆଜି ମନ ଖରାପ ଲାଗୁଛି", "ବହୁତ ଚାପରେ ଅଛି, ସବୁ ଭାରି ଲାଗୁଛି", "ଗୋଟିଏ କଥା ମୋତେ ବହୁତ ଦୁଃଖ ଦେଲା",
    "କ'ଣ କରିବି ବୁଝିପାରୁନି, ଫସିଗଲା ପରି ଲାଗୁଛି", "କାହା ସହ ଟିକେ କଥା ହେବାକୁ ଚାହେଁ", "ଆଜି କିଛି ଭଲ ଘଟିଲା"] },
  ur: { heading: "سمجھ نہیں آ رہا کہاں سے شروع کریں؟ ان میں سے ایک چنیں:", items: [
    "آج میرا دل اداس ہے", "بہت دباؤ میں ہوں، سب کچھ بھاری لگ رہا ہے", "کسی بات نے مجھے بہت پریشان کیا ہے",
    "سمجھ نہیں آ رہا کیا کروں", "بس کسی سے بات کرنی ہے", "آج کچھ اچھا ہوا"] },
  ar: { heading: "لا تعرف من أين تبدأ؟ اختر واحدة:", items: [
    "أشعر بالحزن اليوم", "أشعر بضغط كبير وكل شيء ثقيل", "شيء ما أزعجني كثيرًا",
    "لا أعرف ماذا أفعل", "أحتاج فقط أن أتحدث", "حدث شيء جميل اليوم"] },
  he: { heading: "לא בטוחים מאיפה להתחיל? בחרו אחד:", items: [
    "מצב הרוח שלי ירוד היום", "יש עליי הרבה לחץ והכול כבד", "משהו ממש הרגיז אותי",
    "אין לי מושג מה לעשות", "בא לי פשוט לדבר", "קרה לי משהו טוב היום"] },
  ja: { heading: "何から話せばいいか迷ったら、ひとつ選んでください：", items: [
    "今日は気分が落ち込んでいます", "ストレスがたまって、いっぱいいっぱいです", "すごく嫌なことがありました",
    "どうしたらいいか分からなくて、行き詰まっています", "ただ話を聞いてほしい", "今日いいことがありました"] },
  zh: { heading: "不知道从哪里开始？选一个吧：", items: [
    "我今天心情很低落", "我压力很大，感觉应付不过来", "有件事让我很难受",
    "我卡住了，不知道该怎么办", "我只是想找人说说话", "今天发生了一件好事"] },
  ru: { heading: "Не знаете, с чего начать? Выберите:", items: [
    "Мне сегодня грустно", "У меня сильный стресс, всё навалилось", "Меня что-то очень расстроило",
    "Не понимаю, что делать дальше", "Мне просто нужно поговорить", "Сегодня случилось что-то хорошее"] },
  es: { heading: "¿No sabes por dónde empezar? Elige una:", items: [
    "Hoy estoy con el ánimo bajo", "Tengo mucho estrés y no doy abasto", "Algo me molestó mucho",
    "No sé qué hacer ni por dónde seguir", "Solo necesito hablar", "Hoy me pasó algo bueno"] },
  fr: { heading: "Tu ne sais pas par où commencer ? Choisis :", items: [
    "Je n'ai pas le moral aujourd'hui", "J'ai beaucoup de stress en ce moment", "Il s'est passé quelque chose qui m'a fait de la peine",
    "Je ne sais pas quoi faire", "J'ai juste besoin de parler", "Il m'est arrivé quelque chose de bien aujourd'hui"] },
  de: { heading: "Weißt du nicht, wo du anfangen sollst? Tipp eins an:", items: [
    "Mir geht es heute nicht gut", "Ich habe gerade viel Stress, es ist alles zu viel", "Etwas hat mich richtig getroffen",
    "Ich komme nicht weiter und weiß nicht, was ich tun soll", "Ich möchte einfach reden", "Heute ist etwas Schönes passiert"] },
  pt: { heading: "Não sabe por onde começar? Escolha um:", items: [
    "Hoje o meu ânimo está baixo", "Estou com muito estresse, está tudo pesado", "Uma coisa me chateou muito",
    "Não sei o que fazer", "Só preciso conversar", "Hoje aconteceu uma coisa boa"] },
  id: { heading: "Bingung mau mulai dari mana? Pilih salah satu:", items: [
    "Hari ini aku lagi sedih", "Aku lagi stres banget dan kewalahan", "Ada sesuatu yang bikin aku kesal banget",
    "Aku bingung, nggak tahu harus ngapain", "Aku cuma butuh ngobrol", "Hari ini ada hal baik yang terjadi"] },
};

/** The starter set for a language code ("bn", "pt-BR"…); English when the language has none. */
export function startersFor(lang: string | null | undefined): StarterSet & { lang: string } {
  const code = String(lang ?? "").toLowerCase().split(/[-_]/)[0];
  const key = STARTERS[code] ? code : "en";
  return { ...STARTERS[key], lang: key };
}
