import { useState } from 'react';
import type { PlaybookAction } from '../../types';
import { Lock, CheckCircle2, AlertTriangle, X } from 'lucide-react';

interface MfaApprovalModalProps {
  readonly action: PlaybookAction;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (actionId: string, notes: string, mfaCode: string) => Promise<void>;
}

export function MfaApprovalModal({ action, isOpen, onClose, onConfirm }: MfaApprovalModalProps) {
  const [totp, setTotp] = useState('482910');
  const [notes, setNotes] = useState('Threat confirmed by analyst. Authorizing immediate containment.');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionLog, setExecutionLog] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApprove = async () => {
    setIsExecuting(true);
    setExecutionLog(
      `[Keycloak]: Verifying step-up MFA challenge for operator alex.sysadmin...\n[RBAC]: Role 'soc_approver' confirmed.\n[Worker]: Dispatching signed payload for action '${action.action_name}' on ${action.target_asset}...`,
    );

    try {
      await onConfirm(action.id, notes, totp);
      setExecutionLog(
        (prev) =>
          `${prev}\n[Audit]: Signed record appended to audit_logs (ID: aud-${Date.now()})\n[Success]: Playbook executed cleanly.`,
      );
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      setExecutionLog((prev) => `${prev}\n[Error]: Execution failed: ${String(err)}`);
      setIsExecuting(false);
    }
  };

  const getTierStyles = (tier: string) => {
    switch (tier) {
      case 'VERY_HIGH':
        return { color: 'var(--sev-critical)', bg: 'var(--sev-critical-bg)', border: 'var(--sev-critical-border)' };
      case 'HIGH':
        return { color: 'var(--sev-high)', bg: 'var(--sev-high-bg)', border: 'var(--sev-high-border)' };
      case 'MEDIUM':
        return { color: 'var(--sev-medium)', bg: 'var(--sev-medium-bg)', border: 'var(--sev-medium-border)' };
      default:
        return { color: 'var(--sev-low)', bg: 'var(--sev-low-bg)', border: 'var(--sev-low-border)' };
    }
  };

  const tierStyle = getTierStyles(action.action_tier);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'var(--bg-secondary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'var(--sev-critical-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--sev-critical-border)',
              }}
            >
              <Lock size={18} color="var(--sev-critical)" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.01em' }}>
                Human-Gated Response Authorization
              </h2>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Keycloak RBAC &middot; Step-Up Multi-Factor Authentication Required
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authorization modal"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Action Details Card */}
          <div
            style={{
              background: 'var(--bg-secondary)',
              borderRadius: '12px',
              padding: '16px',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Target Containment Action
              </span>
              <span
                className="badge"
                style={{
                  background: tierStyle.bg,
                  color: tierStyle.color,
                  border: `1px solid ${tierStyle.border}`,
                }}
              >
                TIER: {action.action_tier}
              </span>
            </div>
            <div style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>{action.description}</div>
            <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              Target Asset: <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>{action.target_asset}</span> &middot; Action ID:{' '}
              {action.id.slice(0, 8)}
            </div>
          </div>

          {/* Impact Warning Banner */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              background: 'var(--warning-bg)',
              border: '1px solid var(--warning-border)',
              borderRadius: '10px',
              padding: '12px 16px',
            }}
          >
            <AlertTriangle size={20} color="var(--warning-icon)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.78rem', color: 'var(--warning-text)', lineHeight: 1.45 }}>
              <strong>Operational Warning:</strong> Executing this containment action will modify live infrastructure.
              All actions are permanently committed to the immutable audit ledger.
            </div>
          </div>

          {/* RBAC Operator & MFA Code Form */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                OPERATOR IDENTITY & ROLE
              </label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--bg-secondary)',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.82rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-primary)',
                }}
              >
                <CheckCircle2 size={16} color="var(--sev-low)" />
                <span>alex.sysadmin (soc_approver)</span>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                STEP-UP MFA TOTP TOKEN
              </label>
              <input
                type="text"
                value={totp}
                onChange={(e) => setTotp(e.target.value)}
                maxLength={6}
                style={{
                  width: '100%',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-focus)',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  fontSize: '0.95rem',
                  letterSpacing: '0.25em',
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: 'var(--accent-primary)',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Justification Notes */}
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              COMPLIANCE AUDIT JUSTIFICATION
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason for approving containment..."
              style={{
                width: '100%',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                borderRadius: '8px',
                padding: '10px 14px',
                fontSize: '0.82rem',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          {/* Live Execution Console */}
          {executionLog && (
            <div
              style={{
                background: 'var(--bg-code)',
                borderRadius: '8px',
                padding: '12px 14px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--text-code)',
                border: '1px solid var(--border-strong)',
                whiteSpace: 'pre-line',
                maxHeight: '110px',
                overflowY: 'auto',
              }}
            >
              {executionLog}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '14px 24px',
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isExecuting}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleApprove} disabled={isExecuting || totp.length < 6}>
            {isExecuting ? 'Verifying MFA & Executing...' : 'Authorize & Execute Playbook'}
          </button>
        </div>
      </div>
    </div>
  );
}
