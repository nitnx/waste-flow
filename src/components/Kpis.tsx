import type { ReactNode } from 'react';
import type { RecoveryTotals } from '../engine/recovery';
import { fmtNumber, fmtPct, fmtTonnes, fmtUsd } from '../lib/format';
import { useAnimatedNumber } from '../lib/useAnimatedNumber';

function Animated({ value, format }: { value: number; format: (n: number) => string }) {
  const v = useAnimatedNumber(value);
  return <>{format(v)}</>;
}

function Card({ label, children, sub, tone }: { label: string; children: ReactNode; sub: ReactNode; tone?: string }) {
  return (
    <div className={`kpi${tone ? ` kpi-${tone}` : ''}`}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{children}</strong>
      <span className="kpi-sub">{sub}</span>
    </div>
  );
}

function Gauge({ pct }: { pct: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const v = useAnimatedNumber(Math.min(100, Math.max(0, pct)));
  return (
    <svg className="gauge" viewBox="0 0 76 76" aria-hidden="true">
      <defs>
        <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        stroke="url(#gauge-grad)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`}
        transform="rotate(-90 38 38)"
      />
    </svg>
  );
}

export function Kpis({ totals }: { totals: RecoveryTotals }) {
  const t = totals;
  return (
    <section className="kpis" aria-label="Headline results">
      <div className="kpi kpi-hero">
        <Gauge pct={t.divertedPct} />
        <div className="kpi-hero-text">
          <span className="kpi-label">Landfill diversion</span>
          <strong className="kpi-value big">
            <Animated value={t.divertedPct} format={(n) => fmtPct(n)} />
          </strong>
          <span className="kpi-sub">
            {fmtNumber(t.divertedT)} of {fmtNumber(t.feedT)} t diverted
          </span>
        </div>
      </div>

      <Card
        label="Net CO₂e avoided"
        tone="good"
        sub={
          <>
            ≈ {fmtNumber(t.co2e.carsEquivalent)} cars off the road for a year
          </>
        }
      >
        <Animated value={t.co2e.netAvoidedT} format={(n) => `${fmtNumber(n)} t`} />
      </Card>

      <Card label="Still landfilled" tone="bad" sub={`${fmtPct(t.landfilledPct)} of feed · ${fmtTonnes(t.rejectedT)} rejected as contaminated`}>
        <Animated value={t.landfilledT} format={fmtTonnes} />
      </Card>

      <Card
        label="Contamination cost"
        tone="warn"
        sub={`${fmtPct(t.rejectRatePct)} of captured material rejected or down-graded`}
      >
        <Animated value={t.economics.contaminationLossUsd} format={(n) => `${fmtUsd(n)} / yr`} />
      </Card>

      <Card
        label="Recovered value"
        sub={`${fmtUsd(t.economics.revenueUsd)} sales + ${fmtUsd(t.economics.landfillFeesAvoidedUsd)} gate fees avoided`}
      >
        <Animated value={t.economics.netValueUsd} format={(n) => `${fmtUsd(n)} / yr`} />
      </Card>
    </section>
  );
}
