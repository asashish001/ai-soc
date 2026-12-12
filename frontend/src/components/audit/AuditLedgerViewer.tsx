import type { AuditLog } from '../../types';
import { ScrollText, CheckCircle2 } from 'lucide-react';

interface AuditLedgerViewerProps {
  readonly logs: readonly AuditLog[];
}

export function AuditLedgerViewer({ logs }: AuditLedgerViewerProps) {
  return (
    <div className="glass-panel" style={{ padding: '20px', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ScrollText size={18} color="#0e7490" />
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '0.04em', color: '#0f172a' }}>
            AUDIT LOG ({logs.length})
          </h2>
        </div>
        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Append-only compliance trail</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
              <th style={{ padding: '8px 12px' }}>TIME</th>
              <th style={{ padding: '8px 12px' }}>ACTOR</th>
              <th style={{ padding: '8px 12px' }}>TIER</th>
              <th style={{ padding: '8px 12px' }}>ACTION</th>
              <th style={{ padding: '8px 12px' }}>TARGET</th>
              <th style={{ padding: '8px 12px' }}>MFA</th>
              <th style={{ padding: '8px 12px' }}>DETAILS</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr
                key={log.id}
                style={{
                  borderBottom: '1px solid #f1f5f9',
                  fontFamily: 'var(--font-mono)',
                  color: '#1e293b',
                }}
              >
                <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: '#64748b' }}>
                  {new Date(log.timestamp).toLocaleTimeString()}
                </td>
                <td style={{ padding: '10px 12px', color: '#0f172a', fontWeight: 600 }}>{log.actor_id}</td>
                <td style={{ padding: '10px 12px' }}>
                  <span className={`badge ${log.action_tier === 'VERY_HIGH' ? 'badge-critical' : 'badge-medium'}`}>
                    {log.action_tier}
                  </span>
                </td>
                <td style={{ padding: '10px 12px', color: '#6d28d9', fontWeight: 500 }}>{log.action_type}</td>
                <td style={{ padding: '10px 12px', color: '#0e7490', fontWeight: 500 }}>{log.target_asset}</td>
                <td style={{ padding: '10px 12px' }}>
                  {log.mfa_claim_present ? (
                    <span style={{ color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <CheckCircle2 size={13} /> Verified
                    </span>
                  ) : (
                    <span style={{ color: '#64748b' }}>Auto</span>
                  )}
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    maxWidth: '340px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    color: '#475569',
                  }}
                >
                  {log.execution_stdout || 'Committed.'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
