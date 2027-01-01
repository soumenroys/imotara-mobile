// #361 step 33 (owner OK 01 Jan, mock-up item 6): numbers in the person's own digits where that is the
// usual way to write them — Bengali ৬, Marathi ६, Arabic ٦ — the same languages the website's num()
// (Intl default numbering) changes. Every other language keeps 0–9. A fixed map, so it never depends
// on what number support the phone's engine has.
const DIGITS: Record<string, string> = {
  bn: "০১২৩৪৫৬৭৮৯",
  mr: "०१२३४५६७८९",
  ar: "٠١٢٣٤٥٦٧٨٩",
};

export function localDigits(text: string, lang: string | null | undefined): string {
  const d = lang ? DIGITS[lang.toLowerCase().split("-")[0]] : undefined;
  return d ? text.replace(/[0-9]/g, (c) => d[Number(c)]) : text;
}
