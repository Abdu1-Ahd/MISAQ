# User journey testing

Tested 2026-12-07, fixed 2026-12-08. The app was used the way real people use it: several "phones" (separate browsers), each with its own sign-in and storage, on a production build, against the local Auth and Firestore emulators. The live Firebase project was not touched and no outside address could be reached.

Run again with `npm run test:journeys` (needs JDK 21). Tests are in `tests/journeys/`; screenshots land in `test-results/screens/`.

**Result: 24 journeys. U1–U8 are fixed and their journeys pass. One older bug, U9, turned up while checking the fixes and is not fixed yet.** Nothing has been committed or deployed.

## Findings

| # | Severity | What a user saw | Journey | Status |
|---|---|---|---|---|
| U1 | High | With no signal, refreshing or reopening any page except the front one failed | I0 | Fixed |
| U2 | Medium | A long one-word name pushed Remove and reorder buttons off a small screen | V1 | Fixed |
| U3 | Medium | If the Manager was not a member, members were told to pay "Member" | K9 | Fixed |
| U4 | Medium | Sign-in problems showed raw text: "Firebase: Error (auth/internal-error)." | A1 | Fixed |
| U5 | Low | Losing the race for the last place said the invite was broken | J4 | Fixed |
| U6 | Low | A member's new name never reached the others | K10 | Fixed, needs deploy |
| U7 | Low | Turn dates had no year, so long Kametis showed the same date twice | V2 | Fixed |
| U8 | Low | After sign-out, the next person started on the previous person's page | K5 | Fixed |
| U9 | Medium | A change made while the phone clock was ahead waits until the real time catches up | K6 | **Open** |

## What was changed

| # | Cause | Fix |
|---|---|---|
| U1 | `vite.config.ts` pointed the offline fallback at `/`, which is not in the offline cache | Points at `/index.html` |
| U2 | Names in rows could not shrink or wrap | Long words wrap; number circles keep their size. Where a row is too narrow, the date or payout moves under the name |
| U3 | Only members' names were stored on a Kameti | The Manager's name is always stored |
| U4 | `auth/` error codes passed their text through | Plain messages; nothing is shown when the user closes the Google window |
| U5 | Every refused join was read as a dead invite | The Kameti is read again; if it is full, the screen says so |
| U6 | Firestore Rules let only the Manager write names | A member may change their own name entry and nothing else; saving the profile sends it |
| U7 | Dates showed day and month only | The year is added when it is not the current year |
| U8 | Sign-in returned to the page that asked for it, even after Sign out | A deliberate sign-out goes Home next time. Invite links still return to the invite |

**To know before release**

- U6 changes `firebase/firestore.rules`. The deploy workflows ship the Rules together with the site, so a normal deploy covers it.
- U3: a Kameti already created with the Manager not a member gets the name once the Manager saves its Edit screen or their Profile.
- U7: late in a year, most coming dates carry the next year, for example "8 Jan 2027".

## U9. A wrong phone clock holds changes back (open)

- **Steps:** the phone's date is ahead (here 2 days); mark a payment with no signal; correct the date; reconnect.
- **Result:** the payment stays "Saving…" and is not sent until the real time passes the wrong time. Later changes to that Kameti wait behind it.
- **Cause:** each queued change carries "send after" set to the phone's time when it was made (`syncEngine.ts`, `claimOperation` in `syncQueue.ts`).
- **Proposed fix:** only make a change wait when it is retrying after a failed attempt.
- K6 is marked as an expected failure until this is fixed. It passed in the first round only because the test corrected the clock before the change was saved.

## Smaller things noticed

- At 320px, Home cuts a Kameti name to "Gulshan-e…", and the payments grid shows about 7 letters of each name, so similar names look alike.
- With 100 members, moving the last person to first takes 99 taps.
- A phone sometimes rejects its own just-saved record because the server time is not set yet, and logs "Skipping invalid document". No visible effect was seen.
- Both items left open in [TEST-REPORT.md](TEST-REPORT.md) are since addressed: later turns keep the first turn's day, and hosting sends a report-only Content-Security-Policy header.

## Journeys

| ID | What was done | Result |
|---|---|---|
| A1 | First visit, Google cannot be reached | Pass (failed first: U4) |
| B1–F3 | Create, invite by link, new user signs up and joins, full, start, mark and undo payments | Pass |
| G1–G4 | Change amount and name mid-cycle, remove a member, their old link | Pass |
| H1–H4 | Weeks pass: next turn, finish, archive, renew | Pass |
| I0 | Reopen with no signal | Pass (failed first: U1) |
| I1 | Mark a payment offline, reopen, reconnect | Pass |
| I2 | Create a Kameti offline, invite after reconnecting | Pass |
| I3 | Join with no signal, retry | Pass |
| J1 | Sign in on a new phone: no false "No access" or empty Home | Pass |
| J2 | Same Manager marks payments on two phones | Pass |
| J3 | Kameti deleted while others have it open | Pass |
| J4 | Two people take the last place together | Pass (failed first: U5) |
| K1 | Double tap Create | Pass |
| K2 | Back button after Start | Pass |
| K3 | Member types Manager addresses | Pass |
| K4 | Replaced invite link | Pass |
| K5 | Sign out, another person signs in | Pass (failed first: U8) |
| K6 | Phone clock ahead, then corrected | **Fails (U9)** |
| K7 | Remove a member, invite them again | Pass |
| K8 | Two tabs on one phone | Pass |
| K9 | Manager who is not a member | Pass (failed first: U3) |
| K10 | Member changes their name | Pass (failed first: U6) |
| V1 | Long, Urdu and emoji names, largest amount, 320/768/1280px | Pass (failed first: U2) |
| V2 | 100 members (written straight into the test database) | Pass |

## Not covered

Real Google sign-in, the live site, a physical phone or iOS Safari, camera QR scanning, WhatsApp sharing, installing and updating the app, screen readers, an expired session, very slow networks.
