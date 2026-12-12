import type { RiskBreakdown } from '../../types';
import { Crosshair } from 'lucide-react';

interface RiskSummaryBarProps {
  readonly score: number;
  readonly severity: string;
  readonly breakdown: RiskBreakdown;
  readonly onViewDetails: () => void;
}

export function RiskSummaryBar({ score, severity, breakdown, onViewDetails }: RiskSummaryBarProps) {
  const sevClass = severity.toLowerCase();
  const barColor =
    severity.toUpperCase() === 'CRITICAL'
      ? 'var(--sev-critical)'
      : severity.toUpperCase() === 'HIGH'
        ? 'var(--sev-high)'
        : severity.toUpperCase() === 'MEDIUM'
          ? 'var(--sev-medium)'
          : 'var(--sev-low)';

  const factors = [
    { label: 'Likelihood', value: breakdown.threat_likelihood.score },
    { label: 'Asset', value: breakdown.asset_criticality.score },
    { label: 'Impact', value: breakdown.impact.score },
    { label: 'Confidence', value: breakdown.confidence.score },
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '14px 16px',
        background: 'var(--bg-secondary)',
        borderRadius: '12px',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.04em' }}>
            RISK SCORE
          </span>
          <span className={`badge badge-${sevClass}`} style={{ fontSize: '0.8rem' }}>
            {score.toFixed(1)} / 100 &middot; {severity}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {factors.map((f) => (
            <span key={f.label} style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              {f.label}: <strong style={{ color: 'var(--text-primary)' }}>{Math.round(f.value)}</strong>
            </span>
          ))}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onViewDetails}
            style={{ fontSize: '0.72rem', padding: '4px 10px' }}
          >
            <Crosshair size={13} />
            Breakdown
          </button>
        </div>
      </div>

      <div
        style={{
          height: '6px',
          width: '100%',
          borderRadius: '999px',
          background: 'var(--chart-track)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(Math.max(score, 0), 100)}%`,
            background: barColor,
            borderRadius: '999px',
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}
