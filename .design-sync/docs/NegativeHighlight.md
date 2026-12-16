---
category: Utilities
keywords: [negative money, red, parentheses, accounting format, highlight, money, currency, deficit]
---

Every negative dollar amount on the page reads **($1,000)** in red. Mount it once
at the app root; format money with `usd()` / `paren()` so negatives are written
in parentheses.

```tsx
// layout.tsx
<NegativeHighlight />

// anywhere
usd(-1240.5, 2) // "($1,240.50)"
```

## Notes

- **Nothing in the DOM changes.** The figures are painted through the CSS Custom
  Highlight API (`::highlight(jrk-negative)` in `base.css`), so React's text nodes
  are untouched and hydration is safe. Only the figure is coloured, not the words
  beside it.
- Re-scans after DOM changes, debounced (`delay`, 80 ms). Script and style text is
  skipped. `root` narrows the scan.
- **Money only.** Percentages, counts and scores keep their minus sign.
- Browsers without the API show the parentheses uncoloured — still the accounting
  form, still correct.
