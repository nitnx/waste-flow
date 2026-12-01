import { LEVERS, type LeverId, type LeverImpact } from '../engine/recovery';
import { fmtSigned } from '../lib/format';

interface Props {
  impacts: LeverImpact[];
  onApply: (lever: LeverId) => void;
}

export function LeverImpactPanel({ impacts, onApply }: Props) {
  const max = Math.max(1e-9, ...impacts.map((i) => Math.abs(i.deltaCo2eT)));
  const top = impacts[0];
  return (
    <section className="card" aria-labelledby="lever-title">
      <header className="card-head">
        <div>
          <h2 id="lever-title">Where to push next</h2>
          <p className="card-sub">
            One-at-a-time sensitivity — each lever nudged one step, everything else held. Ranked by CO₂e gained.
          </p>
        </div>
      </header>

      {top && top.deltaCo2eT > 0 && (
        <p className="callout">
          Biggest win: <strong>{top.label.toLowerCase()}</strong> ({fmtSigned(top.change * 100)} pts) adds{' '}
          <strong>{fmtSigned(top.deltaCo2eT)} t CO₂e</strong> and{' '}
          <strong>{fmtSigned(top.deltaDiversionPts, 1)} pts</strong> of diversion.
        </p>
      )}

      <ul className="levers">
        {impacts.map((i) => {
          const meta = LEVERS[i.lever];
          const atLimit = Math.abs(i.change) < 1e-9;
          return (
            <li key={i.lever}>
              <div className="lever-row">
                <span className="lever-name">{i.label}</span>
                <span className="lever-change">{atLimit ? 'at limit' : `${fmtSigned(i.change * 100)} pts`}</span>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${(Math.abs(i.deltaCo2eT) / max) * 100}%` }} />
              </div>
              <div className="lever-row sub">
                <span>
                  {fmtSigned(i.deltaCo2eT)} t CO₂e · {fmtSigned(i.deltaDiversionPts, 2)} pts diversion
                </span>
                <button
                  type="button"
                  className="link"
                  disabled={atLimit}
                  onClick={() => onApply(i.lever)}
                  aria-label={`Apply: ${meta.label} ${fmtSigned(i.change * 100)} points`}
                >
                  Apply
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
