# Imotara app 1.7.8 (build 178) — prepared 29 Nov 2026

Release branch `release/1.7.8` = main (1.7.7) + the branches below (5 Dec: + #196 share, + #229 spoken). NOT built, NOT submitted — owner decides when.

## New
- **Imotara is not a general chatbot (#214)** — one line on the first-visit welcome screen; now and then a "Why Imotara is different" tip above the message box (never on the first day, at most once a day, closable, never beside a crisis card); once, a quiet line under a calm or happy reply ("Imotara noticed how you're feeling, not just your words…"). 22 languages, same wording as the website. Counted anonymously (steps 38–40).
- **Your local time (#213)** — every reply request carries the phone's hour and minute (nothing else), so a reply never calls 3:50 at night "a quiet afternoon", and a direct "what time of day is it?" is answered correctly (server #215, already live).
- **Short replies at the start of a spoken conversation (#229)** — a mic / voice-mode / hands-free message tells the server it was spoken and which spoken message in a row it is (a typed message, or a gap over 30 minutes, starts the count again). Server switch `IMOTARA_SPOKEN_OPENING` goes on with the next web batch. Proof 5 Dec: 22 languages, 264 replies — replies 1–2 ≈ 2 sentences, no stories in replies 1–5.
- **Share Imotara (#196)** — a quiet line after ❤️ or a thank-you, plus a menu item; never near a crisis, never on the first day, at most once in 30 days, closable. No rating request on a day the share line showed. The menu item opens the share sheet on iPhone too.

## Fixed
- **Arabic, Hebrew, Urdu (#207)** — the whole screen no longer flips right-to-left while the app's own labels are English; replies and translated cards keep their own direction. Anyone flipped by an earlier version is reset on the next launch.
- **iPhone apostrophes (#204)** — "I’m lonely", "it’s too much", "I can’t go on" typed with the iPhone's curly apostrophe are now understood by every on-phone check (feelings, tone, offline replies — incl. the offline crisis reply). The crisis card already accepted both (1.7.7).
- **Gentle support card in all 22 languages (#222)** — the soft-distress card ("you don't have to carry this alone") appeared only for English and some Indian-language words; Spanish, French, German, Portuguese, Indonesian, Russian, Chinese, Japanese, Hebrew, Arabic, Urdu and Odia never showed it, and Hindi / Marathi / Gujarati / Malayalam missed everyday "lonely" / "I can't bear it" words. Same word list as the website (live 29 Nov). On-phone only — replies are unchanged; a match also keeps the invite, sign-in prompt and tip away, as for English. Checked: iPhone simulator, Spanish ⇒ Spanish card.
- **Russian false alarm (#205)** — "Я больше не могу есть, я сыт" ("I can't eat any more, I'm full") and "…не могу дождаться" ("can't wait") no longer show the serious crisis card; every real "я больше не могу" still does. Same rule as the website.
- **Arabic / Hebrew / Urdu screens (#205)** — the serious crisis card said "Emergency" in English beside 112 inside a translated card; it now uses the person's language (الطوارئ, חירום, ہنگامی سروس… — 22 languages). The first-screen greeting in a right-to-left language now lines up on the right. Checked in the iPhone simulator with on-device replies (Arabic card: title, rows and bottom line all right-to-left).
- **First screen in your language (#205)** — with a language chosen (or the phone's language), the empty chat's "Not sure where to begin?" and its six starter buttons now come in that language (22 languages); right-to-left languages line up from the right. The "Or try in your language" row of Indian languages shows only beside the English starters. No starter can set off a crisis card by itself (checked in tests).
- **Punjabi read aloud in a Punjabi voice (#205)** — a Punjabi reply written in English letters ("Tusi kalle nahi ho, main ithe haan…") was read in a Hindi voice; it now gets the Punjabi voice. Read-aloud only — which language the companion replies in is unchanged.
- **No background audio (#227, Apple review of 1.7.7, 1 Dec)** — the app no longer declares "audio" in UIBackgroundModes (it came from expo-audio's plugin, whose background playback defaults to ON) and spoken replies no longer ask to keep playing in the background; replies are read aloud while the app is open, as we told App Review. Android loses the unused FOREGROUND_SERVICE permission too. app.json listed expo-audio twice — now once. Store description (1.7.7+) no longer mentions Android (2.3.10).
- **Newest reply fully visible** — after a reply the list keeps following it while it grows, so the reply's buttons and any line under it are no longer hidden behind the suggestion chips (a finger on the list stops it at once).

## Checked before release (29 Nov)
- Each change: iPhone simulator + Android emulator (see the board rows #207, #213, #214, #204).
- Combined release branch: typecheck ✓, version sync ✓, unit tests 2,619 / 2,619 ✓ · after #222: 2,706 ✓ + versionEqualsBuild (web main still 1.7.7 — expected until web release/1.7.8 goes out).
- ▶️ Still to do before building: a combined pass on the iPhone simulator and the Android emulator (fresh install), then the owner's OK for EAS builds.

## Google Play — "What's new" (≤500 characters)

```
See what makes Imotara different from a general chatbot.

Talking instead of typing? The first replies are now short and easy to listen to.

Share Imotara with a friend from the menu.

The first screen comes in your language, and support cards appear in all 22 languages.

Replies know the time of day where you are.

Apostrophes like I’m or can’t are understood on every keyboard.

Arabic, Hebrew and Urdu: the screen stays easy to read.

The newest reply always scrolls fully into view.
```

## App Store — "What's New in This Version"

```
See what makes Imotara different from a general chatbot.

Talking instead of typing? The first replies are now short and easy to listen to.

Share Imotara with a friend from the menu.

The first screen comes in your language, and support cards appear in all 22 languages.

Replies know the time of day where you are.

Apostrophes like I’m or can’t are understood on every keyboard.

Arabic, Hebrew and Urdu: the screen stays easy to read.

The newest reply always scrolls fully into view.
```
