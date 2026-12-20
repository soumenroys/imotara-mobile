// #290 (owner 20 Dec 2026): the TV's forest spirit moves its mouth with Imotara's voice.
// The reply player (TV only) reports how loud the voice is right now; the spirit listens here.
// Numbers only — never words or audio kept.

type Listener = (level: number) => void;
const listeners = new Set<Listener>();

export function emitTalkLevel(level: number): void {
    for (const l of listeners) l(level);
}

export function onTalkLevel(l: Listener): () => void {
    listeners.add(l);
    return () => { listeners.delete(l); };
}

/** Root-mean-square loudness (0…1) of one block of samples in −1…1. */
export function rmsOf(frames: ArrayLike<number>): number {
    const n = frames.length;
    if (!n) return 0;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += frames[i] * frames[i];
    return Math.sqrt(sum / n);
}

export type Mouth = 0 | 1 | 2;

/**
 * Loudness ⇒ mouth (0 closed · 1 half · 2 open), measured against the loudest recent moment so
 * a quiet voice and a loud voice both move the mouth. `peak` is carried between calls.
 */
export function mouthFromLevel(level: number, peak: number): { mouth: Mouth; peak: number } {
    const p = Math.max(level, peak * 0.97, 0.05);
    if (level < 0.015) return { mouth: 0, peak: p };
    const r = level / p;
    return { mouth: r > 0.55 ? 2 : r > 0.2 ? 1 : 0, peak: p };
}

/** Rhythm used when no loudness arrives (device voice): looks like speech, closes now and then. */
export const TALK_RHYTHM: readonly Mouth[] = [1, 2, 1, 2, 2, 1, 0, 1, 2, 1, 0, 0, 1, 2, 2, 1, 0];
