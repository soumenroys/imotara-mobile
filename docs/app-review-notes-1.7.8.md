# App Review notes — Imotara 1.7.8 (iOS)

Paste the block below into **App Store Connect → App Review Information → Notes** at the 1.7.8 submission.
The demo sign-in lives in its own fields there — never put it in this file.
Background for the payments wording: `docs/app-review-notes.md` (Connect, Guideline 3.1.3(d)).
Approved by the owner 5 Dec 2026. Paths checked in the 1.7.8 code: Show Connect = Settings → Advanced (off by default);
Hands-free = Settings → Experience → Voice input → 'Hands-free conversation' (seen on the iPhone simulator 5 Dec); leaving the app pauses hands-free; cloud backup off by default.

```
Imotara 1.7.8 — notes for App Review

1. Background audio (1.7.7 review, Guideline 2.5.4)
Fixed. 1.7.8 no longer declares "audio" in UIBackgroundModes. Spoken replies play only while the app is open; leaving the app stops playback and pauses hands-free listening. There is no background playback.

2. How to try voice
- Voice: in Chat, tap the microphone, speak, and tap it again to send. Each reply has a speaker button to hear it read aloud.
- Hands-free: Settings → Experience → Voice input → Hands-free conversation. After each reply the app listens for the next message, and it sends only when it actually heard speech. Tap the microphone to stop.
- New in 1.7.8: when someone talks instead of typing, the first replies are short, so they are easy to listen to.

3. What else is new in 1.7.8
- A short explanation of how Imotara differs from a general chatbot (welcome screen and an occasional tip).
- "Share Imotara" in the menu, plus an occasional, closable suggestion to share it. It is never shown near a support or crisis card.
- Replies know the person's local time of day.
- The first screen and the support cards come in the person's language (22 languages).
- Fixes for Arabic, Hebrew and Urdu layout, and for curly apostrophes typed on iPhone.

4. Payments
Subscriptions (Plus Monthly, Plus Annual) and credit packs use In-App Purchase (StoreKit). Imotara Connect (realtime one-to-one sessions with a named human companion, Guideline 3.1.3(d)) is hidden by default. To see it: Settings → Advanced → Show Connect.

5. Safety and data
- If a message suggests distress, the app shows a support card with helpline numbers for the person's country, in their language. It is informational and never replaces emergency services.
- Chat history stays on the device by default. Cloud backup is off unless the person turns it on.
- The app works without signing in. Sign in with Apple is offered alongside Google.
```
