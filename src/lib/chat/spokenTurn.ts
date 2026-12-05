// src/lib/chat/spokenTurn.ts
//
// #229 (owner, 5 Dec 2026): early in a SPOKEN conversation the reply should be
// short, like a person talking, and grow longer only after ~5 exchanges. The
// server cannot hear whether a message was spoken and sees only the last 10
// messages, so the app tells it: `spoken: true` and `spokenTurn` = spoken
// messages in a row in this conversation, this one included.
//
// A typed message, or a pause longer than SPOKEN_GAP_MS, starts the count over
// (a new spoken conversation). Nothing is stored: restarting the app also
// starts over, which is the start of a new conversation anyway.
// Typed messages send NOTHING new — the server then replies exactly as before.

export type SpokenState = { count: number; lastAt: number };

/** A pause this long ends a spoken conversation. */
export const SPOKEN_GAP_MS = 30 * 60 * 1000;

export function nextSpokenState(
  prev: SpokenState | null,
  spoken: boolean,
  now: number,
  gapMs: number = SPOKEN_GAP_MS,
): SpokenState {
  if (!spoken) return { count: 0, lastAt: now };
  const continues = !!prev && prev.count > 0 && now - prev.lastAt <= gapMs && now >= prev.lastAt;
  return { count: continues ? prev!.count + 1 : 1, lastAt: now };
}

/** The request fields for this message: only for a spoken one. */
export function spokenFields(state: SpokenState, spoken: boolean): { spoken?: true; spokenTurn?: number } {
  return spoken && state.count > 0 ? { spoken: true, spokenTurn: state.count } : {};
}
