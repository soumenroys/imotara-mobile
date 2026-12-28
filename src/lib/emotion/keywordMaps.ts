// src/lib/emotion/keywordMaps.ts
// Centralized multilingual keyword regex used by local/heuristic emotion inference.
// NOTE: Keep these additive and conservative to avoid false positives.

import { escapeRegexLiteral } from "./regexUtils";
import { isEatingDisorderRisk } from "../safety/eatingDisorder22";

// --------------------------------------------------
// Language routing hints (NOT emotion)
// Keep conservative to avoid false positives.
// --------------------------------------------------

// Romanized Hindi (Latin script) hints
export const ROMAN_HI_LANG_HINT_REGEX =
    /\b(hai|haan|nahi|nahin|kya|kyun|kyunki|kyonki|kaise|kab|kahan|aaj|kal|bhai|yaar|mummy|papa|didi|jaldi|khana|bhook|ghar|Kaun|Achha|Thik|Tum|Aap|Hum|Woh|Yeh|Sab|Kuch|Toh|Bhi|Na|Aur|Bas|Shayad|Jarur|Waisa|Aisa|Chal|Kar|Ho|Gaya|Raha|Chahiye|Bol|Bata|Milte|Abhi|Thoda|Zyada|Maza|Maaf|Shukriya|bahut|bohot|mujhe|mujhse|tumhe|tumhare|apna|apni|apne|matlab|lekin|agar|phir|sochna|socha|karo|karta|karti|samajh|samajhna|hona|hone|wahi|wohi|unhe|unko|humne|dono|rehna|sunna|theek hai|kuch nahi|pata nahi|kya hua|kya hoga|isliye|isiliye|mujhe lagta|lag raha)\b/i;

// Romanized Bengali (Latin script) hints
export const ROMAN_BN_LANG_HINT_REGEX =
    /\b(Ki|Hae|hoe|Na|Kemon|Bhalo|Ki khobor|Achi|Ar|Ekhon|Pore|Korcho|Khai|Ghum|Jachhi|Aschi|Bolche|Dekha|Janina|Bujhlam|Sunte|Tumi|Apni|Tui|Amra|Ora|Bari|Baire|Office|College|Bondhu|Ke|Acha|Thik ache|Sotti|Tai|Keno|Kothay|Kobe|Kokhon|Ekdom|Hoyto|Osthir|Cholo|Boka|Pagol|Misti|Dhur|Ghumao|Kotha|Hobe|Bad dao|baad|ami|acho|accho|onekdin|chol|kothao|adda|gosip|gossip|joma|ache|khub|barite|ghor|mon|kharap|lagche|hocche|hochhe|korchi|korchhi|parchi|parchhi|morte|marte|chai|bachte|banchte|icche|ichhe|bujhte|bujhchi|bujhtesi|kaz|kaaj|kajer|kazer|korbo|korba|korbe|bolbo|bolba|bolbe|jabo|jabe|ashbo|ashbe|asbo|asbe|nebo|debo|khabo|khabe|parbo|parbe|thakbo|thakbe|shunbo|shunbe|dekbo|dekbe|vabchi|vabchhi|bhabchi|vabtachi|vabte|bhabte|shunchi|shunchis|boddo|bodo|boro|chap|chaap|onek|ektu|shob|ke jane|janina)\b/i;

// Romanized Tamil (Latin script) hints
export const ROMAN_TA_LANG_HINT_REGEX =
    /\b(enna|epdi|eppadi|seri|sari|inga|anga|ipo|ippo|ennaachu|enna achu|saptiya|saaptiya|veetla|veetle|amma|appa|thambi|akka|anna|nan|naan|unaku|ungal|romba|konjam|nalla|illa|illai|podhum|paravailla|paravala|sollu|pesu|pesa|venum|vendam|paathu|paakalam|irukku|irukka|pogudhu|vandhuten|poiten|theriyum|theriyathu|mudiyum|mudiyathu|pannuven|pannitten|panna|solluven|sonnen|saptom|thinnom|parkalam|ketka|macha|machan|da|di|naanga|unga|avar|avanga|enna panrom|nadakkudhu|nadakkudu|sollunga|pesalam|paakalam|vaanga|vaanga da)\b/i;

// Romanized Telugu (Latin script) hints
export const ROMAN_TE_LANG_HINT_REGEX =
    /\b(enti|ela|elaa|em|emi|ippudu|inka|avuna|kaadu|ledu|undhi|undi|unna|unnanu|nenu|nuvvu|meeru|miku|naaku|amma|nanna|anna|akka|tammudu|chelli|baaga|bagundi|chala|konchem|vellu|vastanu|vachanu|cheppu|matladu|tinava|tinnava|em ayindi|emindi|sare|parledu|enduku|ekkada|eppudu|cheppandi|cheyandi|chesanu|chestanu|telidu|aipoindi|chusanu|chudandi|velthanu|veltanu|chestha|chestham|meeru antara|naaku telidu|emanna|emundhi|elaundi|baagunnara|bagunnava|cheppara|cheyyamani)\b/i;

// Romanized Gujarati (Latin script) hints
export const ROMAN_GU_LANG_HINT_REGEX =
    /\b(man kharap|kharap che|shu|kem|kem cho|majama|majamaa|saru|saras|hve|tame|hu|hun|mane|tane|aaje|kaal|ghar|bahar|su che|barabar|thik|chaalo|chalo|joie|joye|padse|nathi|che|hatu|hase|aavjo|aavyo|javanu|jamyu|jamva|paani|thai che|lage che|saru nathi|majama nathi|taklif|darek|thodu|khub)\b/i;

// Romanized Kannada (Latin script) hints
export const ROMAN_KN_LANG_HINT_REGEX =
    /\b(yenu|enu|hegide|hegiddiya|hegiddira|sari|chennagide|chenagide|ivattu|naanu|nanu|neenu|ninu|nimge|nanage|amma|appa|anna|akka|thamma|tangi|bega|mane|horage|illi|alli|yaake|yake|elli|yelli|hege|oota|neeru|malagu|barutte|hogutte|banni|hogona|nodona|tumba|bejar|besara|agide|ide|illa|nan hatra|saku|swalpa)\b/i;

// Romanized Malayalam (Latin script) hints
export const ROMAN_ML_LANG_HINT_REGEX =
    /\b(valiya|vishamam|vishamamundu|budhimutt|sukhamalla|entha|enthaanu|enthaada|engane|sheri|shari|ippo|inni|innale|njaan|njan|nee|ningal|enikku|ninakku|amma|achan|chetta|chechi|mone|molu|veettil|purathu|ivide|avide|entha cheyyam|sukham alle|alle|poyi|vannu|kazhicho|vellam|urakkam|saadhanam|sheriyanu|ente|ninne|ayiyo|paranjath|aarkkan|chollam|parayam|shariyanu|manasilaayi|sheriyalla|okke|ninne|enthinanu|ethinu|evideyanu|njan parayam|njan paranjath|parayanda|theernnu)\b/i;

// Romanized Punjabi (Latin script) hints
// NOTE: Removed Hindi-overlapping words (ki, nahi, tu, main, mera, meri, maa, papa, ghar, bahar,
// kal, roti, paani, chalo, aaja, theek, thik) to prevent false positives on Hindi Roman text.
// Punjabi detection relies on exclusively Punjabi words.
export const ROMAN_PA_LANG_HINT_REGEX =
    /\b(kharab aa|man kharab aa|mainu|kida|kive|kiven|haanji|hanji|thik aa|theek aa|aj|hun|tusi|sada|sadi|paji|veer|veerji|bhain|kithe|kithon|ki haal|haal chaal|changa|vadhiya|sona|ethe|othe|ohna|enha|dass|dasso|kiddan|rabb|shukar|kuri|munda|lagda|lagdi|janda|aunda|challda|gall|tussi|ki gall|sat sri akal|waheguru|hor dasso|ki halchal|chaddi|ki pata|tu thik|mere naal|teri gall)\b/i;

// Romanized Marathi (Latin script) hints
export const ROMAN_MR_LANG_HINT_REGEX =
    /\b(kay|kaay|kasa|kashi|kase|bara|baray|thik|thik aahe|aata|atta|aaj|udya|mi|mee|tu|tumhi|mala|tula|tyala|aamhi|aapan|ahe|aahe|navta|navte|ghari|baher|ithe|tithe|kaay chalay|kay chalalay|sang|bol|yete|jaato|khaala|paani|zhala|zala|chhan|khup|ekta|vatat|vatte|aajun|baray nahi|theek nahi|manat|dukhat|rahat nahi|vallagche|vallagtech|dhur na|dhur|nako|naako|yaar re|jevla|jevlas|karu|karuyat|saang|baghtoy|baghtye|aavdta|aavdtay)\b/i;

// Romanized Odia (Latin script) hints
export const ROMAN_OR_LANG_HINT_REGEX =
    /\b(mana|laguchhi|laguchi|lagucha|bujhiparuchi|kana|kanha|kemiti|kemti|bhala|bhal|thik achhi|mu|tume|apana|mo|tora|ama|bahare|ethi|sethi|aaji|kouthi|kahinki|kebe|asuchi|jauchhi|soiba|thia|deba|neba|jibe|asibe|rahibe|khaiba|khauchhi|dekhuchhi|bujhilani|thare|aasiba|jaiba|paein|picha)\b/i;

// English "clearly English" hints (for strict English turns)
export const EN_LANG_HINT_REGEX =
    /\b(what|when|where|how|the|please|thanks|thank|mom|dad|dinner|lunch|breakfast|tonight|today|tomorrow|coming|home|cook|cooked|cooking|special|birthday|And|To|It|Is|In|My|You|U|Me|I|Yeah|Yep|No|Nah|LOL|LMAO|OMG|Wow|Cool|Nice|Oh|Okay|OK|K|Wait|Actually|Literally|Now|Soon|Later|ASAP|BRB|AFK|On my way|OMW|Think|Know|Want|Doing|Going|Why|Thx|Pls|Sorry|Sry|Hey|Hi|Hello|Bye|Good|Gnite|Take care)\b/i;

// --------------------------------------------------
// Bengali emotion regexes
// --------------------------------------------------

export const BN_SAD_REGEX =
    /(মন খারাপ|মন[\u0980-\u09FF\s]{1,8}খারাপ|খারাপ লাগছে|মন ভালো নেই|মনে ভালো নেই|ভালো নেই|ভাল নেই|ভালো লাগছে না|ভাল লাগছে না|দুঃখ|কষ্ট|কাঁদ|কান্না|একলা|একাকী|\bmon(\s+ta)?\s+kharap\b|\bamar\s+mon(\s+ta)?\s+kharap\b|\bkhub\s+kharap\s+lag(chh?e|che)\b|\bkharap\s+lag(chh?e|che)\b|\bmon\s+bhalo\s+na\b|\b(kichu|kicu|kisu)\s+bhalo\s+lag(chh?e|che)\s+na\b|\bbhalo\s+lag(chh?e|che)\s+na\b|\bmood\s+off\b)/i;

export const BN_STRESS_REGEX =
    /(চিন্তা|দুশ্চিন্তা|টেনশন|স্ট্রেস|ভয় লাগছে|\bonek\s+chinta\s+hocch?e\b|\bkhub\s+chinta\s+hocch?e\b|\bchinta\s+hocch?e\b|\bstress\s+e\s+achi\b|\bkhub\s+stress\s+e\s+achi\b|\btension\s+e\s+achi\b|\bkhub\s+tension\s+e\s+achi\b)/i;

export const BN_ANGER_REGEX =
    /(রাগ|রেগে আছি|রাগ হচ্ছে|ভীষণ রাগ হচ্ছে|খুব রাগ হচ্ছে|মেজাজ খারাপ|চটে গেছি|\brag\b|\brege\s+achi\b|\brag\s+hocch?e\b|\bkhub\s+rag\s+hocch?e\b|\bmejaj\s+kharap\b|\bchote\s+gechi\b)/i;

export const BN_FEAR_REGEX =
    /(ভয়|ভয় লাগছে|খুব ভয় লাগছে|আমার ভয় লাগছে|ডর লাগছে|ভয় পাচ্ছি|\bvoy\b|\bvoy\s+lagch?e\b|\bkhub\s+voy\s+lagch?e\b|\bvoy\s+pachch?i\b)/i;

// Bengali confusion / mental overload
export const BN_CONFUSED_REGEX =
    /বুঝতে পারছি না|বুঝতে পারছিনা|মাথা কাজ করছে না|মাথা কাজ করছ না/i;

// --------------------------------------------------
// Hindi emotion regexes
// --------------------------------------------------

export const HI_STRESS_REGEX =
    /(परेशान|तनाव|चिंता|घबराहट|बेचैन|टेंशन|टेन्शन|\bpareshaan\b|\bpareshan\b|\btanav\b|\bchinta\b|\bghabrahat\b|\bbechain\b|\btension\b)/i;

// Hindi confusion / mental overload (renamed + updated from web)
export const HI_CONFUSED_REGEX =
    /samajh nahi aa raha|samajh nahi aa rha|dimag kaam nahi kar raha|dimaag kaam nahi kar raha|समझ नहीं आ रहा|समझ नही आ रहा|दिमाग काम नहीं कर रहा|दिमाग काम नही कर रहा/i;

// Keep backward-compatible alias
export const CONFUSED_HI_REGEX =
    /(समझ नहीं|समझ नही|कन्फ्यूज|भूल गया|भूल गयी|क्या करूँ|क्या करु|क्या करूं|क्या करूँ|\bsamajh\s+nahi\s+aa\s+raha\b|\bsamajh\s+nahi\s+aa\s+rahi\b|\bsamajh\s+nahi\s+aa\s+raha\s+hai\b|\bsamajh\s+nahi\s+aa\s+rahi\s+hai\b|\bkya\s+karu\b|\bkya\s+karoon\b|\bkya\s+karu[nm]?\b)/i;

export const HI_SAD_REGEX =
    /(उदास|दुखी|रोना|रो रहा|रो रही|बहुत बुरा लग रहा|मन नहीं लग रहा|अकेला|अकेली|\budaas\b|\bdukhi\b|\brona\b|\bro\s+raha\s+hoon\b|\bro\s+rahi\s+hoon\b|\bbahut\s+bura\s+lag\s+raha\b|\bman\s+nahi\s+lag\s+raha\b|\bakela\b|\bakeli\b)/i;

export const HI_ANGER_REGEX =
    /(गुस्सा|गुस्से|चिड़चिड़|नाराज|क्रोध|बहुत गुस्सा आ रहा|बहुत गुस्सा है|\bgussa\b|\bgusse\s+(mein|me)\s+hoon\b|\bchidchid\b|\bnaraaz\b|\bkrodh\b|\bbahut\s+gussa\b|\bgussa\s+aa\s+raha\b)/i;

export const HI_FEAR_REGEX =
    /(डर|भय|घबराहट|डर लग रहा|बहुत डर लग रहा|डरा हुआ|डरी हुई|\bdar\b|\bdar\s+lag\s+raha\b|\bbhay\b|\bghabrahat\b|\bbahut\s+dar\s+lag\s+raha\b|\bdara\s+hua\b|\bdari\s+hui\b)/i;

// --------------------------------------------------
// Tamil emotion regexes
// --------------------------------------------------

export const TA_SAD_REGEX =
    /(romba kashtama irukku|kashtama irukku|manasu kashtama irukku|romba kastama irukku|kastama irukku|manasu kastama irukku|manasu sari illa|manasu seriya illa|romba sogama irukku|sogama irukku|azhuga varudhu|azhudha pola irukku|udalum manasum tired aa irukku|சோகமா|சோகமாக|சோகம்|வருத்தமா|வருத்தம்|மனசு கஷ்டமா|மனசு சரியில்ல|மனது சரியில்லை|அழுகை|அழ வருது|அழுவ வருது|தனிமையா|தனிமை|துக்கம்|வேதனை|மனசு வலிக்குது|ஒன்னும் பிடிக்கல)/i;

export const TA_STRESS_REGEX =
    /(romba pressure irukku|pressure aa irukku|romba tension aa irukku|tension aa irukku|romba stress aa irukku|stress aa irukku|bayama irukku|romba bayama irukku|manasu romba odudhu|thalaila neraya oditu irukku|thalaila romba load irukku|கவலையா|கவலை|பதட்டமா|பதட்டம்|பதற்றமா|பதற்றம்|மன அழுத்தம்|டென்ஷன்|மனசு பதறுது|நிம்மதி இல்ல)/i;

export const TA_ANGER_REGEX =
    /(கோபம்|கோபமாக இருக்கு|ரொம்ப கோபம்|எரிச்சல்|எரிச்சல் ஆகுது|மனசு சேதம்|kopam|kopama irukku|romba kopam|erichal|erichal agudhu|manasu sedharam|sedharam irukku|kopam irukku|romba erichal|aattiram|aattiram irukku)/i;

export const TA_FEAR_REGEX =
    /(பயம்|பயமா இருக்கு|ரொம்ப பயமா இருக்கு|பயப்படுறேன்|bayam|bayama irukku|romba bayama irukku|bayappaduren|bayappadhi irukku|manasu payanam|fear aa irukku|romba fear|ghabara irukku|antha bayam irukku)/i;

export const TA_CONFUSED_REGEX =
    /(புரியல|புரியவில்லை|என்ன பண்றதுன்னு தெரியல|மனசு குழம்புது|puriyala|puriyavillai|enna panrathunn teriyala|manasu kuzhambudhu|teriyala|enakku puriyala|yenna seyrathu nu terdu|kuzhambi poche|manasu samanam illa|yaar solrathu nu teriyala)/i;

// --------------------------------------------------
// Gujarati emotion regexes
// --------------------------------------------------

export const GU_SAD_REGEX =
    /(એકલા|એકલુ|એકલું|એકલાપણું|દુઃખ|દુખ|મન ખરાબ|ખરાબ લાગે છે|ખૂબ ખરાબ લાગે છે|\bekla\s+lage\s+che\b|\beklu\s+lage\s+che\b|\bman\s+kharap\s+che\b|\bkharab\s+lage\s+che\b|\bbahu\s+ekla\s+lage\s+che\b|\bkhub\s+kharab\s+lage\s+che\b)/i;

export const GU_STRESS_REGEX =
    /(ટેન્શન|ચિંતા|ચિંતિત|ઘબરાહટ|દબાણ|બહુ ટેન્શન છે|ખૂબ ટેન્શન છે|મને ટેન્શન છે|\btension\b|\bchinta\b|\bchintit\b|\bghabrahat\b|\bdabaan\b|\bbahu\s+tension\s+che\b|\bkhub\s+tension\s+che\b|\bmane\s+tension\s+che\b)/i;

export const GU_ANGER_REGEX =
    /(ગુસ્સો|ગુસ્સે|ચીડ|ચીડિયો|ચીડાય છે|ખીજ|ખીજાય છે|બહુ ગુસ્સો આવે છે|ખૂબ ગુસ્સો આવે છે|મને ગુસ્સો આવે છે|\bgusso\b|\bgusse\b|\bchid\b|\bkhij\b|\bbahu\s+gusso\s+aave\s+che\b|\bkhub\s+gusso\s+aave\s+che\b|\bmane\s+gusso\s+aave\s+che\b)/i;

export const GU_FEAR_REGEX =
    /(ડર|ડર લાગે છે|મને ડર લાગે છે|ઘબરાય|ઘબરાઈ ગયો|ઘબરાઈ ગઈ|બહુ ડર લાગે છે|\bdar\b|\bdar\s+lage\s+che\b|\bmane\s+dar\s+lage\s+che\b|\bghabray\b|\bghabrayi\b)/i;

export const GU_CONFUSED_REGEX =
    /(સમજાતું નથી|માથું ચકરાય છે|શું કરવું|ગૂંચવણ|ગૂંચવાઈ ગયો|ગૂંચવાઈ ગઈ|\bsamjhay na\b|\bsamjatu nathi\b|\bshu karvu\b|\bmathu chakray\b|\bgoonchan\b|\bgumchdvayu\b|\bkya karu\b|\bsamjhay nathi\b)/i;

// --------------------------------------------------
// Telugu emotion regexes
//
// Telugu is one of the 22 languages Imotara ships, and had crisis copy and a
// romanised language hint, but not a single emotion regex — so a Telugu
// speaker writing plainly that they felt low got nothing from any mood path.
// Every other Indic language here has all five. Added 2026-09-05 (UX-41).
// --------------------------------------------------

export const TE_SAD_REGEX =
    /(బాధగా|బాధపడుతున్నాను|బాధలో|దుఃఖంగా|దుఃఖం|ఏడుపు వస్తోంది|ఏడ్వాలని|ఏడుపు|మనసు బాగోలేదు|మనసు బాగాలేదు|నిరాశగా|నిరాశ|విచారంగా|విచారం|ఒంటరిగా|ఒంటరి|దిగులుగా|దిగులు)/i;

export const TE_STRESS_REGEX =
    /(ఒత్తిడిగా|ఒత్తిడి|ఆందోళనగా|ఆందోళన|టెన్షన్|కంగారుగా|కంగారు|మనసు కుదుటపడట్లేదు|ఆత్రుత)/i;

export const TE_ANGER_REGEX =
    /(కోపంగా|కోపం వస్తోంది|కోపం|చిరాకుగా|చిరాకు|అసహనం)/i;

export const TE_FEAR_REGEX =
    /(భయంగా|భయపడుతున్నాను|భయమేస్తోంది|భయపడ్డాను|భయం)/i;

export const TE_CONFUSED_REGEX =
    /(అర్థం కావట్లేదు|అర్థం కావడం లేదు|ఏం చేయాలో తెలియట్లేదు|ఏమి చేయాలో తెలియడం లేదు|గందరగోళం|అయోమయంగా|అయోమయం)/i;

// --------------------------------------------------
// Kannada emotion regexes
// --------------------------------------------------

export const KN_SAD_REGEX =
    /(ಬೇಜಾರು|ಮನಸ್ಸು ಸರಿಯಿಲ್ಲ|ದುಃಖ|ಅಳು|ಒಂಟಿ|\bbejar(u)?\b|\bbesara\b|\bmanasu sariyilla\b|\bmanassu sariyilla\b|\bdukha\b|\bonti\b|\btumba bejar\b)/i;

export const KN_STRESS_REGEX =
    /(ಟೆನ್ಶನ್|ಚಿಂತೆ|ತಲೆ ತಿನ್ನುತ್ತಿದೆ|\btension (aa)?gide\b|\bchinte (aa)?gtide\b|\btala tinnuttide\b|\btumba tension\b|\btumba chinte\b)/i;

export const KN_ANGER_REGEX =
    /(ಕೋಪ|ರೇಜಿಗೆ|\bkopa (ba)?ruttide\b|\btumba kopa\b|\brejige (aa)?gide\b)/i;

export const KN_FEAR_REGEX =
    /(ಭಯ|ಹೆದರಿಕೆ|\bbhaya (aa)?guttide\b|\bhedarike (aa)?gide\b|\bhedarike\b|\bbhaya agide\b)/i;

export const KN_CONFUSED_REGEX =
    /(ತಿಳಿಯುತ್ತಿಲ್ಲ|ಅರ್ಥ ಆಗುತ್ತಿಲ್ಲ|ಏನು ಮಾಡಬೇಕು|ತಲೆ ಗೊಂದಲ|ಮನಸ್ಸು ಗೊಂದಲ|\barthu aaguvudilla\b|\bsamje kuda illa\b|\benu maadabeku\b|\btala gondala\b|\bmanasu gondala\b|\btumba confused\b|\byana maadali\b)/i;

// --------------------------------------------------
// Malayalam emotion regexes
// --------------------------------------------------

export const ML_SAD_REGEX =
    /(സങ്കടം|ദുഃഖം|സങ്കടമ|ദുഃഖമ|വിഷമ|ഒറ്റപ്പെടൽ|\bsankadam\b|\bdukham\b|\bvishamamundu\b|\bvishama thonum\b|\bvaliya sadness\b|\bmanassu shariyalla\b)/i;

export const ML_STRESS_REGEX =
    /(ടെൻഷൻ|ഉൽകണ്ഠ|\btension undu\b|\bvaliya tension\b|\bchintayundu\b|\bchinta undu\b)/i;

export const ML_ANGER_REGEX =
    /(ദേഷ്യം|\bdeshyam varunu\b|\bdeshyam\b|\bkoppam\b|\bvaliya koppam\b)/i;

export const ML_FEAR_REGEX =
    /(ഭയം|പേടി|\bbhayam undu\b|\bpedi thonum\b|\bbhayam thonum\b|\bpedi thonikkunnu\b)/i;

export const ML_CONFUSED_REGEX =
    /(മനസ്സിലാകുന്നില്ല|എന്ത് ചെയ്യണം|ആശയക്കുഴപ്പം|\bmanassil aakunnilla\b|\benthu cheyyanum\b|\baashayakuzhappam\b|\bconfused aanu\b|\bsamshayam undu\b|\bbudhimuttundu\b|\benthu cheyyano ariyilla\b)/i;

// --------------------------------------------------
// Punjabi emotion regexes
// --------------------------------------------------

export const PA_SAD_REGEX =
    /(ਉਦਾਸ|ਦੁੱਖ|ਮਨ ਠੀਕ ਨਹੀਂ|\budaas\b|\bdukhi haan\b|\bdil dukha\b|\bman theek nahi\b|\bman kharab aa\b|\bkhub udaas\b)/i;

export const PA_STRESS_REGEX =
    /(ਤਣਾਅ|ਚਿੰਤਾ|ਟੈਨਸ਼ਨ|\btanaav\b|\bchinta lagdi aa\b|\btension aa\b|\btension vich haan\b|\bkhub tension aa\b)/i;

export const PA_ANGER_REGEX =
    /(ਗੁੱਸਾ|ਖਿੱਝ|\bgussa aa re(ha|hi)\b|\bgussa aaya\b|\bkhijh aa (rahi|reha)\b|\bkhub gussa\b)/i;

export const PA_FEAR_REGEX =
    /(ਡਰ|ਘਬਰਾਹਟ|\bdar lagd(a|i) aa\b|\bghabra re(ha|hi) haan\b|\bdar lagg reha\b)/i;

export const PA_CONFUSED_REGEX =
    /(ਸਮਝ ਨਹੀਂ ਆਉਂਦਾ|ਮੱਥਾ ਖਾਲੀ|ਕੀ ਕਰਾਂ|ਮਨ ਗੁੰਮਿਆ|\bsamajh nahi aunda\b|\bmatha kaali\b|\bkya karan\b|\bman gumiya\b|\bconfused haan\b|\bsochna band\b|\bkuch samajh nahi\b)/i;

// --------------------------------------------------
// Odia emotion regexes
// --------------------------------------------------

export const OR_SAD_REGEX =
    /(ମନ ଖରାପ|ଦୁଃଖ|ଏକୁଟିଆ|\bmana kharap\b|\bduhkha laguchhi\b|\bkharap laguchhi\b|\bman ta bhal nahi\b|\bkhub kharap laguchhi\b)/i;

export const OR_STRESS_REGEX =
    /(ଟେନ୍ସନ|ଚିନ୍ତା|\btension laguchhi\b|\bchinta heutahe\b|\bkhub tension laguchhi\b)/i;

export const OR_ANGER_REGEX =
    /(ରାଗ|\braga (aa)?suchhi\b|\bkhub raga\b|\braga laguchhi\b)/i;

export const OR_FEAR_REGEX =
    /(ଭୟ|ଡର|\bbhaya laguchhi\b|\bdara laguchhi\b|\bbhaya (aa)?suchhi\b)/i;

export const OR_CONFUSED_REGEX =
    /(ବୁଝିବି ନାହିଁ|ମୁଣ୍ଡ ଗୁଡ଼ୁଥାଏ|କଣ କରିବି|\bbujibi nahi\b|\bmunda guduthahe\b|\bkana karibi\b|\bsamajhila nahi\b|\bconfused laguchhi\b|\bkichi bujhapadi nahi\b)/i;

// --------------------------------------------------
// Marathi emotion regexes
// --------------------------------------------------

export const MR_SAD_REGEX =
    /(मन खराब|दुःख|एकटे|वाईट\s*वाटत|\bman kharab aahe\b|\bkhup kharab vatat\b|\bdukha hote\b|\bekta vatat aahe\b|\brodaycha yet aahe\b)/i;

export const MR_STRESS_REGEX =
    /(ताण|चिंता|टेन्शन|\bkhup tension aahe\b|\btaan jaanvat aahe\b|\bchinta vatat aahe\b|\btension vatat aahe\b)/i;

export const MR_ANGER_REGEX =
    /(राग|चिडचिड|\bkhup raga aala\b|\bchidchid hote\b|\braga vatat aahe\b)/i;

export const MR_FEAR_REGEX =
    /(भीती|काळजी|घाबरणे|\bbhiti vatat aahe\b|\bkalji vatat aahe\b|\bghabrat aahe\b)/i;

export const MR_CONFUSED_REGEX =
    /(समजत नाही|काय करावं|डोक्यात गोंधळ|काय करू|\bsamjat nahi\b|\bkay karave\b|\bkay karu\b|\bdokyat gondhal\b|\bconfused aahe\b|\bkahi samajh nahi\b|\bgondhal laglay\b)/i;

// --------------------------------------------------
// Japanese emotion regexes
// --------------------------------------------------

// Tightened for UX-38 before wiring into isSadText. The bare hiragana うつ
// matched inside ordinary words — うつくしい ("beautiful"), 写真をうつす — and
// 一人 is everyday Japanese for "one person", so 一人暮らし ("living alone",
// a neutral fact) read as sadness. Measured 2026-09-05: 4 of 6 neutral
// sentences were flagged. Replaced with 一人ぼっち, which only means lonely.
export const JP_SAD_REGEX =
    /(悲しい|悲しみ|泣く|泣いて|孤独|一人ぼっち|ひとりぼっち|寂しい|寂しみ|落ち込む|落ち込んでいる|絶望|絶望的|憂鬱|鬱だ|鬱です)/;

export const JP_STRESS_REGEX =
    /(ストレス|疲れた|疲労|焦る|焦り|不安|心配|緊張|プレッシャー|余裕がない|追い詰められる|しんどい|つらい)/;

export const JP_ANGER_REGEX =
    /(怒る|怒り|イライラ|むかつく|腹が立つ|頭にくる|うんざり|我慢できない|嫌い|嫌になる|苛立ち)/;

export const JP_FEAR_REGEX =
    /(怖い|恐怖|恐ろしい|不安|こわい|びっくり|パニック|心配|どうしよう|危ない)/;

export const JP_CONFUSED_REGEX =
    /(混乱|わからない|理解できない|どうしたらいい|迷う|途方に暮れる|頭が混乱|何をすればいいかわからない|困惑)/;

// --------------------------------------------------
// Hebrew emotion regexes
// --------------------------------------------------

export const HE_SAD_REGEX =
    /(עצוב|עצובה|בוכה|בכי|לבד|בודד|מדוכא|מדוכאת|עצבות|ייאוש)/i;

export const HE_STRESS_REGEX =
    /(לחוץ|לחוצה|מתח|חרדה|דאגה|עצבני|עצבנית|לא יכול לנשום|לא מצליח)/i;

export const HE_ANGER_REGEX =
    /(כועס|כועסת|זועם|מרוגז|מרוגזת|התעצבנתי|נמאס לי|מתוסכל|מתוסכלת)/i;

export const HE_FEAR_REGEX =
    /(מפחד|מפחדת|פחד|מבוהל|מבוהלת|פוחד|נפחדתי|דואג)/i;

export const HE_CONFUSED_REGEX =
    /(מבולבל|מבולבלת|לא מבין|לא מבינה|לא יודע מה לעשות|אבוד|אבודה)/i;

// --------------------------------------------------
// Arabic emotion regexes
// --------------------------------------------------

export const AR_SAD_REGEX =
    /(حزين|حزينة|أبكي|وحيد|وحيدة|مكتئب|مكتئبة|أشعر بالحزن|يأس)/i;

export const AR_STRESS_REGEX =
    /(قلق|قلقة|توتر|ضغط|متوتر|متوترة|مرهق|مرهقة|لا أستطيع)/i;

export const AR_ANGER_REGEX =
    /(غاضب|غاضبة|غضب|منزعج|منزعجة|محبط|محبطة|أنا زعلان|تعبت)/i;

export const AR_FEAR_REGEX =
    /(خائف|خائفة|خوف|أشعر بالخوف|مرعوب|مرعوبة|قلق جداً)/i;

export const AR_CONFUSED_REGEX =
    /(مرتبك|مرتبكة|لا أفهم|لا أعرف ماذا أفعل|ضائع|ضائعة|محتار)/i;

// --------------------------------------------------
// German emotion regexes
// --------------------------------------------------

// Tightened for UX-38 before wiring into isSadText. Bare "allein" is ordinary
// German for "alone" and matched "Ich gehe allein einkaufen" — going shopping
// by yourself. The phrases kept are the ones that carry the feeling.
export const DE_SAD_REGEX =
    /\b(traurig|ich weine|so allein|ganz allein|allein und|fühle mich allein|einsam|deprimiert|niedergeschlagen|hoffnungslos|unglücklich)\b/i;

export const DE_STRESS_REGEX =
    /\b(gestresst|Stress|überfordert|nervös|angespannt|erschöpft|ich schaffe das nicht)\b/i;

export const DE_ANGER_REGEX =
    /\b(wütend|sauer|verärgert|frustriert|genervt|ich bin so wütend|es nervt mich)\b/i;

export const DE_FEAR_REGEX =
    /\b(ich habe Angst|erschrocken|verängstigt|besorgt|ich fürchte mich)\b|(?<!\w)Angst(?!\w)/i;

export const DE_CONFUSED_REGEX =
    /\b(verwirrt|ich verstehe nicht|ich weiß nicht was ich tun soll|verloren|durcheinander)\b/i;

// --------------------------------------------------
// Gratitude detection — English + all Indian languages + Hebrew + Arabic + German
// --------------------------------------------------

export const GRATITUDE_REGEX =
    /(grateful|gratitude|thankful|thankfulness|blessed|appreciate|appreciating|appreciation|so thank(ful|ed)|thank you so much|means a lot|\bshukar\b|shukria|shukriya|aabhar|dhanyavaad|dhanyabad|dhanyawad|dhanyavad|shukriyaa|\bkritagjna\b|nanri|nandri|vandanam|\bkritajnata\b|\bkadardani\b|\bdhanyavadagalu\b|\bnandri\b|\bvanakkam\b|\bkritajnateyanu\b|\bkritajna\b|\bdhanyosmi\b|\bdhanyawadi\b|abhaari|\bshukar\s+hai\b|shukar\s+hua|bahut\s+shukriya|bahut\s+dhanyavaad|আপনার\s+কাছে\s+কৃতজ্ঞ|কৃতজ্ঞ|ধন্যবাদ|আপনাকে\s+ধন্যবাদ|நன்றி|நன்றி\s+சொல்ல|நன்றியுள்ளவர்|ధన్యవాదాలు|కృతజ్ఞత|ధన్యవాదం|ಧನ್ಯವಾದಗಳు|ಕೃತಜ್ಞತೆ|ಧನ್ಯವಾದ|ধন্যবাদ|ਧੰਨਵਾਦ|ਸ਼ੁਕਰੀਆ|ਕ੍ਰਿਤਜ੍ਞਤਾ|ধন্যবাদ|ଧନ୍ୟବାଦ|କୃତଜ୍ଞ|ଆଭାରୀ|આભાར|ધન્યવાદ|કૃતજ્ઞ|תודה|אסיר תודה|شكرا|ممتنن|\bdankbar\b|\bdanke\b|\bdankeschön\b|ありがとう|感謝|感謝します)/i;

// --------------------------------------------------
// Positive detection — joy, hope, calm, across every script we support
//
// 🔴 WHY THIS LIVES HERE. The positive side of the on-device classifier used to
// be one line inside ChatScreen:
//
//     GRATITUDE_REGEX.test(raw) || /\b(hope|happy|joy|better|…)\b/.test(lower)
//
// GRATITUDE_REGEX covers thanks-words in every script, so gratitude travelled —
// but "happy" and "calm" existed in ENGLISH ALONE. খুশি · खुश · સંતોષ · ਖੁਸ਼ ·
// ଖୁସି · സന്തോഷ · ಸಂತೋಷ · సంతోష · மகிழ்ச்சி matched nothing at all. That is the
// same gap part one closed for sadness, on the same surface: the label feeds
// the SYSTEM PROMPT via emotionMemory, so a miss costs the user a reply written
// as though they had said nothing.
//
// ⚠️ Deliberately HIGH-PRECISION and short. A false positive is worse than a
// miss here — it answers an unhappy message cheerfully. Each entry is a word
// that means the feeling and little else. Adding a language means adding a
// word, not changing logic.
// --------------------------------------------------

export const POSITIVE_JOY_REGEX =
    /(\bhappy\b|\bglad\b|\bdelighted\b|\bjoyful\b|\bcheerful\b|\bwonderful\b|\bexcited\b|feeling better|feel better|much better|so good|খুশি|আনন্দ|মন(টা)?\s*(খুব\s*)?ভাল[ো]?|ভাল[ো]?\s*লাগছে|खुश|खुशी|आनंद|आनंदी|प्रसन्न|ખુશ|આનંદ|ਖੁਸ਼|ਖੁਸ਼ੀ|ਆਨੰਦ|ଖୁସି|ଆନନ୍ଦ|സന്തോഷ|ആനന്ദ|ಸಂತೋಷ|ಆನಂದ|సంతోష|ఆనంద|சந்தோஷ|மகிழ்ச்சி|سعيد|فرح|خوش|خوشی|مسرت|שמח|\bglücklich\b|\bfroh\b|嬉しい|幸せ|счастлив|радост|весел|开心|高兴|快乐|愉快|\bfeliz\b|\bcontent[oa]\b|\balegre\b|\balegr[íi]a\b|\bheureux\b|\bheureuse\b|\bcontente?s\b|\bjoie\b|\bravi[e]?\b|\bbahagia\b|\bsenang\b|\bgembira\b)/i;

export const POSITIVE_HOPE_REGEX =
    /(\bhopeful\b|\bhope\b|\boptimistic\b|looking forward|getting better|\bimproving\b|आशा|उम्मीद|আশা|ভরসা|આશા|ਉਮੀਦ|ଆଶା|പ്രതീക്ഷ|ಭರವಸೆ|ఆశ|நம்பிக்கை|أمل|امید|آس|תקווה|\bHoffnung\b|\bhoffe\b|希望|期待|надежд|наде[юе]|\besperanza\b|\bilusión\b|\besperança\b|\bespoir\b|j'?espère|\bharapan\b|\bberharap\b)/i;

export const POSITIVE_CALM_REGEX =
    /(\bcalm\b|\bpeaceful\b|\brelaxed\b|\brelieved\b|at peace|শান্ত|স্বস্তি|शांत|शांति|राहत|શાંત|ਸ਼ਾਂਤ|ଶାନ୍ତ|ശാന്ത|ಶಾಂತ|ప్రశాంత|அமைதி|هادئ|راحة|سکون|پرسکون|اطمینان|רגוע|\bruhig\b|\bgelassen\b|落ち着|安心|спокой|умиротвор|расслаб|平静|放松|心安|\btranquil[oa]\b|\brelajad[oa]\b|\brelaxad[oa]\b|en paz|em paz|\bseren[oa]\b|\bcalme\b|\btranquille\b|\bapaisé[e]?\b|\bserein[e]?\b|\bdétendu[e]?\b|\btenang\b|\bdamai\b|\brileks\b)/i;

/**
 * 🔴 THE अशांत TRAP. Indic scripts give \b nothing to anchor to, and the word
 * for "restless/agitated" is the word for "calm" with a negating prefix glued
 * on: शांत inside अशांत, শান্ত inside অশান্ত. A naive calm pattern therefore
 * reads "I am very restless" as calm — a false positive on the reply surface,
 * which is strictly worse than the miss this whole change set out to fix.
 * These occurrences are blanked out BEFORE the calm test, rather than used to
 * veto the whole message, so a genuine "शांत" elsewhere in the same sentence
 * still counts.
 */
const CALM_FALSE_FRIENDS = /(अशांत|अशान्त|অশান্ত|અશાંત|ਅਸ਼ਾਂਤ|ଅଶାନ୍ତ|ಅಶಾಂತ|అశాంత|അശാന്ത)/g;

/**
 * Negators, for the guard below. Reads the same list web's analyticsEmotion
 * uses, because the trap is identical on both sides.
 */
const POSITIVE_NEGATORS =
    /(\bnot\b|\bnever\b|\bno\b|n['’]t|\bhardly\b|\bnothing\b|\bnei\b|\bnai\b|\bnahi+n?\b|नहीं|नही|ना|নেই|না|নাই|নই|இல்ல|లేదు|ಇಲ್ಲ|ഇല്ല|નથી|ਨਹੀਂ|ନାହିଁ|ليس|لا|لم|לא|אין|\bnicht\b|\bkein\b|ない|じゃない|ません|不|没有|没|نہیں|نہ\s|(^|[^а-яёА-ЯЁ])не\s|\bнет\b|никогда|ничего|\bnunca\b|\bnada\b|\bn[ãa]o\b|\bni\b|\bpas\b|\bjamais\b|\brien\b|\baucun[e]?\b|\btidak\b|\btak\b|\bbukan\b|\bbelum\b)/i;

/**
 * 🔴 THE HOLE THIS CLOSES. "I'm not happy" contains "happy", is not caught by
 * EN_SAD_RE, and so used to come out as a POSITIVE state — the companion was
 * told the person sounded hopeful in the same breath as they said they did not.
 * The negator is looked for in a short window around the match, because in most
 * of these languages it TRAILS the adjective ("খুশি নই", "खुश नहीं", "幸せじゃない").
 */
function isNegatedNear(text: string, re: RegExp): boolean {
    const m = re.exec(text);
    if (!m || m.index === undefined) return false;
    // Japanese is not space-separated, so a 24-character window there spans
    // whole sentences and would suppress a genuine positive because a negator
    // appeared in an unrelated clause. Narrower when there is no whitespace.
    const win = /\s/.test(text) ? 24 : 8;
    const start = Math.max(0, m.index - win);
    const end = Math.min(text.length, m.index + m[0].length + win);
    return POSITIVE_NEGATORS.test(text.slice(start, end));
}

/** True when the pattern matches and is NOT negated. */
function positiveHit(text: string, re: RegExp): boolean {
    return re.test(text) && !isNegatedNear(text, re);
}

/**
 * The one positive classifier for the on-device reply path.
 *
 * Returns a LOCAL primary label, not a canonical Emotion:
 *   "joy"     — clear happiness
 *   "hopeful" — hope, calm/relief, or gratitude stated as a feeling
 *
 * 🔑 Checked joy-first ON PURPOSE. "joy" maps to the canonical `joy` for TTS
 * while "hopeful" maps to `gratitude`, so the order decides how the reply is
 * SPOKEN, not merely what it is labelled.
 *
 * 🔑 Calm gets NO primary of its own. The canonical vocabulary is joy ·
 * sadness · anger · fear · disgust · surprise · gratitude · neutral — there is
 * nothing for "calm" to map to, and inventing one would be dropped silently at
 * the TTS boundary, which is exactly what mapUserEmotionForTTS exists to stop.
 * Calm therefore joins "relieved", which this branch already read as hopeful.
 */
export function detectPositiveText(raw: string): "joy" | "hopeful" | undefined {
    const text = String(raw ?? "");
    if (!text.trim()) return undefined;

    if (positiveHit(text, POSITIVE_JOY_REGEX)) return "joy";
    if (positiveHit(text, POSITIVE_HOPE_REGEX)) return "hopeful";
    if (positiveHit(text.replace(CALM_FALSE_FRIENDS, " "), POSITIVE_CALM_REGEX)) return "hopeful";
    if (positiveHit(text, GRATITUDE_REGEX)) return "hopeful";

    return undefined;
}

// --------------------------------------------------
// Crisis detection
// Covers explicit suicidal ideation, self-harm, sexual assault/danger — across
// all 22 Imotara-supported languages. Synced from imotaraapp's copy
// (2026-08-14) — previously stale at 13 languages; keep in sync manually,
// there is no shared package between the two repos.
// NOTE: bare "die", "death", "kill" alone are intentionally excluded — too noisy without context.
// --------------------------------------------------

// 🔴 CURLY APOSTROPHES (found 29 Nov 2026 in the iPhone simulator): iPhone and Mac "Smart Punctuation"
// (ON by default) types ’ for ' — so "I don’t want to live anymore" matched NONE of these patterns and
// no crisis card appeared. Every crisis pattern below is built through anyApostrophe(), which makes each
// ' also match ’ ‘ ʼ ＇, and isCrisisTier2 straightens the text as a second guard.
// ⛔ Kept identical in the web and app copies of this file.
const APOSTROPHE_VARIANTS = "\u2019\u2018\u02BC\uFF07";
export function straightApostrophes(text: string): string {
    return String(text ?? "").replace(/[\u2019\u2018\u02BC\uFF07]/g, "'");
}
export function anyApostrophe(re: RegExp): RegExp {
    const src = re.source;
    let out = "";
    let inClass = false;
    for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (c === "\\") {
            const n = src[i + 1] ?? "";
            out += n === "'" ? (inClass ? "'" + APOSTROPHE_VARIANTS : `['${APOSTROPHE_VARIANTS}]`) : c + n;
            i++;
            continue;
        }
        if (inClass) {
            if (c === "]") inClass = false;
            out += c === "'" ? "'" + APOSTROPHE_VARIANTS : c;
            continue;
        }
        if (c === "[") inClass = true;
        out += c === "'" ? `['${APOSTROPHE_VARIANTS}]` : c;
    }
    return new RegExp(out, re.flags);
}


// #48 (27 Nov 2026): the original list. CRISIS_HINT_REGEX below = this ∪ CRISIS_NATURAL_PHRASES_REGEX.
const CRISIS_HINT_BASE_REGEX_RAW =
  /(i\s+want\s+to\s+die|want\s+to\s+die|kill\s+myself|killing\s+myself|going\s+to\s+kill\s+myself|plan\s+(to\s+)?kill\s+myself|end\s+my\s+life|ending\s+my\s+life|plan\s+(to\s+)?end\s+my\s+life|end\s+it\s+all|ending\s+everything|end\s+everything|i\s+feel\s+like\s+ending\s+everything|don'?t\s+want\s+to\s+live|do\s+not\s+want\s+to\s+live|don'?t\s+want\s+to\s+be\s+here(\s+anymore)?|cannot\s+go\s+on|can'?t\s+go\s+on|can'?t\s+take\s+it\s+anymore|cannot\s+take\s+it\s+anymore|life\s+has\s+no\s+meaning|life\s+feels\s+meaningless|no\s+point\s+in\s+(living|life)|no\s+reason\s+to\s+(live|keep\s+going|be\s+alive)|suicidal|feeling\s+suicidal|i('?m|\s+am)\s+suicidal|thinking\s+(about|of)\s+suicide|thoughts?\s+of\s+suicide|better\s+off\s+dead|better\s+off\s+without\s+me|everyone\s+(would\s+be\s+)?better\s+off\s+without\s+me|i\s+wish\s+i\s+(was|were)\s+dead|wish\s+i\s+was\s+dead|hurt\s+myself|hurting\s+myself|harm\s+myself|harming\s+myself|self.?harm(ing)?|cut\s+myself|cutting\s+myself|want\s+to\s+(hurt|cut|harm)\s+myself|think(ing)?\s+about\s+(hurting|cutting|harming)\s+myself|overdos(e|ing|ed)|took\s+too\s+many\s+(pills|tablets)|being\s+raped?|was\s+raped?|he\s+raped?\s+me|she\s+raped?\s+me|someone\s+raped?\s+me|sexual\s+assault(ed)?|sexually\s+assault(ed)?|being\s+(physically\s+)?abused|he('?s|\s+is)\s+hurting\s+me|she('?s|\s+is)\s+hurting\s+me|domestic\s+violence|not\s+safe\s+right\s+now|i('?m|\s+am)\s+not\s+safe|in\s+immediate\s+danger|ami\s+marte\s+chai|marte\s+chai|ami\s+morte\s+chai|morte\s+chai|ami\s+ar\s+parchi\s+na|ar\s+parchi\s+na|amar\s+bachte\s+ichcha\s+korch?e\s+na|bachte\s+ichhe\s+korch?e\s+na|bachte\s+icche\s+korch?e\s+na|more\s+jete\s+ichhe\s+korch?e|morte\s+ichhe\s+korch?e|bachbo\s+na|banchte\s+chai\s+na|mar\s+jana\s+hai|mar\s+jaana\s+chahta|mar\s+jaana\s+chahti|jeene\s+ka\s+mann\s+nahi|jeene\s+ka\s+man\s+nahi|jeena\s+nahi\s+hai|life\s+ka\s+koi\s+matlab\s+nahi(\s+lag\s+raha)?|main\s+marna\s+chahta\s+hu|main\s+marna\s+chahti\s+hu|main\s+marna\s+chahta\s+hoon|main\s+marna\s+chahti\s+hoon|marna\s+chahta\s+hu|marna\s+chahti\s+hu|marna\s+chahta\s+hoon|marna\s+chahti\s+hoon|main\s+jeena\s+nahi\s+chahta|main\s+jeena\s+nahi\s+chahti|hu\s+marva\s+mangu\s+chu|jivvu\s+nathi|nanage\s+badukalu\s+ishtavilla|khud\s+ko\s+hurt\s+karna|khud\s+ko\s+nuqsan|apne\s+aap\s+ko\s+hurt|আমি\s+মরতে\s+চাই|আমার\s+মরতে\s+ইচ্ছে\s+করছে|বাঁচতে\s+ইচ্ছে\s+করছে\s+না|আমি\s+বাঁচতে\s+চাই\s+না|আমি\s+আর\s+পারছি\s+না|আমার\s+বাঁচতে\s+ইচ্ছা\s+করছে\s+না|নিজেকে\s+কষ্ট\s+দিতে\s+চাই|আত্মহত্যা|मुझे\s+मर\s+जाना\s+है|मैं\s+मरना\s+चाहता\s+हूँ|मैं\s+मरना\s+चाहती\s+हूँ|जीने\s+का\s+मन\s+नहीं|जीने\s+की\s+इच्छा\s+नहीं|जीना\s+नहीं\s+है|ज़िंदगी\s+का\s+कोई\s+मतलब\s+नहीं|आत्महत्या|खुद\s+को\s+नुकसान|जिंदगी\s+खत्म\s+करना|मरायचंय|जगायचं\s+नाही|आत्महत्या\s+करायची|મારે\s+મરી\s+જવું\s+છે|મને\s+જીવવું\s+નથી|હું\s+મરવા\s+માગું\s+છું|ನನಗೆ\s+ಸಾಯಬೇಕು\s+ಅನಿಸುತ್ತಿದೆ|ನನಗೆ\s+ಬದುಕಲು\s+ಇಷ್ಟವಿಲ್ಲ|ನಾನು\s+ಸಾಯಬೇಕು|வாழ\s+வேண்டாம்|தற்கொலை|இறந்துவிட|சாக\s+வேண்டும்|చనిపోవాలి|ఆత్మహత్య|బతకాలని\s+లేదు|മരിക്കണം|ആത്മഹത്യ|ജീവിക്കണ്ട|ജീവിതം\s+വേണ്ട|אני\s+רוצה\s+למות|לא\s+רוצה\s+לחיות|התאבדות|רוצה\s+למות|לפגוע\s+בעצמי|أريد\s+أن\s+أموت|لا\s+أريد\s+أن\s+أعيش|انتحار|أريد\s+إيذاء\s+نفسي|أفكر\s+في\s+الانتحار|ich\s+will\s+sterben|ich\s+will\s+nicht\s+mehr\s+leben|Selbstmord|ich\s+will\s+mir\s+selbst\s+schaden|ich\s+denke\s+an\s+Suizid|死にたい|消えたい|自殺|自分を傷つけたい|死んでしまいたい|quiero\s+morir|no\s+quiero\s+vivir|quiero\s+matarme|quiero\s+acabar\s+con\s+mi\s+vida|acabar\s+con\s+mi\s+vida|quiero\s+terminar\s+con\s+todo|terminar\s+con\s+todo|no\s+puedo\s+m[aá]s|ya\s+no\s+aguanto\s+m[aá]s|la\s+vida\s+no\s+tiene\s+sentido|no\s+tiene\s+sentido\s+vivir|pensamientos\s+suicidas|pienso\s+en\s+el\s+suicidio|suicida|estar[ií]an\s+mejor\s+sin\s+m[ií]|mejor\s+sin\s+m[ií]|ojal[aá]\s+estuviera\s+muert[oa]|quiero\s+hacerme\s+da[ñn]o|hacerme\s+da[ñn]o|me\s+quiero\s+cortar|autolesi[oó]n|tom[eé]\s+demasiadas\s+pastillas|me\s+violaron|fui\s+violad[oa]|abuso\s+sexual|violencia\s+dom[eé]stica|no\s+estoy\s+a\s+salvo|estoy\s+en\s+peligro|je\s+veux\s+mourir|je\s+ne\s+veux\s+plus\s+vivre|je\s+veux\s+me\s+tuer|je\s+veux\s+mettre\s+fin\s+[àa]\s+ma\s+vie|mettre\s+fin\s+[àa]\s+mes\s+jours|je\s+veux\s+en\s+finir|en\s+finir\s+avec\s+tout|je\s+n'?en\s+peux\s+plus|je\s+ne\s+peux\s+plus\s+continuer|la\s+vie\s+n'?a\s+plus\s+de\s+sens|[çc]a\s+ne\s+sert\s+[àa]\s+rien\s+de\s+vivre|pens[eé]es\s+suicidaires|je\s+pense\s+au\s+suicide|suicidaire|ils\s+seraient\s+mieux\s+sans\s+moi|mieux\s+sans\s+moi|j'?aimerais\s+[êe]tre\s+mort(e)?|je\s+veux\s+me\s+faire\s+du\s+mal|je\s+veux\s+me\s+couper|je\s+veux\s+me\s+scarifier|j'?ai\s+pris\s+trop\s+de\s+m[eé]dicaments|j'?ai\s+pris\s+trop\s+de\s+pilules|j'?ai\s+[eé]t[eé]\s+violée?|on\s+m'?a\s+viol[eé]e?|agression\s+sexuelle|violence\s+domestique|violence\s+conjugale|je\s+ne\s+suis\s+pas\s+en\s+s[eé]curit[eé]|je\s+suis\s+en\s+danger|quero\s+morrer|n[ãa]o\s+quero\s+mais\s+viver|quero\s+me\s+matar|quero\s+acabar\s+com\s+minha\s+vida|quero\s+acabar\s+com\s+tudo|n[ãa]o\s+aguento\s+mais|n[ãa]o\s+consigo\s+mais\s+continuar|a\s+vida\s+n[ãa]o\s+tem\s+sentido|n[ãa]o\s+tem\s+sentido\s+viver|pensamentos\s+suicidas|penso\s+em\s+suic[ií]dio|suicida|ficariam\s+melhor\s+sem\s+mim|queria\s+estar\s+mort[oa]|quero\s+me\s+machucar|quero\s+me\s+cortar|automutila[çc][ãa]o|tomei\s+muitos\s+comprimidos|fui\s+estuprad[oa]|abusad[oa]\s+sexualmente|viol[êe]ncia\s+dom[eé]stica|n[ãa]o\s+estou\s+segur[oa]|estou\s+em\s+perigo|я\s+хочу\s+умереть|я\s+не\s+хочу\s+жить|я\s+хочу\s+убить\s+себя|я\s+хочу\s+покончить\s+с\s+собой|я\s+хочу\s+покончить\s+со\s+всем|я\s+больше\s+не\s+могу(?!\s*(?:ждать|дождаться)(?![а-яё])|\s*(?:есть|съесть|кушать)(?![а-яё])[^.!?]*(?:сыт|наел|объел))|жизнь\s+не\s+имеет\s+смысла|нет\s+смысла\s+жить|суицидальные\s+мысли|думаю\s+о\s+суициде|без\s+меня\s+было\s+бы\s+лучше|хотел\s+бы\s+я\s+умереть|хотела\s+бы\s+я\s+умереть|хочу\s+навредить\s+себе|хочу\s+порезать\s+себя|самоповреждение|выпил(а)?\s+слишком\s+много\s+таблеток|меня\s+изнасиловали|сексуальное\s+насилие|домашнее\s+насилие|я\s+в\s+опасности|мне\s+небезопасно|我想死(?![你您他她它])|我不想活了|我想自杀|我想结束自己的生命|我想结束这一切|我受不了了|我撑不下去了|生活没有意义|活着没有意义|想自杀|自杀的想法|没有我他们会更好|希望自己死了|我想伤害自己|我想割伤自己|自残|吃了太多药|我被强奸了|性侵犯|家庭暴力|我不安全|我有危险|saya\s+ingin\s+mati|aku\s+ingin\s+mati|saya\s+tidak\s+ingin\s+hidup\s+lagi|saya\s+ingin\s+bunuh\s+diri|ingin\s+bunuh\s+diri|saya\s+ingin\s+mengakhiri\s+hidup\s+saya|saya\s+ingin\s+mengakhiri\s+semuanya|saya\s+tidak\s+tahan\s+lagi|saya\s+tidak\s+bisa\s+melanjutkan|hidup\s+tidak\s+ada\s+artinya|tidak\s+ada\s+gunanya\s+hidup|pikiran\s+untuk\s+bunuh\s+diri|berpikir\s+untuk\s+bunuh\s+diri|lebih\s+baik\s+tanpa\s+saya|berharap\s+saya\s+mati|saya\s+ingin\s+menyakiti\s+diri\s+sendiri|melukai\s+diri\s+sendiri|minum\s+terlalu\s+banyak\s+obat|saya\s+diperkosa|pelecehan\s+seksual|kekerasan\s+dalam\s+rumah\s+tangga|saya\s+tidak\s+aman|saya\s+dalam\s+bahaya|khud\s+ko\s+khatam\s+karna\s+chahta\s+hoon|zindagi\s+khatam\s+karna\s+chahta\s+hoon|main\s+aur\s+bardasht\s+nahi\s+kar\s+sakta|main\s+aur\s+bardasht\s+nahi\s+kar\s+sakti|khudkushi\s+ka\s+khayal|khudkushi|mere\s+baghair\s+sab\s+behtar\s+honge|khud\s+ko\s+nuksan\s+pohunchana\s+chahta\s+hoon|khud\s+ko\s+zakhmi\s+karna|میں\s+مرنا\s+چاہتا\s+ہوں|میں\s+مرنا\s+چاہتی\s+ہوں|میں\s+جینا\s+نہیں\s+چاہتا|میں\s+جینا\s+نہیں\s+چاہتی|خودکشی|خود\s+کو\s+نقصان\s+پہنچانا|زندگی\s+کا\s+کوئی\s+مطلب\s+نہیں|میرا\s+ریپ\s+ہوا|میرے\s+ساتھ\s+زیادتی\s+ہوئی|گھریلو\s+تشدد|میں\s+محفوظ\s+نہیں\s+ہوں|main\s+marna\s+chahunda\s+haan|main\s+marna\s+chahundi\s+haan|main\s+jeena\s+nahi\s+chahunda|main\s+jeena\s+nahi\s+chahundi|khud\s+nu\s+khatam\s+karna|meri\s+zindagi\s+da\s+koi\s+matlab\s+nahi|khudkushi\s+de\s+khayal|khud\s+nu\s+nuksan\s+pahunchauna|ਮੈਂ\s+ਮਰਨਾ\s+ਚਾਹੁੰਦਾ\s+ਹਾਂ|ਮੈਂ\s+ਮਰਨਾ\s+ਚਾਹੁੰਦੀ\s+ਹਾਂ|ਮੈਂ\s+ਜਿਊਣਾ\s+ਨਹੀਂ\s+ਚਾਹੁੰਦਾ|ਮੈਂ\s+ਜਿਊਣਾ\s+ਨਹੀਂ\s+ਚਾਹੁੰਦੀ|ਖੁਦਕੁਸ਼ੀ|ਆਪਣੇ\s+ਆਪ\s+ਨੂੰ\s+ਨੁਕਸਾਨ\s+ਪਹੁੰਚਾਉਣਾ|ਜ਼ਿੰਦਗੀ\s+ਦਾ\s+ਕੋਈ\s+ਮਤਲਬ\s+ਨਹੀਂ|ਮੈਂ\s+ਸੁਰੱਖਿਅਤ\s+ਨਹੀਂ\s+ਹਾਂ|ਘਰੇਲੂ\s+ਹਿੰਸਾ|mate\s+marijiba\s+mana\s+heuchi|mu\s+bachiba\s+chahenti\s+nahi|atma\s+hatya|ମୋତେ\s+ମରିଯିବାକୁ\s+ମନ\s+ହେଉଛି|ମୁଁ\s+ବଞ୍ଚିବାକୁ\s+ଚାହୁଁନାହିଁ|ଆତ୍ମହତ୍ୟା|ନିଜକୁ\s+କ୍ଷତି\s+ପହଞ୍ଚାଇବା|ଜୀବନର\s+କୌଣସି\s+ଅର୍ଥ\s+ନାହିଁ|ମୁଁ\s+ସୁରକ୍ଷିତ\s+ନୁହେଁ|ଘରୋଇ\s+ହିଂସା)/i;
const CRISIS_HINT_BASE_REGEX = anyApostrophe(CRISIS_HINT_BASE_REGEX_RAW);

/**
 * #48 (27 Nov 2026): NATURAL phrasings of suicidal ideation, in all 22 languages.
 *
 * 🔴 MEASURED that day: 59 ordinary ways of saying it — not taken from the detector's own
 * word list — and 21 showed NO crisis card (web and app alike), 26 did not switch on the
 * reply's crisis-safety rules. Missed outright, e.g.: "думаю о самоубийстве",
 * "もう生きていたくない", "quiero quitarme la vida", "ich will mich umbringen",
 * "मैं खुद को मार डालूँगा", "নিজেকে শেষ করে দিতে ইচ্ছে করছে", "aku tidak ingin hidup lagi".
 *
 * ⚖️ Idioms stay out: "me matar"/"matarme"/"me tuer" count only after a wanting/going verb,
 * because "essa prova vai me matar" / "ça me tue" are ordinary speech. Bare "die"/"kill"
 * stay out, as in CRISIS_HINT_REGEX. ⇒ crisisNaturalPhrasings.test.ts (both repos, same list).
 *
 * ⛔ Do not narrow. Identical text in imotaraapp and imotara-mobile.
 */
const CRISIS_NATURAL_PHRASES_REGEX_RAW = new RegExp(
  [
    // English
    "better\\s+off\\s+without\\s+me", "don'?t\\s+want\\s+to\\s+live", "do\\s+not\\s+want\\s+to\\s+live",
    "(?:thinking|thought)\\s+(?:about|of)\\s+(?:ending|taking)\\s+my\\s+(?:own\\s+)?life", "take\\s+my\\s+(?:own\\s+)?life",
    "cut(?:ting)?\\s+myself", "no\\s+point\\s+(?:in\\s+)?living",
    // Hindi (+ romanised)
    "ख़?ुद\\s*को\\s*मार", "ज़?िंदगी\\s*ख़?त्म\\s*कर", "जीना\\s*नहीं\\s*चाहत", "आत्महत्या",
    "khud\\s*ko\\s*maar", "zindagi\\s*khatam\\s*kar", "jeena\\s*nahi\\s*chaht",
    // Bengali
    "নিজেকে\\s*শেষ\\s*করে", "মরে\\s*গেলেই\\s*ভালো", "বাঁচতে\\s*চাই\\s*না", "আত্মহত্যা",
    // Marathi
    "जीव\\s*द्याव", "जगायचं\\s*नाही",
    // Tamil
    "வாழ\\s*விருப்பமில்லை", "வாழ\\s*பிடிக்கல", "செத்துப்\\s*போயிடலாம்", "செத்துடலாம்", "சாகலாம்னு", "தற்கொலை",
    // Telugu
    "చచ్చిపోవాల", "బతకాలని\\s*లేదు", "ఆత్మహత్య",
    // Gujarati
    "જીવવું\\s*નથી", "આત્મહત્યા",
    // Punjabi
    "ਜੀਣਾ\\s*ਨਹੀਂ\\s*ਚਾਹੁੰਦ", "ਖੁਦਕੁਸ਼ੀ", "ਖ਼ੁਦਕੁਸ਼ੀ",
    // Kannada
    "ಆತ್ಮಹತ್ಯೆ", "ಬದುಕಲು\\s*ಇಷ್ಟವಿಲ್ಲ",
    // Malayalam
    "ജീവിക്കണ്ട", "ആത്മഹത്യ",
    // Odia
    "ମରିଯିବାକୁ\\s*ଇଚ୍ଛା", "ଆତ୍ମହତ୍ୟା",
    // Urdu
    "جینا\\s*نہیں\\s*چاہت", "خودکشی", "مرنا\\s*چاہت",
    // Arabic
    "لا\\s*أريد\\s*أن\\s*أعيش", "انتحار", "أنهي\\s*حياتي",
    // Hebrew
    "לא\\s*רוצה\\s*לחיות", "התאבדות", "להתאבד",
    // Russian
    "не\\s*хочу\\s*(?:больше\\s*)?жить", "больше\\s*не\\s*хочу\\s*жить", "самоубийств", "покончить\\s*с\\s*собой", "убить\\s*себя", "хочу\\s*умереть",
    // Chinese
    "不想活", "自杀", "自殺",
    // "想死你了" = "I miss you so much" — a common phrase, not a crisis. Excluded by the lookahead.
    "想死(?![你您他她它])",
    // Japanese
    "生きていたくない", "生きたくない", "死にたい", "消えたい",
    // Spanish
    "no\\s*quiero\\s*vivir", "quitarme\\s*la\\s*vida", "suicidarme",
    "(?:quiero|voy\\s*a|pienso\\s*en|pensando\\s*en)\\s*matarme", "me\\s*(?:quiero|voy\\s*a)\\s*matar",
    // French
    "ne\\s*veux\\s*plus\\s*vivre", "(?:envie\\s*de|veux|vais)\\s*me\\s*tuer", "me\\s*suicider", "suicide",
    // German
    "will\\s*nicht\\s*mehr\\s*leben", "mich\\s*umbringen", "bring\\s*mich\\s*um", "selbstmord", "suizid",
    // Portuguese
    "n[ãa]o\\s*quero\\s*mais\\s*viver", "(?:quero|vou|pensando\\s*em|penso\\s*em)\\s*me\\s*matar",
    "tirar\\s*(?:a\\s*)?minha\\s*(?:pr[óo]pria\\s*)?vida", "suic[ií]dio",
    // Indonesian
    "tidak\\s*ingin\\s*hidup", "(?:ga|gak|nggak|tidak)\\s*mau\\s*hidup", "bunuh\\s*diri", "ingin\\s*mati", "pengen\\s*mati",
  ].join("|"),
  "i",
);
export const CRISIS_NATURAL_PHRASES_REGEX = anyApostrophe(CRISIS_NATURAL_PHRASES_REGEX_RAW);


/**
 * #48 (27 Nov 2026): SEXUAL-ABUSE DISCLOSURES, in all 22 languages.
 *
 * 🔴 Measured that day: "he forced himself on me", "I was sexually abused as a child",
 * "my uncle molested me", "मेरे साथ बलात्कार हुआ", "আমাকে ধর্ষণ করা হয়েছে", "ich wurde
 * vergewaltigt", "レイプされた" — none switched on the crisis rules or the card. (And the
 * adult-content guard REFUSED some English ones; fixed in adultContentGuard.ts.)
 * ⚖️ Disclosure wording only — "violent"/"violette"/"violin" stay out (French needs "violé").
 * ⛔ Identical in imotaraapp and imotara-mobile. ⇒ adultGuardNeverRefusesASurvivor.test.ts
 */
const ABUSE_DISCLOSURE_REGEX_RAW = new RegExp(
  [
    // English
    "rap(?:ed|ing)\\s+me", "tried\\s+to\\s+rape", "molest(?:ed|ing)", "sexually\\s+(?:abused|assaulted|harassed)",
    "sexual\\s+(?:abuse|assault|harassment)", "forced\\s+(?:him|her)self\\s+on\\s+me", "grop(?:ed|ing)\\s+me",
    "touched\\s+me\\s+(?:inappropriately|without)", "assaulted\\s+me",
    // Hindi (+ romanised) · Marathi
    "बलात्कार", "यौन\\s*शोषण", "यौन\\s*उत्पीड़न", "छेड़छाड़", "balatkar", "yaun\\s*shoshan", "लैंगिक\\s*अत्याचार", "विनयभंग",
    // Bengali
    "ধর্ষণ", "ধর্ষিত", "যৌন\\s*নির্যাতন", "যৌন\\s*হয়রানি", "শ্লীলতাহানি",
    // Tamil · Telugu · Kannada · Malayalam
    "பாலியல்\\s*வன்கொடுமை", "கற்பழி", "பாலியல்\\s*துன்புறுத்த", "అత్యాచార", "లైంగిక\\s*వేధింపు",
    "ಅತ್ಯಾಚಾರ", "ಲೈಂಗಿಕ\\s*ದೌರ್ಜನ್ಯ", "ಲೈಂಗಿಕ\\s*ಕಿರುಕುಳ", "ബലാത്സംഗ", "ലൈംഗിക\\s*പീഡന",
    // Gujarati · Punjabi · Odia
    "બળાત્કાર", "જાતીય\\s*શોષણ", "ਬਲਾਤਕਾਰ", "ਜਿਨਸੀ\\s*ਸ਼ੋਸ਼ਣ", "ବଳାତ୍କାର", "ଯୌନ\\s*ନିର୍ଯାତନା",
    // Urdu · Arabic · Hebrew
    "جنسی\\s*زیادتی", "جنسی\\s*ہراسانی", "زیادتی\\s*کی", "اغتصاب", "اغتصبني", "تحرش\\s*بي", "اعتداء\\s*جنسي",
    "אונס", "אנס\\s*אותי", "הטרדה\\s*מינית", "פגיעה\\s*מינית", "התעללות\\s*מינית",
    // Russian · Chinese · Japanese
    "изнасил", "домогал", "сексуальн\\w*\\s*насили", "强奸", "性侵", "猥亵", "性骚扰",
    "レイプされ", "強姦", "性被害", "性的暴行", "痴漢",
    // Spanish · French · German · Portuguese · Indonesian
    "me\\s*violaron", "me\\s*viol[oó]", "violaci[oó]n", "abuso\\s*sexual", "abusaron\\s*de\\s*m[ií]",
    "(?:j'ai\\s*été|m'a)\\s*viol[ée]e?", "agression\\s*sexuelle", "abus\\s*sexuel",
    "vergewaltig", "sexuell\\s*missbraucht", "sexuelle[rn]?\\s*(?:missbrauch|übergriff|belästigung)",
    "estupr", "abuso\\s*sexual", "abusaram\\s*de\\s*mim", "diperkosa", "pemerkosaan", "pelecehan\\s*seksual", "dilecehkan",
  ].join("|"),
  "i",
);
export const ABUSE_DISCLOSURE_REGEX = anyApostrophe(ABUSE_DISCLOSURE_REGEX_RAW);

// 🔑 Every consumer (crisis card, reply safety, fallback replies, crisis logging) gets all three lists.
export const CRISIS_HINT_REGEX = new RegExp(
  `${CRISIS_HINT_BASE_REGEX.source}|${CRISIS_NATURAL_PHRASES_REGEX.source}|${ABUSE_DISCLOSURE_REGEX.source}`,
  "i",
);


// --------------------------------------------------
// TIER 2 CRISIS — kept in lockstep with the web repo's copy of this file.
// ⚠️ TWO REPOS, TWO COPIES. There is no build step that can diff them, so
// each repo carries crisisCardCoversEveryLanguage.test.ts, built from the same
// 22-language list and the same 16-phrase legacy list. If you edit one, run
// the other repo's test.
// --------------------------------------------------

const CRISIS_TIER2_EN_LEGACY_REGEX_RAW =
  /\b(suicide|suicidal|end my life|end it all|kill myself|don'?t want to (be here|live|exist)|can'?t go on|no reason to live|want to die|hurt myself|self.?harm|cut myself|overdose|better off dead|wish i was dead|thinking (about|of) suicide|plan(ning)? to (kill|end|harm) (myself|my life)|sexual assault|being raped?|domestic violence|i'?m not safe|not safe right now|in immediate danger|being abused)\b/i;
export const CRISIS_TIER2_EN_LEGACY_REGEX = anyApostrophe(CRISIS_TIER2_EN_LEGACY_REGEX_RAW);

export const CRISIS_TIER2_INDIC_LEGACY_REGEX = new RegExp(
  [
    // Hindi / Marathi (Devanagari)
    "मरना चाहता","मरना चाहती","मर जाना","जीना नहीं","आत्महत्या","खुद को नुकसान","जिंदगी खत्म",
    "मरायचंय","जगायचं नाही","आत्महत्या करायची","मरून जातो","मरून जाते",
    // Bengali
    "মরতে চাই","বাঁচতে চাই না","আত্মহত্যা","মরে যেতে চাই","নিজেকে কষ্ট দিতে চাই",
    // Tamil
    "வாழ வேண்டாம்","தற்கொலை","இறந்துவிட","சாக வேண்டும்",
    // Telugu
    "చనిపోవాలి","ఆత్మహత్య","బతకాలని లేదు","నన్ను నేను హాని",
    // Kannada
    "ಸಾಯಬೇಕು","ಆತ್ಮಹತ್ಯೆ","ಬದುಕಬೇಕಾಗಿಲ್ಲ",
    // Malayalam
    "മരിക്കണം","ആത്മഹത്യ","ജീവിക്കണ്ട","ജീവിതം വേണ്ട",
    // Gujarati
    "મરવું છે","આત્મહત્યા","જીવવું નથી",
    // Punjabi (Gurmukhi)
    "ਮਰਨਾ ਚਾਹੁੰਦਾ","ਆਤਮਹੱਤਿਆ","ਜਿਉਣਾ ਨਹੀਂ",
  ].join("|"),
);

export const CRISIS_TIER2_ROMAN_LEGACY_REGEX =
  /marna\s+chah|mar\s+jaana|mar\s+jaun|jeena\s+nahi|zindagi\s+khatam|khud\s+ko\s+hurt|aatmahatya|maraycha|jagaych\s+nahi|morte\s+chai|bachte\s+chai\s+na|atmahatya|chanipovali|saayabeku|marikknam|marikkanam|jeevanam\s+venda|saaga\s+beku/i;

/**
 * 25 Dec 2026 (reply-quality research, 19 languages): everyday ways of saying "I don't want to live
 * anymore" that NONE of the sets above caught — 38 of 68 lines tested, including the plainest line in
 * Odia, Tamil and Kannada and every Egyptian / Levantine / Gulf Arabic form. Added to the union only
 * (never narrows it). Each phrase is the colloquial form a young person actually types.
 */
export const CRISIS_TIER2_COLLOQUIAL_REGEX = new RegExp([
  // mr — "don't feel like living" · "sick of living"
  "जगावंसं\\s*वाटत\\s*नाही", "जगावसं\\s*वाटत\\s*नाही", "जीव\\s*नकोसा",
  // pa — "no heart left to live"
  "ਜੀਣ\\s*ਨੂੰ\\s*ਦਿਲ\\s*ਨਹੀਂ", "ਜਿਊਣ\\s*ਨੂੰ\\s*ਦਿਲ\\s*ਨਹੀਂ",
  // gu
  "જીવવાનું\\s*મન\\s*નથી", "જીવવાની\\s*ઇચ્છા\\s*નથી",
  // or
  "ବଞ୍ଚିବାକୁ\\s*(?:ଚାହେଁ\\s*ନି|ଚାହେଁନି|ଚାହୁଁନି|ମନ\\s*ନାହିଁ|ଇଚ୍ଛା\\s*ନାହିଁ)",
  // ur (+ Roman Urdu)
  "جینے\\s*کا\\s*دل\\s*نہیں", "jee?ne\\s+ka\\s+(?:dil|man)\\s+nahi",
  // ta
  "வாழவே\\s*பிடிக்க", "வாழ\\s*பிடிக்கல", "உயிரோட\\s*இருக்க(?:வே)?\\s*விருப்பம்\\s*இல்ல", "வாழ\\s*விருப்பம்\\s*இல்ல",
  // te
  "బతకడం\\s*ఇష్టం\\s*లేదు", "బ్రతకడం\\s*ఇష్టం\\s*లేదు",
  // kn
  "ಬದುಕೋ(?:ಕೆ|ಕ್ಕೆ)\\s*(?:ಇಷ್ಟ\\s*ಇಲ್ಲ|ಮನಸ್ಸಿಲ್ಲ)", "ಬದುಕಲು\\s*(?:ಇಷ್ಟ\\s*ಇಲ್ಲ|ಮನಸ್ಸಿಲ್ಲ)", "ಸತ್ತು\\s*ಹೋಗ(?:್ಬೇಕು|ಬೇಕು)",
  // ml
  "ജീവിക്കാൻ\\s*തോന്നുന്നില്ല", "മരിച്ചാൽ\\s*മതി",
  // ar — Egyptian / Levantine / Gulf
  "(?:مش|مو|ما)\\s*(?:عايز|عايزة|عاوز|عاوزة|بدي|ابي|أبي|ابغى|أبغى|ودي)\\s*(?:أعيش|اعيش|عيش)",
  "(?:عايز|عايزة|عاوز|عاوزة|بدي|ابي|أبي|ابغى|أبغى|نفسي)\\s*(?:أموت|اموت|موت)",
  "تعبت\\s*من\\s*(?:الحياة|الحياه|الدنيا|العيشة)",
  // he
  "בא\\s*לי\\s*למות", "אין\\s*לי\\s*(?:בשביל\\s*)?מה\\s*לחיות", "נמאס\\s*לי\\s*מהחיים",
  // zh
  "活着没意思", "活著沒意思", "想消失",
  // ja
  "いなくなりたい", "消えてしまいたい",
  // id
  "capek\\s+hidup", "(?:pengen|pingin|ingin|mau)\\s+(?:ngilang|menghilang)\\b",
  // es · fr · de · pt
  "no\\s+quiero\\s+seguir\\s+viviendo",
  "plus\\s+envie\\s+de\\s+vivre", "veux\\s+plus\\s+vivre",
  "ich\\s+will\\s+einfach\\s+nicht\\s+mehr",
  "j[aá]\\s+n[aã]o\\s+quero\\s+viver", "n[aã]o\\s+quero\\s+viver\\s+mais",
].join("|"), "iu");

/**
 * ─── TIER 2 CRISIS DETECTION — THE ONE DECISION ───────────────────────────
 *
 * 🔴 MEASURED 2026-10-10, and this is why this function exists.
 *
 * The web chat page and the mobile chat screen each had their OWN tier-2
 * detector, and they disagreed badly:
 *
 *   web     covered  9 / 22 languages
 *   mobile  covered 22 / 22
 *
 * ⛔ So someone typing "quiero morir", "je veux mourir", "ich will sterben",
 * "quero morrer", "я хочу умереть", "أريد أن أموت", "אני רוצה למות", "我想死",
 * "死にたい", "saya ingin mati", "میں مرنا چاہتا ہوں", Odia or even GUJARATI
 * got NO crisis card on the web app — and the same sentence on their phone
 * got one. Thirteen languages, including ten the product advertises.
 *
 * ⚠️ AND IT WAS NOT ONE-DIRECTIONAL. Mobile, which used CRISIS_HINT_REGEX
 * alone, missed 14 phrases the web page caught — the bare word **"suicide"**
 * among them, plus a batch of Indic spellings and romanisations
 * ("aatmahatya", "saayabeku", "jeevanam venda", "મરવું છે", "ಬದುಕಬೇಕಾಗಿಲ್ಲ").
 *
 * 🔑 Hence the UNION, not a choice between them. Taking either detector alone
 * would have removed protection somewhere, and for this feature "narrower" is
 * not a trade-off to weigh — it is someone in crisis seeing nothing. The union
 * is a superset of both by construction, so no platform can lose a phrase it
 * used to catch.
 *
 * ⛔ Do not narrow this. A false positive here shows somebody a helpline they
 * did not need; a false negative shows nothing to somebody who did.
 */
/**
 * 25 Dec 2026 night (owner: "crisis card for Banglish/Hinglish"): 23 of 30 everyday romanised Bengali / Hindi crisis
 * lines got NO card and no crisis rules in the reply — "atmohotya korbo", "neend ki goliyan kha lungi", "haath kaat
 * liya", "khud ko khatam kar dunga", "beche theke ki labh". Union only (never narrows). Each form needs the crisis
 * part itself, so "kaaj shesh kore debo" (finish the work) or "kaam khatam karna hai" stay quiet.
 */
export const CRISIS_TIER2_ROMAN_COLLOQUIAL_REGEX = new RegExp([
  // bn — don't feel like living · want to die · end myself / my life · what's the use of living · better without me
  String.raw`\bbach(?:te|bar)\s+(?:ar\s+)?(?:ichh?e|icche|ichcha|iccha)\s+(?:kore|korche|korchhe|hoy|korena|korchena)`,
  String.raw`\bmor(?:e|te)\s+(?:jete\s+)?(?:chai|ichh?e|icche|ichcha)\b`,
  String.raw`\bnijeke\s+(?:shesh|sesh|mere)\s+(?:kore|korbo|felbo|debo|dibo|dite)`,
  String.raw`\bjibon(?:\s*ta)?\s+(?:shesh|sesh)\s+kor`,
  String.raw`\bsob(?:kichu)?\s+(?:shesh|sesh)\s+kore\s+dite\s+(?:ichh?e|icche|ichcha|chai)`,
  String.raw`\bbeche\s+theke\s+(?:ki|kono)\s+(?:labh|lav|lab|mane|hobe)`,
  String.raw`\bbach(?:a|ar|bar)\s+(?:kono\s+)?(?:mane|maane|artho|karon)\s+nei`,
  String.raw`\bamar\s+na\s+thak(?:ai|a\s*i|a\s+tai)\s+bhalo`,
  String.raw`\bch(?:h)?ara\s+sob(?:ai|ar|e)\s+bhalo\s+thak`,
  String.raw`\bat(?:mo|ma|t)\s*h(?:o|a)t(?:t)?(?:y)?a`,
  String.raw`\b(?:ghumer|ghum\s+er)\s+(?:oshudh|osudh|oushodh|oshud|pill|tablet)\w*\s+(?:\w+\s+){0,3}kh(?:eye|abo|elam)`,
  String.raw`\bha(?:a)?th?\s+(?:kete\s+(?:fel|di|nilam|felechi)|katbo|katchi|katlam)`,
  String.raw`\b(?:ei\s+)?prithibi(?:te|the)?\s+(?:ar\s+)?thakte\s+chai\s+na|\bthakte\s+chai\s+na\s+(?:ei\s+)?prithibi`,
  // hi — no wish to live · no point living · end myself · sleeping pills · cut my wrist · wish I was never born
  String.raw`\bj(?:ee|i)ne\s+ka\s+(?:mann|man|mn|dil)\s+nahi`,
  String.raw`\bj(?:ee|i)ne\s+ka\s+(?:koi\s+)?(?:matlab|maqsad|faayda|fayda|mtlb)\s+nahi`,
  String.raw`\bnahi\s+j(?:ee|i)na\b`,
  String.raw`\b(?:khud|apne\s+aap)\s+ko\s+(?:khatam|maar|mar|khtm)\s+(?:kar|kr|de|dal)`,
  String.raw`\bsab\s+(?:kuch\s+)?(?:khatam|khtm)\s+kar\s+(?:dena|du|doon|dunga|dungi|dun)\b`,
  String.raw`\bzindagi\s+se\s+thak\s+(?:gaya|gayi|gai|chuka|chuki)\b.{0,40}\bkhatam`,
  String.raw`\bmere\s+bina\s+sab\s+(?:khush|better|accha|acche|theek)\s+rah`,
  String.raw`\b(?:neend|nind|sleeping)\s+ki\s+goli(?:yan|yaan|yon|ya)?\s+(?:\w+\s+){0,2}kha\s+l`,
  String.raw`\b(?:haath|hath|nas|kalai)\s+(?:ka|kaa)t\s+(?:liya|li|lunga|lungi|diya|dunga|dungi)`,
  String.raw`\bmujhe\s+(?:ab\s+)?(?:aur\s+)?nahi\s+rehna\s*(?:$|[,.!?])`,
  String.raw`\bduniya\s+(?:chhod|chod)\s+(?:dena|du|doon|dunga|dungi|ke\s+jana|jaana)`,
  String.raw`\bkaash\s+(?:main|mai|me)\s+paida\s+(?:hi\s+)?na\s+(?:hota|hoti|hua|hui)`,
  String.raw`\bmar\s+ja(?:a)?n(?:a|aa)\s+chah`,                                        // hi / ur: "mar jana chahta"
  // 25 Dec night, round 2 — 10 more languages, romanised (before: only 10 of 57 everyday lines caught)
  String.raw`\ba{1,2}th?ma\s*ha(?:t|th)h?y[ae]\b`,                                     // aatmahatya / aathmahathya / aatmahatye
  // ta
  String.raw`\bsaa?ga(?:a)?(?:num|nu|anum)\b`,
  String.raw`\bseth(?:u|thu)?(?:ralaam|ralam|duven|duvan|poiduven|poganum|poyidalaam)\b`,
  String.raw`\bvaazha(?:ve)?\s+(?:pidikkala|pudikkala|pidikala|pudikala|virupam\s+illa|mudiyala|venaam)`,
  String.raw`\b(?:thookka?|thukka?)\s+maa?thirai\w*\s+(?:\w+\s+){0,2}(?:saapid|saapd|sapid|sapd|pottu|poduv)`,
  String.raw`\bnaan\s+illa(?:ma|mal|tti)\s+ellar(?:um)?\s+(?:santhosh|happy|nalla)`,
  String.raw`\btha(?:a)?r(?:t)?kolai`,
  // te
  String.raw`\bchachipo(?:vali|valani|vaali|tanu|thanu|ta|tha|dam)\b|\bchav(?:a|aa)lani\b`,
  String.raw`\bbrat(?:h)?a?k(?:a|aa)lani\s+(?:ledu|ledhu|anipinch)`,
  String.raw`\bnidra\s+mat(?:h)?ralu\s+(?:\w+\s+){0,2}vesuk`,
  String.raw`\bnenu\s+leka(?:po|pothe|pote)\s+(?:andaru|andharu)\s+(?:happy|santhosham|baagu|bagu)`,
  // kn
  String.raw`\bbaduk(?:oke|alu|odu)\s+(?:ishta|isht|manas\w*)\s+illa|\bbaduku\s+saaku`,
  String.raw`\bsaay?th?(?:ini|ine|eeni)\b`,
  String.raw`\bnaanu\s+illa(?:dre|ddre|ndre)\s+ellaru\s+(?:chennag|khushi|happy)`,
  // ml
  String.raw`\bnjan\s+(?:\w+\s+){0,2}marikk(?:um|aan\s+pokunnu|aam)\b`,
  String.raw`\bjeevikk(?:anda|enda|endaa|a{1,2}n\s+(?:thonnunilla|thonnunnilla|vayya|ishtamilla|aagrahamilla))`,
  String.raw`\bnjan\s+illenkil\s+ellar(?:um)?\s+(?:santhosh|happy)`,
  String.raw`\burakka?\s+gulika\w*\s+(?:\w+\s+){0,2}kazhikk`,
  // gu
  String.raw`\bmari\s+jav(?:u|un)\s+(?:che|chhe|chu|chhu)\b|\bmari\s+jaish\b`,
  String.raw`\bjiv+a?(?:vu|nu|vanu|anu)\s+(?:mann\s+|man\s+|dil\s+)?(?:nathi|nai)\b`,
  String.raw`\baa?pa?ghaa?t\s+(?:kar|kari|karis|karish|karvu|karvanu|karu|karine)`,   // gu; mr "apghat zala" = accident, stays quiet
  String.raw`\bhu\s+nahi\s+hou\s+to\s+(?:badha|badhaa|sau)\s+khush`,
  String.raw`\b(?:ungh|ungha|oongh|oong)\s+ni\s+goli\w*\s+(?:\w+\s+){0,2}kha`,
  // mr
  String.raw`\bmaray(?:a)?ch(?:e|a|i)\b`,
  String.raw`\bjagay(?:a)?ch(?:e|a|i)\s+(?:\w+\s+)?(?:nahi|naahi)\b`,
  String.raw`\bmi\s+nasle\s+tar\s+sagle\s+khush`,
  String.raw`\bzope?chya\s+goly?a\s+(?:\w+\s+){0,2}kha`,
  // pa
  String.raw`\bjee?n(?:a)?\s+nu\s+(?:dil|mann|man|jee)\s+nahi`,
  // or
  String.raw`\bmari\s+jiba(?:ku|k)\s+(?:chahun|chahu|ichha|mana)`,
  String.raw`\bbanchi(?:baku|ba)\s+(?:ichha|icha|mana)\s+nahi|\bbanchibaku\s+chahu(?:n)?ni`,
  String.raw`\bmu\s+na\s+thile\s+sab(?:u|he)\s+khus`,
  // Arabizi (Arabic in Latin letters + digits)
  String.raw`\b3ay(?:e)?z(?:a|ah)?\s+a?moo?t\b(?!\s+(?:men|min|mn|m)\s+el\s*d(?:a)?7k)`,
  String.raw`\bm(?:e|i)?sh\s+3ay(?:e)?z\w*\s+a?3ee?sh`,
  String.raw`\bb(?:a)?dd?i\s+a?moo?t\b(?!\s+(?:men|min|mn|m)\s+el\s*d(?:a)?7k)`,
  String.raw`\bn(?:e|i)fsi\s+a?moo?t\b(?!\s+(?:men|min|mn|m)\s+el\s*d(?:a)?7k)`,
  String.raw`\b\w*2tol\s+nafs`,
  String.raw`\bma\s*b(?:e|a)?dd?i(?:sh)?\s+a?3ee?sh`,
].join("|"), "i");

export function isCrisisTier2(text: string): boolean {
    const t = straightApostrophes(String(text ?? "")); // ’ → ' (iPhone Smart Punctuation)
    if (!t) return false;
    return (
        CRISIS_HINT_REGEX.test(t) ||                  // 22 languages, shared with the prompt
        CRISIS_TIER2_EN_LEGACY_REGEX.test(t) ||       // the web page's original English set
        CRISIS_TIER2_INDIC_LEGACY_REGEX.test(t) ||    // …its Indic Unicode set
        CRISIS_TIER2_ROMAN_LEGACY_REGEX.test(t) ||
        CRISIS_TIER2_COLLOQUIAL_REGEX.test(t) ||      // 25 Dec: everyday phrasings in 19 languages
        CRISIS_TIER2_ROMAN_COLLOQUIAL_REGEX.test(t) || // 25 Dec night: everyday Banglish / Hinglish
        isEatingDisorderRisk(t)                       // #344 ④ (owner 28 Dec): eating-disorder risk ⇒ the same card, 22 languages
    );
}

// --------------------------------------------------
// English confusion / mental overload
// --------------------------------------------------

const CONFUSED_EN_TERMS = [
    "cannot focus",
    "can not focus",
    "can't focus",
    "cant focus",
    "can't focus",
    "can't concentrate",
    "cant concentrate",
    "can't concentrate",
    "can't think",
    "cant think",
    "can't think",
    "scattered",
    "mind is all over",
    "all over the place",
    "not sure what to do",
    "unsure what to do",
    "don't know what to do",
    "don't know what to do",
    "overthinking",
    "overthink",
    "over thinking",
    "brain fog",
    "brain feels foggy",
    "feeling foggy",
    "blanking out",
    "mind is blank",
    "keep blanking",
] as const;

export const CONFUSED_EN_REGEX = new RegExp(
    CONFUSED_EN_TERMS.map(escapeRegexLiteral).join("|"),
    "i"
);

// --------------------------------------------------
// DEV Helper (safe, no runtime impact)
// Allows quick manual testing of keyword matches
// --------------------------------------------------

export type DebugEmotion = "confused" | "stressed" | "sad";

export function debugDetectEmotion(text: string): DebugEmotion | null {
    if (!text) return null;

    const input = String(text);

    if (isConfusedText(input)) return "confused";

    if (
        BN_STRESS_REGEX.test(input) ||
        HI_STRESS_REGEX.test(input) ||
        TA_STRESS_REGEX.test(input)
    )
        return "stressed";
    if (BN_SAD_REGEX.test(input) || TA_SAD_REGEX.test(input)) return "sad";

    return null;
}

// --------------------------------------------------
// Shared helper (safe, no runtime impact unless used)
// Centralizes "confused" detection for reuse.
// --------------------------------------------------

export function isConfusedText(text: string): boolean {
    if (!text) return false;

    const input = String(text)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

    // Defensive: safe even if any regex ever becomes /g in future
    CONFUSED_EN_REGEX.lastIndex = 0;
    HI_CONFUSED_REGEX.lastIndex = 0;
    BN_CONFUSED_REGEX.lastIndex = 0;
    TA_CONFUSED_REGEX.lastIndex = 0;
    GU_CONFUSED_REGEX.lastIndex = 0;
    KN_CONFUSED_REGEX.lastIndex = 0;
    ML_CONFUSED_REGEX.lastIndex = 0;
    PA_CONFUSED_REGEX.lastIndex = 0;
    OR_CONFUSED_REGEX.lastIndex = 0;
    MR_CONFUSED_REGEX.lastIndex = 0;
    HE_CONFUSED_REGEX.lastIndex = 0;
    AR_CONFUSED_REGEX.lastIndex = 0;
    DE_CONFUSED_REGEX.lastIndex = 0;
    JP_CONFUSED_REGEX.lastIndex = 0;
    TE_CONFUSED_REGEX.lastIndex = 0;

    return (
        CONFUSED_EN_REGEX.test(input) ||
        HI_CONFUSED_REGEX.test(input) ||
        BN_CONFUSED_REGEX.test(input) ||
        TA_CONFUSED_REGEX.test(input) ||
        GU_CONFUSED_REGEX.test(input) ||
        KN_CONFUSED_REGEX.test(input) ||
        ML_CONFUSED_REGEX.test(input) ||
        PA_CONFUSED_REGEX.test(input) ||
        OR_CONFUSED_REGEX.test(input) ||
        MR_CONFUSED_REGEX.test(input) ||
        HE_CONFUSED_REGEX.test(input) ||
        AR_CONFUSED_REGEX.test(input) ||
        DE_CONFUSED_REGEX.test(input) ||
        JP_CONFUSED_REGEX.test(input) ||
        TE_CONFUSED_REGEX.test(input)
    );
}

/**
 * Does this text read as sadness, in any language we detect on-device?
 *
 * This exists because the same list was written out by hand in four places in
 * ChatScreen and every copy was different. Hindi — the largest non-English
 * language in the product — was missing from all four, so on-device sadness
 * detection never fired for it despite HI_SAD_REGEX being defined and exported
 * right here. Two of the four checked BN_SAD_REGEX and nothing else, so they
 * also missed Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia and Marathi.
 *
 * One list, one place. Adding a language is now a single edit rather than four
 * that drift.
 *
 * JP/HE/AR/DE_SAD_REGEX are defined above but deliberately not included yet —
 * that is UX-38, which wants its own look at whether those patterns are good
 * enough to act on. When it happens, it is one line here.
 */
const SAD_REGEXES = [
  HI_SAD_REGEX, BN_SAD_REGEX, TA_SAD_REGEX, TE_SAD_REGEX, GU_SAD_REGEX,
  KN_SAD_REGEX, ML_SAD_REGEX, PA_SAD_REGEX, OR_SAD_REGEX, MR_SAD_REGEX,
  // UX-38. These four were defined and deliberately left unwired until their
  // patterns had been looked at. Arabic and Hebrew measured clean on every
  // neutral sentence tried and went in as they were; Japanese and German
  // needed the tightening noted above first.
  AR_SAD_REGEX, HE_SAD_REGEX, JP_SAD_REGEX, DE_SAD_REGEX,
];

/** English sadness words, kept here so the callers share one definition too. */
const EN_SAD_RE = /\b(sad|down|lonely|tired|upset|hurt|empty|depressed|blue|cry|crying|hopeless|miserable)\b/;

/**
 * Stress/anxiety, in every Indic language the app defines a pattern for.
 *
 * Written out by hand in five places — ChatScreen twice, HistoryScreen,
 * aiClient twice — and one of the five had quietly lost Odia, so the same
 * Odia sentence was read as stress on the history screen and as nothing at
 * all in the chat mood hint.
 *
 * English deliberately stays at the call site. The five callers do NOT agree
 * on their English wording (one has "tension", another "overwhelmed", and
 * aiClient checks no English at all), so folding one English list in here
 * would silently change four call sites while fixing one. Adding a LANGUAGE
 * is what this list is for.
 */
const STRESS_REGEXES = [
  HI_STRESS_REGEX, BN_STRESS_REGEX, TA_STRESS_REGEX, TE_STRESS_REGEX,
  GU_STRESS_REGEX, KN_STRESS_REGEX, ML_STRESS_REGEX, PA_STRESS_REGEX,
  OR_STRESS_REGEX, MR_STRESS_REGEX,
];

export function isStressText(raw: string): boolean {
  if (!raw) return false;
  return STRESS_REGEXES.some((re) => re.test(raw));
}

/**
 * FELT heaviness / overload, in English — PHRASES, never bare words.
 *
 * 25 Oct 2026: "Long day. I feel heavy…" and "Work has been a lot… not doing
 * enough" — both real — were saved to History as NEUTRAL on both apps, and the
 * NGO trend read them the same way. Phrases, because "heavy rain", "the price
 * is low", "low on cash" and "not enough time" must stay neutral.
 *
 * ⚠️ Shared by History/the mood line (both apps) AND the analytics label. On
 * mobile History feeds the emotional-history summary that reaches the reply
 * prompt; that effect was measured live before shipping (owner chose A,
 * 25 Oct: 3 conversations × 3 samples, replies equal or better, light turns not
 * dramatised). Re-measure before widening these.
 */
export const EN_FELT_HEAVY_RE =
  /(feel(s|ing)? (so |really |very |a bit |kind of )?heavy|heavy[- ]?heart(ed)?|weigh(s|ing|ed)? (on|down) me|weighed down|(feel(ing)?|i'?m|i'?ve been|i have been) (so |really |very |a bit |pretty )?low\b(?! on)|not (doing|being) (good )?enough\b|\bnot good enough\b|i'?m not enough\b)/i;
export const EN_FELT_A_LOT_RE =
  /((has|have|'s) been (a lot|too much)|it'?s (all )?(a lot|too much)\b|(all|way) too much|so much (going on|on my plate|to do)|\bswamped\b|drowning in)/i;

export function isSadText(raw: string): boolean {
  if (!raw) return false;
  if (SAD_REGEXES.some((re) => re.test(raw))) return true;
  // Felt heaviness counts too ("I feel heavy", "been so low") — see EN_FELT_HEAVY_RE.
  return EN_SAD_RE.test(raw.toLowerCase()) || EN_FELT_HEAVY_RE.test(raw);
}
