// src/lib/orientationRule.ts — pure (no native imports), so tests can ask it directly.
// 🔑 Owner, 29 Nov 2026: phones stay upright (landscape left only a thin strip for messages); tablets and an
// opened foldable turn freely. "Phone" = the screen's SHORTER side under 600 (Android's own phone/tablet line;
// a folded foldable's cover screen counts as a phone, the opened inner screen as a tablet).
export const PHONE_MAX_SHORT_SIDE = 600;
export function isPhoneSized(width: number, height: number): boolean {
    return Math.min(width, height) < PHONE_MAX_SHORT_SIDE;
}
