import { useState } from 'react';
import type { ForensicTimelineNode } from '../../types';
import { Clock, ExternalLink, ShieldAlert, Terminal, Network, ChevronDown, ChevronUp } from 'lucide-react';

interface ForensicTimelineProps {
  readonly nodes: readonly ForensicTimelineNode[];
}

export function ForensicTimeline({ nodes }: ForensicTimelineProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const getSourceIcon = (source: string) => {
    const s = source.toLowerCase();
    if (s.includes('suricata') || s.includes('net')) {
      return <Network size={14} color="#0e7490" />;
    }
    if (s.includes('wazuh') || s.includes('sysmon')) {
      return <Terminal size={14} color="#7c3aed" />;
    }
    return <ShieldAlert size={14} color="#c2410c" />;
  };

  const getSourceBadgeClass = (source: string) => {
    const s = source.toLowerCase();
    if (s.includes('suricata')) return 'badge-cyan';
    if (s.includes('wazuh')) return 'badge-high';
    return 'badge-medium';
  };

  const toggleExpand = (idx: number) => {
    setExpandedIndex(expandedIndex === idx ? null : idx);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Clock size={18} color="#2563eb" />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '0.03em', color: '#0f172a' }}>
            CHRONOLOGICAL FORENSIC TIMELINE ({nodes.length} EVENTS)
          </h3>
        </div>
        <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
          Earliest to Latest Multi-Source Correlation
        </span>
      </div>

      <div style={{ position: 'relative', paddingLeft: '24px' }}>
        <div
          style={{
            position: 'absolute',
            left: '7px',
            top: '8px',
            bottom: '12px',
            width: '2px',
            background: 'linear-gradient(to bottom, #3b82f6, #8b5cf6, #e11d48)',
            opacity: 0.45,
          }}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {nodes.map((node, idx) => {
            const isExpanded = expandedIndex === idx;
            const formattedTime = new Date(node.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <div key={node.event_id || idx} style={{ position: 'relative' }}>
                <div
                  style={{
                    position: 'absolute',
                    left: '-24px',
                    top: '14px',
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    border: '2.5px solid #2563eb',
                    boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                  }}
                >
                  <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#2563eb' }} />
                </div>

                <div
                  className="glass-card"
                  style={{
                    padding: '14px 18px',
                    cursor: 'pointer',
                    background: isExpanded ? '#eff6ff' : '#f8fafc',
                    borderColor: isExpanded ? '#93c5fd' : '#e2e8f0',
                  }}
                  onClick={() => toggleExpand(idx)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`badge ${getSourceBadgeClass(node.source)}`}>
                        {getSourceIcon(node.source)}
                        {node.source.toUpperCase()}
                      </span>

                      {node.mitre_technique_id && (
                        <a
                          href={`https://attack.mitre.org/techniques/${node.mitre_technique_id.replace('.', '/')}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="badge badge-critical"
                          style={{ textDecoration: 'none' }}
                          title="View technique on MITRE ATT&CK Framework"
                        >
                          MITRE {node.mitre_technique_id}
                          <ExternalLink size={10} style={{ marginLeft: '2px' }} />
                        </a>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#475569' }}>
                        {formattedTime}
                      </span>
                      {isExpanded ? <ChevronUp size={16} color="#475569" /> : <ChevronDown size={16} color="#475569" />}
                    </div>
                  </div>

                  <div style={{ marginTop: '8px', fontSize: '0.86rem', color: '#0f172a', fontWeight: 500 }}>
                    {node.action_summary}
                  </div>

                  {isExpanded && (
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '10px 14px',
                        background: '#ffffff',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.75rem',
                        fontFamily: 'var(--font-mono)',
                        color: '#475569',
                      }}
                    >
                      <div style={{ color: '#0e7490', marginBottom: '4px', fontWeight: 700 }}>
                        EVIDENCE POINTER & RAW TELEMETRY ID:
                      </div>
                      <div>
                        OpenSearch Raw Log ID: <span style={{ color: '#0f172a', fontWeight: 600 }}>{node.event_id}</span>
                      </div>
                      <div>
                        Event Timestamp (UTC): <span style={{ color: '#0f172a' }}>{node.timestamp}</span>
                      </div>
                      <div>
                        Telemetry Source: <span style={{ color: '#0f172a' }}>{node.source}</span>
                      </div>
                      <div style={{ marginTop: '6px', color: '#64748b' }}>
                        Deterministic citation verified by Pydantic v2 validator.
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
