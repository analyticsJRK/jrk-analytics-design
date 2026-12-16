import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useFloatingPanel } from './floating';
import { Icon } from './Icon';
import { cx } from './utils';
import { FACET_NONE, isActive, matchesOption } from './filterCore';
import type { FacetOption, FacetRule, FilterKind, FilterState, ValueOption } from './filterCore';

/* The column filter, Excel style: a funnel at the trailing edge of a heading opens the filter that
 * fits the column — a checklist of the values present with their counts, a list-item checklist, a
 * min/max, a date range, or "contains". The rules are `filterCore.ts`; this file is the control.
 *
 * Upstreamed from the portal (components/table/FilterButton.tsx), where every table carries one
 * per column. Two things changed on the way in:
 *
 *  - THE PANEL FLOATS IN THE TOP LAYER rather than being portalled to <body>. Same reasoning
 *    <Menu> records: `.jrk-card` is `overflow: clip` and `.jrk-table-wrap` scrolls, so an anchored
 *    panel is cut off — but a portal moves the panel to the end of the document, so Tab from the
 *    funnel skips it. A `popover="manual"` panel keeps its DOM place and paints above every clip.
 *  - IT COMPOSES ON `.jrk-menu`, so the surface, the radius, the shadow and every skin's overlay
 *    geometry come for free instead of being restated for a fourth floating panel.
 *
 * The panel lives INSIDE the heading cell, so it inherits the heading's type (centred, nowrap,
 * semibold, accent ink, midgard's caps). `.jrk-filter` resets all of that — see filter.css. */

/* Floating placement lives in floating.ts, shared with <Menu> and <Combobox>. */

/* ------------------------------------------------------------------------------------------------
   The control
   ------------------------------------------------------------------------------------------------ */

export interface ColumnFilterProps {
  /** The column's name. Titles the panel and names the button ("Filter Status"). */
  label: string;
  kind: FilterKind;
  value: FilterState | undefined;
  /** `undefined` clears the filter. A checklist with every value ticked reports `undefined` too,
   *  so "no filter" has one representation. */
  onChange: (next: FilterState | undefined) => void;
  /** Checklist only: every value present, counted over the rows passing the OTHER filters. Called
   *  when the panel opens, so nothing is counted for a column nobody filters. */
  options?: () => ValueOption[];
  /** Date only: the earliest and latest date in the column (YYYY-MM-DD), to bound the pickers. */
  dateBounds?: () => [string, string];
  /** Facets only: the categories, their values and counts (`kind="facets"`). Called on open. */
  facets?: () => FacetOption[];
  /** For the checklist counts. */
  locale?: string;
  className?: string;
}

/** A funnel for a column heading, opening that column's filter. Put it inside the `<th>` and give
 *  the heading `.jrk-th--filter` so the label keeps clear of it. */
export function ColumnFilter({
  label, kind, value, onChange, options, dateBounds, facets, locale = 'en-US', className,
}: ColumnFilterProps) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const active = isActive(value);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) btn.current?.focus({ preventScroll: true });
  };

  useFloatingPanel(open, btn, pop, () => setOpen(false), { align: 'end' });

  useEffect(() => {
    if (!open) return;
    // First field or button, without scrolling the table the funnel sits in.
    pop.current?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(true); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <button
        ref={btn}
        type="button"
        data-noexport=""
        className={cx('jrk-th__funnel', active && 'jrk-th__funnel--on', className)}
        aria-label={`Filter ${label}${active ? ' (filtered)' : ''}`}
        title={`Filter ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        // A heading may sort on a click; opening a filter must not also sort the column.
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <Icon name="filter" />
      </button>
      {open && (
        <div
          ref={pop}
          popover="manual"
          role="dialog"
          aria-label={`Filter ${label}`}
          className={cx('jrk-menu jrk-menu--anchored jrk-menu--floating jrk-filter', kind === 'facets' && 'jrk-filter--facets')}
          // The panel sits inside the heading; nothing in it may reach a heading's sort handler.
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }}
          onBlur={(e) => {
            const to = e.relatedTarget as Node | null;
            if (to && !pop.current?.contains(to) && !btn.current?.contains(to)) setOpen(false);
          }}
        >
          <div className="jrk-filter__title">{label}</div>
          {kind === 'facets' ? (
            <FacetRules facets={facets} value={value} onChange={onChange} />
          ) : kind === 'values' || kind === 'tags' ? (
            <Checklist kind={kind} options={options} value={value} onChange={onChange} locale={locale} />
          ) : kind === 'date' ? (
            <DateRange bounds={dateBounds} value={value} onChange={onChange} />
          ) : kind === 'number' ? (
            <NumberRange value={value} onChange={onChange} />
          ) : (
            <TextMatch value={value} onChange={onChange} />
          )}
          <div className="jrk-filter__foot">
            <button
              type="button"
              className="jrk-btn jrk-btn--primary jrk-btn--sm"
              disabled={!active}
              onClick={() => onChange(undefined)}
            >
              Clear
            </button>
            <button type="button" className="jrk-btn jrk-btn--cta jrk-btn--sm" onClick={() => close(true)}>
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}

type Part = { value: FilterState | undefined; onChange: (next: FilterState | undefined) => void };

function Checklist({ kind, options, value, onChange, locale }: Part & {
  kind: 'values' | 'tags';
  options?: () => ValueOption[];
  locale: string;
}) {
  const [q, setQ] = useState('');
  // Built once per opening: the counts are of the rows as they stood when the panel opened, so a
  // box does not jump while the reader is working down the list.
  const all = useMemo(() => options?.() ?? [], []); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = value?.kind === kind ? new Set(value.selected) : null;
  const on = (v: string) => !selected || selected.has(v);
  const needle = q.trim().toLowerCase();
  // "-", "—" or "blank" finds the (Blank) entry, as the cell shows a dash.
  const shown = needle ? all.filter((o) => matchesOption(o.label, o.v, needle)) : all;
  const allOn = shown.length > 0 && shown.every((o) => on(o.v));
  const someOn = shown.some((o) => on(o.v));

  const save = (next: Set<string>) =>
    onChange(all.every((o) => next.has(o.v)) ? undefined : { kind, selected: [...next] });
  const current = () => new Set(selected ?? all.map((o) => o.v));
  const toggle = (v: string) => {
    const s = current();
    if (s.has(v)) s.delete(v);
    else s.add(v);
    save(s);
  };
  // Select all acts on what the search shows, so "search, then select all" picks the matches.
  const toggleShown = () => {
    const s = current();
    shown.forEach((o) => (allOn ? s.delete(o.v) : s.add(o.v)));
    save(s);
  };

  return (
    <>
      {all.length > 8 && (
        <input
          className="jrk-input jrk-input--sm jrk-filter__search"
          type="search"
          placeholder="Search"
          aria-label="Search values"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      <label className="jrk-check jrk-filter__opt jrk-filter__all">
        <input
          type="checkbox"
          checked={allOn}
          ref={(el) => { if (el) el.indeterminate = someOn && !allOn; }}
          onChange={toggleShown}
        />
        <span className="jrk-check__label">Select all</span>
      </label>
      <div className="jrk-filter__list">
        {shown.map((o) => (
          <label key={o.v} className="jrk-check jrk-filter__opt">
            <input type="checkbox" checked={on(o.v)} onChange={() => toggle(o.v)} />
            <span className="jrk-check__label">{o.label}</span>
            <span className="jrk-filter__n">{o.n.toLocaleString(locale)}</span>
          </label>
        ))}
        {!shown.length && <span className="jrk-filter__none">No match</span>}
      </div>
    </>
  );
}

/** Conditions by category: "Status is Expired", "Spend is at least __% over expected". A row passes
 *  when it meets any of them. Upstreamed from the portal (Trash Tracker's Flags, 2026-11-25). */
function FacetRules({ facets, value, onChange }: Part & { facets?: () => FacetOption[] }) {
  // Built once per opening, as the checklist's counts are.
  const cats = useMemo(() => facets?.() ?? [], []); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = value?.kind === 'facets' ? value.rules : [];
  const blank: FacetRule = { cat: '', value: '', min: '' };
  const [rules, setRules] = useState<FacetRule[]>(saved.length ? saved : [blank]);
  const put = (next: FacetRule[]) => {
    setRules(next);
    const on = next.filter((r) => r.cat);
    onChange(on.length ? { kind: 'facets', rules: on } : undefined);
  };
  const cell = (i: number, patch: Partial<FacetRule>) => put(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="jrk-filter__facets">
      {rules.map((r, i) => {
        const c = cats.find((x) => x.cat === r.cat);
        return (
          <div key={i} className="jrk-filter__facet">
            {i ? <span className="jrk-filter__or">or</span> : null}
            <select
              className="jrk-select jrk-select--sm" value={r.cat} aria-label={`Condition ${i + 1} category`}
              onChange={(e) => cell(i, { cat: e.target.value, value: '', min: '' })}
            >
              <option value="">Choose a category…</option>
              {cats.map((x) => <option key={x.cat} value={x.cat}>{x.cat} ({x.n})</option>)}
            </select>
            {c && c.cat !== FACET_NONE && c.values.length ? (
              <select
                className="jrk-select jrk-select--sm" value={r.value} aria-label={`Condition ${i + 1} ${c.cat}`}
                onChange={(e) => cell(i, { value: e.target.value })}
              >
                <option value="">Any {c.cat.toLowerCase()}</option>
                {c.values.map((v) => <option key={v.v} value={v.v}>{v.v} ({v.n})</option>)}
              </select>
            ) : null}
            {c?.numLabel ? (
              <label className="jrk-filter__num">
                At least
                <input
                  className="jrk-input jrk-input--sm" type="number" step="any" inputMode="decimal" value={r.min}
                  aria-label={`Condition ${i + 1} at least`} onChange={(e) => cell(i, { min: e.target.value })}
                />
                <span>{c.numLabel}</span>
              </label>
            ) : null}
            {rules.length > 1 ? (
              <button
                type="button" className="jrk-btn jrk-btn--sm jrk-btn--danger"
                aria-label={`Remove condition ${i + 1}`} onClick={() => put(rules.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            ) : null}
          </div>
        );
      })}
      <button
        type="button" className="jrk-btn jrk-btn--sm jrk-btn--primary jrk-filter__add"
        onClick={() => setRules([...rules, blank])}
      >
        Add a condition
      </button>
    </div>
  );
}

function DateRange({ bounds, value, onChange }: Part & { bounds?: () => [string, string] }) {
  const id = useId();
  const [lo, hi] = useMemo(() => bounds?.() ?? ['', ''], []); // eslint-disable-line react-hooks/exhaustive-deps
  const from = value?.kind === 'date' ? value.from : '';
  const to = value?.kind === 'date' ? value.to : '';
  const set = (f: string, t: string) => onChange(f || t ? { kind: 'date', from: f, to: t } : undefined);
  return (
    <div className="jrk-filter__range">
      <label htmlFor={`${id}-from`}>From</label>
      <input
        id={`${id}-from`} className="jrk-input jrk-input--sm" type="date" value={from}
        min={lo || undefined} max={to || hi || undefined} onChange={(e) => set(e.target.value, to)}
      />
      <label htmlFor={`${id}-to`}>To</label>
      <input
        id={`${id}-to`} className="jrk-input jrk-input--sm" type="date" value={to}
        min={from || lo || undefined} max={hi || undefined} onChange={(e) => set(from, e.target.value)}
      />
    </div>
  );
}

function NumberRange({ value, onChange }: Part) {
  const id = useId();
  const min = value?.kind === 'number' ? value.min : '';
  const max = value?.kind === 'number' ? value.max : '';
  const set = (a: string, b: string) => onChange(a || b ? { kind: 'number', min: a, max: b } : undefined);
  return (
    <div className="jrk-filter__range">
      <label htmlFor={`${id}-min`}>Min</label>
      <input
        id={`${id}-min`} className="jrk-input jrk-input--sm" type="number" step="any" inputMode="decimal"
        value={min} onChange={(e) => set(e.target.value, max)}
      />
      <label htmlFor={`${id}-max`}>Max</label>
      <input
        id={`${id}-max`} className="jrk-input jrk-input--sm" type="number" step="any" inputMode="decimal"
        value={max} onChange={(e) => set(min, e.target.value)}
      />
    </div>
  );
}

function TextMatch({ value, onChange }: Part) {
  return (
    <label className="jrk-filter__range">
      Contains
      <input
        className="jrk-input jrk-input--sm" type="search"
        value={value?.kind === 'text' ? value.q : ''}
        onChange={(e) => onChange(e.target.value ? { kind: 'text', q: e.target.value } : undefined)}
      />
    </label>
  );
}
