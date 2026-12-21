# Imotara app 1.8.1 (build 181) — prepared 21 Dec 2026

Release = 1.8.0 + the block-list fix (#296). Owner 21 Dec: send 1.8.1 as soon as 1.8.0 is approved.
NOT built, NOT submitted until 1.8.0 is live on both stores.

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

## Store "What's new" text (all stores)
Small fixes: some everyday messages got a refusal instead of a reply — now fixed.

## Release steps (after 1.8.0 is LIVE on both stores)
1. Web: version 1.8.1 (build 181) + Vercel env, one push (owner OK).
2. EAS build iOS + Android production; check channel=production on both.
3. Submit to both stores (Play: phones + TV), auto-release.
4. When live: IMOTARA_LATEST_APP_VERSION_IOS/_ANDROID = 1.8.1.
