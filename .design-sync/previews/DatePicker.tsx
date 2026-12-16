import { useState } from 'react';
import { DatePicker } from '@jrk/design';

/* Mounted once, it takes over every date and month field on the page. Click a
   field (or press Alt+Down in it) to open the rounded calendar. */
export const Default = () => {
  const [day, setDay] = useState('2026-12-16');
  const [month, setMonth] = useState('2026-11');
  return (
    <div style={{ display: 'flex', gap: 'var(--jrk-space-4)', minHeight: 380, alignItems: 'flex-start' }}>
      <DatePicker />
      <label className="jrk-field">
        <span className="jrk-field__label">Move-out date</span>
        <input className="jrk-input" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </label>
      <label className="jrk-field">
        <span className="jrk-field__label">Post month</span>
        <input className="jrk-input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
    </div>
  );
};

/* `min` and `max` disable the days outside them; the footer's Today is disabled
   when today is out of range. */
export const Bounded = () => {
  const [day, setDay] = useState('2026-12-10');
  return (
    <div style={{ minHeight: 380 }}>
      <DatePicker />
      <label className="jrk-field">
        <span className="jrk-field__label">Inspection (this month)</span>
        <input className="jrk-input" type="date" min="2026-12-01" max="2026-12-31" value={day} onChange={(e) => setDay(e.target.value)} />
      </label>
    </div>
  );
};
