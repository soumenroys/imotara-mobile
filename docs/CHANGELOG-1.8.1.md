# Imotara app 1.8.1 (build 181) — prepared 21 Dec 2026

Release = 1.8.0 + the block-list fix (#296) + everything built for the app 21–25 Dec:
Connect calls inside the app (#281) + session notes (#282), Family (#309), doctors + real name (#310/#330),
TV fixes (#290/#325), check-in topic line (#299), rating-ask count (#300), small fixes (#267/#305).
Owner 25 Dec 01:2x: "test everything thoroughly, then build and publish if you can".
iOS 1.8.0 is live ⇒ iOS 1.8.1 goes now. Android 1.8.0 (+ first TV release) is still in Play review
(since 21 Dec) ⇒ Android 1.8.1 waits: sending it now would replace 1.8.0 and restart that review.

## New (inside Connect — Connect stays off until 'Show Connect' is switched on in Settings)
- **Audio and video calls inside the app (#281)** — the call screen opens inside Imotara (fallback:
  the phone's browser). Price per minute shown before you start; the screen stays on during a session.
- **Session notes (#282)** — optional summary after a chat/audio/video session, kept in the app only.
- **Family (#309)** — Connect → Family: add a family member by code or email, they Accept; shared
  balance; family calls ring every device. iPhone: money is added from another device.
- **Doctors (#310) + real name (#330)** — only where the website's switches allow (doctor country
  rules; not shown in the US/Canada). General health talk only. Companions and doctors register with
  the full name on their ID; people see only the chosen name.
- Android / TV: hardware Back works in the doctor/companion profile and the sign-up steps.

## Also
- The check-in invite names what you talked about ("About: …", #299).
- No back-end company named where people read (Connect payment text, Plus list, voice tip).

## Fixed
- **Everyday messages were refused (#296).** The phone's word check refused harmless sentences
  ("I feel so poor", "usne mujhe chod diya", "বালিশে মুখ গুঁজে কাঁদছি", swearing, body words) with
  the "can't help with that" message. Now only requests for sexual material, and anything sexual
  about children, are refused; everything else gets a normal reply (safety and crisis rules
  unchanged). Same list as the website (live 21 Dec, 632a0e8f). Refusals are counted anonymously
  (funnel step 47, no words kept).

## Under the hood
- **Our own phones are not counted (#297, owner 21 Dec):** while one of the 12 internal accounts
  (team + family, flagged on our server as `app_metadata.imotara_internal`) is signed in, the phone's
  anonymous visit tally sends nothing — the same rule as the website (live 21 Dec, ec06bb41).
  No analytics SDK is added (owner 21 Dec: no Google Analytics / Firebase in the app).
- **Over-the-air updates switched on:** builds now carry the update channel `production`
  (eas.json). Builds up to 1.8.0 had none, so no fix could reach phones without a store version.
  From 1.8.1, JavaScript-only fixes can be sent to 1.8.1 phones by `eas update --branch production`
  (owner OK each time). If the iOS build is made locally with a temporary profile, that profile
  needs `"channel": "production"` too — check `eas build:list` shows channel=production.

## App Store — "What's New in This Version"

```
Imotara Connect (switch on "Show Connect" in Settings) now has audio and video calls inside the app, optional session notes after a session, and a Family space to talk with your family members using a shared balance.

The check-in invite now names what you talked about.

Fixed: some everyday messages got a refusal instead of a reply.

Small fixes and improvements.
```

## Google Play — "What's new" (later, when Play has approved 1.8.0)
Same text as the App Store, plus: "On TV, the Back button now works in Connect."

## Release steps (iOS now; Android after Play approves 1.8.0)
1. Web: version 1.8.1 (build 181) + Vercel env, one push (owner OK).
2. EAS build iOS + Android production; check channel=production on both.
3. Submit to both stores (Play: phones + TV), auto-release.
4. When live: IMOTARA_LATEST_APP_VERSION_IOS/_ANDROID = 1.8.1.
