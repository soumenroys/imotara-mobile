# Imotara app 1.7.9 (build 179) — prepared 19 Dec 2026

Release branch `release/1.7.9` = main (1.7.8) + feat/phone-capsules-ag (incl. #261 Connect) + fix/false-offline-235 + feat/voice-fast-A (Option A; the streaming experiment is reverted inside it) + #254 + #185 sync. NOT built, NOT submitted — owner decides when.

## New
- **A quieter chat (phones A–G, owner 18 Dec)** — at most one card in the chat; the rest wait behind a 🔔 with a solid sheet; none on day one; Urdu/Arabic/Hebrew read right-to-left in the sheet.
- **Chat box in 22 languages** — the hint, the first-time example, "Recording…" / voice-to-text and the screen-reader label come in the person's language, and the hint says you can type OR speak. The top line "A calm space to talk about your feelings." is in 22 languages; the old "Just talk" line is gone.
- **The warm "you" in every language with levels (owner 19 Dec)** — screen text, the crisis card, offline crisis lines and offline replies start with the same form the replies use (Bengali তুমি, Hindi तुम, Odia ତୁମେ, Urdu تم, Marathi तुम्ही … German du, French vous, Russian вы, Chinese 您). Odia offline replies: grammar fixed.
- **Voice starts sooner (Option A, owner 13 Dec)** — a spoken reply starts at the first finished sentence (simulator: first sound 6.1 s → 3.4 s); speed comes from the voice service, not a device stretch (no metallic sound).
- **Connect (#261)** — earnings shown as credited; translation time counted as on the website.

## Fixed
- **"Offline" on a working network (#235)** — a failed reachability check no longer locks the app offline; every request still tries the network.
- **Spanish, French, Portuguese, Indonesian, German on Auto (#254)** — typed messages got English replies and an English voice; now the reply and the voice follow the language written (English stays English). Same detector as the website.
- **iPad: the keyboard covered the message box** (since April, live in 1.7.8) — the chat now lifts above the docked keyboard in every rotation; a floating keyboard or a hardware keyboard leaves it alone (the April App Store fix stays).

## Checked before release (19 Dec)
- typecheck ✓ · version sync 1.7.9 / 179 / 179 ✓ · unit tests 3,214 / 3,214 ✓
- Tablets in all 4 rotations (owner 19 Dec): iPad Pro 11 simulator, Android Pixel Tablet + Nexus 9 emulators — welcome, chat, keyboard, tabs, bn/ar/ml ✓. Phones stay upright by design (29 Nov). Android phone 22 languages chat + 🔔 ✓
- ▶️ Before building: iPhone simulator + Android emulator pass (fresh install, silent), #238 ₹0 first-purchase check, then the owner's OK for EAS builds (iOS needs a new distribution certificate — #262).

## Google Play — "What's new" (≤500 characters)

```
A calmer chat: one card at a time, the rest behind the bell.

The message box speaks your language and says you can type or speak.

Spoken replies start sooner.

Fixed: "offline" could appear on a working connection.

Fixed: Spanish, French, Portuguese, Indonesian and German now get replies in the same language.

Warmer, more natural wording across languages.
```

## App Store — "What's New in This Version"

```
A calmer chat: one card at a time, the rest behind the bell.

The message box speaks your language and says you can type or speak.

Spoken replies start sooner.

Fixed: "offline" could appear on a working connection.

Fixed: Spanish, French, Portuguese, Indonesian and German now get replies in the same language.

Warmer, more natural wording across languages.
```
