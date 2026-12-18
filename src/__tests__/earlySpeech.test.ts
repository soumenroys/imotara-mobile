// Option A (owner, 13 Dec 2026): speak the first finished sentence while the reply still streams —
// without ever speaking a word the server's end-of-reply repair (#197) could still change.
import { sentenceEnds, finishedSentenceEnd, earlySpeechBlocker, nextChunkEnd } from "../lib/tts/earlySpeech";

describe("finished sentences only", () => {
  it("a terminator counts once the next word has begun", () => {
    expect(finishedSentenceEnd("I hear you.")).toBe(0);            // could still be "you.." / a number
    expect(finishedSentenceEnd("I hear you. That")).toBe(12);
    expect(finishedSentenceEnd("It costs 3.5 rupees")).toBe(0);    // "3.5" is not an ending
    expect(finishedSentenceEnd("Wait... ok")).toBe(8);
  });
  it("Bengali / Hindi danda, Urdu, Arabic", () => {
    expect(finishedSentenceEnd("আমি শুনছি। তুমি")).toBe("আমি শুনছি। ".length);
    expect(finishedSentenceEnd("मैं सुन रहा हूँ। आप")).toBe("मैं सुन रहा हूँ। ".length);
    expect(finishedSentenceEnd("میں سن رہا ہوں۔ آپ")).toBe("میں سن رہا ہوں۔ ".length);
    expect(finishedSentenceEnd("هل أنت بخير؟ أنا")).toBe("هل أنت بخير؟ ".length);
  });
  it("CJK needs no space", () => {
    expect(finishedSentenceEnd("我在这里。你")).toBe(5);
    expect(finishedSentenceEnd("大丈夫？うん")).toBe(4);
  });
  it("a closing quote stays with its sentence", () => {
    expect(finishedSentenceEnd('She said "enough." Then')).toBe('She said "enough." '.length);
  });
  it("lists every ending in order", () => {
    expect(sentenceEnds("A. B! C? D")).toEqual([3, 6, 9]);
  });
});

describe("chunks: whole sentences, first ≤110, then ≤240, never less than one sentence", () => {
  const s = "Short one. " + "x".repeat(150) + ". Next. ";
  it("takes one sentence when the next would pass the cap", () => {
    expect(nextChunkEnd(s, 0, 110)).toBe("Short one. ".length);
  });
  it("a single long sentence is taken whole", () => {
    const from = "Short one. ".length;
    expect(nextChunkEnd(s, from, 110)).toBe(from + 152);
  });
  it("gathers several sentences up to the cap", () => {
    expect(nextChunkEnd("A b. C d. E f. G", 0, 240)).toBe("A b. C d. E f. ".length);
  });
  it("nothing finished ⇒ returns from", () => {
    expect(nextChunkEnd("still typing", 0, 110)).toBe(0);
  });
});

describe("the gate — anything the #197 repair could touch stops early speech", () => {
  it("clean Bengali speaks early", () => {
    expect(earlySpeechBlocker("আমি তোমার কথা শুনছি। ", "bn", "bn")).toBeNull();
  });
  it("an English word inside Bengali ⇒ wait for the final text", () => {
    expect(earlySpeechBlocker("তোমার syllabus নিয়ে চিন্তা হচ্ছে। ", "bn", "bn")).toBe("latin-in-script");
  });
  it("even an allowed name (Imotara) in Latin letters ⇒ wait (conservative)", () => {
    expect(earlySpeechBlocker("আমি Imotara, তোমার পাশে আছি। ", "bn", "bn")).toBe("latin-in-script");
  });
  it("a letter of another script ⇒ wait", () => {
    expect(earlySpeechBlocker("நான் 你 இங்கே இருக்கிறேன். ", "ta", "ta")).toBe("mixed-script");
    expect(earlySpeechBlocker("હું บ้าน અહીં છું. ", "gu", "gu")).toBe("mixed-script");
  });
  it("danda is shared punctuation, not a second script", () => {
    expect(earlySpeechBlocker("ਮੈਂ ਤੁਹਾਡੇ ਨਾਲ ਹਾਂ। ", "pa", "pa")).toBeNull();
  });
  it("markdown ⇒ wait (stripping must see the whole reply)", () => {
    expect(earlySpeechBlocker("You are **not** alone. ", "en", "en")).toBe("markdown");
  });
  it("English reply for an English user speaks early", () => {
    expect(earlySpeechBlocker("I'm really glad you told me. ", "en", "en")).toBeNull();
    expect(earlySpeechBlocker("Estoy aquí contigo. ", "es", "es")).toBeNull();
  });
  it("romanized Bengali/Hindi ⇒ wait (whole reply is transliterated first)", () => {
    expect(earlySpeechBlocker("Ami tomar kotha shunchi. ", "bn", "bn")).toBe("romanized-or-other");
    expect(earlySpeechBlocker("Main tumhare saath hoon. ", "hi", "en")).toBe("romanized-or-other");
  });
  it("Hindi/Marathi, Arabic/Urdu, Chinese/Japanese: early only when it is the chosen language", () => {
    expect(earlySpeechBlocker("मैं यहाँ हूँ। ", "hi", "hi")).toBeNull();
    expect(earlySpeechBlocker("मी इथे आहे। ", "mr", "mr")).toBeNull();
    expect(earlySpeechBlocker("मैं यहाँ हूँ। ", "hi", "en")).toBe("ambiguous-language");
    expect(earlySpeechBlocker("我在这里。", "zh", "ja")).toBe("ambiguous-language");
    expect(earlySpeechBlocker("میں یہاں ہوں۔ ", "ur", "ur")).toBeNull();
  });
  it("Russian, Hebrew are their own scripts and speak early", () => {
    expect(earlySpeechBlocker("Я здесь, с тобой. ", "ru", "ru")).toBeNull();
    expect(earlySpeechBlocker("אני כאן איתך. ", "he", "he")).toBeNull();
  });
});

describe("accented Latin is Latin", () => {
  it("French, Portuguese, Spanish speak early for their own users", () => {
    expect(earlySpeechBlocker("Je suis là, ça va aller. ", "fr", "fr")).toBeNull();
    expect(earlySpeechBlocker("Estou aqui com você. ", "pt", "pt")).toBeNull();
  });
  it("an accented Latin word inside Bengali still waits", () => {
    expect(earlySpeechBlocker("তুমি café তে ছিলে। ", "bn", "bn")).toBe("latin-in-script");
  });
});

describe("shared scripts: the person's own message breaks the tie (setting 'auto' ⇒ chosen 'en')", () => {
  it("Hindi message, Hindi reply ⇒ early", () => {
    expect(earlySpeechBlocker("मैं यहाँ हूँ। ", "hi", "en", "hi")).toBeNull();
  });
  it("Marathi message, reply start not yet recognisably Marathi ⇒ wait (old path decides on the whole reply)", () => {
    expect(earlySpeechBlocker("मी इथे। ", "hi", "en", "mr")).toBe("ambiguous-language");
  });
  it("Marathi message, Marathi reply ⇒ early", () => {
    expect(earlySpeechBlocker("मी इथे आहे। ", "mr", "en", "mr")).toBeNull();
  });
  it("Japanese message, Japanese reply ⇒ early; kanji-only start for a Japanese speaker ⇒ wait", () => {
    expect(earlySpeechBlocker("大丈夫だよ。", "ja", "en", "ja")).toBeNull();
    expect(earlySpeechBlocker("大丈夫。", "zh", "en", "ja")).toBe("ambiguous-language");
  });
  it("Urdu message, Urdu reply ⇒ early", () => {
    expect(earlySpeechBlocker("میں یہاں ہوں۔ ", "ur", "en", "ur")).toBeNull();
  });
});
