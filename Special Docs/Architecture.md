# 🏛️ System Architecture (`ARCHITECTURE.md`): AI-SOC

## 🌐 High-Level System Architecture

**AI-SOC** is architected as a modular, privacy-preserving security operations platform optimized for single-node or modest on-premise hardware deployments (`Docker Compose` on **Ubuntu Server**). The architecture strictly separates **high-throughput telemetry ingestion**, **asynchronous correlation and local AI investigation**, and **human-gated containment execution**.

To guarantee **zero external data leakage**, the local AI inference engine (**Ollama / vLLM**) and vector store (**FAISS**) operate within an isolated internal Docker bridge network with outbound internet egress blocked at the container firewall level.

```mermaid
flowchart TB
    subgraph Edge["1. Telemetry & Collection Layer"]
        EP[Endpoints: Wazuh Agents / Sysmon / osquery]
        NET[Network Sensor: Suricata IDS]
        CLD[Cloud & Identity Logs: M365 / Firewall Syslog]
    end

    subgraph SIEM["2. SIEM & Event Streaming Layer"]
        WM[Wazuh Manager & Rules Engine]
        OS[(OpenSearch Cluster: Normalized Event Store)]
        RS[[Redis Streams: Event & Job Bus]]
    end

    subgraph Core["3. Correlation, Scoring & Case Core"]
        API[FastAPI Backend & REST API]
        COR[Correlation & Explainable Risk Engine]
        ML[Scikit-learn: Isolation Forest / Random Forest]
        PG[(PostgreSQL: Cases, Playbooks & Immutable Audit)]
        MISP[MISP Threat Intel Connector]
    end

    subgraph Airgap["4. Air-Gapped Local AI & RAG Enclave"]
        RAG[RAG Orchestrator & Citation Validator]
        FAISS[(FAISS Vector Index + Sentence Transformers)]
        LLM[Local LLM Server: Ollama / vLLM]
    end

    subgraph Presentation["5. Access, UI & Human-Gated Automation"]
        KC[Keycloak IAM: RBAC + MFA]
        UI[React + TypeScript Analyst Workbench]
        WRK[Python / Shuffle Playbook Workers]
        MON[Prometheus + Grafana Observability]
    end

    EP & CLD --> WM
    NET --> OS
    WM --> OS
    OS --> RS
    RS <--> COR
    COR <--> ML
    COR <--> MISP
    COR <--> PG
    COR <--> RAG
    RAG <--> FAISS
    RAG <--> LLM
    UI <--> KC
    UI <--> API
    API <--> PG
    API <--> RS
    RS --> WRK
    WRK --> PG
    MON -.->|Scrapes Metrics| Core & SIEM & Airgap
```

---

## 🧩 Component Responsibilities

The platform is divided into specialized microservices and data stores, ordered according to our foundational build dependencies:

| Component | Technology | Primary Responsibilities | Scaling & Failure Isolation |
| :--- | :--- | :--- | :--- |
| **Endpoint & Network Collectors** | **Wazuh Agents**, **Sysmon**, **osquery**, **Suricata** | Capture host process creation, file integrity changes, authentication events, and network intrusion signatures (`EVE JSON`). | Lightweight agents buffer locally on endpoints if the **Wazuh Manager** is temporarily unreachable. |
| **SIEM & Search Index** | **Wazuh Manager** + **OpenSearch** | Normalize heterogeneous logs into a unified schema, evaluate baseline deterministic detection rules, and provide full-text indexing. | Single-node or 2-node local cluster with index lifecycle management (ILM) rotating hot logs after 30 days. |
| **Asynchronous Event Bus** | **Redis Streams** | Decouple high-velocity SIEM alert bursts from slower ML anomaly scoring, LLM inference, and playbook worker execution. | Uses consumer groups (`cg-correlator`, `cg-rag`, `cg-workers`) with Dead-Letter Queue (`DLQ`) retry semantics. |
| **Correlation & Risk Service** | **Python 3.11**, **FastAPI**, **Pydantic**, **Scikit-learn** | Group related alerts across sliding time windows, run `Isolation Forest` / `Random Forest` behavioral models, and compute the 4-factor **Explainable Risk Score**. | Stateless **FastAPI** workers; CPU-bound ML scoring runs in separate worker processes to keep API latency $< 50\text{ ms}$. |
| **Local AI & RAG Engine** | **Ollama** / **vLLM**, **Sentence Transformers**, **FAISS** | Retrieve internal security policies and asset inventories via vector search, construct chronological forensic timelines, map **MITRE ATT&CK** techniques, and enforce strict citation schemas. | Runs on local GPU (or quantized CPU fallback). Bounded by a strict concurrency semaphore (`max_concurrent_investigations = 2`) to prevent OOM. |
| **Transactional & Audit Store** | **PostgreSQL 16** | Store correlated incident cases, asset criticality registries, playbook states, and the append-only `audit_logs` ledger. | Daily automated `pg_dump` backups; strict DB role separation prevents `UPDATE`/`DELETE` on audit records. |
| **Identity & Access Manager** | **Keycloak** | Enforce OIDC authentication, Role-Based Access Control (`soc_viewer`, `soc_analyst`, `soc_approver`), and step-up **MFA** verification for high-risk approvals. | Validates JWT signatures at the **FastAPI** dependency injection layer before any state-mutating request. |
| **Playbook Automation Workers** | **Python Workers** / **Shuffle** | Execute `LOW` risk enrichment automatically (e.g., **MISP** IoC lookups) and execute `MEDIUM`/`HIGH`/`VERY_HIGH` containment actions **only** after verifying a signed human approval token. | Idempotent job execution with strict command timeouts and full `stdout`/`stderr` capture into `audit_logs`. |
| **Analyst Workbench & Observability** | **React + TypeScript**, **Prometheus**, **Grafana** | Render incident timelines, explainable risk breakdowns, and 1-click MFA approval modals; monitor host RAM, GPU VRAM, and queue lag. | Served via **Nginx** reverse proxy with TLS 1.3 termination. |

---

## 🔄 Data Flow Diagrams

### 1. Telemetry Ingestion, Correlation & Evidence-Grounded RAG Flow

This flow illustrates how raw endpoint and network logs are transformed into a cited, hallucination-free forensic investigation without leaving the local environment:

```mermaid
sequenceDiagram
    autonumber
    participant Src as Wazuh / Suricata
    participant OS as OpenSearch
    participant Redis as Redis Streams
    participant Corr as FastAPI Correlator & ML
    participant FAISS as FAISS Vector Store
    participant LLM as Local Ollama / vLLM
    participant PG as PostgreSQL

    Src->>OS: Ingest & normalize raw log (assign raw_log_id)
    OS->>Redis: Publish high/medium severity event to stream:alerts
    Redis->>Corr: Consume event via consumer group (cg-correlator)
    Corr->>Corr: Entity resolution (host_id, user, src_ip) within 30m window
    Corr->>Corr: Run IsolationForest & compute 4-Factor Risk Score (R)
    Corr->>FAISS: Query top-k company policies & asset criticality metadata
    FAISS-->>Corr: Return grounded policy chunks ([policy_id])
    Corr->>LLM: Prompt with correlated raw_log_ids + policy chunks
    LLM-->>Corr: Return structured JSON (Summary, Timeline, MITRE, Citations)
    Corr->>Corr: Pydantic Validator verifies every [event_id] & [policy_id] exists
    alt Citation Validation Passes
        Corr->>PG: Persist Incident Case, Risk Breakdown & Cited Timeline
    else Hallucinated / Missing Citation Detected
        Corr->>Corr: Strip unverified claim & flag for retry / raw-log fallback
        Corr->>PG: Persist verified subset with warning flag
    end
```

### 2. Human-Gated Tiered Response & Immutable Audit Flow

This flow demonstrates how **AI-SOC** enforces safety across its four risk tiers (`LOW`, `MEDIUM`, `HIGH`, `VERY_HIGH`), ensuring disruptive actions require cryptographic human sign-off:

```mermaid
sequenceDiagram
    autonumber
    participant Engine as FastAPI Case Engine
    participant PG as PostgreSQL (Cases & Audit)
    participant Redis as Redis Streams (stream:playbooks)
    participant UI as React Analyst UI
    participant KC as Keycloak (RBAC + MFA)
    participant Worker as Playbook Worker

    Engine->>Engine: Draft recommended Playbook Actions for Incident
    alt Action Tier == LOW (e.g., MISP IoC Enrichment / Ticketing)
        Engine->>PG: Insert audit_logs (State: AUTO_APPROVED, Tier: LOW)
        Engine->>Redis: Enqueue job to stream:playbooks
        Redis->>Worker: Execute safe enrichment script
        Worker->>PG: Append execution output to audit_logs (State: EXECUTED)
    else Action Tier in [MEDIUM, HIGH, VERY_HIGH] (e.g., Isolate Host / Lock Account)
        Engine->>PG: Save Playbook Action as PENDING_APPROVAL
        UI->>PG: Poll / SSE fetch pending approval actions
        UI->>KC: Analyst clicks "Approve" -> Prompt Step-Up MFA
        KC-->>UI: Return short-lived JWT with soc_approver role + MFA claim
        UI->>Engine: POST /api/v1/playbooks/{id}/approve (Bearer MFA-JWT)
        Engine->>Engine: Verify JWT signature, role == soc_approver, and MFA timestamp
        Engine->>PG: Append signed record to audit_logs (State: HUMAN_APPROVED)
        Engine->>Redis: Dispatch signed job payload to stream:playbooks
        Redis->>Worker: Verify approval signature in PG before running command
        Worker->>Worker: Execute host isolation / firewall block via Wazuh Active Response / API
        Worker->>PG: Append final stdout/stderr to audit_logs (State: EXECUTED)
    end
```

---

## 💾 Caching, Vector & Database Strategies

Because **AI-SOC** is designed to run on modest small-business hardware (32 GB–64 GB RAM), storage engines are strictly partitioned by workload access patterns:

### 1. Storage Engine Matrix

| Data Domain | Storage Engine | Retention & Lifecycle Strategy | Indexing & Optimization |
| :--- | :--- | :--- | :--- |
| **Raw & Normalized Telemetry** | **OpenSearch** | **Hot Tier**: 14 days full-text searchable.<br>**Warm/Snapshot Tier**: 90 days compressed local disk archive. | Time-series daily indices (`wazuh-alerts-YYYY.MM.DD`) with inverted indices on `host_id`, `user.name`, `src_ip`, and `mitre.id`. |
| **Cases, Playbooks & Audit Trail** | **PostgreSQL 16** | **Active Cases**: 1 year online.<br>**Immutable Audit Logs**: 3+ years online (`audit_logs` partitioned by quarter). | B-Tree indices on `case_status`, `risk_score DESC`, and `created_at`; GIN index on JSONB `risk_breakdown` and `timeline_nodes`. |
| **Policies, Playbooks & Asset Context** | **FAISS** (`IndexFlatIP` / `IndexIVFFlat`) | Re-indexed incrementally whenever Markdown/YAML files in `/data/policies/` are updated. | Uses `all-MiniLM-L6-v2` ($384$-dimensional dense embeddings) normalized for fast cosine similarity search in $< 10\text{ ms}$ on CPU. |
| **Event Queue & Ephemeral Cache** | **Redis 7.2** | **Streams**: Trimmed via `MAXLEN ~ 100000`.<br>**Cache Keys**: TTL-bound ($15\text{m}$ to $24\text{h}$). | AOF (`appendfsync everysec`) enabled so queued alerts and pending worker jobs survive container restarts. |

---

### 2. Multi-Layer Caching Strategy (Redis)

To prevent redundant queries against **OpenSearch**, **MISP**, and the **Local LLM**, **AI-SOC** implements three targeted caching patterns in **Redis**:

1. **Threat Intelligence IoC Cache (`cache:misp:ioc:{sha256_or_ip}`)**:
   * **Pattern**: Read-through cache with a **$6\text{-hour}$ TTL**.
   * **Purpose**: Prevents hammering the **MISP** API or external feeds when the same external IP or file hash appears across hundreds of correlated firewall or endpoint logs.
2. **Asset Criticality & Identity Lookup Cache (`cache:asset:{host_id}`)**:
   * **Pattern**: Write-through cache invalidated on asset registry updates (**$24\text{-hour}$ TTL**).
   * **Purpose**: Allows the **FastAPI** Risk Scoring Engine to compute the composite Risk Score:
     $$R = w_1(\text{Threat Likelihood}) + w_2(\text{Asset Criticality}) + w_3(\text{Impact}) + w_4(\text{Detection Confidence})$$
     in sub-millisecond memory lookups without querying **PostgreSQL** on every incoming alert.
3. **Semantic RAG & Prompt Deduplication Cache (`cache:rag:fingerprint:{hash}`)**:
   * **Pattern**: Content-addressable cache keyed by the sorted hash of `(rule_ids, mitre_techniques, asset_tier)` with a **$30\text{-minute}$ TTL**.
   * **Purpose**: Protects the local **Ollama/vLLM** GPU/CPU queue during alert storms by reusing policy retrieval chunks for identical attack patterns while still binding exact `raw_log_id` citations per case.

---

### 3. Database Security & Immutability Controls

To satisfy compliance and post-incident forensic integrity requirements:
* **Append-Only Audit Enforcement**: A PostgreSQL database trigger (`prevent_audit_modification()`) and strict RBAC privilege revocation (`REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM aisoc_app_user;`) guarantee that once a human approval or playbook execution is recorded, neither the application nor a compromised worker can alter or erase the historical log.