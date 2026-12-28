# MISAQ e Amanat — Product Requirements Document (PRD)

> **Version:** 1.1 — V1  
> **Date:** December 2026  
> **Status:** Draft

---

## 1. Purpose

MISAQ e Amanat (short name: **MISAQ**) is a mobile-first Progressive Web App (PWA) that digitises Pakistani rotating savings groups (**Kametis**). It gives managers a fast, reliable digital register and gives members instant, self-serve access to their own Kameti information — replacing paper records, manual calculations, and repetitive WhatsApp communication.

---

## 2. Problem Statement

### 2.1 Root Problem

Pakistani Kametis are managed through paper registers, mental arithmetic, and informal WhatsApp updates. This creates two compounding problems:

| Who | Pain |
|-----|------|
| **Manager** | Repeated individual replies to the same basic questions; manual calculations each cycle; error-prone paper records |
| **Member** | No independent access to their own data; must ask the organiser for every question; zero visibility when the organiser is unavailable |

### 2.2 Specific Pain Points

- Members cannot independently answer: *"When is my turn? Have I paid? Who else has paid?"*
- Managers spend disproportionate time on information retrieval, not management.
- Paper registers are lost, damaged, or illegible.
- WhatsApp threads are noisy and unstructured.

### 2.3 What MISAQ Does NOT Solve (V1)

MISAQ is a **record-keeping tool only**. It does not move money, integrate with banks or mobile wallets, or provide financial advice.

---

## 3. Target Users

### 3.1 Kameti Manager / Organiser

- Creates and owns one or more Kametis.
- Manages the member list and turn order.
- Records payments each cycle.
- **Primary technical profile:** Moderate smartphone literacy; likely uses WhatsApp daily.

### 3.2 Kameti Contributor / Member

- Participates in a Kameti run by someone else.
- Needs read-only access to their turn, the current cycle, and payment status.
- **Primary technical profile:** Basic to moderate smartphone literacy; may have low tolerance for complex UI.

### 3.3 Multi-Kameti User

- Participates in multiple Kametis (as manager, contributor, or both).
- Needs a single dashboard without context-switching between apps or registers.

---

## 4. Core Features

### 4.1 Authentication & Onboarding

| # | Requirement |
|---|-------------|
| F-01 | Sign in with Google, or with an email and a password of at least 8 characters. A forgotten password is reset by an emailed link |
| F-02 | First-time users give their name and Pakistani mobile number, and pick one of twelve pictures |
| F-03 | Role (Manager/Contributor) is per-Kameti, not global |
| F-43 | Delete my account, from Profile: removes the profile (name, phone, email), this device's data and the sign-in, after signing in with Google again. Not while the person manages or belongs to an unfinished Kameti. Past Kameti records keep the name |

### 4.2 Home Dashboard

| # | Requirement |
|---|-------------|
| F-04 | Home shows a circle for one Kameti with the days until your turn, then two lists: **I manage** and **I contribute** |
| F-05 | Contributor Kametis are sorted by closest upcoming personal turn |
| F-06 | Each row shows key data (payments, turn, what is due) without opening it. Tapping a face shows that person |

### 4.3 Create Kameti (Manager)

| # | Requirement |
|---|-------------|
| F-07 | Manager provides: name, what each member pays, how often (monthly or weekly) and the number of members |
| F-08 | On creation the Kameti enters **Processing** status and has an invite code, link and QR code |
| F-09 | During Processing the Manager sees seats fill live. The turn order is set on "Who goes first?" by moving people or by **Draw**, and is saved at Start |
| F-10 | Manager can **Start** once the cap is filled, or **Force Start** at any time with the members joined so far; unfilled slots are dropped from the cycle |
| F-33 | Starting requires the first turn date; the system then generates the full turn schedule |
| F-34 | Manager reviews a schedule preview (Member → Turn Date) and can correct details before confirming Start |

### 4.4 Invite & Join

| # | Requirement |
|---|-------------|
| F-11 | Each Kameti has an invite: an 8-character code (no I, O, 0 or 1), shown as XXXX-XXXX, with a link and a QR code |
| F-12 | Link and QR are shareable via any channel (WhatsApp, SMS, in person) — no API integration required |
| F-13 | Recipient scans the QR, types the code or opens the link → signs in → sees the Kameti → confirms → takes a seat as Contributor |
| F-35 | Joining is possible only during Processing and never beyond the member cap, even when two people try for the last slot |

### 4.5 Manager Kameti View

| # | Requirement |
|---|-------------|
| F-14 | Manager sees current cycle with all members and their Paid / Pending status |
| F-15 | Payment recording: open the Kameti → tap **Got it** beside the person |
| F-16 | Payment status uses both symbol and label (checkmark Paid / exclamation Pending), not colour alone |
| F-17 | Full payment history is accessible and preserved; each turn opens to who paid, who is pending and the changes recorded, for the Manager and members |
| F-18 | Manager can remove members: freely during Processing; after Start only a member who has not yet had their turn (later turns move up, past records stay). New members join only by invite during Processing |
| F-19 | Manager can edit Kameti name and amount while preserving history (a recorded turn keeps its amount); frequency locks at Start |

### 4.6 Contributor Kameti View (Read-Only)

| # | Requirement |
|---|-------------|
| F-20 | Contributor sees: Kameti name, contribution amount, frequency, previous/current/next turn, **their own turn date**, countdown to their turn, and their current payment status |
| F-21 | After the contributor's turn has passed, the countdown is replaced with a clear "Your turn has passed" state |
| F-22 | **All turns** shows the full order and dates; **History** shows each turn, who paid and who is pending |
| F-23 | Contributors cannot change Kameti data. They keep only their own name, picture and number up to date |

### 4.7 Kameti Logic Engine

| # | Requirement |
|---|-------------|
| F-24 | System calculates and keeps current: current turn, previous turn, next turn, each member's turn date, countdown, passed/upcoming status, cycle progress, paid/pending counts |
| F-25 | Schedule formula: Start Date + Interval + Members + Turn Order |
| F-26 | Logic is recalculated on the client from stored data (supports offline use) |

### 4.8 Offline-First Architecture

| # | Requirement |
|---|-------------|
| F-27 | All previously synced data is readable offline from a local database |
| F-28 | Supported writes (payment recording, etc.) are queued locally when offline |
| F-29 | Queued operations sync automatically when connectivity returns |
| F-30 | Changes to different details made on two phones are both kept; if both change the same detail, the last one sent wins |
| F-31 | UI shows sync state: Offline → Saved Locally → Syncing → Synced |

### 4.9 Localisation

| # | Requirement |
|---|-------------|
| F-32 | The UI is English only and icon-heavy. Each icon is paired with a short English label |

### 4.10 Cycle Completion & Archive

| # | Requirement |
|---|-------------|
| F-36 | Once every member has received their turn, the Kameti automatically moves to an **Archived** section on the dashboard |
| F-37 | Manager can **Renew** an archived Kameti with one tap: members, amount and frequency are pre-filled and editable; a new start date is required |

### 4.11 Account, Membership & Lifecycle

| # | Requirement |
|---|-------------|
| F-38 | At creation the Manager chooses whether they are also a member. If yes, they count toward the member cap, hold a turn and have payments recorded. This can be changed until Start |
| F-39 | A profile screen lets the user change name, number and picture, and sign out |
| F-40 | A Manager can delete a Kameti only during Processing |
| F-41 | Turn order is locked at Start |
| F-42 | An invite stays valid for 7 days, until revoked, or until Start, whichever comes first. The Manager can make a new one |
| F-44 | A Kameti already running on paper can be added: the pot and number of members (the share must be whole rupees), and the first turn date. Members join by invite; once all have joined, the Manager sets the order and marks who paid for past and current turns |
| F-45 | Everyone in a Kameti sees each other's name, picture and mobile number, and which other Kametis they share |

---

## 5. App Flow

### 5.1 First-Time User

```
Open App → Sign up (Google or email) → Name, mobile and picture → Home
```

### 5.2 Manager: Create a Kameti

```
Home → New → New or Running → Name → Amount → Members → Invite → Seats fill
     → Who goes first? (move or Draw, first turn date) → Start → Active
     → Set Turn Order → Start / Force Start → Set First Turn Date
     → Preview Schedule → Confirm → Active
```

### 5.3 Manager: Invite a Member

```
Kameti (Processing) → Invite → Share code, link or QR
     → Recipient scans, types or opens it → Sign in → Your seat → Join
```

### 5.4 Manager: Record a Payment

```
Home → Kameti → Got it → Saved (+ Sync)
```

### 5.5 Contributor: Check My Turn

```
Home → the circle shows the days left; open the Kameti for the date and amount
```

### 5.6 Contributor: View Full Status

```
Home → Kameti → All turns → History
```

### 5.7 Offline Usage

```
Internet lost → App reads local cache → Changes saved locally & queued
             → Internet restored → Auto-sync → Status: Synced
```

---

## 6. Success Criteria

### 6.1 Usability Benchmarks

> Measured via usability testing with real target users.

| Task | Target |
|------|--------|
| Contributor finds their personal turn date | 90% within 10 seconds |
| Manager records a payment | 90% within 5 seconds |
| Manager creates a Kameti and shares its invite | 85% within 3 minutes |
| User answers core Kameti questions without help | 90% success rate |
| Error rate on critical tasks | < 5% |
| System Usability Scale (SUS) score | >= 80 |

### 6.2 Functional Acceptance Criteria

- A Manager can create a Kameti, generate an invite link, and record payments end-to-end without errors.
- A Contributor can view their turn date, countdown, and payment status within 2 taps of opening the app.
- The app is fully usable (read operations) while offline.
- Payments recorded offline sync correctly when connectivity returns.
- Contributors cannot trigger any write action (enforced at both UI and database rule level).

### 6.3 Core Success Statement

> MISAQ is successful if a Kameti manager can manage their Kameti with measurably less effort, and if a member can answer *"When is my turn?"* and *"Have I paid?"* without asking the organiser.

---

## 7. Business Requirements

### 7.1 Platform

- PWA (React) hosted on Firebase Hosting.
- Free for everyone: no charges to users, and runs entirely on the Firebase free (Spark) tier with no paid services.
- Currency is PKR; timezone is fixed to Asia/Karachi.
- Installable on Android and iOS via browser "Add to Home Screen".
- No native app store submission in V1.

### 7.2 Backend Stack

| Component | Service |
|-----------|---------|
| Authentication | Firebase Auth (Google and Email/Password) |
| Database | Cloud Firestore |
| Access control | Firebase Security Rules |
| API protection | Firebase App Check |
| Offline storage | IndexedDB (Dexie) |

### 7.3 Data & Privacy

- Data stored per user: name, email, mobile number, picture choice, Kameti membership, payment records.
- No financial transactions are processed or stored.
- Data access is scoped per Kameti: only its members and Manager see its records and numbers.
- No user data sold or shared with third parties.

### 7.4 Permissions Model

| Action | Manager | Contributor |
|--------|:-------:|:-----------:|
| Create Kameti (the creator becomes its Manager) | Yes | Yes |
| Edit Kameti details | Yes | No |
| Add / remove members | Yes | No |
| Generate invite link / QR | Yes | No |
| Set turn order, Start / Force Start | Yes | No |
| Renew archived Kameti | Yes | No |
| Record payments | Yes | No |
| View Kameti overview | Yes | Yes |
| View turn schedule | Yes | Yes |
| View payment history | Yes | Yes |
| View personal turn | Yes | Yes |

### 7.5 Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-01 | Dashboard usable within ~2 seconds on a warm cache |
| NFR-02 | Mobile-first (320px and up); a two-sided layout from 1024px |
| NFR-03 | Touch targets >= 48x48px; text readable at 200% size; critical information never colour-only |
| NFR-04 | Offline writes must not be lost on temporary connectivity loss |
| NFR-05 | Security rules enforced server-side — client-side trust is insufficient |
| NFR-06 | UI, business logic, local storage, and sync layer remain modular |

### 7.6 Out of Scope for V1

The following are explicitly excluded to maintain V1 focus:

- Money transfers, mobile wallet integration (Easypaisa / JazzCash), bank APIs
- Push notifications and automatic reminders (the app sends nothing itself; the Manager may share who is still due, names only, in a WhatsApp chat they pick)
- PDF / Excel export
- Boli / bidding Kameti variant
- WhatsApp API integration
- Native Android / iOS packaging

---

## 8. Resolved Questions

| # | Question | Decision |
|---|----------|----------|
| OQ-1 | Can a member be removed mid-cycle? | Only if they have not had their turn (F-18) |
| OQ-2 | Can turn order change after Start? | No (F-41) |
| OQ-3 | Can someone join after Start? | No (F-35) |
| OQ-4 | Is the phone number functional? | Yes: others in the Kameti can see it and call it |
| OQ-5 | Do Contributors see payment history? | Yes |
