# MISAQ e Amanat

A clear, trusted home for every Kameti — the rotating savings committee system millions of Pakistani households run on paper registers and WhatsApp threads. MISAQ gives every member a real-time, offline-capable source of truth for whose turn it is, who has paid, and when their own turn arrives.

Short name: **MISAQ**. A mobile-first installable PWA. English only. PKR only, `Asia/Karachi` fixed. No money moves through the app — it records paid/pending status only.

## Documentation

| Document | Contents |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Product requirements, flows, success criteria |
| [`docs/TRAD.md`](docs/TRAD.md) | Technical architecture (single-writer model, offline sync, data schema) |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Trust boundaries — Firestore Rules are the security layer |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design system (tokens, components, typography) |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Architecture decision log |

## Team and test login

| Member | Built |
|---|---|
| Abdul Ahad (24F-0727) | Design system, hi-fi screens, application code, back end, deployment |
| Hannan (24F-0814) | A/B exploration, critique sessions, prototype checking, documentation |

No test login is needed: set `VITE_MOCK_MODE=true` for a demo user with sample Kametis. The live site uses your own Google account.

## Quick start

Requires **Node 22+** (see `.nvmrc`).

```bash
npm ci
cp .env.example .env   # defaults to VITE_MOCK_MODE=true — no Firebase project needed
npm run dev
```

With `VITE_MOCK_MODE=true` the app runs entirely offline: Google sign-in is mocked as a signed-in demo user and Dexie is seeded with three sample Kametis. To connect a real Firebase project, set `VITE_MOCK_MODE=false` and fill in the client config (it is not a secret — enforcement lives in Firestore Rules).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build (PWA output in `dist/`) |
| `npm run preview` | Serve the production build (used by E2E) |
| `npm run lint` | Oxlint |
| `npm run typecheck` | `tsc -b` (strict, covers `src` and `tests`) |
| `npm run test` | Unit (node) + component (jsdom) suites via Vitest |
| `npm run test:rules` | Firestore Rules tests under the emulator — needs **JDK 21+** |
| `npm run e2e` | Builds in mock mode and runs the Playwright smoke tests (leaves a mock build in `dist/`) |
| `npm run depcheck` | Enforce the dependency-ownership graph |
| `npm run check-bundle` | Fail when `dist/` exceeds `perf-budgets.json` |
| `npm run icons` | Regenerate PWA icons from `src/assets/app-icon.png` |

## Testing

- **Unit** (`tests/unit`): the Kameti engine is proven against exact UTC instants anchored to `Asia/Karachi` — identical on any device timezone. Sync queue coalescing, retry classification, and repository write-through run on fake-indexeddb.
- **Component** (`tests/component`): every shared component's render, interaction, and a11y contract.
- **Rules** (`tests/rules`): the SECURITY.md role matrix executed against real Rules in the Firestore emulator. Requires JDK 21+ locally; runs automatically in CI.
- **E2E** (`tests/e2e`): production-preview smoke — shell load, navigation, offline banner, installable manifest.

## Branching & CI/CD

```
feature branch → PR (CI must pass) → main branch → CI again → production
```

- **CI** (`.github/workflows/ci.yml`): lint, typecheck, depcheck, unit + component tests, Rules tests (emulator), Playwright smoke, build + bundle budget, dependency review on PRs.
- **Staging** (`deploy-staging.yml`): every push to `staging` builds with staging config and deploys Hosting + Rules + Indexes to `misaq-staging`.
- **Production** (`deploy-prod.yml`): every push to `main` runs the CI jobs and, only if they pass, deploys to `misaq-amanat` (https://misaq-amanat.web.app). It waits for approval only if the `production` environment has required reviewers.
- Firestore Rules and indexes are deployed from this repo only — never edit them in the Firebase console.

### One-time setup (operator)

1. Firebase projects: production is `misaq-amanat`; create `misaq-staging` only if you use the staging branch.
2. Production needs no key or GitHub settings: the workflow signs in as `github-deploy@misaq-amanat` through Workload Identity Federation (allowed for this repo's `main` branch only) and reads the web config at build time.
3. Staging only: add the secret `FIREBASE_SERVICE_ACCOUNT_STAGING` and the `STAGING_*` variables for the six `VITE_FIREBASE_*` values.
4. Optional approval gate: GitHub → Environments → `production` → required reviewers.

## Architecture in one paragraph

React 19 + Vite + Tailwind 4, with Zustand for UI/session state only. Kameti data is read through repositories backed by **Dexie/IndexedDB**; Manager changes are saved locally first and synced to **Firestore** when online. Firestore Security Rules are the only authorization boundary. Turn logic lives in `src/core/engine`, anchored to `Asia/Karachi`. Everything runs on the Firebase free tier. See [`docs/TRAD.md`](docs/TRAD.md).

**Status:** the V1 features are built. What is left is listed in TRAD §9.
