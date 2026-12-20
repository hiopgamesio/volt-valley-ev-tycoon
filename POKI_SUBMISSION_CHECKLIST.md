# Poki submission checklist

This is a development checklist, not a claim of Poki approval. Final acceptance is determined by Poki's review and Inspector tests.

## Implemented in this prototype

- HTML5 build with responsive full-viewport rendering for desktop and portrait mobile layouts.
- No third-party game engine, runtime library, remote font, image CDN, or audio download.
- Procedural Canvas 2D art; no image or sprite URLs can 404.
- Official Poki SDK script only; game initialization failure does not prevent local play.
- `gameLoadingFinished()` after initialization.
- `gameplayStart()` on the first player input, then on return to gameplay.
- `gameplayStop()` on pause and level completion; calls are guarded to prevent duplicate stop/start events.
- `commercialBreak()` only at natural breaks (resume, level-up continue, city travel), rate-limited; `rewardedBreak()` only from player-tapped buttons.
- No third-party ad network, ad-block detection, IAP, paid currency, or outbound link.
- One in-game currency: cash.
- `localStorage` reads, writes, and deletes are wrapped in `try/catch`.
- Keyboard pause/resume (`Esc` or `P`), touch/mouse build actions, and page-scroll suppression.
- Small, self-contained source payload; no large asset bundles.

## Required before a real submission

- Run the ZIP/web build through Poki Inspector and resolve every reported issue.
- Test on actual desktop, tablet, and mobile devices, including a low-end device and a restricted-storage/incognito session.
- Verify the embedded game frame does not scroll the Poki page and that the game fills the provided canvas cleanly.
- Create the static store thumbnail: full-bleed square, at least 628 × 628 px, no border/padding, and no text.
- Before global release, provide the animated thumbnail video: square 1080 × 1080 px or higher, 50 fps or higher, 4–6 seconds, muted MP4, with 2–3 short gameplay scenes.
- Upload a clean release build, then request Poki review/playtesting. Poki's QA and release decision cannot be completed from this local project.

## Official documentation

- Requirements: https://developers.poki.com/guide/requirements-quality
- HTML5 SDK: https://developers.poki.com/guide/sdk-html5
- Thumbnail specifications: https://developers.poki.com/guide/game-thumbnail
- Animated thumbnail specifications: https://developers.poki.com/guide/your-game-page
