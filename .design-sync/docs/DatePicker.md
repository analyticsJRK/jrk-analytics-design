---
category: Forms
keywords: [date picker, calendar, date input, month input, month picker, popover, date field, rounded calendar]
---

One rounded calendar for every `<input type="date">` and `<input type="month">`
in the app. Mount it once; no field changes its markup.

```tsx
// app root (layout.tsx)
<DatePicker />

// or, without React
const detach = attachDatePicker();
```

The browser's own calendar cannot be styled, so a click on a date or month field
(or Alt+Down / F4) is caught and a card opens under it, drawn like the library's
open select list: raised surface, hairline, `radius-lg`, `shadow-lg`.

## Behaviour

- **The field stays a real input.** Typing works, a form submits it, React owns
  it. A pick sets the value and fires `input` + `change`, which is what React's
  `onChange` listens for.
- Day grid for `type="date"`; the title flips to a month grid. `type="month"`
  opens on the month grid. `min` / `max` disable the days and months outside them.
- Keys: Alt+Down opens with focus in the calendar; arrows move a day (a month in
  the month grid), PageUp/Down a month (a year with Shift), Home/End the week,
  Enter picks, Escape closes back to the field.
- Footer: **Today** / **This month** and **Clear**.

## Notes

- **The card is a `popover="manual"` appended to the field's parent.** The top
  layer lifts it over clipping parents; being a DOM child keeps it inside a modal
  (outside one is inert) and inside a panel that closes on an outside click
  (`ColumnFilter`'s date range).
- Skipped on touch-only screens (the phone's own picker is better; `touch` to
  override), for disabled or read-only fields, and for any field carrying
  `data-native-picker`.
- `selector` narrows which fields it takes over; `labels` translates the footer.
- No React inside: the card is plain DOM, so the library still does not depend on
  `react-dom`. `<DatePicker>` renders nothing and only attaches.
- Upstreamed from the portal's `components/DatePicker.tsx` (`.dpk*` →
  `.jrk-datepicker*`).
