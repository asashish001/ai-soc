import { useState, type ReactNode } from 'react';
import type { RiskBreakdown, RiskFactorDetail } from '../../types';
import { ShieldAlert, Database, Crosshair, Zap, CheckCircle2 } from 'lucide-react';

interface RiskRadarChartProps {
  readonly score: number;
  readonly severity: string;
  readonly breakdown: RiskBreakdown;
}

interface FactorConfig {
  readonly key: string;
  readonly title: string;
  readonly detail: RiskFactorDetail;
  readonly borderColor: string;
  readonly valueColor: string;
  readonly weightLabel: string;
  readonly icon: ReactNode;
}

export function RiskRadarChart({ score, severity, breakdown }: RiskRadarChartProps) {
  const [activeFactor, setActiveFactor] = useState<string | null>(null);

  const l = breakdown.threat_likelihood.score;
  const c = breakdown.asset_criticality.score;
  const i = breakdown.impact.score;
  const d = breakdown.confidence.score;

  const cx = 150;
  const cy = 150;
  const maxR = 95;

  const pTop = { x: cx, y: cy - (l / 100) * maxR };
  const pRight = { x: cx + (c / 100) * maxR, y: cy };
  const pBottom = { x: cx, y: cy + (i / 100) * maxR };
  const pLeft = { x: cx - (d / 100) * maxR, y: cy };

  const polygonPoints = `${pTop.x},${pTop.y} ${pRight.x},${pRight.y} ${pBottom.x},${pBottom.y} ${pLeft.x},${pLeft.y}`;

  const getSeverityColor = () => {
    switch (severity.toUpperCase()) {
      case 'CRITICAL':
        return 'var(--sev-critical)';
      case 'HIGH':
        return 'var(--sev-high)';
      case 'MEDIUM':
        return 'var(--sev-medium)';
      default:
        return 'var(--sev-low)';
    }
  };

  const accentColor = getSeverityColor();

  const factors: readonly FactorConfig[] = [
    {
      key: 'likelihood',
      title: 'Threat Likelihood',
      detail: breakdown.threat_likelihood,
      borderColor: 'var(--accent-primary)',
      valueColor: 'var(--accent-primary)',
      weightLabel: '35%',
      icon: <Zap size={15} color="var(--accent-primary)" />,
    },
    {
      key: 'criticality',
      title: 'Asset Criticality',
      detail: breakdown.asset_criticality,
      borderColor: 'var(--accent-purple)',
      valueColor: 'var(--accent-purple)',
      weightLabel: '30%',
      icon: <Database size={15} color="var(--accent-purple)" />,
    },
    {
      key: 'impact',
      title: 'Operational Impact',
      detail: breakdown.impact,
      borderColor: 'var(--sev-critical)',
      valueColor: 'var(--sev-critical)',
      weightLabel: '20%',
      icon: <ShieldAlert size={15} color="var(--sev-critical)" />,
    },
    {
      key: 'confidence',
      title: 'Detection Confidence',
      detail: breakdown.confidence,
      borderColor: 'var(--sev-low)',
      valueColor: 'var(--sev-low)',
      weightLabel: '15%',
      icon: <CheckCircle2 size={15} color="var(--sev-low)" />,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative',
          background: 'var(--bg-secondary)',
          borderRadius: '16px',
          padding: '20px',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crosshair size={16} color="var(--accent-cyan)" />
            <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-heading)' }}>
              4-FACTOR RISK BREAKDOWN
            </span>
          </div>
          <div className={`badge badge-${severity.toLowerCase()}`} style={{ fontSize: '0.78rem', padding: '4px 10px' }}>
            {score.toFixed(1)} / 100
          </div>
        </div>

        <svg width="280" height="280" viewBox="0 0 300 300" style={{ overflow: 'visible' }}>
          <defs>
            <radialGradient id="radarFill" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.1" />
            </radialGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1.0].map((level, idx) => {
            const r = level * maxR;
            return (
              <polygon
                key={idx}
                points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                fill="none"
                stroke={level < 1.0 ? 'var(--chart-grid)' : 'var(--chart-grid-outer)'}
                strokeDasharray={level < 1.0 ? '3 3' : 'none'}
                strokeWidth="1"
              />
            );
          })}

          <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="var(--chart-axis)" strokeWidth="1" />
          <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="var(--chart-axis)" strokeWidth="1" />

          <polygon
            points={polygonPoints}
            fill="url(#radarFill)"
            stroke={accentColor}
            strokeWidth="2.5"
            style={{ transition: 'all 0.4s ease-out' }}
          />

          <circle cx={pTop.x} cy={pTop.y} r="5" fill="var(--chart-center-bg)" stroke={accentColor} strokeWidth="2.2" />
          <circle cx={pRight.x} cy={pRight.y} r="5" fill="var(--chart-center-bg)" stroke={accentColor} strokeWidth="2.2" />
          <circle cx={pBottom.x} cy={pBottom.y} r="5" fill="var(--chart-center-bg)" stroke={accentColor} strokeWidth="2.2" />
          <circle cx={pLeft.x} cy={pLeft.y} r="5" fill="var(--chart-center-bg)" stroke={accentColor} strokeWidth="2.2" />

          <circle cx={cx} cy={cy} r="22" fill="var(--chart-center-bg)" stroke="var(--chart-grid-outer)" strokeWidth="1.5" />
          <text
            x={cx}
            y={cy + 5}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="12"
            fontWeight="bold"
            fontFamily="var(--font-mono)"
          >
            {Math.round(score)}
          </text>

          <text x={cx} y={cy - maxR - 10} textAnchor="middle" fill="var(--chart-label)" fontSize="11" fontWeight="600">
            Likelihood ({l.toFixed(0)}%)
          </text>
          <text x={cx + maxR + 10} y={cy + 4} textAnchor="start" fill="var(--chart-label)" fontSize="11" fontWeight="600">
            Criticality ({c.toFixed(0)}%)
          </text>
          <text x={cx} y={cy + maxR + 18} textAnchor="middle" fill="var(--chart-label)" fontSize="11" fontWeight="600">
            Impact ({i.toFixed(0)}%)
          </text>
          <text x={cx - maxR - 10} y={cy + 4} textAnchor="end" fill="var(--chart-label)" fontSize="11" fontWeight="600">
            Confidence ({d.toFixed(0)}%)
          </text>
        </svg>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        {factors.map((factor) => (
          <div
            key={factor.key}
            className="glass-card"
            style={{
              padding: '14px',
              background: 'var(--bg-surface)',
              borderLeft: activeFactor === factor.key ? `3px solid ${accentColor}` : `3px solid ${factor.borderColor}`,
            }}
            onMouseEnter={() => setActiveFactor(factor.key)}
            onMouseLeave={() => setActiveFactor(null)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {factor.icon}
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>{factor.title}</span>
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: factor.valueColor }}>
                {factor.detail.score.toFixed(1)} / 100
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              {factor.detail.explanation}
            </div>
            <div style={{ marginTop: '8px', fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              Weight: {factor.weightLabel} &middot; +{factor.detail.weighted_contribution.toFixed(1)} pts
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
