# Archive · Demand-informed inventory acquisition (demo)

A demo of a possible Archive growth-manager feature: a demand-informed inventory
acquisition agent. It finds demand that resale sites can’t meet, investigates it, proposes
a trade-in campaign to past buyers, and measures whether the campaign paid for itself.
All brands are fictional and every number is synthetic.
The app is labeled **Demo · Synthetic data** on every screen.

It is a static single-page app built with React, TypeScript and Vite. It has no server,
credentials, tracking, remote fonts, model calls or personal data.

## Commands

| Task | Command |
| --- | --- |
| Clean install | `npm ci` |
| Local run (dev server) | `npm run dev`, then open the printed URL |
| Unit tests | `npm test` |
| Production build | `npm run build` (output in `dist/`) |
| Preview the build | `npm run preview` |
| Preview the build under a nested path | `npm run preview:nested`, then open <http://localhost:4321/org/archive-alder-ridge/> |
| Browser tests (needs a build first) | `npx playwright install chromium` once, then `npm run test:e2e` |
| Everything | `npm run test:all` |

Browser tests run against the **production build served from a nested subpath**
(`/org/archive-alder-ridge/`) at 1280 × 720 and 390 × 844. They fail on any console error,
page error or missing asset (HTTP ≥ 400).

## Presenter walkthrough (about four minutes, no typing needed)

| Click | What the audience sees |
| --- | --- |
| Open the app | A short framing dialog: what this demo is, why this feature, and the three assumptions it rests on. **Start the demo**. |
| (dashboard) | **Growth agent / Demand-informed inventory acquisition.** The agent’s summary recommends one opportunity, and a ranked list shows five. Each row has demand signal and trend, units listed, owners to activate, estimated cost and net benefit, and confidence. |
| **Open investigation** | Three checks appear in under two seconds. (1) Demand vs. supply, as weekly charts with a 6-week projection, the unmet-demand estimate and timing. (2) Inspection rejections: cosmetic vs. real damage, and how little relaxing standards would add. (3) The audience waterfall to 8,420 owners and the holdout split. |
| **Review trade-in plans** | Pick one or more offers ($5, $10 or $20 bonus; the agent recommends $10), split the audience if testing more than one, and choose channels (email, ads, postcards; postcards lose money). Then pick a starting size and edit the email. The forecast and decision column update live. |
| **Request brand approval** | A simulated Alder Ridge reviewer sees a clean summary and the message, approves audience and offer separately, and sets the largest test allowed. |
| **Approve offer and audience**, then **Launch test to 3,368 owners** | Records one simulated send and jumps to day 5. Plain-language reach and response charts, a projection of jackets by day 45, safeguards, and two next steps: **Expand to 3,368 more owners** (within the approved maximum) and **Send one reminder**. |
| **View day 45 results** | Incremental brand contribution vs. a scaled holdout, per-owner comparison (per offer, if several were tested), inventory created, Archive fee revenue shown separately, and a recommendation. |

Also available: **Return for revision** (the reviewer), **Revise plan** (after approval; clears it), the breadcrumb back to the dashboard (progress is kept), **About this demo**, the activity log, and **Reset demo**.

## What is simulated

Everything outside the browser tab is simulated. Nothing is contacted or connected.

| Behavior | How it works here |
| --- | --- |
| The agent’s summary and investigation | Authored text with numbers computed from one synthetic fixture (`src/domain/fixture.ts`). The reveal is a timer of under two seconds, instant with reduced motion. No model is called. |
| Other opportunities on the dashboard | Authored preview rows. Only the agent’s pick has a walkthrough. |
| Brand reviewer | A role switch in the same page. No message is sent. |
| Launch, day 5 and day 45 | One simulated send record. Outcomes come from fixed rates in the fixture, passed through the shared calculation and guard functions, so they respond to the offers, channels, size, expansion and reminder you choose. Time jumps are explicit. |
| Time savings (18 vs. 90 manager minutes) | Illustrative. |

Computed in code (`src/domain/calc.ts`): demand and supply summary, rejection analysis, audience waterfall, offer and channel forecasts, downside, day-5 snapshot and projection, day-45 results and recommendation. Guards (`src/domain/guards.ts`): stale or missing data, consent, season and profitability, plan completeness, launch, expansion within the approved maximum, sign-up limit, and pause conditions. All state transitions live in one reducer (`src/state/machine.ts`).

Every rate, count, financial term and outcome is illustrative. It is not Archive performance, and no statistical significance is claimed.

## Structure

```
src/domain/fixture.ts    the single typed fixture (all synthetic numbers)
src/domain/calc.ts       shared calculations and the outcome simulation
src/domain/guards.ts     testable guards
src/state/machine.ts     one reducer: new → investigating → ready | blocked → review →
                         pending → approved → running → measured (plus dashboard/case view)
src/state/useDemo.ts     session storage, reveal timers, reset
src/components/          intro, dashboard, charts, panels, decision column, illustrations
tests/unit/              Vitest: evidence, forecasts, simulation, guards, reducer
tests/e2e/               Playwright: full path, revision, gating, double-click launch,
                         refresh, reset, keyboard, reduced motion, layout at two viewports
scripts/serve-nested.mjs serves dist/ under a nested subpath for testing
```

Charts use two hues that pass a color-vision palette check (orange for demand and the main measure, blue for supply or excluded values). Each has a legend or a single series, plus a screen-reader table.

### State and safety rules

- Transitions are enforced in the reducer as well as in the buttons.
- The plan can be edited only in review. Sending a changed plan back to the brand creates a new version and needs fresh approval. **Revise plan** after approval clears it.
- Launch rechecks approval and version, the approved maximum, plan completeness, data freshness and consent, and that no send exists yet. Expansion is allowed once, within the approved maximum.
- After a stage change, the new primary action ignores clicks for half a second, so a double-click on Launch can’t also skip day 5.
- Session storage (`archive-demo:alder-ridge:*`) holds the state, so a refresh resumes safely. **Reset demo** clears it and any pending timers.

## Deploying to GitHub Pages

The build uses relative asset paths (`base: './'`) and a single page without server-side
routing, so it works from any repository subpath.

Live: <https://dgarver.github.io/archive-alder-ridge/>. Every push to `main` runs
`.github/workflows/pages.yml`. That workflow runs the unit tests, builds, runs the browser
tests against the build and deploys `dist/`. Pages is set to **Source: GitHub Actions**.

Any other static host works too. Upload the contents of `dist/`.
