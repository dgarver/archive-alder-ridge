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

## Presenter walkthrough (about five minutes, no typing needed)

The demo is an external tool, seen through one brand: Alder Ridge.

| Click | What the audience sees |
| --- | --- |
| Open the app | A short framing dialog: what this demo is, why this feature, and the two assumptions it rests on. **Start the demo**. |
| (dashboard) | **Alder Ridge / Growth agents / Demand-informed inventory acquisition.** A recommendation card ("Launch trade-in campaigns on 12 supply-constrained items"), a stats strip (23 opportunities, 12 above the $1-per-$1 line, benefit and cost of the recommended set and of everything, and a cumulative-benefit curve with the cut line), and 23 multi-select rows ranked by return, with confidence. The 12 above the line come pre-selected. A **Past runs** tab shows six earlier weekly runs with follow-up actions. |
| **Investigate these 12 items** | Three checks for the selected set, in this order. (1) Demand vs. supply: totals, weekly unmatched sessions stacked by category, supply, timing, and a per-item table. (2) Who we can reach: the audience waterfall and the holdout split. (3) Inspection isn’t turning away much supply. The **Items** filter at the top changes the set, and everything recomputes. |
| **Review trade-in plans** | Pick offers ($5, $10 or $20; the agent recommends $10), channels (postcards lose money), and a starting size (10%, 25%, 50%, everyone, or custom). The email describes the promotion, with a personalized block listing the owner’s own items and the credit for each, plus a trade-in link. **Send me a test email** lets you pick which items you “bought” and see the result. |
| **Request approval** | The **Approval** tab headlines the proposal: how many tests, what this test should unlock, what going to everyone could unlock, and the most it can cost, with **Preview the email**. A simulated Alder Ridge CRM lead approves audience and offer separately and sets the largest test allowed. |
| **Approve offer and audience**, then **Launch test to 11,687 owners** | Records one simulated send and jumps to day 5: reach and response, a projection, safeguards, and two next steps (**Expand to 35,060 more owners**, **Send one reminder**). |
| **View day 45 results** | Incremental contribution vs. a scaled holdout, items added by product, Archive fee revenue shown separately, and a recommendation. **Back to opportunities** shows this week’s run in the history. |

Also available: **Return for revision** (the approver), **Revise plan** (after approval; clears it), the breadcrumb back to the dashboard (progress is kept), **About this demo**, the activity log, and **Reset demo**.

## What is simulated

Everything outside the browser tab is simulated. Nothing is contacted or connected.

| Behavior | How it works here |
| --- | --- |
| The agent’s recommendation and investigation | Numbers computed from one synthetic fixture (`src/domain/fixture.ts`): 23 Alder Ridge items, each with its own demand, supply, owners and price. The cut line is the $1-net-per-$1-spent threshold. The reveal is a timer of under two seconds, instant with reduced motion. No model is called. |
| Past runs | Authored history. Their action buttons only change their own label. |
| Test email | Rendered in the page. Nothing is sent. |
| Approver | A role switch in the same page. No message is sent. |
| Launch, day 5 and day 45 | One simulated send record. Outcomes come from fixed rates in the fixture, passed through the shared calculation and guard functions, so they respond to the items, offers, channels, size, expansion and reminder you choose. Time jumps are explicit. |
| Trade-in link | `alder-ridge.example/trade-in`, a fictional address. |

Computed in code (`src/domain/calc.ts`): the portfolio ranking and cut line, demand and supply summary, rejection analysis, audience waterfall, offer and channel forecasts, downside, day-5 snapshot and projection, day-45 results and recommendation. Guards (`src/domain/guards.ts`): stale or missing data, consent, season and profitability, plan completeness, launch, expansion within the approved maximum, sign-up limit, and pause conditions. All state transitions live in one reducer (`src/state/machine.ts`).

The no-campaign baseline (forecast and holdout) is derived from the investigation’s supply projection: 60% of each item’s projected ordinary new supply comes from its eligible past buyers. So ordinary trade-ins implied for all eligible owners always stay below the 6-week projection that sets the unmet-demand gap.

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

Charts use hues that pass a color-vision palette check: orange and blue for two-series charts, four fixed category colors (outerwear, knitwear, footwear, kids) for stacked and by-product charts, and slate for single-series supply. Each has a legend or a single series, plus a screen-reader table.

### State and safety rules

- Transitions are enforced in the reducer as well as in the buttons.
- Items can be changed until approval is requested. The plan can be edited only in review. Sending a changed plan back to the approver creates a new version and needs fresh approval. **Revise plan** after approval clears it.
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
