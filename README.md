# Archive · Should we ask for more jackets?

An interactive interview prototype. An Archive growth manager starts with evidence of
frustrated shoppers and ends with a decision about whether a targeted trade-in campaign
paid for itself. The brand is fictional (**Alder Ridge**) and every number is synthetic.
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

## Presenter walkthrough (under four minutes, no typing)

| Time | Click | What the audience sees |
| --- | --- | --- |
| 0:00 | Open the app | The case: 1,240 unmatched high-intent sessions, 4 matching units live, 3.2 days median time to sale. The question: “Do we need more supply, or is inventory already on its way?” |
| 0:20 | **Investigate shortage** | Five completed checks appear in under two seconds: demand, hidden stock, intake, season and owners. Expand any row for source, time window, observed value, implication, observations and assumptions. |
| 0:55 | In the intake row, set **Demo input · Matching units in intake** to **72**, then back to **0** | At 72 the recommendation becomes “Hold outreach. Confirm when 72 jackets can go live.” A drafted Resale Ops request appears, marked not sent, and the campaign action disappears. At 0 the recommendation is restored. |
| 1:25 | **Review trade-in plan** | The $30 + $10 offer, its cap, and a side-by-side forecast: no action $1,112 vs. $10 bonus $2,636 (+$1,524). Also the downside (−$397) and expandable Audience, Email preview and How this was calculated sections. |
| 2:15 | **Request brand approval** | The decision column switches to a simulated Alder Ridge reviewer view. No one has been contacted. |
| 2:35 | Tick both confirmations, **Approve offer and audience**, then **Launch simulated test** | Back in the manager view with the signed-off plan and a live pre-launch recheck. Launch records one simulated send: “6,736 simulated emails · 1,684 held out”, then a day-one snapshot and daily safeguards. |
| 3:00 | **View day 45 results** | “Repeat once before expanding.” +$1,842 incremental brand contribution, $0.44 vs. $0.17 per owner, the factor of four explained, and Archive’s $648 fee revenue shown separately. |

Optional extras for questions:

- **Return for revision** in the reviewer view restores manager review with approvals cleared.
- Change intake to 72 after approval. The approval is invalidated, the proposal moves to v2
  and needs a fresh approval.
- Expand **Activity log** in the decision column for role, simulated time and proposal version.
- Earlier sections stay available from the case-file tabs. Only sections reached so far are shown.
- **Reset demo** in the header returns to the opening state at any point.

## What is simulated

Everything outside the browser tab is simulated. Nothing is contacted or connected.

| Behavior | How it works here |
| --- | --- |
| The agent’s investigation | Authored findings (`src/domain/findings.ts`) with numbers computed from the fixture. The reveal is a timer of at most two seconds, and instant with reduced motion. No model is called. |
| Inventory, catalog, audience and storefront data | One typed synthetic fixture (`src/domain/fixture.ts`). Only the intake count has a visible control (0 or 72). |
| Operations request at 72 units | Drafted text only. No task is created anywhere. |
| Brand reviewer | A role switch in the same page. No message is sent. |
| Email and launch | A non-interactive preview. Launch records a single simulated send in session storage. No email exists. |
| Day-one snapshot, safeguards and day-45 results | Fixed fixture outcomes passed through the shared calculation and guard functions. The time jump is explicit. |
| Time savings (18 vs. 90 manager minutes) | Illustrative. |

What is real (computed in code): the audience waterfall, assignment check, timeline, acceptance
range, credit exposure, contribution, lift, downside and incremental results (`src/domain/calc.ts`).
The readiness, launch, cap and monitoring guards are real too (`src/domain/guards.ts`), as are
the state transitions (`src/state/machine.ts`).

The three opening metrics anchor the demo to the case deck. Every other rate, count, financial
term and outcome is illustrative and is not Archive performance. No statistical significance
is claimed.

## Structure

```
src/domain/fixture.ts    the single typed fixture (all synthetic numbers)
src/domain/calc.ts       shared calculations
src/domain/guards.ts     testable guards: stale/missing evidence, size mapping, consent,
                         season and lift, launch, reservation cap, monitoring pauses
src/domain/findings.ts   authored evidence rows
src/state/machine.ts     one reducer: detected → investigating → ready | held → review →
                         pending → approved → running → measured
src/state/useDemo.ts     session storage, reveal timers, reset
src/components/          case, decision column, panels, jacket illustration (original SVG)
tests/unit/              Vitest: arithmetic, forecast, downside, results, cap, guards, reducer
tests/e2e/               Playwright: full path, revision, gating, double-click launch,
                         refresh, reset, reduced motion, layout at two viewports
scripts/serve-nested.mjs serves dist/ under a nested subpath for testing
```

### State and safety rules

- Transitions are enforced in the reducer as well as in the buttons. For example, `LAUNCH`
  outside `approved` is rejected and the send count stays the same.
- Any input change before launch clears approvals, bumps the proposal version and returns to
  the investigation.
- Launch rechecks the intake fixture, permissions and cap, plus that the approval covers the
  current version and that no send is recorded yet.
- Inputs lock after launch. Launch never fires on approval or refresh.
- Session storage (`archive-demo:alder-ridge:*`) holds the stage, inputs, approvals, version
  and activity log, so a refresh resumes safely.
- **Reset demo** clears those keys and pending timers. Each investigation run has an ID, so a
  timer from before a reset can never bring back an old result.

## Deploying to GitHub Pages

The build uses relative asset paths (`base: './'`) and a single page without server-side
routing, so it works from any repository subpath.

The repository is not published and no remote is configured. To activate:

1. Create a GitHub repository (your choice of visibility), then
   `git remote add origin <url>` and push to `main`.
2. In the repository, go to **Settings → Pages → Build and deployment → Source** and choose
   **GitHub Actions**.
3. The workflow `.github/workflows/pages.yml` runs unit tests, builds, runs the browser tests
   against the build, and deploys `dist/`. The site appears at
   `https://<owner>.github.io/<repo>/`.

Any other static host works too. Upload the contents of `dist/`.
