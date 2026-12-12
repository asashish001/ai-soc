/**
 * Strict TypeScript types for AI-SOC frontend mirroring backend Pydantic schemas.
 */

export type SeverityTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ActionTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
export type IncidentStatus = 'NEW' | 'CORRELATING' | 'INVESTIGATING' | 'PENDING_APPROVAL' | 'RESOLVED' | 'CLOSED' | 'FALSE_POSITIVE';
export type ActionStatus = 'DRAFTED' | 'PENDING_APPROVAL' | 'AUTO_APPROVED' | 'HUMAN_APPROVED' | 'REJECTED' | 'EXECUTING' | 'EXECUTED' | 'FAILED' | 'ROLLED_BACK';

export interface RiskFactorDetail {
  readonly score: number;
  readonly weight: number;
  readonly weighted_contribution: number;
  readonly explanation: string;
}

export interface RiskBreakdown {
  readonly threat_likelihood: RiskFactorDetail;
  readonly asset_criticality: RiskFactorDetail;
  readonly impact: RiskFactorDetail;
  readonly confidence: RiskFactorDetail;
}

export interface EntityPointer {
  readonly type: string;
  readonly value: string;
}

export interface ForensicTimelineNode {
  readonly event_id: string;
  readonly timestamp: string;
  readonly source: string;
  readonly mitre_technique_id?: string;
  readonly action_summary: string;
}

export interface PlaybookAction {
  readonly id: string;
  readonly case_id: string;
  readonly action_name: string;
  readonly description: string;
  readonly action_tier: ActionTier;
  readonly target_asset: string;
  readonly parameters: Record<string, unknown>;
  readonly status: ActionStatus;
  readonly approver_id?: string | null;
  readonly approval_signature?: string | null;
  readonly mfa_verified_at?: string | null;
  readonly executed_at?: string | null;
  readonly execution_stdout?: string | null;
  readonly execution_stderr?: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface IncidentCase {
  readonly id: string;
  readonly title: string;
  readonly description?: string | null;
  readonly status: IncidentStatus;
  readonly severity: SeverityTier;
  readonly risk_score: number;
  readonly risk_breakdown: RiskBreakdown;
  readonly entities: readonly EntityPointer[];
  readonly mitre_techniques: readonly string[];
  readonly ai_summary?: string | null;
  readonly timeline_nodes: readonly ForensicTimelineNode[];
  readonly raw_event_ids: readonly string[];
  readonly created_at: string;
  readonly updated_at: string;
  readonly playbook_actions: readonly PlaybookAction[];
}

export interface AuditLog {
  readonly id: string;
  readonly case_id?: string | null;
  readonly action_id?: string | null;
  readonly actor_id: string;
  readonly actor_role: string;
  readonly action_tier: string;
  readonly action_type: string;
  readonly target_asset: string;
  readonly state_before: string;
  readonly state_after: string;
  readonly mfa_claim_present: boolean;
  readonly mfa_verified_at?: string | null;
  readonly execution_stdout?: string | null;
  readonly execution_stderr?: string | null;
  readonly timestamp: string;
}

export interface SystemHealth {
  readonly status: string;
  readonly version: string;
  readonly environment: string;
  readonly components: {
    readonly postgres: string;
    readonly rag_policies: string;
    readonly ollama_enclave: string;
    readonly policies_count: number;
  };
}
