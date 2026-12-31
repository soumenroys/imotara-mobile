// #366 (owner 31 Dec 2026): "in light mode, when a menu item is highlighted the
// text inside often can't be read — check light AND dark."
//
// The active ☰ row, Sign in / Upgrade / Close and many labels are drawn in
// colors.primary, and pills, language chips and buttons put text ON a
// colors.primary fill. The bright accents were chosen for the dark screen; as
// text on the light screen they measured 2.0–4.3:1. This reads the real
// palette for every accent in both themes.

import { DARK, LIGHT } from "../theme/colors";
import {
  ACCENT_COLORS,
  ACCENT_COLORS_LIGHT,
  accentFor,
  contrastRatio,
  onPrimaryFor,
  type Accent,
} from "../theme/ThemeContext";

const ACCENTS = Object.keys(ACCENT_COLORS) as Accent[];

// colour over a background (alpha blend), as the screen shows it
function flat(c: string, under: string): string {
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) return c;
  const p = m[1].split(",").map((x) => parseFloat(x.trim()));
  const a = p.length > 3 ? p[3] : 1;
  const u = /rgba?\(([^)]+)\)/.exec(under)![1].split(",").map((x) => parseFloat(x.trim()));
  const mix = (i: number) => Math.round(p[i] * a + u[i] * (1 - a));
  return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
}

describe("#366 accent colours are readable in light and dark", () => {
  it("every accent has a light shade", () => {
    expect(Object.keys(ACCENT_COLORS_LIGHT).sort()).toEqual([...ACCENTS].sort());
  });

  for (const mode of ["light", "dark"] as const) {
    const pal = mode === "light" ? LIGHT : DARK;
    const surfaces = {
      background: pal.background,
      surface: flat(pal.surface, pal.background),
      surfaceSoft: flat(pal.surfaceSoft, pal.background),
    };
    for (const accent of ACCENTS) {
      const primary = accentFor(accent, mode);

      it(`${mode} · ${accent}: accent as TEXT on every surface ≥ 4.5`, () => {
        for (const [name, bg] of Object.entries(surfaces)) {
          const r = contrastRatio(primary, bg);
          if (r < 4.5) throw new Error(`${mode}/${accent} on ${name}: ${r.toFixed(2)}`);
        }
      });

      it(`${mode} · ${accent}: text ON the accent fill ≥ 4.5`, () => {
        expect(contrastRatio(onPrimaryFor(primary), primary)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("light active ☰ row (accent text on its faint tint) ≥ 4.5 for every accent", () => {
    for (const accent of ACCENTS) {
      const row = flat("rgba(0, 0, 0, 0.05)", LIGHT.background);
      expect(contrastRatio(accentFor(accent, "light"), row)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("dark mode keeps the exact bright accents (no change on the dark screen)", () => {
    expect(accentFor("twilight", "dark")).toBe("rgba(56, 189, 248, 1)");
    expect(DARK.primary).toBe("rgba(56, 189, 248, 1)");
  });

  it("palette defaults carry onPrimary", () => {
    expect(DARK.onPrimary).toBe("#0b0b10");
    expect(LIGHT.onPrimary).toBe("#ffffff");
  });
});
