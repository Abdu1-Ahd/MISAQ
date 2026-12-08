# MISAQ — Critical Test Plan and Results

Run date: 7 December 2026 · branch `main` with uncommitted changes · Windows, Node 26, JDK 21 for the Firestore emulator.
Update: D1–D8 are fixed and every test passes. Nothing is committed, and the new Firestore Rules are **not deployed**.

## 1. Result at a glance

| Check | First run | After fixes |
|---|---|---|
| Type check, lint, dependency rules | Pass | Pass |
| Production build and bundle budget | Pass | Pass |
| Unit + screen tests | 101 pass, 7 fail | 108 pass |
| Rules + sync emulator tests | 42 pass, 4 fail | 48 pass |
| Browser tests | 15 pass | 15 pass |
| Defects open | 8 | 0 of D1–D8 |

The first run had 65 new critical tests, 11 of them failing. Three more were added with the fixes (SYN-07, PRO-02, PUL-03).
Unit tests were also run in the Los Angeles and Kiritimati timezones during the first run.

## 2. How to run

```powershell
npm test
```

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"; $env:Path = "$env:JAVA_HOME\bin;$env:Path"; npm run test:rules
```

```powershell
npm run e2e
```

The machine's default Java is 11; the emulator needs 21.

## 3. Critical areas and what could go wrong

| Area | Risk | Tests |
|---|---|---|
| Turn schedule | Wrong person gets the money on the wrong day | ENG-01…05 |
| Payments and amounts | A payment is lost or shown wrongly | PAY-01…03, AMT-01…02 |
| Offline queue | Changes lost, duplicated or stuck | SYN-01…06, RPL-01…02 |
| Server pull | Phone shows data that no longer exists | PUL-01…02 |
| Invites and joining | Too many members, dead links accepted | INV-01…03, JOI-01…03 |
| Security | Someone reads or changes what they must not | SEC-01…03, AUTH-01, CFG-01, VAL-03 |
| Forms | A real user cannot get in, or saves bad data | ONB-01…04, VAL-01…02, STA-01…02 |
| Whole life cycle | Steps work alone but not together | LIF-01…02 |

## 4. Defects found and fixed

| # | Severity | Defect | Failing tests | Status |
|---|---|---|---|---|
| D1 | High | Deleted or removed Kametis stay on the phone after reopening | PUL-01, PUL-02 | Fixed |
| D2 | High | A past first turn date is accepted and cannot be undone | STA-02 | Fixed |
| D3 | High | A Start sent twice is reported as failed and blocks later changes | RPL-02 | Fixed |
| D4 | Medium | Discard leaves the changes that depended on the discarded one | SYN-02, SYN-03 | Fixed |
| D5 | Medium | A pasted or auto-filled mobile number is cut and refused | ONB-02, ONB-03 | Fixed |
| D6 | Low | Renaming yourself does not change the name others see | PRO-01 | Fixed |
| D7 | Low | Turns screen re-prices a past turn after an amount change | PAY-02 | Fixed |
| D8 | Low | Rules accept a frequency the app cannot read | SEC-01 | Fixed |

### D1 — Stale Kametis after reopening
- **Was:** a Kameti deleted, or one you were removed from, while the app was closed stayed on the phone for good.
- **Fix** (`src/core/firebase/remoteSync.ts`): Kametis already on the phone count as known. They are removed only after both server queries have answered, and anything with unsent changes is kept. The queries now report metadata changes, because without that the second one may never report a server answer.

### D2 — Past first turn date
- **Was:** Start was enabled for 1 Jan 2020 and the Kameti was stored as `completed` at once, with no way back.
- **Fix** (`StartScreen.tsx`): Start is disabled for a date before today in Pakistan, with a message saying why.

### D3 — Start sent twice
- **Was:** a retry of a Start that had already arrived was refused and blocked every later change to that Kameti.
- **Fix** (`kametiActions.ts`): if the server already has the same order and first turn date, the Start counts as sent.

### D4 — Discard left dependent changes
- **Was:** changes built on a discarded one were still sent, refused, and the banner came back.
- **Fix** (`syncEngine.ts`): discarding a Create or Start drops everything queued after it for that Kameti; discarding a turn record drops the payments marked on it.

### D5 — Mobile number paste and autofill
- **Was:** `0300-1234567` was cut to `0300123456`.
- **Fix** (`src/utils/phone.ts`, used by onboarding and Profile): non-digits are removed and `+92` becomes `0` before the 11-digit limit.

### D6 — Rename not shown to others
- **Was:** members kept seeing the old name.
- **Fix** (`userRepository.ts`): the new name is sent to Kametis you manage and belong to.
- **Still true:** in Kametis you only contribute to, others see the old name. Changing that needs a Rules change.
- Kametis renamed before this fix update the next time you save your profile.

### D7 — Past turn re-priced
- **Fix** (`TurnsScreen.tsx`): each turn uses the amount recorded with it. My turn and Turns now share this.

### D8 — Unknown frequency accepted
- **Fix** (`firebase/firestore.rules`): only `days`, `weeks` or `months`. **Takes effect only after a Rules deploy.**

## 5. Browser walkthrough (mock mode, 375 × 812)

| Step | Result |
|---|---|
| Paste formatted mobile numbers | Failed at first (D5), pass after fix |
| Start with a past date | Failed at first (D2), pass after fix |
| Join an open invite | Pass: lands on My turn, "Waiting to start" |
| Create a Kameti through all 3 steps | Pass: lands on Members, no sideways scroll |
| Unknown address | Pass: "Page not found" with a way home |
| Member opens the Manager's payments address | Pass: "No access" |
| Console errors | One, in mock mode only (see section 6) |

## 6. Seen in the code, not yet proven by a test

- If the Manager is not a member, no name is stored for them, so the invite screen drops "Managed by" and members see "Member".
- The sync queue starts without waiting for sign-in. After an expired session, queued changes may be marked failed instead of waiting.
- A second open tab re-queues changes the first tab is still sending, which makes D3 more likely.
- A first turn on 28 February (or 30 April) is treated as "month end", so later turns fall on the 31st. An existing test shows this is deliberate; confirm users expect it.
- Hosting sends no Content-Security-Policy header.
- Demo data only: `src/core/mock/seed.ts` lists the demo user twice in "Family Kameti 2024", which causes a duplicate-key console error when it is renewed.

## 7. Not covered

Real Google sign-in, the live Firebase project, a physical phone, camera QR scanning, WhatsApp/SMS sharing, installing and updating the PWA, screen reader use, load testing, and a dependency vulnerability audit.

## 8. Every test and its result

### `tests/component/critical.test.tsx` — 21 pass, 0 fail (new)

| Test | Result |
|---|---|
| ONB — mobile number entry › ONB-01 accepts 03001234567 | Pass |
| ONB — mobile number entry › ONB-02 accepts a pasted 0300-1234567 | Pass |
| ONB — mobile number entry › ONB-03 accepts a pasted +92 300 1234567 | Pass |
| ONB — mobile number entry › ONB-04 refuses a short number | Pass |
| AMT — contribution amount › AMT-01 allows 100 | Pass |
| AMT — contribution amount › AMT-01 allows 10000000 | Pass |
| AMT — contribution amount › AMT-02 refuses 0 | Pass |
| AMT — contribution amount › AMT-02 refuses 99 | Pass |
| AMT — contribution amount › AMT-02 refuses 10000001 | Pass |
| AMT — contribution amount › AMT-02 refuses 100.5 | Pass |
| AMT — contribution amount › AMT-02 refuses -100 | Pass |
| AMT — contribution amount › AMT-02 refuses NaN | Pass |
| STA — starting a Kameti › STA-01 can start from today | Pass |
| STA — starting a Kameti › STA-02 cannot start with a first turn date in the past | Pass |
| PAY — payments and amounts › PAY-01 tapping a member stores Paid and queues it | Pass |
| PAY — payments and amounts › PAY-02 a paid-out turn keeps its old amount on the Turns screen after a price change | Pass |
| PAY — payments and amounts › PAY-03 a member cannot open the Manager payments screen | Pass |
| JOI — invite preview › JOI-01 a full Kameti cannot be joined | Pass |
| JOI — invite preview › JOI-02 a dead link says so | Pass |
| JOI — invite preview › JOI-03 a started Kameti says so | Pass |
| AUTH — route guard › AUTH-01 a signed-out visitor sees no protected content | Pass |

### `tests/unit/critical.test.ts` — 33 pass, 0 fail (new)

| Test | Result |
|---|---|
| ENG — turn schedule › ENG-01 months: 100 members get one turn each with no gap or overlap | Pass |
| ENG — turn schedule › ENG-01 weeks: 100 members get one turn each with no gap or overlap | Pass |
| ENG — turn schedule › ENG-02 a 30th start survives February and returns to the 30th | Pass |
| ENG — turn schedule › ENG-03 a month-end start lands on 29 February in a leap year | Pass |
| ENG — turn schedule › ENG-04 exactly one turn is current at every boundary instant | Pass |
| ENG — turn schedule › ENG-05 an ended turn still counts a member who was removed afterwards | Pass |
| VAL — input limits and money display › VAL-01 rejects blank name | Pass |
| VAL — input limits and money display › VAL-01 rejects 81-letter name | Pass |
| VAL — input limits and money display › VAL-01 rejects zero amount | Pass |
| VAL — input limits and money display › VAL-01 rejects negative amount | Pass |
| VAL — input limits and money display › VAL-01 rejects NaN amount | Pass |
| VAL — input limits and money display › VAL-01 rejects 1 member | Pass |
| VAL — input limits and money display › VAL-01 rejects 101 members | Pass |
| VAL — input limits and money display › VAL-01 rejects fractional members | Pass |
| VAL — input limits and money display › VAL-01 rejects unknown frequency | Pass |
| VAL — input limits and money display › VAL-02 formats rupees with lakh grouping and no paisa | Pass |
| VAL — input limits and money display › VAL-03 invite code input &lt;script>alert(1)&lt;/script> is refused | Pass |
| VAL — input limits and money display › VAL-03 invite code input javascript:alert(1) is refused | Pass |
| VAL — input limits and money display › VAL-03 invite code input ../../dashboard is refused | Pass |
| VAL — input limits and money display › VAL-03 invite code input abc is refused | Pass |
| VAL — input limits and money display › VAL-03 invite code input aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa is refused | Pass |
| VAL — input limits and money display › VAL-03 invite code input https://evil.example/join/ is refused | Pass |
| VAL — input limits and money display › VAL-04 only connection errors are retried | Pass |
| CFG — build safety › CFG-01 a production build refuses VITE_MOCK_MODE=true | Pass |
| CFG — build safety › CFG-01 a production build refuses VITE_USE_EMULATOR=true | Pass |
| SYN — offline queue › SYN-01 offline create → edit → start is replayed in that order | Pass |
| SYN — offline queue › SYN-02 discarding a refused Create also drops the changes that depend on it | Pass |
| SYN — offline queue › SYN-03 discarding a refused Start also drops the turns and payments recorded after it | Pass |
| SYN — offline queue › SYN-07 discarding a refused turn record also drops the payments marked on it | Pass |
| SYN — offline queue › SYN-04 two screens recording turns at once create each turn once | Pass |
| SYN — offline queue › SYN-05 another account on the same phone starts with nothing of the last one | Pass |
| SYN — offline queue › SYN-06 failed changes still count as unsent before sign-out | Pass |
| PRO — profile › PRO-01 renaming myself updates the name members see in Kametis I run | Pass |

### `tests/component/feedback.test.tsx` — 2 pass, 0 fail

| Test | Result |
|---|---|
| Toast › renders a toast through the provider | Pass |
| InlineError › is an alert | Pass |

### `tests/component/invite.test.tsx` — 1 pass, 0 fail

| Test | Result |
|---|---|
| returns a first-time user to the invite after onboarding | Pass |

### `tests/component/kameti.test.tsx` — 1 pass, 0 fail

| Test | Result |
|---|---|
| RupeeAmount › formats PKR with tabular numerals | Pass |

### `tests/component/layout.test.tsx` — 2 pass, 0 fail

| Test | Result |
|---|---|
| BottomSheet › renders a named dialog when open and closes on Escape (the dialog cancel event) | Pass |
| BottomSheet › renders nothing when closed | Pass |

### `tests/component/syncFailed.test.tsx` — 1 pass, 0 fail

| Test | Result |
|---|---|
| SyncFailedBanner › asks before discarding the changes that did not sync | Pass |

### `tests/component/ui.test.tsx` — 7 pass, 0 fail

| Test | Result |
|---|---|
| Button › renders, fires onClick, and meets the 48px touch target | Pass |
| Button › disables interaction while loading and exposes busy state | Pass |
| Input / CurrencyInput › associates label with input and surfaces errors accessibly | Pass |
| Input / CurrencyInput › shows the fixed rupee prefix and hint | Pass |
| Card / Badge / Spinner › renders card variants | Pass |
| Card / Badge / Spinner › renders badge tones with icons | Pass |
| Card / Badge / Spinner › exposes a loading status | Pass |

### `tests/unit/failedSync.test.ts` — 4 pass, 0 fail

| Test | Result |
|---|---|
| failed changes › counts changes as soon as they are queued, in flight or failed | Pass |
| failed changes › drops a failed change once a newer one replaces it, so a retry cannot bring back the old value | Pass |
| failed changes › queues failed changes again on retry | Pass |
| failed changes › removes what only exists on this phone when failed changes are discarded | Pass |

### `tests/unit/inviteCode.test.ts` — 2 pass, 0 fail

| Test | Result |
|---|---|
| parseInviteCode › reads the id from a link, a link with extras, or a bare code | Pass |
| parseInviteCode › rejects empty or malformed input | Pass |

### `tests/unit/kametiEngine.test.ts` — 13 pass, 0 fail

| Test | Result |
|---|---|
| kametiEngine — Karachi-anchored periods › starts each period at Karachi midnight, not device midnight | Pass |
| kametiEngine — Karachi-anchored periods › clamps month-end cycles to the target month’s last day | Pass |
| kametiEngine — Karachi-anchored periods › steps weekly periods by whole Karachi days | Pass |
| kametiEngine — Karachi-anchored periods › returns no periods before the first turn date is set | Pass |
| kametiEngine — turn states at exact boundaries › treats the start instant as current and the next start as an exclusive end | Pass |
| kametiEngine — turn states at exact boundaries › reports mid-period references deterministically | Pass |
| kametiEngine — turn states at exact boundaries › detects cycle completion only after every turn has passed | Pass |
| kametiEngine — countdown in Karachi calendar days › counts the same Karachi day as today even at 01:00 local | Pass |
| kametiEngine — countdown in Karachi calendar days › counts full calendar days and passed turns | Pass |
| kametiEngine — payments, starts, and formatting › calculates countdown and payment totals | Pass |
| kametiEngine — payments, starts, and formatting › supports full-cap and force starts | Pass |
| kametiEngine — payments, starts, and formatting › formats dates in Pakistan time regardless of the input’s UTC offset | Pass |
| kametiEngine — payments, starts, and formatting › preserves month-end cycles when adding frequencies directly | Pass |

### `tests/unit/repository.test.ts` — 7 pass, 0 fail

| Test | Result |
|---|---|
| kametiRepository › round-trips a fixture through the repository boundary without a network | Pass |
| kametiRepository › lists each Kameti once for members who are also managers | Pass |
| kametiRepository › saveWithSync writes locally and enqueues exactly one durable operation | Pass |
| kametiRepository › observes dashboard changes through liveQuery | Pass |
| periodRepository › setPayment writes through locally and coalesces rapid toggles to one queued operation | Pass |
| periodRepository › rejects payments for a period that does not exist locally | Pass |
| periodRepository › ensurePeriods backfills started turns as Pending, keeps existing ones, and completes a finished Kameti | Pass |

### `tests/unit/sync.test.ts` — 11 pass, 0 fail

| Test | Result |
|---|---|
| syncQueue › coalesces repeated operations with the same dedupe key to the latest value | Pass |
| syncQueue › keeps different dedupe keys separate | Pass |
| syncQueue › claims each operation exactly once across concurrent processors | Pass |
| syncQueue › does not return operations whose retry time has not arrived | Pass |
| processQueue › marks operations synced on success | Pass |
| processQueue › retries offline errors and exhausts retries into a failed state | Pass |
| processQueue › fails fast on non-retryable permission errors without consuming retries blindly | Pass |
| queue order › holds back later changes to the same Kameti until the earlier one goes through | Pass |
| queue order › does not let a second run overtake a change that is still being sent | Pass |
| queue order › retries on its own after the backoff, without waiting for another event | Pass |
| errorMapping › maps Firebase error codes to the app taxonomy | Pass |

### `tests/unit/turns.test.ts` — 3 pass, 0 fail

| Test | Result |
|---|---|
| turn records › keeps the last turn current once every turn has ended, so a late payment can be marked | Pass |
| turn records › drops a removed member from the running turn but keeps them in an ended one | Pass |
| turn records › reads a server period back with its dates as text and its amount | Pass |

### `tests/rules/critical.emulator.test.ts` — 14 pass, 0 fail (new)

| Test | Result |
|---|---|
| LIF — whole life of a Kameti › LIF-01 Manager is a member: create, invite, join, start, record, complete | Pass |
| LIF — whole life of a Kameti › LIF-02 Manager is not a member: create, invite, join, start, record, complete | Pass |
| INV — joining › INV-01 two people racing for the last place: exactly one gets it | Pass |
| INV — joining › INV-02 an expired link opens nothing | Pass |
| INV — joining › INV-03 a link opened after Start reports "started" and cannot join | Pass |
| RPL — a change sent twice (connection dropped before the reply) › RPL-01 Create is harmless the second time | Pass |
| RPL — a change sent twice (connection dropped before the reply) › RPL-02 Start is harmless the second time | Pass |
| PRO — rename › PRO-02 a Manager rename reaches the server before and after Start | Pass |
| PUL — what the phone shows after reopening the app › PUL-03 a Kameti created offline and not yet sent survives reopening | Pass |
| PUL — what the phone shows after reopening the app › PUL-01 a Kameti I was removed from while the app was closed is gone | Pass |
| PUL — what the phone shows after reopening the app › PUL-02 a Kameti deleted on another device while the app was closed is gone | Pass |
| SEC — what the Rules refuse › SEC-01 a frequency the app cannot read | Pass |
| SEC — what the Rules refuse › SEC-02 a signed-out read | Pass |
| SEC — what the Rules refuse › SEC-03 a member marking their own payment | Pass |

### `tests/rules/firestore.rules.test.ts` — 26 pass, 0 fail

| Test | Result |
|---|---|
| users/{uid} › lets a user read and write only their own profile | Pass |
| users/{uid} › rejects profile updates that touch immutable fields | Pass |
| kametis/{id} — create and read › allows a manager to create a valid processing Kameti and rejects invalid shapes | Pass |
| kametis/{id} — create and read › permits manager and member reads, denies outsiders | Pass |
| kametis/{id} — create and read › lets an invite holder fetch a Kameti that is still collecting members, but never list | Pass |
| kametis/{id} — create and read › lets members and managers list their own Kametis | Pass |
| kametis/{id} — manager updates and joins › requires the version increment and rejects field forgeries on manager updates | Pass |
| kametis/{id} — manager updates and joins › enforces the join contract: self-append, exactly one, within cap | Pass |
| kametis/{id} — manager updates and joins › lets a joiner add only their own display name | Pass |
| kametis/{id} — manager updates and joins › rejects a joiner name that would make the Kameti unreadable for everyone else | Pass |
| kametis/{id} — manager updates and joins › lets the manager edit settings, change the cap within bounds, and soft-delete | Pass |
| kametis/{id} — manager updates and joins › allows deleting only while processing (PRD F-40) | Pass |
| kametis/{id} — manager updates and joins › rejects joins that smuggle extra field changes | Pass |
| kametis/{id} — manager updates and joins › denies joins once the Kameti has started | Pass |
| invites (PRD F-42) › lets only the Manager create an invite, for at most 7 days, and only revoke it | Pass |
| invites (PRD F-42) › refuses to join without a live invite for this Kameti | Pass |
| invites (PRD F-42) › stops working for someone who already opened it once it is revoked | Pass |
| invites (PRD F-42) › does not allow joining a deleted Kameti | Pass |
| records cannot be rewritten › never lets the Manager add someone | Pass |
| records cannot be rewritten › starts only with a turn order that lists exactly the members | Pass |
| records cannot be rewritten › locks the order after Start, apart from removing a member | Pass |
| records cannot be rewritten › keeps period dates and payment records, and lets history only grow | Pass |
| records cannot be rewritten › renews only with people from the old Kameti that this Manager ran | Pass |
| kametis/{id}/periods/{id} — denormalized authorization › allows the manager to create a period with the roster snapshot and rejects others | Pass |
| kametis/{id}/periods/{id} — denormalized authorization › permits member reads and denies outsider reads without any cross-document lookup | Pass |
| kametis/{id}/periods/{id} — denormalized authorization › lets only the manager record payments and keeps period identity immutable | Pass |

### `tests/rules/sync.emulator.test.ts` — 8 pass, 0 fail

| Test | Result |
|---|---|
| manager updates from a stale copy › keeps a member who joined since the Manager last synced | Pass |
| manager updates from a stale copy › removes only the chosen member, even when a later edit is queued before syncing | Pass |
| invite links › lets the holder preview and join, and turns the link off when a member is removed | Pass |
| after Start › records payments with history, and removing a member keeps their past record | Pass |
| after Start › starts in the order the Manager chose, and a renewal brings the same people | Pass |
| after Start › does not upload turns when Start is refused because someone had just joined | Pass |
| pulling server data › keeps the local copy when a server document cannot be read | Pass |
| pulling server data › does not overwrite a change that failed to sync, until it is discarded | Pass |

### `tests/e2e/shell.spec.ts` — 15 pass, 0 fail

| Test | Result |
|---|---|
| MISAQ smoke — phone › loads Home with seeded local data | Pass |
| MISAQ smoke — phone › switches between Home and Archive | Pass |
| MISAQ smoke — phone › every flow has a way back | Pass |
| MISAQ smoke — phone › a Kameti can be edited and deleted only before it starts | Pass |
| MISAQ smoke — phone › marking a payment can be undone | Pass |
| MISAQ smoke — phone › a late payment can be recorded from History | Pass |
| MISAQ smoke — phone › the Manager sets the turn order before starting | Pass |
| MISAQ smoke — phone › after Start only a member still waiting for their turn can be removed | Pass |
| MISAQ smoke — phone › a member can see who paid | Pass |
| MISAQ smoke — phone › renewing a finished Kameti brings its members | Pass |
| MISAQ smoke — phone › offline banner appears offline and clears back online | Pass |
| MISAQ smoke — phone › serves an installable-quality manifest and service worker | Pass |
| MISAQ smoke — desktop › Kameti opens beside the list and the pane can be closed | Pass |
| MISAQ smoke — desktop › Join and Create have a way back | Pass |
| MISAQ smoke — desktop › profile panel opens and closes | Pass |
