import { Shield, Play, UserCheck, ScrollText, LayoutGrid } from 'lucide-react';

export type MainView = 'incidents' | 'audit';

interface HeaderBarProps {
  readonly activeView: MainView;
  readonly onChangeView: (view: MainView) => void;
  readonly pendingApprovalsCount: number;
  readonly auditCount: number;
  readonly isHealthy: boolean;
  readonly onSimulateAttack: () => void;
}

export function HeaderBar({
  activeView,
  onChangeView,
  pendingApprovalsCount,
  auditCount,
  isHealthy,
  onSimulateAttack,
}: HeaderBarProps) {
  return (
    <header className="top-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.28)',
            }}
          >
            <Shield size={20} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.04em',
                  color: '#0f172a',
                }}
              >
                AI-SOC
              </h1>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.72rem',
                  color: isHealthy ? '#047857' : '#be123c',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                }}
              >
                <span className={`pulse-dot ${isHealthy ? 'pulse-dot-green' : 'pulse-dot-red'}`} />
                {isHealthy ? 'Online' : 'Degraded'}
              </span>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Security Operations Workbench</div>
          </div>
        </div>

        <nav className="tab-bar" aria-label="Primary Views">
          <button
            type="button"
            className={`tab-btn ${activeView === 'incidents' ? 'tab-btn-active' : ''}`}
            onClick={() => onChangeView('incidents')}
          >
            <LayoutGrid size={14} />
            Incidents
            {pendingApprovalsCount > 0 && (
              <span className="badge badge-critical" style={{ padding: '1px 6px', fontSize: '0.68rem' }}>
                {pendingApprovalsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`tab-btn ${activeView === 'audit' ? 'tab-btn-active' : ''}`}
            onClick={() => onChangeView('audit')}
          >
            <ScrollText size={14} />
            Audit Log ({auditCount})
          </button>
        </nav>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onSimulateAttack}
          style={{ fontSize: '0.78rem', padding: '7px 12px' }}
          title="Inject a sample ransomware incident to test triage & MFA approval"
        >
          <Play size={14} />
          Simulate Attack
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 10px',
            background: '#eff6ff',
            borderRadius: '8px',
            border: '1px solid #bfdbfe',
          }}
        >
          <UserCheck size={15} color="#2563eb" />
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#1e3a8a' }}>alex.sysadmin</div>
        </div>
      </div>
    </header>
  );
}
