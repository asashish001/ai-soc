# 📄 Product Requirements Document (PRD): AI-SOC

## 📋 Document Control

| Metadata | Details |
| :--- | :--- |
| **Document Title** | **AI-SOC: AI-Powered Security Operations Center for Small Businesses** |
| **Version** | `v1.0.0` (MVP Release Baseline) |
| **Date** | October 23, 2026 |
| **Status** | **Approved for Engineering** |
| **Author(s)** | Principal Product Manager & Lead Solutions Architect |
| **Target Release** | Q1 MVP |

---

## 🎯 Executive Summary

Small businesses rely heavily on digital infrastructure but rarely have the budget or headcount for a dedicated 24/7 Security Operations Center (SOC). Typically, **one or two generalist IT administrators** manage networking, help-desk tickets, and security simultaneously. As a result, critical alerts are buried in noise across disconnected dashboards, incident response is improvised without playbooks, and organizations risk severe data exposure if they paste sensitive raw logs into public cloud AI tools for triage.

**AI-SOC** solves this by providing a **lightweight, privacy-preserving, AI-assisted security operations platform** designed to run on modest on-premise or private infrastructure. It unifies endpoint, network, and cloud telemetry via **Wazuh, Suricata, and OpenSearch**, correlates related alerts into single incidents using **FastAPI and Scikit-learn**, and performs automated forensic investigations using **locally hosted LLMs (Ollama/vLLM)** grounded in the company's own security policies via **FAISS Retrieval-Augmented Generation (RAG)**. Crucially, **AI-SOC** enforces **human-gated automation**: low-risk enrichment happens automatically, while high-risk containment actions (e.g., isolating a host or disabling an account) require explicit, MFA-verified human approval.

---

## 👥 User Personas

| Persona | Role & Background | Core Frustrations / Pain Points | Goals with AI-SOC |
| :--- | :--- | :--- | :--- |
| **Alex — The Overwhelmed IT Generalist** | **Sole IT Admin / SysAdmin** at a 75-person business. Manages Wi-Fi, laptops, M365, and security simultaneously. | Alert fatigue from hundreds of raw logs; lacks deep forensic training to stitch together multi-stage attacks; afraid of accidentally breaking production with automated scripts. | Receive **plain-language incident summaries**, an automated **forensic timeline**, and **1-click safe playbooks** that explain exactly what will happen before execution. |
| **Morgan — The vCISO / Compliance Auditor** | **Part-time Virtual CISO** or external auditor reviewing the business's security posture quarterly. | No clean post-incident records; undocumented ad-hoc responses; employees leaking PII/financial data into public LLMs during triage. | Enforce **100% local data residency**, ensure every AI claim cites raw log IDs, and maintain an **immutable audit trail** of who approved every response action. |
| **Taylor — The Small Business Owner / COO** | **Non-technical Executive** responsible for company risk, budget, and operational continuity. | Cannot afford a $150k+/yr analyst team or expensive enterprise MSSP retainers; worried about ransomware downtime. | Achieve **SOC-grade visibility and rapid containment** on affordable hardware without risking business disruption from rogue AI actions. |

---

## ⚙️ Core Features & Requirements

### Feature Overview & Workflow

```mermaid
sequenceDiagram
    autonumber
    participant Agent as Wazuh / Suricata
    participant SIEM as OpenSearch + Redis
    participant Engine as FastAPI Correlation & ML
    participant RAG as Local LLM (Ollama) + FAISS
    participant Admin as IT Admin (React UI)
    participant Worker as Playbook Worker

    Agent->>SIEM: Stream raw host & network telemetry
    SIEM->>Engine: Push normalized high-priority events
    Engine->>Engine: Correlate alerts & compute Explainable Risk Score
    Engine->>RAG: Request investigation with Event IDs & Asset Context
    RAG-->>Engine: Return grounded summary, MITRE mapping & cited timeline
    Engine->>Admin: Display Incident Case & recommended Playbook
    Note over Engine,Worker: Low-risk actions (Tier 1) run automatically
    Admin->>Engine: Approve High-Risk Action (MFA + RBAC verified)
    Engine->>Worker: Dispatch signed execution job
    Worker-->>Engine: Log execution output to Immutable Audit Trail
```

---

### Feature 1: Unified Log Ingestion & Smart Alert Correlation
Centralizes telemetry from endpoints (**Wazuh/Sysmon/osquery**), network sensors (**Suricata**), and identity/cloud services into **OpenSearch**, using **Redis Streams**, deterministic rules, and **Scikit-learn** (`Isolation Forest` / `Random Forest`) to group related alerts into a single actionable case.

| User Story ID | User Story | Acceptance Criteria (AC) | Priority |
| :--- | :--- | :--- | :--- |
| **US-1.1** | **As an** IT Generalist, **I want** logs from endpoints, firewalls, and identity providers normalized into one searchable store **so that** I don't have to pivot across five different dashboards. | 1. **Wazuh** and **Suricata** logs are ingested and indexed into **OpenSearch** within $\le 5\text{ seconds}$ of generation.<br>2. All ingested events map to a standardized schema (`timestamp`, `host_id`, `user`, `src_ip`, `event_type`, `raw_log_id`).<br>3. Events are queued reliably via **Redis Streams** with zero message loss under bursts of $1,000\text{ EPS}$ (Events Per Second). | **P0** |
| **US-1.2** | **As an** IT Generalist, **I want** related alerts automatically grouped into a single incident case **so that** I am not flooded with dozens of separate tickets for one attack. | 1. The **FastAPI** correlation service groups alerts sharing common entities (`user`, `host_id`, `src_ip`) within a configurable sliding time window (default: $30\text{ minutes}$).<br>2. **Scikit-learn** anomaly detectors score behavioral deviations and attach anomaly metadata to the correlated incident in **PostgreSQL**.<br>3. Duplicate alert noise is reduced by at least **70%** in standard attack simulation benchmarks. | **P0** |

---

### Feature 2: Privacy-Preserving, Evidence-Grounded AI Investigation (Local RAG)
Generates plain-language incident summaries, **MITRE ATT&CK** mappings, and forensic timelines using a locally hosted LLM (**Ollama/vLLM**) and a **FAISS** vector store containing company security policies, asset inventories, and response playbooks.

| User Story ID | User Story | Acceptance Criteria (AC) | Priority |
| :--- | :--- | :--- | :--- |
| **US-2.1** | **As a** vCISO, **I want** all AI alert triage and summarization to run on a local LLM **so that** sensitive customer records, financial logs, and internal emails never leave our network. | 1. Default inference routes strictly to the local **Ollama/vLLM** container endpoint (`LLM_PROVIDER_URL`).<br>2. Network egress rules on the AI container block outbound traffic to external commercial AI APIs by default.<br>3. Full incident synthesis completes in $\le 30\text{ seconds}$ on recommended GPU hardware ($\le 90\text{ seconds}$ on CPU fallback). | **P0** |
| **US-2.2** | **As an** IT Generalist, **I want** every AI investigation summary to cite the exact raw log IDs and internal company policy clauses it used **so that** I can verify the AI is not hallucinating. | 1. **Sentence Transformers** + **FAISS** retrieve top-$k$ relevant company policy chunks and asset criticality records prior to LLM prompting.<br>2. The **Pydantic** output schema enforces that every factual claim in the LLM response includes a valid `[event_id: <uuid>]` or `[policy_id: <id>]` citation.<br>3. Any LLM claim lacking a valid source citation in the correlated event set is flagged or stripped by the backend validator. | **P0** |
| **US-2.3** | **As an** IT Generalist, **I want** an automatically reconstructed chronological forensic timeline across users, devices, and network activity **so that** I don't spend hours piecing events together by hand. | 1. Each case view renders a chronological sequence of correlated events spanning endpoint (**Wazuh**) and network (**Suricata**) sources.<br>2. Each timeline node displays its mapped **MITRE ATT&CK** Tactic and Technique ID (e.g., `T1059 - Command and Scripting Interpreter`). | **P1** |

---

### Feature 3: Explainable Multi-Factor Risk Scoring
Breaks down every incident's priority score into transparent, inspectable components rather than presenting an opaque black-box number.

| User Story ID | User Story | Acceptance Criteria (AC) | Priority |
| :--- | :--- | :--- | :--- |
| **US-3.1** | **As an** IT Generalist, **I want** to see the exact breakdown behind an incident's risk score **so that** I understand why an alert was prioritized as Critical or High. | 1. The composite Risk Score ($R \in [0, 100]$) is calculated deterministically using weighted factors:<br>$$R = w_1(\text{Threat Likelihood}) + w_2(\text{Asset Criticality}) + w_3(\text{Impact}) + w_4(\text{Detection Confidence})$$<br>2. The **React** UI displays a visual breakdown (progress bars/radar) showing the exact numeric contribution of each of the 4 factors.<br>3. Users can hover over any factor to see the underlying trigger (e.g., *"Asset Criticality = 95/100 because host `srv-db-01` is tagged as Production Payroll DB"*). | **P0** |

---

### Feature 4: Human-Gated Tiered Response & Immutable Audit Logging
Automates low-risk enrichment and ticketing immediately while strictly gating disruptive containment actions behind **Keycloak RBAC + MFA** human approval.

| User Story ID | User Story | Acceptance Criteria (AC) | Priority |
| :--- | :--- | :--- | :--- |
| **US-4.1** | **As an** IT Generalist, **I want** response actions categorized by risk tier **so that** safe enrichment runs automatically while dangerous containment actions wait for my explicit sign-off. | 1. Every playbook action is assigned a strict risk tier: `LOW` (IoC lookup via **MISP**, ticket creation), `MEDIUM` (block external IP on firewall), `HIGH` (disable user account), or `VERY_HIGH` (isolate host / wipe data).<br>2. Only `LOW` tier actions execute automatically upon case creation.<br>3. `MEDIUM`, `HIGH`, and `VERY_HIGH` actions enter a `PENDING_APPROVAL` state in **PostgreSQL** and cannot execute without a signed approval token. | **P0** |
| **US-4.2** | **As a** vCISO, **I want** every human approval or rejection logged in an immutable audit trail with user identity and timestamp **so that** we have a clean forensic record for compliance and post-mortems. | 1. Approving a gated action in the **React** dashboard requires an active **Keycloak** session with the `soc_approver` role and valid **MFA** claim.<br>2. Every state transition (`DRAFTED` $\rightarrow$ `APPROVED`/`REJECTED` $\rightarrow$ `EXECUTED`/`FAILED`) writes an append-only record to the `audit_logs` table in **PostgreSQL** (`actor_id`, `action_tier`, `target_asset`, `timestamp`, `execution_stdout`).<br>3. The database user for the application has `INSERT` and `SELECT` privileges only on `audit_logs` (no `UPDATE` or `DELETE`). | **P0** |

---

## 🚫 Out of Scope (MVP v1.0)

To ensure a focused, stable, and low-resource MVP deployment for small businesses, the following items are explicitly **out of scope** for `v1.0`:

1. **Autonomous High-Risk Remediation**: Unattended AI execution of account lockouts, host isolation, or file deletion without human approval is strictly prohibited.
2. **External Commercial LLM Dependencies**: Native connectors to OpenAI, Anthropic, or Google Cloud APIs are excluded from the default MVP build to guarantee zero accidental data leakage.
3. **Full Network Packet Capture (PCAP) & Zeek Integration**: Deep packet storage and **Zeek** metadata analysis are deferred to **Phase 2** to keep disk and RAM requirements low (**Suricata** covers MVP network detection).
4. **Multi-Tenant MSSP Portal**: The MVP is architected for **single-tenant small business deployment**; multi-organization tenant isolation for Managed Security Service Providers is deferred to a future release.
5. **Automated Vulnerability Patching**: **AI-SOC** detects and contains active threats; it does not manage OS patch deployment or software updates.

---

## 📈 Success Metrics & KPIs

The success of the **AI-SOC** MVP will be measured against the following operational and product benchmarks:

| Metric Category | Key Performance Indicator (KPI) | Target Benchmark | Measurement Method |
| :--- | :--- | :--- | :--- |
| **Operational Speed** | **Mean Time to Investigate (MTTI)** | **$\le 3\text{ minutes}$** from raw alert ingestion to complete AI forensic timeline & playbook draft | Automated timestamp delta between first correlated event in **OpenSearch** and case ready state in **PostgreSQL**. |
| **Noise Reduction** | **Alert Compression Ratio** | **$\ge 75\%$ reduction** in actionable tickets compared to raw SIEM alerts | Ratio of raw **Wazuh/Suricata** alerts ingested vs. correlated incident cases created. |
| **AI Reliability** | **Evidence Citation Accuracy** | **$100\%$ of AI summary claims** backed by valid raw event or policy IDs (Zero ungrounded claims) | Automated **Pydantic** citation validator pass rate + analyst thumbs-up/down feedback in UI. |
| **Data Privacy** | **External AI Data Egress** | **$0\text{ Bytes}$** of raw logs or case data transmitted to external cloud LLM providers | Container network egress monitoring via **Prometheus** node/cadvisor metrics. |
| **Safety & Governance** | **Unauthorized High-Risk Executions** | **$0$ unapproved executions** of `MEDIUM`, `HIGH`, or `VERY_HIGH` tier actions | Verification of `audit_logs` cryptographic approval signatures against executed worker jobs. |
| **Resource Efficiency** | **Hardware Footprint Compliance** | Stable operation within **$\le 32\text{ GB RAM}$** under baseline small-business load ($\le 150\text{ endpoints}$) | **Prometheus + Grafana** container memory and CPU utilization dashboards over a 7-day soak test. |