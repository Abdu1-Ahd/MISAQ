# MISAQ e Amanat — Technical Requirements & Architecture (TRAD)

> **Version:** 2.0 — V1 · **Companion:** [PRD](PRD.md) (the source of truth), [SECURITY](SECURITY.md), [DECISIONS](DECISIONS.md)
>
> This is the **target** design. The code and `firebase/firestore.rules` do not yet implement all of it (see §9).

## 1. Architecture

Client-only PWA. No custom backend and no Cloud Functions. Everything runs on the Firebase free (Spark) tier.

```
React UI -> repositories -> Dexie (IndexedDB)  <- the only app-data cache
                              |
                         sync queue -> sync engine -> Cloud Firestore
```

- The UI reads from Dexie through `liveQuery`. It never waits for the network.
- Manager writes go to Dexie first and enqueue a durable, coalesced sync operation.
- Firestore SDK persistence is **off**. Auth persistence is on.
- Zustand holds UI and session state only, never Kameti data.
- Creating, joining, invite management and Renew need a connection. Payment recording works offline.

## 2. Stack

| Area | Choice |
|------|--------|
| UI | React 19, TypeScript, Vite |
| Routing | React Router 7, lazy routes |
| Styling | Tailwind 4 `@theme` tokens from [DESIGN](DESIGN.md) |
| State / validation | Zustand, Zod 4 |
| Local data | Dexie |
| Dates | date-fns + date-fns-tz, `Asia/Karachi` |
| PWA | vite-plugin-pwa (Workbox); precaches static assets only |
| QR | `qrcode` to show; the browser's BarcodeDetector, else `jsqr`, to scan |
| Backend | Firebase Auth (Google, Email/Password), Firestore, Hosting, App Check |
| Tooling | npm, oxlint, Vitest, Playwright, Firebase emulator, GitHub Actions |

## 3. Code layout

```
src/app            router, shell, providers, guards
src/features       one folder per screen area
src/components     display-only component library
src/core           engine, repository, db, sync, firebase, validation, dates, currency, errors
src/store, hooks, utils, types
firebase/          firestore.rules, firestore.indexes.json
tests/             unit, component, rules, e2e
```

Dependency direction is enforced by `.dependency-cruiser.cjs`.

## 4. Data model

```
/users/{uid}
/kametis/{kametiId}
/kametis/{kametiId}/periods/{periodId}
/kametis/{kametiId}/joins/{uid}
/kametis/{kametiId}/contacts/{uid}
/invites/{token}
/errors/{reportId}
```

Domain and local records use ISO 8601 UTC strings; Firestore `Timestamp` exists only in `core/firebase` converters.

| Record | Fields |
|--------|--------|
| `users` | `displayName`, `email`, `phone`, `picture?`, `phoneShared?`, `onboardingComplete`, `createdAt`, `updatedAt` |
| `kametis` | `name`, `managerId`, `amount` (PKR), `frequencyValue`, `frequencyUnit` (`days`/`weeks`/`months`), `memberCap`, `memberIds[]`, `memberNames{uid: name}`, `memberPictures{uid: picture}?`, `memberOrder[]` (index = turn), `status` (`processing`/`active`/`completed`), `startedAt?`, `firstTurnDate?` (on a `processing` one: it is already running on paper), `renewedFrom?`, `version`, `schemaVersion`, `createdAt`, `updatedAt` |
| `periods` | `kametiId`, `periodIndex`, `turnHolderUid`, `amount`, `managerId`, `memberIds[]`, `startDate`, `endDate`, `payments{uid: {status, updatedAt, updatedBy}}`, `history[]` (`{uid, status, at, by}`), `createdAt` |
| `joins` | `token`, `createdAt` |
| `contacts` | `phone`, `updatedAt` |
| `invites` | `kametiId`, `createdBy`, `status` (`active`/`revoked`), `createdAt`, `expiresAt` |
| `errors` | `message`, `stack`, `path`, `version` (commit), `createdAt` |

- `completed` is only on Kametis finished under older versions. Finished Kametis are shown to users as **Archived**.
- If the Manager is also a member (F-38), their uid is in `memberIds` and `memberOrder`. They appear once on the dashboard, under "Kametis I Manage".
- Names and pictures are copied onto the Kameti, so no profile reads are needed. A shared number is copied to `contacts`. Email is never copied. Each phone keeps numbers in its own Dexie `contacts` table.
- `payments` is the current state. `history` is append-only.

### Queries and indexes

Dashboard: `kametis` where `managerId == uid`, plus `kametis` where `memberIds array-contains uid`. No composite indexes are needed. Each card also needs the current period (about 2 reads per Kameti). History and timeline load on **Learn More**. Live listeners only for the open Kameti or join pool.

## 5. Lifecycle

| Step | Behaviour |
|------|-----------|
| Create | `status: processing`. `memberIds` is empty, or the Manager alone |
| Invite | Made when the Manager first opens Invite: an 8-character code that is the invite's document id. The link is `/join/<code>` and the QR holds the link. Older long links still work. Reusable until expiry (7 days) or revocation (a new code, or removing a member). Joining closes at Start |
| Join | Scanning, typing or opening the invite writes `joins/{uid}`, which lets the holder read the Kameti while it is `processing`. Join is one transaction that appends to `memberIds` and `memberNames`, within the cap |
| Order | Manager moves people up or down, or draws them at random, on the Start screen |
| Start / Force Start | Manager enters the first turn date and previews Member -> Date. Sets `active` and `memberOrder`; unfilled slots are dropped. The Manager's app creates each period when its turn begins |
| Payments | Manager updates `payments` and appends to `history` |
| Already running | Created with `firstTurnDate`. Everyone must join first; Start then also records who had paid for past and current turns |
| Edit details | Name and amount; frequency only while `processing`. Periods that already began keep their amount, dates and records |
| Remove member | Processing: remove from the roster. Active: only before their turn and with two members left; later turns move up, past records and their name stay, and their uid leaves every period's `memberIds`. Invite links are revoked |
| Complete | When the last period ends, every app works it out from the dates. It is never stored, so a wrong phone clock cannot end a Kameti |
| Renew | New Kameti with `renewedFrom`, pre-filled members and editable details, in `processing`; then the normal Start flow with a new date. The old one is untouched |
| Delete | Only while `processing` |

Turn math lives only in `core/engine`. Monthly turns keep the first turn's day, or the last day of a shorter month. Contributors see "Your turn has passed" once their period is over.

## 6. Sync and conflicts

- Single writer: only the Manager changes a Kameti's records.
- Repeated unsynced changes to the same record coalesce, so `history` records the value that was sent, not every tap made offline. A turn's `history` is read for History; a damaged entry is skipped, and records without it load.
- `version` increases on each Manager write to the Kameti. An edit sends only the changed fields; for the same field, the last write wins.
- Connectivity errors and a used-up daily quota retry until they succeed, with capped backoff. Permission, validation and conflict errors surface in the UI.
- UI states: Offline -> Saved Locally -> Syncing -> Synced.
- A service-worker update must never delete local data or queued operations.

Crash reports are not synced data: at most one per session goes straight to `errors`, is never read by the app, and is dropped if it cannot be sent (SECURITY §3, §7).

The service worker precaches the app and the basic Latin font. Other Latin subsets load when a name needs them, so offline such letters use the system font.

## Screens and motion

Every screen is one `CircleScreen` (circle and sheet), laid out by CSS for phone and computer; see [DESIGN](DESIGN.md). Motion uses the Web Animations API, no library: `components/circle/motion.ts` notes where each face is on a tap, key or Back, and when React has changed the page it moves a copy of each from the old place to the new. Screens only mark elements (`data-face`, `data-circle`, `data-sheet` and so on).

## 7. Environments and delivery

`misaq-dev`, `misaq-staging`, `misaq-prod`, all on Spark. Variables are listed in `.env.example`; Firebase client config is not secret. `VITE_MOCK_MODE=true` runs without Firebase and is rejected in production builds.

CI runs on every PR; `main` deploys to production. See [README](../README.md).

## 8. Performance targets

Cached dashboard usable in about 2 seconds (NFR-01). Mobile first. Payment toggles give feedback immediately. Bundle budgets are in `perf-budgets.json`.

## 9. Not yet implemented

- App Check is in the code but needs a reCAPTCHA site key and enforcement in the Firebase console.
- The weekly backup script (SECURITY §8).
- Invite links are never deleted; they expire or are revoked. Join records are deleted only with the account.
- Account deletion is done by the client (no Cloud Functions): re-authenticate, delete the documents, then the Auth user, then local data, holding the sync lock and only with an empty queue. If the last step on the server fails, the sign-in and local data stay and the person can try again.
