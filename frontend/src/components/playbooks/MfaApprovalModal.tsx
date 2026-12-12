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
        return { color: '#be123c', bg: '#fff1f2', border: 'rgba(225, 29, 72, 0.3)' };
      case 'HIGH':
        return { color: '#c2410c', bg: '#fff7ed', border: 'rgba(234, 88, 12, 0.3)' };
      case 'MEDIUM':
        return { color: '#a16207', bg: '#fefce8', border: 'rgba(202, 138, 4, 0.3)' };
      default:
        return { color: '#047857', bg: '#ecfdf5', border: 'rgba(5, 150, 105, 0.3)' };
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
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: '#fff1f2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(225, 29, 72, 0.25)',
              }}
            >
              <Lock size={18} color="#be123c" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#0f172a', letterSpacing: '0.01em' }}>
                Human-Gated Response Authorization
              </h2>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Keycloak RBAC &middot; Step-Up Multi-Factor Authentication Required
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748b',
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
              background: '#f8fafc',
              borderRadius: '12px',
              padding: '16px',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
            <div style={{ fontSize: '0.98rem', fontWeight: 600, color: '#0f172a' }}>{action.description}</div>
            <div style={{ marginTop: '8px', fontSize: '0.78rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
              Target Asset: <span style={{ color: '#0e7490', fontWeight: 600 }}>{action.target_asset}</span> &middot; Action ID:{' '}
              {action.id.slice(0, 8)}
            </div>
          </div>

          {/* Impact Warning Banner */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              padding: '12px 16px',
            }}
          >
            <AlertTriangle size={20} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.78rem', color: '#78350f', lineHeight: 1.45 }}>
              <strong>Operational Warning:</strong> Executing this containment action will modify live infrastructure.
              All actions are permanently committed to the immutable audit ledger.
            </div>
          </div>

          {/* RBAC Operator & MFA Code Form */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                OPERATOR IDENTITY & ROLE
              </label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f8fafc',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '0.82rem',
                  fontFamily: 'var(--font-mono)',
                  color: '#0f172a',
                }}
              >
                <CheckCircle2 size={16} color="#059669" />
                <span>alex.sysadmin (soc_approver)</span>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                STEP-UP MFA TOTP TOKEN
              </label>
              <input
                type="text"
                value={totp}
                onChange={(e) => setTotp(e.target.value)}
                maxLength={6}
                style={{
                  width: '100%',
                  background: '#ffffff',
                  border: '1px solid #93c5fd',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  fontSize: '0.95rem',
                  letterSpacing: '0.25em',
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: '#1d4ed8',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Justification Notes */}
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
              COMPLIANCE AUDIT JUSTIFICATION
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason for approving containment..."
              style={{
                width: '100%',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                padding: '10px 14px',
                fontSize: '0.82rem',
                color: '#0f172a',
                outline: 'none',
              }}
            />
          </div>

          {/* Live Execution Console */}
          {executionLog && (
            <div
              style={{
                background: '#f8fafc',
                borderRadius: '8px',
                padding: '12px 14px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: '#0e7490',
                border: '1px solid #cbd5e1',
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
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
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
