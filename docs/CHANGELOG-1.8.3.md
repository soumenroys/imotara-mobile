# Imotara app 1.8.3 (build 183) — built 02 Jan 2027

1.8.3 = 1.8.2 (never released; notes below) + the #372 fixes from TestFlight 1.8.2.
Owner 02 Jan 2027: version and build numbers must match (1.8.3 ↔ 183) on Android, Apple and web,
so the store release is 1.8.3 / 183 (1.8.2 / 182 was replaced before Apple review).

## Fixed in 1.8.3 (#372, owner's TestFlight tests 01–02 Jan 2027)
- iPhone: menus (☰, ⋯, language list), History and the swipe-in Plan panel no longer freeze the app;
  "View plans" opens Tokens inside the panel; closing a screen no longer ends the store connection.
- Both swipe panels (Plan & Support, Your Companion) and the chat ⋯ menu follow the person's language
  (22 languages); the "65+" age button reads correctly.
- A calm status line wherever Imotara loads or works (#371, 22 languages).

---

## From 1.8.2 (build 182, not released)

Release = 1.8.1 + everything sent over the air since 25 Dec + #361 tokens groundwork (hidden).
Owner 01 Jan 2027: "first test web, Android, iOS, TV thoroughly … then we go for the next step";
after the pre-build test (no regression, 12 live replies) owner said "Ok" to build + submit 1.8.2.

## New
- **Your stars (#334)** inside the app (phones ✨ Stars, TV tab), voice questions, answers read aloud.
- **Yoga & mudras (#358)** — free, voice guided; ☰ row on phones, Yoga tab on TV.
- **Stories (#360/#364)** — story library in the app (TV tab), in the app's language.
- **Menus = the website (#354/#364/#368)** — phones: top bar ☰ · Chat | Stars · account; ☰ has the
  language row and Explore tiles; TV ••• opens the same menu; language names in their own script.
- **22 languages** for Settings, History and Trends (#364); one language everywhere (#362).
- **Light/dark** on Stars, Yoga, Stories and TV pages (#366/#368).
- **Next step** under the newest reply (#335).
- **Crisis & safety protocol** row in ☰ (22 languages, #344 ③).

## Safety (Washington ESHB 2225, from 1 Jan 2027)
- Quiet line 'Just so you know: Imotara isn't a person…' at the start of the current visit (#344/#370).
- Eating-disorder risk joins the crisis card (#344 ④); more everyday crisis phrasings in 19+ languages
  and Latin-letter Banglish/Hinglish (same as web).
- Under 18: no daily reminder, no 'we miss you', no check-in invite (#344 ⑤).

## Fixed
- Everyday messages were refused by the phone's word check (#296 — only sexual material refused now).
- A new guest's first reply no longer vanishes when sign-up finishes (#336).
- Voice / hands-free conversation stops when the person says so (#334).
- Connect: booking times show the time zone; family ring app-wide; small call fixes (#331/#332).

## Hidden until the tokens switch is on (#361)
- Tokens screen (Google Play / App Store packs tokens_v2_100/250/600/1800), chat token line/card,
  ☰ Tokens row, family packs — shown only while IMOTARA_TOKENS=on, or for internal accounts
  (App Review demo) while IMOTARA_TOKENS=internal. Normal users: nothing changes.
- One ID per message; iPhone purchases carry the account id (appAccountToken); TV page viewer only
  opens crisis-protocol / privacy / terms; privacy manifest declares purchase history.

## Under the hood
- Build carries update channel `production` (eas.json) — check `eas build:view` shows it.
- runtimeVersion = appVersion ⇒ 1.8.1 OTA updates do not reach 1.8.2 and vice versa.
- iOS built with temporary profile productionIosLocal (local credentials), eas.json restored.

## App Store — "What's New in This Version"

```
New in Imotara:

• Your stars — ask by voice and hear the answer, right inside the app.
• Yoga & mudras — free, voice-guided sessions.
• Stories — short stories for how you feel, in your language.
• A simpler menu, the same as on the website, with your language at the top.
• Settings, History and Trends now in all 22 languages.
• Light and dark mode on every page.
• A suggested next step under the newest reply.
• A Crisis & safety page in the menu, and the crisis card now understands more everyday ways of saying things.

Fixed: some everyday messages got a refusal instead of a reply; a new guest's first reply could disappear.

Small fixes and improvements.
```

## Google Play — "What's new" (max 500 characters)

```
• Your stars — ask by voice, hear the answer
• Yoga & mudras — free, voice guided
• Stories for how you feel, in your language
• Simpler menu, same as the website, language at the top
• Settings, History, Trends in 22 languages
• Light and dark mode everywhere
• On TV: Stars, Yoga and Stories tabs and the new menu
• Crisis & safety page; crisis card understands more everyday phrases
Fixed: some everyday messages were refused; a new guest's first reply could vanish.
```
