---
name: Hubsome Swiss-Slate Minimal
colors:
  # the base palette (app/src/static/assets/stylesheets/shared.css) - every color of the ui is a shade of one of these
  primary: '#0F172A'
  secondary: '#2563EB'
  tertiary: '#0D9488'
  neutral: '#64748B'
  danger: 'hsl(0 70% 50%)'
  # the light mode values of the semantic tokens the stylesheets use
  content-background: 'secondary shade 10 (98% lightness)'
  sidebar-background: 'secondary shade 10 (98% lightness)'
  tile-background: '#FFFFFF'
  surface-subtle: 'neutral shade 10'
  surface-muted: 'neutral shade 9'
  surface-accent: 'secondary shade 10'
  surface-positive: 'tertiary shade 9'
  border: 'neutral shade 9'
  border-strong: 'neutral shade 8'
  text: '#000000'
  text-strong: '#0F172A'
  text-muted: 'neutral shade 3'
  text-subtle: '#64748B'
  text-faint: 'neutral shade 6'
  text-accent: '#2563EB'
  text-positive: '#0D9488'
typography:
  root:
    fontFamily: Inter
    fontSize: 15px
  headline:
    fontFamily: Geist
    fontWeight: '600'
    letterSpacing: -0.025em to -0.015em
  body:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
  meta:
    fontFamily: Inter
    fontSize: 0.8rem
    color: text-faint
  label-caps:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '600'
    letterSpacing: 0.05em
    textTransform: uppercase
  code:
    fontFamily: JetBrains Mono
rounded:
  s: 0.2rem
  m: 0.5rem
  l: 1rem
  full: 9999px
spacing:
  tile-padding: 2rem
  tile-list-gap: 1rem
  content-padding: 2rem 4rem
  sidebar-width: 17rem
  sidebar-width-max: 24rem
  sidebar-collapsed: 4.6rem
  breakpoint: 1000px
motion:
  transition-regular: 0.2s ease-in-out
---

## Brand & Style

An architectonic, Swiss-inspired modernist backend for content management, commerce and member administration. Calm, dense where data demands it, and disciplined everywhere else.

- **Quiet Authority:** generous negative space and high-contrast Geist headings set a calm frame for administrative work.
- **Tonal Monochromatism:** cool slate and white carry the interface; color is spent on meaning - focus, success, data series.
- **Flat Layering:** depth comes from tonal steps between the canvas and white tiles, not from borders or shadows.
- **Subtle Precision:** the cobalt secondary marks interaction and the current place, the teal tertiary marks what is done or published.

## Colors

Every color is derived from four base colors in `shared.css`. Each has ten shades (`--color-<base>-shade-1` … `-shade-10`) that keep its hue and saturation and set the lightness from 10% to 98%. Stylesheets never use the palette directly - only the **semantic tokens** (`--color-text-*`, `--color-surface-*`, `--color-border-*` and the component tokens), which map to a shade for light and for dark mode via `light-dark()`.

### Base Palette
- **Primary (`#0F172A` - Slate 900):** strong text, primary buttons, the inverse surface, the dark code cards.
- **Secondary (`#2563EB` - Royal Blue):** links, the current entry, focus rings, accent surfaces, the canvas tint.
- **Tertiary (`#0D9488` - Deep Teal):** success, completed steps, published states, positive values.
- **Neutral (`#64748B` - Slate 500):** secondary text, hints, borders and muted surfaces.
- **Danger (`hsl(0 70% 50%)`):** destructive actions and errors.

### Surfaces
- **Canvas** (`--color-content-background`, `--color-sidebar-background`): a barely tinted blue (secondary shade 10) behind everything.
- **Tiles** (`--color-tile-background`): pure white, without a visible border in light mode - they stand out by tone alone.
- **Subtle / muted / strong surfaces:** neutral shades 10, 9 and 8 for inset areas, segmented controls (`.tab-nav`) and placeholders.
- **Accent and positive surfaces:** light secondary and tertiary shades for highlighted items (e.g. a preview token) and done states (e.g. the check of a setup step).

### Dark Mode
The user chooses light, dark or automatic in the profile (`data-theme-color` on the body); automatic follows `prefers-color-scheme`. Only `color-scheme` is switched - every semantic token already carries both values. Tiles become primary shade 1 on a primary shade 1 canvas with primary shade 2 borders, text inverts to the light neutral shades.

### Fixed Colors
A few elements look the same in both modes: the chart tooltip (dark slate), the code cards of the editor (dark neutral with their own syntax palette), the background of a QR code (white) and the moving gradient of the signin and setup (primary, secondary and tertiary shades).

## Typography

- **Geist** for headings (`h1`-`h6`), with tight tracking (`-0.025em` to `-0.015em`) for the editorial, architectonic tone.
- **Inter** for everything else. The root size is **15px**, so `rem` values throughout the stylesheets are based on it.
- **JetBrains Mono** for code, tokens, technical values and the template editor.
- **Meta text** (`.meta`): `0.8rem` in `--color-text-faint` - descriptions under labels, timestamps, hints.
- **Caps labels:** table headers, eyebrows and counters are uppercase, `0.75rem`, semi-bold, tracked `0.05em`.
- **Numbers** that are compared or counted use `font-variant-numeric: tabular-nums`.

All web fonts are self-hosted and loaded with `font-display: swap`; the system UI fonts stand behind them.

## Layout & Spacing

- **App shell:** a two-column grid - the sidebar (`17rem`, resizable up to `24rem`, collapsible to the icons at `4.6rem`) and the content column. The content header stays in view while `main` scrolls below it; content padding is `2rem 4rem`.
- **Tiles:** `.tile` with `2rem` padding; stacked in a `.tile-list` with `1rem` gaps, fields inside a tile one below the other with `1rem` gaps.
- **Detail pages:** a `.tab-nav` above a `.content-slider` - one slide per tab, stacked and cross-faded.
- **Below 1000px:** the sidebar gives way to a bar at the top (brand and user) and a navigation bar at the bottom; multi-column areas collapse into one column and the side padding shrinks to `1rem`.
- **Signin and setup:** a separate two-column layout - the moving gradient on one side, a narrow content column on the other (the gradient is hidden on small screens).

## Elevation & Depth

Depth comes from **tonal layering**: white tiles on the tinted canvas. Tiles have no shadow. A single shadow token, `--box-shadow-regular` (`0 0 10px 2px` in a faint primary), is reserved for things that float above the page: overlays, popovers, status messages and the signin gradient.

## Shapes

Three radii, all clearly rounded:
- **`--border-radius-l` (1rem):** tiles, inputs, selects, buttons, overlays.
- **`--border-radius-m` (0.5rem):** smaller nested elements - segmented controls, list items inside a tile, step cards.
- **`--border-radius-s` (0.2rem):** tiny details such as code chips.
- **Full (`50%` / `999px`):** avatars, badges, toggles, step markers.

## Components

### Buttons
All buttons share a `2px` border, `1rem` radius, `0.4rem 1rem` padding and `0.9rem` text.
- **Primary:** dark slate fill (primary shade 2) with light text - the one main action of a view.
- **Secondary:** neutral fill with white text - further actions.
- **Outlined:** transparent with a neutral border - back, cancel.
- **Inverted:** for dark surfaces.
- **Unset (`.unset`):** icon-only actions (delete, copy, close) without a frame, with a light hover surface.
- **Text link (`a.link`, `button.link` in the signin):** semi-bold in the accent color.

### Inputs & Toggles
- Inputs and selects: white (`--color-input-background`), `1px` strong border, `1rem` radius, `0.5rem 1rem` padding.
- Read-only inputs (`[readonly]`, e.g. the ID of a template hubsome uses) lie on `--color-surface-muted` with a lighter border (`--color-border`), muted text, the default cursor and a lock at the right edge - not on a field with actions of its own (`.input-action-container`), e.g. a token to copy.
- Labels sit above their field; a `.meta` paragraph between label and field explains it.
- Boolean settings use a **toggle** (`input.toggle`) in a `.toggle-list`: the title in bold, the description as meta text below, the toggle on the right.

### Lists & Tables
- Resource lists with search, extended filters and switchable views (`resource-list.css`).
- Table headers in caps labels, rows separated by hairlines in `--color-border`; a hovered or selected row lies on `--color-surface-subtle`.
- Badges (`.badge`): pill shaped, small, on a muted surface - e.g. "Expired".

### Status & Feedback
- **Status overlays** (success / error) slide in at the edge with a progress line and close themselves.
- **Loading:** a thin indeterminate bar at the lower edge of the content header, shown only after a short delay.
- **Inline errors** (e.g. in the setup) sit in the place of the action that failed, on a light red surface with a hairline.

### Dashboard & Charts
Charts use their own tokens (`--color-chart-*`); axis labels and the legend use the UI font. The tooltip is dark in both modes.

### Code Editor
The template editor renders code in dark cards (`--color-code-*`) with line numbers and a restrained syntax palette; markdown has its own heading, code and link colors.

## Motion

- One duration for state changes: `--transition-regular` (`0.2s ease-in-out`) for color, border and opacity.
- Views and slides **fade** - they do not slide or bounce. A detail page's tabs and the steps of the setup cross-fade: the current one fades out, the next one fades in.
- Moments of confirmation may have a small, single animation (e.g. the mail icon and the spreading ring after a login link was sent).
- Everything decorative stops with `prefers-reduced-motion: reduce`.
