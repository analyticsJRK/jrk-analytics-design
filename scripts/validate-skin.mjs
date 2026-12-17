#!/usr/bin/env node
/**
 * Colour gate for tokens/skins/*.json.
 *
 * scripts/validate-colors.mjs is 568 lines of assertions written against the
 * BASE token tree — its namespaces, its ramps, its chart derivation — and it
 * measures everything against `$meta.surfaces`, one hex per theme. A skin has
 * none of that shape: its palette is a flat map of variable names, and its page
 * is a gradient rather than a hex. Extending that file would have meant
 * teaching every one of its checks about a second tree. This is the separate
 * gate instead, and it checks the things a skin can actually get wrong.
 *
 * It re-derives every ratio from the skin's own values. The figures written in
 * the $note strings are documentation; this script does not read them, so a note
 * that drifts from its value is caught by the note being wrong next to a number
 * printed here, not by being trusted.
 *
 *   node scripts/validate-skin.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Vendored in this repo precisely so a CVD check can never silently not run —
// see the header of scripts/cvd.mjs for the gate-that-was-off story.
import { worstSeparation, CVD_FLOOR } from './cvd.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODES = ['light', 'dark'];
const TEXT_FLOOR = 4.5;
const MARK_FLOOR = 3;

// ── colour maths ───────────────────────────────────────────────────────────
const srgb = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function luminance(hex) {
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => srgb(parseInt(full.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim());

/** Every hex stop in a gradient string, in source order. A skin's page may be a
 *  ramp, and an ink that lands on it owes the WORST stop — measuring the token
 *  as if it were one colour is the specific mistake this exists to prevent. */
const stops = (v) => (v.match(/#[0-9a-fA-F]{6}/g) ?? []);

// ── reporting ──────────────────────────────────────────────────────────────
let failures = 0;
let checks = 0;
const pass = (m) => { checks++; console.log(`  ok    ${m}`); };
const fail = (m) => { checks++; failures++; console.error(`  FAIL  ${m}`); };
const note = (m) => console.log(`  ..    ${m}`);
const r2 = (n) => n.toFixed(2);

function floor(label, ink, ground, min) {
  if (!isHex(ink) || !isHex(ground)) return note(`${label}: not a flat colour, skipped`);
  const c = contrast(ink, ground);
  const msg = `${label} — ${ink} on ${ground} = ${r2(c)}:1 (floor ${min})`;
  c >= min ? pass(msg) : fail(msg);
  return c;
}

function differs(label, a, b) {
  if (a?.toLowerCase() === b?.toLowerCase()) {
    fail(`${label} — both are ${a}. A token that names a plane is broken when it EQUALS the plane it sits on, and nothing else in the toolchain gates that.`);
  } else {
    pass(`${label} — ${a} vs ${b}, a real step (${r2(contrast(a, b))}:1)`);
  }
}

function equals(label, a, b) {
  a?.toLowerCase() === b?.toLowerCase()
    ? pass(`${label} — tracks at ${a}`)
    : fail(`${label} — ${a} does not track ${b}. A measuring or ring colour that drifts from the surface it names fails silently: it paints the wrong colour rather than nothing.`);
}

/* ── the base layer, as the cascade sees it ─────────────────────────────────
   A skin declares only what it CHANGES; everything else falls through to the
   base layer at runtime. This gate used to read the skin file alone, so a skin
   that inherited a value was measured as if the value did not exist — and a skin
   that inherits its whole palette (lucent) could not be measured at all. The
   generated base file is the cascade's own source, so reading it here means the
   gate sees exactly the value a browser would. npm test builds before it
   validates, so this file is always current when the gate runs. */
function baseLayer() {
  const css = readFileSync(join(root, 'dist/jrk-tokens.css'), 'utf8');
  const block = (re) => {
    const m = css.match(re);
    const out = new Map();
    if (!m) return out;
    for (const [, k, val] of m[1].matchAll(/--jrk-([a-z0-9_-]+):\s*([^;]+);/g)) out.set(k, val.trim());
    return out;
  };
  return {
    light: block(/^:root \{([\s\S]*?)^\}/m),
    dark: block(/^:root\[data-theme="dark"\] \{([\s\S]*?)^\}/m),
  };
}
const BASE = baseLayer();
const BASE_TOKENS = JSON.parse(readFileSync(join(root, 'tokens/tokens.json'), 'utf8'));

// ── glass: the composite of a pane over arbitrary content ─────────────────
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const num = (s) => (s.trim().endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, '0')).join('');
function rgba(s) {
  const m = String(s).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+%?)\s*)?\)/);
  if (m) return { rgb: [m[1], m[2], m[3]].map((x) => parseFloat(x) / 255), a: m[4] === undefined ? 1 : num(m[4]) };
  const h = String(s).match(/#([0-9a-fA-F]{6})\b/);
  if (h) return { rgb: [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16) / 255), a: 1 };
  return null;
}

/** The channel band a backdrop-filter list leaves behind, starting from ANY
 *  content ([0, 1]). Only contrast() and brightness() are understood as bounds;
 *  blur() moves nothing; anything else — saturate() included — can push a
 *  channel anywhere, so it resets the band to [0, 1]. That is what makes the
 *  ORDER gate itself: a saturate() placed after the clamp undoes it, the band
 *  comes back full width, and the ink checks below fail instead of lying. */
function filterBand(s) {
  let [lo, hi] = [0, 1];
  const unknown = [];
  for (const [, fn, arg] of String(s).matchAll(/([a-z-]+)\(([^)]*)\)/g)) {
    if (fn === 'blur') continue;
    if (fn === 'contrast') { const k = num(arg); [lo, hi] = [clamp01(k * (lo - 0.5) + 0.5), clamp01(k * (hi - 0.5) + 0.5)]; continue; }
    if (fn === 'brightness') { const b = num(arg); [lo, hi] = [clamp01(lo * b), clamp01(hi * b)]; continue; }
    if (fn === 'saturate' && num(arg) === 1) continue;
    // Harmless while the band is still full width; a reset AFTER a clamp is
    // the misordering this exists to catch, so only that is reported.
    if (lo > 0 || hi < 1) unknown.push(fn);
    [lo, hi] = [0, 1];
  }
  return { lo, hi, reset: unknown };
}

/** Top-level comma split — a shadow list has commas inside rgba(). */
function layers(s) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of String(s)) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function shadow(layer) {
  const colour = rgba(layer);
  const rest = layer.replace(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}/g, ' ');
  const lens = (rest.match(/-?[\d.]+(?:px)?/g) ?? []).map((x) => parseFloat(x));
  const [x = 0, y = 0, blur = 0, spread = 0] = lens;
  return { inset: /\binset\b/.test(layer), x, y, blur, spread, colour };
}

// ── the skin files ─────────────────────────────────────────────────────────
const skinsDir = join(root, 'tokens/skins');
const files = existsSync(skinsDir) ? readdirSync(skinsDir).filter((f) => f.endsWith('.json')).sort() : [];
if (!files.length) {
  console.log('no skins in tokens/skins — nothing to validate');
  process.exit(0);
}

for (const file of files) {
  const S = JSON.parse(readFileSync(join(skinsDir, file), 'utf8'));
  const stamp = S.stamp;
  console.log(`\n=== skin "${stamp}" (${file}) ===`);

  /** One mode's value for a variable name, from `vars` or `skinOnly`. */
  const src = { ...(S.vars ?? {}), ...(S.skinOnly ?? {}) };
  /* The skin's value, else the base layer's — the same fall-through the cascade
     performs. `have` follows it, so a check runs on an inherited value too. */
  const v = (name, mode) => {
    const e = src[name];
    if (e === undefined) return BASE[mode].get(name);
    if (typeof e === 'string') return e;
    return e[mode];
  };
  const have = (name) => src[name] !== undefined || BASE.light.has(name);

  /* A skin that restates NOTHING in `vars` inherits the base palette whole, and
     the base palette has its own gate. `npm run validate` measures it with the
     base library's documented relief cases — light status marks under 3:1 beside
     a mandatory label, cardHover as a deliberate light no-op — which this file's
     stricter skin rules would re-litigate as failures of a skin that changed none
     of them. So the palette block is skipped and the skin is held to what it
     DOES declare: its material, below. Restate one colour and the whole block
     runs again, against the full fall-through. */
  const inheritsPalette = !Object.keys(S.vars ?? {}).some((k) => !k.startsWith('$'));

  for (const mode of MODES) {
    console.log(`\n-- ${mode} --`);
    const panel = v('surface-default', mode);
    if (!isHex(panel)) {
      fail(`surface-default is not a flat colour in ${mode}; every other check measures against it`);
      continue;
    }
    if (inheritsPalette) {
      note(`palette inherited whole from the base layer (panel ${panel}) — gated by npm run validate, not here`);
      continue;
    }

    // ---- the page, at every stop. A gradient canvas is the reason this gate
    // exists at all: nothing else in the toolchain can measure one.
    const canvas = v('surface-canvas', mode) ?? '';
    const ends = isHex(canvas) ? [canvas] : stops(canvas);
    if (!ends.length) fail(`surface-canvas in ${mode} yields no measurable stop`);
    else note(`page has ${ends.length} stop(s): ${ends.join(' -> ')}`);

    for (const ink of ['text-primary', 'text-secondary', 'text-muted']) {
      floor(`${ink} on the panel`, v(ink, mode), panel, TEXT_FLOOR);
      // The binding surface is the WORST stop of the page, not the panel. This
      // is the check that re-stepped text-muted twice: a value can clear on the
      // panel and on the light end and still fail on the dark end, i.e. pass
      // everywhere a single-hex gate would look and fail on part of the screen.
      let worst = null;
      for (const stop of ends) {
        const c = contrast(v(ink, mode), stop);
        if (worst === null || c < worst[0]) worst = [c, stop];
      }
      if (worst) {
        const msg = `${ink} on the page's worst stop ${worst[1]} = ${r2(worst[0])}:1 (floor ${TEXT_FLOOR})`;
        worst[0] >= TEXT_FLOOR ? pass(msg) : fail(msg);
        checks++;
      }
    }

    // ---- inks that name their own ground
    floor('accent-on-solid on accent-solid', v('accent-on-solid', mode), v('accent-solid', mode), TEXT_FLOOR);
    floor('accent-wash-text on accent-wash', v('accent-wash-text', mode), v('accent-wash', mode), TEXT_FLOOR);
    // The default hue owes the topbar-wedge check too — see the variant loop for
    // why the wedge is a wash rather than the vivid fill.
    floor('text-primary on accent-wash (the topbar wedge)', v('text-primary', mode), v('accent-wash', mode), TEXT_FLOOR);
    floor('accent-text on the panel', v('accent-text', mode), panel, TEXT_FLOOR);
    floor('text-link on the panel', v('text-link', mode), panel, TEXT_FLOOR);
    floor('text-inverse on surface-inverse', v('text-inverse', mode), v('surface-inverse', mode), TEXT_FLOOR);
    floor('text-on-banner on surface-banner', v('text-on-banner', mode), v('surface-banner', mode), TEXT_FLOOR);
    floor('text-on-banner-deep on surface-banner-deep', v('text-on-banner-deep', mode), v('surface-banner-deep', mode), TEXT_FLOOR);
    floor('text-on-banner-muted on surface-banner', v('text-on-banner-muted', mode), v('surface-banner', mode), TEXT_FLOOR);
    floor('text-muted on surface-subtle', v('text-muted', mode), v('surface-subtle', mode), TEXT_FLOOR);

    // ---- status: the mark is a mark (3:1), the text is text (4.5:1) on BOTH
    // the panel and its own wash. Those are different jobs and this library has
    // already shipped a .text role that failed on its own wash.
    for (const s of ['good', 'warning', 'serious', 'critical', 'neutral']) {
      if (!have(`status-${s}-mark`)) continue;
      floor(`status-${s}-mark on the panel`, v(`status-${s}-mark`, mode), panel, MARK_FLOOR);
      floor(`status-${s}-text on the panel`, v(`status-${s}-text`, mode), panel, TEXT_FLOOR);
      floor(`status-${s}-text on its own wash`, v(`status-${s}-text`, mode), v(`status-${s}-wash`, mode), TEXT_FLOOR);
      floor(`text-primary on the ${s} wash`, v('text-primary', mode), v(`status-${s}-wash`, mode), TEXT_FLOOR);
      /* AND ON THE PLANES A STATUS LABEL ACTUALLY LANDS ON. raised is the
         .jrk-btn--danger label; hover a table row; track a well; active a pressed
         row. vitrine shipped critical text at 3.94:1 on its own raised plane and
         every light status text under 4.5:1 on its track, with the panel and the
         wash both passing — the two grounds this loop used to check. */
      for (const plane of ['surface-raised', 'surface-hover', 'surface-track', 'surface-active']) {
        if (have(plane)) floor(`status-${s}-text on ${plane}`, v(`status-${s}-text`, mode), v(plane, mode), TEXT_FLOOR);
      }
    }

    /* Every filled status button: the label on the fill and on its hover. The fill
       against the dark panel is RECORDED, not gated — critical has sat under 3:1
       there in all three skins since they shipped, and the new solids are each
       derived as their skin's critical is. */
    for (const s of ['good', 'warning', 'critical']) {
      if (!have(`status-${s}-solid`)) continue;
      if (!have(`status-${s}-on-solid`)) {
        fail(`status-${s}-solid has no status-${s}-on-solid — the base value would label this skin's fill`);
        continue;
      }
      floor(`status-${s}-on-solid on status-${s}-solid`, v(`status-${s}-on-solid`, mode), v(`status-${s}-solid`, mode), TEXT_FLOOR);
      if (have(`status-${s}-solid-hover`)) {
        floor(`status-${s}-on-solid on status-${s}-solid-hover`, v(`status-${s}-on-solid`, mode), v(`status-${s}-solid-hover`, mode), TEXT_FLOOR);
      }
      if (mode === 'dark') note(`status-${s}-solid vs the dark panel = ${r2(contrast(v(`status-${s}-solid`, mode), panel))}:1  (a filled button's only edge in dark)`);
    }

    // ---- a boundary that means something owes 3:1
    floor('border-strong on the panel', v('border-strong', mode), panel, MARK_FLOOR);
    if (have('border-accent')) {
      floor('border-accent on the panel', v('border-accent', mode), panel, MARK_FLOOR);
    }

    // ---- equalities, in both directions
    differs('surface-raised-hover vs surface-raised', v('surface-raised-hover', mode), v('surface-raised', mode));
    differs('surface-disabled vs surface-default', v('surface-disabled', mode), panel);
    differs('surface-card-hover vs surface-default', v('surface-card-hover', mode), panel);
    differs('surface-subtle vs surface-default', v('surface-subtle', mode), panel);
    if (have('chart-surface')) equals('chart-surface vs surface-default', v('chart-surface', mode), panel);
    if (have('focus-offset')) equals('focus-offset vs surface-default', v('focus-offset', mode), panel);

    // ---- recorded, never gated: the fills that are steps rather than ink.
    // A hairline at 1.3:1 is correct and would fail any floor worth setting, so
    // these are printed so a change shows up in a diff instead of being checked.
    for (const [n, ground, what] of [
      ['border-subtle', panel, 'tile edge'],
      ['border-default', panel, 'divider'],
      ['accent-solid', panel, 'THE WEDGE — chroma-only separation if this is near 1'],
      ['accent-wash', panel, 'wash fill'],
      ['surface-subtle', panel, 'recess'],
    ]) {
      if (isHex(v(n, mode)) && isHex(ground)) note(`${n} vs the panel = ${r2(contrast(v(n, mode), ground))}:1  (${what})`);
    }
  }

  // ---- the shadow strings, which no colour gate can see
  const focusShadow = src['shadow-focus'];
  if (focusShadow) {
    for (const mode of MODES) {
      const bands = stops(focusShadow[mode] ?? '');
      const panel = v('surface-default', mode);
      if (bands.length < 2) {
        fail(`shadow-focus (${mode}) has ${bands.length} colour band(s). A focus ring on this palette needs two: the accent alone is near the luminance of the light panel, so a single-tone ring is the one indicator in the system and it is invisible.`);
      } else {
        const best = Math.max(...bands.map((b) => contrast(b, panel)));
        const msg = `shadow-focus (${mode}) — bands ${bands.join(' + ')}, best ${r2(best)}:1 against the panel`;
        best >= MARK_FLOOR ? pass(msg) : fail(`${msg} — no band reaches ${MARK_FLOOR}:1, so the ring cannot be seen`);
      }
    }
  }

  /* ---- GLASS. A pane over arbitrary content has no fixed ink ground, so its
     ground is a RANGE, and every ink on it owes both ends. The range comes from
     four tokens, all of which hide their colour inside a string no other gate
     parses:

       glass-filter   the backdrop's channel band after the clamp  [lo, hi]
       glass-tint*    the pane's own body, laid over that band     -> composite
       glass-sheen    the gloss, laid over the tint                -> its stops
       glass-lens     the thickness, which must move AWAY from the ink

     Darkest composite = the band's lo under the tint under the PALEST sheen
     stop; lightest = hi under the tint under the STRONGEST. Then every glass ink
     against both. This is vitrine's "measure against the extremes, never the
     recorded middle" rule made mechanical, and it is the thing that lets this
     skin be as clear as it is: the band is exactly as wide as the inks allow. */
  /* The glass block runs once for the skin's own values and again for every hue
     (see the variant loop), because every ground below is a composite and a hue's
     glass inks owe all of them. `val` resolves a name the way the cascade does for
     that hue; `tag` names the hue in every label. */
  const glass = (val, tag = '') => {
    const M = (mode) => (tag ? `${tag}/${mode}` : mode);
    console.log('\n-- glass --');
    const css = existsSync(join(root, 'css/skins', `${stamp}.css`)) ? readFileSync(join(root, 'css/skins', `${stamp}.css`), 'utf8') : '';
    const mutedRepointed = css.includes('--jrk-text-muted: var(--jrk-text-secondary)');
    const glassInks = ['text-primary', 'text-secondary', 'glass-accent-text', ...(mutedRepointed ? [] : ['text-muted'])];
    if (mutedRepointed) note('text-muted is re-pointed to text-secondary on glass, so secondary is the weakest ink measured');

    /* The bar may carry its own secondary ink, because it is the clearest glass.
       Declaring the token is not enough: the stylesheet must re-point
       text-secondary to it, or the bar keeps base secondary and the checks below
       would be measuring an ink nothing draws. */
    const chromeSecondary = have('glass-text-secondary') ? 'glass-text-secondary' : 'text-secondary';
    if (chromeSecondary === 'glass-text-secondary') {
      css.includes('--jrk-text-secondary: var(--jrk-glass-text-secondary)')
        ? pass('glass-text-secondary is re-pointed onto the bar, so the chrome checks measure the ink it draws')
        : fail('glass-text-secondary is declared but the stylesheet never re-points --jrk-text-secondary to it — the bar would draw base secondary on glass measured for a darker ink');
    }
    const inksFor = (label) => (label === 'chrome' ? glassInks.map((i) => (i === 'text-secondary' ? chromeSecondary : i)) : glassInks);

    for (const mode of MODES) {
      // Overlays may take their own, heavier filter; the bar takes glass-filter.
      const bands = {};
      for (const f of ['glass-filter', 'glass-filter-raised']) {
        if (!have(f)) continue;
        const band = filterBand(val(f, mode));
        if (band.reset.length) note(`[${M(mode)}] ${f}: ${band.reset.join(', ')} can move a channel anywhere, so the band is reset to [0, 1] after it — put every such function BEFORE the clamp`);
        note(`[${M(mode)}] ${f} leaves the backdrop in [${band.lo.toFixed(3)}, ${band.hi.toFixed(3)}] per channel`);
        bands[f] = band;
      }

      const sheenStops = (String(val('glass-sheen', mode) ?? '').match(/rgba?\([^)]*\)/g) ?? []).map(rgba).filter(Boolean);
      const over = (base, layer) => base.map((c, i) => layer.a * layer.rgb[i] + (1 - layer.a) * c);

      for (const [tintName, label, filterName] of [['glass-tint', 'chrome', 'glass-filter'], ['glass-tint-raised', 'overlay', bands['glass-filter-raised'] ? 'glass-filter-raised' : 'glass-filter']]) {
        if (!have(tintName)) continue;
        const band = bands[filterName];
        const t = rgba(val(tintName, mode));
        if (!t) { fail(`[${M(mode)}] ${tintName} is not an rgba() colour, so the composite cannot be derived`); continue; }
        const body = (c) => over([c, c, c], t);
        const withSheen = (rgb) => (sheenStops.length ? sheenStops.map((s) => over(rgb, s)) : [rgb]);
        const darks = withSheen(body(band.lo));
        const lights = withSheen(body(band.hi));
        const darkest = toHex(darks.reduce((a, b) => (luminance(toHex(b)) < luminance(toHex(a)) ? b : a)));
        const lightest = toHex(lights.reduce((a, b) => (luminance(toHex(b)) > luminance(toHex(a)) ? b : a)));
        note(`[${M(mode)}] ${label} glass composites to ${darkest} .. ${lightest}; ${(100 * (1 - t.a) * (band.hi - band.lo)).toFixed(0)}% of the content's range shows through`);
        for (const ink of inksFor(label)) {
          floor(`[${M(mode)}] ${ink} on ${label} glass, darkest end`, val(ink, mode), darkest, TEXT_FLOOR);
          floor(`[${M(mode)}] ${ink} on ${label} glass, lightest end`, val(ink, mode), lightest, TEXT_FLOOR);
        }

        /* The lens may only push the ground away from the ink: lighter than the
           darkest composite in light, darker than the lightest in dark. Measured
           against the chrome composite, which is the wider of the two. */
        if (tintName === 'glass-tint') {
          for (const layer of layers(val('glass-lens', mode) ?? '')) {
            const s = shadow(layer);
            if (!s.inset || !s.colour) continue;
            const L = luminance(toHex(s.colour.rgb));
            const ok = mode === 'light' ? L >= luminance(darkest) : L <= luminance(lightest);
            const msg = `[${M(mode)}] glass-lens layer "${layer}" ${mode === 'light' ? 'lightens' : 'darkens'} the ground under the ink`;
            ok ? pass(msg) : fail(`[${M(mode)}] glass-lens layer "${layer}" moves the ground TOWARD the ink — on glass that is a contrast loss no other check sees`);
          }
        }
      }

      // The rim is exempt from the ink budget ONLY because it is one pixel on the
      // pane's own edge. Anything wider reaches toward the glyphs.
      for (const tok of ['glass-rim', 'glass-gloss']) {
        if (!have(tok)) continue;
        for (const layer of layers(val(tok, mode) ?? '')) {
          const s = shadow(layer);
          const rim = s.inset && s.blur === 0 && Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1 && s.spread <= 1;
          rim ? pass(`[${M(mode)}] ${tok} "${layer}" is a 1px edge, outside every ink`) : fail(`[${M(mode)}] ${tok} "${layer}" is wider than a 1px inset edge — move it to glass-lens, where its direction is checked`);
        }
      }

      // The ring on glass is glass-accent-text (already >= 4.5:1 on both ends
      // above), seated on the focus-offset collar glass-focus must draw.
      if (have('glass-focus')) {
        const f = String(val('glass-focus', mode));
        f.includes('var(--jrk-focus-offset)')
          ? pass(`[${M(mode)}] glass-focus draws the focus-offset collar`)
          : fail(`[${M(mode)}] glass-focus draws no focus-offset collar, so the ring has no known plane beside it on glass`);
        floor(`[${M(mode)}] focus ring (glass-accent-text) on its collar`, val('glass-accent-text', mode), val('focus-offset', mode), MARK_FLOOR);
      }

      /* THE AMBIENT is the page behind everything: a wallpaper or a few blooms,
         its colour hidden in a gradient string. It is BOUNDED, not recorded:
         starting from the canvas, each layer bottom to top can only pull a
         channel toward one of its stops, by at most that stop's alpha, so the
         band [lo, hi] per channel holds every pixel the gradients can paint.
         Opaque stops land on themselves; a 0.04 bloom barely moves the band.
         lo is the darkest the page can be for dark ink, hi the lightest for
         light ink. */
      const canvas = rgba(val('surface-canvas', mode));
      const pageInks = ['text-primary', 'text-secondary', 'text-muted', 'accent-text', 'text-link'];
      let page = canvas ? { lo: canvas.rgb, hi: canvas.rgb } : null;
      if (have('glass-ambient') && canvas) {
        let [lo, hi] = [[...canvas.rgb], [...canvas.rgb]];
        const ambLayers = layers(val('glass-ambient', mode) ?? '');
        for (const layer of [...ambLayers].reverse()) {
          const stops = (layer.match(/rgba?\([^)]*\)|#[0-9a-fA-F]{6}\b/g) ?? []).map(rgba).filter(Boolean);
          const [nlo, nhi] = [[...lo], [...hi]];
          for (const st of stops) for (let i = 0; i < 3; i++) {
            nlo[i] = Math.min(nlo[i], st.a * st.rgb[i] + (1 - st.a) * lo[i]);
            nhi[i] = Math.max(nhi[i], st.a * st.rgb[i] + (1 - st.a) * hi[i]);
          }
          [lo, hi] = [nlo, nhi];
        }
        page = { lo, hi };
        note(`[${M(mode)}] glass-ambient: ${ambLayers.length} layer(s) bound the page to ${toHex(lo)} .. ${toHex(hi)} per channel`);
      }

      /* BARE PAGE INK. Without a sheet, every page ink sits on the ambient and
         owes both ends. With one (glass-tint-page, painted on the content column)
         the ink sits on the SHEET instead, measured next, so a bare figure that
         holds is still reported as a pass and one that does not is reported as
         what it costs: text a consumer leaves outside the content column. */
      const sheet = have('glass-tint-page') && css.includes('var(--jrk-glass-tint-page)');
      if (have('glass-tint-page') && !sheet) fail('glass-tint-page is declared but the stylesheet never paints it, so page ink would sit on the bare ambient');
      if (page && have('glass-ambient')) {
        for (const [end, where] of [[page.lo, 'darkest'], [page.hi, 'lightest']]) {
          const hex = toHex(end);
          for (const ink of pageInks) {
            const label = `[${M(mode)}] ${ink} on the bare page, ${where} end`;
            const r = contrast(val(ink, mode), hex);
            if (!sheet || r >= TEXT_FLOOR) floor(label, val(ink, mode), hex, TEXT_FLOOR);
            else note(`${label}: ${r.toFixed(2)}:1 — page ink sits on the sheet; only text outside the content column would see this`);
          }
          if (!sheet) floor(`[${M(mode)}] focus-ring on the bare page, ${where} end`, val('focus-ring', mode), hex, MARK_FLOOR);
        }
      }

      /* THE SHEET and THE RAIL: plain translucent fills over a KNOWN ground (the
         fixed page, never content), so each is two composites rather than a
         band. The sheet re-points nothing — every base ink owes both ends. The
         rail owes the glass inks if the stylesheet re-points it like glass,
         base inks otherwise. */
      const railRepointed = (() => {
        const m = css.match(/([^{}]*)\{[^{}]*--jrk-text-muted:\s*var\(--jrk-text-secondary\)[^{}]*\}/);
        return !!m && /\.jrk-sidebar\b/.test(m[1]);
      })();
      if (mode === 'light' && railRepointed) note('the rail takes the glass re-points, so it is measured on glass inks');
      const panes = (ground, what, { sheetInks = pageInks, railTint = 'glass-tint-rail' } = {}) => {
        for (const [tok, label, inks, ring] of [
          ['glass-tint-page', 'the sheet', sheetInks, 'focus-ring'],
          [railTint, 'the rail', railRepointed ? ['text-primary', 'text-secondary', 'glass-accent-text'] : pageInks, railRepointed ? 'glass-accent-text' : 'focus-ring'],
        ]) {
          if (!have(tok) || !ground) continue;
          const t = rgba(val(tok, mode));
          if (!t) { fail(`[${M(mode)}] ${tok} is not an rgba() colour, so the composite cannot be derived`); continue; }
          for (const [end, where] of [[ground.lo, 'darkest'], [ground.hi, 'lightest']]) {
            const hex = toHex(over(end, t));
            note(`[${M(mode)}] ${label} over ${what}'s ${where} end = ${hex}`);
            for (const ink of inks) floor(`[${M(mode)}] ${ink} on ${label} over ${what}, ${where} end`, val(ink, mode), hex, TEXT_FLOOR);
            floor(`[${M(mode)}] ${ring} (focus ring) on ${label} over ${what}, ${where} end`, val(ring, mode), hex, MARK_FLOOR);
          }
        }
      };
      panes(page, 'the page');

      /* CARDS ON THE SHEET. A see-through card (glass-tint-card, and its hover) is
         a second plain fill laid over the sheet, so its ground is the sheet's two
         composites with the card on top. It owes every ink the sheet owes plus the
         status inks, the focus ring as a mark, and one thing no other pane here
         carries: CHART MARKS. A slot that clears 3:1 on the base card must still
         clear it on the card's composite, or a chart drawn in a card loses a mark
         it had (the same rule the chart check below applies to a skin's panel).
         The stylesheet must paint the token on a card, or this measures nothing. */
      const statusInks = ['good', 'warning', 'serious', 'critical', 'neutral'].map((k) => `status-${k}-text`).filter((t) => val(t, mode));
      const slots = BASE_TOKENS.chart.categorical.slots;
      const baseCard = BASE_TOKENS.$meta.surfaces[mode];
      const cards = (ground, what, inks, pairs) => {
        if (!ground || !sheet) return;
        const sheetT = rgba(val('glass-tint-page', mode));
        for (const [tok, label] of pairs) {
          if (!have(tok)) continue;
          const t = rgba(val(tok, mode));
          if (!t) { fail(`[${M(mode)}] ${tok} is not an rgba() colour, so the composite cannot be derived`); continue; }
          for (const [end, where] of [[ground.lo, 'darkest'], [ground.hi, 'lightest']]) {
            const hex = toHex(over(over(end, sheetT), t));
            note(`[${M(mode)}] ${label} over the sheet over ${what}'s ${where} end = ${hex}`);
            for (const ink of inks) floor(`[${M(mode)}] ${ink} on ${label} over ${what}, ${where} end`, val(ink, mode), hex, TEXT_FLOOR);
            floor(`[${M(mode)}] focus-ring (focus ring) on ${label} over ${what}, ${where} end`, val('focus-ring', mode), hex, MARK_FLOOR);
            const kept = slots.filter((sl) => contrast(sl[mode], baseCard) >= MARK_FLOOR);
            const lost = kept.filter((sl) => contrast(sl[mode], hex) < MARK_FLOOR);
            checks++;
            if (lost.length) {
              failures++;
              console.error(`  FAIL  [${M(mode)}] chart slots lose the ${MARK_FLOOR}:1 mark floor on ${label} over ${what}, ${where} end (${hex}): ${lost.map((sl) => `slot ${sl.slot} ${r2(contrast(sl[mode], hex))}`).join(', ')}`);
            } else {
              const worst = kept.length ? Math.min(...kept.map((sl) => contrast(sl[mode], hex))) : null;
              console.log(`  ok    [${M(mode)}] every chart slot that clears ${MARK_FLOOR}:1 on the base card clears it on ${label} over ${what}, ${where} end${worst ? ` (worst ${r2(worst)}:1)` : ''}`);
            }
          }
        }
      };
      const painted = (tok, photo) => new RegExp(`${photo ? `data-backdrop=['"]photo['"]` : ''}[^{}]*\\.jrk-card[^{}]*\\{[^{}]*var\\(--jrk-${tok}\\)`).test(css);
      for (const [tok, photo] of [['glass-tint-card', false], ['glass-tint-card-hover', false], ['glass-tint-card-photo', true], ['glass-tint-card-hover-photo', true]]) {
        if (have(tok) && !painted(tok, photo)) fail(`${tok} is declared but no rule paints it on a card${photo ? ' under data-backdrop="photo"' : ''}`);
      }
      cards(page, 'the page', [...pageInks, ...statusInks], [['glass-tint-card', 'a card'], ['glass-tint-card-hover', 'a hovered card']]);

      /* A READER'S OWN PHOTO. Any image at all can be behind the sheet and the
         rail, so its colour is BOUNDED by the filter the stylesheet runs it
         through, exactly as the bar bounds content: glass-photo-filter is parsed
         into a per-channel band starting from [0, 1], and the sheet and the rail
         are measured over both ends of it with the same inks as over the
         built-in page. The stylesheet must actually run the photo through that
         filter, or every figure here describes a photo nobody sees. */
      if (have('glass-photo-filter')) {
        if (!css.includes('var(--jrk-glass-photo-filter)')) fail('glass-photo-filter is declared but the stylesheet never applies it, so a photo would reach the sheet and the rail unbounded');
        const band = filterBand(val('glass-photo-filter', mode));
        if (band.reset.length) note(`[${M(mode)}] glass-photo-filter: ${band.reset.join(', ')} can move a channel anywhere, so the band is reset to [0, 1] after it — put every such function BEFORE the clamp`);
        const photo = { lo: [band.lo, band.lo, band.lo], hi: [band.hi, band.hi, band.hi] };
        note(`[${M(mode)}] glass-photo-filter holds any photo in [${band.lo.toFixed(3)}, ${band.hi.toFixed(3)}] per channel; ${(100 * (band.hi - band.lo)).toFixed(0)}% of its range survives`);
        if (sheet) for (const [end, where] of [[photo.lo, 'darkest'], [photo.hi, 'lightest']]) {
          const hex = toHex(end);
          for (const ink of pageInks) {
            const r = contrast(val(ink, mode), hex);
            if (r < TEXT_FLOOR) note(`[${M(mode)}] ${ink} on a bare photo, ${where} end: ${r.toFixed(2)}:1 — only text outside the content column would see this`);
          }
        }

        /* PHOTO MODE'S RE-POINTS. While a photo is set the content column may
           re-point page inks to glass-photo-* (light shows the photo unfiltered,
           so the sheet is darker than over the wallpaper). Each declared token
           must actually be re-pointed on the content column under
           data-backdrop="photo", or the figures below describe inks nobody
           draws. Every STATUS ink is measured on the sheet here too: over a
           photo they are as exposed as page ink, and good-text is the one that
           needed a re-point. The rail takes glass-tint-rail-photo when the
           stylesheet paints it. */
        const photoRule = (() => {
          const out = [];
          for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
            if (/data-backdrop=['"]photo['"]/.test(m[1]) && /\.jrk-content\b/.test(m[1])) out.push(m[2]);
          }
          return out.join(';');
        })();
        const repoint = {};
        for (const [tok, targets] of [
          ['glass-photo-muted', ['text-muted']],
          ['glass-photo-accent', ['accent-text', 'text-link']],
          ['glass-photo-good', ['status-good-text']],
        ]) {
          if (!have(tok)) continue;
          for (const t of targets) {
            const re = new RegExp(`--jrk-${t}:\\s*var\\(--jrk-${tok}\\)`);
            if (re.test(photoRule)) repoint[t] = tok;
            else if (mode === 'light') fail(`${tok} is declared but the content column never re-points --jrk-${t} to it under data-backdrop="photo"`);
          }
          // Dark keeps its clamp, so its photo tokens are meant to BE the base values.
          const base = val(targets[0], mode);
          const own = val(tok, mode);
          if (String(own).toLowerCase() !== String(base).toLowerCase()) note(`[${M(mode)}] ${tok} (${own}) differs from base ${targets[0]} (${base}), so photo mode changes that ink in ${mode}`);
        }
        const photoSheetInks = [...new Set([...pageInks, ...statusInks].map((ink) => repoint[ink] ?? ink))];
        const railPhoto = have('glass-tint-rail-photo') && /data-backdrop=['"]photo['"][^{}]*\.jrk-sidebar[^{}]*\{[^{}]*var\(--jrk-glass-tint-rail-photo\)/.test(css);
        if (have('glass-tint-rail-photo') && !railPhoto) fail('glass-tint-rail-photo is declared but no rule paints it on .jrk-sidebar under data-backdrop="photo"');
        panes(photo, 'a photo', { sheetInks: photoSheetInks, railTint: railPhoto ? 'glass-tint-rail-photo' : 'glass-tint-rail' });
        cards(photo, 'a photo', photoSheetInks, [['glass-tint-card-photo', 'a card'], ['glass-tint-card-hover-photo', 'a hovered card']]);
      }
    }
  };
  if (src['glass-filter'] !== undefined) glass(v);


  // ---- the chart palette carries over, or it does not
  const T = JSON.parse(readFileSync(join(root, 'tokens/tokens.json'), 'utf8'));
  const baseSurf = T.$meta.surfaces;
  console.log('\n-- chart slots on this skin\'s panel --');
  for (const mode of MODES) {
    const panel = v('surface-default', mode);
    const moved = [];
    for (const s of T.chart.categorical.slots) {
      if (src[`chart-${s.slot}`] !== undefined) continue; // the skin overrode it; base derivation no longer applies
      const before = contrast(s[mode], baseSurf[mode]);
      const after = contrast(s[mode], panel);
      // A slot changing category is what matters — a mark that cleared 3:1 on
      // the base card and does not on this panel is a silent regression, and a
      // percentage drift is not.
      if (before >= MARK_FLOOR && after < MARK_FLOOR) moved.push(`slot ${s.slot} ${r2(before)} -> ${r2(after)}`);
    }
    if (moved.length) fail(`${mode}: chart slots dropped under the ${MARK_FLOOR}:1 mark floor on this panel — ${moved.join(', ')}. Either override the slot or state the relief requirement.`);
    else pass(`${mode}: no inherited chart slot crosses the ${MARK_FLOOR}:1 mark floor on ${panel}`);
  }

  /* ---- accent variants. Each one replaces the accent namespace and NOTHING
     else, so every check here is an accent check — but run against the skin's own
     surfaces, which do not vary. A variant value falls back to the skin's base
     value for anything it does not override, which is how the fallback below
     mirrors the cascade.

     THE ATTRIBUTE IS THE SKIN'S TO NAME (variantAxis.attr — industry stamps
     `data-hazard`, vitrine `data-tint`), so nothing here may hardcode one: this
     loop reads it for its labels, and the picker check below reads it for the
     identifier it expects in the gallery. */
  const STATUS_ROLES = ['critical-solid', 'critical-mark', 'warning-mark', 'serious-mark', 'good-mark', 'good-solid', 'warning-solid'];
  const axis = S.variantAxis ?? { attr: 'hazard', default: 'yellow' };
  for (const [vName, V] of Object.entries(S.variants ?? {})) {
    if (vName.startsWith('$')) continue;
    console.log(`\n-- data-${axis.attr}="${vName}" --`);
    /* A skin whose axis inherits the base hues takes each hue's role set from
       tokens.json -> accentVariants, exactly as the build does, so its own `vars`
       only add to it. Those roles are the BASE layer's and `npm run validate`
       gates them against the base surfaces, which are this skin's surfaces too:
       re-running the palette checks here would re-litigate the base derivation
       under rules written for skins that restate their palette (the same reason
       an inherited palette skips the block above). What such a hue owes THIS
       file is the glass, which no other gate sees: the whole glass block runs
       again with the hue's values. */
    const inheritsHues = axis.inherit === 'base';
    const baseHue = inheritsHues ? (BASE_TOKENS.accentVariants?.variants?.[vName]?.vars ?? null) : null;
    if (inheritsHues && !baseHue) { fail(`[${vName}] inherits the base hues but tokens.json has no accent variant "${vName}"`); continue; }
    const vars = { ...(baseHue ?? {}), ...(V.vars ?? {}) };
    const vv = (name, mode) => {
      const e = vars[name];
      if (e === undefined) return v(name, mode);
      return typeof e === 'string' ? e : e[mode];
    };
    if (inheritsHues) {
      note(`[${vName}] the hue's roles are the base layer's (gated by npm run validate); measuring its glass`);
      if (src['glass-filter'] !== undefined) glass(vv, vName);
      continue;
    }

    for (const mode of MODES) {
      const panel = v('surface-default', mode);
      const canvas = v('surface-canvas', mode) ?? '';
      const ends = isHex(canvas) ? [canvas] : stops(canvas);

      floor(`[${vName}/${mode}] accent-on-solid on accent-solid`, vv('accent-on-solid', mode), vv('accent-solid', mode), TEXT_FLOOR);
      floor(`[${vName}/${mode}] accent-text on the panel`, vv('accent-text', mode), panel, TEXT_FLOOR);
      floor(`[${vName}/${mode}] text-link on the panel`, vv('text-link', mode), panel, TEXT_FLOOR);
      floor(`[${vName}/${mode}] accent-wash-text on accent-wash`, vv('accent-wash-text', mode), vv('accent-wash', mode), TEXT_FLOOR);
      floor(`[${vName}/${mode}] border-accent on the panel`, vv('border-accent', mode), panel, MARK_FLOOR);
      // The page is the binding surface for anything that lands on it, variants
      // included — an accent used as a link on the page owes its worst stop.
      let worst = null;
      for (const stop of ends) {
        const c = contrast(vv('accent-text', mode), stop);
        if (worst === null || c < worst[0]) worst = [c, stop];
      }
      if (worst) {
        checks++;
        const msg = `[${vName}/${mode}] accent-text on the page's worst stop ${worst[1]} = ${r2(worst[0])}:1 (floor ${TEXT_FLOOR})`;
        worst[0] >= TEXT_FLOOR ? console.log(`  ok    ${msg}`) : (failures++, console.error(`  FAIL  ${msg}`));
      }
      // In light the strictest thing a wash carries is MUTED ink, which is what
      // set the wash mix in the first place.
      if (mode === 'light') floor(`[${vName}/light] text-muted on accent-wash`, v('text-muted', mode), vv('accent-wash', mode), TEXT_FLOOR);

      /* THE TOPBAR WEDGE. css/skins/industry.css paints the bar's trailing band
         with accent-wash and the bar is inked with text-primary, so this is the
         check that lets the wedge exist without a layout guarantee. It is here
         rather than folded into the wash checks because the reason is different:
         the others are about a wash under a LABEL, this one is about a wash under
         whatever the consumer put in the bar. If this fails, the wedge needs a
         paler step — not a narrower band. */
      floor(`[${vName}/${mode}] text-primary on accent-wash (the topbar wedge)`, v('text-primary', mode), vv('accent-wash', mode), TEXT_FLOOR);

      // The wash edge must stay WEAKER than border-accent or a wash-filled
      // control starts to read as selected.
      const wb = vv('accent-wash-border', mode);
      const ba = vv('border-accent', mode);
      if (isHex(wb) && isHex(ba) && isHex(panel)) {
        checks++;
        const [cw, cb] = [contrast(wb, panel), contrast(ba, panel)];
        const msg = `[${vName}/${mode}] accent-wash-border ${r2(cw)}:1 stays under border-accent ${r2(cb)}:1`;
        cw < cb ? console.log(`  ok    ${msg}`) : (failures++, console.error(`  FAIL  ${msg} — a wash-filled control will read as selected`));
      }

      // A fill and its own wash have to be different things.
      differs(`[${vName}/${mode}] accent-wash vs accent-solid`, vv('accent-wash', mode), vv('accent-solid', mode));

      // The two-tone ring, per variant.
      const bands = stops(vv('shadow-focus', mode) ?? '');
      checks++;
      if (bands.length < 2) {
        failures++;
        console.error(`  FAIL  [${vName}/${mode}] shadow-focus has ${bands.length} band(s); this palette needs two`);
      } else {
        const best = Math.max(...bands.map((b) => contrast(b, panel)));
        const msg = `[${vName}/${mode}] shadow-focus best band ${r2(best)}:1 against the panel`;
        best >= MARK_FLOOR ? console.log(`  ok    ${msg}`) : (failures++, console.error(`  FAIL  ${msg} — the ring cannot be seen`));
      }
    }

    /* The collision that actually matters. Two variant hues are never on screen
       together — exactly one is stamped — so their separation from EACH OTHER is
       not a requirement, which is the real difference between an exclusive choice
       and a positional chart slot. The skin's own STATUS colours are on screen
       with the accent, so those are gated: a collision must be acknowledged in
       the variant's $acknowledgedStatusCollisions, or this fails. Acknowledged is
       not the same as fine — it means someone wrote down that a red accent and a
       red danger button are one hue under protanopia. */
    const acked = (V.$acknowledgedStatusCollisions ?? []).join(' | ');
    const found = [];
    for (const role of STATUS_ROLES) {
      const s = v(`status-${role}`, 'light');
      const a = vv('accent-solid', 'light');
      if (!isHex(s) || !isHex(a)) continue;
      const w = worstSeparation(a, s);
      if (w.deltaE < CVD_FLOOR) found.push({ role, ...w });
    }
    for (const f of found) {
      checks++;
      const label = `status.${f.role.replace('-', '.')}`;
      const msg = `[${vName}] accent-solid vs ${label} — CVD dE ${f.deltaE.toFixed(1)} under ${CVD_FLOOR} (${f.kind})`;
      acked.includes(f.role.replace('-', '.'))
        ? console.log(`  ok    ${msg}, acknowledged`)
        : (failures++, console.error(`  FAIL  ${msg}, NOT acknowledged — add it to $acknowledgedStatusCollisions with the deltaE, or change the hue`));
    }
    if (!found.length) pass(`[${vName}] accent-solid clears dE ${CVD_FLOOR} against every status colour`);
    /* AN ACKNOWLEDGED COLLISION MUST REACH THE READER. The $-key is documentation
       the build drops; `restriction` is the data dist/tokens.ts carries into
       SKIN_LAYERS, which is what a picker renders beside the swatch. Acknowledging
       a collision without it leaves the condition in a file nobody choosing a hue
       ever reads. */
    if (found.length) {
      const r = V.restriction;
      if (!r || typeof r.note !== 'string' || !r.note.trim()) {
        fail(`[${vName}] acknowledges a status collision but declares no "restriction": { modes, note } — the picker has nothing to tell the reader`);
      } else {
        pass(`[${vName}] carries its restriction to the picker (${r.modes.join(', ')})`);
      }
    }
    // An acknowledgement for a collision that no longer exists is stale prose,
    // and stale prose next to a number is how this repo's worst notes happened.
    for (const line of V.$acknowledgedStatusCollisions ?? []) {
      const role = STATUS_ROLES.find((rr) => line.includes(rr.replace('-', '.')));
      if (role && !found.some((f) => f.role === role)) {
        fail(`[${vName}] acknowledges a collision with status.${role.replace('-', '.')} that no longer measures under ${CVD_FLOOR} — delete the line`);
      }
    }
  }

  /* ---- the gallery's picker must offer exactly the hues that exist. A variant
     added to the token file and not to the picker is invisible; one removed from
     the file and left in the picker is a button that stamps an attribute nothing
     answers, and the page just silently shows the default. Neither fails
     anywhere else, which is what makes this worth a check rather than a habit. */
  const previewPath = join(root, 'preview', `skin-${stamp}.html`);
  const declared = Object.keys(S.variants ?? {}).filter((k) => !k.startsWith('$')).sort();
  if (declared.length && existsSync(previewPath)) {
    const html = readFileSync(previewPath, 'utf8');
    /* The list is named for the AXIS — HAZARDS under industry, TINTS under
       vitrine — because a gallery reads better in its own skin's vocabulary and
       there is exactly one identifier per page to keep in step. */
    const listName = `${axis.attr.toUpperCase()}S`;
    const m = html.match(new RegExp(`const ${listName} = \\[([^\\]]+)\\]`));
    if (!m) {
      fail(`preview/skin-${stamp}.html declares no ${listName} list, so ${declared.length} variants have no picker`);
    } else {
      const offered = m[1].split(',').map((x) => x.trim().replace(/['"]/g, '')).filter(Boolean);
      const missing = declared.filter((d) => !offered.includes(d));
      const extra = offered.filter((o) => o !== axis.default && !declared.includes(o));
      if (missing.length || extra.length) {
        fail(`preview/skin-${stamp}.html picker is out of step — ${missing.length ? `missing ${missing.join(', ')}` : ''}${missing.length && extra.length ? '; ' : ''}${extra.length ? `offers ${extra.join(', ')} which no variant defines` : ''}`);
      } else {
        pass(`the gallery picker offers exactly the ${declared.length} declared variants, plus the default`);
      }
    }
  }

  // ---- dead skin-only tokens
  const cssPath = join(root, 'css/skins', `${stamp}.css`);
  if (!existsSync(cssPath)) {
    note(`no css/skins/${stamp}.css — colour-only skin, nothing to cross-check`);
  } else {
    const css = readFileSync(cssPath, 'utf8');
    const orphans = Object.keys(S.skinOnly ?? {})
      .filter((k) => !k.startsWith('$'))
      .filter((k) => !css.includes(`--jrk-${k}`));
    if (orphans.length) {
      fail(`skinOnly tokens nothing reads: ${orphans.join(', ')}. These are exempt from the build's exists-in-base assertion, so this is the only check standing between them and a colour that ships and does nothing.`);
    } else {
      pass(`every skinOnly token is referenced by css/skins/${stamp}.css`);
    }
    const hexes = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-fA-F]{3,8}\b/g);
    if (hexes) fail(`css/skins/${stamp}.css contains raw colour: ${[...new Set(hexes)].join(', ')} — the skin stylesheet is geometry only`);
    else pass(`css/skins/${stamp}.css holds no colour value`);
  }
}

console.log(`\n${checks} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
