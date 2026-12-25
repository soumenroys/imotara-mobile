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
