import { NegativeHighlight, usd } from '@jrk/design';

/* Mounted once, every ($…) on the page is painted red; the words beside it keep
   the body ink. Percentages keep their minus and are not coloured. */
export const Default = () => (
  <div className="jrk-card" style={{ padding: 'var(--jrk-space-4)', maxWidth: 420 }}>
    <NegativeHighlight />
    <table className="jrk-table">
      <thead>
        <tr><th scope="col">Property</th><th scope="col">Variance</th><th scope="col">vs budget</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Harbor Point</th><td className="jrk-num">{usd(-1240.5)}</td><td className="jrk-num">-4.2%</td></tr>
        <tr><th scope="row">Terra Mar</th><td className="jrk-num">{usd(3810)}</td><td className="jrk-num">+2.9%</td></tr>
        <tr><th scope="row">Chase Knolls</th><td className="jrk-num">{usd(-12)}</td><td className="jrk-num">-0.1%</td></tr>
      </tbody>
    </table>
  </div>
);
