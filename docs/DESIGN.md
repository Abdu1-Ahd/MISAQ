# MISAQ e Amanat — Design

> **Companion:** [PRD](PRD.md). Figma is the picture of every screen; `src/index.css` holds the only colour and radius values.

## 1. Who it is for

Mostly older Pakistanis on Android phones, often outdoors. So: plain English and few words, text 16px or more (name pills 14px), targets 48px or more, money written "Rs 1,00,000", and a sign as well as a colour for every state.

## 2. One screen shape: the circle and the sheet

Every screen is `CircleScreen`: the Kameti as a circle of people on dark teal, and a white sheet with the words and buttons.

| | Phone | Computer (1024px and wider) |
|---|---|---|
| Sheet | Bottom, rounded top | Right side, rounded left; no sidebar |
| Your own seat | On the sheet's top edge | On the sheet's left edge |
| Main buttons | Stay at the bottom | Stay with the sheet |
| Kameti switcher | None; go Home | Pills over the circle |

The column is 480px, then 640px from 640px wide.

- The circle takes the space left under the title, and never covers it.
- Large Kametis show a few faces and a "+N" bubble; tapping it lists everyone.
- Sub-pages with long lists shrink the circle to a small mark in the corner, or a short band.

## 3. Seats

| State | Ring | Sign |
|---|---|---|
| Member | White | — |
| Paid | Green | Tick |
| Due | Amber | ! |
| Late | Red | ! |
| Their turn | Gold | Clock, and a "Bilal's turn" pill |
| Open seat | Dashed mint | + |

People choose one of twelve drawn pictures. Without one, the first letter of the name shows.

## 4. Colours

| Use | Token | Value |
|---|---|---|
| Circle, main buttons | `primary` | `#114b47` |
| Words on teal / softer | `on-primary` / `on-primary-soft` | `#ffffff` / `#d7f2ec` |
| Sheet | `card` | `#ffffff` |
| Words / softer words | `ink` / `ink-muted` | `#0f172a` / `#475569` |
| Soft buttons and fields | `primary-tint`, `mint-subtle`, `mint-border` | `#e6f4f1`, `#f2f9f7`, `#c4e5df` |
| Lines | `border-subtle`, `border-cool` | `#e2e8f0`, `#c7d6db` |
| Paid | `success`, `success-light`, `success-dark` | `#16a34a`, `#dcfce7`, `#166534` |
| Due | `amber-accent`, `amber-light`, `amber-dark` | `#d97706`, `#fef3c7`, `#92400e` |
| Late, remove | `danger`, `danger-light`, `danger-dark` | `#dc2626`, `#fee2e2`, `#b91c1c` |
| Turn | `turn` / `on-turn` | `#fbbf24` / `#451a03` |
| Greyed-out button | `disabled` with `ink-muted` words | `#e2e8f0` |

## 5. Type and shape

Plus Jakarta Sans, self-hosted. Titles 24px extra bold, sheet headings 20px, body 16px, pills 14px. Sizes are in `rem`, so the phone's text setting enlarges them. Numbers in columns use `tnum`.

Radius: fields 14px, buttons 16px, sheet 32px, seats and pills round.

## 6. Motion

Motion shows where something went or what changed. Faces only follow a tap, a swipe or Back. Numbers, rows, messages and the sheet also follow live data.

| Move | Time |
|---|---|
| Faces travel round the circle | 500 ms |
| "+N" unrolls into the list / curls back | 700 / 650 ms |
| You take your seat | 800 ms |
| A picked picture lands | 350 ms |
| A number rolls, a ring sweeps (slow, fast, slow) | 700 ms |
| The sheet, rows and the chosen-option highlight glide | 400 ms |
| A Kameti opens out of its row, and closes back into it | 400 ms |
| A pop-up slides up / away | 250 / 180 ms |
| Something new fades, something gone leaves | 200 ms |
| The old screen fades over the new one | 200 ms |
| What two screens share travels from one to the other | 400 ms |
| A press dims | 120 ms |

- Numbers never count up from zero. Typed fields, phone numbers and invite codes never roll. Screen titles never roll.
- The Home sheet and pop-ups follow the finger, and spring back if let go early.
- With "reduce motion" on, faces fade in for 150 ms and everything else changes at once.
- Between screens: give both elements the same `data-morph` key and they travel, with no code per screen. `kameti:`, `person:` and `count:` keys move as words (a `person:` only within one Kameti); any other key (`mark`, `action`, `nav`) cross-fades as a block.
- Within a screen: put `data-flow` on a box and its children glide, fade in and fade out. Mark containers, not items.
- `tests/e2e/jumps.spec.ts` fails when something moves, appears or vanishes without motion.
- Screens mark what moves (`data-face`, `data-sheet`, `data-row`, `data-flow`, `data-thumb`, `data-swap`, `data-morph`, `data-pop`, `data-open`). The engines are `components/circle/motion.ts`, `components/circle/follow.ts`, `components/circle/morph.ts` and `components/ui/Roll.tsx`. Timings live in `utils/motion.ts`.

## 7. Checks

`tests/e2e/screens.spec.ts` opens the screens at 360×800, 1240×900, 320 wide and 200% text: no sideways scroll, no title on a face, no target under 48px, no text under 14px.
