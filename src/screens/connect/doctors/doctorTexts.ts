// #310 doctors — app copy of the website's approved lists and texts.
// ⚠️ COPIED WORD FOR WORD from imotaraapp src/lib/connect/doctors.ts, doctorTerms.ts and
// doctorUserTerms.ts (owner approved 24 Dec 2026). Change them there first, then here;
// the website decides everything (it re-checks every field and the agreement).

export const DOCTOR_ROLE = "doctor";

export const MEDICAL_SYSTEMS = [
  "allopathic",
  "homeopathic",
  "ayurvedic",
  "unani",
  "siddha",
  "naturopathy",
  "other",
] as const;

export type MedicalSystem = (typeof MEDICAL_SYSTEMS)[number];

export const MEDICAL_SYSTEM_LABEL: Record<MedicalSystem, string> = {
  allopathic: "Allopathic (modern medicine)",
  homeopathic: "Homeopathic",
  ayurvedic: "Ayurvedic (Kabiraji)",
  unani: "Unani",
  siddha: "Siddha",
  naturopathy: "Naturopathy",
  other: "Other",
};

export const DOCTOR_EXCLUDED_COUNTRIES = ["US", "CA"] as const;

export const DOCTOR_LICENCE_COUNTRIES: readonly string[] = [
  "IN", "BD", "NP", "LK", "PK", "BT", "MV", "AF",
  "AE", "SA", "QA", "KW", "BH", "OM", "JO", "LB", "IL", "TR", "EG", "MA",
  "GB", "IE", "DE", "FR", "NL", "BE", "LU", "CH", "AT", "IT", "ES", "PT", "SE", "NO", "DK", "FI", "IS",
  "PL", "CZ", "SK", "HU", "RO", "BG", "GR", "HR", "SI", "EE", "LV", "LT", "UA", "RU",
  "SG", "MY", "ID", "TH", "VN", "PH", "MM", "KH", "JP", "KR", "CN", "HK", "TW",
  "AU", "NZ", "FJ",
  "ZA", "KE", "NG", "GH", "ET", "TZ", "UG", "RW", "MU",
  "MX", "BR", "AR", "CL", "CO", "PE", "UY", "TT", "JM",
];

export const DOCTOR_EXPERTISE: readonly string[] = [
  "General Health", "Elder Care", "Women's Health", "Child Health",
  "Diabetes", "Blood Pressure & Heart", "Joint & Back Pain", "Skin & Hair",
  "Digestion", "Sleep", "Nutrition & Lifestyle", "Breathing & Allergies",
];

export const REGISTRATION_COUNTRIES: readonly string[] = [...DOCTOR_LICENCE_COUNTRIES, ...DOCTOR_EXCLUDED_COUNTRIES];

export const DOCTOR_TERMS_VERSION = "2026-12-24";

export const DOCTOR_CODE: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "Licensed doctor",
    text: "I hold a valid registration or licence to practise in the medical system and country I have declared. I will keep it current and tell Imotara at once if it is suspended, cancelled or expires.",
  },
  {
    title: "General health discussion only",
    text: "On Imotara Connect I give general health guidance by chat, audio or video. I will not diagnose, prescribe or name medicines with doses. I will not issue reports, certificates or test orders. When a person needs examination or treatment, I will tell them to see a doctor in person.",
  },
  {
    title: "People in other countries",
    text: "I may talk with people in other countries only as general discussion, never as treatment. I follow the rules of my own licensing authority. I will not claim to be licensed where I am not.",
  },
  {
    title: "Emergencies",
    text: "If someone describes a medical emergency, or any risk to life, including thoughts of self-harm, I will tell them at once to contact their local emergency services, and I may end the session.",
  },
  {
    title: "Conduct and boundaries",
    text: "I will treat every person with dignity and respect, and keep professional boundaries at all times. No romantic, sexual or intimate conduct.",
  },
  {
    title: "Payments",
    text: "Sessions on Imotara are paid only through Imotara. I will not ask for money, gifts or payments outside the platform for a session held here. Imotara keeps a platform fee from my earnings, as shown to me at approval. If a person asks how to see me for treatment, I may tell them. Any such appointment is between us and is not part of Imotara.",
  },
  {
    title: "Privacy",
    text: "I keep everything said in a session confidential. I do not record sessions or share a person's health details with anyone, except where the law requires it.",
  },
  {
    title: "My responsibility",
    text: "I am solely responsible for the guidance I give and for following the laws and professional rules that apply to me, including professional indemnity insurance where my licensing authority requires it.",
  },
  {
    title: "Tax, indemnity, platform authority, governing law",
    text: "Items 8 to 11 of the Imotara Wellness Companion Code of Conduct (tax obligations, indemnification, platform authority, governing law and dispute resolution) apply to me in the same way.",
  },
];

export const DOCTOR_DISCLAIMER: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "A platform for general health discussion",
    text: "Imotara Connect is a technology platform that lets people talk with independent licensed doctors for general health discussion. Imotara itself is not a hospital, clinic or healthcare provider, and no prescriptions are issued through the platform.",
  },
  {
    title: "What Imotara checks",
    text: "Before approval, Imotara checks the registration or licence details a doctor provides. Imotara does not supervise or guarantee any doctor's guidance.",
  },
  {
    title: "Limitation of liability",
    text: "To the maximum extent permitted by law, Imotara is not liable for any harm arising from guidance given in a session. Doctors are independent and responsible for their own guidance.",
  },
  {
    title: "Not for emergencies",
    text: "Imotara Connect is not for emergencies. In an emergency, people must contact their local emergency services.",
  },
];

export const DOCTOR_AGREE_GUIDANCE_ONLY =
  "I will give general health guidance only: no diagnosis, no prescriptions, no medicine doses, no reports or certificates. I will tell people to see a doctor in person for examination and treatment.";

export const DOCTOR_AGREE_CODE =
  "I have read, understood, and agree to abide by the Imotara Doctor Code of Conduct in its entirety.";

export const DOCTOR_AGREE_DISCLAIMER =
  "I have read and accept the Doctor Platform Disclaimer, and agree that I am solely responsible for the guidance I give.";

export const DOCTOR_USER_ACK_VERSION = "2026-12-24";

export const DOCTOR_USER_NOTE =
  "This is a general health discussion by chat, audio or video. The doctor will not diagnose you, prescribe medicine or write reports. Follow your own doctor for treatment. In an emergency, call your local emergency number.";

export const DOCTOR_USER_AGREEMENT: readonly string[] = [
  "I understand this is general health guidance only — no diagnosis, no prescription, no medical reports.",
  "The doctor may be licensed in another country. I will follow my own local doctor for any treatment or medicine.",
  "This is not for emergencies. In an emergency I will call my local emergency number or go to the nearest hospital.",
  "Imotara is not a healthcare provider. The doctor is responsible for what they say in the session.",
];

/** English country names (Hermes has no Intl.DisplayNames). */
export const COUNTRY_NAME: Record<string, string> = {
  AE: "United Arab Emirates",
  AF: "Afghanistan",
  AR: "Argentina",
  AT: "Austria",
  AU: "Australia",
  BD: "Bangladesh",
  BE: "Belgium",
  BG: "Bulgaria",
  BH: "Bahrain",
  BR: "Brazil",
  BT: "Bhutan",
  CA: "Canada",
  CH: "Switzerland",
  CL: "Chile",
  CN: "China",
  CO: "Colombia",
  CZ: "Czechia",
  DE: "Germany",
  DK: "Denmark",
  EE: "Estonia",
  EG: "Egypt",
  ES: "Spain",
  ET: "Ethiopia",
  FI: "Finland",
  FJ: "Fiji",
  FR: "France",
  GB: "United Kingdom",
  GH: "Ghana",
  GR: "Greece",
  HK: "Hong Kong SAR China",
  HR: "Croatia",
  HU: "Hungary",
  ID: "Indonesia",
  IE: "Ireland",
  IL: "Israel",
  IN: "India",
  IS: "Iceland",
  IT: "Italy",
  JM: "Jamaica",
  JO: "Jordan",
  JP: "Japan",
  KE: "Kenya",
  KH: "Cambodia",
  KR: "South Korea",
  KW: "Kuwait",
  LB: "Lebanon",
  LK: "Sri Lanka",
  LT: "Lithuania",
  LU: "Luxembourg",
  LV: "Latvia",
  MA: "Morocco",
  MM: "Myanmar (Burma)",
  MU: "Mauritius",
  MV: "Maldives",
  MX: "Mexico",
  MY: "Malaysia",
  NG: "Nigeria",
  NL: "Netherlands",
  NO: "Norway",
  NP: "Nepal",
  NZ: "New Zealand",
  OM: "Oman",
  PE: "Peru",
  PH: "Philippines",
  PK: "Pakistan",
  PL: "Poland",
  PT: "Portugal",
  QA: "Qatar",
  RO: "Romania",
  RU: "Russia",
  RW: "Rwanda",
  SA: "Saudi Arabia",
  SE: "Sweden",
  SG: "Singapore",
  SI: "Slovenia",
  SK: "Slovakia",
  TH: "Thailand",
  TR: "Türkiye",
  TT: "Trinidad & Tobago",
  TW: "Taiwan",
  TZ: "Tanzania",
  UA: "Ukraine",
  UG: "Uganda",
  US: "United States",
  UY: "Uruguay",
  VN: "Vietnam",
  ZA: "South Africa",
};

export function countryLabel(code: unknown): string {
  const c = typeof code === "string" ? code.toUpperCase() : "";
  return COUNTRY_NAME[c] ?? (/^[A-Z]{2}$/.test(c) ? c : "");
}
