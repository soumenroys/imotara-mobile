# Imotara app 1.8.0 (build 180) — prepared 20 Dec 2026

Release = 1.7.9 (live) + feat/tv-android (#287, #290) + #238 Android email sheet fix + sign-in → chat
(owner 20 Dec). Web 1.8.0 = reply finish (#295, live 20 Dec) + sign-in → chat (held for one push with
this release). NOT built, NOT submitted until the owner's OK for each step.

## New
- **Imotara on Android TV / Google TV (#290)** — its own TV screen, chosen by the owner:
  - **B (default):** the chat on the left, a calm night picture on the right, a big Talk circle.
    Focus starts on Talk, so the first OK press means "talk".
  - **C (second mode, Settings → TV screen):** voice first. A full-screen picture with the latest
    reply large in the middle; ◀ shows the whole chat.
  - **Talking with the remote:** "One moment…" while the mic opens, then "Speak now", then "Keep
    talking… OK when done". Pauses don't cut you off. A USB webcam or USB mic is used when plugged
    in, otherwise the remote's mic. No camera, or a mic that gives no sound, is detected and
    explained. Your round self-view appears beside the Talk circle when a camera is plugged in.
  - **Sign in with your phone (QR)**, plus every phone way (email, code). After signing in, the
    TV goes back to the chat.
  - The forest spirit talks in the Talk circle. After 2 quiet minutes the screen is fresh again,
    and the chat stays in History.
  - Kept from the phone (owner: critical): "why Imotara is different" and the automatic update.
  - 22 languages on the TV; Urdu in Nastaliq.
  - Checked at 720p, 1080p, 4K (runs at 1080p), 16:10, 4:3, 21:9 and large text.

## Fixed / improved (phones too)
- **Signing in from Settings goes to the chat** (owner 20 Dec), the same as the TV and the website.
- **Android: the email sign-in sheet no longer bounces** (#238, found on live 1.7.9).
- **Crisis numbers before the server answers** use the device time zone first (a Bengali phone in
  London ⇒ UK numbers; a Kolkata TV set to US English ⇒ India numbers).
- Phones otherwise unchanged: every TV part is TV-only (`Platform.isTV`); the camera module is
  Android-only and never loaded on an iPhone (launch-crash guard, e1b5ea1).

## Checked before release
- typecheck ✓ · version sync 1.8.0 / 180 / 180 ✓ · unit tests (see release run) ✓
- Owner's TV (Haier Android TV, Android 11, 0.9 GB): talk by remote + USB webcam, camera re-plug,
  sign-in by QR, ••• → Sign in focus, back to chat after sign-in ✓
- ▶️ Before building: iPhone simulator + Android phone emulator (fresh install, silent), then the
  owner's OK for EAS builds; Play Console: add the Android TV form factor + TV screenshots/banner.

## Google Play — "What's new" (≤500 characters)

```
Imotara now runs on Android TV and Google TV: talk with your remote's mic or a USB webcam, see the chat beside a calm picture, or switch to a voice-first screen.

Sign in on the TV with your phone by scanning a QR code.

After signing in from Settings you go straight back to the chat.

Fixed: the email sign-in sheet on Android could bounce.
```

## App Store — "What's New in This Version"

```
After signing in from Settings you go straight back to the chat.

Crisis numbers now match where you are from the first moment.

Small fixes and improvements.
```
