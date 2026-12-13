import { useState, useEffect, useMemo } from 'react';
import type { IncidentCase, PlaybookAction, AuditLog } from './types';
import {
  fetchIncidents,
  fetchAuditLogs,
  fetchHealth,
  approvePlaybook,
  ingestTelemetryEvent,
  runCaseInvestigation,
} from './api/client';
import {
  INITIAL_MOCK_CASES,
  INITIAL_MOCK_AUDIT,
  createSimulatedCase,
  createSimulatedTelemetryBatch,
} from './data/mockData';
import { HeaderBar, type MainView, type ThemeMode } from './components/layout/HeaderBar';
import { IncidentQueue } from './components/incidents/IncidentQueue';
import { RiskSummaryBar } from './components/risk/RiskSummaryBar';
import { RiskRadarChart } from './components/risk/RiskRadarChart';
import { ForensicTimeline } from './components/timeline/ForensicTimeline';
import { PlaybookList } from './components/playbooks/PlaybookList';
import { MfaApprovalModal } from './components/playbooks/MfaApprovalModal';
import { AuditLedgerViewer } from './components/audit/AuditLedgerViewer';
import { FileText, Clock, Crosshair, LayoutDashboard } from 'lucide-react';

type DetailTab = 'overview' | 'timeline' | 'risk';

const THEME_STORAGE_KEY = 'aisoc-theme';

function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
  }
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore storage access errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function extractCitedPolicies(summary?: string | null): string[] {
  if (!summary) return [];
  const matches = summary.match(/\[policy_id:\s*([^\]]+)\]/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.replace(/\[policy_id:\s*|\]/g, '').trim())));
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [cases, setCases] = useState<IncidentCase[]>(INITIAL_MOCK_CASES);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(INITIAL_MOCK_CASES[0].id);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(INITIAL_MOCK_AUDIT);
  const [isHealthy, setIsHealthy] = useState(true);

  const [activeView, setActiveView] = useState<MainView>('incidents');
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pendingApprovalAction, setPendingApprovalAction] = useState<PlaybookAction | null>(null);
  const [citationModalText, setCitationModalText] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return;

    const handleSystemChange = (event: MediaQueryListEvent) => {
      try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored !== 'light' && stored !== 'dark') {
          setTheme(event.matches ? 'dark' : 'light');
        }
      } catch {
        setTheme(event.matches ? 'dark' : 'light');
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, []);

  useEffect(() => {
    async function loadData() {
      const [liveCases, liveAudits, health] = await Promise.all([
        fetchIncidents(),
        fetchAuditLogs(),
        fetchHealth(),
      ]);

      if (liveCases.length > 0) {
        setCases(liveCases);
        setSelectedCaseId((prev) => (liveCases.some((c) => c.id === prev) ? prev : liveCases[0].id));
      }
      if (liveAudits.length > 0) {
        setAuditLogs(liveAudits);
      }
      setIsHealthy(health.status === 'healthy');
    }
    loadData();
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      const matchesFilter =
        filterSeverity === 'ALL'
          ? true
          : filterSeverity === 'PENDING'
            ? c.playbook_actions.some((a) => a.status === 'PENDING_APPROVAL')
            : c.severity.toUpperCase() === filterSeverity;

      const matchesSearch =
        query === '' ||
        c.title.toLowerCase().includes(query) ||
        c.entities.some((e) => e.value.toLowerCase().includes(query));

      return matchesFilter && matchesSearch;
    });
  }, [cases, filterSeverity, searchQuery]);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) || filteredCases[0] || cases[0];

  const totalPendingApprovals = useMemo(
    () =>
      cases.reduce(
        (sum, c) => sum + c.playbook_actions.filter((a) => a.status === 'PENDING_APPROVAL').length,
        0,
      ),
    [cases],
  );

  const citedPolicies = extractCitedPolicies(selectedCase?.ai_summary);

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setDetailTab('overview');
  };

  const handleApproveAction = async (actionId: string, notes: string, mfaCode: string) => {
    const updatedAction = await approvePlaybook(actionId, notes, mfaCode);

    setCases((prev) =>
      prev.map((c) =>
        c.id === selectedCase.id
          ? {
              ...c,
              playbook_actions: c.playbook_actions.map((a) => (a.id === actionId ? updatedAction : a)),
            }
          : c,
      ),
    );

    const liveAudits = await fetchAuditLogs();
    if (liveAudits.length > 0) {
      setAuditLogs(liveAudits);
    }
  };

  const handleRollbackAction = (action: PlaybookAction) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === selectedCase.id
          ? {
              ...c,
              playbook_actions: c.playbook_actions.map((a) =>
                a.id === action.id
                  ? { ...a, status: 'ROLLED_BACK', execution_stdout: '[Rollback]: Restored connectivity.' }
                  : a,
              ),
            }
          : c,
      ),
    );

    const rollbackAudit: AuditLog = {
      id: `aud-rb-${Date.now()}`,
      case_id: selectedCase.id,
      action_id: action.id,
      actor_id: 'alex.sysadmin',
      actor_role: 'soc_approver',
      action_tier: action.action_tier,
      action_type: 'ROLLBACK',
      target_asset: action.target_asset,
      state_before: action.status,
      state_after: 'ROLLED_BACK',
      mfa_claim_present: true,
      execution_stdout: `Compensating rollback triggered for ${action.action_name} on ${action.target_asset}.`,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [rollbackAudit, ...prev]);
  };

  const handleTriggerSimulatedAttack = async () => {
    setIsSimulating(true);
    try {
      const batch = createSimulatedTelemetryBatch();
      let correlatedCase: IncidentCase | null = null;
      for (const event of batch) {
        correlatedCase = await ingestTelemetryEvent(event);
      }

      if (correlatedCase) {
        await runCaseInvestigation(correlatedCase.id);
        const [liveCases, liveAudits] = await Promise.all([fetchIncidents(), fetchAuditLogs()]);
        if (liveCases.length > 0) {
          setCases(liveCases);
          setSelectedCaseId(correlatedCase.id);
        }
        if (liveAudits.length > 0) {
          setAuditLogs(liveAudits);
        }
      }
    } catch {
      // Offline fallback if backend is unreachable
      const fallbackCase = createSimulatedCase();
      setCases((prev) => [fallbackCase, ...prev]);
      setSelectedCaseId(fallbackCase.id);
    } finally {
      setActiveView('incidents');
      setDetailTab('overview');
      setIsSimulating(false);
    }
  };

  return (
    <div className="app-shell">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        pendingApprovalsCount={totalPendingApprovals}
        auditCount={auditLogs.length}
        isHealthy={isHealthy}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSimulateAttack={handleTriggerSimulatedAttack}
        isSimulating={isSimulating}
      />

      {activeView === 'audit' ? (
        <main style={{ flex: 1, padding: '20px 24px' }}>
          <AuditLedgerViewer logs={auditLogs} />
        </main>
      ) : (
        <main className="workbench-grid">
          <IncidentQueue
            cases={filteredCases}
            selectedCaseId={selectedCase.id}
            onSelectCase={handleSelectCase}
            filterSeverity={filterSeverity}
            onChangeSeverity={setFilterSeverity}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
          />

          <section className="glass-panel" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Compact Case Header */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className={`badge badge-${selectedCase.severity.toLowerCase()}`}>{selectedCase.severity}</span>
                  <span className="badge badge-cyan">{selectedCase.status}</span>
                </div>

                <div className="tab-bar" role="tablist" aria-label="Incident Details">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'overview'}
                    className={`tab-btn ${detailTab === 'overview' ? 'tab-btn-active' : ''}`}
                    onClick={() => setDetailTab('overview')}
                  >
                    <LayoutDashboard size={13} />
                    Overview
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'timeline'}
                    className={`tab-btn ${detailTab === 'timeline' ? 'tab-btn-active' : ''}`}
                    onClick={() => setDetailTab('timeline')}
                  >
                    <Clock size={13} />
                    Timeline ({selectedCase.timeline_nodes.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'risk'}
                    className={`tab-btn ${detailTab === 'risk' ? 'tab-btn-active' : ''}`}
                    onClick={() => setDetailTab('risk')}
                  >
                    <Crosshair size={13} />
                    Risk Breakdown
                  </button>
                </div>
              </div>

              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                {selectedCase.title}
              </h2>

              {selectedCase.description && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{selectedCase.description}</p>
              )}

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {selectedCase.entities.map((e, idx) => (
                  <span
                    key={`${e.type}-${e.value}-${idx}`}
                    style={{
                      padding: '2px 8px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      fontSize: '0.73rem',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    <strong style={{ color: 'var(--accent-primary)' }}>{e.type}:</strong> {e.value}
                  </span>
                ))}
              </div>
            </div>

            {detailTab === 'overview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <RiskSummaryBar
                  score={selectedCase.risk_score}
                  severity={selectedCase.severity}
                  breakdown={selectedCase.risk_breakdown}
                  onViewDetails={() => setDetailTab('risk')}
                />

                <div
                  style={{
                    padding: '16px',
                    background: 'var(--bg-secondary)',
                    borderRadius: '12px',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--accent-cyan)', marginBottom: '8px' }}>
                    AI INVESTIGATION SUMMARY
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.6 }}>
                    {selectedCase.ai_summary || 'Forensic investigation in progress...'}
                  </div>

                  {(selectedCase.raw_event_ids.length > 0 || citedPolicies.length > 0) && (
                    <div style={{ marginTop: '12px', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>EVIDENCE:</span>
                      {selectedCase.raw_event_ids.map((id) => (
                        <span
                          key={id}
                          className="citation-chip"
                          onClick={() =>
                            setCitationModalText(
                              `Raw Telemetry Event ID: ${id}\nStatus: Verified in case bundle`,
                            )
                          }
                        >
                          [event_id: {id}]
                        </span>
                      ))}
                      {citedPolicies.map((policyId) => (
                        <span
                          key={policyId}
                          className="citation-chip"
                          style={{
                            background: 'var(--accent-purple-bg)',
                            color: 'var(--accent-purple)',
                            borderColor: 'var(--accent-purple-border)',
                          }}
                          onClick={() =>
                            setCitationModalText(
                              `Referenced Security Policy: ${policyId}\nSource: data/policies/${policyId}.md`,
                            )
                          }
                        >
                          [policy_id: {policyId}]
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <PlaybookList
                  actions={selectedCase.playbook_actions}
                  onInitiateApproval={(action) => setPendingApprovalAction(action)}
                  onRollback={handleRollbackAction}
                />
              </div>
            )}

            {detailTab === 'timeline' && <ForensicTimeline nodes={selectedCase.timeline_nodes} />}

            {detailTab === 'risk' && (
              <RiskRadarChart
                score={selectedCase.risk_score}
                severity={selectedCase.severity}
                breakdown={selectedCase.risk_breakdown}
              />
            )}
          </section>
        </main>
      )}

      {pendingApprovalAction && (
        <MfaApprovalModal
          key={pendingApprovalAction.id}
          action={pendingApprovalAction}
          isOpen={Boolean(pendingApprovalAction)}
          onClose={() => setPendingApprovalAction(null)}
          onConfirm={handleApproveAction}
        />
      )}

      {citationModalText && (
        <div className="modal-overlay" onClick={() => setCitationModalText(null)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'var(--bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <FileText size={17} color="var(--accent-cyan)" />
              <h3 style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>Evidence Reference</h3>
            </div>
            <div
              style={{
                padding: '18px',
                fontSize: '0.84rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-heading)',
                whiteSpace: 'pre-wrap',
                lineHeight: 1.5,
              }}
            >
              {citationModalText}
            </div>
            <div style={{ padding: '12px 18px', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-subtle)', textAlign: 'right' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setCitationModalText(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
