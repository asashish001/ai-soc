import { Shield, Play, UserCheck, ScrollText, LayoutGrid, Sun, Moon } from 'lucide-react';

export type MainView = 'incidents' | 'audit';
export type ThemeMode = 'light' | 'dark';

interface HeaderBarProps {
  readonly activeView: MainView;
  readonly onChangeView: (view: MainView) => void;
  readonly pendingApprovalsCount: number;
  readonly auditCount: number;
  readonly isHealthy: boolean;
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onSimulateAttack: () => void;
  readonly isSimulating?: boolean;
}

export function HeaderBar({
  activeView,
  onChangeView,
  pendingApprovalsCount,
  auditCount,
  isHealthy,
  theme,
  onToggleTheme,
  onSimulateAttack,
  isSimulating = false,
}: HeaderBarProps) {
  const isDark = theme === 'dark';

  return (
    <header className="top-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              background: isDark ? '#ffffff' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <Shield size={20} color={isDark ? '#000000' : '#ffffff'} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.04em',
                  color: 'var(--text-primary)',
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
                  color: isHealthy ? 'var(--sev-low)' : 'var(--sev-critical)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                }}
              >
                <span className={`pulse-dot ${isHealthy ? 'pulse-dot-green' : 'pulse-dot-red'}`} />
                {isHealthy ? 'Online' : 'Degraded'}
              </span>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Security Operations Workbench</div>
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

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-pressed={isDark}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          <span>{isDark ? 'Dark' : 'Light'}</span>
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onSimulateAttack}
          disabled={isSimulating}
          style={{ fontSize: '0.78rem', padding: '7px 12px' }}
          title="Inject a sample ransomware incident to test triage & MFA approval"
        >
          <Play size={14} />
          {isSimulating ? 'Simulating...' : 'Simulate Attack'}
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 10px',
            background: 'var(--accent-primary-soft)',
            borderRadius: '8px',
            border: '1px solid var(--accent-primary-border)',
          }}
        >
          <UserCheck size={15} color="var(--accent-primary)" />
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-primary-text)' }}>
            alex.sysadmin
          </div>
        </div>
      </div>
    </header>
  );
}
