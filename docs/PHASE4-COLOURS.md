# Phase 4 — Section 2.1 colour table (contrast checked)

Ratios computed with the WCAG 2.2 relative-luminance formula. AA needs 4.5:1 (normal text) or 3:1 (large text).

| Colour name | Hex | Used for | Text on it | Contrast | Passes AA? |
|---|---|---|---|---|---|
| Primary | #114B47 | Main buttons, active tab, wordmark | White #FFFFFF | 9.90:1 | Yes |
| Secondary (amber) | #FE932C | Join / secondary action fill, focus ring | Dark brown #663500 | 4.54:1 | Yes |
| Background | #F9F9FF | App canvas | Text #111C2D | 16.31:1 | Yes |
| Text | #111C2D | Body and headings | on Background | 16.31:1 | Yes |
| Text muted | #64748B | Captions, hints | on White | 4.76:1 | Yes (on Background 4.54:1) |
| Error | #DC2626 | Error border, icon, message | White on Error | 4.83:1 | Yes |
| Error (message text) | #991B1B on #FEE2E2 | Error banner text | — | 6.80:1 | Yes |
| Success | #166534 on #DCFCE7 | Paid badge text | — | 6.49:1 | Yes |
| Pending | #92400E on #FEF3C7 | Pending badge text | — | 6.37:1 | Yes |
| Disabled | #64748B on #E2E8F0 | Disabled button label | — | 3.86:1 | Large text only; WCAG exempts disabled controls |

## Fixes needed (found by the check)

| Problem | Value | Fix |
|---|---|---|
| "Passed" chip text too light | #64748B on #F1F5F9 = 4.34:1 | Use #475569 (about 6.9:1) |
| Success green used as text on white | #16A34A on #FFF = 3.30:1 | Use #166534 for text; keep #16A34A only for icons / fills |
| Disabled text too faint if #94A3B8 | #94A3B8 on #E2E8F0 = 2.08:1 | Use #64748B on #E2E8F0 |

Never use colour alone: Paid = check icon + "Paid"; Pending = "!" icon + "Pending"; Error = icon + message text.
