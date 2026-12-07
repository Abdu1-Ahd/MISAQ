**Total Marks: 100 \+ 10 Bonus (scaled to 05 of the 25 Project marks)** 

**Department of Computer Science**

| Submission Instructions:  o Same group, same project: continue from your Phase 3 wireframes. Every hi-fi screen must grow out of  a Phase 3 lo-fi screen.  o What to submit: one Word file (.docx) and its PDF export in a single zip named   XXXX\_XXXX\_XXXX\_P4.zip, using the three roll numbers. Source code goes on GitHub, not in the zip. o Where to submit: only the group leader uploads the zip on Google Classroom. All three names and roll  numbers must appear on the cover page.  o Links required in Section 1: Figma design file and Figma prototype (view-only), GitHub repository  (public, or shared with the instructor), the app (APK, TestFlight or live URL) and a 3–5 minute demo  video. A link that asks for access gets zero for every section that depends on it.  o Own design only: build your own colours, type and components. Free icons, fonts and stock photos are  allowed if credited (e.g. Google Fonts, Material Icons, Iconify, Unsplash). Use real content — no lorem  ipsum.  o Demo and viva: every member must be able to demo the app and explain any screen, design decision or  line of code.  o Formatting: Cambria 11pt, single line spacing, justified text, bold headings. Number and caption every  figure and table (Figure 1, Table 1, …).  o References: cite at least three sources in IEEE style, including the course textbook.  o Late submission: 10% deduction per day; no submission is accepted after three days. |
| :---- |

| Section 1 — Group Details and Links  | 05 |
| :---- | ----: |

| Sr.  | Roll Number  | Name  | Section  | Main Contribution in Phase 4 |
| ----- | ----- | ----- | ----- | ----- |
| 1 |  |  |  |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |

| Project Title |  |
| ----- | :---- |
| Platform and frame size  | e.g. Android phone, 360 × 800 |
| Changes since Phase 3  | Write “None” if nothing changed. |
| **Figma design file (view-only)** |  |
| **Figma prototype (view-only)** |  |
| **GitHub repository** |  |
| App link (APK / TestFlight / live URL)  | Write “Not built” if there is no app. |
| Demo video (3–5 min)  | Google Drive or unlisted YouTube link |
| Generative AI declaration  | Tool, prompt and purpose (design and code). Write “None” if not used. |

| Section 2 — Design System and Style Guide  | 10 |
| :---- | ----: |

A design system keeps every screen consistent (Golden Rule 1). Build it in a separate “Design System”  page of your Figma file and paste exports here. 

**2.1 Colours** 

o Give each colour a role, not just a hex code. Check contrast with a Figma contrast plugin or  WebAIM: normal text needs at least 4.5:1 and large text at least 3:1 (WCAG 2.2 AA).  
o Never use colour alone to show meaning: an error needs an icon or text as well as red. 

| Colour Name  | Hex  | Used For  | Text on It  | Contrast Ratio  | Passes AA? |
| ----- | ----- | ----- | ----- | ----- | ----- |
| ***Primary***  | *\#1F5FAE*  | *Main buttons, active tab*  | *White*  | *6.4:1*  | *Yes* |
| **Secondary** |  |  |  |  |  |
| **Background** |  |  |  |  |  |
| **Text** |  |  |  |  |  |
| **Error** |  |  |  |  |  |
| **Success** |  |  |  |  |  |
| **Disabled** |  |  |  |  |  |

**2.2 Typography, Spacing and Icons** 

| Style  | Font  | Size / Weight  | Used For |
| ----- | ----- | ----- | ----- |
| ***Heading 1***  | *Inter*  | *24 / Bold*  | *Screen titles* |
| **Heading 2** |  |  |  |
| **Body** |  |  |  |
| **Caption** |  |  |  |
| **Button** |  |  |  |

o Body text at least 16 px (or 14 sp on Android). If you support Urdu, name the Urdu font and show  one screen in Urdu. 

o State your spacing system (e.g. multiples of 8 px), grid and icon set. 

**2.3 Components** 

o Build every repeated element as a Figma component with variants for its states. At minimum:

| Component  | Variants Required |
| ----- | ----- |
| **Button**  | Primary, secondary, text · default, pressed, disabled, loading |
| **Input field**  | Default, focused, filled, error (with message), disabled |
| **Navigation**  | Bottom tab bar or top bar with the active item shown |
| **Card / list item**  | Default, pressed, with and without image |
| **Feedback**  | Toast or snackbar, dialog, empty-state block, loading indicator |

| Section 3 — Design Exploration, Critique and Selection  | 15 |
| :---- | ----: |

Do not stop at your first hi-fi idea. Explore options, collect critique, and explain why the final UI was  chosen. 

**3.1 Phase 3 Feedback Addressed** 

| Feedback from Phase 3 (Critique, User Check,  Instructor) | What We Changed in Hi-Fi  | Screen(s) |
| ----- | ----- | ----- |
|  |  |  |
|  |  |  |
|  |  |  |

**3.2 Design Alternatives** 

o For at least three key screens (Home and the main screen of two core tasks), design two different  hi-fi versions, A and B. Paste A and B side by side as one figure per screen. 

o Versions must differ in a real decision (layout, navigation, order, input method), not only in colour. 

**3.3 Critique** 

o Collect critique on A and B from at least two sources: another group (“I like…, I wonder…, What  if…”), at least three target users (a quick preference test: “Which would you use to pay a bill, and  why?”), or the instructor in lab. 

o Record what each source said. Users’ reasons matter more than their votes. 

**3.4 Selection and Justification** 

| Screen  | Critique of A  | Critique of B  | Selected (A / B  / Mix) | Why — Evidence and   Principle |
| ----- | ----- | ----- | ----- | ----- |
| *Home*  | *Users liked the quick action grid; one found  icons unclear* | *Peer group: list of bills  is easier to scan; 2 of  3 users preferred it* | *Mix: B’s list \+   A’s labelled   icons* | *Persona B reads slowly, so  labels are added to icons  (Recognition rather than  recall, Nielsen \#6)* |
|  |  |  |  |  |
|  |  |  |  |  |

o Every justification must name the evidence (who said what) and one principle: a Golden Rule  (Shneiderman Ch. 3), a Nielsen heuristic, a Gestalt law, Fitts’s Law or Hick’s Law.

| Section 4 — Screen-by-Screen Documentation  | 25 |
| :---- | ----: |

This is the heart of Phase 4\. Document every screen of your app, in sitemap order, so a reader  understands what each screen is for, what every element does and what happens in every situation — without opening Figma. 

o **Copy the two tables below once for every screen.** The grey example shows the level of detail  expected; delete it before submitting. 

**4.1 Screen Profile** 

| Field  | What to Write |
| ----- | ----- |
| **Screen ID and name**  | *S-01 Login (same ID and label as the Phase 2 sitemap)* |
| **Hi-fi design**  | *Figure 12 — default state. Each other state gets its own figure.* |
| **Purpose**  | *Lets a returning user sign in with their phone number and password.* |
| **Persona and user story**  | *Persona A (Hamza), Persona B (Chacha Rehmat) · US-01* |
| **How the user arrives**  | *App launch when signed out; “Log in” on the Welcome screen; after session  expiry.* |
| **Where the user can go**  | *Home (S-03) on success; Forgot Password (S-02); Sign Up (S-10). Android back  closes the app.* |
| **Primary action**  | *“Log in” button — full width, bottom of the form, within thumb reach.* |
| **States designed**  | *Default, field focused, validation error, loading, wrong password, account  locked, offline (Figures 12–18).* |
| **Exact messages shown**  | *“Enter an 11-digit mobile number, e.g. 03001234567.” · “Wrong password. 2  attempts left.” · “No internet. Check your connection and try again.”* |
| **Accessibility**  | *Contrast 6.4:1; touch targets 48 × 48 dp; labels above fields, not placeholder only; password show/hide; Urdu toggle.* |
| **Design rationale**  | *Phone number instead of email because 14 of 18 survey users had no email they  check (Phase 2). Error text sits under the field it belongs to (Prevent errors,  Golden Rule 5).* |
| **Critique received and   response** | *Peer group: “Forgot password is too small.” → Changed to a 48 dp text button.  User P2 tried to log in with a CNIC → Added a hint line under the field.* |
| **Change from lo-fi (Phase 3\)**  | *Language toggle moved from the menu to the top right, after the Phase 3 user  check.* |
| **Built in the app?**  | *Yes — all states except “account locked” (Figma only).* |

**4.2 Elements and Functionality** 

o List every interactive element on the screen and exactly what it does, including its rules and  validation.

| Element  | Type  | What It Does  | Rules / Validation  | Feedback to User |
| ----- | ----- | ----- | ----- | ----- |
| *Mobile number*  | *Input (numeric  keypad)* | *Takes the user’s phone  number* | *Required; 11 digits;  starts with 03* | *Red border \+   message under field  on blur* |
| *Password*  | *Input \+ eye icon*  | *Takes the password; eye  shows or hides it* | *Required; min. 8   characters* | *Error message under  field* |
| *Log in*  | *Primary button*  | *Submits the form*  | *Disabled until both  fields are valid* | *Spinner in button   while loading; then  Home or error* |
| *Forgot password?*  | *Text button*  | *Opens S-02*  | *—*  | *Screen changes* |
| *اااا / English*  | *Toggle*  | *Switches the app   language* | *Choice is remembered*  | *All labels change at  once* |

| Section 5 — States, Feedback and Error Handling  | 10 |
| :---- | ----: |

Users meet every state of a screen, not only the perfect one. This section proves nothing was forgotten. 

**5.1 State Coverage Matrix** 

o For every screen, write the figure number of each state, or “N/A” with a short reason. Every  screen must have at least default and one other state. 

| Screen  | Default  | Empty  | Loading  | Error  | Success  | Disabled  | Offline |
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| *S-01 Login*  | *Fig 12*  | *N/A —  form* | *Fig 15*  | *Fig 14, 16*  | *→ Home*  | *Fig 13*  | *Fig 18* |
|  |  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |  |

**5.2 App-Wide States** 

o Design how the whole app behaves in these situations, with one figure each:

| Situation  | What the User Sees  | Way Forward Offered  | Figure |
| ----- | ----- | ----- | ----- |
| **First use / onboarding** |  |  |  |
| **No internet** |  |  |  |
| **Server error** |  |  |  |
| **Session expired** |  |  |  |

| Situation  | What the User Sees  | Way Forward Offered  | Figure |
| ----- | ----- | ----- | ----- |
| **Permission denied (camera,  location, notifications)** |  |  |  |

**5.3 Feedback and Confirmation** 

o Show how the app confirms every important action (Golden Rule 3: offer informative feedback;  Golden Rule 4: design dialogs to yield closure). 

o Show a confirmation dialog for every action that is risky or cannot be undone (delete, pay,  submit), and an undo where possible (Golden Rule 6: permit easy reversal of actions). o Write error messages in plain words that say what went wrong and how to fix it — never “Error  500” or “Invalid input”. 

| Section 6 — Interactive Figma Prototype  | 10 |
| :---- | ----: |

o Link your hi-fi screens into a clickable prototype in Figma. Each core task from Phase 3 must be a  named flow with its own starting point. 

o Include at least one error path and one empty state in the prototype — not only the happy path. o Use overlays for dialogs, toasts and bottom sheets; use “Back” interactions so the user is never  stuck. 

| Flow Name  | Start Screen  | End Screen  | Taps   Needed | Error / Empty Path  Included | Interactions Used |
| ----- | ----- | ----- | ----- | ----- | ----- |
| *T1 Pay a bill*  | *S-03 Home*  | *S-06 Receipt*  | *4*  | *Yes — payment   failed* | *On tap, overlay,   smart animate* |
|  |  |  |  |  |  |
|  |  |  |  |  |  |

| Section 7 — Working Application  | 20 |
| :---- | ----: |

Turn the Figma design into a real application. The front end is required; a working back end is optional  but strongly recommended and earns up to 10 bonus marks. 

**7.1 What Must Be Built (Required)** 

o **Screens:** every screen of the three core tasks, matching the Figma design (colours, type, spacing,  components). 

o **Navigation:** the real flow between screens, including back behaviour.  
o **Validation and states:** the same validation rules, messages and loading, empty and error states as  in Section 5\. 

o **Data:** without a back end, use local or mock data (a JSON file or local storage) so every screen  shows realistic content. 

o **Any technology:** Flutter, React Native, Kotlin, Swift, React, Vue, Laravel, or HTML/CSS/JS. 

**7.2 Technology Stack** 

| Front end |  |
| :---- | :---- |
| **Back end (if any)** |  |
| **Database (if any)** |  |
| **Hosting / build** |  |
| **Main libraries** |  |

**7.3 Feature Status** 

o Be honest. A feature marked “Working” that does not work in the demo loses its marks. 

| Feature / User Story  | Screen(s)  | Status (Working /  Partly / Not Built) | Front End Only or  With Back End | Notes |
| ----- | ----- | :---- | ----- | ----- |
|  |  |  |  |  |
|  |  |  |  |  |
|  |  |  |  |  |
|  |  |  |  |  |

**7.4 Figma vs App Comparison** 

o For at least five screens, paste the Figma design and the app screenshot side by side in one figure.  List every difference and why it exists.

| Screen  | Difference Between Figma and App  | Reason  | Will Be Fixed by  Phase 5? |
| ----- | ----- | ----- | ----- |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |

**7.5 Repository and Demo** 

o The GitHub README must explain how to install and run the app, list the test login (if any), and  name who built what. 

o The 3–5 minute demo video must show each core task from start to finish, at least one error state  and one empty state, with every member speaking. 

**7.6 Back End (Optional — up to 10 Bonus Marks)** 

o Real data storage, user sign-up and login, and server-side validation (never trust the app alone).  Firebase, Supabase, Node/Express, Django or Laravel are all fine. 

o Never put passwords, API keys or database credentials in the GitHub repository. Use environment  variables. 

| Endpoint / Function  | Method  | Purpose  | Screen That Uses It |
| ----- | ----- | ----- | ----- |
| */api/bills*  | *GET*  | *Returns the user’s unpaid bills*  | *S-03 Home* |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |

| Database Table / Collection  | Main Fields  | Purpose |
| ----- | ----- | ----- |
|  |  |  |
|  |  |  |
|  |  |  |

| Section 8 — Requirements Coverage and Readiness for Phase 5  | 05 |
| :---- | ----: |

**8.1 Requirements Coverage** 

o Show where every functional requirement from Phase 1 (as updated in Phase 2\) lives in the design  and the app.

| FR-ID  | Requirement  | Screen(s)  | In Figma?  | In App? |
| ----- | ----- | ----- | ----- | ----- |
| FR-01 |  |  |  |  |
| FR-02 |  |  |  |  |
| … |  |  |  |  |

**8.2 Usability Targets for Phase 5** 

o Copy your measurable usability targets from Phase 1 (Section 11.2). For each, explain which  design decision supports it. Phase 5 will test the app against them. 

| Usability Target (Phase 1\)  | Design Decision That Supports It  | How It Will Be Measured in  Phase 5 |
| ----- | ----- | ----- |
| *New user pays a bill in under 60 s*  | *Unpaid bills listed on Home; pay in 4  taps* | *Timed task with 5 users* |
|  |  |  |
|  |  |  |

| References — IEEE Style (mandatory)  | — |
| :---- | ----: |

o At least three sources, each cited in the text as \[1\], \[2\], … Include the course textbook  (Shneiderman et al., Designing the User Interface, 6th ed.) and credit every icon set, font and  photo source you used. 

**Submission Checklist** 

□ All links in Section 1 open without asking for access. 

□ Design system page with colours (contrast checked), type, spacing and components with variants. □ Two hi-fi versions for three key screens, critique from two sources, and the selection justified. □ Screen profile and elements table for every screen. 

□ State matrix complete; app-wide states designed. 

□ Clickable Figma prototype with each core task as a named flow, including error and empty paths. □ Working app for the three core tasks, Figma vs app comparison, README and demo video. □ Back end documented (only if built, for bonus marks). 

□ Requirements coverage and usability targets for Phase 5\. 

□ Zip named XXXX\_XXXX\_XXXX\_P4.zip with the .docx and .pdf, uploaded on Google Classroom. 

**Evaluation Rubric** 

**Note:** bonus marks are added to the Phase 4 total, which is capped at 100 before scaling.

| Section  | Marks |
| ----- | ----- |
| 1\. Group details and links  | 05 |
| 2\. Design system and style guide  | 10 |
| 3\. Design exploration, critique and selection  | 15 |
| 4\. Screen-by-screen documentation  | 25 |
| 5\. States, feedback and error handling  | 10 |
| 6\. Interactive Figma prototype  | 10 |
| 7\. Working application  | 20 |
| 8\. Requirements coverage and readiness for Phase 5  | 05 |
| **Total**  | **100** |
| *Bonus: working back end (7.6)*  | *\+10* |

**Marking Guide for Sections 4 and 7**

| Criterion  | Marks  | Full Marks  | Low Marks |
| ----- | ----- | ----- | ----- |
| **4\. All screens documented**  | 06  | Every sitemap screen has both tables  filled | Several screens missing or  skipped |
| **4\. Elements and   functionality** | 06  | Every interactive element listed with its  rules and feedback | Only a description of the  screen |
| **4\. States and messages**  | 05  | All states shown as figures, with exact  message text | Default state only |
| **4\. Rationale and critique**  | 05  | Each screen’s decisions tied to evidence  and a principle; critique answered | “We liked it” as the reason |
| **4\. Accessibility**  | 03  | Contrast, touch targets, labels and  language covered | Not mentioned |
| **7\. Matches Figma**  | 06  | Screens look and behave like the design  | Large unexplained   differences |
| **7\. Core flows work**  | 06  | All three tasks complete in the demo  | Flows broken or faked |
| **7\. States and validation in  code** | 04  | Loading, empty, error and validation all  work | Happy path only |
| **7\. README and demo   video** | 04  | Runs from the README; clear video  with every member | Missing or does not run |
| **Bonus: back end**  | \+10  | Real database, login and server-side  validation; no secrets in the repo | — |

