# Imotara app 1.7.7 (build 177) — 29 Nov 2026

(1.7.5 / 175 and 1.7.6 / 176 were internal TestFlight builds only, never released — superseded by this one.)

## New
- **Which language will you speak?** — asked once, the first time the mic is used with no language chosen (the first spoken sentence was mis-heard on 'Auto'). 22 languages + 'Mixed / not sure'; becomes the person's language.
- **Long-press on a capsule** opens the same menu as its ⋮ (mood chips, greetings, mood glimpse, banners) — the Undo strip excluded.
- **Phones stay upright**; tablets and an opened foldable turn freely. Wide screens (Android tablets, opened foldables) get the centred chat column like the iPad.
- **Cleaner message box (owner, 29 Nov)** — typing mode: the 🎤 sits inside the text box (speak, then edit) and ONE round button sits beside it: a waveform (switch to talking out loud) while the box is empty, a send arrow once there is text. Voice mode: ⌨ · big mic · 🔊 in one row. No extra lines under the box.
- **Voice first (#185)** — the message box opens in voice mode where the microphone can work: a big "Tap to talk", "Type instead" and a speaker on/off, in 22 languages. Nothing records until the tap; speaking sends; replies are read aloud unless the speaker is off. Typing stays the default for Punjabi and Odia and when online transcription is off. Hands-free, Confirm-before-sending and every voice setting keep priority.
- **One gentle question (#191)** — once per device, after a goodbye or the 4th message: "what would make Imotara more useful for you?" — one tap, counted anonymously.

## Fixed
- **Landscape on Dynamic Island iPhones (iPad too)** — content no longer slides under the island.
- **Crisis card with iPhone apostrophes** — "I don’t want to live anymore" typed with the iPhone's curly apostrophe (Smart Punctuation, on by default) showed no crisis card. Every crisis check now accepts every apostrophe form.
- **Goodbye replies (#199)** — a goodbye reply sent as one piece is read once (no second request).
- **Right-to-left screens** — in Arabic, Hebrew and Urdu the crisis card, check-in invite, update notice, voice panel and the new question show their buttons in the right order.
- **"Voice not available" notice** — automatic reading tells it once per language per session, not after every reply.

## Checked before release (28–29 Nov)
- iPhone simulator, fresh install: voice mode in all 22 languages — 15 spoken by a test voice and transcribed, sent and read aloud; Punjabi/Odia open in typing; owner listened: all sounded right.
- Android emulator: voice panel, typing switch, goodbye, exit question, read-aloud in English + 10 Indian languages (emulator microphone gives empty audio for the live 1.7.4 too — real-phone check in the internal build).
- Unit tests: 2,574.

## Google Play — "What's new" (≤500 characters, 370)

```
Talk instead of typing: tap the big mic and speak, and replies are read aloud (switch the speaker off anytime). The first time, choose the language you'll speak.

Saying goodbye now gets a warm send-off.

The crisis card appears however you type it, in all 22 languages.

Hold any card to see its options. Tablets and foldables get a cleaner layout; phones stay upright.
```

## App Store — "What's New in This Version" (iPhone users come from 1.7.3, so 1.7.4's points are in too)

```
Talk instead of typing: tap the big mic and speak, and replies are read aloud (switch the speaker off anytime). The first time, choose the language you'll speak.

Saying goodbye now gets a warm send-off.

The crisis card appears however you type it, in all 22 languages, and even offline replies point you to a helpline in your country.

Hold any card to see its options. Tablets and foldables get a cleaner layout; phones stay upright.

Replies always finish their last sentence, and a payment that is still completing is no longer shown as a failure.
```
