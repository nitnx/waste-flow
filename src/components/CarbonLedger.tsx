import { MATERIALS, MATERIAL_IDS, type RecoveryResult } from '../engine/recovery';
import { fmtNumber, fmtSigned } from '../lib/format';
import { MATERIAL_COLORS } from '../ui/palette';

export function CarbonLedger({ result }: { result: RecoveryResult }) {
  const c = result.totals.co2e;
  const rows = [
    { label: 'Landfill emissions avoided', value: c.landfillAvoidedT, tone: 'good' },
    { label: 'Virgin production & grid energy displaced', value: c.displacementT, tone: 'good' },
    { label: 'Process emissions (collection, MRF, AD, compost)', value: -c.processT, tone: 'bad' },
  ];
  const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.value)), Math.abs(c.netAvoidedT));

  const streams = MATERIAL_IDS.map((id) => ({ id, value: result.materials[id].co2e.netAvoidedT })).filter(
    (s) => Math.abs(s.value) > 1e-9,
  );
  const streamMax = Math.max(1e-9, ...streams.map((s) => Math.abs(s.value)));

  return (
    <section className="card" aria-labelledby="ledger-title">
      <header className="card-head">
        <div>
          <h2 id="ledger-title">Carbon ledger</h2>
          <p className="card-sub">t CO₂e per year versus sending everything to landfill.</p>
        </div>
      </header>
      <ul className="ledger">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="lever-row">
              <span>{r.label}</span>
              <span className={`mono ${r.tone}`}>{fmtSigned(r.value)}</span>
            </div>
            <div className="bar-track" aria-hidden="true">
              <div className={`bar-fill ${r.tone}`} style={{ width: `${(Math.abs(r.value) / max) * 100}%` }} />
            </div>
          </li>
        ))}
        <li className="ledger-net">
          <div className="lever-row">
            <span>Net CO₂e avoided</span>
            <span className="mono good">{fmtSigned(c.netAvoidedT)} t</span>
          </div>
          <div className="bar-track" aria-hidden="true">
            <div className="bar-fill net" style={{ width: `${(Math.abs(c.netAvoidedT) / max) * 100}%` }} />
          </div>
        </li>
      </ul>

      <h3 className="subhead">Where the carbon comes from</h3>
      <ul className="streams">
        {streams.map((s) => (
          <li key={s.id}>
            <span className="stream-name">
              <i className="swatch" style={{ background: MATERIAL_COLORS[s.id] }} aria-hidden="true" />
              {MATERIALS[s.id].label}
            </span>
            <div className="bar-track" aria-hidden="true">
              <div
                className="bar-fill"
                style={{
                  width: `${(Math.abs(s.value) / streamMax) * 100}%`,
                  background: s.value < 0 ? 'var(--bad)' : MATERIAL_COLORS[s.id],
                }}
              />
            </div>
            <span className="mono stream-val">{fmtSigned(s.value)}</span>
          </li>
        ))}
      </ul>

      <p className="balance-note">
        Landfill-everything baseline <code>{fmtNumber(c.baselineT)} t</code> → this system <code>{fmtNumber(c.scenarioT)} t</code>
        {c.scenarioT < 0 ? ' (net-negative: avoided-burden credits outweigh the system’s own emissions)' : ''}
      </p>
    </section>
  );
}
