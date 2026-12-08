# MISAQ Phase 4 — Documentation draft (Sections 3, 4, 5, 8, references)

Draft for the Word/PDF report. Figma file: https://www.figma.com/design/COsxUOyMRLvFkZOAzSdFf7
Figma pages: Design System, Components, Screens (14 screens, 35 state frames, prototype links), Prototype (unused), Exploration (A/B).
Colours and contrast ratios: see `docs/PHASE4-COLOURS.md` (Section 2.1).

---

## Section 3 — Exploration, A/B and critique (summary)

Three A/B pairs are on the Figma page "Exploration (A/B)".

| Screen | Option A (chosen) | Option B | Reason for A |
|---|---|---|---|
| S-03 Home | Two stacked sections: Kametis I manage / contribute to | Tabs: Contribute / Manage | Matches PRD F-04. Nothing is hidden. One tap less. |
| S-10 Payment tracking | All members in turn order | Pending-first filter | Same order as the paper register. Fewer controls. |
| S-11 Contributor view | Turn date first, countdown as a small chip | Countdown first, date second | The user's question is "When is my turn?". A date is exact. |

### Critique log

Two peers, Ali Khizer and Jazib Subhani, looked at the three A/B pairs and the prototype flows.

| Peer | Screen | Comment | Change made |
|---|---|---|---|
| Ali Khizer | S-03 Home | Preferred A. Everything is on one page. | None. A kept. |
| Jazib Subhani | S-03 Home | Preferred A. Might not notice the second tab in B. | None. A kept. |
| Ali Khizer | S-10 Payments | Preferred A, wanted a quick way to see who has not paid. | Kept the "2 Pending" chip in the summary card. |
| Jazib Subhani | S-10 Payments | Preferred A. Order matches the paper register. | None. A kept. |
| Ali Khizer | S-11 My turn | Liked the countdown in B but wanted the real date too. | Date first; countdown kept as a chip. |
| Jazib Subhani | S-11 My turn | Preferred A. "30 days" needs maths. | None. A kept. |
| Ali Khizer | S-05 Force start | Did not understand "Force start". | Dialog title now "Start without waiting?". |
| Jazib Subhani | S-10 Mark Paid | Wanted a way to fix a wrong tap. | Added the Undo toast. |

### Changes since Phase 3 (lo-fi to hi-fi)

| Change | Why |
|---|---|
| "WhatsApp number" became "Mobile number" | The app does not use any WhatsApp API (F-12). |
| Create wizard became invite/join-pool model; first turn date is set at Start | Matches F-08, F-09, F-33. |
| Force start added | F-10. |
| "Binding" and "guaranteed" wording removed; WhatsApp reminder button removed | MISAQ is a register only. No money moves. |
| Profile opens from the avatar. Bottom nav is Home / Archive | Fewer tabs, simpler. S-13 and S-14 had no lo-fi wireframe. |

### Design v2: less text (after critique)

Critique said the screens had too much text for users with mixed literacy. We cut text to the minimum and moved meaning into shapes, numbers and icons. The old design is kept on the Figma page "v1 archive (old design)". Basis: text-free UI research for low-literacy users (Medhi et al.), CGAP and Easypaisa usability findings, and progressive disclosure (NN/g) [1]-[5].

| Change in v2 | Where | Why |
|---|---|---|
| Short copy: one verb or noun per button and title | All screens | Faster to read, easy to say aloud |
| Dot row (filled = paid) instead of a progress sentence | S-09, S-10, S-14, S-15 | A shape is read faster than a sentence |
| Avatar grid: tap a person to mark Paid; ring colour plus tick or "!" mark | S-10 | One look shows who paid; never colour alone (F-16) |
| List view with swipe-to-mark-Paid | S-10 list | Fast for the Manager; Undo toast replaces the confirm dialog |
| Calendar tile and ring countdown | S-09, S-11 | Date and days left without sentences |
| Turn track (tick = done, star = you, hourglass = coming) | S-12 | One vertical line shows the whole order |
| One question per screen with quick-pick amounts and a stepper | S-04a, S-04b, S-04c, S-16 | Less typing, one decision at a time |
| Big QR code on the invite screen | S-07 | Easiest to share in person |
| Dialogs: title plus one line plus two buttons | Remove member, Delete Kameti | Short and clear; Undo instead of confirm where safe |
| Speaker icon in the app bar | S-10 to S-12 | Slot for a read-aloud button (planned, not built in V1) |
| Back arrow for back, X only to close an edit | App bars | Familiar local pattern |

---

## Section 4 — Screen-by-screen documentation

Common to all screens: 360 × 800 px mobile frame, Plus Jakarta Sans, icon + label on every control (F-32), minimum touch target 44 px, colours from the Colour variable collection. The tables below describe the v1 text; v2 keeps the same elements and purpose but replaces most sentences with the shapes listed in "Design v2" above. Create is split into S-04a name, S-04b amount, S-04c members.

### S-01 Welcome / Google sign-in
| Profile | |
|---|---|
| Purpose | Let the user sign in with one tap. |
| Task | Entry for T1, T2, T3. |
| User | Manager and Contributor. |
| Entry / exit | App start or session expired → S-02 (new user) or S-03 (returning user). |
| Requirements | F-01 |

| Element | Type | Behaviour |
|---|---|---|
| Logo and name MISAQ | Image + text | Static. |
| Three benefit rows (turn date, Paid and Pending, works without internet) | Cards with icon + label | Static. |
| Continue with Google | Primary button | Starts Google sign-in. Shows spinner (Loading). |
| "Secure and private" note | Caption | States that no money moves. |
| Error banner | Toast (Error) | Shown if sign-in fails. Button becomes Try again. |
| Offline banner | Toast (Offline) | Shown without internet. Button disabled. |

### S-02 Your info
| Profile | |
|---|---|
| Purpose | Collect name and mobile number once. |
| Entry / exit | From S-01 (first sign-in only) → S-03. |
| Requirements | F-02 |

| Element | Type | Behaviour |
|---|---|---|
| Back arrow | Icon button | Back. |
| Your name | Input | At least 2 letters. Error text under the field. |
| Mobile number | Input | 11 digits starting 03. Digits only. |
| Info note | Note | Number is shown only inside the Kameti. |
| Continue | Primary button | Disabled until both fields are valid. Shows Saving. |

### S-03 Home
| Profile | |
|---|---|
| Purpose | Show all my Kametis at a glance. |
| Task | Start of T1, T2 (open Kameti), T3 (see my turn). |
| Entry / exit | From S-02, bottom nav. → S-04, S-08, S-09, S-11, S-14, S-13. |
| Requirements | F-04, F-05, F-06, F-31 |

| Element | Type | Behaviour |
|---|---|---|
| App bar: logo, sync pill (Online / Offline), avatar | Bar | Avatar opens S-13. Pill shows sync state. |
| Create, Join | Buttons | Open S-04 and S-08. |
| My next turn hero card | Card | Closest upcoming turn, date, countdown, payment chip. Opens S-11. |
| Kametis I contribute to | Section + Kameti cards | Sorted by closest own turn. |
| Kametis I manage | Section + Kameti cards | Shows Paid count and Pending count. Opens S-09. |
| Bottom navigation | Tabs | Home, Archive. |

### S-04 Create Kameti: details
| Profile | |
|---|---|
| Purpose | Enter the basic Kameti details. |
| Task | T1 step 1. |
| Requirements | F-07, F-38 |

| Element | Type | Behaviour |
|---|---|---|
| Stepper (Details, Members, Preview) | Progress | Shows step 1 of 3. |
| Kameti name, Contribution amount | Inputs | Required. Amount above 0. |
| Frequency | Segmented (Monthly / Weekly) | One choice. |
| Number of members | Input | Member cap. |
| Also a member | Switch row | Manager joins the pool. Can change until Start. |
| Next: invite members | Primary button | Disabled until valid. |
| Draft note | Caption | Saved as a draft automatically. |

### S-05 Members and turn order
| Profile | |
|---|---|
| Purpose | Watch members join and set turn order. |
| Requirements | F-09, F-10, F-18, F-19, F-40, F-41 |

| Element | Type | Behaviour |
|---|---|---|
| Edit (pencil) | App bar icon | Manager only, before Start. Opens S-16. |
| Delete (trash) | App bar icon | Manager only, before Start (F-40). Opens the Delete Kameti dialog. |
| Join count | Count + progress | "7/10", spots open. |
| Member grid | Numbered circles | Tap a member to remove them (confirm dialog). Open spots open S-07. |
| Invite | Primary button | Opens S-07. |
| Start with n members | Secondary button | Shown from 2 members. Opens S-06. |
| Start | Primary button | Replaces both when the cap is full. |

### S-06 Schedule preview
| Profile | |
|---|---|
| Purpose | Check dates before starting. |
| Requirements | F-25, F-33, F-34 |

| Element | Type | Behaviour |
|---|---|---|
| First turn date | Input | Required. |
| Summary | Card | Amount, frequency, members. |
| Schedule list | Rows | Turn number → member → date, with up and down arrows to change the order. |
| Confirm check | Checkbox | "Details are correct". |
| Confirm and start | Primary button | Opens Start dialog. Locks order. |

### S-07 Invite sheet
| Profile | |
|---|---|
| Purpose | Share the link or QR. |
| Requirements | F-11, F-12, F-42 |

| Element | Type | Behaviour |
|---|---|---|
| Header with joined count | Text + badge | "7 / 10". |
| Link + Copy | Row + button | Copies link. Toast "Link copied". |
| Share on WhatsApp, SMS, Show QR | Buttons | Use the phone's share function. No API. |
| Validity note | Caption | 7 days or until Start. |
| Make a new link | Text button | Creates a new link. The old link stops working. |
| Done | Text button | Closes sheet. |

### S-08 Join Kameti
| Profile | |
|---|---|
| Purpose | Review a Kameti and confirm joining. |
| Requirements | F-13, F-35 |

| Element | Type | Behaviour |
|---|---|---|
| Invitation header | Text | Shows link source. |
| Invite card | Card | Kameti name, amount, frequency, organiser. |
| Role note | Note | You will join as a member (read-only). |
| Accept and join | Primary button | Joins. Shows Joining. Disabled if link expired. |
| Decline | Text button | Leaves. |
| Signed in as | Caption | Shows account. |

### S-09 Manager hub
| Profile | |
|---|---|
| Purpose | Manager's main view of one Kameti. |
| Requirements | F-14, F-19, F-24 |

| Element | Type | Behaviour |
|---|---|---|
| Header: name, status | Text + badge | Active. |
| Cycle progress | Card | Cycle and paid counts. |
| Turn recipient | Card | Who receives this period. |
| Record payments (8/10) | Primary button | Opens S-10. |
| Invite, Schedule | Buttons | Open S-07 and S-12. |
| Members, History, Edit details | Text buttons | Open S-17, S-15, S-16. |
| Note | Caption | Explains what the app does not do. |

### S-10 Payment tracking
| Profile | |
|---|---|
| Purpose | Mark each member Paid or Pending. |
| Task | T2. |
| Requirements | F-15, F-16, F-17, F-28, F-31 |

| Element | Type | Behaviour |
|---|---|---|
| Summary card | Card | Total collected, Paid and Pending chips, segmented bar. |
| Member rows | Rows | Avatar, name, turn, status badge (icon + label). |
| Status badge | Button | Tap opens Mark-paid dialog. |
| Collapsed "4 more paid" | Text | Reduces scrolling. |
| Sync status bar | Status | Offline → Saved locally → Syncing → Synced. |
| Saved toast | Toast (Success) | Shows Undo for a few seconds. |

### S-11 Contributor view
| Profile | |
|---|---|
| Purpose | Show my turn date and payment status. Read-only. |
| Task | T3. |
| Requirements | F-20, F-21, F-23 |

| Element | Type | Behaviour |
|---|---|---|
| Organiser line and status | Text + badge | Static. |
| Your turn card | Card | Date, turn number, countdown chip, total. |
| This period card | Card | Turn recipient, my payment status with date. |
| View all turns | Secondary button | Opens S-12. |
| Help line | Caption | Organiser's phone. |
| No edit controls | — | By design. |

### S-12 Turn timeline
| Profile | |
|---|---|
| Purpose | Full schedule. |
| Requirements | F-22, F-24 |

| Element | Type | Behaviour |
|---|---|---|
| Summary | Text | Members and amount. |
| Timeline items | List | Turn, date, name. Own turn highlighted. Past turns marked Passed. |
| Footnote | Caption | Dates are calculated automatically. |

### S-13 Profile and settings
| Profile | |
|---|---|
| Purpose | Edit name and phone. Sign out. |
| Requirements | F-39 |

| Element | Type | Behaviour |
|---|---|---|
| Avatar and name | Display | Static. |
| Name, Mobile number, Email | Inputs | Email read-only. |
| Save | Primary button | Shows Saved toast. |
| Sign out | Text button | Opens confirm dialog. |

### S-14 Archive
| Profile | |
|---|---|
| Purpose | Finished Kametis. |
| Requirements | F-36, F-37 |

| Element | Type | Behaviour |
|---|---|---|
| Finished Kametis list | Kameti cards | Read-only history. |
| Renew | Button | Pre-fills members, amount, frequency. New start date required. |
| Note | Caption | Explains Renew. |
| Bottom navigation | Tabs | Archive active. |

### S-15 Payment history
| Profile | |
|---|---|
| Purpose | See every past month and how many paid. |
| Entry / exit | From S-09 History. Back arrow. |
| Requirements | F-17 |

| Element | Type | Behaviour |
|---|---|---|
| Info banner | Note | Every recorded payment is kept. |
| Month cards | List | Month, Paid count, chip Current or Complete. |
| Footnote | Caption | Past months cannot be lost by mistake. |

### S-16 Edit Kameti details
| Profile | |
|---|---|
| Purpose | Change name, amount, frequency. |
| Entry / exit | Before Start: from the S-05 pencil, back to S-05 after Save. After Start: from S-09 Edit details, back to S-09. |
| Requirements | F-19, F-38 |

| Element | Type | Behaviour |
|---|---|---|
| Close (X) | Icon button | Leaves without saving. |
| Name, amount, number of members | Inputs | Same rules as S-04. |
| Frequency | Segmented | Monthly / Weekly. |
| I am also a member | Switch | Allowed until Start. |
| Save changes | Primary button | Saves. History is kept. |

### S-17 Members
| Profile | |
|---|---|
| Purpose | See all members and who has paid this month. |
| Entry / exit | From S-09 Members. Back arrow. |
| Requirements | F-22 |

| Element | Type | Behaviour |
|---|---|---|
| Summary banner | Note | Number of members and amount. |
| Member cards | List | Turn number, name, chip Paid or Pending. Own row highlighted. |
| Footnote | Caption | Explains the chips. |

---

## Section 5 — States and errors

### Per-screen state matrix (Figma "Screens" page, frames below the default screens)

| Screen | Loading | Empty | Error / validation | Offline | Success / other |
|---|---|---|---|---|---|
| S-01 | Signing in | — | Sign-in failed | Disabled button | — |
| S-02 | Saving | — | Validation error | — | — |
| S-03 | Skeleton | Both sections empty | — | Offline banner | — |
| S-04 | — | — | Validation error | — | — |
| S-05 | — | No members yet | — | — | Force-start dialog, Remove dialog, Delete Kameti dialog |
| S-06 | Starting | — | — | — | Start dialog |
| S-07 | — | — | — | — | Link copied |
| S-08 | Joining | — | Link expired | — | — |
| S-09 | Skeleton | — | — | Offline banner | — |
| S-10 | — | — | — | Saved on this phone | Mark-paid dialog, Saved with Undo |
| S-11 | — | Not started | — | Offline banner | Turn passed |
| S-12 | Skeleton | — | — | — | — |
| S-13 | — | — | — | — | Sign-out dialog, Saved |
| S-14 | — | No finished Kametis | — | — | — |

### App-wide states

| State | What the user sees | What the user can do | Frame |
|---|---|---|---|
| First use | Welcome message | Get started | App-wide 1 |
| No internet | Offline banner, saved data still readable | Try again | App-wide 2 |
| Server error | "Something went wrong on our side", data is safe | Try again | App-wide 3 |
| Session expired | "Your session has ended", nothing lost | Sign in again | App-wide 4 |
| Permission denied | Camera is off (QR scan) | Open settings, or paste the link | App-wide 5 |

### v2 state frames (Figma "Screens and Prototype", bottom rows)
Loading (skeleton), Empty (Home: "No Kameti yet" + Create), Offline ("Saved offline"), Error ("Not saved. Try again."), Marked Paid ("Paid · Undo"), Turn passed, Dialog Remove member, Dialog Delete Kameti, Session expired ("Signed out"), No access.

### Confirmations and Undo
Dialogs: Remove member, Force start, Start Kameti, Delete Kameti, Sign out. Mark Paid has no dialog in v2: it saves at once and shows an Undo toast. Each dialog names the action and the person or Kameti, with Cancel on the left and the action on the right.

Error message rules: say what happened, say what to do, no codes, never colour alone (icon + text).

---

## Section 8 — Requirements coverage (PRD F-01 to F-42)

Key: **S** = shown in Figma screens. **L** = logic only (no screen), done in the app. 

| Req | Covered by | Type |
|---|---|---|
| F-01 | S-01 | S |
| F-02 | S-02 | S |
| F-03 | S-03 (two sections), S-09 vs S-11 | S |
| F-04 | S-03 | S |
| F-05 | S-03 (sort order) | S + L |
| F-06 | S-03 cards | S |
| F-07 | S-04 | S |
| F-08 | S-05, S-07 | S + L |
| F-09 | S-05 | S |
| F-10 | S-05 | S |
| F-11 | S-07 | S |
| F-12 | S-07 | S |
| F-13 | S-08 | S |
| F-14 | S-09, S-10 | S |
| F-15 | S-10 + Mark-paid dialog | S |
| F-16 | Status badge component | S |
| F-17 | **Gap: payment history list not yet designed** | — |
| F-18 | S-05 Remove dialog | S |
| F-19 | **Gap: edit-details screen not yet designed** | — |
| F-20 | S-11 | S |
| F-21 | S-11 Turn passed | S |
| F-22 | S-12 (timeline). Members and history lists partly | S |
| F-23 | S-11 has no edit controls | S |
| F-24 | S-09, S-11, S-12 | S + L |
| F-25 | S-06 | S + L |
| F-26 | App logic | L |
| F-27 | App logic, Offline frames | S + L |
| F-28 | S-10 Saved offline | S + L |
| F-29 | App logic | L |
| F-30 | App logic | L |
| F-31 | Sync pill, S-10 status bar | S |
| F-32 | All screens (icon + label) | S |
| F-33 | S-06 | S |
| F-34 | S-06 | S |
| F-35 | App logic, S-08 | L |
| F-36 | S-14 | S + L |
| F-37 | S-14 Renew button | S |
| F-38 | S-04 switch | S |
| F-39 | S-13 | S |
| F-40 | S-05 delete icon (before Start only) + Delete Kameti dialog | S |
| F-41 | S-06 Confirm and start, S-05 | S + L |
| F-42 | S-07 note. **Gap: "make a new link" button not drawn** | S |

**Gaps closed (new Figma screens):** F-17 → S-15 Payment history; F-19 → S-16 Edit Kameti details; F-22 → S-17 Members; F-42 → "Make a new link" on S-07; F-40 → delete icon on S-05. S-09 now has Members, History and Edit details buttons. Update the Section 4 tables for S-07 and S-09 and add S-15 to S-17 when writing the final report.

---

## References (IEEE style, to check before submission)

[1] B. Shneiderman, C. Plaisant, M. Cohen, S. Jacobs and N. Elmqvist, *Designing the User Interface: Strategies for Effective Human-Computer Interaction*, 6th ed. Pearson, 2016.
[2] W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[3] J. Nielsen, "10 Usability Heuristics for User Interface Design," Nielsen Norman Group, 2020. [Online]. Available: https://www.nngroup.com/articles/ten-usability-heuristics/
[4] D. Norman, *The Design of Everyday Things*, revised ed. Basic Books, 2013.
[5] Google, "Material Design 3." [Online]. Available: https://m3.material.io/

Check each reference is actually cited in the text, and open every link once.

## Credits and AI declaration
- Icons: Lucide (ISC licence). Font: Plus Jakarta Sans (SIL Open Font Licence).
- Generative AI: Claude (Anthropic) helped build the Figma file and draft this text. All content was reviewed by the team. **Check your course's AI-use rules and edit this line to match.**
