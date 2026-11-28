// #199 (28 Nov 2026): a goodbye reply comes back as JSON, not a stream. The app read it as
// "no usable reply" and asked the server for the whole reply a second time.
import fs from "fs";
import path from "path";

const SRC = fs.readFileSync(path.join(__dirname, "../api/aiClient.ts"), "utf8");
const fn = SRC.slice(SRC.indexOf("export async function streamChatReply"), SRC.indexOf("export async function streamChatReply") + 9000);

describe("streamChatReply reads a JSON (goodbye) reply once", () => {
  it("checks for JSON right after the status check, before any stream parsing", () => {
    const json = fn.indexOf('includes("application/json")');
    expect(json).toBeGreaterThan(fn.indexOf("if (!res.ok) return { ok: false, text: \"\" };"));
    expect(json).toBeLessThan(fn.indexOf("parseSseText(await res.text())"));
  });
  it("uses the JSON text and the same usable-reply rule; an empty (quota) answer still falls back as before", () => {
    expect(fn).toContain('const text = typeof data?.text === "string" ? data.text.trim() : "";');
    expect(fn).toContain("return { ok: isUsableReply(text), text };");
  });
});
