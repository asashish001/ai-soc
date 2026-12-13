import type { IncidentCase, AuditLog } from '../types';

export const INITIAL_MOCK_CASES: IncidentCase[] = [
  {
    id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
    title: 'Multi-Stage Credential Harvesting & C2 Beaconing on dc-01.corp.local',
    description:
      'Correlated attack sequence: External RDP spray -> Obfuscated PowerShell -> LSASS Memory Access -> Cobalt Strike Outbound HTTPS C2.',
    status: 'PENDING_APPROVAL',
    severity: 'CRITICAL',
    risk_score: 92.5,
    risk_breakdown: {
      threat_likelihood: {
        score: 93.0,
        weight: 0.35,
        weighted_contribution: 32.6,
        explanation:
          'Evaluated 4 correlated events across Sysmon and Suricata. Multi-technique intrusion with max severity 10/10.',
      },
      asset_criticality: {
        score: 95.0,
        weight: 0.3,
        weighted_contribution: 28.5,
        explanation:
          "Asset 'dc-01.corp.local' (Primary Active Directory Domain Controller) classified as TIER_1_CRITICAL.",
      },
      impact: {
        score: 85.0,
        weight: 0.2,
        weighted_contribution: 17.0,
        explanation: 'LSASS process memory access and active external Command & Control beaconing detected.',
      },
      confidence: {
        score: 95.0,
        weight: 0.15,
        weighted_contribution: 14.3,
        explanation: 'Cross-domain confirmation verified across Endpoint (Wazuh/Sysmon) and Network (Suricata IDS).',
      },
    },
    entities: [
      { type: 'host_id', value: 'dc-01.corp.local' },
      { type: 'user', value: 'jdoe@corp.local' },
      { type: 'src_ip', value: '198.51.100.42' },
      { type: 'dest_ip', value: '10.0.1.10' },
    ],
    mitre_techniques: ['T1110.003', 'T1059.001', 'T1003.001', 'T1071.001'],
    ai_summary:
      "Forensic investigation for host 'dc-01.corp.local' under compromised account 'jdoe@corp.local'. Activity commenced with brute-force detection [event_id: evt-sysmon-901]. Attackers leveraged base64 encoded PowerShell [event_id: evt-wazuh-902] before executing LSASS memory credential harvesting [event_id: evt-sysmon-903]. External C2 communication confirmed at [event_id: evt-suricata-904]. Under internal security standard [policy_id: POL-002_privileged_execution], this behavior mandates immediate host isolation and user credential revocation.",
    timeline_nodes: [
      {
        event_id: 'evt-sysmon-901',
        timestamp: new Date(Date.now() - 25 * 60000).toISOString(),
        source: 'suricata',
        mitre_technique_id: 'T1110.003',
        action_summary: 'High-frequency RDP failed login attempts detected against dc-01 (Password Spray from 198.51.100.42)',
      },
      {
        event_id: 'evt-wazuh-902',
        timestamp: new Date(Date.now() - 18 * 60000).toISOString(),
        source: 'wazuh',
        mitre_technique_id: 'T1059.001',
        action_summary: 'PowerShell executed with -EncodedCommand JABjAGwAaQBlAG4AdAAgAD0AIABOAGUAdwAt...',
      },
      {
        event_id: 'evt-sysmon-903',
        timestamp: new Date(Date.now() - 10 * 60000).toISOString(),
        source: 'wazuh',
        mitre_technique_id: 'T1003.001',
        action_summary: 'Unauthorized process opened handle with PROCESS_ALL_ACCESS to lsass.exe (Mimikatz signature)',
      },
      {
        event_id: 'evt-suricata-904',
        timestamp: new Date(Date.now() - 4 * 60000).toISOString(),
        source: 'suricata',
        mitre_technique_id: 'T1071.001',
        action_summary: 'Cobalt Strike HTTPS C2 malleable profile signature matched outbound traffic to 198.51.100.42:443',
      },
    ],
    raw_event_ids: ['evt-sysmon-901', 'evt-wazuh-902', 'evt-sysmon-903', 'evt-suricata-904'],
    created_at: new Date(Date.now() - 30 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60000).toISOString(),
    playbook_actions: [
      {
        id: 'act-001',
        case_id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
        action_name: 'misp_ioc_enrichment',
        description: 'Query MISP threat intelligence database for indicator: 198.51.100.42',
        action_tier: 'LOW',
        target_asset: '198.51.100.42',
        parameters: { ioc_type: 'ip', ioc_value: '198.51.100.42' },
        status: 'AUTO_APPROVED',
        executed_at: new Date(Date.now() - 28 * 60000).toISOString(),
        execution_stdout: '[Worker MISP]: Matched sighting on MISP. Threat actor: TA505 / Cobalt Strike IP cluster.',
        created_at: new Date(Date.now() - 30 * 60000).toISOString(),
        updated_at: new Date(Date.now() - 28 * 60000).toISOString(),
      },
      {
        id: 'act-002',
        case_id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
        action_name: 'block_firewall_ip',
        description: 'Block external suspicious IP address 198.51.100.42 on perimeter firewall',
        action_tier: 'MEDIUM',
        target_asset: '198.51.100.42',
        parameters: { firewall_zone: 'WAN', ip: '198.51.100.42', duration_hours: 24 },
        status: 'PENDING_APPROVAL',
        created_at: new Date(Date.now() - 24 * 60000).toISOString(),
        updated_at: new Date(Date.now() - 24 * 60000).toISOString(),
      },
      {
        id: 'act-003',
        case_id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
        action_name: 'disable_user_account',
        description: 'Revoke all active M365/AD sessions and temporarily disable account: jdoe@corp.local',
        action_tier: 'HIGH',
        target_asset: 'jdoe@corp.local',
        parameters: { username: 'jdoe@corp.local', reason: 'LSASS credential theft' },
        status: 'PENDING_APPROVAL',
        created_at: new Date(Date.now() - 10 * 60000).toISOString(),
        updated_at: new Date(Date.now() - 10 * 60000).toISOString(),
      },
      {
        id: 'act-004',
        case_id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
        action_name: 'isolate_endpoint',
        description: 'Sever network access for endpoint dc-01.corp.local via Wazuh active response',
        action_tier: 'VERY_HIGH',
        target_asset: 'dc-01.corp.local',
        parameters: { agent_host: 'dc-01.corp.local', allow_soc_ip: '10.0.1.5' },
        status: 'PENDING_APPROVAL',
        created_at: new Date(Date.now() - 4 * 60000).toISOString(),
        updated_at: new Date(Date.now() - 4 * 60000).toISOString(),
      },
    ],
  },
  {
    id: '7b291410-fa1e-4509-90bc-9029a1b871c4',
    title: 'Suspicious Execution of cmd.exe on db-prod-01.corp.local',
    description: 'PostgreSQL daemon child process spawned interactive cmd.exe shell during backup cycle.',
    status: 'INVESTIGATING',
    severity: 'HIGH',
    risk_score: 74.2,
    risk_breakdown: {
      threat_likelihood: {
        score: 72.0,
        weight: 0.35,
        weighted_contribution: 25.2,
        explanation: 'Single abnormal parent-child process tree anomaly scored by behavioral model.',
      },
      asset_criticality: {
        score: 90.0,
        weight: 0.3,
        weighted_contribution: 27.0,
        explanation: "Asset 'db-prod-01.corp.local' (Production Database) classified as TIER_1_CRITICAL.",
      },
      impact: {
        score: 65.0,
        weight: 0.2,
        weighted_contribution: 13.0,
        explanation: 'Potential database command execution / SQL injection precursor.',
      },
      confidence: {
        score: 60.0,
        weight: 0.15,
        weighted_contribution: 9.0,
        explanation: 'Endpoint behavioral detection only; pending network confirmation.',
      },
    },
    entities: [
      { type: 'host_id', value: 'db-prod-01.corp.local' },
      { type: 'user', value: 'postgres' },
      { type: 'src_ip', value: '10.0.2.15' },
    ],
    mitre_techniques: ['T1059.003'],
    ai_summary:
      "Behavioral alert on host 'db-prod-01.corp.local'. The database service account executed an interactive shell [event_id: evt-db-001]. Policy [policy_id: POL-002_privileged_execution] requires investigation before taking corrective containment steps.",
    timeline_nodes: [
      {
        event_id: 'evt-db-001',
        timestamp: new Date(Date.now() - 45 * 60000).toISOString(),
        source: 'wazuh',
        mitre_technique_id: 'T1059.003',
        action_summary: 'cmd.exe spawned by postgres.exe (PID: 3812)',
      },
    ],
    raw_event_ids: ['evt-db-001'],
    created_at: new Date(Date.now() - 50 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 45 * 60000).toISOString(),
    playbook_actions: [
      {
        id: 'act-005',
        case_id: '7b291410-fa1e-4509-90bc-9029a1b871c4',
        action_name: 'query_db_query_logs',
        description: 'Collect active connections and slow query logs from db-prod-01',
        action_tier: 'LOW',
        target_asset: 'db-prod-01.corp.local',
        parameters: { action: 'collect_logs' },
        status: 'AUTO_APPROVED',
        executed_at: new Date(Date.now() - 44 * 60000).toISOString(),
        execution_stdout: '[Worker DB]: Collected 45 recent queries. No DROP or UNION commands detected.',
        created_at: new Date(Date.now() - 45 * 60000).toISOString(),
        updated_at: new Date(Date.now() - 44 * 60000).toISOString(),
      },
    ],
  },
];

export const INITIAL_MOCK_AUDIT: AuditLog[] = [
  {
    id: 'aud-001',
    case_id: '3d858687-2dd4-4d65-906b-dc837d7d5026',
    action_id: 'act-001',
    actor_id: 'system_worker',
    actor_role: 'system',
    action_tier: 'LOW',
    action_type: 'AUTO_APPROVE',
    target_asset: '198.51.100.42',
    state_before: 'DRAFTED',
    state_after: 'AUTO_APPROVED',
    mfa_claim_present: false,
    execution_stdout: '[System Worker]: Automatically dispatched MISP IoC enrichment per Clause POL-003-C2.',
    timestamp: new Date(Date.now() - 28 * 60000).toISOString(),
  },
];

export interface NormalizedEventInput {
  readonly raw_log_id: string;
  readonly timestamp: string;
  readonly source_type: string;
  readonly event_type: string;
  readonly severity: number;
  readonly host_id: string;
  readonly user?: string;
  readonly src_ip?: string;
  readonly dest_ip?: string;
  readonly dest_port?: number;
  readonly rule_id?: string;
  readonly mitre_technique_id?: string;
  readonly description: string;
}

export function createSimulatedTelemetryBatch(): NormalizedEventInput[] {
  const tag = Date.now().toString(36).slice(-4);
  const octet = (Date.now() % 200) + 20;
  const hostId = `ws-fin-${tag}.corp.local`;
  const user = `finance-${tag}@corp.local`;
  const attackerIp = `203.0.113.${octet}`;
  const now = Date.now();

  return [
    {
      raw_log_id: `evt-net-${tag}-1`,
      timestamp: new Date(now - 120000).toISOString(),
      source_type: 'suricata',
      event_type: 'c2_communication',
      severity: 8,
      host_id: hostId,
      user,
      src_ip: attackerIp,
      dest_ip: `10.0.3.${octet}`,
      dest_port: 443,
      rule_id: 'ET MALWARE Suspicious Payload Staging Download',
      mitre_technique_id: 'T1071.001',
      description: `Encrypted payload staging download observed from ${attackerIp} to ${hostId}`,
    },
    {
      raw_log_id: `evt-wazuh-${tag}-2`,
      timestamp: new Date(now - 60000).toISOString(),
      source_type: 'wazuh',
      event_type: 'process_creation',
      severity: 9,
      host_id: hostId,
      user,
      src_ip: attackerIp,
      rule_id: 'Wazuh-Sysmon-PowerShell-Encoded',
      mitre_technique_id: 'T1059.001',
      description: 'PowerShell executed obfuscated stage-2 loader from user AppData directory',
    },
    {
      raw_log_id: `evt-sysmon-${tag}-3`,
      timestamp: new Date(now).toISOString(),
      source_type: 'wazuh',
      event_type: 'ransomware',
      severity: 10,
      host_id: hostId,
      user,
      src_ip: attackerIp,
      rule_id: 'Wazuh-Ransomware-Shadow-Delete',
      mitre_technique_id: 'T1490',
      description: 'vssadmin.exe delete shadows /all /quiet executed with canary file modifications',
    },
  ];
}

export function createSimulatedCase(): IncidentCase {
  const nowIso = new Date().toISOString();
  const caseId = `case-${Date.now().toString(36)}`;
  return {
    id: caseId,
    title: 'Active Ransomware Precursor & Canary File Encryption on ws-fin-12',
    description: 'Mass file attribute modifications and volume shadow copy deletion attempt detected.',
    status: 'PENDING_APPROVAL',
    severity: 'CRITICAL',
    risk_score: 96.0,
    risk_breakdown: {
      threat_likelihood: {
        score: 98.0,
        weight: 0.35,
        weighted_contribution: 34.3,
        explanation: 'vssadmin delete shadows command matched high-confidence ransomware heuristic.',
      },
      asset_criticality: {
        score: 80.0,
        weight: 0.3,
        weighted_contribution: 24.0,
        explanation: "Asset 'ws-fin-12.corp.local' (Finance Workstation) classified as TIER_2_HIGH.",
      },
      impact: {
        score: 100.0,
        weight: 0.2,
        weighted_contribution: 20.0,
        explanation: 'Ransomware / Canary file encryption activity in progress.',
      },
      confidence: {
        score: 95.0,
        weight: 0.15,
        weighted_contribution: 14.3,
        explanation: 'Cross-validated by Sysmon process creation and File Integrity Monitoring.',
      },
    },
    entities: [
      { type: 'host_id', value: 'ws-fin-12.corp.local' },
      { type: 'user', value: 'cfo@corp.local' },
      { type: 'src_ip', value: '10.0.3.45' },
    ],
    mitre_techniques: ['T1490', 'T1486', 'T1059.003'],
    ai_summary:
      "Emergency forensic investigation on host 'ws-fin-12.corp.local'. Ransomware precursor detected at [event_id: evt-ransom-001]. Policy [policy_id: POL-003_incident_containment] commands immediate host quarantine upon human sign-off.",
    timeline_nodes: [
      {
        event_id: 'evt-ransom-001',
        timestamp: nowIso,
        source: 'wazuh',
        mitre_technique_id: 'T1490',
        action_summary: 'vssadmin.exe delete shadows /all /quiet executed by rogue macro payload',
      },
    ],
    raw_event_ids: ['evt-ransom-001'],
    created_at: nowIso,
    updated_at: nowIso,
    playbook_actions: [
      {
        id: `act-rb-${Date.now()}`,
        case_id: caseId,
        action_name: 'isolate_endpoint',
        description: 'Isolate finance workstation ws-fin-12 to prevent ransomware network spread',
        action_tier: 'VERY_HIGH',
        target_asset: 'ws-fin-12.corp.local',
        parameters: { host: 'ws-fin-12.corp.local' },
        status: 'PENDING_APPROVAL',
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
  };
}
