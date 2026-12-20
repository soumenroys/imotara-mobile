// 🔴 20 Dec 2026 phone check: expo-camera is excluded from iOS autolinking (TV webcam only), but a
// top-level `import … from "expo-camera"` crashed the iPhone app at launch ("Cannot find native
// module 'ExpoCamera'"). Every module excluded on iOS may only be required behind Platform.OS === "android".
import fs from "fs";
import path from "path";

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "../../package.json"), "utf8"));
const iosExcluded: string[] = pkg?.expo?.autolinking?.ios?.exclude ?? [];

function walk(dir: string, out: string[] = []): string[] {
    for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (f === "__tests__" || f === "node_modules") continue;
        if (fs.statSync(p).isDirectory()) walk(p, out);
        else if (/\.(ts|tsx)$/.test(f)) out.push(p);
    }
    return out;
}
const files = [...walk(path.join(__dirname, "..")), path.join(__dirname, "../../App.tsx")];

describe("iOS never loads a native module that is linked on Android only", () => {
    it("expo-camera is one of them (TV webcam)", () => {
        expect(iosExcluded).toContain("expo-camera");
    });
    it.each(iosExcluded)("%s: no top-level import anywhere; require only behind Platform.OS === \"android\"", (mod) => {
        for (const f of files) {
            const src = fs.readFileSync(f, "utf8");
            const valueImport = new RegExp(`^import\\s+(?!type\\b)[^;]*from\\s+["']${mod}["']`, "m");
            expect({ f, bad: valueImport.test(src) }).toEqual({ f, bad: false });
            const req = src.indexOf(`require("${mod}")`);
            if (req >= 0) expect(src.slice(Math.max(0, req - 120), req)).toMatch(/Platform\.OS === "android"/);
        }
    });
});
