/**
 * 🔴 OWNER 21 Dec 2026: users see Imotara only. No outside company we use behind
 * the scenes is named anywhere a user can read, unless a law or a store rule
 * requires it. Allowed: Apple, Google Play, the sign-in buttons the person
 * picks, PayPal (a companion's own payout account). Mirrors the web test of
 * the same name. Comments and code identifiers are not read by users.
 */
import fs from "fs";
import path from "path";

const VENDORS =
    /\b(Supabase|Azure|Cloud Translation|Google Translate|MyMemory|Razorpay|RazorpayX|Resend|Hostinger|Vercel|Expo|100ms|Sarvam|OpenAI|Gemini|GPT|Bolna|Zadarma)\b/;

const ROOT = path.resolve(__dirname, "..");

function walk(dir: string, out: string[] = []): string[] {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
            if (/__tests__|admin/.test(p)) continue;
            walk(p, out);
        } else if (/\.tsx?$/.test(e.name)) out.push(p);
    }
    return out;
}

function stripComments(s: string): string {
    return s
        .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/([^:"'`])\/\/.*$/gm, "$1");
}

function readableBits(src: string): string[] {
    const s = stripComments(src);
    const bits: string[] = [];
    for (const m of s.matchAll(/>([^<>{}]+)</g)) bits.push(m[1]);
    for (const m of s.matchAll(/"([^"\n]*\s[^"\n]*)"/g)) bits.push(m[1]);
    for (const m of s.matchAll(/`([^`\n]*\s[^`\n]*)`/g)) bits.push(m[1]);
    return bits.filter((b) => !/console\.|throw |Error\(|[;{}]|=>|\bfunction\b|\brequire\(/.test(b));
}

describe("no back-end company name where users read (owner 21 Dec 2026)", () => {
    const files = ["screens", "components", "data"].flatMap((d) => walk(path.join(ROOT, d)));
    for (const f of files) {
        const rel = path.relative(ROOT, f);
        it(rel, () => {
            const hits = readableBits(fs.readFileSync(f, "utf8")).filter((b) => VENDORS.test(b));
            expect(hits).toEqual([]);
        });
    }
});
