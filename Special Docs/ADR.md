# 📐 Architecture Decision Records (`ADR.md`): AI-SOC

This document tracks the core architectural decisions for the **AI-SOC** platform using the standard **Michael Nygard ADR format**. Each record captures the context, chosen solution, and engineering trade-offs behind our privacy-preserving, human-gated security operations design.

## 🗺️ Architectural Decision Index

| ADR ID | Title | Date | Status | Core Component Impacted |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | **Air-Gapped Local LLM Inference via Ollama/vLLM over Commercial Cloud APIs** | 2026-10-24 | **Accepted** | AI Inference Layer (`Ollama` / `vLLM`) |
| **ADR-002** | **Evidence-Grounded RAG with Strict Pydantic Citation Enforcement** | 2026-10-24 | **Accepted** | RAG Orchestrator (`FAISS` + `Pydantic v2`) |
| **ADR-003** | **Human-Gated Tiered Playbook Execution & Append-Only Audit Ledger** | 2026-10-24 | **Accepted** | Automation Engine (`Keycloak` + `PostgreSQL`) |
| **ADR-004** | **Dual-Storage Architecture: OpenSearch for Telemetry & PostgreSQL for Case State** | 2026-10-24 | **Accepted** | Data Layer (`OpenSearch` + `PostgreSQL` + `Redis`) |

---

## ADR-001: Air-Gapped Local LLM Inference via Ollama/vLLM over Commercial Cloud APIs

* **Date**: 2026-10-24
* **Status**: **Accepted**

### Context
Small businesses investigating security incidents must analyze raw endpoint logs (**Wazuh**, **Sysmon**), network flows (**Suricata**), authentication events, and email headers. These logs routinely contain sensitive **Personally Identifiable Information (PII)**, **financial records**, **internal IP topologies**, and **cleartext credentials** accidentally typed into command lines. Forwarding raw telemetry to third-party commercial AI providers (e.g., OpenAI, Anthropic, or Google Cloud APIs) creates a severe data exposure and compliance liability. However, small businesses also cannot afford enterprise-grade dedicated GPU clusters.

### Decision
We will run **all AI investigation and summarization workloads locally** on customer-controlled infrastructure using **Ollama** (default for single-GPU or CPU-fallback deployments) or **vLLM** (for higher-throughput GPU deployments), serving quantized open-weights models (default: `llama3.1:8b-instruct-q4_K_M`).
1. The AI inference container (`ai-soc-ollama`) will be placed on an **isolated internal Docker bridge network** with outbound internet egress blocked after initial model weight provisioning.
2. No external cloud LLM SDKs (`openai`, `anthropic`) will be included in the backend dependencies.
3. Concurrency will be bounded via an asynchronous semaphore (`max_concurrent_investigations = 2`) in **FastAPI** to prevent Out-Of-Memory (OOM) crashes on 32 GB RAM hosts.

### Consequences
* **Positive**:
  * **100% Data Residency & Privacy**: Zero bytes of sensitive logs or company policies ever leave the business's environment.
  * **Predictable Zero-Token Cost**: Eliminates variable per-token API billing during high-volume alert storms or DDoS events.
  * **Offline Resilience**: Incident triage continues functioning even if external internet connectivity is severed during containment.
* **Negative / Trade-offs**:
  * **Hardware Baseline Requirement**: Requires a host with at least **32 GB RAM** and strongly benefits from an **NVIDIA GPU with $\ge 12\text{ GB VRAM}$** for sub-30-second investigation latency.
  * **Smaller Context Window & Reasoning Ceiling**: An 8B quantized model requires highly structured prompting and strict schema validation compared to frontier 70B+ cloud models.

---

## ADR-002: Evidence-Grounded RAG with Strict Pydantic Citation Enforcement

* **Date**: 2026-10-24
* **Status**: **Accepted**

### Context
Generic LLMs are prone to hallucinating security policies, inventing non-existent log events, or providing vague advice disconnected from a business's actual environment. In a Security Operations Center, an ungrounded claim (e.g., *"The user was authorized to run this PowerShell script"* or citing a fabricated IP address) can cause an overwhelmed IT generalist to misjudge a critical ransomware precursor.

### Decision
We will implement **Evidence-Grounded Retrieval-Augmented Generation (RAG)** backed by **Sentence Transformers**, a local **FAISS** vector index, and a **deterministic Pydantic v2 post-validation pipeline**:

```mermaid
flowchart LR
    A[Correlated Event Bundle + Raw Log IDs] --> C[FastAPI RAG Prompt Builder]
    B[(FAISS Index: Company Policies & Asset Inventory)] --> C
    C --> D[Local Ollama / vLLM]
    D -->|Structured JSON Output| E{Pydantic Citation Validator}
    E -->|All event_id & policy_id exist| F[(Persist Verified Investigation to PostgreSQL)]
    E -->|Unverified / Hallucinated ID| G[Strip Claim & Flag Warning]
    G --> F
```

1. Before prompting the local LLM, the backend retrieves the top-$k$ relevant internal security policy clauses (`[policy_id]`) and asset criticality records from **FAISS**.
2. The LLM is constrained via JSON schema enforcement to attach an explicit source citation (`[event_id: <uuid>]` or `[policy_id: <id>]`) to **every factual claim** and timeline node.
3. A **Pydantic `@model_validator`** cross-checks every cited `event_id` and `policy_id` against the exact input context bundle. Any claim referencing a non-existent ID is automatically stripped or flagged before reaching the **React** UI.

### Consequences
* **Positive**:
  * **Zero Unverified Claims**: Analysts can click any statement in the AI summary to inspect the exact underlying **OpenSearch** raw log or company policy clause.
  * **Environment-Specific Triage**: The AI evaluates activity against the business's real rules (e.g., custom maintenance windows, specific admin accounts) rather than generic internet knowledge.
* **Negative / Trade-offs**:
  * **Validation Overhead & Retry Latency**: If the local 8B model formats a citation incorrectly, the validation failure triggers a single structured retry or strips the uncited sentence, adding $2\text{--}8\text{ seconds}$ to case generation.
  * **Policy Index Maintenance**: Requires a lightweight startup/webhook job (`seed_rag_index.py`) to re-embed Markdown/YAML company policies into **FAISS** whenever an admin updates them.

---

## ADR-003: Human-Gated Tiered Playbook Execution & Append-Only Audit Ledger

* **Date**: 2026-10-24
* **Status**: **Accepted**

### Context
Small businesses typically rely on a single generalist IT admin rather than a dedicated security team. Fully autonomous SOAR (Security Orchestration, Automation, and Response) tools that automatically disable accounts or isolate servers based on AI or heuristic triggers risk severe self-inflicted downtime (e.g., locking out the CEO or taking down the primary payroll database on a false positive). Conversely, purely manual response is too slow and leaves no structured audit record for compliance.

### Decision
We will implement a **4-Tier Risk-Gated Automation Model** enforced by **Keycloak RBAC + Step-Up MFA** and recorded in an **append-only PostgreSQL audit ledger**:

| Risk Tier | Example Playbook Actions | Execution Mode | Required Authorization |
| :--- | :--- | :--- | :--- |
| **`LOW`** | **MISP** IoC enrichment, GeoIP lookup, ticket creation | **Fully Automated** | System Worker Account (`AUTO_APPROVED`) |
| **`MEDIUM`** | Block external malicious IP on perimeter firewall | **Human-Gated** | **Keycloak** `soc_approver` Role + Valid **MFA** JWT |
| **`HIGH`** | Disable Active Directory / M365 user account, revoke sessions | **Human-Gated** | **Keycloak** `soc_approver` Role + Valid **MFA** JWT |
| **`VERY_HIGH`** | Isolate endpoint via **Wazuh** active response, quarantine files | **Human-Gated** | **Keycloak** `soc_approver` Role + Fresh Step-Up **MFA** ($\le 5\text{ min}$) |

1. Any playbook action above `LOW` enters the `PENDING_APPROVAL` state in **PostgreSQL** and cannot be dispatched to **Redis Streams** (`stream:playbooks`) without a cryptographically verified **Keycloak** approval token.
2. Every state transition (`DRAFTED` $\rightarrow$ `PENDING_APPROVAL` $\rightarrow$ `APPROVED`/`REJECTED` $\rightarrow$ `EXECUTED`/`FAILED`) is written to the `audit_logs` table.
3. At the PostgreSQL permission level, the application database role (`soc_app_user`) is granted **only `INSERT` and `SELECT`** privileges on `audit_logs` (`REVOKE UPDATE, DELETE ON audit_logs FROM soc_app_user`).

### Consequences
* **Positive**:
  * **Safe Automation for Generalists**: Eliminates the fear of rogue AI actions breaking production infrastructure while still automating tedious `LOW`-risk triage and drafting exact 1-click containment commands.
  * **Compliance-Ready Forensics**: Provides vCISOs and cyber-insurance auditors with a tamper-evident record of *who* approved *what* action, *when*, and the exact execution `stdout`/`stderr`.
* **Negative / Trade-offs**:
  * **Human-in-the-Loop Latency for Containment**: High-risk containment waits for the IT admin to review the mobile/web notification and complete step-up MFA rather than executing in milliseconds at 3:00 AM.

---

## ADR-004: Dual-Storage Architecture: OpenSearch for Telemetry & PostgreSQL for Case State

* **Date**: 2026-10-24
* **Status**: **Accepted**

### Context
**AI-SOC** handles two fundamentally different data workloads:
1. **High-Velocity Append-Heavy Telemetry**: Raw logs from **Wazuh**, **Sysmon**, **osquery**, and **Suricata** requiring full-text search, inverted indexing, and time-series aggregation at bursts up to $1,000\text{ EPS}$.
2. **Relational Transactional State**: Correlated incident cases, explainable 4-factor risk scores:
$$R = w_1(\text{Threat Likelihood}) + w_2(\text{Asset Criticality}) + w_3(\text{Impact}) + w_4(\text{Detection Confidence})$$
asset criticality inventories, playbook approval state machines, and ACID-compliant immutable audit logs.

Storing transactional case state and approval locks inside **OpenSearch** leads to optimistic concurrency conflicts and lacks relational referential integrity. Conversely, storing millions of raw JSON endpoint logs inside **PostgreSQL** degrades transactional performance on modest hardware.

### Decision
We will adopt a **Dual-Storage Architecture** decoupled by **Redis Streams**:
1. **OpenSearch** (paired with **Wazuh Manager**) acts strictly as the **hot telemetry and SIEM event store** with a 30-day Index Lifecycle Management (ILM) retention policy.
2. **Redis Streams** acts as the durable, asynchronous message bus buffering normalized high/medium-severity events between **OpenSearch**, the **FastAPI** correlation/ML engine, and playbook workers.
3. **PostgreSQL 16** acts as the **System of Record** for all structured incident cases, risk score breakdowns, playbook execution states, and the immutable `audit_logs` table, referencing raw telemetry in **OpenSearch** via immutable `raw_log_id` pointers.

### Consequences
* **Positive**:
  * **ACID Guarantees for Approvals & Audits**: Relational foreign keys and row-level locking in **PostgreSQL** guarantee that a playbook action can never be double-executed or approved without an audit record.
  * **Independent Retention Scaling**: Raw noisy logs in **OpenSearch** can roll over every 30 days to conserve disk space on small-business servers, while compact incident cases and audit trails in **PostgreSQL** are retained for **1–7 years**.
* **Negative / Trade-offs**:
  * **Operational Memory Overhead**: Running both **OpenSearch** (JVM heap) and **PostgreSQL** on a single host requires explicit Docker memory limits (`OPENSEARCH_JAVA_OPTS="-Xms4g -Xmx4g"`) to leave sufficient headroom for **Ollama** and **FastAPI**.