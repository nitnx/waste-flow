import { MATERIAL_IDS, type MaterialId, type RecoveryResult } from '../engine/recovery';
import { fmtNumber, fmtPct, fmtSigned } from '../lib/format';
import { MATERIAL_COLORS } from '../ui/palette';

interface Props {
  result: RecoveryResult;
  focus: MaterialId | null;
  onFocus: (id: MaterialId | null) => void;
}

export function MaterialTable({ result, focus, onFocus }: Props) {
  return (
    <section className="card" aria-labelledby="mat-title">
      <header className="card-head">
        <div>
          <h2 id="mat-title">Material balance</h2>
          <p className="card-sub">
            Every tonne accounted for: <span className="dot good" /> recovered product · <span className="dot warn" /> biogas &amp;
            moisture · <span className="dot bad" /> landfilled.
          </p>
        </div>
      </header>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Stream</th>
              <th scope="col" className="num">
                Feed (t)
              </th>
              <th scope="col" className="wide">
                Outcome split
              </th>
              <th scope="col" className="num">
                Diverted
              </th>
              <th scope="col" className="num">
                Rejected (t)
              </th>
              <th scope="col" className="num">
                Net CO₂e (t)
              </th>
            </tr>
          </thead>
          <tbody>
            {MATERIAL_IDS.map((id) => {
              const m = result.materials[id];
              const f = m.feedT || 1;
              const seg = (n: number) => `${(n / f) * 100}%`;
              return (
                <tr key={id} className={focus === id ? 'row-focus' : undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="chip-btn"
                      aria-pressed={focus === id}
                      onClick={() => onFocus(focus === id ? null : id)}
                      title="Trace this material in the Sankey"
                    >
                      <i className="swatch" style={{ background: MATERIAL_COLORS[id] }} aria-hidden="true" />
                      {m.label}
                    </button>
                  </th>
                  <td className="num">{fmtNumber(m.feedT)}</td>
                  <td className="wide">
                    <div
                      className="split"
                      role="img"
                      aria-label={`${fmtNumber(m.productT)} tonnes recovered, ${fmtNumber(m.processLossT)} biogas and moisture, ${fmtNumber(m.landfilledT)} landfilled`}
                    >
                      <span className="seg good" style={{ width: seg(m.productT) }} />
                      <span className="seg warn" style={{ width: seg(m.processLossT) }} />
                      <span className="seg bad" style={{ width: seg(m.landfilledT) }} />
                    </div>
                  </td>
                  <td className="num">{m.feedT > 0 ? fmtPct(m.diversionPct, 0) : '—'}</td>
                  <td className="num">{fmtNumber(m.rejectedT)}</td>
                  <td className="num">{fmtSigned(m.co2e.netAvoidedT)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="balance-note">
        Mass balance: feed = product + biogas &amp; moisture + landfilled · residual error{' '}
        <code>{result.totals.massBalanceErrorT.toExponential(1)} t</code>
      </p>
    </section>
  );
}
