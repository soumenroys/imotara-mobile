// #354 (owner 28 Dec 2026): "check how it behaves when rotated".
// On iOS a React Native <Modal> without supportedOrientations is portrait-only, so opening
// any sheet/menu while the phone is sideways snapped the whole app back to upright.
// The app allows all four orientations (app.json "orientation": "default"), so every Modal
// must list landscape too. Android ignores the prop.
import * as fs from "fs";
import * as path from "path";

const SRC = path.join(__dirname, "..");

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "__tests__" || e.name === "node_modules") continue;
      out.push(...tsxFiles(p));
    } else if (e.name.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/** Opening <Modal ...> tags, skipping ones inside // or * comments. */
function modalTags(src: string): string[] {
  const tags: string[] = [];
  const re = /<Modal\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const lineStart = src.lastIndexOf("\n", m.index) + 1;
    const before = src.slice(lineStart, m.index);
    if (before.includes("//") || before.trim().startsWith("*") || before.includes("/*")) continue;
    let depth = 0;
    let k = m.index;
    for (; k < src.length; k++) {
      const c = src[k];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0 && src[k - 1] !== "=") break;
    }
    tags.push(src.slice(m.index, k + 1));
  }
  return tags;
}

describe("#354 every Modal can be opened sideways", () => {
  it("app allows rotation", () => {
    const app = JSON.parse(fs.readFileSync(path.join(SRC, "..", "app.json"), "utf8"));
    expect(app.expo.orientation).toBe("default");
  });

  it("every <Modal> lists portrait and landscape", () => {
    const missing: string[] = [];
    let count = 0;
    for (const f of tsxFiles(SRC)) {
      for (const tag of modalTags(fs.readFileSync(f, "utf8"))) {
        count++;
        if (!/supportedOrientations=\{\[\s*"portrait",\s*"landscape"\s*\]\}/.test(tag)) {
          missing.push(`${path.relative(SRC, f)}: ${tag.slice(0, 60)}`);
        }
      }
    }
    expect(count).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it("chat ⋯ menu keeps clear of side insets (iPhone Duo clock strip)", () => {
    const chat = fs.readFileSync(path.join(SRC, "screens", "ChatScreen.tsx"), "utf8");
    expect(chat).toMatch(/marginRight: 12 \+ insets\.right/);
  });
});
