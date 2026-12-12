import { useState } from 'react';
import type { PlaybookAction } from '../../types';
import { Shield, CheckCircle2, Clock, Terminal, RotateCcw, Lock, ChevronDown, ChevronUp } from 'lucide-react';

interface PlaybookListProps {
  readonly actions: readonly PlaybookAction[];
  readonly onInitiateApproval: (action: PlaybookAction) => void;
  readonly onRollback: (action: PlaybookAction) => void;
}

export function PlaybookList({ actions, onInitiateApproval, onRollback }: PlaybookListProps) {
  const [showCompleted, setShowCompleted] = useState(false);

  const pendingActions = actions.filter((a) => a.status === 'PENDING_APPROVAL');
  const otherActions = actions.filter((a) => a.status !== 'PENDING_APPROVAL');

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'VERY_HIGH':
        return <span className="badge badge-critical">VERY HIGH</span>;
      case 'HIGH':
        return <span className="badge badge-high">HIGH</span>;
      case 'MEDIUM':
        return <span className="badge badge-medium">MEDIUM</span>;
      default:
        return <span className="badge badge-low">LOW</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AUTO_APPROVED':
        return (
          <span className="badge badge-low">
            <CheckCircle2 size={12} /> AUTO-RUN
          </span>
        );
      case 'EXECUTED':
        return (
          <span className="badge badge-cyan">
            <CheckCircle2 size={12} /> EXECUTED
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="badge badge-high">
            <Clock size={12} /> NEEDS APPROVAL
          </span>
        );
      default:
        return <span className="badge badge-medium">{status}</span>;
    }
  };

  const renderActionCard = (act: PlaybookAction) => {
    const isPending = act.status === 'PENDING_APPROVAL';
    const isExecuted = act.status === 'EXECUTED' || act.status === 'AUTO_APPROVED';
    const isHighRisk = act.action_tier === 'HIGH' || act.action_tier === 'VERY_HIGH';

    return (
      <div
        key={act.id}
        className="glass-card"
        style={{
          padding: '14px 16px',
          background: 'var(--bg-surface)',
          borderLeft: isPending && isHighRisk ? '3px solid var(--sev-critical)' : isPending ? '3px solid var(--sev-high)' : '3px solid var(--sev-low)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {getTierBadge(act.action_tier)}
            {getStatusBadge(act.status)}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            {act.target_asset}
          </span>
        </div>

        <div style={{ marginTop: '8px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
          {act.description}
        </div>

        {act.execution_stdout && (
          <div
            style={{
              marginTop: '10px',
              padding: '8px 10px',
              background: 'var(--bg-code)',
              borderRadius: '6px',
              fontSize: '0.73rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-code)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Terminal size={12} style={{ display: 'inline', marginRight: '6px' }} />
            {act.execution_stdout}
          </div>
        )}

        {(isPending || (isExecuted && act.action_tier !== 'LOW')) && (
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            {isPending && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onInitiateApproval(act)}
                style={{ fontSize: '0.78rem', padding: '6px 14px' }}
              >
                <Lock size={14} />
                Approve with MFA
              </button>
            )}

            {isExecuted && act.action_tier !== 'LOW' && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onRollback(act)}
                style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                title="Roll back active response and restore host/account state"
              >
                <RotateCcw size={13} />
                Rollback
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={17} color="var(--sev-low)" />
          <h3 style={{ fontSize: '0.88rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
            RESPONSE ACTIONS
          </h3>
        </div>
        {pendingActions.length > 0 && (
          <span style={{ fontSize: '0.74rem', color: 'var(--sev-high)', fontWeight: 600 }}>
            {pendingActions.length} awaiting sign-off
          </span>
        )}
      </div>

      {pendingActions.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {pendingActions.map(renderActionCard)}
        </div>
      ) : (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            background: 'var(--sev-low-bg)',
            border: '1px solid var(--sev-low-border)',
            fontSize: '0.8rem',
            color: 'var(--sev-low)',
            fontWeight: 500,
          }}
        >
          No actions awaiting approval.
        </div>
      )}

      {otherActions.length > 0 && (
        <div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowCompleted((prev) => !prev)}
            style={{ width: '100%', justifyContent: 'space-between', fontSize: '0.78rem', padding: '7px 12px' }}
          >
            <span>Completed / Auto-Run Actions ({otherActions.length})</span>
            {showCompleted ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showCompleted && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
              {otherActions.map(renderActionCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
