# CLAUDE.md — jrk-analytics-design

Design library for JRK analytics dashboards. One token layer, a plain-CSS
component library, and React wrappers over the same class names.

## Output style
- Bullet points, not prose. No paragraphs over 2 sentences.
- No preamble, no summary of what you just did, no "Great question".
- Explain only when asked; otherwise show the code/command.
- Snowflake for SQL, Python for modeling/API, TypeScript for UI.

**There is exactly one consumer: `jrk-analytics-web-app`** — specifically
`apps/portal`, Next.js 15 / React 19 / Tailwind v4. It **vendors** this library:
`scripts/sync-design.mjs` there copies `package.json`, `LICENSE`, `dist`, `css`,
`react/src`, `tokens` into `vendor/jrk-analytics-design`, wiping the directory
first. So a change here is not live in the app until someone re-runs
`npm run sync:design`, and anything edited in that vendored copy is destroyed on
the next sync. Commit here before syncing — the script records the source SHA and
warns when the tree is dirty.

**NEVER vendor from a stale branch, and `git fetch` before you believe anything
about what this repo contains.** On 2026-08-10 a session on a feature branch that
was **9 commits behind `main`** ran `npm run sync:design`. The sync wiped
`react/src/Org.tsx` + `css/components/org.css` from the portal — the
`OrgChart` / `OrgNode` pair that `apps/portal/components/portfolio/OrgChart.tsx`
imports from `@jrk/design` and the org-chart page renders — because the branch
genuinely did not have them. They were merged to `main` in PR #9 while that branch
sat unfetched.

Two failures, and the second is the one that turned a small mistake into a wrong
conclusion recorded in this file:

1. **The vendor script is a mirror, so a stale source silently deletes.** The
   directory is wiped and re-copied; anything `main` has and your branch lacks is
   gone from the app. `.synced-from` records the SHA — read it, and check the
   portal's `git status` for **deletions** under `vendor/` after every sync.
2. **`git ls-tree origin/<branch>` against a ref you never fetched reports
   "absent", not "unknown".** That is how this file briefly claimed `Org.tsx` was
   "on no branch of this repo" and had been hand-edited into the vendored copy.
   It is on `main` and on `design/sso-login`, with docs stubs and authored
   previews. **Fetch first; a missing local ref is not evidence.**

Both were repaired the same day by re-vendoring from `main`, which left the
portal's `vendor/` byte-identical to its committed state apart from the
`.synced-from` SHA.

**A third source of `vendor/` deletions has nothing to do with branches, and
`git fetch` cannot catch it: an UNTRACKED artifact inside a directory the mirror
copies wholesale.** `dist/` is committed here, but `dist/types/` is gitignored —
it is design-sync's API-contract declarations from
`tsc -p .ds-sync/tsconfig.dts.json`, and `.gitignore` says outright it is "not
part of the library's committed dist/". The sync script copied the whole `dist`,
so the portal's `vendor/` carried whatever that scratch happened to hold in the
syncing developer's checkout. **Two people at the same SHA produced different
vendor trees**, and a sync from a copy predating `Menu` and `Spotlight` deleted
their `.d.ts` files from the portal on 2026-08-13. Nothing broke — the portal
resolves `@jrk/design` to `react/src/index.ts` and never referenced `dist/types`
— but the `D` lines were indistinguishable from the real failure above, and a
check that cries wolf stops being run. Fixed in the portal's `sync-design.mjs`
with a `SKIP` set and a `cpSync` filter, and `dist/types/` is gone from
`vendor/`. The durable rule: **the mirror copies directories, not git — anything
gitignored that lives inside `dist/`, `css/`, `react/src/` or `tokens/` ships to
the app as local scratch.** If you add generated output under those paths, either
commit it or add it to that `SKIP` set.

**`jrk_agents`, `jrk-audit-platform` and `JRK_FORMS` are NOT consumers**, and the
list that used to say so cost real design decisions. `jrk_agents` hand-rolls its
CSS and never wired the library at all; the two Jinja apps are out by decision.
Nothing here needs to run without a Node toolchain, work behind a `<link>` tag,
or avoid a React portal. If you find a constraint justified by "the Jinja apps",
it is justified by nothing — but check what else leans on it before removing it,
because some of those choices are still right for other reasons.

**This file loads every turn, so it holds only what you cannot derive from the
code.** Detail lives in the `jrk-design` skill, which loads on demand.

## Before you change anything

```bash
npm test    # build + check:css + validate + validate:skin + typecheck
```

That is the gate. It is fast; run it after every change.

## Where things live — one source per fact

| Fact | Single source | Generated, never edit |
|---|---|---|
| design values (color, space, type, radius) | `tokens/tokens.json` | `dist/jrk-tokens.css`, `dist/tokens.ts`, `dist/jrk-theme.tailwind.css` |
| a skin's colours, shadows and hazard hues | `tokens/skins/<stamp>.json` | `dist/jrk-skin-<stamp>.css` |
| a skin's geometry and type | `css/skins/<stamp>.css` (no colour, ever) | — |
| icon glyph paths | `tokens/icons.json` | `dist/icons.ts`, `dist/icons.js` |
| component behaviour | `css/components/*.css` + `react/src/*.tsx` | — |
| design doctrine and the conflict register | `.claude/skills/jrk-design/references/philosophy.md` | — |
| detailed rules and API reference | `.claude/skills/jrk-design/references/*.md` | — |
| per-component docs and demos for the Design System pane | `.design-sync/{docs,previews}/` | `.design-sync/.cache/` |
| the local zero-build gallery | `preview/*.html` | — |

`dist/` is generated **and committed**. The reason changed but the requirement did
not: it used to be that the Jinja apps had no Node toolchain; now it is that the
web app vendors `dist/` as a build input and never runs this library's build. A
stale committed `dist/` ships stale tokens to production.
`.ds-sync/`, `ds-bundle/`, `guides/` are sync tooling and build output: all
gitignored, none of it authored here, do not read them for reference.

Need more than the rules below? Load the **`jrk-design` skill** rather than
re-reading the CSS.

## The decision order

When a judgement call is not covered by a rule below, work these layers **in
order**, and let each spend only the budget the one above granted it:

**1 scope** (should this exist? default no) → **2 structure** (what pattern is
this an instance of?) → **3 behavior** (how is it operated and recovered?) →
**4 rendering** (how densely and quietly is it drawn?) → **5 epistemics** (can
the reader interrogate it?).

You cannot render your way out of a scope problem. Restraint applies to
decoration, never to signifiers or capability. Full doctrine and the conflict
register: `references/philosophy.md` in the `jrk-design` skill.

## Hard rules

**`tokens/tokens.json` is the only source of truth for design values.** Changing
a color means editing it and running `npm run build`. `check:css` fails on a raw
hex in a component file, so there is no way around it.

**Never hand-pick a color.** `npm run validate` is the arbiter: lightness band,
chroma floor, colorblind separation, normal-vision floor, WCAG contrast — both
themes, real surfaces. If a color fails, re-step it; do not lower the gate. The
full run needs the `dataviz` skill's validator:
`JRK_DATAVIZ=/path/to/skills/dataviz npm run validate`.

**`validate` only sees NAMED colour tokens, so a colour hidden inside a string is
unreachable to it.** `shadow.focus.light` carried `rgba(3, 0, 192, …)` — the
systemIndigo accent from two accents ago — for that entire time, so every focus
ring in the product bloomed a violet that appears nowhere else in the file around a
`#0069d9` core, and the dark half was still the dead `#9ee4ff` pastel. Both are now
the theme's own `focus.ring`. The same blind spot covers the `border` and `overlay`
namespaces, whose figures are hand-recorded on their tokens. **If you put a colour
in a shadow, a gradient or a `data:` URL, nothing will check it — measure by hand
and write the number down.**

**THE BASE LIBRARY NO LONGER HAS A LAYOUT-DEPENDENT CONTRAST FACT — the
`.jrk-topbar--brand` ramp gave its saturated middle up on 2026-08-25** and is now
`#ffffff → #cee0ff → #ffffff` under ink `#1d273d`: a white bar with a soft blue
bloom. **Worst ink ANYWHERE on the bar is 11.16:1** and there is no failing span,
so nothing about where things sit on it affects whether they can be read. Dark is
untouched.

**Keep the retired version in mind, because the shape of the mistake recurs.** The
old ramp was `#d5dfff → #245ec6 → #ffffff`: both ENDS passed (11.23:1, 14.90:1)
and the INTERIOR failed at 2.48:1 across roughly a third of the width, because the
ink sat *between* the two ends in luminance rather than below both. That is the
*opposite* of the convexity argument the four positional tones rely on, and **on a
ramp like that, checking the stops is not enough — the spans between them have to
be checked too.** The new ramp is still non-monotonic and its endpoints still do
not bound it; what changed is that the extremum is now the **declared `via` stop**,
so checking the three stops happens to bound the bar. Move `via` off the extremum
and the spans need walking again.

**The general rule this settles, and it now has two independent confirmations: a
band that must be crossable by text is a WASH; a vivid one is a promise about
layout.** Industry's stripe took the vivid option by direction and carries the
promise; this bar took the wash and is free of it. Note what did NOT have to change
to buy that — the ink, the ring, the dark ramp and every control treatment on the
bar are untouched. **The saturated middle was the whole cost.** The bounded grounds
`shell.css` gives the segmented control and the ghost buttons on this variant are
consequently no longer load-bearing; they are kept as styling and as the shape a
skin inherits, and both rules say so. If either is ever needed for legibility
again, the ramp has regressed — fix the ramp, not the compensation.

**THE LOOK IS A SOFT WEB UI ON AN APPLE COLOUR FOUNDATION** (since 2026-08-13).
White cards on a `#fbfbfb` page, pill controls, tall chrome.
**Geometry, elevation and the page plane changed; not one measured colour
did.** Several notes in this repo still argue for tight radii, a flat page and
no-resting-shadow using "Apple does it this way" as the premise — those are marked
where they stand, and the premise is what expired, not the measurement. **Anything
justified by a contrast ratio, a CVD ΔE or a WCAG floor is untouched and is not up
for restyling.**

**SQUARE TILES, ROUNDED OVERLAYS — and that split is the rule, not a list of
exceptions.** Directed 2026-08-14: `.jrk-card`, `.jrk-stat`, both `.jrk-stat-row`
forms, `.jrk-chart-card`, `.jrk-table-wrap`, `.jrk-sheet` and (by composition)
`.jrk-expander` are all `radius.none`. Anything that floats ABOVE the page keeps
its radius — `.jrk-modal`, `.jrk-menu`, `.jrk-hovercard`, `.jrk-tooltip`,
`.jrk-nav-flyout`, `.jrk-spotlight` — as do controls, badges, tags and the
interior chrome inside a tile. This supersedes "generous radii" in the paragraph
above for tiles only; the ladder is a CONTROL ladder now. Two consequences worth
carrying: `radius.xl` is referenced by exactly one component and is not dead, and
the enclosure is carried entirely by the hairline, the shadow and — in dark only —
the fill step, which is why none of those may be dropped on the grounds that a
tile "looks bounded enough". In light there are just the two.

**The light page is a `#fbfbfb` WHISPER, so in light the card is still bounded by
the hairline and the shadow — treat the fill step as decoration.** `.jrk-card`
draws `border.subtle` (1.21:1 light, 1.24:1 dark) and rests on `shadow.card`. In
light the card-on-page step is **1.035:1**, which is real but far below the
1.09:1 of the `#f5f5f7` era and the 1.12:1 of `#f2f2f7` — it cannot bound a tile
on its own, so a new top-level surface must still bring its own edge. Dark is
unchanged: `#232326` on `#141416`
(1.17:1) plus the same hairline, and `shadow.card` is `none` there because a black
shadow on `#141416` renders nothing. **One mechanism, both themes, per-theme
values** — a light-hairline/dark-fill split is the shape the conflict register
calls the most expensive thing in the file to forget.

**The standing cost survives the tint, and it is the thing to carry: a new
top-level tile must bring its own edge.** Every plane is self-bounding —
`.jrk-card`, `.jrk-topbar` and `.jrk-sidebar` all carry `border.subtle`, and the
first two carry `shadow.card` as well — which is what made the page safe to move
in either direction. A 1.035:1 step is not a boundary you can build on.

**`surface.canvas.light` and the card's edge are a PAIR. Never move one alone.**
This has been got wrong once, expensively: the flat page originally shipped with a
2px brand edge doing the bounding, the edge was later removed, the page was not
un-flattened with it, and light cards sat at a 1.00:1 step behind a transparent
border — no boundary at all — and shipped that way. So: **page flat → the card
needs its own edge; page tinted → the fill step *may* be the edge and the border
*may* go transparent.** Note the direction of that permission — the safe move
through this transition is the one that leaves a tile MORE bounded, never less,
which is why the `#f5f5f7` period kept every edge it had, why flattening back out
of it was safe, and why the `#fbfbfb` move on 2026-08-16 is the clean worked
example: it ADDS a step (1.000:1 → 1.035:1) and keeps every edge, so tiles came
out more bounded, not less. **Read the rule, not the value:** the page went
`#ffffff` → `#f5f5f7` → `#ffffff` inside 2026-08-13 alone, then to `#fbfbfb`
three days later. The tint grants permission to drop the hairline; that
permission is **declined**, because 1.035:1 is a whisper and the broken state
above was a 1.00:1 step behind a *transparent* border. The border being real is
the whole difference.

**If the page is ever tinted again it must not land on `#f2f2f7`:** that value is
`surface.subtle`, and **`surface.subtle.light` cannot move.** `text.muted` is
4.59:1 on it and 4.23:1 on the next step down, so the first deepening puts a table
header's own label under the floor. It is a fixed point that other surfaces are
chosen around, and a `#f2f2f7` page would force subtle to equal the page — a state
this library has shipped and regretted. `#f5f5f7` is the value that was solved for
last time, and `#fbfbfb` clears the constraint from the other side by staying
*lighter* than subtle. Subtle is currently a **1.08:1** recess off the page and
1.12:1 off the card — the page figure is not durable, and every step the page
takes toward subtle eats it: through the `#f5f5f7` period it was 1.02:1, i.e.
invisible there, while still working correctly inside a card. Want a recess that
survives a re-tint? `surface.track`, or put the thing in a card.

**Elevation is a LADDER now, not a switch: rest → hover → popover.** Every card
rests on `shadow.card`; both `--interactive:hover` and `--raised` step up to
`shadow.cardRaise`, a dedicated pair of card-only tokens rather than a rung of the
generic `sm/md/lg/xl` ladder (which still serves popovers — `.jrk-menu` is
`shadow.lg`). In dark `shadow.card` is `none` and `cardRaise` is a single soft
black, so the ladder collapses to one step there and `surface.cardHover` carries
the hover instead. This
reverses the old "elevation is opt-in at rest, a dashboard of tiles reads calmer
flat" rule. **What must be protected is the GAP** — point rest and hover at the
same token, or grow one without the other, and a card stops responding to the
pointer. `--seamless` and `--flush` drop the shadow with the border, or they stop
meaning what they say.

**Controls are pills (`radius.full`) and fields are not.** A text field is a
container for left-aligned text and a fully-rounded one curls in on the first
glyph. `.jrk-input--pill` is the opt-in for a short search box.

Because the card is the chart surface, marks are validated against `#ffffff` /
`#232326`.

**`.jrk-card` and friends carry a 1px border and that must never become
`border: 0`.** The base colour is now `border.subtle` rather than transparent, but
the rule is unchanged and is about the WIDTH: everything that gives a tile a
different edge — `--outlined` (heavier), `--seamless` / `--flush` (none), and the
nesting rules — only ever changes a COLOR, so an edge appearing or disappearing
never reflows the layout by a pixel. `border: 0` also sets `border-style: none`,
after which a `border-color` on its own paints nothing at all. That is the quiet
way this breaks.

**A NESTED tile gets a 1px neutral hairline, because a fill step only works
once.** A tile inside another tile sits on the card plane, where its own
`surface.default` equals what it sits on. `nesting.css` is the single home for
that rule. It used to enforce the opposite — suppressing a brand edge on nested
tiles — and the selectors did not change, only their reason.

**`.jrk-sheet` is the one tile with a real hairline by default.** It is designed
to sit on `.jrk-content--document`, which IS the card plane, so it has no fill
step to inherit and draws `border.default` itself.

**`surface.subtle` is a recess off the CARD** (`#f2f2f7`, 1.12:1) and is
effectively invisible on the page — see the pinning note above. It still does not
replace `surface.track`, which is recessed in both themes where this one is a
recess in light and a lift in dark (`#2c2c2e` is lighter than the `#232326` card).
`surface.hover` is the same value; interactive cards still use
`surface.cardHover`, because that is the token that means "hover on a card" and the
shadow is the better lift signal in light.

**A token that names a plane goes wrong when it becomes EQUAL to the plane it sits
on, and nothing gates that** — the validator measures text and marks, never a fill
against the fill beneath it. Three instances are on record: `surface.raisedHover`
equalling `surface.raised` in dark (menus had no hover at all), `surface.disabled`
equalling the card twice after the card moved, and `.jrk-input--filled` filling
`surface.default` on a topbar that had just moved onto `surface.default` — fixed to
`surface.subtle` in the same commit. **When you move a plane, grep for what fills
against it.**

**The dark page is not `#000000`, and that is deliberate.** iOS grouped dark is
true black; at 1920x1080 it halates against near-white text and reads as a void.
The page follows macOS instead. When the brand edge was removed this value was
deliberately left alone and the CARD was lifted (`#1c1c1e` → `#232326`) to widen
the step, so the halation decision stayed settled. Same reason `text.primary` in
dark is `#ebebf0`, not `#ffffff`. Both noted on their tokens. Lifting the card
cost every dark chart mark ~8% contrast — worst case 4.30:1, all still passing.
**When you move a surface, move what MEASURES it in the same commit.**
`$meta.surfaces` and `chart.chrome.surface` both stayed at the old `#1c1c1e`, so
`validate` spent that period reporting dark against a card that no longer
existed, and the second one is stroked as the ring around a dot — a gap that was
painting a dark outline. `validate` now gates both against `surface.default`.

**An interactive card's hover needs BOTH a shadow and a fill, because each works
in only one theme.** The shadow carries light and is invisible in dark (a black
shadow on `#141416`); `surface.cardHover` lifts 1.125:1 in dark and is a deliberate
no-op in light. Neither is redundant — which one does nothing depends on the theme.

**Adopt Apple values only where they pass.** Apple's palette is not
accessibility-clean — `systemGray` is 2.92:1 as body text, `systemIndigo` is
3.36:1 as dark link text, and `systemBlue` gives a white button label only
4.02:1. All three are rejected here. Measure before reaching for an Apple hex;
the deviations are noted on each token.

**The chart series palette is never cycled.** Eight slots, fixed order — the
order is the colorblind-safety mechanism, derived by search across both modes
jointly. A ninth series folds into "Other" or facets. `seriesColor(8)` throws on
purpose. Scatter/bubble/choropleth/small-multiples cap at three. **Known debt,
now accepted at its worst:** the derivation holds systemIndigo out "as the UI
accent", which has been stale since the accent left indigo. The accent is now
blue at hue 212° and slot 1 is systemBlue at 211° — the same hue, and slot 1 is
the default single-series color for every bar list, cell bar and sparkline. The
palette has NOT been re-derived; only lightness separates them (white on the
accent is 5.22:1, on slot 1 it is 4.02:1). So: never put a chart on an accent
wash, and never let a lone blue series sit beside a `.jrk-btn--cta` in the same
tile without a label between them. **The tinted `--primary` inherits a second,
milder version of the same collision**: its fill family (`accent.wash` /
`washHover` / `washActive`) lands on top of `--jrk-chart-tint-1` — `#cfe1fd`
against `#c7deff` in light, `#143a5e` against `#113a5e` in dark, i.e. the same
color. Accepted, because the two are never the identity channel for the same
thing and the button carries a label. It used to carry a hairline as well and
no longer does (see the borderless-pill rule below), so the label is now the
whole of the difference — which makes the rule it produces stricter, not looser:
a tinted button does not sit inside a chart tile among tint-filled marks.

**Color is never the only signal.** Status needs icon + label. Deltas state
direction in text. Charts have a table view.

**Hue only separates ADJACENT slots.** The order was searched to maximise the
worst adjacent pair, which pushes similar hues apart — so **every pair that
collapses under CVD is SAME-PARITY**, `(n, n+2)`, `(n, n+4)` or `(n, n+6)`, and
every odd distance is clear (worst adjacent ΔE 16.5, floor 10). Orange/yellow is
ΔE 0.8, i.e. the same color, and it sits at `(2, 4)`. `{orange, yellow, pink,
brown}` collapse PAIRWISE — all six pairs. This used to be written as "every
collapsing pair is `(n, n+4)`", which `validate` has always disproved in its own
output; the parity form is the measured one, and anything walking the slots in
order (org-chart rollup groups) takes its adjacent-pair safety from it. Each slot
therefore also carries a **dash** (`--jrk-chart-dash-N`, lines, opt-in via
`data-encoding="redundant"` because a dash otherwise means threshold) and a
**shape** (`seriesShape(i)`, mandatory on scatter). `validate` fails if a
collapsing pair ever shares both.

**`--jrk-chart-*` and `--jrk-chart-tint-*` are not interchangeable.** The
categorical set carries identity and is CVD-validated. Tints are pastel fills
for marks that are *already* labelled; the validator deliberately skips them, so
using one where color is the identity channel is a bug no gate will catch.
**Now measured, because a skipped set invites the assumption that it is merely
weaker rather than unsafe:** at validate's own dE 10 floor the tints' worst
ADJACENT pair is **4.5 light / 8.6 dark** against the marks' 22.3 / 16.5, and the
all-pairs safe cap is **2 slots** against 3. Adjacency does hold for the first
four slots (14.5 / 17.1) and breaks at the 4|5 pair, which is the only reason
`.jrk-org--group-fill` can exist at all — and re-ordering cannot fix it, the best
of all 40,320 permutations being dE 8.8 in light. A tint fill is legal on a
labelled object up to about four; past that it is decoration.
**The other half of why a tint is the only fill that can sit under text:** on the
saturated marks no ink but BLACK clears 4.5:1, in both themes, and `focus.ring`
measures **1.26:1** on slot 5 in light — so a solid-mark surface costs the
library's one focus ring. On the tints that ring clears everywhere (3.81:1 worst
light, 5.26:1 dark), `text.primary` and `text.secondary` clear, and `text.muted`
FAILS on all eight (3.70–4.10 light) — so anything muted must step up when it
lands on a tint.


**THERE IS A THIRD CHART NAMESPACE NOW — `--jrk-chart-deep-*`, added 2026-08-26 —
AND IT IS A VOLUME OF THE CATEGORICAL PALETTE, NOT A SECOND PALETTE.** Same eight
hues, same searched order, each stepped down in lightness until **white** clears
4.5:1 (worst 4.54:1 light, 4.58:1 dark). That distinction is the whole reason the
colourblind doctrine above did not have to be re-argued for it, and `validate`
asserts each half of it: worst adjacent **dE 15.9 light / 18.4 dark** against the
marks' 22.3 / 16.5, all-pairs safe cap **3 in both halves — identical to
`seriesCapAllPairs`** — and all **nine** collapsing pairs still SAME-PARITY, so
the org chart's `(1,2)(3,4)(5,6)(7,8)` texture buckets separate every one of them
and "the first eight groups are fully distinguishable" carries over word for word.
**The parity check is the load-bearing gate**, because adjacency can survive a
hand-edit that quietly moves a pair onto an ODD distance, where no texture is
waiting for it. It also gates that `chart.deep` still IS the categorical hue
order; if that ever fails, nothing else transfers and the set needs re-deriving
from scratch.

**Read it as the general rule: when an ink cannot survive a fill, move the FILL.**
The paragraph above is right that no ink but black works on the marks — so
`.jrk-org--group-solid` was not given a different ink, it was given a different
volume of the same hues. Three roles, three inks, and the call site must never be
able to confuse them: a **mark** takes black, a **tint** takes the theme, a **deep
fill** takes white. A deep fill also **bounds itself** (4.54:1 light, 3.29:1 dark
against the card), so it is a shape without an edge — which is why the dark half's
derivation carries an extra 3:1 floor against the dark card and why that figure is
hand-recorded on `chart.deep.boundsSelf`: **nothing gates a fill against the fill
beneath it.** `chart.deep.ink` is white in BOTH halves and is **not**
`text.inverse`, which is `#000000` in dark and 4.0:1 at best here.

**A DEEP FILL IS STILL NOT A SERIES PALETTE.** It is tuned against its own ink
rather than against the card, so every slot is ~4.5:1 on the plane — which is a
shape, not a mark. A line or a bar takes `chart.categorical`. The focus story is
unchanged and is worth knowing before restyling it: the ring is **1.10:1 light /
2.09:1 dark** directly on a deep fill, so the `focus.offset` collar the solid
variant draws is not belt-and-braces, it is the entire reason a focused node has a
visible ring. Ring-against-collar (5.22:1 / 7.16:1) is a pair of theme constants
and did not move when the fill went deep; what improved is the collar against the
fill, now 4.54:1 / 3.29:1.

**PUTTING A NODE OUTSIDE THE ROLLUP PALETTE TAKES `surface.inverse`, AND IT TAKES
IT *BECAUSE* THAT PLANE FLIPS.** `.jrk-org--group-solid` lets a consumer set
`--jrk-org-group-solid` + `--jrk-org-solid-ink` on a node (an apex card, a holding
company). What that card has to do is separate from `surface.default` — the plane
every other card in the chart sits on — in both halves AND under every skin, and an
**inverse plane is defined as the maximum step off the plane**, so whichever way
the theme goes it goes the other. Worst case across base / industry / midgard /
vitrine × light / dark: ink **13.96:1** on the fill, **12.91:1** of step against
the panel.

**`surface.bannerDeep` looks like the better answer and is measurably the wrong
one — this is the instructive half.** It reads as a stable dark navy `#14375e` in
the BASE layer, which is where a check naturally starts, so "themed pair, dark in
both halves, recorded white ink" all come back green. **A skin owns its own
planes:** `vitrine` sets it to `#e9eceb` in light, which is **1.025:1** against
that skin's panel — the apex card disappears into the chart, and only a render
under that skin shows it. It is a **banner** plane, built to sit under the
topbar's own ink; nothing about it promises a step against a **card**. So the rule
is NOT "prefer a themed pair" — bannerDeep is a themed pair with measured ink and
it still fails. **A token's guarantee is about the plane it was designed against,
and borrowing it for a different plane borrows nothing.** Check a candidate under
all four palettes, not just the base one.

**THE ORG CHART HAS A THIRD LEVEL LAYOUT AND IT DRAWS NO CONNECTORS ON PURPOSE.**
`--stacked` indents children away from the parent and then spends a spine
reconnecting them; `--column` never separates them — it sits directly under the
parent card at **exactly `--jrk-org-node`**, so containment states the
relationship, and that is a stronger claim than a line because a line can be
traced to the wrong card in a thirty-card row and a box under a card cannot. **The
two widths agreeing IS the mechanism**; break that and the level loses its only
statement of hierarchy. It is for a TERMINAL level whose members are not compared
with each other (twelve properties get looked up one at a time, so fanning them out
costs 2,300px and buys nothing), it is only worth its keep with `--compact` tiles,
and a `--column` node with a subtree of its own has no drawn hierarchy at all — the
React layer warns, exempting `<OrgGroup>`, because a group HAS children and the
naive check fires on every correct column.

**`.jrk-org__group` is the one channel left when colour is already spent.** Every
tile in a column is one hue and that hue names the ROLLUP, so a subdivision inside
it gets a bracket and a label. **The label is neutral ink, NOT the group hue, and
that is measured:** a deep fill cannot be its text (4.5:1) in dark, in all eight
slots. **The box's edge is neutral too since 2026-12-16** (the portal's box; it
took the deep fill before). Two things about the solid tile that look removable
and are not: the **1px hairline** (the undeepened MARK since 2026-12-16, white
before) stays even though a deep fill bounds itself, because two tiles of the SAME
hue stacked flush in a column have a **1.00:1** step between them and the hairline
is the only thing there; and the compact tile **restates** the `aria-current` padding
compensation at 0-4-0, because the full card's rule ties at 0-3-0 and would grow a
current tile ~8px taller than every peer inside a layout whose whole mechanism is
that the stack is one width.

**ORG CARDS ARE CENTRE-ALIGNED NOW (2026-08-26), REVERSING A DOCUMENTED
DECISION.** The old rule was start-aligned, on the grounds that centring is the
diagram-tool look and costs scanning on a wrapped name. **Both observations still
hold; what expired is the premise, not the measurement** — at this density a level
is thirty cards wide and the comparison runs ACROSS a row, so centred text gives
every card in it the same optical centre. The scanning cost is real and is paid on
the name. `--compact` clamped it to two lines until 2026-12-16; it no longer does
(the portal's rows let a long name wrap), so a long name now costs its tile height.
`.jrk-org__group-label` was the one string left start-aligned; since 2026-11-23 it is
CENTRED too, following the portal's later directed change (one exception to a rule
that is otherwise consistent reads as an error).

**THE PORTAL'S ORG CHART IS THE LIBRARY DEFAULT (2026-12-16, directed: "the site
has the preferred org chart style").** Measured equal against the portal's CSS in
both themes: name `2xl` regular (weight is left for `aria-current`), role / code /
meta `xs`, `--jrk-org-node` 200px, drop / gutter / tick `space-2 / 1 / 2`, solid
cards edged in the undeepened mark, a vacant solid card keeps its deep fill and
white ink under a dashed mark edge, `.jrk-org__group` takes a neutral edge, and
`--compact` is the portal's state-box row (half the padding, the full card's type,
no clamp). **`palette` still defaults to `'cycled'`**: the portal passes
`'generated'`, but generated hues carry no colourblind order. Two skin comments are
now stale and were left (skin files untouched): midgard's "white 1px border" and
its "176px".

**UNDER A SKIN ONLY THE TILE AND THE TYPEFACE CHANGE, and most of that is free
because the org chart takes its radius from TOKENS.** `.jrk-org__card` reaches for
`radius-lg` and `.jrk-org__group` for `radius-md`, unlike the base library's tiles
which reach for `radius.none` directly — so industry and midgard square both with
no rule written and vitrine rounds both, which is the one place vitrine's radius
override works without naming the element. On top of that: **midgard** adds its
engraved bevel and sets the full-size name in `font.display` **mixed case** (a
tracked-caps name does not fit the card, and the compact tile is excluded because the
display face is titles only); **vitrine** adds the glass catch and no blur (two
frosted layers read as fog); **industry adds nothing but the squaring**, and its
`no notch` decision is recorded in the skin file rather than left implicit — an org
card is frequently a `--link`, and `clip-path` clips the **focus ring** along with
the shadow, the filled variant owns `background` so the notch EDGE would vanish,
and the chart is always nested where that skin already forbids a notch. **The eight
fills, the ink and the connectors are inherited whole by all three skins and do not
re-hue for an accent or a hazard hue** — the slot order IS the colourblind
mechanism, exactly as `chart.*` does not follow `data-accent`.

**THE VIVID TILE TONES ARE TWO DIFFERENT KINDS OF THING, and the rules are nearly
opposite.** `gradient.{rose,violet,blue,teal}` are POSITIONAL — assign by slot,
never by meaning, because half the positional pairs collapse under CVD and colour
cannot carry identity. `gradient.{critical,warning,good}`, added 2026-08-20, are
SEMANTIC: the hue is supposed to mean what the label says, and a tone that does
*not* match the severity in the label is the bug. **They are not tones five, six
and seven.** Four rules, and the second and third are the ones that get forgotten:
**(1) ONE TONE PER ROW**, chosen by the row's worst severity — never mix the three,
and never mix them with a positional tone. That is what answers the CVD objection
rather than pretending it was passed: telling red from burnt orange under
deuteranopia is exactly what this palette cannot do, and a uniform row removes the
task instead of failing it. **(2) The severity must ALSO be in the label or the
value** — the tone is redundant encoding, same standing as `chart.tint`. **(3) A
row with nothing wrong in it takes NO vivid tone at all, not the good one.**
Green-for-fine on every dashboard is a heat blanket: if every row is lit, none of
them leads; `good` is for a row whose SUBJECT is an improvement, not the resting
state of a healthy row. **(4) Two of the three values will look wrong and are
not.** `warning.from` is `#b45400`, a burnt orange close to brown, because
`status.warning.mark` `#ff9500` gives white 2.20:1 and cannot be a vivid stop at
all; `good.from` is `#00813a`, a deep forest green, not `status.good.mark`
`#34c759` at 2.22:1. Both are their hue held down to where white ink survives. A
brighter orange means giving up white text, which means giving up `gradient.ink`,
which means it is not this component. `critical.from` is `status.critical.solid`
verbatim, so a critical row and a `.jrk-btn--danger` are the same red on purpose.

**The typeface is Inter, loaded by `css/fonts.css`.** SF Pro cannot be shipped,
so Inter is the stand-in everywhere — including on Apple hardware, so that the
tracking tokens are right for one face instead of half-right for two.
`css/index.css` imports it from Google Fonts, which means a consuming app needs
`style-src fonts.googleapis.com` + `font-src fonts.gstatic.com` in its CSP and
should add the preconnect pair to its `<head>`. The self-host and `next/font`
escape hatches are both documented in `css/fonts.css`.

**Icons are `em`-sized and inherit text weight.** That is what makes them feel
native rather than bolted on. Status glyphs are filled with the inner mark
punched out, so they work on any badge wash. SF Symbols cannot be shipped — no
webfont, and the outlines are Apple's; use Phosphor (MIT) with
`className="jrk-icon"` beyond the built-in set.

**The accent is a saturated blue, and every role takes the anchor.** `#0069d9`
(hue 212°) is the brand anchor and it measures everywhere it is used: 5.22:1 on
the white card, 5.04:1 on the `#fbfbfb` page, white label at 5.22:1. So
`accent.text`, `text.link`, `border.accent` and `focus.ring` are all the anchor
itself. That is the *point* of this value — the previous accent was a pastel
that could not be text or a signifier on a light surface, and each of those four
roles needed its own bespoke step. **The PAGE is still the binding surface**, and
it is what pins the anchor: a lighter blue that looks fine on the white card
fails there.

**It is not `systemBlue`.** `#007aff` gives a white label 4.02:1 and link text
3.88:1 on the page. `#0069d9` is the shallowest step on the hue that clears
4.5:1 in every light-mode role. Do not "correct" it back to the Apple hex.

**`accent.onSolid` is `#ffffff` in both modes, and is still not `text.inverse`.**
The rule is not "white" and not "dark ink" — this token has been white, then
`#052f3b` for the pastel era, then white again. It is **whatever measures against
`accent.solid`**, so re-measure it whenever the anchor moves. It stays distinct
from `text.inverse`, which is `#ffffff` light / `#000000` dark for the inverse
surface: the two now agree in light and disagree in dark. Do not collapse them,
and **do not borrow `accent.onSolid` as a generic "label on a filled control"** —
`.jrk-btn--danger-solid` did, so a red button's ink direction moved every time
the accent did. That is what `status.critical.solid` / `.onSolid` are for.

**The accent has two button volumes, and which one is the DEFAULT is the whole
decision.** `.jrk-btn--primary` is **tinted** — `accent.wash` fill,
`accent.washText` label, no border — and it is the everyday button. `.jrk-btn--cta` is the solid anchor with a white label, and there is **at
most one per view**, for the action that commits. `--primary` used to *be* the
solid one; the reason it moved is that a screen here shows a page-header action, an
export, a filter and a segmented control at once, and four saturated blue
rectangles tell the reader nothing about which one commits. Three details are
load-bearing, all of them recorded on the tokens: the label is `washText`, not
`accent.text` (the anchor is 4.49:1 on the wash — under by 0.01); the wash cannot
bound the control (1.16:1 on the white card, 1.06:1 on the dark one), so **this
button has no boundary at all in dark** and `shadow.sm` is the only one it has in
light; and `accent.washBorder` is kept far below `border.accent`, which means
*selected* on a segment or tab — if those two ever converge, a button and a chosen
control look alike.

**EVERY WASH-FILLED PILL IS BORDERLESS, directed 2026-08-19, and the four move
together.** `.jrk-btn--primary`, the `.jrk-btn-group` thumb, the selected
`.jrk-tabs--pills` tab and `.jrk-expander__tag` all dropped `accent.washBorder`;
`.jrk-nav-item[aria-current]` and `.jrk-sidebar__action[aria-current]` never had
one. The 1px stays reserved as `transparent` on all of them — **never `border: 0`**,
which also kills `border-style` and makes a later `border-color` paint nothing —
so an edge coming back reflows nothing. What this *costs* is written on each rule
and summarised in the two paragraphs below; read them before adding a fifth wash
pill, because the fill is 1.06:1 on the dark card and there is nothing behind it.
`accent.washBorder` has ONE consumer left, and it is not a pill:
`.jrk-org__card[aria-current]`, in two rules (the resting card and
`--link[aria-current]:hover`). **`.jrk-input--search` / `[type='search']` lost it
on 2026-08-20** — it was the last wash-filled *control* still drawing an edge, and
a single holdout reads as an oversight rather than as an exception. So the rule is
now simply: **no control draws a wash edge; one tile does.** If the org card ever
loses it too, delete the token rather than leave a colour nothing draws — and note
that three files still *mention* it in comments (`button.css`, `form.css`,
`shell.css`) as the one-line way to put an edge back, so grep for the
`border-color:` declaration rather than the token name.

**NO BUTTON DRAWS A BORDER ANY MORE. The white ones went on 2026-08-20 and they
state "raised" with `shadow.md` instead.** `.jrk-btn--secondary` and
`.jrk-btn--danger` dropped `border.default` and stepped up from `shadow.sm` to
`shadow.md` — the `--cta` / segmented-thumb rung, the one the shadow namespace
says has to read as LIFT. **The step up is not decoration, it is the whole
boundary:** `surface.raised.light` is `#ffffff`, i.e. `surface.default` verbatim,
so a white button on a card has a **1.00:1** fill step and on the page a 1.035:1
one, and `shadow.sm` was tuned to sit *under* a hairline. **The themes split the
useful way round for once** — light has no fill step and a working shadow, dark
has a real **1.125:1** step off the card and a shadow that renders nothing. One
mechanism each, neither redundant, the `.jrk-card--interactive:hover` shape again.
**That is also why the white pill survives un-bordering where `--primary` did
not:** the wash is 1.06:1 on the dark card with nothing behind it, so that
variant genuinely has no dark boundary and this one does. Two consequences:
`shadow.sm` is now referenced by `--primary` alone, so it is not dead but it is
close; and `--danger` **keeps its `status.critical.mark` hover edge on purpose** —
the instruction was about the resting state, and the wash alone is a hue rather
than a warning. The search field went the same morning, so **2026-08-20 finished
the un-bordering the 19th started**: across buttons, segments, tabs, nav rows, the
expander tag and the search box, not one control in the library states its
boundary with a border any more. In light that is `shadow.md` or `shadow.sm`; in
dark it is a fill step where one exists and nothing where it does not.

**A segmented control is an inset well with a RAISED TINTED THUMB, and the
current-page nav row is the same tinted pill.** `.jrk-btn-group`,
`.jrk-tabs--pills`, `.jrk-nav-item[aria-current]` and
`.jrk-sidebar__action[aria-current]` all say "this is the one" the same way now:
`accent.wash` + `accent.washText` + **semibold**, and none of the four draws a
border. On the two segmented controls the thumb adds `shadow.md` and floats in a
`surface.track` well whose unselected segments are bare labels — no fill, no
shadow, so there is one raised object in the control and it marks the choice. The two
segmented controls are the same widget in two markup contracts; a change to one
belongs in both. Segment height comes from the button's own size modifier (the
first track era pinned it at 22px, under the 24px `minTouch` floor).

**This design spends a measured signal, and you need to know that before you
touch it.** No channel on the thumb reaches 3:1, and since the hairline went there
are only three: the fill is **1.05:1** against the track in light and 1.20:1 in
dark, and the shadow is invisible in dark by construction — so **in dark the state
rides on hue and weight alone**, the hairline's 2.30:1 having been the one channel
that worked there. The nav pill is the same story — **1.04:1** against a hovered
row, 1.08:1 against an open one. Two revisions ago the segment carried
`border.accent` at 5.22:1/6.37:1 and the nav row a solid `accent.solid` pill at
5.22:1. All of it was traded, deliberately and on instruction, for the quieter
look.

So: **the `semibold` is structure, not styling.** It is the only channel that
survives greyscale, both dichromacies and both themes, and it is what keeps
"which one is selected" and "where am I" answerable at all. Do not let a tidy-up
drop it. Two more consequences worth carrying: a neutral or white thumb must never
come back, because `accent.wash`'s 1.05:1 on the track is the entire margin between
this design and the 1.00:1 white thumb this library already recorded as a failure;
and if a 3:1 state signal is ever wanted again, the fix is one line —
`border.accent` on the thumb rule. **The `midgard` skin takes exactly that line**
(as an inset ring, on all four selected controls at once), which makes it the
worked example rather than a hypothetical: the wash, the wash ink and the
semibold all stay, and the ring is an ADDITIONAL channel.

**Adopt Apple values only where they pass** — see above. The accent is not an
Apple color; the neutrals, status colors and chart palette still are.

**Dark values are selected, not flipped.** Every themed token has an explicit
`light` and `dark` entry chosen for that surface.

**EVERY CONTROL LABEL IS `text.sm` (13px), one step under body copy** — directed
2026-08-20, and it is a *default* change, not a new ladder. `.jrk-btn` already sat
there; `.jrk-input` / `.jrk-select` / `.jrk-textarea` (and `.jrk-select option`,
which must not resize when the picker opens), `.jrk-check__label`, `.jrk-tab` and
`.jrk-list__row` followed. **The cost is the same one the button already paid and
it is not a bug:** `--sm` also resolves to `text.sm`, so on buttons and fields the
default and the small size are no longer separated *by type size* — they are still
separated by height and padding, and the scale only ever had 1px there. `--lg` is
untouched everywhere. **Heights did not move**, so a 32px control now holds a 13px
label and `minTouch` is unaffected. What was deliberately LEFT at `md` is the
title-and-prose layer — `.jrk-section__title`, `.jrk-chart-card__title`,
`.jrk-alert__title`, `.jrk-modal__body`, `.jrk-page-header__desc`,
`.jrk-auth__subtitle`, `.jrk-org__name` — because `base.css` body is `md` and
dropping a title to `sm` makes it *smaller than the copy it heads*. **Controls
shrank; the type hierarchy did not.**

**Non-touch, 1920x1080.** Controls are **24/32/40** (md and lg both stepped up on
2026-08-13 for the airier look) and `minTouch` is 24px — the WCAG 2.2 AA floor
(2.5.8), which is why `sm` did not move. Height is still the real constraint, so
two callers were **pinned rather than allowed to follow**: `.jrk-nav-item` moved
from `control-lg` to `control-md` to hold 32px, because 40px is the height the
rail's own history records as tried and rejected; and the sheet takes `size.sheet.*`,
a separate ladder that did not move at all. **A dense report is still dense — it is
the chrome around it that grew.** Never go below 24px.

**EVERY TABLE FREEZES ITS COLUMN HEADERS AND ITS LEADING COLUMN, on both axes,
and it is STRUCTURAL rather than a modifier** (directed 2026-08-20). `--sticky-first`
and `--capped` are retained as empty rules and `<DataTable stickyFirst>` is a
deprecated no-op, because the option was being forgotten one table at a time — the
same history `.jrk-col-start` records for the same column. Three things this cost,
all of them deliberate: **(1) `.jrk-table-wrap` now caps its own port** at
`--jrk-table-height` (70vh), because `thead th` is `sticky; top: 0` and sticky
resolves against the nearest SCROLLING ancestor — an uncapped wrap never scrolls
vertically, the page body does, and the header scrolls away while the CSS says it
is pinned. It is a `max-height`, so short tables are untouched; `@media print`
removes it, because a capped port prints the visible rows and **silently drops the
rest**. **(2) The frozen divider is drawn at rest**, on every table including a
narrow one, because no "is scrolled sideways" selector ships everywhere and a rule
that appears when you touch a table reads as a glitch — a workbook draws it at rest
too, and this is `.jrk-sheet`'s line at `.jrk-sheet`'s weight. **(3) The fills are
stated per section** — header and body on the card plane, `tfoot` on
`surface.subtle` — because `background: inherit` resolves to the row's transparent
background and a see-through frozen cell shows the data sliding under it. The
sticky ladder is **2 lead column / 3 header / 4 corner / 5 footer**, and the sheet's
is **10 gutter+label / 20 block-head / 30 colbar / 40 toolbar**; move one rung
without reading the rest and one cell paints over another at a single scroll
position.

**In the sheet the thing that froze is `__block-head`, not the letter bar** — A…Y is
a coordinate system, the month names are the column headers — and it pins **inside
its own block**, so each metric's header rides down its own rows and is pushed out
by the next. That works because a sticky flow-level grid item is constrained by its
grid CONTAINER, not by its grid area (see the gotchas below). Its `top` is
`--jrk-sheet-frozen-top`, a **stated** sum of `--jrk-sheet-toolbar-h` (no default;
the consumer measures it) and `--jrk-sheet-colbar-h` (18px, derived on paper) — the
same bargain `--jrk-sheet-track-width` makes, with the same failure mode: restyle
the letter bar and the headers park in the wrong place.

**`.jrk-sheet` is a grid, not a table.** One shared `--jrk-sheet-cols` track list
is the only way a single Excel-style column bar can align with stacked metric
blocks, so ARIA roles are mandatory. In a sheet, tone comes from the metric's
`inverted` flag, never the sign of the number.

## Layout gotchas that have already bitten

- **`display: block` on bar fills is load-bearing.** They are `<span>`s; an
  inline box ignores width and height, so the bar renders as an empty track.
- **`flex-wrap: wrap` on a COLUMN flex container** goes multi-line, and
  `align-content: stretch` then inflates each line. It tripled a grid's height.
- **Chart SVG viewBoxes must be measured from the container.** A fixed viewBox
  stretched by `width: 100%` scales the text and strokes too.
- **Component CSS sizes bare `svg` with `svg:not(.jrk-icon)`.** A plain
  `.jrk-btn svg` rule out-specifies `.jrk-icon` and kills the `em` contract.
- **`.jrk-dot` IS TWO DIFFERENT COMPONENTS.** `badge.css` styles an inline-block
  `<span>` status dot; `chart.css` styles an SVG `<circle>` line marker. A rule
  written for one hits the other, and the failure is not cosmetic: a `transform`
  on an SVG circle rotates about the SVG user-space origin, not about the dot, so
  it flings every marker off its own data point. `css/skins/midgard.css` qualifies
  with `:not(circle)` for this reason. Grep both files before styling the class.
- **A `position: sticky` GRID ITEM is constrained by its grid CONTAINER's content
  box, not by its grid area.** The grid-area reading is the one most people quote,
  and it would make a sticky row inside a grid impossible — its area is one row
  tall, so there would be no room to move. Flow-level items take the container's
  content box, which is what lets `.jrk-sheet__block-head` pin for exactly the
  height of its own block. Measured in Chrome; do not "fix" it back on the strength
  of the spec text.
- **A `position: sticky` BLOCK child of a scroll container is sized by the port,
  not by the scrolled content beside it.** Its containing block is the container's
  content box, so `bottom: 0` pins it vertically and lets it slide out of view
  sideways as a wide table is scrolled — `inset-inline-start: 0` is the other half,
  and `width: auto` then already resolves to the port. Bit the capped table's
  pinned footer, which took the row count off-screen with it. A sticky box also
  needs an explicit fill or the rows run straight through it, and its `z-index` has
  to clear the sticky first COLUMN, not just the rows.

## Verifying visually

The gates do not check layout. After a UI change:

```bash
npm run preview     # http://localhost:4321/preview/index.html
```

Check **both themes** — they are different palettes. Screenshot near the page's
real width (1920x1080 is the target display); a downscaled capture makes correct
2px marks and hairlines look broken. For sticky-heavy layouts, measure element
positions rather than trusting a mid-scroll capture — headless compositing
produces convincing artifacts.

**THERE IS A HEADLESS BROWSER ON THIS MACHINE AND THERE IS NO EXCUSE FOR SHIPPING
A LAYOUT UNSEEN.** `/c/Program Files/Google/Chrome/Application/chrome.exe`
(Edge is at `/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`):

```bash
node scripts/serve-preview.mjs &                       # 4321
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless --disable-gpu   --no-sandbox --hide-scrollbars --window-size=1800,1050 --virtual-time-budget=5000   --screenshot=out.png "http://localhost:4321/preview/components.html"
```

`components.html` is 2,500 lines, so a screenshot of it is the top of the page and
not the thing you changed. **Write a throwaway probe page** — one component, the
stamps in the `<html>` tag, `<link>`s to `dist/jrk-tokens.css`, `css/index.css`
and (for a skin) `dist/jrk-skin-<s>.css` + `css/skins/<s>.css` — emit one per
theme x skin, capture them, and delete them. Four palettes is four captures, and
that is the point: **a skin overrides tokens the base layer's own values told you
were safe.** `surface.bannerDeep` is dark navy in the base layer and `#e9eceb`
under `vitrine`; a card built on it looked right in three palettes and vanished in
the fourth.

**Two defects in one change here were invisible to every gate and obvious in the
first render** — white ink inherited onto unfilled cards (an entire level of the
org chart present, spaced, connected and completely invisible) and `width: auto`
under `align-items: center`, which shrink-wraps instead of filling. Neither is
something reading the CSS reliably catches. `npm test` gates colour and structure;
**it has never gated layout, and passing it is not evidence the page is right.**

## The accent hue axis — `data-accent`, on the UNSKINNED library

**Five hues plus the default, stamped `data-accent` and crossed with the theme,
derived and gated the same way a skin's variants are** (2026-08-25). Source:
`tokens/tokens.json` → `accentVariants`; emitted into `dist/jrk-tokens.css`;
picker on `preview/components.html`, parity-gated by `npm run validate`. Blue is
the **absence** of the attribute, so nothing that does not stamp it changes.

**THE ANCHOR IS PINNED FROM BOTH SIDES AND THE WINDOW IS 0.7 OF A LIGHTNESS STEP.**
`accent.solid` is ONE value for both themes, so it must be dark enough to be ink
on the darkest light plane (`surface.subtle` `#f2f2f7`, 4.5:1) and light enough to
bound its own fill on the dark card (`#232326`, 3:1) — **those pull in opposite
directions.** The shipped `#0069d9` sits exactly on the lower edge at 3.00:1;
its own `$note` reads that as comfort and it is **tangency**. This is why the
"one anchor, four roles" arrangement is fragile in a way the accent's `$comment`
does not say: re-stepping the blue by hand for the light half alone drops it out
of the window and no light-mode check notices. Running the derivation against the
blue hue reproduces `#0069d9` exactly, `#005ec4` to one unit and `#0057b8` to two.

**THE VIABLE ARC IS 265°–330° AND CVD IS WHAT CLOSES IT, NOT CONTRAST** — the
two-sided window has a solution on every hue of the circle. Against this library's
own status marks: 0–150° (pink, red, orange, amber, olive, green) collides with
`status.critical` or `status.warning` under protanopia/deuteranopia; **155–260°
(teal, cyan) collides with `status.good` under TRITANOPIA**, which is the failure
a blue-green accent invites and the one that gets forgotten; 335–355° collides
with `status.warning` under tritanopia. Separation BETWEEN variants is deliberately
not required (worst dE 4.2 against the default) — exactly one hue is stamped at a
time, the same argument Industry's hazard hues make.

**WHAT DOES NOT FOLLOW THE HUE, AND THIS IS THE PART TO CHECK BEFORE "FIXING" IT.**
`color.gradient.*` keeps its four positional tones and its `--brand` topbar ramp,
and `chart.*` keeps all eight slots. The tones are assigned by SLOT rather than by
meaning; the masthead ramp is a brand surface with its own per-theme design and its
own hand-measured ink, ring and control treatments, none of which is derived from
the accent; and the chart order IS the colourblind-safety mechanism. So a stamped
hue moves buttons, links, focus rings, selected controls and the sheet banner, and
leaves the masthead and every chart mark where they were. `gradient.blue.from`
equalling `#0069d9` is a coincidence of the positional palette, not accent-tracking
— and it stopped even looking like tracking on 2026-08-25, when the masthead's own
light ramp went pale and shares no stop with the accent at all.

**THE ACCENT-vs-CHART-SLOT-1 COLLISION IS PER-HUE NOW, AND ONLY ONE HUE REPAIRS
IT.** The default blue is dE 7.5 from slot 1 (accepted debt). `cerulean` is 10.1
and clears the floor; `magenta` 7.9 is a wash; **`indigo` 6.0, `violet` 4.4 and
`purple` 3.8 are WORSE than the default**, so the "never let a lone blue series
sit beside a `--cta` without a label" rule gets stricter under those three, not
looser. `validate` prints all five against the default every run.

**`shadow.focus` IS RESTATED IN EVERY VARIANT and that is the whole reason it is
in the role set.** It carries its colour inside an `rgba()` string, which no gate
parses — this library already shipped a violet halo from a two-accents-ago indigo
around a blue core for exactly that reason. A variant that re-points `focus.ring`
and not `shadow.focus` rebuilds that bug once per hue, so `validate` now parses
the string and checks the halo IS that hue's own ring.

**SCOPED `:root:not([data-skin])`, DELIBERATELY.** A skin OWNS its accent — that
is what `data-hazard` and `data-tint` are — so `data-accent` under a skin is a
question with two answers. Unscoped it would also LEAK: a skin overrides only the
accent tokens it happens to declare, so any role here that a skin does not restate
would survive into it at equal specificity and paint one base hue into a skinned
palette. The gallery picker disables itself under a skin for the same reason.

**Adding a hue:** put it in `accentVariants.variants` with the full role set (all
variants must declare the SAME roles — a hue that omits `text-link` leaves the
default blue behind in that hue alone, and `validate` fails on it), add a button
to `preview/components.html`, run `npm test`. The picker-parity gate fails in both
directions: a hue with no button is invisible, a button with no hue silently shows
the default.

## Skins — a THIRD AXIS (see `data-accent` above for the second)

**FOUR SKINS SHIP — `industry`, `midgard`, `vitrine` and `lucent` — and the differences
between them are the useful thing in this section.** Everything down to the end of `validate:skin`
below is INFRASTRUCTURE and applies to both. Everything after that is per-skin,
and the second skin's real value is that it *tested* the first one's rules: three
of Industry's findings reproduced (so they are rules about warm high-chroma
accents, not about yellow) and three did not (so they were rules about a
chamfer). Both are marked where they stand.

**A SKIN IS NOT A THIRD THEME.** `tokens/skins/*.json` each carry their own
`light` and `dark` halves, so a skin is **orthogonal** to the theme and is
stamped separately: `data-skin="industry"` **crossed with** `data-theme`, which
is four blocks rather than one. `data-theme="industry"` matches nothing and
cannot be made to — that stamp has nowhere to put the second half of a skin's
palette. This is why `vars` in `build-tokens.mjs` is still `[name, light, dark]`
and must stay that way; a third value per token models an axis that does not
exist. **Four combinations to check, not three.**

**A skin is split down the middle by WHAT it declares, not by convenience.** The
colours are `tokens/skins/<stamp>.json` → generated `dist/jrk-skin-<stamp>.css`;
the geometry and type are `css/skins/<stamp>.css`, which holds **not one colour
value** — every fill in it is a `var()`. Neither file can do the other's job:
tokens.json and its skin files are the only source of truth for design values, so
a hex in the stylesheet is unreachable to the theme toggle *and* fails
`check:css`; geometry is component behaviour and has no home in a token file.
`validate:skin` fails on a hex in a skin stylesheet, so this is enforced rather
than remembered.

**A skin declares CSS VARIABLE NAMES, not a mirror of tokens.json's tree**, and
the build **asserts every one exists in the base layer** (`skinOnly` is the
exempt escape hatch). That assertion is the point: the tree-to-variable mapping
is namespace-specific — `color.text.onBanner` → `text-on-banner`,
`font.family.sans` → `font-sans`, `chart.chrome.surface` → `chart-surface` — so a
mirror needs a second, divergent copy of it, and a typo becomes a variable
nothing reads, which is invisible in a browser. `validate:skin` closes the other
end: a `skinOnly` token that no `css/skins/*.css` references is a **failure**, not
a warning. It caught a dead `notch-lg` on the first run.

**`npm run validate` does NOT see a skin — `npm run validate:skin` does**, and it
exists because `validate-colors.mjs` is 568 lines written against the base tree
and measures everything against `$meta.surfaces`, one hex per theme. **A skin's
page can be a gradient**, and that is the check nothing else in the toolchain can
perform: an ink is held to the page's **worst stop**, not to the panel. Industry's
`text-muted` was re-stepped twice for exactly this — `#5d686d` cleared 5.28:1 on
the panel and failed at 4.07:1 on the page's dark end, i.e. it passed everywhere
a single-hex gate would have looked and failed on the bottom third of the screen.

**Two things a skin gets wrong that the base library cannot.** (1) **A saturated
yellow is very nearly the luminance of near-white**: Industry's `accent-solid` is
1.18:1 on its own light panel, so the brand colour is the thing that VANISHES in
greyscale and in print while staying vivid on screen. It separates by chroma
alone, so it never carries a state on its own and its focus ring is **two-tone**.
(2) **An accent that cannot be text breaks the four-roles-one-anchor
arrangement**: the hue clears 4.5:1 in none of them in light, so `accent-text` is
`#6b5e00` (6.00:1) and `border-accent` is `#a08d00` (3.07:1) — a *dark gold*, not
the brand yellow — while dark takes the anchor for all four. **Read that as the
general rule:** the base library's one-anchor-everywhere is a property of *its*
accent, not of the token layout.

**A VIVID FILL CANNOT CARRY BOTH PAGE INKS, SO A HUE-SWAPPABLE PAGE MARK EITHER
GIVES UP THE BOLD FILL OR ACCEPTS A LAYOUT CONDITION — Industry's stripe took the
second option for five days and now takes the first, both times by direction.**
**It was SOFTENED on 2026-08-25**: the light half was the hue's vivid
`accent-solid` from 2026-08-20 and is now the light `accent-wash`, so **both halves
derive from the wash** — the light one in light, the deep one in dark, each of the
three face steps the band before it scaled by **0.88** per sRGB channel. All four
bands are still declared per variant, so `data-hazard` re-colours it.

**What that bought is the retirement of a layout condition, and it is the reason
to prefer this shape.** With the vivid fill, `data-hazard="red"`, `"purple"` or
`"blue"` in LIGHT could not be crossed by page text at all — those hues take white
ink and no step of them takes black, so near-black was 3.88:1 / 2.95:1 / 3.92:1 on
the fill and worse down the darkening face, **worst band 1.62:1** — and it shipped
that way, ungated, because light page ink cannot be switched and no re-stepping
fixes a hue's own luminance. Every wash carries near-black at **≥11.6:1** by
construction, which is what the topbar wedge was moved onto for exactly this
reason, so the wash-derived ramp clears `text-primary` on every band of every hue
in both halves — **worst 5.46:1**. **With `.jrk-topbar--brand` moving to a pale
ramp on 2026-08-25, the library now has NO layout-dependent contrast fact left** —
the two that ever existed were retired independently, by the same move, days apart.
**Read that as the general rule: a page-level mark that must be crossable by text
is a WASH; a vivid one is a promise about layout.** Both cases had the vivid
version built, measured and shipped first, and in both the vivid fill turned out to
be the whole cost — nothing else about either mark had to change to buy the rule
back. If a third one is ever proposed, that is now the prior.

**What it costs is greyscale, and that is the standing trade.** Light band 1 is
1.12:1 / 1.06:1 / 1.11:1 off the page ramp's three stops for yellow and 1.20:1 to
1.55:1 for the other five, against 1.03:1 and 2.02:1 to 4.90:1 before — so the
light assembly now separates by **chroma alone** for every hue and is invisible in
greyscale and in print, which is the skin's own yellow finding arriving a fourth
time. It is `@media print`-suppressed either way. If a hue ever has to read in
greyscale again, band 1 goes back to the vivid fill **and the layout condition
comes back with it**; those are one decision, not two.

**AND PINNING BAND 1 TO A FIXED VALUE MAKES THE RAMP'S LENGTH A LEFTOVER — which
is the second thing the softening fixed.** While band 1 was the vivid fill the
light steps could only descend as far as the ink floor allowed, so the extrude was
as long as the gap between the fill and that floor: yellow had the full range
(`#ffe500` → `#8f8000`) and **green had almost none** (`#09ae5c` → `#08944e`, its
fill being only 6.19:1 on near-black to begin with), so green's three steps were
nearly one colour and the 3D read all but disappeared. A wash starts far from the
floor, so the 0.88 walk is a free choice and the separations are now 1.27:1–1.31:1
in light against dark's 1.13:1–1.51:1, **in every hue**. Dark always had room,
because darkening away from near-white ink only ever helps. **A derived ramp
chooses its own endpoints; a pinned one inherits whatever is left.**

**AND THE 3D READ IS A FILL, BECAUSE A TRANSLUCENT DROP SHADOW IS UNAVAILABLE —
measured in both halves, and the dark half is the familiar one.** Black over this
skin's page at alpha **0.20** is **1.020:1** against the page's dark end: the
shadow is invisible at any alpha worth using, which is the base library's
`shadow.card`-in-dark finding, Industry's clip-path finding and Midgard's inset
bevel arriving at one conclusion by three routes — **on a dark ground, elevation
is a fill.** The light half fails for a *different* reason worth carrying
separately: a shadow there is legal in isolation (alpha 0.10 leaves `text-muted`
at 4.64:1) but not on these pixels, because `surface-canvas-grid` already spends
**0.10 of a 0.115 ceiling** on them and **the alphas add**: **a new translucent
layer has to be budgeted against every other translucent layer that shares its
pixels, not against the page.** Three opaque steps spend none of that budget, and
the step-to-step separation (1.32:1–1.61:1 light, 1.13:1–1.51:1 dark) is what
makes the extrusion read.

**That rule used to have a second illustration and it no longer does — read the
rule, not the example.** The page carried a WAVE as well as the dot ground: two
fixed layers masked COMPLEMENTARILY, arcs above the horizon and dots below, so
neither ever composited onto the other and each got the full ceiling instead of
splitting one. **The wave was removed on 2026-08-25 by direction** — near the top
of the port its arcs are wide and nearly flat, so they read as horizontal dashes
rather than as a bloom, and the page going white at the top five days earlier is
what made that plain. `surface-canvas-wave` and `wave-gap` went with it, and
`validate:skin`'s dead-`skinOnly` check is what forces that tidying rather than
leaving two colours nothing draws. What the removal retires is a CONSTRAINT, not
a mechanism: with one layer left the dot ground has the whole 0.115 to itself, so
there is headroom above the 0.10 it ships at — but the adding rule was never about
the wave, and the next translucent layer put on those pixels brings it straight
back.

**IT TOOK FOUR SHAPES TO GET ONE MARK, AND EACH FAILURE IS A DIFFERENT LESSON.**
Two corner-anchored wedges first: each took its edge angle from its own box
aspect, so the lines were not parallel and it read as two unrelated shapes with a
seam — **state the angle once and there is one line on screen.** Then a
half-plane, which read as a slab rather than as a mark. Then a band with a single
opaque face. Then this. In light the band is 1.11:1–1.24:1 off the page, so it
**separates by chroma alone** and is invisible in greyscale and in print — the
third instance of the yellow finding above, and why it is suppressed in
`@media print`.

**BOTH OF THOSE ARE NOW CONFIRMED TWICE, which is what promotes them from
Industry notes to library rules.** Midgard's aged gold `#d9ae43` is 1.94:1 on its
own light plate and clears 4.5:1 in none of its light roles, so it lands in the
same two places independently: a **two-tone** focus ring (a single-tone one is
the library's one indicator, invisible) and a stepped `accent-text` /
`border-accent` pair in light with dark taking the anchor. So the shape of the
rule is **high chroma + light plate**, and the next skin with such an accent
should budget for both from the start rather than discovering them.

**IT WAS "WARM + high chroma" UNTIL `vitrine`, AND THE THIRD DATA POINT IS WHAT
DROPPED THE ADJECTIVE.** That skin's accent is a vivid spring green — a COOL hue,
and the opposite end of the wheel from a yellow and a gold — and it lands in
exactly the same two places: stepped `accent-text` / `border-accent` in light with
dark taking the anchor, and a two-tone focus ring. So the property that matters
is **chroma against a pale plate**, not temperature. Two warm examples had made
warmth look load-bearing; it never was.

**`clip-path` clips the box-shadow.** That is not a bug and no property order
fixes it, so a chamfered tile cannot carry an ambient shadow: Industry
neutralises `shadow.card` / `cardRaise` on exactly the notched selectors, and
`surface.cardHover` has to be a real step in **both** halves (1.14:1 / 1.30:1) —
the base library's shadow-in-light / fill-in-dark split is unavailable. Controls
are therefore squared rather than notched, because since 2026-08-20 a white
button's only boundary in light IS `shadow.md`.

**`radius.full` is deliberately not overridden**, because it is all that keeps a
dot a dot and a radio round. The squared-control list in `css/skins/industry.css`
is the skin's contract: **anything new that opts into `radius.full` stays a pill
under the skin until it is added there.** `.jrk-btn--icon` keeps the circle on
purpose — it is the reference look's charcoal chip.

**`chart.chrome.surface` must track the skin's own `surface.default`** and is
gated. Industry overrides **no chart slot**, and that is measured rather than
skipped: its light panel is darker than the base card, so every light mark loses
~8% contrast (slot 1 4.02 → 3.70) and **no slot crosses the 3:1 mark floor**, so
the CVD-derived order carries over intact. `validate:skin` re-checks that on
every build. Dark improves slightly.

### Hazard hues — a THIRD attribute, and what they taught

**`data-skin="industry"` × `data-hazard="<hue>"` × `data-theme`.** Six hues —
yellow, orange, red, purple, blue, green — and **the default is the ABSENCE of
`data-hazard`, not a value of it**, so yellow keeps its hand-derived shipped
values and nothing that does not stamp the attribute can change. **Only the
accent namespace varies**; the steel neutrals, the status set, the geometry and
the type belong to the skin. That is what makes a hue a one-attribute swap.

**THE ATTRIBUTE IS THE SKIN'S TO NAME, and that is infrastructure ALL THREE skins
now share rather than a detail of this one.** `data-hazard` was hardcoded in
`build-tokens.mjs` until 2026-08-25, when `vitrine` gained a colour choice whose
hue is a **material** rather than a signal — so the axis is declared per skin in
`variantAxis: { attr, default }`, and the three stamp `data-hazard`, `data-tint`
and `data-inlay` respectively (a hazard SIGNAL, the light the glass is lit BY, and
the material set INTO the console). Three things the generalisation is worth
carrying: the build **refuses** variants that do not declare an axis (rather than
defaulting to industry's word, which is how a name that lies gets shipped); it
refuses a `default` that is also a declared variant (that would put a button in
the gallery that changes nothing); and `validate:skin` looks for the gallery
picker's list under the axis's own name — `HAZARDS` here, `TINTS` and `INLAYS`
there. **That last one constrains the name**: the gate derives the list by
appending a bare `S`, so an axis called `finish` would want a list called
`FINISHS`. Pick a word whose naive plural is the real one. Industry's emitted
selectors did not move by a byte through any of this.

**Derived by search, not picked: every role is the NEAREST LEGAL STEP to its
hue's vivid centre** — light roles darken, dark roles lighten, each stopping the
moment it clears its floor. The cross-check on the method is that run against
yellow it reproduces the hand-derived values to within one step (`#6b6000` vs
`#6b5e00`, `#9e8e00` vs `#a08d00`). **Three rules this library wrote as design
rules turned out to be YELLOW rules:**

1. **"The wedge cannot bound itself."** Yellow is 1.17:1 on the light panel and
   green 1.38:1 — but red is 4.27:1, blue 4.23:1 and purple 5.62:1, and those
   three **are** their own `border.accent` with no stepped value at all.
2. **"Black ink always."** Yellow, orange and green take black; red, purple and
   blue take white, and no step of them takes black.
3. **Five of six share one fill across both themes.** Only purple lifts in dark
   (`#8f24db` → `#9a3adf`) to clear 3:1 on the dark panel.

**The washes are MIXES TOWARD THE PANEL from a floor of 0.5, not steps on a
lightness ramp**, and that is the one place yellow actively misleads: what
separates a wash from a fill on a pale hue is **chroma**, and no contrast ratio
sees chroma, so a lightness walk returns the vivid stop itself and calls it a
wash. The floor is what forces the desaturation.

**The variants moved the topbar wedge onto `accent.wash`.** The bar is inked
near-black and black measures 3.92:1 on the blue, 3.88:1 on the red, 2.95:1 on
the purple — so a vivid wedge is illegible for half the palette, and keeping one
would need a guarantee that nothing is ever inked over the bar's last 6%: exactly
the bargain the brand ramp makes above. Declined. **Every wash carries near-black
at ≥11.6:1 by derivation**, so the wedge is safe for all six with no layout
condition, and `validate:skin` gates it per variant. If it ever fails, the wedge
needs a **paler step, not a narrower band.**

**Separation BETWEEN hazard hues is deliberately not a requirement**, and that is
a real distinction rather than a lowered bar: yellow/green collide at ΔE 8.8 and
purple/blue at 4.3, and it does not matter because exactly one hue is stamped at
a time. **A chart slot is positional and its neighbours are on screen; a hazard
hue is exclusive.** What IS gated is each hue against the skin's own **status**
colours, which are on screen with it — and an unacknowledged collision **fails**.

**`red` is the one variant with a restriction and it is not fixable by
re-stepping.** A hazard red and the status reds are the same hue by construction
(both are the deepest red where white survives), so under protanopia the accent
and the danger signal collapse — ΔE 3.2–6.3, acknowledged on the variant and
gated. With `data-hazard="red"`: status badges carry icon **and** label, and a
`--cta` does not share a tile with `--danger-solid`. **Orange is the nearest hue
that clears every status colour** (worst ΔE 17.0).

**Two gates exist because these two things fail silently.** An acknowledgement
for a collision that no longer measures is a **failure**, not stale prose left
alone — prose drifting from a number is this file's own worst habit. And the
gallery picker must offer exactly the declared variants: a hue in the token file
with no button is invisible, a button with no variant silently shows the default,
and neither breaks anything else.

**Industry is an EXPLORATION that shipped as real infrastructure.** It is opt-in:
nothing imports it from `css/index.css`, no default changes, and a consumer that
never stamps `data-skin` never even fetches its typeface (`Inter Tight` is
requested from the skin stylesheet, not `css/fonts.css`). Gallery:
`preview/skin-industry.html`.

### `midgard` — a Norse console HUD, and the second data point

**Square slate plates on a near-black page, a captioned header band in
inscriptional caps, an engraved bevel where the base library puts a shadow, and
aged gold `#d9ae43` used as the SELECTION signal rather than as decoration.**
Opt-in the same way (`Cinzel` is requested from `css/skins/midgard.css`, so a
consumer that never stamps `data-skin="midgard"` never fetches it). Gallery:
`preview/skin-midgard.html`.

**IT HAS A VARIANT AXIS NOW — `data-inlay`, five hues, added 2026-08-26 — and the
note it replaces argued against exactly that.** That note said industry's accent
is a hazard *signal* and can be re-hued freely, where this one is a *material*
whose light roles are each stepped away from the fill, so a hue swap would mean
re-deriving all of them. **The premise was right and the conclusion was wrong:**
re-deriving all of them is precisely what industry's method does — nearest legal
step to the hue's vivid centre, per role, per half — so being a material made the
work no larger, only differently shaped. The axis is `inlay` rather than `hazard`
or `tint` because this hue is the material set INTO the console: gold, patina,
stone.

**THE DARK HALF IS THE FAITHFUL ONE AND THE LIGHT HALF IS A DESIGN DECISION —
that asymmetry is how you skin a dark-native look.** The reference is a dark
screen, so light is warm vellum (`#faf7ef` plates on a `#efe9dc` to `#ded6c4`
page) under the same gold. Inverting the dark half instead produces a cold grey
page under a yellow that cannot be read on it, which is the failure the stepped
light roles exist to avoid.

**A RAMP'S ENDPOINTS BOUND ITS INTERIOR ONLY IF THE RAMP IS MONOTONIC, and this
skin's dark page is not.** `#0b0f14` / `#0f151b` / `#070a0d` is lit across the
middle band, so the binding stop for every dark ink is the MIDDLE one, and
checking the ends reports the plate as 1.27:1 off the page when it is really
1.12:1. That is a third distinct way a gradient goes wrong, after the base
topbar's failing middle stop and the "worst stop, not the panel" rule above — and
the only one where the convexity argument the four positional tones rely on is
simply false. `validate:skin` walks every stop; anything measured by hand has to
as well.

**ELEVATION IS AN INSET BEVEL, WHICH IS THE THIRD ANSWER TO THE SAME PROBLEM.**
The page is `#0b0f14`, so a black drop shadow renders nothing in dark — the base
library answers that with a fill step and Industry with a fill step forced by
`clip-path`, and this skin answers it with a 1px inset top highlight carried
INSIDE every elevation token. One mechanism, per-theme values: light gets the
bevel plus a real shadow, dark gets the bevel alone. **Two tokens may therefore
never be `none` here — `shadow.card` and `shadow.md`** — because
`css/skins/midgard.css` composes `var(--jrk-shadow-md)` into the selection ring,
and **a `box-shadow` list containing `none` is invalid CSS that drops the whole
declaration**, ring and lift together. It is stated on both tokens.

**Two more things pinned from BELOW as well as above, which is the pattern to
carry.** (1) The header band is `surface.tinted`, and it is pinned in both
directions: below 1.17:1 / 1.25:1 it reads as a smudge rather than a band, and one
step deeper in dark puts the muted caption it exists to hold under 4.5:1 (4.68
becomes 4.42). (2) `accent.wash` carries `text.muted` on vellum (5.90:1) and
**does not** on slate (4.12:1), and deepening it to fix that costs the fill its
step off the plate — so muted steps up to secondary on a dark wash. Neither is
gated; same shape as the base library's chart-tint finding.

**THE ACCENT AND THE WARM STATUS HALF ARE THE SAME COLOUR IN DARK, AND NO GATE
SEES IT.** `accent.solid` measures dE **1.9** against `status.warning.mark` under
protanopia, 3.3 against serious and 7.6 against critical, where the floor is 10.
It is not a bad pick: every gold from `#b8891f` to `#e6c15c` stays under 10
against every amber a warning could plausibly be, because an amber accent and an
amber warning separate only by lightness. Light is clear (22.7 / 33.5 / 22.3),
because the light status marks are deep browns and reds. **`validate:skin` runs
its CVD check on declared VARIANTS, and the gold is not one — it is the ABSENCE of
`data-inlay` — so this collision is still ungated and the advisory still stands:**
with `data-skin="midgard"` in dark and no inlay stamped, a status badge carries
its icon AND its label, a delta states direction in text, and a gold `--cta` does
not share a tile with a warning chip whose only mark is its colour. **Stamping any
of the five inlays retires the advisory**, because all five clear dE 10 against
every status colour and the gate proves it on each build.

**THE FIVE INLAYS ARE ALL COOL, AND THAT IS FORCED BY MEASUREMENT RATHER THAN
CHOSEN — it is the most useful thing this axis turned up.** Sweeping the wheel
against this skin's own status set — at every anchor saturation the set uses AND at
both chroma levels — leaves two clean arcs, **45–192°** and **225–306°**, and the
entire warm half is unavailable: 0–42° collides with critical, warning and serious
*because those roles ARE deep reds and burnt oranges here*, 309–357° collides with
warning and then the reds again, and 195–222° collides with `good` under
tritanopia. Every warm metal a Norse console might plausibly wear lands in the
first of those — bronze at hue 27 measured dE 9.7 against critical and 9.3 against
warning; a garnet at 353 collided four ways. **And the default already occupies the
only clean warm hue**, the gold sitting at roughly 45° on the edge of the first
arc, so a second warm inlay would either collide with a status colour or look like
the gold. That is why the five read as STONES against a metal default rather than
as a set of metals: **the palette is the shape the status set left behind.** It
also means this skin is the first to ship a variant axis with **no restricted hue
at all** — industry's `red` and vitrine's `amber` each carry a documented one.

**THE LIGHT HALF IS SOFTENED BY CHROMA, NOT BY LIGHTNESS (2026-08-27), and the
ORDER of the two operations is what makes it safe.** `LIGHT_CHROMA` is 0.62: the
anchor saturation is scaled for the light walk only, and every role then
**re-walks its own lightness ramp at the new chroma** — so `accent-on-solid` still
clears 4.5:1, `border-accent` still clears 3:1 and the wash still carries muted
*by construction*. Desaturating the finished hexes instead would have moved every
one of them off its floor with nothing to catch it, because **a lower-chroma colour
at the same HSL lightness has a different relative luminance.**

**Why chroma is the right lever at all:** a saturated fill on a warm vellum plate
is the loudest thing on screen even when its luminance is modest, because what it
does against a pale ground is a CHROMA jump and no contrast ratio sees one. That is
industry's masthead-mark finding restated — on a pale plate, softening spends the
channel the gates do not measure.

**AND HERE IS THE PART THAT DOES NOT TRANSFER FROM INDUSTRY, which is the
generalisable half.** Its note says going DOWN needs no re-derivation because every
figure is an upper bound. **That is true of ALPHA and false of CHROMA:** dropping
chroma pulls a hue toward the neutral axis, which pulls it toward every OTHER hue,
so a hue that is clean at full chroma can collide once softened. `frost` proved it
— clean at 198° and saturation 0.55, and **dE 5.2 against `status.good.mark` under
tritanopia** once softened to 0.34. The clean arcs narrowed from 36–198 / 216–306
to the figures above, frost moved to 188° and verdigris from 168° to 160° to keep
the two apart. **Re-run the CVD sweep at the SOFTENED chroma, not only at the
anchor.**

**Dark is untouched, and so is the shipped gold.** A light accent on slate glows
rather than presses, so softening only light makes the two halves converge. The
gold is the default rather than a variant, its light roles are hand-derived with
figures recorded throughout this file, and it consequently **now reads brighter in
light than the five stones do** — defensible as metal-against-stone, and if it
should follow it needs `accent-solid` split into per-theme values and every stepped
role re-measured.

**The chart palette is inherited whole and the collision moves somewhere better.**
No slot is overridden and none crosses the 3:1 mark floor on either plate. But the
gold is dE **1.3** from slot 4 and 3.7 from slot 2 in light — the accent IS slot 4
— while slot 1 stays blue at dE 54. Since slot 1 is the default single-series
colour for every sparkline, cell bar and bar list, **the ordinary one-series chart
is safer under this skin than in the base library**, and it is a multi-series
chart reaching slot 2 or 4 that needs a label between the mark and a gold control.

**Three of Industry's rules did NOT reproduce, and they belong to the chamfer
rather than to skins.** `clip-path` clips the box-shadow — irrelevant here,
because this skin has no clip-path, so overlays keep their shadows and
`.jrk-btn--icon` is squared with everything else rather than surviving as a
circular chip. And a notch's scaling ladder (`notch-sm/md/lg`) has no analogue: a
corner is a corner. What DID reproduce is the `radius.full` contract — the
squared-control list in `css/skins/midgard.css` is this skin's version, and
anything new that opts into `radius.full` stays a pill until it is added there.

**Two colour decisions were declined here and the reasons generalise.** The
DEFAULT bar is still NOT repainted to `surface.banner` even though the reference's
chrome is a dark band: `.jrk-topbar` is inked with `text.primary` by the consumer,
which is near-black in light, and the base `--brand` / `--vivid` variants exist
precisely because a dark bar needs its own ink namespace. A skin re-pointing the
default bar's FILL would blind every control in it. What it does to the plain bar
is re-point its existing hairline COLOUR to `border.accent` — a colour change with
no width change, so nothing reflows. Same family as Industry's wedge decision:
**do not put a fill under ink you do not own.**

**BOTH SKINS NOW SKIN THE MASTHEAD VARIANTS, which is the other half of that same
rule rather than a reversal of it** (2026-08-24). `--vivid` and `--brand` own
their ink through `gradient.ink`, so a skin re-points ONE variable and every
caption, status, ghost button and search field on the bar follows. Base's
teal→blue→violet ribbon belongs to neither palette, so both variants take the
skin's own band — and **the band FOLLOWS THE THEME: a light plate in light, the
dark banner in dark.** They shipped dark in both halves for a day and were changed
by direction, because every other surface in the library follows the theme and the
masthead was the one that did not.

**Under Industry the two variants take DIFFERENT light plates, and that is what
makes its marks bold.** `--vivid` is the pale `accent.wash`; `--brand` is WHITE
(`surface.default`). A mark's strength is capped by the ink that crosses it, and
that ink is measured against the MARK rather than the band — so the band's colour
decides how much mark there is room for. On the wash the marks had to be the
stepped `border.accent` at 26–42%; on white they run full `accent.solid`, because
near-black over it is 14.10:1 on yellow, 7.14:1 on orange, 6.19:1 on green. **The
three hues that cannot carry black ink set the ceiling — purple 75%, red 85%, blue
90% — so 75% is the number to respect**, against a mask that states 55% in the ink
band and 80% below it. In DARK the same marks are held to 41% instead, by
`text.onBanner` over `accent.solid` on the charcoal: two halves, two ceilings, one
set of alphas that satisfies both.

**THE LIGHT MARKS ARE THEN DRAWN AT HALF THAT, and the reason is the most useful
thing this skin's light half has to say.** `masthead-mark-strength` is **0.5 light
/ 1 dark** — applied as `opacity` on the one `::after`, because the mask is a
single `data:` URI both themes read and there is no other way to move one half
without restating thirteen `fill-opacity` values per theme. Directed 2026-08-25,
softening the light marks toward how the dark ones read. **They were already
quieter by a factor of eight in luminance** (1.13:1–1.23:1 on the white plate
against 3.43:1–9.77:1 on the charcoal) **and still the loudest thing on the bar,
because what a saturated yellow does against pure white is a CHROMA jump and no
contrast ratio sees it.** So on a pale plate, softening is spending **alpha, not
lightness**: at 0.5 the strongest yellow mark composites to `#fff599` and the
character goes from highlighter to whisper. Every figure in the paragraph above is
an upper bound, so going **down** needs no re-derivation and anything above 1 in
either half re-opens the whole budget. **The masthead draws no trailing-edge
facet** — it was
removed because it sat behind the sign-out control and read as a coloured shape
stuck to the corner; the PLAIN bar keeps its wedge. Its rule states
`background-image: none` rather than omitting the property, because base declares
the ramp through the `background` SHORTHAND and the image half would otherwise
paint through. `--vivid` and `--brand` also differ by the identity mark, which
only `--brand` carries.

**The masthead has its own token namespace and that is not incidental.**
`masthead.fill` / `.facet` / `.ink` / `.mark` are `var()` indirection onto values
each skin already derives — light is `accent.wash` under `accent.washText`, dark
is `surface.banner` under `text.onBanner` — so nothing here is hand-picked, and
under Industry the whole band **re-hues with `data-hazard` for free**. It could
NOT reuse `surface.banner` for the light half: that token is `.jrk-sheet`'s metric
block-head, read in six places in `sheet.css`, so a light value there would
repaint every workbook header in the product. **The ink is safe for all six hazard
hues by derivation** — every wash carries `accent.washText` at 11.64:1 or better
(yellow 16.09, green 12.09, red 11.80, purple 11.67, orange and blue 11.64) — so
this needed no per-variant work. The focus ring is that same ink rather than
`accent.solid`, because vivid yellow on a pale yellow wash is the same colour and
midgard's gold is 1.94:1 on its own light plate.

**The point of a flat band is that it turns the base bar's LAYOUT fact back into a
COLOUR fact.** The brand ramp above is legible only while `.jrk-spacer` holds the
middle empty and the bar stays above ~1200px; a single fill has no interior to
fail in, so a consumer can put anything anywhere on a skinned bar.

**AND THE ACCENT HAIRLINE IS NOW THE BAND'S ONLY BOUNDARY IN BOTH THEMES.** In
dark each band is its own page colour — Industry's `#0d0f10` is the last stop of
its page ramp and midgard's `#0b0f14` the first stop of its own, 1.000:1 either
way. In light the pale wash separates from the page **by chroma and not by
luminance**: 1.05 / 1.02 / 1.11 for Industry's yellow against the page ramp's
three stops, 1.07 / 1.01 / 1.12 for midgard, i.e. all but invisible in greyscale
and in print. So there is no theme in which the fill step bounds this bar; it is
bounded by `border.accent` at 15.06:1 / 9.23:1 in dark and 2.98:1 / 3.12:1 in
light. **This paragraph previously said the opposite about the light half** — that
the step was already 17:1 and the hairline was plainly redundant there — which was
true of a dark band on a light page and false the moment the band went pale. Do
not drop that 1px.

**MIDGARD'S MASTHEAD CARRIES A MARK; INDUSTRY'S IS A BARE BAND, AND THAT WAS A
DECISION RATHER THAN AN OMISSION.** Midgard runs a node network across its band,
drawn as an alpha-only mask over a token fill — engraved in light, lit in dark.
Industry was given a hatched JRK wordmark and a full-strength yellow strip on
2026-08-24 and **both were removed the same day, by direction: the band reads
better empty.** If a mark is ever wanted there again, the removed version is in
the history and the two facts below are what it cost.

**A `data:` URI IS INVISIBLE TO BOTH GATES**, so any mark drawn this way must
state ALPHA and nothing else and take every colour from a `var()`. `check:css`
skips data URIs by name and `validate:skin`'s hex scan only catches an unencoded
one. Two mechanics from building these are worth keeping: an SVG gradient
defaults to `objectBoundingBox`, which resolves **per element**, so a fade across
a multi-path shape needs `gradientUnits="userSpaceOnUse"` or each path fades
against its own box and the joins go visibly discontinuous; and **a glow cannot be
a `filter`**, because CSS applies filter *before* mask, so a `drop-shadow` blooms
the whole box and then has the bloom clipped away by the very strokes that cast
it — the falloff has to live in the mask as a wide low-alpha stroke behind a
narrow one.

**MEASURE THE COMPOSITE, NOT THE LAYER.** Industry's removed wordmark layered a
26% hatch over a 10% wash, which is `1 - (0.74 × 0.90)` = **33.4%** of yellow;
either layer measured alone reports a margin the screen does not have. A mark on
a masthead is capped by the ink that crosses it — **41% for Industry's yellow,
53% for midgard's gold** — and midgard ships at 38% dark / 20% light, which is
what lets it decorate the full width with nothing to promise about layout.

**AND A VIVID STRIP CANNOT CLEAR THAT BAR AT ALL**, which is the durable half of
why Industry's is gone. `text.onBanner` on `#ffe500` is **1.06:1** — invisible,
not merely poor — so a full-strength strip is only ever legal by POSITION. The
removed one sat at `y41..48` of the 56px bar: below every glyph (ink lives in
roughly `y19..37`) and behind the two controls tall enough to reach it, both
opaque. Measured at 1600px with a `control-lg` present, the worst text bottom was
37.0px, a 4.0px clearance. That is a vertical condition rather than the
horizontal kind this file warns about — it depends only on values the library
owns — but it still meant the bar's height, its control ladder and its control
type size could not move without re-measuring the mark. **Removing it puts the
masthead back to a pure colour fact.** Do not reintroduce a full-strength accent
on that band without re-deriving the clearance.

**Three faults were found by measuring rather than looking, and two were shipped.**
Industry's wedge rule is `background-image` at 0-3-0 and base's `--vivid` is the
`background` SHORTHAND at 0-2-0, so under that skin the wedge was **deleting the
masthead's fill**, leaving white ink on a transparent bar. The wedge itself had to
change colour with the ground — near-white ink on `accent.wash` is 1.06:1 — so it
is `surface.bannerDeep` now, a facet rather than a colour. And base's `--brand`
gives the segmented control a translucent `overlay.hoverVeil` track *in place of*
its opaque one, which is a compensation for a PALE ramp: on a dark band in light
theme the unselected label measured **1.82:1**, fixed to 7.85:1 by giving the
track back. **A `--brand` compensation assumes a light ground in light theme; a
skin that inverts the ground inherits the compensation and not the assumption.**

### `vitrine` — frosted glass, and the first skin the gate could not measure

**Translucent panes over a dark scene, a vivid spring-green accent, generous
radii — and one architectural problem the other two skins do not have.** Opt-in
the same way (`Outfit` is requested from `css/skins/vitrine.css`). Gallery:
`preview/skin-vitrine.html`.

**CHROME IS GLASS, CONTENT IS SOLID — directed 2026-08-26, and it is the line
this skin shipped without.** Frosting is a property of CHROME: the masthead, the
submodule nav, menus, modals, toasts — things that sit ABOVE what you were
reading and whose job is to say so. Content is what you were reading, and it
needs a ground that does not move. `.jrk-card`, `.jrk-chart-card`, `.jrk-stat`,
`.jrk-stat-row`, `.jrk-table-wrap`, `.jrk-sheet`, `.jrk-alert` and
`.jrk-auth__panel` now take opaque `surface-default` — the `@supports` block that
swapped them to `surface-glass` is **gone**, not guarded, because the base rule
under it already painted the opaque fill as the no-`backdrop-filter` fallback.

**WHAT A TRANSLUCENT CARD DOES ON A REAL SCREEN, which the gallery could not
show.** A pane takes its colour from what is behind it, so a tall card over a
photograph reads as a vertical gradient — pale where the sky is, flushed where
the ground is — and the small tiles inside it then sit on three different
grounds. **Every ratio still passed**, because they are measured against the
composite's extremes and the extremes were honoured. The card still looked wrong.
A pane whose tint changes down its own height reads as a rendering artefact
rather than as a material, and no contrast figure sees that.

**THE CLAMP FAILS AT BOTH ENDS, AND BOTH ARE MEASURED.** With the scene routed
through `--jrk-vitrine-backdrop`, `contrast(0.18) brightness(1.85)` lands every
channel in **[193, 255]** — a 62-level window at the top of the range. A
token-built pastel gradient survives that; a PHOTOGRAPH is flattened until there
is nothing left to blur, and the glass renders as white cardboard. In dark
(`brightness(0.28)`) the scene disappears altogether. With the scene NOT routed
through the token — set on a wrapper, which is what a consumer reaches for first
— the clamp never runs and the panes take the image at full strength. **Making
content opaque answers both at once**, which is why it was the fix rather than a
retune: an opaque plane is `surface-default` whatever is behind it, so those
tiles' measurements become exactly true instead of true-within-a-band, and an
unclamped backdrop can no longer reach them.

**THE CLAMP IS NOW DOING FAR LESS WORK AND IS A CANDIDATE FOR RELAXING.** It
existed to bound what reached the glass; the only glass left is chrome, which is
a handful of elements. Left alone on purpose — retuning it means re-deriving the
five coupled values — but the current setting erases the scene the skin exists to
show, and that is now a look decision rather than a legibility one.

**WHAT IT DOES NOT FIX, AND THIS IS THE ONE TO TELL A CONSUMER: INK THAT SITS ON
THE PAGE.** A page title, a description, an unselected nav label — none of those
are on a card. On the CLAMPED page `text-muted` measures 4.82–5.70:1, which is
what `validate:skin` gates. On an **unclamped** sunset it measures **3.85:1 on
the yellow, 2.10:1 on the orange, 1.37:1 on the pink and 1.12:1 on the violet**,
and `text-primary` drops to 2.93:1. That is unreadable, not merely poor. **The
backdrop MUST go through `--jrk-vitrine-backdrop`; a scene painted on a wrapper
voids every page-level guarantee in the skin and nothing detects it.** Content
going opaque protects the cards and cannot protect the page.

**AND IT IS THE CHEAP DIRECTION.** `backdrop-filter` is a full-viewport composite
per element, so a dashboard of twenty tiles was paying twenty of them for an
effect that was actively hurting it.

**THE SUBMODULE NAV IS A RAISED PANE, NOT A RULE.** Base draws `.jrk-tabs` as
PAPER — a hairline across the row, a 3px rule under the selected label — which is
right on a page made of sheets and wrong here, where nothing else in the skin
states anything with a rule. The selected tab now takes `surface-glass` + the
blur + `shadow-card`'s catch, and the row's hairline and the tab's underline both
go to `transparent` (**colour only, never `border: 0`** — that kills
`border-style` and a later `border-color` paints nothing). **This is why
`surface-glass` still has a consumer at all** now that content is opaque, and it
takes the plain value rather than `surface-glass-raised` deliberately: raised
belongs to things that float over the page, and a tab is ON it.

**The state keeps a 3:1 channel, which is what makes dropping the underline
safe.** An inset 1px `border-accent` rim replaces it (3.28:1 on this skin's
panel), drawn as an **inset box-shadow rather than a border** because base
reserves 3px of transparent bottom border to stop the row shifting on selection —
a real border would redo that reservation and move every label. Then the pane,
then **semibold**, which is again the only channel surviving greyscale and both
dichromacies. `accent-text` ink at 4.66:1 reinforces and does not substitute.
`:not(.jrk-tabs--pills)` is load-bearing: pills are the same widget as
`.jrk-btn-group` in a second markup contract and must not be repainted here, and
the guard is also what keeps the two forms distinguishable under this skin —
pills are a well, tabs are a flat row with one pane lifted out of it.

**`.jrk-section-nav` was checked and deliberately left alone.** Its current-state
mark looks like the same paper idiom and is not: the `::after` is a scaled
`accent-solid` DOT, not a rule, and it already carries the state with ink and
semibold beside it. Killing it would have removed a working signal to fix a
problem it did not have.

**A TRANSLUCENT TILE HAS NO FIXED INK GROUND, WHICH WOULD VOID EVERY CONTRAST
GUARANTEE IN THE LIBRARY — and `validate:skin` refuses it outright** rather than
measuring something meaningless: *"surface-default is not a flat colour in
`<mode>`; every other check measures against it"*. That refusal is what forces
the design, and the design is worth copying for any future translucent surface:
**`surface-default` records what the glass COMPOSITES TO**, as a flat hex, so all
532 checks run exactly as they would on an opaque skin; the translucency lives in
`surface-glass` and is used only for rendering, inside an `@supports` guard whose
fallback is that same composite.

**WHAT BOUNDS THE COMPOSITE IS `vitrine-clamp`, NOT THE SCRIM — that moved, and
this paragraph used to say otherwise.** The scrim was once a 0.94-alpha veil that
bounded by COVERAGE: every ratio came out true and the skin was not frosted,
because six percent of an image is nothing to blur. The bound moved to
`vitrine-clamp`, which bounds by LUMINANCE instead, so the image keeps its
structure; **the scrim is a tint at 0.30** now and carries only the palette's
cast. Do not reason from the 0.94 figure — it is retired, and the 4.46:1
near-miss it used to justify was measured on a mechanism that no longer exists.

**What survives that change is the RULE, and it is the durable half: every ink on
a glass surface was solved against the composite's PALE EXTREME rather than
against the recorded hex** — dark `#141918`–`#222726`, light `#e8e9e9`–`#fdfefe` —
because that hex is only ever the middle of a range that moves with the consumer's
image, and the gate only ever sees the middle. **Backdrop, clamp, scrim, glass
alpha and `surface-default` are one decision in FIVE places**; move any one and
re-derive the rest in the same commit.

**Since 2026-08-26 that rule reaches CHROME ONLY** — the masthead, the overlays,
the selected tab — because content is opaque and measures against a literal fill.
That shrinks the blast radius of the whole arrangement considerably, and it is
also what makes relaxing the clamp a look decision rather than a legibility one.

**THE SKIN SHIPS NO IMAGE, and that is a distribution decision rather than an
aesthetic one.** This library has never shipped a binary, and the portal's
`sync-design.mjs` **mirrors whole directories** — so a photograph dropped into
`css/` would be copied into the app on every sync forever, referenced or not. The
hook plus a token-built ramp as its default means the skin looks like itself
standalone and the gates stay honest.

**ITS CONTRACT IS A ROUNDED LIST, THE INVERSE OF THE OTHER TWO — but the radius
tokens alone round NOTHING.** The base library reaches for `radius.none`
*directly* on tiles rather than through `radius-lg`, so overriding the token
changes nothing and the tiles have to be named in `css/skins/vitrine.css`.
**Anything new stays square until it is added there.** Controls need no rule at
all, which is why this stylesheet is the shortest of the three: a rounded skin
agrees with the base control ladder where a squared one has to fight it.

**Elevation is the fourth independent arrival at the same conclusion.** A black
shadow over this near-black page renders nothing, so every elevation token carries
an inset top-edge highlight — the catch that makes a pane read as glass — and in
dark that highlight IS the elevation. `shadow.card` and `shadow.md` may not be
`none` here for the same reason midgard records. **Nested panes take no blur**: two
frosted layers read as fog rather than depth, the inner one has nothing worth
blurring behind it, and the composite cost is paid twice for it.

#### Tints — the second colour choice in the library, and the first that lights a scene

**`data-skin="vitrine"` × `data-tint="<hue>"` × `data-theme`.** Five hues — azure,
cyan, violet, magenta, amber — with the shipped spring green as **the absence of
the attribute**, exactly as yellow is for industry. It is `tint` and not `hazard`
because **this accent is a material rather than a signal**; see the axis note in
the hazard section for the infrastructure that made a per-skin attribute possible.
Derived by industry's method (HSL anchor + 1% ramp, nearest legal step, washes as
mixes toward the composite from a floor of 0.5), and the cross-check holds: run
against the shipped green it returns the accent fill exactly in both halves.

**A TINT MOVES THE SCENE AS WELL AS THE TOKENS, which is the thing no other
variant axis in this library does.** The default backdrop carries the accent as
two radial pools, so a violet accent over a green scene reads as a bug — each
variant therefore re-declares `vitrine-backdrop` with its own brand pools. **The
re-hue is free by construction**: `vitrine-clamp` compresses whatever sits behind
the panes into a fixed luminance band, so not one ratio in the file depends on the
scene's hue. The teal companion pool and the diagonal rule deliberately do **not**
move — they are the scene's second light, not the accent.

**MEASURE AGAINST THE GLASS'S EXTREME, NOT THE RECORDED COMPOSITE — and it is not
the same end in the two halves.** The glass spans `#e8e9e9`–`#fdfefe` in light and
`#141918`–`#222726` in dark. Light-mode inks and marks under this skin are DARK,
so the **darkest** composite binds them; dark-mode inks are LIGHT, so the
**palest** one does. Getting the end backwards reports a mark as passing on
near-white and ships it at 2.7:1 on the glass, which is exactly what the first
pass of this derivation did for three of the five hues.

**AND THE VARIANT GATE IS STRICTER THAN THE BASE GATE, which found a defect in the
shipped green.** `validate:skin` holds a variant's `accent-text` to the **page's
worst stop** and the base skin's only to the panel — so `#077c45` passed at 4.55:1
on the recorded composite while measuring **4.20:1** at the bottom of the page ramp
and 4.34:1 on the glass's own dark extreme. Re-stepped to `#077441` (4.66 / 4.82 /
5.05) alongside the variants. **Same shape as industry's `text-muted`, which this
file already records twice: on a gradient page under a translucent panel, a
single-hex check is looking at neither binding surface.**

**Two of industry's findings reproduce on a palette that shares nothing with it,
so they are rules about pale grounds rather than about yellow.** *"The fill cannot
bound itself"* is per-hue **and per half**: in light azure, violet and magenta
**are** their own `border-accent` with no stepped value (cyan is 2.02:1 on the
glass and amber 2.04:1, so those two need one), and in dark it inverts for violet —
the one hue dark enough to need lifting off the pane. *"Black ink always"* is not a
rule at all here — cyan and amber take near-black, violet takes
white in both halves, and **azure and magenta disagree between their own two
halves**, which no industry hue does.

**AMBER IS THE ONE TINT WITH A RESTRICTION AND IT IS NOT FIXABLE BY RE-STEPPING.**
An amber accent and this skin's amber warning separate only by lightness, so under
deuteranopia the accent collapses into the status set — ΔE **8.9** against
`status.warning.mark` and **7.0** against `status.serious.mark`, floor 10,
acknowledged on the variant and gated. With `data-tint="amber"`: a status badge
carries icon **and** label, a delta states direction in text, and an amber `--cta`
does not share a tile with a warning chip whose only mark is its colour. All four
cool tints clear the whole status set, so **this is the price of the warm one** —
the same shape as industry's `red`, arrived at from the opposite end of the wheel.

### `lucent` — liquid glass over CONTENT, and the material is gated (2026-11-23)

**What vitrine was meant to be: chrome floats over the page as clear glossy glass,
and the page scrolls under it.** Capsule topbar, glass menus / popovers / modal /
toasts, a 1px specular catch, content solid. Gallery: `preview/skin-lucent.html`
(`?scroll=N` pulls content under the bar for a headless capture — a real scroll of
sticky chrome mis-composites there; `?open=fly-perf` opens a flyout).

**IT RESTATES NO COLOUR.** `vars` is empty, the palette is base's, and
`validate:skin` now falls back to `dist/jrk-tokens.css` for any name a skin does not
declare — then SKIPS the palette block for a skin whose `vars` is empty, because
base's own gate already measures it with base's documented relief cases (light
status marks, the `cardHover` light no-op), which the skin rules would re-fail.
Restate one colour and the whole block runs again.

**THE GLASS IS BOUNDED, NOT RECORDED — and that is the reusable part.**
`glass-filter` = `saturate()` FIRST, then `contrast()`/`brightness()` as a clamp;
`validate:skin` parses it into a per-channel band, lays `glass-tint` and every
`glass-sheen` stop over both ends, and holds every glass ink to BOTH extremes. A
function that can move a channel anywhere (saturate, hue-rotate…) AFTER the clamp
resets the band to [0, 1], so a misordered filter fails instead of lying. Measured
in Chrome against pure black/white/RGB under the bar: light darkest `#a9a9a9`
exactly as modelled, dark lightest `#3d3d3e` inside the modelled `#434344`.
Those two captures were of the 2026-11-23 values (34% / 20% show-through); the
figures now are below.

**CLEARER ON 2026-12-16, directed: "I'm not really seeing the liquid glass part."**
On a real screen the bar read as a white band and the rail as a card, because
**glass over a flat page is the flat page** — and a 16px blur under a tight clamp
left little of what did scroll under it. Five changes, every one gated:
- **The bar: 6px blur, a 0.10 tint, 48% show-through light / 32% dark** (was 34 /
  20). Bought by `glass-text-secondary` (`#1d1d20` / `#d5d5d8`), re-pointed onto
  `.jrk-topbar` ONLY; the gate measures it there and FAILS if the token is declared
  without the re-point. Overlays keep base secondary under `glass-filter-raised`
  (16px) and a denser tint (34% / 21%).
- **`glass-ambient`: two soft blooms on the body** (light superseded below), fixed, under everything;
  `.jrk-app` goes transparent. The gate stacks each bloom's strongest stop over the
  canvas and holds every page ink to it: light has no room (`text-muted` 4.52:1 on
  `#eef2fa`), which is why the light blooms are a whisper.
- **The rail is see-through, with NO backdrop-filter** (`glass-tint-rail`, 0.55):
  only the page and its blooms are ever behind it, so its ground is two known
  composites and every BASE ink is gated on both. Peeked it goes opaque, because
  the panel then covers content.
- **A two-sided rim**: bright top-left, fainter bottom-right, faint ring — still
  1px insets, so still exempt from the ink budget.
- **`--masthead` floats too**, with base's three masthead measurements restated
  plus the gap (`space-2`).

**A WALLPAPER IN LIGHT, 2026-12-17, directed ("a good background for the light
theme so they can see the liquid glass effect"). THE FIX MOVED THE INK, NOT THE
FLOOR.** The blooms could never be more than a whisper, because page ink pins a
bare light page near L 0.88 and they already touched it. So:
- **Light `glass-ambient` is an opaque pastel wallpaper** (sky, lilac, rose,
  periwinkle). Nothing may sit on it bare: `text-muted` is 2.50:1 at its darkest
  corner. Dark keeps its blooms.
- **`.jrk-content` is a frosted SHEET** (`glass-tint-page`, 0.85 white light /
  0.6 smoked dark, no filter), so every page ink sits on it at BASE values, no
  re-point. The fill applies at every width; the float, corners and rim are
  desktop only. `.jrk-content--document` keeps its white plane.
- **The rail re-points like glass** and drops to 0.32 white in light.
- **The gate bounds the ambient per channel** (each stop at its own alpha, bottom
  layer to top), not by stacking the strongest stops, so it is sound for an opaque
  wallpaper too. The sheet and rail are measured over both ends. With a sheet, a
  bare-page figure that fails is a NOTE: it is what text a consumer leaves OUTSIDE
  `.jrk-content` would see. **That is the consumer's cost**: on the site, anything
  above or beside the content column that carries ink needs a plane.

**A READER'S OWN PHOTO, 2026-12-17, directed ("enable users to upload their own
background", saved in the browser only).** Stamp `data-backdrop="photo"` and set
`--jrk-lucent-photo` (absolute or `data:` url) on the root; the photo replaces the
wallpaper on a fixed `body::before`. **ANY IMAGE IS SAFE ONLY BECAUSE OF
`glass-photo-filter`**: the sheet and the rail have no filter, so the photo is
clamped first (light [0.667, 1], the wallpaper's own pale band; dark [0, 0.36]) and
`validate:skin` measures both panes over both ends of that band. The bar and the
overlays need nothing: their backdrop-filter bounds anything. What it costs: a
third of the photo's range survives, so it reads as a faded print. 0.84 → 0.85 on
the sheet came with it (0.84 missed a black photo by 0.01). Upload, storage and
Reset are the consumer's; `preview/skin-lucent.html` shrinks to 2560px JPEG and
keeps it in localStorage (≈1.4 MB for a 2400px photo), which is synchronous, so
the next load has no flash of the wallpaper.

**FULL COLOUR IN LIGHT, SAME DAY, directed ("revert it so the background is more
visible").** The faded print was the clamp, and the clamp was there only because
sheet text-muted needs the ground at `#f2f2f2` or lighter. Light
`glass-photo-filter` is `none` now, and the INK moves instead, the glass rule
again: under `data-backdrop="photo"` the content column re-points `text-muted`,
`accent-text` / `text-link` and `status-good-text` to `glass-photo-muted` /
`-accent` / `-good` (one shade deeper; they clear 4.5:1 on `#d9d9d9`, the sheet
over black), and the rail takes `glass-tint-rail-photo` (0.68 white). Two things
to keep: **the accent is a deeper blue (`#005bbd`), not `glass-accent-text`**,
which is a near-black navy that stops reading as a link on a page; and **every
status ink is now measured on the photo sheet**, because over a photo they are as
exposed as page ink (`good` was the one that failed). Dark keeps its clamp, and its
`glass-photo-*` values ARE the base values, so dark re-points nothing;
`validate:skin` notes it if they part, and fails a declared `glass-photo-*` token
the content column never re-points. Cost: in light, while a photo is set, grey and
blue text on the content column is one shade deeper, cards included.

**ON GLASS, FOUR VARIABLES ARE RE-POINTED:** `text-muted` → `text-secondary`
(muted is 2.16:1 on the dark end), `accent-text` / `text-link` / `focus-ring` →
`glass-accent-text` (the anchor is 2.22:1 there), and `shadow-focus` →
`glass-focus`, which draws a `focus-offset` collar. `glass-rim` / `glass-gloss` are
exempt from the ink budget ONLY because they are unblurred 1px insets — the gate
fails anything wider — and `glass-lens` must move the ground AWAY from the ink
(pale glow in light, dark falloff in dark), also gated.

**HUES AND SEE-THROUGH CARDS, 2026-12-17 (directed).**
- **Hues are base's six (`data-accent`)**, through `variantAxis.inherit: "base"`: the
  build takes each hue's role set from `accentVariants` and adds the skin's variant
  `vars` (the three glass inks only). The build refuses an inheriting axis whose
  names or attr differ from base's. `validate:skin` runs the whole glass block once
  per hue and skips the palette / CVD checks for them (base's `validate` owns those).
- **Cards on `.jrk-content` take `glass-tint-card`**, tables and sheets stay solid,
  and cards take NO backdrop-filter (fixed menus inside a card would anchor to it).
  The gate composites sheet + card tint at both ends of each ground and holds page
  inks, status inks, the focus ring and every chart slot that clears 3:1 on the base
  card. Light over a photo is pinned at 0.55 by slot 8 (`#b27e34` needs `#ececec`).
  Dark over the plain page composites to the base card exactly, so it looks unchanged
  until a photo is set.

**THREE THINGS THE FIRST BUILD GOT WRONG, all invisible to the gates.** (1)
**Glazing the rail** — `backdrop-filter` makes it the containing block for the
fixed nav flyouts; moving the filter to a `::before` then blurred the WHOLE PAGE
wherever a rail is `position: static` (every gallery frame). The rail takes no
filter: nothing scrolls behind it, so the blur bought nothing (translucent since
2026-12-16, see above). (2)
**The gloss on `.jrk-btn--secondary` hit every segment**, which is built from that
class — `:not(.jrk-btn-group > .jrk-btn)`. (3) **A top + bottom catch on a pill
closes into a ring** and reads as the border every control gave up — gloss is top
only. (The masthead stayed a band until 2026-12-16; see above.)

**A CONSUMER MUST IMPORT BOTH FILES.** `SKIN_LAYERS` lists `lucent` automatically,
so the portal's appearance picker will offer it after a sync — and picking it does
nothing until `dist/jrk-skin-lucent.css` + `css/skins/lucent.css` are imported.

## Upstreamed from the portal — 2026-11-23

The portal had grown more design than this library (skins fixes, hues, org chart,
charts, tables, filters, toggles). It was ported back in one pass; the component
list is in `references/components.md` (top) and `references/charts.md`. What the
code alone will not tell you:

- **Org `palette="generated"` is a deliberate EXCEPTION to the 8-slot cycle.**
  Directed in the portal ("no two managers share a card"). Opt-in, default
  `'cycled'`. Golden-angle OKLCH hues with white ink checked per colour at runtime
  (6.47–7.19:1, slots 1–17). Inline styles, so `check-css` never sees them. It
  promises no repeats, NOT colourblind separation — do not use it for chart series.
- **Vitrine `data-scene="clear"`** shows the photograph undulled (clamp and scrim
  off, overlays opaque, bare chrome — page header, section header, tab row,
  `.jrk-subnav`, a card-less `.jrk-tablekit` — gets a `surface-default` plane).
  The photo is `--jrk-vitrine-photo` / `-dark`; the old backdrop hook vanished
  under any tint.
- **`svg text { stroke: none }` in base.css.** The icon rule's inherited stroke
  outlined every chart label and read as bold type. The icon rule itself stays
  global: bare inline icons rely on it.
- **`sidebar.collapsed` is 72px** (was 52); shell.css derives the rail from it.
- **One floating placement** — `react/src/floating.ts`. Menu, ColumnFilter and
  Combobox all use it; do not copy `place()` again.
- **Negative money is ($1,000) and red** — `money.ts` + `<NegativeHighlight>` +
  `::highlight(jrk-negative)`. Money only; scores and percentages keep the minus.
- **Open, measured, not fixed:** `<OrgNode tone="deep">` on vitrine light is
  1.025:1 against the panel (bounded only by its hairline); base status text
  misses 4.5:1 on `surface.track` / `surface.active` in three places (WARN in
  `validate`); several skin `*.solid` fills sit under 3:1 on the dark panel. Each
  needs a colour decision, not a gate change.
- The portal is NOT migrated onto any of this yet. `PORTAL-MIGRATION.md` maps each
  app file to its library replacement and lists the visible changes to expect.

## Adding a component

1. `css/components/<name>.css`, imported from `css/index.css`. Tokens only.
2. `react/src/<Name>.tsx` emitting the same class names, exported from
   `react/src/index.ts`. No Tailwind dependency.
3. `preview/components.html`, so it is visible in both themes.
4. `.design-sync/docs/<Name>.md` + `.design-sync/previews/<Name>.tsx`, so it
   reaches the Design System pane.
5. `npm test`, then look at the gallery.

**And check it under ALL FOUR skins** — `preview/skin-industry.html`,
`preview/skin-midgard.html`, `preview/skin-vitrine.html` and
`preview/skin-lucent.html`, which stamp
`data-skin` and nothing else. A new
component picks a skin's colours up for free (they are the same variables) but its
GEOMETRY does not, and each skin has its own list to be added to: if it takes
`radius.full` it stays a pill under any skin until it is named in that skin's
squared-control list; under `industry` a top-level tile takes no notch until it is
in the clip-path list; under `midgard` a tile with a `__header` gets no band and a
`__footer` no lozenge until it is named; under `vitrine` a tile stays SQUARE until
it is named, because that skin's list runs the other way. See the skins section
above.

**REACHING FOR A RADIUS TOKEN INSTEAD OF `radius.none` IS WHAT MAKES A COMPONENT
SKIN ITSELF, and the org chart is the worked example.** `.jrk-org__card` takes
`radius-lg` and `.jrk-org__group` takes `radius-md`, so all three skins get the
right corner with **no rule in any of the three files** — squared under industry
and midgard, rounded under vitrine. That is available to anything which is a mark
in a diagram rather than a tile on a page; a tile still takes `radius.none`
directly and still has to be named in vitrine's list. Ask which of the two a new
thing is before picking, because the answer decides whether three skin files need
editing or none do.
`preview/components.html` carries a three-way skin picker of its own, which is
the faster check: it is the FULL component set, so a base-shaped component under
a skin shows up there rather than only on the page that skin happens to demo.

## Conventions

- Classes are `jrk-block__element--modifier`.
- Custom properties are `--jrk-<category>-<name>`, generated from `tokens.json`
  (camelCase kebab-cased, `.` becomes `_`).
- Components reference semantic tokens (`--jrk-surface-default`), never ramp
  steps (`--jrk-neutral-100`), never raw hex.
- Transitions use `var(--jrk-transition)`; the reduced-motion guard in
  `base.css` zeroes it globally — do not hand-roll durations.
