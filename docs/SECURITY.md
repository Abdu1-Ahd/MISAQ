# MISAQ e Amanat — Security & Access

> **Version:** 2.0 — V1 · **Companion:** [PRD](PRD.md), [TRAD](TRAD.md)
>
> Rules code lives only in [`firebase/firestore.rules`](../firebase/firestore.rules). This document states what it enforces.

## 1. Identity

- Google Sign-In only. All other Auth providers stay disabled. MISAQ stores no passwords.
- No global or admin roles. Role is per Kameti: **Manager** is `managerId`; **Contributor** is a uid in `memberIds`. A Manager may also be a member.
- Route guards are UX only. Firestore Rules are the security boundary.

## 2. Permissions

| Action | Signed out | Non-member | Contributor | Manager |
|--------|:---:|:---:|:---:|:---:|
| Create a Kameti | No | Yes | Yes | Yes |
| Preview via valid invite | No | Yes | Yes | Yes |
| View Kameti, schedule, payment history | No | No | Yes | Yes |
| Edit, order, Start, record payments, remove members, invite, Renew | No | No | No | Yes |
| Delete (Processing only) | No | No | No | Yes |

The Manager role cannot be transferred in V1. Losing the Google account means losing management of that Kameti.

## 3. What the rules enforce

Default deny.

**users:** owner only, including delete. Only the app's fields; `displayName` 1–80, `phone` at most 15, `email` at most 320 characters.

**kametis**
- Read: Manager or member.
- Create: only the app's fields; `managerId` is the caller; `processing`; cap a whole number 2–100; `frequencyValue` a whole number 1–365; `memberNames` a map; `memberIds` empty or just the caller. With `renewedFrom`, the caller managed the old Kameti and every member was in it.
- Manager update: `managerId` immutable; `memberCap` 2–100 and never below the member count; the same type checks as create; `version` +1; members can be removed, never added (except the Manager adding or removing themselves while `processing`); `memberOrder` locked once `active`, apart from removing a member.
- Join: `processing`; adds exactly the caller; within cap; changes only `memberIds`, `memberNames` (own entry) and `updatedAt`; and the caller's join record, written when they opened the link, names an invite that is for this Kameti, `active` and unexpired.
- Delete: documents are never removed. The Manager sets `deleted`, while `processing` only.

**joins:** created and deleted by the caller for their own uid; readable by that user and the Manager. This keeps the token hidden from other members. The token is at most 128 characters.

**invites**
- Get by token: any signed-in user. List: creator only.
- Create: only the Manager of that Kameti; expiry at most 7 days.
- Update: creator only, `active` -> `revoked`. No delete.

**periods**
- Read: `managerId` or a uid in `memberIds` on the period (no extra lookups).
- Write: Manager only.
- A period is created only under a started Kameti, with every payment `pending`, only for its members, and no `history`. Afterwards only `payments`, `history` and `memberIds` (shrinking) change; it cannot be deleted, and `history` can only grow. A payment can still change without a new entry, because older installed builds write none; Rules will require one once those builds are gone.

**errors** (crash reports): a signed-in user may create one; nobody may read, list, change or delete them from the app. Exactly `message` (at most 500), `stack` (2000), `path` (100), `version` (40) and a server-timed `createdAt`. There is **no per-user rate limit in the Rules**: the app sends at most one per session, but a signed-in person using their own code could write many and use up the day's free quota or, over days, fill the free storage, after which writes fail until the reports are deleted in the console.

Names and amounts are type- and length-checked; server timestamps are required on `createdAt` of users and kametis, and on `updatedAt` when they are written (except user create).

## 4. Tests

`npm run test:rules` must pass before any deploy. At minimum:

- Signed-out and non-members cannot read a Kameti.
- Contributors cannot write payments, settings or invites.
- A Manager cannot touch another Manager's Kameti.
- Join fails with no, wrong, expired or revoked invite, when full, or after Start.
- Two users cannot both take the last slot.
- Invite tokens cannot be listed by others.
- Crash reports cannot be read back, changed, or carry extra or oversized fields.
- Past periods and payment history cannot be erased.

## 5. App Check and abuse

- reCAPTCHA v3, **enforced** on Firestore in production. Debug tokens are local only and never committed.
- Disable buttons while a write is in flight. Limit input lengths.
- Free tier per day: 50,000 reads, 20,000 writes, 20,000 deletes, 1 GiB stored ([pricing](https://firebase.google.com/docs/firestore/pricing)). When exceeded, requests fail until reset; local data stays readable.

## 6. Sessions and local data

- Sessions persist until sign out. On shared devices, sign out manually.
- Sign out detaches listeners and clears the local copy, after a warning if changes are unsent. A different account signing in on the same device also clears it. The cache is not encrypted; this is an accepted risk.

## 7. Data and privacy

Stored: name, email, phone, membership, payment records. No money moves and no financial credentials are stored. Members see each other's names only. Data is not sold or shared. TLS in transit and encryption at rest are provided by Firebase.

**Crash reports** (`src/core/errors/crashReport.ts`): sent only when signed in and not in mock mode. They hold the error message, code positions, the screen's route with ids removed, the app version and the time; no uid. Before sending, quoted text, links, paths, query strings, email addresses, numbers of phone length, long ids and tokens, and non-Latin text are removed from the message, and the stack is rebuilt from file names and line numbers only. A name written unquoted in Latin letters cannot be recognised, so app code must not put one in an error message. Read them in the Firebase console and delete them there when done.

**Delete my account** (Profile): the person signs in with Google again, then the app removes `users/{uid}`, their join records in Kametis they are in, the Firebase sign-in and this device's copy. Refused in the app while they run or belong to an unfinished Kameti; Rules cannot enforce this, as they cannot search. What stays: their name, uid and payment records in past Kametis; join records for links opened but never joined (token and time only); invites they created (uid and Kameti id). Another device still signed in could write the profile again for up to an hour, until its token expires.

## 8. Backup and recovery

Point-in-time recovery and managed exports need billing, so V1 does not use them. Instead:

- Weekly, run a local Admin SDK script (to be written, `scripts/backup.mjs`) that saves all documents to files. Keep the last four, outside the repo, access restricted: they contain personal data.
- The most recent data you can lose is one week. Restoring is manual.

## 9. Pre-launch checklist

- [ ] Only Google provider enabled
- [ ] §3 implemented; rules tests pass
- [ ] App Check enforced
- [ ] Backup script written and run once, including a trial restore to the emulator
- [ ] Service account keys only in GitHub Actions secrets (the backup key stays off the repo)
- [ ] 2FA on every Firebase Console account
- [ ] Rules and indexes deployed from the repo, never edited in the console
