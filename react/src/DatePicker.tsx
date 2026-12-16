import { useEffect } from 'react';
import { OUTLINE } from '../../dist/icons';

/* EVERY DATE AND MONTH FIELD OPENS THE SAME ROUNDED CALENDAR — mount `<DatePicker />` once at the
 * app root, or call `attachDatePicker()` from any page.
 *
 * Upstreamed from the portal (components/DatePicker.tsx, directed 2026-11-23: "every dropdown and
 * calendar wears the same curved card"). The browser's own calendar cannot be styled, so a click on
 * an `<input type="date">` / `type="month"` (or Alt+Down / F4) is caught here and a card opens under
 * it, drawn like the library's open select list (`.jrk-select::picker(select)`): raised surface,
 * hairline, `radius-lg`, `shadow-lg`. No screen opts in and no field changes its markup.
 *
 * - THE FIELD STAYS A REAL INPUT. Typing still works, a form still submits it, React still owns it. A
 *   pick sets the value through the native setter and fires `input` + `change`, which is what React's
 *   onChange listens for.
 * - THE CARD IS A `popover="manual"` APPENDED TO THE FIELD'S PARENT. The top layer lifts it over modal
 *   dialogs and clipping parents; being a DOM child keeps it inside a modal (outside one is inert) and
 *   inside any panel that closes on an outside click (<ColumnFilter>'s date range).
 * - Skipped: touch-only screens (the phone's own picker is better), disabled or read-only fields, and
 *   any field carrying `data-native-picker`.
 * - Keys: Alt+Down opens with focus in the calendar; arrows move a day (a month in the month grid),
 *   PageUp/Down a month (a year with Shift), Home/End the week, Enter picks, Escape closes back to the
 *   field.
 *
 * NO REACT INSIDE, DELIBERATELY. The portal's version rendered the card with `createPortal` into
 * that appended node; the library does not depend on react-dom (see enhanceTable.ts), and the card
 * has to live in the FIELD'S parent rather than wherever the component is mounted. So the card is
 * plain DOM, rebuilt on each change, and `<DatePicker>` is a mount point for `attachDatePicker`.
 * Same markup and behaviour as the portal's, class for class (`.dpk*` -> `.jrk-datepicker*`). */

export interface DatePickerLabels {
  today: string;
  thisMonth: string;
  clear: string;
  chooseDate: string;
  chooseMonth: string;
}

export interface DatePickerOptions {
  /** Which fields it takes over. Default: every date and month input on the page. */
  selector?: string;
  /** Also open on touch-only screens. Default false: the phone's own picker is better there. */
  touch?: boolean;
  /** Extra class on the card, beside `jrk-datepicker`. */
  className?: string;
  /** Words for the footer and the dialog's name, for a non-English screen. */
  labels?: Partial<DatePickerLabels>;
}

export type DatePickerProps = DatePickerOptions;

type Kind = 'date' | 'month';
type View = 'days' | 'months';
type PopoverEl = HTMLElement & { showPopover?: () => void; hidePopover?: () => void };

interface OpenState {
  input: HTMLInputElement;
  kind: Kind;
  host: PopoverEl;
  value: string;
  cursor: Date;
  view: View;
  /** Opened or moved by keyboard: focus follows the cursor. */
  kbd: boolean;
}

const DEFAULT_SELECTOR = 'input[type="date"], input[type="month"]';
const DEFAULT_LABELS: DatePickerLabels = {
  today: 'Today',
  thisMonth: 'This month',
  clear: 'Clear',
  chooseDate: 'Choose a date',
  chooseMonth: 'Choose a month',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const SVG = 'http://www.w3.org/2000/svg';
const GAP = 4;
const EDGE = 8;

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function addMonths(d: Date, n: number): Date {
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(d.getDate(), last));
}

function parse(v: string | null | undefined, kind: Kind): Date | null {
  const m = kind === 'date' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '') : /^(\d{4})-(\d{2})$/.exec(v ?? '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, kind === 'date' ? +m[3] : 1);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Sets a field's value the way a person typing would, so React's onChange sees it. */
function setValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) setter.call(input, value);
  else input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function icon(name: string, extra?: string): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.setAttribute('class', extra ? `jrk-icon ${extra}` : 'jrk-icon');
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', OUTLINE[name] ?? '');
  s.append(p);
  return s;
}

/** An element with attributes (`undefined` / `false` skipped) and children. */
function h(
  tag: string,
  attrs: Record<string, string | number | boolean | undefined>,
  ...children: (Node | string | null)[]
): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null) e.append(c);
  return e;
}

/** Starts the calendar on every matching field in the document. Returns the function that stops it. */
export function attachDatePicker(options: DatePickerOptions = {}): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  const touch = options.touch ?? false;
  if (!touch && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) return () => {};
  const selector = options.selector ?? DEFAULT_SELECTOR;
  const words: DatePickerLabels = { ...DEFAULT_LABELS, ...options.labels };

  let st: OpenState | null = null;

  const eligible = (t: EventTarget | null): HTMLInputElement | null => {
    if (!(t instanceof HTMLInputElement) || !t.matches(selector)) return null;
    if (t.type !== 'date' && t.type !== 'month') return null;
    if (t.disabled || t.readOnly || t.hasAttribute('data-native-picker')) return null;
    return t;
  };
  const inside = (t: EventTarget | null) => !!st && (t === st.input || (t instanceof Node && st.host.contains(t)));

  const allowed = (o: OpenState, k: string, asMonth: boolean) => {
    const min = o.input.min || '';
    const max = o.input.max || '';
    const lo = asMonth && o.kind === 'date' ? min.slice(0, 7) : min;
    const hi = asMonth && o.kind === 'date' ? max.slice(0, 7) : max;
    return (!lo || k >= lo) && (!hi || k <= hi);
  };

  /* Under the field, or above it when there is no room below; inside the window either way. */
  const place = () => {
    const o = st;
    if (!o) return;
    const r = o.input.getBoundingClientRect();
    if (!o.input.isConnected || (r.width === 0 && r.height === 0)) { close(false); return; }
    const w = o.host.offsetWidth;
    const hgt = o.host.offsetHeight;
    let top = r.bottom + GAP;
    if (top + hgt > window.innerHeight - EDGE && r.top - GAP - hgt >= EDGE) top = r.top - GAP - hgt;
    const left = Math.max(EDGE, Math.min(r.left, window.innerWidth - w - EDGE));
    o.host.style.top = `${Math.round(top)}px`;
    o.host.style.left = `${Math.round(left)}px`;
  };

  const cursorKey = (o: OpenState) => (o.view === 'days' ? dayKey(o.cursor) : monthKey(o.cursor));

  /* The card is rebuilt on every change. Whatever held focus inside it is found again by its
     `data-f` and refocused, so a mouse press on "next month" keeps the focus on "next month". */
  const draw = () => {
    const o = st;
    if (!o) return;
    const active = document.activeElement as HTMLElement | null;
    const had = active && o.host.contains(active) ? active.dataset.f ?? null : null;
    o.host.replaceChildren(card(o));
    place();
    const want = o.kbd ? `k:${cursorKey(o)}` : had;
    if (want) o.host.querySelector<HTMLElement>(`[data-f="${CSS.escape(want)}"]`)?.focus({ preventScroll: true });
  };

  const card = (o: OpenState): HTMLElement => {
    const today = new Date();
    const chosen = parse(o.value, o.kind);
    const title = o.view === 'days' ? `${MONTHS[o.cursor.getMonth()]} ${o.cursor.getFullYear()}` : String(o.cursor.getFullYear());
    const unit = o.view === 'days' ? 'month' : 'year';
    const cur = cursorKey(o);

    const head = h('div', { class: 'jrk-datepicker__head' },
      o.kind === 'date'
        ? h('button', {
          type: 'button', class: 'jrk-datepicker__title', 'data-f': 'title', 'data-act': 'view',
          'aria-label': o.view === 'days' ? `${title}, choose a month` : `${title}, back to days`,
        }, title, icon('chevronDown'))
        : h('span', { class: 'jrk-datepicker__title jrk-datepicker__title--plain' }, title),
      h('span', { class: 'jrk-datepicker__navs' },
        h('button', { type: 'button', class: 'jrk-datepicker__nav', 'data-f': 'prev', 'data-act': 'prev', 'aria-label': `Previous ${unit}` },
          icon('chevronRight', 'jrk-datepicker__flip')),
        h('button', { type: 'button', class: 'jrk-datepicker__nav', 'data-f': 'next', 'data-act': 'next', 'aria-label': `Next ${unit}` },
          icon('chevronRight'))));

    let body: HTMLElement;
    if (o.view === 'days') {
      const first = new Date(o.cursor.getFullYear(), o.cursor.getMonth(), 1);
      const start = addDays(first, -first.getDay());
      const sel = chosen ? dayKey(chosen) : '';
      const todayKey = dayKey(today);
      body = h('div', { class: 'jrk-datepicker__days', role: 'grid', 'aria-label': title, 'data-grid': true },
        h('div', { class: 'jrk-datepicker__row', role: 'row' },
          ...DOW.map((d) => h('span', { class: 'jrk-datepicker__dow', role: 'columnheader' }, d))));
      for (let w = 0; w < 6; w += 1) {
        const row = h('div', { class: 'jrk-datepicker__row', role: 'row' });
        for (let i = 0; i < 7; i += 1) {
          const d = addDays(start, w * 7 + i);
          const k = dayKey(d);
          const ok = allowed(o, k, false);
          row.append(h('span', { role: 'gridcell', 'aria-selected': String(k === sel) },
            h('button', {
              type: 'button', class: 'jrk-datepicker__day', 'data-f': `k:${k}`, 'data-act': 'day', 'data-k': k,
              tabindex: k === cur ? 0 : -1,
              'data-out': d.getMonth() !== o.cursor.getMonth(), 'data-today': k === todayKey, 'data-sel': k === sel,
              'aria-disabled': !ok ? 'true' : undefined,
              'aria-label': d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
            }, String(d.getDate()))));
        }
        body.append(row);
      }
    } else {
      const sel = chosen ? monthKey(chosen) : '';
      const year = o.cursor.getFullYear();
      body = h('div', { class: 'jrk-datepicker__months', role: 'grid', 'aria-label': title, 'data-grid': true });
      for (const r of [0, 3, 6, 9]) {
        const row = h('div', { class: 'jrk-datepicker__row', role: 'row' });
        for (const i of [0, 1, 2]) {
          const d = new Date(year, r + i, 1);
          const k = monthKey(d);
          const ok = allowed(o, k, true);
          row.append(h('span', { role: 'gridcell', 'aria-selected': String(k === sel) },
            h('button', {
              type: 'button', class: 'jrk-datepicker__month', 'data-f': `k:${k}`, 'data-act': 'month', 'data-k': k,
              tabindex: k === cur ? 0 : -1, 'data-today': k === monthKey(today), 'data-sel': k === sel,
              'aria-disabled': !ok ? 'true' : undefined, 'aria-label': `${MONTHS[d.getMonth()]} ${year}`,
            }, MONTHS[d.getMonth()].slice(0, 3))));
        }
        body.append(row);
      }
    }

    const todayKey = o.kind === 'date' ? dayKey(today) : monthKey(today);
    const foot = h('div', { class: 'jrk-datepicker__foot' },
      h('button', {
        type: 'button', class: 'jrk-datepicker__link', 'data-f': 'today', 'data-act': 'today',
        disabled: !allowed(o, todayKey, false),
      }, o.kind === 'date' ? words.today : words.thisMonth),
      !o.input.required && o.value
        ? h('button', { type: 'button', class: 'jrk-datepicker__link', 'data-f': 'clear', 'data-act': 'clear' }, words.clear)
        : null);

    return h('div', {
      class: 'jrk-datepicker__card', role: 'dialog',
      'aria-label': o.kind === 'date' ? words.chooseDate : words.chooseMonth,
    }, head, body, foot);
  };

  const pick = (v: string) => {
    const o = st;
    if (!o) return;
    setValue(o.input, v);
    close(true);
  };

  const onHostClick = (e: MouseEvent) => {
    const o = st;
    const b = (e.target as Element | null)?.closest?.<HTMLElement>('[data-act]');
    if (!o || !b || !o.host.contains(b)) return;
    const act = b.dataset.act;
    const k = b.dataset.k ?? '';
    if (b.getAttribute('aria-disabled') === 'true') return;
    if (act === 'view') o.view = o.view === 'days' ? 'months' : 'days';
    else if (act === 'prev' || act === 'next') o.cursor = addMonths(o.cursor, (act === 'prev' ? -1 : 1) * (o.view === 'days' ? 1 : 12));
    else if (act === 'day') { pick(k); return; }
    else if (act === 'month') {
      const d = parse(k, 'month');
      if (!d) return;
      if (o.kind === 'month') { pick(k); return; }
      o.cursor = new Date(d.getFullYear(), d.getMonth(), Math.min(o.cursor.getDate(),
        new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      o.view = 'days';
    } else if (act === 'today') {
      pick(o.kind === 'date' ? dayKey(new Date()) : monthKey(new Date()));
      return;
    } else if (act === 'clear') { pick(''); return; }
    draw();
  };

  const onHostKey = (e: KeyboardEvent) => {
    const o = st;
    if (!o || !(e.target as Element | null)?.closest?.('[data-grid]')) return;
    const step: Record<string, number> = o.view === 'days'
      ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
      : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
    let next: Date | null = null;
    if (e.key in step) next = o.view === 'days' ? addDays(o.cursor, step[e.key]) : addMonths(o.cursor, step[e.key]);
    else if (e.key === 'PageUp' || e.key === 'PageDown') {
      const sign = e.key === 'PageUp' ? -1 : 1;
      next = addMonths(o.cursor, sign * (e.shiftKey || o.view === 'months' ? 12 : 1));
    } else if (o.view === 'days' && e.key === 'Home') next = addDays(o.cursor, -o.cursor.getDay());
    else if (o.view === 'days' && e.key === 'End') next = addDays(o.cursor, 6 - o.cursor.getDay());
    if (!next) return;
    e.preventDefault();
    o.kbd = true;
    o.cursor = next;
    draw();
  };

  /* Typing in the field moves the calendar to what was typed. */
  const onInput = () => {
    const o = st;
    if (!o) return;
    o.value = o.input.value;
    const d = parse(o.value, o.kind);
    if (d) o.cursor = d;
    draw();
  };
  const onOutsidePointer = (e: PointerEvent) => { if (!inside(e.target)) close(false); };
  const onOutsideFocus = (e: FocusEvent) => { if (!inside(e.target)) close(false); };

  function close(refocus: boolean) {
    const o = st;
    if (!o) return;
    st = null;
    document.removeEventListener('pointerdown', onOutsidePointer, true);
    document.removeEventListener('focusin', onOutsideFocus, true);
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
    o.input.removeEventListener('input', onInput);
    try { o.host.hidePopover?.(); } catch { /* already hidden */ }
    o.host.remove();
    if (refocus && o.input.isConnected) o.input.focus();
  }

  const show = (input: HTMLInputElement, keyboard: boolean) => {
    if (st?.input === input) {
      if (keyboard && !st.kbd) { st.kbd = true; draw(); }
      return;
    }
    close(false);
    const kind: Kind = input.type === 'month' ? 'month' : 'date';
    const host = document.createElement('div') as PopoverEl;
    host.className = options.className ? `jrk-datepicker ${options.className}` : 'jrk-datepicker';
    const popover = 'showPopover' in HTMLElement.prototype;
    if (popover) host.setAttribute('popover', 'manual');
    (input.parentElement ?? document.body).appendChild(host);
    if (popover) {
      try { host.showPopover?.(); } catch { /* not in the document */ }
    }
    const today = new Date();
    const chosen = parse(input.value, kind);
    let cursor = chosen;
    if (!cursor) {
      const t = kind === 'date' ? today : new Date(today.getFullYear(), today.getMonth(), 1);
      const k = kind === 'date' ? dayKey(t) : monthKey(t);
      cursor = input.min && k < input.min ? parse(input.min, kind) ?? t
        : input.max && k > input.max ? parse(input.max, kind) ?? t : t;
    }
    st = { input, kind, host, value: input.value, cursor, view: kind === 'month' ? 'months' : 'days', kbd: keyboard };
    host.addEventListener('click', onHostClick);
    host.addEventListener('keydown', onHostKey);
    input.addEventListener('input', onInput);
    document.addEventListener('pointerdown', onOutsidePointer, true);
    document.addEventListener('focusin', onOutsideFocus, true);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    draw();
  };

  const onClick = (e: MouseEvent) => {
    const input = eligible(e.target);
    if (!input) return;
    e.preventDefault();
    show(input, false);
  };
  const onKey = (e: KeyboardEvent) => {
    const input = eligible(e.target);
    if (input && ((e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) || e.key === 'F4')) {
      e.preventDefault();
      show(input, true);
      return;
    }
    if (e.key === 'Escape' && st && inside(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };

  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  return () => {
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    close(false);
  };
}

/** Mount once at the app root: every date and month field on every page opens the library's
 *  calendar card. Renders nothing itself. */
export function DatePicker({ selector, touch, className, labels }: DatePickerProps = {}) {
  const labelsKey = JSON.stringify(labels ?? {});
  useEffect(
    () => attachDatePicker({ selector, touch, className, labels }),
    // `labels` is compared by value, so an inline object does not restart it every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selector, touch, className, labelsKey],
  );
  return null;
}
