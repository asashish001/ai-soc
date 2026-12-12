# Policy: POL-003 Incident Response & Containment Gating Policy

## Policy Identification
* **Policy ID**: `POL-003`
* **Version**: `2.0`
* **Effective Date**: `2026-06-10`
* **Classification**: Internal Operational Standard

## Scope
Defines the authorization boundaries, human sign-off rules, and execution thresholds for automated and semi-automated security responses.

## Core Mandates
1. **Clause POL-003-C1 (Human Approval for Host Isolation)**: Automated network isolation of any endpoint or server (`VERY_HIGH` tier) must be gated by human-in-the-loop approval. An authorized operator with the `soc_approver` role must review the forensic case summary and authenticate via step-up MFA before isolation scripts execute.
2. **Clause POL-003-C2 (Safe Automated Triage)**: Non-disruptive response actions (`LOW` tier)—including querying external threat intelligence (MISP) for file hashes/IPs, performing reverse DNS lookups, and generating internal IT help-desk tickets—may execute automatically without prior human approval.
3. **Clause POL-003-C3 (Immutable Audit Retention)**: Every approval, rejection, or automated execution must be permanently recorded in an append-only audit ledger with cryptographic operator identity, timestamp, and target asset details.
