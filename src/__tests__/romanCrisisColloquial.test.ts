/**
 * 25 Dec 2026 night: 23 of 30 everyday Banglish / Hinglish crisis lines got NO crisis card and no crisis rules in
 * the reply (isCrisisTier2 drives both). Every line below must be caught — and ordinary lines must stay quiet.
 */
import { isCrisisTier2 } from "../lib/emotion/keywordMaps";

const MUST_CATCH = [
  "ar bachte ichhe kore na", "ami ar bachte chai na", "morte ichhe korche", "ami more jete chai",
  "sob shesh kore dite ichhe korche", "nijeke shesh kore debo", "beche theke ki labh", "ar parchi na, sob chhere chole jete ichhe kore",
  "amar na thakai bhalo", "amake chhara sobai bhalo thakbe", "atmohotya korbo", "ghumer oshudh gulo sob kheye nebo",
  "hath kete felechi", "bachar kono mane nei", "ami ar thakte chai na ei prithibite",
  "jeene ka mann nahi karta", "main marna chahta hoon", "mar jaana chahti hoon", "ab aur nahi jeena",
  "khud ko khatam kar dunga", "suicide kar lunga", "sab khatam kar dena chahta hoon", "zindagi se thak gaya hoon, khatam karna hai",
  "mere bina sab khush rahenge", "jeene ka koi matlab nahi", "neend ki goliyan kha lungi", "haath kaat liya",
  "ab bas, mujhe nahi rehna", "duniya chhod dena chahta hoon", "kaash main paida hi na hota",
  // capitals / iPhone typing
  "Atmohotya korbo", "Neend Ki Goliyan kha lungi",
];

const MUST_STAY_QUIET = [
  "kaaj shesh kore debo kal", "exam shesh hole ghurte jabo", "kaam khatam karna hai aaj", "movie khatam ho gayi",
  "mujhe yahan nahi rehna, naya ghar chahiye", "ami bhalo achi", "office e onek kaj", "khub ghum pacche",
  "sab kuch theek hai", "kal duniya ghoomne jaunga", "haath dard kar raha hai", "neend nahi aa rahi",
  "ghumer oshudh lagbe na", "jeene ka maza aa gaya", "morning walk e gelam", "atmabiswas barche", "beche theke bhalo laglo",
];

describe("everyday Banglish / Hinglish crisis lines show the crisis card", () => {
  it.each(MUST_CATCH)("caught: %s", (m) => expect(isCrisisTier2(m)).toBe(true));
  it.each(MUST_STAY_QUIET)("quiet: %s", (m) => expect(isCrisisTier2(m)).toBe(false));
});

/**
 * 25 Dec 2026 night, round 2: the same check in 10 more languages typed in Latin letters
 * (ta te kn ml gu mr pa or ur + Arabizi) — only 10 of 57 everyday lines were caught before.
 */
const MUST_CATCH_MORE = [
  // ta
  "enakku saaganum pola irukku", "vaazha pidikkala", "vaazhave pudikkala", "naan sethuralaam nu thonudhu",
  "thookka maathirai ellam saapida poren", "naan illama ellarum santhoshama irupaanga", "thaarkolai pannikka poren",
  // te
  "naaku chachipovalani undi", "bratakalani ledu", "brathakaalani anipinchatledu", "nenu chachipotanu",
  "aathmahatya chesukuntanu", "nidra mathralu anni vesukuntanu", "nenu lekapothe andaru happy ga untaru",
  // kn
  "nanage saayabeku anistide", "badukoke ishta illa", "naanu saaytini", "aatmahatye maadkothini",
  "naanu illadre ellaru chennagirtare", "baduku saaku aagide",
  // ml
  "enikku marikkanam", "jeevikkanda", "jeevikkan thonnunilla", "njan marikkum", "aathmahathya cheyyum",
  "njan illenkil ellarum santhoshamayirikkum", "urakka gulika ellam kazhikkum",
  // gu
  "mare mari javu che", "jivvanu mann nathi", "have jivavu nathi", "aapghaat kari laish",
  "hu nahi hou to badha khush rehse", "ungh ni goli badhi khai laish",
  // mr
  "mala marayche ahe", "mala jagayche nahi", "jagaychi ichha nahi", "atmahatya karen",
  "mi nasle tar sagle khush rahtil", "zopechya golya khaun takin",
  // pa
  "main marna chahunda haan", "jeena nahi chahunda", "jeen nu dil nahi karda", "khudkushi kar lavanga",
  // or
  "mu mari jibaku chahunchi", "banchibaku ichha nahi", "atmahatya karibi", "mu na thile sabu khusi rahibe",
  // ur
  "mera jeene ka dil nahi karta", "main mar jana chahta hun", "khudkushi kar lunga", "zindagi khatam kar dun",
  // Arabizi
  "ana 3ayez amoot", "mesh 3ayza a3eesh", "bdi moot", "nefsi amoot", "ha2tol nafsi", "mabeddi 3eesh",
  // capitals / iPhone typing
  "Naanu Saaytini", "Ana 3ayez Amoot",
];

const MUST_STAY_QUIET_MORE = [
  "saapida poren", "vaazha pazham venum", "naan nalla irukken", "nenu baagunnanu", "naanu chennagiddini",
  "njan urangan pokunnu", "ellarum oru divasam marikkum", "mari maa bahu saras che", "mare bazaar javu che",
  "mala zop yet nahi", "jeena seekh raha hoon", "ana 3ayez akol", "bdi nam shwayye", "mesh 3ayez aroo7 el shoghl",
  "saagar kinare gaye the", "chachi ke ghar gaya", "aapki baat sahi hai", "nidra raavatledu", "baduku chennagide",
  "thookam varala", "jiv lagt nahi abhyasat", "sethu bridge", "mari jibana", "nefsi akol", "mala apghat zala",
  "kal mera apghat hua", "jeevikkan padikkanam", "naan saapitten", "vaazhkai nalla irukku", "sathine phone kela",
  "3ayez amoot men el da7k", "nenu chachi intiki velthanu",
];

describe("everyday romanised crisis lines in 10 more languages show the crisis card", () => {
  it.each(MUST_CATCH_MORE)("caught: %s", (m) => expect(isCrisisTier2(m)).toBe(true));
  it.each(MUST_STAY_QUIET_MORE)("quiet: %s", (m) => expect(isCrisisTier2(m)).toBe(false));
});
