import type { IncidentCase } from '../../types';
import { Search, Clock } from 'lucide-react';

interface IncidentQueueProps {
  readonly cases: readonly IncidentCase[];
  readonly selectedCaseId: string;
  readonly onSelectCase: (caseId: string) => void;
  readonly filterSeverity: string;
  readonly onChangeSeverity: (severity: string) => void;
  readonly searchQuery: string;
  readonly onChangeSearch: (query: string) => void;
}

const SEVERITY_FILTERS = ['ALL', 'PENDING', 'CRITICAL', 'HIGH', 'MEDIUM'] as const;

export function IncidentQueue({
  cases,
  selectedCaseId,
  onSelectCase,
  filterSeverity,
  onChangeSeverity,
  searchQuery,
  onChangeSearch,
}: IncidentQueueProps) {
  return (
    <aside
      className="glass-panel"
      style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.04em', color: '#334155' }}>
          INCIDENTS ({cases.length})
        </h2>
      </div>

      <div style={{ position: 'relative' }}>
        <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', top: '10px' }} />
        <input
          type="text"
          className="input-field"
          placeholder="Search host, user, IP..."
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
        />
      </div>

      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
        {SEVERITY_FILTERS.map((filter) => {
          const active = filterSeverity === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => onChangeSeverity(filter)}
              style={{
                background: active ? '#2563eb' : '#f1f5f9',
                color: active ? '#ffffff' : '#475569',
                border: active ? '1px solid #2563eb' : '1px solid #e2e8f0',
                borderRadius: '5px',
                padding: '4px 8px',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {filter}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '72vh', overflowY: 'auto' }}>
        {cases.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
            No matching incidents.
          </div>
        ) : (
          cases.map((c) => {
            const isSelected = c.id === selectedCaseId;
            const pendingCount = c.playbook_actions.filter((a) => a.status === 'PENDING_APPROVAL').length;

            return (
              <div
                key={c.id}
                onClick={() => onSelectCase(c.id)}
                className="glass-card"
                style={{
                  padding: '12px',
                  cursor: 'pointer',
                  background: isSelected ? '#eff6ff' : '#f8fafc',
                  border: isSelected ? '1px solid #3b82f6' : '1px solid #e2e8f0',
                  boxShadow: isSelected ? '0 2px 8px rgba(37, 99, 235, 0.12)' : 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span className={`badge badge-${c.severity.toLowerCase()}`}>{c.severity}</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#0f172a' }}>
                    {c.risk_score.toFixed(0)}/100
                  </span>
                </div>

                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a', marginBottom: '8px', lineHeight: 1.35 }}>
                  {c.title}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#64748b' }}>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{c.entities[0]?.value || 'endpoint'}</span>
                  {pendingCount > 0 ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#c2410c', fontWeight: 600 }}>
                      <Clock size={12} /> {pendingCount} pending
                    </span>
                  ) : (
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {new Date(c.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
