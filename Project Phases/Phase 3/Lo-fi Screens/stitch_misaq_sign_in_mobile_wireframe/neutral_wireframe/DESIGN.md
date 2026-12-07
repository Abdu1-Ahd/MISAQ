---
name: Neutral Wireframe
colors:
  surface: '#f9f9fa'
  surface-dim: '#dadadb'
  surface-bright: '#f9f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f4'
  surface-container: '#eeeeef'
  surface-container-high: '#e8e8e9'
  surface-container-highest: '#e2e2e3'
  on-surface: '#1a1c1d'
  on-surface-variant: '#47464b'
  inverse-surface: '#2f3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#77767b'
  outline-variant: '#c8c5cb'
  surface-tint: '#5f5e61'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1b1b1e'
  on-primary-container: '#858387'
  inverse-primary: '#c8c5ca'
  secondary: '#5d5e66'
  on-secondary: '#ffffff'
  secondary-container: '#e3e1ec'
  on-secondary-container: '#63646c'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#1a1c1e'
  on-tertiary-container: '#838487'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e4e1e6'
  primary-fixed-dim: '#c8c5ca'
  on-primary-fixed: '#1b1b1e'
  on-primary-fixed-variant: '#47464a'
  secondary-fixed: '#e3e1ec'
  secondary-fixed-dim: '#c6c5cf'
  on-secondary-fixed: '#1a1b22'
  on-secondary-fixed-variant: '#46464e'
  tertiary-fixed: '#e2e2e5'
  tertiary-fixed-dim: '#c6c6c9'
  on-tertiary-fixed: '#1a1c1e'
  on-tertiary-fixed-variant: '#454749'
  background: '#f9f9fa'
  on-background: '#1a1c1d'
  surface-variant: '#e2e2e3'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.5px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style
This design system enforces a disciplined, low-fidelity wireframing language designed for architectural clarity, layout validation, and rapid UX prototyping. It deliberately removes aesthetic distractions—color emotion, decorative styling, and complex lighting—to focus attention purely on content hierarchy, spatial relationships, interactive states, and ergonomic ergonomics.

The visual style is strictly architectural and minimalist:
- Monochrome execution devoid of chromatic saturation or gradients.
- Clear structural compartmentalization using uniform surface fills and precise hairline outlines.
- Standardized placeholder iconography and crossed-box graphic containers (`X` diagonal vector indications) to signal uncommitted imagery.
- Predictable Android mobile touch ergonomics ensuring strict compliance with minimum operational clearances.

## Colors
The color palette relies exclusively on a stepped neutral greyscale architecture:
- **Canvas Base (`#FFFFFF`)**: The root canvas background, establishing maximum negative space contrast.
- **Surface Fill (`#F4F4F5`)**: Container, panel, and card fills used to distinguish content groupings from the base canvas.
- **Structural Outlines (`#E4E4E7`)**: 1px borders for cards, inputs, and architectural dividers.
- **Secondary / Supporting (`#71717A`)**: Captions, helper text, disabled states, and placeholder glyph lines.
- **Primary / Dominant (`#18181B`)**: Primary text, active states, high-priority solid interactive controls, and authoritative framing.

No accent tints, semantic color variations (red, green, blue), or gradient transitions are permitted anywhere in this system. System status and hierarchy must be expressed entirely through fill intensity, contrast, stroke weight, or typography weight.

## Typography
Typography is set entirely in Inter (with native system fallback to Roboto or generic sans-serif), prioritizing vertical balance, metric uniformity, and immediate legibility.

- Hierarchy is achieved solely through font weight (`400`, `500`, `600`, `700`) and scale.
- Line heights align strictly to 4px multiples to preserve a predictable baseline grid across high-density vertical mobile views.
- Titles and high-level headings use heavy weights (`#18181B`) to ground the layout without requiring colored markers.
- Metadata, timestamps, and contextual instructions utilize `body-sm` or `label-md` in secondary zinc (`#71717A`).

## Layout & Spacing
The layout adheres strictly to an Android-first mobile architecture predicated on a 4-column fluid mobile grid (expanding to 8 columns on tablet/foldables) anchored by an 8px base rhythm.

- **Canvas Margins**: Fixed at `1rem` (16px) on mobile viewports (360dp–412dp standard Android widths) to maximize horizontal utility while maintaining safe margins.
- **Gutters**: Fixed at `1rem` (16px) between vertical columns.
- **Component Spacing**:
  - `space-xs` (4px): Micro-gaps between related inline elements (icon-to-text, indicators).
  - `space-sm` (8px): Form input inner vertical margins, tightly packed list item gaps.
  - `space-md` (16px): Standard container internal padding, stack gaps between adjacent blocks.
  - `space-lg` (24px): Structural gaps separating distinct sections or content domains.
  - `space-xl` (32px): Primary section divisions and terminal page footer padding.
- **Touch Target Constraint**: Regardless of visual footprint, every interactable hit target must measure at least `48x48px` to guarantee physical accessibility on touch displays.

## Elevation & Depth
This design system completely forbids drop shadows, box shadows, blurs, and elevation-based light source rendering. Depth is communicated strictly via structural enclosure and tonal nesting:

- **Base Layer**: Canvas surface `#FFFFFF`.
- **Level 1 (Containers / Lists / Cards)**: `#F4F4F5` surface enclosed by a 1px solid border `#E4E4E7`.
- **Level 2 (Nested Inputs / Inner Modules)**: Either `#FFFFFF` within a `#F4F4F5` parent, bounded by a 1px `#E4E4E7` outline, or a pure `#E4E4E7` divider stroke.
- **Modal / Bottom Sheet Overlays**: Pure solid `#18181B` scrim applied with 50% fixed opacity; bottom sheet bodies remain solid `#FFFFFF` with a 1px `#E4E4E7` border along non-docked edges.

## Shapes
A unified 8px (`0.5rem`) corner radius governs all core structural elements:
- Cards, container modules, text fields, chips, action buttons, and modal dialogs consistently share this 8px radius.
- Nested sub-elements (such as internal input boxes inside a card) use 4px (`0.25rem`) if optical containment demands a tighter curve, or retain the standard 8px radius.
- Circular elements are strictly reserved for profile avatar placeholders and standard round radio toggles.
- Hairline borders are universally specified as 1px solid `#E4E4E7`.

## Components

### Buttons
- **Primary**: Solid background `#18181B`, label text `#FFFFFF`, 8px corner radius. Minimum dimensions: full-width or auto-width with at least 48px height.
- **Secondary / Outlined**: Background `#FFFFFF`, 1px solid border `#E4E4E7`, label text `#18181B`. Height: 48px.
- **Tertiary / Ghost**: Transparent background, text `#18181B`, enclosed in a 48x48px minimum hit target box.

### Input Fields
- Container fill: `#FFFFFF` or `#F4F4F5`.
- Border: 1px solid `#E4E4E7`, corner radius 8px.
- Focus state: Border transitions to 1.5px solid `#18181B` (no focus glows or shadows).
- Height: 48px minimum. Label placed above (`body-sm`, `#18181B`) or secondary placeholder text inside (`#71717A`).

### Cards & Container Panels
- Surface: `#F4F4F5`.
- Border: 1px solid `#E4E4E7`.
- Corner Radius: 8px.
- Padding: 16px (`space-md`).
- Content flows vertically with 8px or 16px spacing between elements.

### Chips & Filters
- Compact interactive selectors with an 8px radius, height 32px (hit area padded to 48px).
- Unselected: Fill `#FFFFFF`, 1px border `#E4E4E7`, text `#71717A`.
- Selected: Fill `#18181B`, border `#18181B`, text `#FFFFFF`.

### Checkboxes & Radio Buttons
- Checkbox: 20x20px square with 4px border radius. Unchecked: 1.5px border `#71717A`, fill transparent. Checked: fill `#18181B` with white check glyph.
- Radio: 20x20px circular outer ring. Checked: 6px solid `#18181B` inner dot.
- Interactive hit target: Bound to a minimum 48x48px area centered around the control.

### Placeholder Media & Image Blocks
- Standard container surface `#F4F4F5` with a 1px border `#E4E4E7` and 8px corner radius.
- Interior graphics feature two diagonal crossing 1px hairline lines (`X`) drawn corner-to-corner using stroke `#E4E4E7` or `#71717A` to explicitly communicate an unpopulated visual asset.

### App Bar & Bottom Navigation (Android)
- **Top App Bar**: 56px height, background `#FFFFFF`, bottom border 1px solid `#E4E4E7`. Navigation and action icons centered in 48x48px click zones.
- **Bottom Navigation Bar**: 56px to 64px height, background `#FFFFFF`, top border 1px solid `#E4E4E7`. Active icons/labels rendered in `#18181B`, inactive items rendered in `#71717A`.