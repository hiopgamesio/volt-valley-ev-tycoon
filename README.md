# Volt Valley: EV Charging Tycoon

A lightweight, no-build HTML5 tycoon prototype designed around EV charging-station management.

## Run locally

Open `index.html` in a modern browser. For a local server, run:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Game loop

- Start with $850 and two charging bays.
- Drivers arrive automatically, charge, and pay when their session finishes.
- Buy extra chargers, ultra-fast charging, solar power, backup batteries, a café, and a service crew.
- Complete milestones to unlock larger areas and cash bonuses.
- Solve live station problems before their timer expires or lose cash and reputation.
- Customer satisfaction increases reputation; waiting lines reduce it.
- Progress is saved with guarded `localStorage` calls and the game remains playable if storage is blocked.

## Controls

- Click/tap upgrade cards to build.
- Click the challenge action to solve a station issue.
- Press `Esc` or `P` to pause; press `Esc` again or use the resume button to continue.
- Touch users get the same large tap targets as mouse users.

## Performance and asset strategy

- No image files, remote fonts, third-party libraries, or audio files are required.
- The entire game world is drawn with Canvas 2D primitives, so there are no missing texture/sprite paths.
- The initial playable area is available immediately; later station visuals are drawn from the player's upgrade and level state.
- Canvas resolution is capped at 1.5x device pixel ratio to avoid wasting fill rate on high-density screens.
- The only remote script is the official Poki SDK endpoint included for platform integration. The local prototype remains playable if it is unavailable.

## Poki integration notes

The game calls `PokiSDK.init()` when available, reports `gameLoadingFinished()` after initialization, calls `gameplayStart()` on the player's first input, and calls `gameplayStop()` on pause, level completion, page hide, and interruption. `commercialBreak()` is only requested when leaving the pause screen to resume gameplay. SDK errors are non-fatal.

Before submission, test the packaged web build in Poki Inspector and verify the current SDK requirements. Poki's review also expects a final clean build and static plus animated game thumbnails; those store-page creative assets are not included in this playable prototype.

## Project files

- `index.html` – game shell and Poki SDK include
- `styles.css` – responsive UI
- `game.js` – game loop, progression, economy, events, rendering, save system, SDK events

## Current prototype validation

- JavaScript syntax check passed with Node.js.
- A runtime smoke test passed for startup, one rendered frame, charger purchase, and pause/resume flow.
- A mocked Poki SDK test verified this event order: `init` → `gameLoadingFinished` → first-input `gameplayStart` → pause `gameplayStop` → resume `commercialBreak` → `gameplayStart`.
- Portrait viewport rendering was exercised in the runtime smoke test. Final compatibility still needs real-device and Poki Inspector testing.

See [`POKI_SUBMISSION_CHECKLIST.md`](POKI_SUBMISSION_CHECKLIST.md) for implemented checks and the remaining platform-review tasks, including the static and animated store thumbnails.

## Hyper City real-estate expansion

The build dock now includes investment locations alongside charging upgrades:
- Shopping mall: high visitor footfall; rent or buy the plot.
- Business district: commuter traffic; rent or buy the plot.
- Residential avenue: recurring local demand; rent or buy the plot.

Owned locations generate recurring business income. Leased locations have a recurring operating rent; purchased plots have no rent. Acquired properties are saved with the player's local progress and appear as landmarks in the city scene. Property income is included in the income-per-minute HUD estimate.

## Hyper City update

- Open **City Map** to inspect a 3×3 district map with available, owned/leased, and future plots.
- Select a plot to view estimated daily footfall, projected cycle revenue, purchase price, and rental deposit.
- Rent or purchase the first three districts (mall, business park, residential) and place an active charging station there.
- Property income accumulates in an uncollected balance. Use **Collect Earnings** to transfer it to cash.
- Open **Analytics** for revenue history, network value, uncollected earnings, and station staffing.
- Hire a technician for the main station and every owned/leased location. Technicians automatically repair charger-fault events.
- City ownership, staffing, uncollected earnings, and revenue history are saved locally.

Future districts (airport, stadium, hotel, university, metro, waterfront) are visible as locked expansion opportunities.

## Hyper City visual update

- Owned mall, office and residential plots now render as separate animated charging outposts in the world scene.
- Each outpost shows its own building, charger, customer EV and location label.
- Hired technicians are drawn walking around their assigned remote station; the main-station technician is also animated on site.
- Unstaffed acquired outposts show a small amber staffing indicator.
- All visuals are drawn procedurally on the existing canvas; no new image, font, or network assets are required.

## Hyper City v3 (this update)

- **Visit every location**: the chip bar (⚡ Main, 🏬, 🏙️ ...) or the City Map's *Visit* button opens each of the 9 districts as its own live scene. Locked districts show their unlock level.
- **Clear missions**: the goal card lists exactly what to do (serve N drivers + the build requirement) with check marks, plus your active job and timer.
- **Bank**: borrow loans, finance plots (20% down, the bank pays the rest), and see credit score, debt and next billing. Installments are deducted automatically every 30 s; missed payments hurt credit and reputation.
- **Jobs & bosses**: 7 bosses offer timed contracts (serve cars, earn cash, reach reputation, keep the queue clear). Finishing jobs raises boss tiers, network rank and permanent fare bonuses.
- **Harder economy**: repeatable upgrades cost 30% more each purchase; locations have upkeep, rent, power bills and random city events.
- **Fast lane**: opens automatically when you own an ultra-fast unit; otherwise it is a one-tap fix.

## v4: world cities, daily rewards, Poki ads, endless play

- **Endless levels**: after the 6 scripted levels, every next level is generated (more drivers, more locations across all cities, bigger rewards). There is no final level.
- **World map**: from level 6 you can open new cities (Harbor Bay, Sunset Desert, Alpine Heights, ... then Megacity 2, 3, ...). Each city has the 9 districts, with higher land prices and bigger income. The income of every city keeps running while you are elsewhere.
- **Daily rewards**: a 7-day streak (day 3 and 7 add an income boost), plus 3 daily missions that reset each day.
- **Poki SDK ads**
  - `commercialBreak()`: only at natural pauses (after the level-up screen, after travelling to a city, resume from pause), never on load, at most once per 2.5 minutes. Gameplay is frozen and `gameplayStop/Start` are called around it.
  - `rewardedBreak()`: only from clearly labelled "WATCH AD" buttons the player taps: double daily reward, 2x income for 2 minutes, bonus cash (every 5 min), and doubling the level-up bonus. The reward is granted only if the ad was watched.
  - Without the SDK (local development) rewards are granted directly so you can test.

## v4.1: per-location HUD and saving

- The bottom "CHARGING x / y" and "drivers waiting" chips now follow the location you are visiting (its bays and cars), and switch back to the main station on return.
- Saving: autosave every 15 s, on tab hide, page close and every purchase/claim, plus a 💾 button on the left. All storage calls are wrapped in try/catch.
- Offline earnings: locations earn at quarter speed while the game is closed (up to 1 hour) and the amount waits in their "Collect" balance.
