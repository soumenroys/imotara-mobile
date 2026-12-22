// #267 G: the reply's em dash becomes " - " with exactly one space each side, whatever spacing it came with.
import { normalizeReplyPunctuation } from "../lib/chat/replyPunctuation";

describe("#267 G reply dash spacing", () => {
  it("Hindi: spaced, unspaced and half-spaced dashes all read 'a - b'", () => {
    expect(normalizeReplyPunctuation("थोड़ा रुको — फिर बताओ")).toBe("थोड़ा रुको - फिर बताओ");
    expect(normalizeReplyPunctuation("थोड़ा रुको—फिर बताओ")).toBe("थोड़ा रुको - फिर बताओ");
    expect(normalizeReplyPunctuation("थोड़ा रुको— फिर बताओ")).toBe("थोड़ा रुको - फिर बताओ");
  });
  it("English is unchanged in meaning; no double spaces", () => {
    expect(normalizeReplyPunctuation("anything—you")).toBe("anything - you");
    expect(normalizeReplyPunctuation("anything — you")).toBe("anything - you");
  });
  it("a line break next to a dash is kept", () => {
    expect(normalizeReplyPunctuation("one\n— two")).toBe("one\n - two");
  });
  it("quotes and en dash rules are untouched", () => {
    expect(normalizeReplyPunctuation("“hi” ‘x’ 5–10")).toBe("\"hi\" 'x' 5-10");
  });
});
