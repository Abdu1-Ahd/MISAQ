# **MISAQ**

## *A Simple & Transparent Kameti Management PWA*

> **Project Type:** Applied Human-Computer Interaction (AHCI)  
> **Platform:** React + Progressive Web App (PWA)  
> **Backend:** Firebase  
> **Target:** Pakistani Kameeti/Qameeti users

---

# **1. Project Overview**

**MISAQ** is a mobile-first application for managing Pakistani **Kametis/Qametis**, a rotating savings system.

Traditional Kametis are often managed through **paper registers, manual calculations, and WhatsApp messages**. This creates confusion for members and extra work for organizers.

**MISAQ** provides a **simple digital register** where managers can manage Kametis while members can independently check their:

* **Turn date**  
* **Payment status**  
* **Current Kameti status**  
* **Complete turn schedule**  
* **Kameti progress**

### **Core Goal**

> **Reduce confusion, repetitive communication, manual work, and cognitive load in Kameti management.**

---

# **2. HCI Problem**

## **Current Problem**

Kameti members frequently ask:

> *"Meri bari kab hai?"*  
> *"Kis ki bari hai?"*  
> *"Maine payment ki hai?"*  
> *"Kitne logon ne payment ki hai?"*

The organizer must repeatedly check registers, perform calculations, and respond to members.

### **Current Workflow**

**Paper Register → Manual Calculation → WhatsApp Update → Member Question → Organizer Searches → Organizer Replies**

### **MISAQ Workflow**

**Open App → Select Kameti → Immediately See Turn, Payment & Status**

---

# **3. Target Users**

## **Primary Users**

### **1. Kameti Manager / Organizer**

Responsible for:

* Creating Kametis  
* Managing members  
* Setting turn order  
* Recording payments  
* Maintaining Kameti records

**Main problems:** manual work, calculations, repeated questions, and record management.

### **2. Kameti Contributor / Member**

Participates in someone else's Kameti.

Needs to quickly see:

* Their turn  
* Current turn  
* Payment status  
* Kameti schedule  
* Overall progress

**Main problem:** dependence on the organizer for basic information.

### **3. Multi-Kameti User**

A person who participates in multiple Kametis and needs one place to manage and view them.

---

# **4. Proposed Solution**

MISAQ provides a **simple, transparent, mobile-first digital register**.

### **For Managers**

* Create Kametis  
* Manage members  
* Generate schedules  
* Invite members  
* Record payments  
* View payment history  
* Monitor Kameti progress

### **For Contributors**

* View Kameti information  
* See personal turn  
* See countdown  
* Check payment status  
* View complete schedule  
* See paid/pending members

**Contributors are read-only** and cannot modify Kameti records.

---

# **5. Platform & Technology**

* **React**  
* **PWA**  
* **Firebase Authentication**  
* **Cloud Firestore**  
* **Firebase Hosting**  
* **Firebase App Check**  
* **Firebase Security Rules**  
* **Local Database**  
* **Offline-first architecture**

### **Authentication**

* Google Sign-In only  
* First login → Name setup → Home  
* Store name and email  
* No global Manager/Contributor accounts  
* Role is determined **per Kameti**

---

# **6. Home Dashboard**

The Home screen is the main navigation point.

### **Header**

* User name  
* Email  


### **Dashboard**

Shows:

1. **Kametis I Manage**  
2. **Kametis I Contribute To**

Contributor Kametis are sorted by the **closest upcoming personal turn**.

Each card should show important information without requiring unnecessary navigation.

---

# **7. Contributor Experience**

The contributor receives a **read-only** view.

### **Kameti Overview**

Display:

* Kameti name  
* Contribution amount  
* Frequency  
* Previous turn  
* Current turn  
* Next turn  
* **Your turn**  
* Turn date  
* Countdown  
* Current payment status

### **Learn More**

Shows:

* Complete turn timeline  
* All members  
* Paid members  
* Pending members  
* Current period  
* Payment history  
* Relevant dates

### **After the Turn**

The countdown changes into a clear completed state:

> **Your turn has passed**

---

# **8. Manager Experience**

Managers receive additional controls.

### **Manager Can**

* Add/remove members  
* Edit Kameti details  
* Set contribution amount  
* Set start date  
* Set frequency  
* Define turn order  
* View schedule  
* Record payments  
* View payment history  
* Invite members

### **Payment Workflow**

Payment recording should be extremely fast:

**Open Kameti → Current Period → Member → Mark Paid**

Use clear states:

* **✓ Paid**  
* **! Pending**

Important information should **not depend only on color**.

---

# **9. Create & Join Kameti**

## **Create Kameti**

Manager enters:

* Kameti name  
* Contribution amount  
* Start date  
* Number of members  
* Turn order  
* Frequency/interval

The system automatically generates the schedule.

### **Schedule Preview**

Before creating the Kameti, the manager reviews:

**Member → Turn Date**

and can correct mistakes before confirming.

---

## **Invite & Join**

1. Manager generates a unique invite link.  
2. Manager shares it through WhatsApp/SMS/etc.  
3. User opens the link.  
4. User signs in with Google.  
5. User confirms joining.  
6. User becomes a **Contributor**.

No WhatsApp API is required.

---

# **10. Kameti Logic**

MISAQ automatically calculates:

* Current turn  
* Previous turn  
* Next turn  
* Each member's turn date  
* User's turn date  
* Countdown  
* Passed/upcoming status  
* Current period  
* Paid members  
* Pending members  
* Kameti progress

The schedule is calculated from:

**Start Date + Interval + Members + Turn Order**

---

# **11. Offline-First System**

The application should remain useful even without internet.

### **Flow**

**Local Database → UI**

When online:

**Local Database ↔ Sync Engine ↔ Firestore**

### **Offline Behavior**

* Read cached data  
* Make supported changes locally  
* Queue cloud operations  
* Synchronize when internet returns  
* Retry failed operations  
* Handle conflicts using timestamps/versioning  
* Show sync status

Possible states:

**Offline → Saved Locally → Syncing → Synced**

---

# **12. HCI Design Principles**

**MISAQ** is designed around key HCI principles.

### **1. Recognition Over Recall**

Show:

> **Your Turn: 15 August**

instead of making users search or remember it.

### **2. Progressive Disclosure**

Show essential information first. Detailed information appears through **Learn More**.

### **3. Visibility of System Status**

Clearly show:

* Saved  
* Offline  
* Syncing  
* Synced  
* Payment recorded

### **4. Error Prevention**

Show the automatically generated schedule before final creation.

### **5. Minimal Cognitive Load**

A member should be able to answer:

> **"When is my turn?"**

without understanding the entire system.

### **6. Accessibility**

* Large text  
* Large touch targets  
* High contrast  
* Simple language  
* Universal icons instead of text  
* Important states not dependent only on color

---

# **13. Functional Requirements**

The system shall:

1. Allow Google authentication.  
2. Allow first-time name and Phone # setup.  
3. Use universally understood icons and symbols with minimal English text.  
4. Allow managers to create Kametis.  
5. Automatically generate Kameti schedules.  
6. Allow managers to preview schedules.  
7. Generate unique invitation links.  
8. Allow users to join through invitation links.  
9. Enforce Manager/Contributor permissions.  
10. Allow managers to manage members.  
11. Allow managers to record Paid/Pending payments.  
12. Preserve payment history.  
13. Calculate and display Kameti turns.  
14. Display the user's turn countdown.  
15. Display current payment completion.  
16. Provide read-only contributor views.  
17. Support offline access to synchronized information.  
18. Synchronize offline changes when connectivity returns.

---

# **14. Non-Functional Requirements**

### **NFR-01: Usability**

The interface must be simple and easy to understand for users with different levels of digital literacy.

### **NFR-02: Performance**

Cached dashboard information should become usable within approximately **2 seconds** under normal conditions.

### **NFR-03: Accessibility**

Important information must not depend only on color, and controls should have sufficiently large touch targets.

### **NFR-04: Reliability**

Supported local changes must not be lost because of temporary internet loss.

### **NFR-05: Security**

Users must only access Kametis and actions permitted by their membership.

### **NFR-06: Responsiveness**

The application must be optimized for mobile phone screens.

### **NFR-07: Localization**

The application will be exclusively in English, prioritizing icons and symbols to minimize reliance on text.

### **NFR-08: Maintainability**

UI, business logic, local storage, and synchronization should remain modular.

---

# **15. Usability Goals**

The project will measure usability instead of simply claiming that the app is easy to use.

| Goal | Target |
| ----- | ----- |
| Find personal turn | **90% within 10 sec** |
| Record payment | **90% within 5 sec** |
| Create Kameti | **85% within 3 min** |
| Answer core Kameti questions | **90% success** |
| Important task errors | **Below 5%** |
| SUS score | **80+** |

---

# **16. Competitor Analysis**

MISAQ will be compared with at least three existing solutions:

1. **Kameti - Digital Guru**  
2. **Kameti Tracker**  
3. **KametiBook**

### **Comparison Areas**

* Ease of use  
* Information hierarchy  
* Turn visibility  
* Payment workflow  
* Member experience  
* Manager workflow  
* Offline experience  
* Universal icon-driven design  
* Cognitive load

### **MISAQ's HCI Focus**

MISAQ does **not** claim to be the first Kameti application.

Its focus is on:

* **Simpler interaction**  
* **Clear "My Turn" visibility**  
* **Low cognitive load**  
* **Fast payment recording**  
* **Read-only contributor experience**  
* **Progressive disclosure**  
* **Digital-register feel**  
* **Offline-first experience**  
* **Usability evaluation with real users**

---

# **17. Core Use Cases**

### **UC-01: Create Kameti**

**Manager → Enter Details → Add Members → Set Order → Preview Schedule → Create**

### **UC-02: Invite Member**

**Manager → Generate Link → Share → Contributor Opens → Google Login → Join**

### **UC-03: Check My Turn**

**Contributor → Open Kameti → View "Your Turn" → See Date/Countdown**

### **UC-04: Record Payment**

**Manager → Current Period → Member → Mark Paid/Pending**

### **UC-05: Check Payment Status**

**Contributor → Kameti → Current Period → View Paid/Pending Status**

### **UC-06: View Turn Timeline**

**User → Kameti → Timeline → View Previous/Current/Upcoming Turns**

### **UC-07: Manage Members**

**Manager → Members → Add/Remove/View**

### **UC-08: Use Offline**

**Internet Lost → Use Cached Data → Save Locally → Internet Returns → Sync**

---

# **18. Screen List**

The project will contain **17+ screens/states**:

### **Authentication**

1. Welcome / Google Login  
2. Name & Phone # Setup

### **Main App**

3. Home Dashboard  
4. Profile / Settings

### **Create Kameti**

5. Create Kameti  
6. Add Members & Set Turn Order  
7. Schedule Preview

### **Manager**

8. Manager Kameti Overview  
9. Member Management & Payment Tracking  
10. Edit Member (Removing and Inviting Members)

### **Contributor**

11. Contributor Kameti Overview  
12. Complete Kameti Status  
13. Turn Timeline  
14. Join Kameti

---

# **19. Usability Testing**

The prototype will be tested with users representing the target audience.

### **Participants**

* Kameti Managers/Organizers  
* Kameti Contributors/Members

### **Test Tasks**

1. Create a Kameti.  
2. Add members.  
3. Set turn order.  
4. Verify schedule.  
5. Invite a member.  
6. Find personal turn.  
7. Find current turn.  
8. Check payment status.  
9. Mark a payment as Paid.  
10. Find unpaid members.  
11. View complete schedule.  
12. Use the app while offline.

### **Metrics**

* Task completion rate  
* Completion time  
* Errors  
* Assistance required  
* Number of interactions  
* Satisfaction  
* SUS score  
* User feedback

---

# **20. Societal Impact**

MISAQ can provide several benefits:

### **Reduced Administrative Work**

Less dependence on paper registers and manual calculations.

### **Greater Transparency**

Members can independently see relevant Kameti information.

### **Reduced Communication Burden**

Fewer repetitive questions for organizers.

### **Digital Inclusion**

Heavy reliance on universal icons and symbols to ensure usability across language barriers.

### **Better Accessibility**

Simple navigation, readable text, and clear information.

### **Offline Accessibility**

Previously synchronized information remains available during temporary connectivity problems.

### **Community Benefit**

Provides a structured digital alternative for a widely used community savings practice without handling actual money.

---

# **21. MVP**

The MVP will prioritize:

1. Google authentication  
2. Name onboarding  
3. Home dashboard  
4. Create Kameti  
5. Schedule generation  
6. Schedule preview  
7. Invite/join  
8. Manager/Contributor permissions  
9. Turn calculation  
10. Contributor view  
11. Manager view  
12. Payment tracking  
13. Payment history  
14. Offline local storage  
15. Firestore synchronization  
16. PWA installation  
17. Icon-heavy English UI  
18. Usability testing

---

# **22. Future Features**

* Push notifications  
* Payment reminders  
* WhatsApp status sharing  
* Shareable Kameti status  
* QR invitations  
* PDF/Excel export  
* Advanced reports  
* Boli/Bidding Kameti  
* Random/ballot turns  
* Automatic reminders  
* Android/iOS packaging

---

# **23. Out of Scope for MVP**

To keep the project focused:

* Actual money transfers  
* Bank integration  
* Easypaisa/JazzCash  
* Payment gateways  
* Loans  
* Interest calculation  
* Investment advice  
* Cryptocurrency  
* Credit scoring  
* WhatsApp API

---

# **24. Final Project Statement**

> **MISAQ is an HCI-focused digital solution for Pakistani Kametis that replaces confusing paper-based records and repetitive communication with a simple, transparent, mobile-first interface. It allows managers to efficiently maintain Kametis while enabling members to independently understand their turns, payments, and Kameti progress.**

### **Core Success Metric**

> **The success of MISAQ is not measured by how many features it has, but by whether a Kameti manager can manage the Kameti with less effort and whether a member can understand their Kameti status without having to ask the organizer.**

&nbsp;

&nbsp;