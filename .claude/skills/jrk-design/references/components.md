# Components

Two consumption paths, one class layer. The React components emit exactly the
`jrk-*` classes below, so a Jinja template and a React app render identically.

```html
<!-- Jinja / plain HTML -->
<link rel="stylesheet" href="/static/jrk/index.css">
```

```tsx
// React — no Tailwind dependency
import { Button, Stat, DataTable } from '@jrk/design';
```

React exports: `Alert AppShell Badge BarList Button ButtonGroup Card CellBar
ChartCard Checkbox Content DataTable Delta Empty Funnel Input Legend LineChart Main
NavGroup NavItem NavMenu NavMenuItem NavMenuSeparator OrgChart OrgNode
PageHeader SectionNav Select Sidebar SidebarAction Sparkline Spinner Stat StatRow Status
Switch TabPanel Tabs Tag Textarea Topbar` plus `cx`, `setTheme`,
`variantClass`, `MAX_SERIES`, `MAX_SERIES_ALL_PAIRS`, `MAX_FUNNEL_STAGES`.

**Upstreamed from the portal 2026-11-23** (each has a `.design-sync` doc + preview
and a gallery block in `preview/components.html`):

| Area | Components / helpers |
|---|---|
| Tables | `TableKit` (toolbar, `#` column, 3-state sort with blanks last, column filters, sum footer, column groups, rows that slide open; view state is controlled), `ColumnFilter` + `filterCore` (values / tags / number / date / text), `Combobox`, `TableSearch` / `SearchCount` / `useTableSearch`, `useFitHeight`, `enhanceTable` (sort + funnels on a rendered `<table>`), `.jrk-th--sortable`; `DataTable maxHeight` now sets `--jrk-table-height` so print still resets it |
| Overlays & feedback | `Modal` (native `<dialog>`; `.jrk-modal` now centres — `margin: auto` — keeps its footer reachable and is never bold), `ScreenSpinner` / `BusySpinner` + `beginBusy` / `useBusy`, `Spinner delay`, `NavProgress` / `useNavProgress`, `DockedPanel` / `PanelHost`, `PageSkeleton`, `MentionBox` / `MentionText`, `Alert` picks its glyph from the tone |
| Cards, badges, sheet | `Card` `id` / `summary` / `meta` / `collapsible`; `Badge pressed` (a toggle pill); `Avatar`; `CountBadge`; `SheetToolbar` (writes `--jrk-sheet-toolbar-h`) / `SheetFoot`; `Switch hint` |
| Shell & nav | `SubNav` (the two-level section strip: `.jrk-tabs` groups over a `.jrk-btn-group` of links with `aria-current`; never a tablist) + `subNavActive`, `NavItem` `actions` / `glyph` / `pending` / `disabled`, `NavDisclosure`, `NavPinButton`, `SidebarToggle`, `Sidebar peek` / `search`, `BrandMark`, `Topbar masthead`, `NavTypeahead`, `SectionNav preset="cards"`; rail is "one layout, two widths" at a 72px collapsed width; page-header actions wrap |
| Buttons | `good-solid` / `warning-solid` (approve / send back beside `danger-solid`), `Button href` + `linkAs`, `.jrk-btn-group > [aria-current='page']` thumb, segmented controls scroll at ≤1024px |
| Appearance | `AppearanceMenu`, `ThemeControl`, `SkinControl`, `HueSwatches`, `applyTheme` / `applySkin` / `applyVariant` / `applyAppearance`, `readStoredAppearance`, `themeScript` (pre-paint), driven by `VARIANT_AXES` / `SKIN_LAYERS` exported from `dist/tokens.ts`; vitrine `data-scene="clear"` |
| Org & charts | `OrgCanvas` (zoom, pan, fit, print fit), `OrgNode` drag / `passThrough` / `tone`, `assignGroups`, `palette="generated"` (opt-in), `chartToPng` / `printElement` / `download`; charts listed in charts.md |
| Money | `usd`, `usdShort`, `paren`, `NEGATIVE_MONEY`, `<NegativeHighlight>` — negative money reads ($1,000), painted red via `::highlight(jrk-negative)` |
| Floating | `placeFloating` / `useFloatingPanel` — one placement routine for every top-layer panel (Menu, ColumnFilter, Combobox) |

**Upstreamed again 2026-12-16** (portal changes 2026-11-23 → 2026-12-16):

| Area | Components / helpers |
|---|---|
| Forms | `DatePicker` / `attachDatePicker` — one rounded calendar (`.jrk-datepicker`) for every `type="date"` / `type="month"` field, mounted once; plain DOM, no react-dom; `Combobox` option `depth` (indent under a group) |
| Tables | `ColumnFilter` / `filterCore` sixth kind `facets` (conditions by category, a row passes on ANY; `TableKit` column `facets` + `facetCats`); blanks list as `— (Blank)` and a (Blank)-only filter round-trips the URL; `TableKit` `collapsible` / `startClosed` (title folds the table), `footer` (fixed footer row), `exportButton`; a centred filterable TableKit heading hangs its sort arrow so the label is on the column's true centre |
| Overlays | `.jrk-panel__subtabs` — a second row of pill tabs inside a docked-panel pane; `MentionBox` mirrors `textAlign` |

## Button

`.jrk-btn` + one variant + optional size.

- Variants: `--primary` `--cta` `--secondary` `--ghost` `--danger` `--danger-solid`
  `--danger-quiet` `--link`
- **`--primary` is TINTED** (accent wash + `accent.washText`, **no border**) and is
  the everyday button. **`--cta` is the solid accent** — at most one per view, for
  the action that commits. Putting two `--cta`s on a screen removes the only reason
  either is loud
- **Every wash-filled PILL is borderless** (2026-08-19): `--primary`, the
  `.jrk-btn-group` thumb, the selected `.jrk-tabs--pills` tab, `.jrk-expander__tag`.
  The 1px stays `transparent` — never `border: 0` — so an edge coming back reflows
  nothing. The cost is real and is recorded on each rule: the wash is 1.16:1 light /
  1.06:1 dark against the card, `shadow.sm` carries `--primary` in light and nothing
  carries it in dark. `accent.washBorder` lives on only on the two wash fills that
  are not pills — `.jrk-input--search` and `.jrk-org__card[aria-current]`
- The loading spinner's ink is set per variant and defaults to `text.secondary`;
  a new filled variant must name its own or it inherits the quiet one
- Sizes: `--sm` `--lg` (md is default), plus `--icon` (square), `--block`
- Loading: `data-loading="true"` + `aria-busy` — content stays in flow at zero
  opacity so the button does not resize mid-action
- `.jrk-btn-group` for segmented controls; selected child takes `aria-pressed="true"`

An icon-only button has no text, so it **needs `aria-label`**. `<Button iconOnly>`
warns in development if you forget.

`--danger` is reserved for actions that lose data. Never as an accent.

## Forms

`.jrk-field` wraps label + control + help/error so spacing and the error state
are declared once.

- `.jrk-field__label` (add `data-required` for the asterisk), `__help`, `__error`
- `.jrk-input` `.jrk-select` `.jrk-textarea` — sizes `--sm` `--lg`; `--numeric`
  right-aligns on tabular figures; `--filled` for white chrome (topbar)
- `.jrk-select` stays a real `<select>` — do NOT build a custom listbox. Its OPEN
  list is styled to match the grouped list via `appearance: base-select`, behind
  `@supports`, so unsupporting browsers keep the native popup untouched. Selection
  there is accent TEXT + semibold and hover is the soft neutral wash — no
  checkmark, no accent fill. A list you pick *from* should not shout; the closed
  control already says what is chosen
- **Hover inside any raised surface uses `--jrk-surface-raised-hover`**, never
  `--jrk-surface-hover`. `surface.hover.dark` and `surface.raised.dark` are the
  same value, so the obvious token paints a menu row the exact colour of the menu
  under it and dark mode gets no hover at all. Applies to `.jrk-menu__item`,
  `.jrk-daterange__option`, and the select popup
- `.jrk-input-group` + `.jrk-input-group__icon` for adornments
- `.jrk-check` wraps a checkbox/radio + `.jrk-check__label` (+ `__hint`)
- `.jrk-switch` for settings that apply **immediately** — if the change needs a
  Save press, use a checkbox instead
- `.jrk-filter-bar` — filters sit in ONE row above the charts they govern, never
  scattered between them and never inside a chart card
- `.jrk-daterange` — preset rows, bold check on the selected one, custom range
  behind a hairline in the footer

An error is never signalled by the red border alone. `<Input error="...">` sets
`aria-invalid`, wires `aria-describedby` to the message, and renders an icon.

## Card / Section

`.jrk-card` (white fill, a `border.subtle` hairline, and a resting `shadow.card`
in light) with `__header` `__title` `__subtitle` `__actions` `__body` `__footer`.
Modifiers: `--raised` (**more** elevation than resting — `shadow.cardRaise`; it
used to mean "has elevation at all", back when rest was flat), `--tinted`, `--outlined`
(a heavier neutral hairline, for a card with no fill step to use: one on the card
plane or on a tinted surface), `--seamless` (drops the hairline **and** the
shadow — both, or the modifier does not do what it says), `--interactive`,
`--flush` (drops fill, hairline and shadow).

The card declares `border: 1px solid transparent`. **Never change that to
`border: 0`** — the reserved width keeps an appearing edge from reflowing the
layout, and `border: 0` sets `border-style: none`, after which `border-color`
paints nothing.

`--interactive:hover` sets **both** `surface-card-hover` and `shadow-card-raise`,
and neither is redundant: the shadow carries light mode and is invisible in dark (a
black shadow on `#141416`), while the fill lifts 1.125:1 in dark and is a
deliberate no-op in light. Do not "simplify" it to the fill alone with
`surface-hover` — that token is the page colour in light and would erase the step
that bounds the tile. `:focus-visible` lists `shadow-focus` first, because setting
only the lift would replace base.css's focus bloom rather than add to it.

**There are TWO elevation ladders and they were split on 2026-08-14.** Cards rest
on `shadow.card` and raise to `shadow.cardRaise`; popovers sit at `shadow.lg` and
modals at `shadow.xl`. They used to share `shadow.lg` — a hovered card and an open
menu were one elevation — which meant the resting card could not be deepened
without restyling every menu in the product. If the ask is "make the cards float
more", move **both** card rungs and leave `shadow.lg` alone; the gap to hold is
3.3x by ambient weight (y-offset × alpha).

`.jrk-section` + `__header` + `__title` groups several cards under one heading.

### Frosted card

`.jrk-card--frosted` / `<Card frosted>` — the topbar's vibrancy material on a tile.

- **Only where something is BEHIND it.** Over the flat page there is nothing to
  blur and the 72% mix composites to a **1.03:1** step, so it is a normal card that
  has given up what fill step it had for no visible effect. It earns its keep on a
  saturated ground, over an image, or with content scrolling underneath
- **The hairline and the shadow are load-bearing here**, more than on any other
  tile: this is the only card whose fill can be weaker than the base. `--frosted`
  with `--seamless` or `--flush` is a contradiction — do not combine them
- **Ink was measured by hand**, because nothing gates a colour composited at
  runtime. `text.primary` passes everywhere; `text.muted` fails (3.4:1 over the
  accent solid) and **is re-inked to `text.secondary` by the modifier itself**, the
  same move `.jrk-topbar--vivid` makes for its captions. `accent.text` also fails
  (3.45:1) and **cannot be fixed** — it is already the shallowest passing step on
  the hue, so keep links off a frosted card over colour
- `backdrop-filter` creates a stacking context AND a containing block for fixed
  descendants: a `.jrk-nav-flyout` or anything else escaping a clip with
  `position: fixed` gets trapped inside. Behind `@supports`, with the opaque card
  fill as the fallback
- `.jrk-section--page` is the page-level section heading that goes with an index:
  17px primary, on the rung between `.jrk-page-header__title` (20px) and
  `.jrk-card__title` (15px). The base `.jrk-section__title` is 14px secondary and
  is deliberately QUIETER than the tiles it labels, which is right for a sub-group
  and backwards for a named page section

## Expandable card

`.jrk-card.jrk-expander` — **both classes, always.** It composes on the card
rather than replacing it, which is what makes `nesting.css` and `table.css` give
the table inside its hairline and drop its resting shadow for free; those rules
match on `.jrk-card`. Parts: `__heading` (an `<h3>` wrapping the button, for the
document outline) `__summary` (a `<button>` — everything inside it is a `<span>`,
because a button takes phrasing content only) `__icon` `__text` `__tag` `__title`
`__desc` `__caret` `__panel` `__panel-inner` `__footer`.

State lives in two places on purpose: `aria-expanded` on the button is the
accessible truth, `data-expanded` on the block is what CSS can reach. `<Expander>`
sets both.

Tones: default (plain), `--pastel`, `--vivid`; hues `--rose` `--violet` `--blue`
`--teal` on either toned variant. **The tone treats the SUMMARY and the panel is
always the card plane** — every token a table uses (row hairlines, `text.muted`
captions, the `accent.text` header labels, every chart mark in a cell bar) was
measured against `surface.default`, so a toned panel would break all of them at
once and nothing in the library would report it. A vivid expander is a gradient
header on a white card, not a gradient card.

`__tag` is brand-inked, not neutral: **`accent.washText` in both the plain and
pastel tones** — one ink, so the chip is the same object across a row — with the
FILL doing the per-tone work by a single rule, *step away from what you sit on*.
On the white card that means bare `accent.wash`, borderless like every other wash
pill since 2026-08-19 (5.31:1 light / 6.73:1 dark ink; the fill step is 1.16:1 /
1.06:1, and nothing backs it up — affordable here only because nothing depends on
finding the chip's edge). On a pastel wash it steps back to `surface.default`, which
cannot collide with any tone — `accent.wash` there would be `#e3efff` on `#c7deff`
on the blue tone, the same colour. Chip-vs-wash steps run 1.27–1.37:1 light and
1.34–1.36:1 dark on blue/teal, dropping to 1.12:1 and 1.11:1 on the violet and
rose darks; accepted for an 18px pill whose label is 7.16:1, since nothing depends
on finding the chip's edge. **This is now the `.jrk-btn--primary` triple exactly,
so a tinted button must not sit in an expander summary** — 18px of pill against a
32px control is not enough to separate "label" from "commits an action".

Two more consequences worth carrying. On the pastel tone `__desc` is
**`text.secondary`, not `text.muted`** — muted is 3.70:1 on the light blue wash and fails the body
floor, where secondary is 7.99:1 light / 5.58:1 dark across all four tones. And the
summary's `border-bottom` when open is **structural**: in dark, two of the four
tints step only 1.11:1 off the card, so the hairline is the boundary rather than a
garnish.

Hover is three mechanisms, one per tone, none interchangeable: plain steps to
`surface.hover` (a plane to the next plane); pastel takes `overlay.hoverVeil`,
which darkens a light tint and lightens a dark one because a single white veil
would lift a dark tint 1.34:1 and a light one 1.03:1; vivid takes `gradient.hover`,
theme-independent because the ramp is.

`.jrk-expander-row` lays them side by side and a card **opens in place**, in the
column it already occupies; its neighbours neither move nor resize. It used to
promote an open card to the full row width and collapse the row to a single
column — removed on direction 2026-08-17, because collapsing the track list re-laid
the whole row, so opening one card stretched every *other* card to page width too.

**That moved the cost to the caller, so design the panel for a narrow column.**
Three tiles across puts a panel in a ~410px column, where a wide multi-column table
is correctly styled at a width no table can use: "947 of 982 units" wraps and rows
grow three or four lines tall. Use a compact list, wider tracks, or one full-width
expander per row when the panel really needs a table. The row is `align-items:
start` for the same reason the span went — under `stretch`, opening one card grows
its untouched neighbours to match its panel height.

Assign a hue by **position in the row**, never by what the card is about: half
these pairs collapse under simulated CVD on both toned variants, and identity is
carried by the tag and the title.

## Stat / KPI

When the data is a single headline number, a tile beats a one-bar chart.

`.jrk-stat` + `__label` `__value` (`--sm`) `__unit` `__meta` `__spark`.
`--tinted`, `--with-spark`.

Bands: `.jrk-stat-row` (joined — the **band** is the one enclosure and takes the
fill step, the tiles inside it are divided by neutral hairlines and carry no edge)
or `.jrk-stat-row--split` (discrete rounded tiles with a gap, each its own
enclosure sitting directly on the page and so each bounded by its own fill step,
white by default) and `--tinted`.

`.jrk-delta` + `--good` `--bad` `--flat`. **`good`/`bad` mean interpretation, not
direction** — pick from the metric, not the sign. `<Delta upIsGood={false}>` for
churn, delinquency, error rate. `vs` is required: a percentage with no comparison
window means nothing.

Stat values use proportional figures. `.jrk-tabular` is for columns that must
align vertically, not for a standalone hero number.

## Badge / Status / Tag

`.jrk-badge` + `--good` `--warning` `--serious` `--critical` `--accent`
`--outline` `--sm` `--square`. A status badge always carries an icon **and** a
label — `<Badge>` renders it for status tones automatically.

`.jrk-status` = `.jrk-dot` (+ `--good|warning|serious|critical`, `--pulse`) plus a
text label. The dot never appears alone in a cell — a bare color is unreadable to
a screen reader and to a colorblind reader both.

`.jrk-tag` + `__remove` for removable filter chips.

## Table

Real `<table>` inside `.jrk-table-wrap` (the wrapper owns the scroll, so a wide
table never scrolls the page body).

- `.jrk-table` + `--compact` `--comfortable` `--zebra`
- `.jrk-num` on every money/count cell **and** its header — tabular figures, so a
  column of equal-length values stacks. Cells are **centred** by design direction,
  which throws away the scan line on mixed-magnitude columns; `.jrk-col-end` is
  the way back where comparing magnitudes matters. First column starts.
- `.jrk-table__sort` — sortable headers are real `<button>`s; put `aria-sort` on
  the `<th>`
- `.jrk-cell-bar` + `__track` `__fill` `__value` — in-cell magnitude with the
  number still visible beside it
- `.jrk-table-footer` + `.jrk-pagination`
- `.jrk-skeleton` for loading rows — keeps the table's geometry so the layout
  does not jump

`display: block` on `__fill` is load-bearing: these are `<span>`s, and an inline
box ignores width and height, so the bar renders as an empty track. This shipped
broken once.

### Frozen panes are the default, not a modifier

By direction (2026-08-20) **every** table keeps its column headers and its leading
column on screen, on both axes. There is nothing to turn on:

- the lead column is `position: sticky` on every `.jrk-table` — `th:first-child`
  and `td:first-child`, with a `border.default` divider drawn **at rest**, the same
  line at the same weight `.jrk-sheet` draws
- `.jrk-table-wrap` caps its own port at `--jrk-table-height` (**70vh**), because
  `thead th` is `sticky; top: 0` and sticky resolves against the nearest SCROLLING
  ancestor — an uncapped wrap never scrolls vertically, the page body does, and the
  header scrolls away while the CSS says it is pinned. It is a `max-height`, so a
  short table is untouched
- `.jrk-table-footer` pins to the bottom of that port and holds
  `inset-inline-start: 0`, or the row count slides off sideways
- the sticky ladder is **2** lead column, **3** header, **4** corner, **5** footer.
  Raise one without reading the others and one cell paints over another at one
  scroll position only
- fills are stated per section (header + body = the card plane, `tfoot` =
  `surface.subtle`). `background: inherit` does NOT work: the fills live on the
  cells, so it resolves to the row's transparent background and the freeze goes
  see-through. Row states (hover, `aria-selected`, `--zebra`) out-specify it at
  (0,2,3) vs (0,2,2), which is what keeps a frozen cell lit with its own row
- `@media print` removes the cap and unsticks everything — a capped port prints the
  visible rows and silently drops the rest, and `thead` un-stuck repeats per page
  on its own
- `--sticky-first` and `--capped` are **retained no-ops**; `<DataTable stickyFirst>`
  is deprecated and still emits the class. `maxHeight` now only retunes a port that
  is already capped

**The wrap is RECTANGULAR** (`radius.none`) — one of two, with `.jrk-sheet`, and
for the same reason: a grid of straight rules that run to its own edges has no
corner a radius can round without cutting the first and last cell of every row.
They are a pair; if one returns to the radius ladder, ask why the other did not.
Its header is
**white with `accent.text` labels** — 5.22:1 light, 7.16:1 dark. Both by explicit
direction. Consequences: the header's `border-bottom` is now the only separation
from the first row, since the fill step went with the grey; the sorted column is
marked by its arrow alone, because an accent label has nowhere brighter to go; and
the wrap rests on `shadow.card` like a card, **suppressed when nested** inside a
card or chart-card, where a shadow inside an existing enclosure reads as a smudge.

For workbook-style financial reports use the **sheet** layer instead — see
`sheet.md`.

## App shell

```
.jrk-app > .jrk-sidebar + .jrk-main
.jrk-sidebar > __brand + __actions + __nav + __footer   (only __nav is required)
.jrk-main > .jrk-topbar + .jrk-content > .jrk-content__inner
```

- `.jrk-sidebar` + `__brand` `__actions` `__nav` `__group` `__footer`;
  `data-collapsed="true"` collapses to an icon rail, `data-open="true"` opens the
  mobile drawer
- `.jrk-sidebar__actions` — the rail's **verbs** (Home, Create), above a hairline
  and separate from `__nav`'s **destinations**. Icon-only, so every child needs
  `aria-label` + `title`; `<SidebarAction>` makes `label` required so there is no
  way to render a nameless one. Only add a rail Search if the shell has **no
  topbar** — otherwise it is the same mechanism twice
- `.jrk-nav-item` — set `aria-current="page"` on the anchor; the styling keys off
  the same attribute assistive tech reads, so the two cannot disagree. Renders on
  an `<a>` for a destination and a `<button>` for a flyout parent; the button
  resets live in the base rule so the two are pixel-identical
  - the current row is the **tinted button** — `accent.wash` + `accent.washText` +
    **semibold**, same as `.jrk-btn--primary` and the segmented thumb. It replaced a
    solid `accent.solid` pill that measured 5.22:1 against every neighbour; the wash
    is 1.04:1 against a hovered row and 1.08:1 against an open one, so hue and
    weight are what distinguish where-am-I from a pointer state. The semibold is
    the channel that survives greyscale — keep it
  - `.jrk-sidebar__action[aria-current]` tracks this rule; change both
- **Second nav level** — `<NavMenu>`, or by hand: a `.jrk-nav-item` `<button>`
  with `aria-expanded` + `aria-controls`, then a **sibling**
  `.jrk-menu.jrk-nav-flyout` panel. Four things are load-bearing:
  - It is a **disclosure, not a `role="menu"`**. These are links to places; a
    labelled group of links that Tab walks and Escape dismisses is both less code
    and more correct than application-mode menu semantics
  - The panel is `position: fixed`, and the clip it escapes is real —
    `.jrk-sidebar__nav` is `overflow-y: auto` and CSS forces the other axis into a
    scroll container too, so an in-flow panel gets sliced off at the rail's edge.
    **Fixed-over-portal was chosen to keep it working in the Jinja apps, which are
    no longer consumers.** The clip still has to be escaped, but a React portal is
    now available and would avoid the measuring dance below and the
    `[GRID_OVERFLOW]` warning the design-sync validator raises on this component.
    Revisit before adding a second flyout
  - Therefore both offsets are viewport coordinates: **measure the rail** and
    write `--jrk-nav-flyout-top` / `--jrk-nav-flyout-inset`. Reading the width off
    a token assumes the rail starts at viewport x=0 — false the moment the shell
    sits inside anything. Re-place on scroll (capture), resize, and a
    `ResizeObserver` on the rail (collapsing animates width over 200ms without
    ever resizing the window)
  - `.jrk-nav-flyout__title` is not decoration: in the collapsed rail the row
    label is sr-only, so the title is the only thing naming the panel
  - **Hover does not open.** Click / Enter / Space / ArrowRight / ArrowDown do
- `.jrk-page-header` + `__title` `__desc` `__actions`
- `.jrk-breadcrumbs` — separator is generated content, so it is never announced
- `.jrk-tabs` (`--pills`) + `.jrk-tab` + `__count`. `role="tablist"` / `role="tab"`
  with `aria-selected` and `aria-controls`; arrow keys must move between tabs
  (`<Tabs>` handles this)
  - the link form is `<nav> > <a aria-current="page">` with no roles — a row that
    changes the URL is not a tablist. Both variants style off `aria-current` as
    well as `aria-selected`
  - `--pills` is the same widget as `.jrk-btn-group`, rendered the same way: a
    `surface.track` well, unselected segments as bare labels, and the selected one
    as a raised tinted thumb (`accent.wash` + `accent.washText` + **semibold** +
    `shadow.md`, and no border since 2026-08-19). Change one and change the other
  - no channel on that thumb measures 3:1, and there are only three left — in DARK
    it is hue and weight alone, since the shadow renders nothing there and the
    hairline that did (2.30:1) is gone. The semibold is the only channel that
    survives greyscale and CVD, so it is load-bearing. Full numbers and the one-line
    way back to a measuring signal are in `button.css`

## Section index

"Where am I on this page" for a long vertical report. `<SectionNav>` /
`.jrk-section-nav`.

```
.jrk-section-layout > .jrk-section-layout__body + .jrk-section-nav
.jrk-section-nav > __title + __list > li > a.__link(--sub)
```

- **This is the ONE form philosophy.md permits.** Layer 2 names a "jump to
  section" row beside a sidebar and tabs as the most common IA failure in this
  product, and grants exactly one way through: the index must be **derived from
  the sections themselves, so it cannot drift from them**. So `<SectionNav>` has
  **no `items` prop and will not get one** — it reads the headings out of a
  region of the DOM. An authored index is a second source of truth for the page's
  own structure. Same refusal-over-degradation shape as `seriesColor(8)` throwing
- It is a **fourth question, not a fourth spine**: breadcrumb / sidebar / tabs all
  navigate BETWEEN documents; this one answers where you are INSIDE one, which is
  a reading position rather than a selection. **A page carrying tabs AND a section
  index has to justify both** — a tab row whose panels are really parts of one
  long page is a section index wearing the wrong widget
- **`aria-current="location"`, never `"page"`.** The rail's current-page row is
  still true and still on screen; two elements claiming `"page"` is two answers to
  where-am-I in the accessibility tree. Every selector keys on the attribute, so
  painted and announced state cannot disagree
- **It is a LINE OF DOTS, not a list of labels** (directed). A `border.subtle`
  hairline runs down the trailing edge of the list and each section is a dot
  centred on it; the labels are present but transparent. Markup gains a required
  `<span class="jrk-section-nav__label">` — the dot is the link's `::after`, so the
  label has to be its own box to fade independently
- **Not the rail's tinted pill, and that is deliberate.** The pill answers a
  different question, and drawing both as the same object puts two identical "this
  is the one" objects on screen meaning two different things
- **Four channels mark the current section**, and only one is colour:
  `accent.solid` dot at **5.04:1** light / **8.41:1** dark against resting
  `text.muted` dots at 4.90:1 / 6.41:1 (hue — dies in greyscale); **10px against
  6px**, 4px on a sub-row (size — survives greyscale); its **label painted while
  the others are not** (the strongest channel on the component); and **semibold** on
  that label. Hand-measured against `surface.canvas`, which is the binding surface —
  nothing gates a dot against the page it sits on
- **The resting dots are 4.90:1 on purpose.** Each is a link target, and a control
  a reader cannot find does not exist. `border.strong` is the tempting value and is
  **1.47:1** on the page — invisible at 6px
- **What the form costs, and the three things that buy it back.** At rest the
  reader sees how many sections there are and which one they are in, not what the
  others are — discoverability traded for quiet, which layer 3 normally refuses
  ("never a bare icon button"; a bare dot is worse than a bare icon). Legal only
  because: the **current label stays painted**, so the index still answers
  where-am-I in words; **hover or `:focus-within` on the NAV reveals every label at
  once**, not per row, so the deferred question costs one gesture; and the hidden
  labels use **`opacity`, never `display`/`visibility`**, so every section name
  stays in the accessibility tree. Swapping that property silently deletes the
  index for anyone not using their eyes
- **Rows are a fixed `control-sm` (24px) with nowrap, ellipsised labels.** That is
  what keeps the dots evenly spaced — a row that grew with its label would put them
  at uneven intervals and the spine would stop reading as a scale. `minTouch` is
  the same 24px, so the full-width row is a legal target. A name too long to fit is
  fixed with `data-section-label` on the heading
- **The dot is a fixed 12px box scaled by `transform`**, never a small box that
  grows: animating width/height moves the dot's own layout box and drags its centre
  off the spine mid-transition. `inset-inline-end` is `-(width / 2) - 0.5px`
- Hover moves two channels (dot grows to 8px, dot and label take `text.primary`) —
  between rest and current, so hovering a row cannot be mistaken for being in it
- **Rule order is load-bearing:** base → `--sub` → `:hover` → `[aria-current]`.
  `--sub` sets `color` AND the dot's `transform` at the same specificity as the
  state rules, so written after them a current sub-row keeps the small muted dot
  while everything else about it says "current"
- **Scope the `headings` selector on a component-dense page.** The `'h2, h3'`
  default is right for prose and wrong for a dashboard: `.jrk-card__title`,
  `.jrk-chart-card__title` and `.jrk-expander__heading` are all `<h3>`, and the
  expander's carries its own id for `aria-labelledby`, so filtering on `[id]` does
  not save you either. Name the section headings positionally
  (`'.jrk-section--page > .jrk-section__header > h2, .jrk-section--page > h3'`) —
  the author declares which headings are sections, the DOM still supplies the labels
- **The index scrolls itself.** When the list outgrows its column the marked row is
  brought into the index's own scroll box — by a computed `scrollTo` on that one
  element, never `scrollIntoView`, which walks every scrollable ancestor including
  the document and would re-scroll the page a click had just started moving.
  Nearest-edge, never centred, so a visible list does not drift under the reader
- **Two levels, no third.** Depth comes from position in the `headings` selector
  (`'h2, h3'`); a third selector is clamped with a dev warning. An index that needs
  three levels means the page is too long, which is a layer-1 problem
- **`--jrk-section-offset` on `.jrk-section-layout` is the single knob** for the
  three things that must agree: where the index parks, how tall it may grow, and
  the `scroll-margin-top` a jumped-to heading stops at. `<SectionNav>` reads the
  resolved number off its own computed `top` rather than duplicating the constant
- Clicking **moves focus into the section** (`tabindex="-1"`, `preventScroll`) so
  Tab continues from the section rather than the index, and writes the id with
  **`replaceState`** — the section is citable, but Back still leaves the page
  instead of walking eleven headings backwards
- The spy marks the **last heading past a reading line**, not the most-visible
  section: most-visible never marks a short section between two long ones and
  swaps between two similar ones on a single pixel of scroll. Bottom of document
  snaps to the last entry; above the first heading the first entry is marked
- **Below 1024px the column is dropped, not reflowed.** Reflowing it into a
  horizontal pill row would be the named failure mode arriving as a responsive
  artefact nobody chose. Legal because the index is an accelerator — every section
  is still reachable by scrolling and every deep link still resolves
- Live gallery page: `preview/sections.html` (real sticky, real scroll, both
  themes). The vanilla controller there mirrors `SectionNav.tsx`; keep them in step

## Org chart

Hierarchy DOWN, peers ACROSS. Reporting lines, portfolio structure, entity
ownership — all the same shape. Nesting in the markup is nesting in the chart;
every connector is derived from the layout, so there is nothing to measure.

```html
<div class="jrk-org-scroll">
  <ul class="jrk-org" aria-label="Reporting structure">
    <li class="jrk-org__node">
      <div class="jrk-org__card" aria-current="true">
        <span class="jrk-org__name">Dana Whitfield</span>
        <span class="jrk-org__role">VP, Asset Management</span>
        <span class="jrk-org__meta">37 properties · 8,412 units</span>
        <span class="jrk-org__aside"><!-- Badge / Status / Delta --></span>
      </div>
      <button class="jrk-org__toggle" aria-expanded="true" aria-controls="b1">…</button>
      <ul class="jrk-org__branch" id="b1"> <li class="jrk-org__node">…</li> </ul>
    </li>
  </ul>
</div>
```

Card modifiers: `--link` (renders as `<a>`/`<button>`), `--vacant` (open post),
`--compact` (the dense terminal tile). State is `aria-current` on the card, not a
modifier. Branch modifiers: `--stacked`, `--column`, `--rollup`. Root modifiers:
`.jrk-org--group-fill` and `.jrk-org--group-solid` (see both variants below).
Elements: `__name`, `__role`, `__code`, `__meta`, `__aside`, plus `__group` /
`__group-label` / `__group-items` inside a `--column`. Sizing knob:
`--jrk-org-node` on `.jrk-org` (default 200px, the portal's, since 2026-12-16); everything else derives from it.
**Card text is CENTRED** — `__group-label` is the one exception.

- **It is a nested `<ul>`, not `role="tree"`.** A tree role promises roving
  tabindex and arrow-key movement between siblings, which nothing here
  implements — a claimed tree that ignores arrow keys is worse for a
  screen-reader user than the plain list they already know. Disclosure is the
  ordinary button + `aria-expanded` + `aria-controls` pattern. `aria-label` on
  the outer `<ul>` is required.
- **The connector is drawn at `text.muted`, not a border token** — 5.07:1 light,
  5.46:1 dark, recorded by hand because nothing gates the border namespace. The
  lines *are* the content: once a row is wide enough that a child is no longer
  visibly under its own parent, nothing else says who reports to whom, so
  1.4.11's 3:1 applies. `border.strong` at 1.71:1 is the value this obviously
  wants and it is wrong. Keep it thin instead — 1px, never 2px.
- **The card draws its own hairline**, like `.jrk-sheet`. A fill step bounds a
  tile exactly once per plane, and this is a plane covered in small boxes,
  usually already inside a `.jrk-card`.
- **`--stacked` is the escape valve for a wide fan**, and it is why the
  horizontal default is safe: twelve peers side by side is 2,300px no screen
  holds. LEAF CHILDREN ONLY — a stacked child with children of its own centres
  over its subtree and pulls off the spine. `<OrgNode>` warns in development.
- **Peers are spaced by PADDING, never `gap`.** The bus between siblings is two
  half-borders on adjacent nodes and needs them flush; a `gap` turns it into a
  dashed line nobody asked for. Same rule down the stacked spine.
- **Ends are trimmed with `border-color: transparent`, never `border: 0`** — the
  last node's stem shares a pseudo-element with its half of the bus, so removing
  the border takes the stem with it.
- **`aria-current` costs a measured signal**, exactly like the nav pill: the
  tinted wash is 1.16:1 on the light card. The **semibold name** is the channel
  that survives greyscale and both dichromacies. Do not drop it.
- The toggle's label is the **count** (`4 reports`), never a bare caret, so a
  collapsed node is still an answer. The caret does not rotate.

**`--rollup` is the one place the categorical palette is cycled.** Put it on the
branch whose children are the rollup units; each child takes the next slot and
its whole subtree inherits it through `--jrk-org-group`, which appears as a
keyline inside the card.

- **The no-cycling rule protects IDENTITY** — two chart lines sharing a colour
  cannot be told apart, because colour is the only thing naming them, which is
  why `seriesColor(8)` throws. Nothing in that reaches here: every node is
  labelled and the tree *draws* the grouping, so the keyline is an accelerator
  over a chart that already reads without it. Never promote it to the identity
  channel — no colour-only legend, no unlabelled node.
- **Guaranteed: adjacent siblings never collide.** Consecutive slots are exactly
  the pair the palette order was searched to maximise — dE 22.3 light / 16.5
  dark, floor 10. The org chart's adjacency requirement and the palette's search
  objective are the same objective, so cycle in canonical order and do not
  invent a different one for this.
- **The keyline carries TWO channels — hue and texture — and the first 8 groups
  are fully distinguishable because of it.** Texture is `ceil(slot / 2)`:
  slots 1–2 solid, 3–4 dashed, 5–6 dotted, 7–8 double-rail. That pairing is
  derived, not chosen: every collapsing pair is same-parity, so pairing slots up
  puts each bucket's two members an *odd* distance apart (always safe) and lands
  all nine collapsing pairs in different buckets. Hue alone leaves **9
  unseparable pairs in the first 8**; with texture it is **0**.
- **The ceiling is 3 × textures.** At most three hues here are pairwise CVD-safe
  (blue, orange, mint — the declared all-pairs cap), so four textures cap the
  theoretical maximum at **12**. Reaching 12 would mean abandoning the canonical
  slot order, which the palette forbids re-deriving, so this ships **8**.
- **Past 8, hue and texture repeat together** — group 9 is group 1 exactly.
  Deliberate: shifting texture on a second lap removes the exact repeats but
  buys 4 CVD collisions instead (7 unseparable → 4 at 15 groups). An exact
  repeat is visible to everyone and gets noticed; a CVD collision looks correct
  to the author and lands only on readers who cannot see it. Do not trade a
  visible failure for a silent one.
- **The texture definitions must be declared on `.jrk-org__node`, not
  `.jrk-org`.** A `var()` inside a custom property resolves against the element
  it is *declared* on, not where it is used — declared on `.jrk-org` (no
  `--jrk-org-group` there) all four become invalid-at-computed-value, the
  keyline falls back to the plain colour, and every texture silently vanishes
  with no error.
- **Keyline, not a coloured connector.** Tinting the connectors would drop the
  one mark that must clear 3:1 to 2.12–2.57:1 for mint, yellow, orange and teal
  in light. The keyline is also not a wash *by default*, because a full-card wash
  collides with `aria-current` — `accent.washHover` and `chart-tint-1` are the
  same colour. `.jrk-org--group-fill` is the variant that does fill the card, and
  it answers that collision by not bringing the wash at all: see below.
- **A vacant card keeps its keyline.** The vacancy is about the seat, the rollup
  about the branch — and blanking it would leave the children wearing a group
  their own parent does not.
- **One `--rollup` per chart.** Two both start at slot 1, so B's first child can
  land beside A's last in the same colour. `<OrgNode>` warns on nesting.

### `.jrk-org--group-fill` — the node carries the colour

`<OrgChart groupFill>`. A **rendering** choice over the same `--rollup`
mechanism, on the ROOT list: same slots, same order, same subtree cascade, and
every declaration falls back to the value the card already had — so on a chart
that never groups anything it changes nothing.

- **The fill is `chart.tint`, and the card's three ink levels are what decide
  it.** On the eight tints `text.primary` is 15.32–16.99:1 light / 9.68–11.85:1
  dark and `text.secondary` 7.98–8.85 / 5.58–6.83, but **`text.muted` fails at
  3.70–4.10 / 4.01–4.90** — so `__meta` steps up to secondary, and so does a
  `--vacant` name. On the saturated marks it collapses further: no ink but black
  clears 4.5:1 across the eight in *both* themes, which would flatten three
  levels to one, and `focus.ring` measures **1.26:1** on slot 5 in light, so the
  library's one focus ring would disappear on a filled card. On the tints it
  clears everywhere (worst 3.81:1 light, 5.26:1 dark).
- **It is the weaker variant at telling groups apart. Measured, dE 10 floor,
  both themes:**

  | | keyline (marks) | filled (tints) |
  |---|---|---|
  | worst adjacent pair | 22.3 / 16.5 | 4.5 / 8.6 |
  | adjacency guaranteed to | any count | **4 groups** |
  | all pairs guaranteed to | 3 | **2** |
  | 8 groups | 0 unseparable pairs | 18 / 16 |

  The break is at the 4|5 pair (7.0 / 8.6); 1–4 are clear at 14.5 / 17.1. Five or
  more groups warns in development. Re-ordering does not rescue it — the best of
  all 40,320 permutations is dE 8.8 in light, still under the floor — and texture
  is unavailable, because a patterned card fill is unreadable under text. So past
  four groups the fill is decoration over a tree that already draws the grouping;
  if a reader must tell six groups apart by colour, use the keyline.
- **The current card keeps its group fill** and states currency on a
  `border.accent` edge — 3.81:1 light / 5.26:1 dark, which makes it the rare
  "this is the one" in this library that clears the 3:1 signifier floor, against
  the plain card's 1.76:1 hairline over a 1.16:1 wash. On slot 1 the group's own
  mark is blue too, so there the edge says nothing and the accent ink on the name
  (4.51:1 / 5.26:1) carries it alone.
- **The hairline goes to the group's MARK**, because `border.default` is 1.11:1
  on a tint. Decorative separation only — a 1px edge is not something a reader
  compares across a chart. Colour only, 1px unchanged, so nothing reflows.
- **Hover is `overlay.hoverVeil`**, laid as a background-*image* over the fill so
  the tint declaration keeps serving the colour. A tint has no next plane, and
  `surface.hover` would replace the group colour with grey. Identical idiom to
  `.jrk-expander--pastel`; same 1.10–1.17:1 light / 1.19–1.26:1 dark band.
- **A vacant card keeps its fill**, for the same reason it keeps its keyline —
  and the dash moves to the group's mark, since `border.strong` is 1.24:1 on a
  tint and a dash nobody can see is not redundant coding.
- Every state is **restated at a specificity that wins on its own**, not on
  source order — the base card defines rest, `--link:hover`, `[aria-current]` and
  `--vacant` at (0,1,0)/(0,2,0), and a partial override leaves a hovered or
  current filled card wearing a grey plane where its group should be. Same reason
  the stacked branch restates its connectors.


### `.jrk-org--group-solid` — the node carries the colour at full strength

`<OrgChart groupSolid>`. The THIRD rendering of the one `--rollup` mechanism, on
the ROOT list, and the one the dense portfolio layout uses.

- **The fill is `chart.deep`, and the important thing about it is that it is not a
  new palette.** Same eight hues, same searched order as `chart.categorical`, each
  stepped down in lightness until **white** clears 4.5:1 — worst 4.54:1 light
  (teal), 4.58:1 dark (purple). It exists because of the fact the `group-fill`
  section states: on the marks no ink but black clears 4.5:1 and white clears it on
  none. Rather than change the ink, the fill moved.
- **Being a volume rather than a second palette is what carries the doctrine
  over**, and `validate` asserts each piece:

  | | keyline (marks) | solid (deep) |
  |---|---|---|
  | worst adjacent pair | 22.3 / 16.5 | **15.9 / 18.4** |
  | all pairs guaranteed to | 3 | **3** |
  | collapsing pairs in 8 | 9, all same-parity | **9, all same-parity** |
  | separated by texture | all 9 | **all 9** |

  So the `(1,2)(3,4)(5,6)(7,8)` texture bucketing still puts every collapsing pair
  an odd distance apart, and "the first eight groups are fully distinguishable"
  holds unchanged. **The parity assertion is the load-bearing one** — adjacency can
  survive a hand-edit that moves a pair onto an ODD distance, where no texture is
  waiting for it. `validate` also checks `chart.deep` still IS the categorical hue
  order; if that fails, nothing above transfers.
- **Three roles, three inks, and the call site must not be able to confuse them.**
  A **mark** (`--jrk-chart-N`) takes black, a **tint** (`--jrk-chart-tint-N`) takes
  the theme, a **deep fill** (`--jrk-chart-deep-N`) takes white. `chart.deep.ink`
  is white in *both* halves and is **not** `text.inverse`, which is `#000000` in
  dark and 4.0:1 at best here.
- **It is still not a series palette.** Tuned against its own ink rather than
  against the card, so every slot is ~4.5:1 on the plane — a shape, not a mark. A
  line or a bar takes `chart.categorical`.
- **A deep fill bounds itself** — 4.54:1 light, 3.29:1 dark against the card — so
  the tile is a shape without an edge, and the dark half's derivation carries an
  extra 3:1 floor against the dark card for exactly that. Hand-recorded on
  `chart.deep.boundsSelf`, because nothing gates a fill against the fill beneath
  it. **The 1px hairline stays anyway** (the undeepened mark since 2026-12-16; it
  was white and read as a halo), and not as decoration: two tiles of
  the SAME hue stacked flush in a `--column` have a **1.00:1** step between them
  and the hairline is the only thing there.
- **Three ink levels collapse to one**, so name, code and figure separate by size
  and weight alone. Flatten those and the variant has nothing left.
- **Focus is the one place it ADDS rather than replaces.** The ring is 1.10:1
  light / 2.09:1 dark directly on a deep fill, so the widened offset plus the 1px
  `focus.offset` collar is the entire reason a focused node has a visible ring.
  Ring-against-collar is 5.22:1 / 7.16:1 (theme constants, unchanged by the fill);
  collar-against-fill is 4.54:1 / 3.29:1.
- **A vacant card drops the fill** and keeps the colour on its dashed edge — a
  dash cannot be read over a saturated plane. This is where the variant and
  `group-fill` part company.
- **A node may sit outside the palette**: set `--jrk-org-group-solid` and
  `--jrk-org-solid-ink` **together** (`<OrgNode style>`), for a president's card or
  a holding company. One alone gives white-on-white and nothing checks it. Prefer
  `surface.inverse`/`text.inverse` — and it is right **because** it flips, not in
  spite of it. The card has to separate from `surface.default` in both halves and
  under every skin, and an inverse plane is *defined* as the maximum step off the
  plane. Worst case across all four palettes x both themes: ink **13.96:1**,
  step off the panel **12.91:1**. `surface.bannerDeep` looks better and is
  measurably wrong — stable dark navy in the BASE layer, but a skin owns its
  planes and vitrine sets it to `#e9eceb` in light, **1.025:1** off that skin's
  panel, so the card vanishes. It is a *banner* plane; nothing about it promises a
  step against a *card*. The rule is not "prefer a themed pair" (bannerDeep is
  one, with measured ink, and it fails) — it is that this card needs a plane whose
  step against `surface.default` is **guaranteed**. `--jrk-org-group` still works in that slot and
  still gets the bright mark, which is the pre-existing bargain, not the good one.
- Mutually exclusive with `groupFill`; both classes on one list is decided by
  source order in the stylesheet. Warns in development.

### `--column` and `.jrk-org__group` — the terminal level

`<OrgNode column>` holding `<OrgGroup label>`. The **third** layout for a level,
after the horizontal default and `--stacked`.

```html
<li class="jrk-org__node jrk-org__node--group-1">
  <div class="jrk-org__card">…manager…</div>
  <ul class="jrk-org__branch jrk-org__branch--column">
    <li class="jrk-org__group">
      <span class="jrk-org__group-label">WA</span>
      <ul class="jrk-org__group-items" aria-label="WA">
        <li class="jrk-org__node">
          <a class="jrk-org__card jrk-org__card--compact jrk-org__card--link" href="#">
            <span class="jrk-org__name">Boulders at Puget Sound</span>
            <span class="jrk-org__code">WST</span>
            <span class="jrk-org__meta">714 units</span>
          </a>
        </li>
      </ul>
    </li>
  </ul>
</li>
```

- **It draws NO connectors, on purpose, and that is defensible only because of
  the width.** A column sits directly under its parent card at exactly
  `--jrk-org-node`, so containment states the relationship — a stronger claim than
  a line, because a line can be traced to the wrong card in a thirty-card row and a
  box under a card cannot. `--stacked` needs its spine because it indents children
  AWAY from the parent; this never separates them. **The two widths agreeing IS the
  mechanism.**
- **For a TERMINAL level whose members are not compared with each other.** Twelve
  properties under a manager get looked up one at a time or counted, so fanning
  them out costs 2,300px and buys nothing. Five direct reports ARE compared and
  take the default. A `--column` node with a subtree of its own has no drawn
  hierarchy at all — `<OrgNode>` warns, **exempting `<OrgGroup>`**, because a group
  HAS children and the naive check fires on every correct column.
- **Only worth its keep with `--compact` tiles** (the portal's row since
  2026-12-16: half the card's padding, the card's own type). `column` sets that for its
  children via context and it inherits through the group, because the size is a
  property of the LEVEL — one full-size card among eleven tiles is a third taller
  than its neighbours. `compact` on a node overrides in both directions.
- **`.jrk-org__group` is the one channel left when colour is spent.** Every tile in
  a column is one hue and that hue names the ROLLUP, so a subdivision gets a
  bracket and a label. Whitespace cannot carry it either — the gap between groups
  and the gap between tiles would be the only difference, both a few pixels.
- **The label is neutral ink, NOT the group hue, and it is measured.** A deep fill
  can be the box's edge (3:1, graphical) and cannot be its text (4.5:1) in dark, in
  all eight slots — the same split the skinned accents record, same resolution.
  Nothing is lost: the hue is stated on every tile inside, the label carries the
  one fact nothing else does. Centred since 2026-11-23. **The box's edge is neutral
  as well since 2026-12-16** (the portal's box): the tiles already wear the hue.
- **`__code` is the identifier line, not a second `__role`** — a property code, a
  fund code. Same middle slot; a card takes one or the other. Uppercased and
  tracked in CSS so the value stays copyable, and deliberately NOT monospace: at
  `text.2xs` a mono face inside the card starts wrapping a five-character code.
- **The compact tile restates the `aria-current` padding compensation at 0-4-0.**
  The full card's rule ties at 0-3-0 and would grow a current tile ~8px taller and
  12px wider than every peer, inside a layout whose whole mechanism is that the
  stack is one width. Same 1px-in-1px-out arithmetic, compact values.
- **The name is NOT clamped (since 2026-12-16).** It was clamped to two lines so
  one long property name could not set a third line's height for its neighbours;
  the portal lets it wrap, and the portal's chart is the default now.

**Cards are centre-aligned (2026-08-26), reversing the documented start-aligned
rule.** That rule's observations still hold — centring is the diagram-tool look and
costs scanning on a wrapped name — but at this density a level is thirty cards wide
and the comparison runs ACROSS a row, so a shared optical centre is the axis it
runs along. The scanning cost is paid on the name.

**The portal's chart is the default (2026-12-16, directed).** Name `2xl` regular,
role / code / meta `xs`, 200px cards, drop / gutter / tick `space-2 / 1 / 2`, solid
cards edged in the undeepened mark, a vacant solid card keeps its fill and ink
under a dashed mark edge, a neutral group box, and the compact tile as the
portal's row. `palette` still defaults to `'cycled'` (CVD order); pass
`'generated'` for the portal's hues.

**Under a skin only the tile and the typeface change, and most of it is free.**
`.jrk-org__card` takes `radius-lg` and `.jrk-org__group` takes `radius-md` — through
TOKENS, unlike the base library's tiles — so industry and midgard square both and
vitrine rounds both with no rule written. Then: midgard adds its engraved bevel and
the display face on the full-size name (mixed case; a tracked-caps name does not
fit the card, and the compact tile is out because the display face is titles only),
vitrine adds the glass catch and no blur, and **industry adds nothing but the
squaring** — it takes no notch, because an org card is frequently a `--link` and
`clip-path` clips the focus ring along with the shadow, the filled variant owns
`background` so the notch edge would vanish, and the chart is always nested where
that skin already forbids a notch. **The eight fills, the ink and the connectors
are inherited whole and do not re-hue for an accent, a hazard hue or a tint** — the
slot order IS the colourblind mechanism.

## Hover card

The breakdown behind a headline number. `.jrk-hovercard-anchor` (a **block**
wrapper, so the tile keeps filling its grid track) holding the trigger and
`.jrk-hovercard` + `__header` `__row` `__label` `__value` `__note`. Modifiers
`--end` and `--above`; there is no auto-flip, because a measured position goes
stale the moment anything reflows under it.

**Opens on `:focus-within` as well as `:hover`.** That is the difference between
a disclosure and a decoration — hover alone makes the figures reachable only with
a pointer. The trigger must therefore be focusable (a `<button>` or a link, never
a bare `<div>`) and should carry `aria-describedby`.

On `surface.raised` with `shadow.lg`, not `.jrk-tooltip`'s `surface.inverse`: a
dark-on-light panel inverts at night to a near-white slab carrying a table of
numbers. It mirrors `.jrk-chart-tooltip`'s row grammar deliberately — if a fourth
label/value panel ever appears, merge all three rather than adding to the pile.

**Clipping trap:** the panel is `absolute` and escapes its anchor, so any ancestor
with `overflow: hidden` cuts it off — the **joined** `.jrk-stat-row` (the split
row is `overflow: visible` and is fine), `.jrk-expander`, and `.jrk-table-wrap`.
Nothing errors; the panel just does not appear.

## Feedback

- `.jrk-alert` + tone modifiers, `__icon` `__body` `__title` `__text`.
  `role="alert"` for critical, `role="status"` otherwise
- `.jrk-empty` + `__icon` `__title` `__text` `__actions` (`--inline`). Every data
  surface needs one — an empty table with no explanation reads as a bug. Say what
  would appear and give the action that produces it
- `.jrk-spinner` (`--sm` `--lg`) and `.jrk-loading`. A spinner alone announces
  nothing: pair with visible or `sr-only` text and `aria-busy` on the region
- `.jrk-menu` + `__item` (`--danger`) `__separator` `__label`
- `.jrk-modal` — a native `<dialog>`, so focus trapping, Esc, and inertness come
  from the platform rather than a script that has to get them right
- `.jrk-toast-region` + `.jrk-toast`. `aria-live` goes on the **region**, not each
  toast, or nothing is announced
- `.jrk-progress` + `__fill`

## Icons

SF Symbols cannot be shipped: Apple does not publish them as a webfont, and the
outlines are theirs. `<Icon>` provides original glyphs drawn to SF's
*behaviour*, and `.jrk-icon` is the contract any icon set can inherit.

```tsx
<Icon name="checkFill" />
<Icon name="chevronRight" weight="semibold" />
```

What makes an icon read as SF rather than as Feather/Lucide:

- **Sized in `em`, not px.** Icons scale with the text beside them and sit on
  the baseline. This is the single biggest difference and almost nobody does it.
  Use `size="sm|md|lg|xl"` only where the icon genuinely is not text-relative.
- **Weight tracks the text weight** — `light | medium | semibold | bold`.
- Round caps and joins; compact geometry that fills the 16 grid.
- **Filled variants for status and selected states.** The inner mark is punched
  out with `fill-rule="evenodd"`, so the badge wash behind shows through and the
  glyph never needs to know its background colour.

`<Badge>` renders the filled status glyph automatically via `STATUS_ICON`.

**For app iconography beyond this set, use Phosphor (MIT)** — the closest open
family to SF: multiple weights, round terminals, a real fill variant. Give it
`className="jrk-icon"` and it inherits the sizing, weight and baseline rules.

Component CSS sizes bare `svg` elements with `svg:not(.jrk-icon)`, so a legacy
inline SVG keeps its fixed size while anything carrying `.jrk-icon` gets the
text-relative contract.

## Layout & a11y primitives

`.jrk-stack` `.jrk-row` `.jrk-row-between` `.jrk-spacer` `.jrk-grid`
(`-2|-3|-4`) `.jrk-overflow-x` `.jrk-divider` `.jrk-divider-v`
`.jrk-sr-only` `.jrk-skip-link` `.jrk-scroll-thin` `.jrk-focus-ring`
`.jrk-tabular` `.jrk-mono` `.jrk-overline` `.jrk-caption`.

Wide content (tables, charts, code) scrolls inside its own container — the page
body must never scroll horizontally.

**`flex-wrap: wrap` on a column flex container** makes it multi-line and
`align-content: stretch` then inflates each line. It silently tripled a grid's
height once. If a column container wraps, set `flex-wrap: nowrap`.

## Theming

```ts
setTheme('dark');   // 'light' | 'dark' | 'system'
```

Stamps `data-theme` on `<html>`. An explicit stamp beats the OS preference in
both directions.
