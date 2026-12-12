# 🗺️ Product & Architecture Roadmap (`ROADMAP.md`): AI-SOC

## 🎯 Strategic Vision

**AI-SOC** is built on a single foundational premise: **small businesses deserve SOC-grade threat investigation and controlled containment without an enterprise budget or third-party data exposure**. 

Our product trajectory follows a disciplined **foundation-first build order**—starting with rock-solid telemetry normalization (**Wazuh + OpenSearch**) and explainable risk scoring (**FastAPI + Scikit-learn**), layering on **air-gapped local AI investigation** (**Ollama/vLLM + FAISS RAG**), and expanding into deep network metadata (**Zeek**), low-code automation (**Shuffle/n8n**), and optional multi-branch management while keeping hardware requirements modest and affordable.

---

## 📅 Visual Execution Timeline (2026–2027)

```mermaid
gantt
    title AI-SOC Strategic Product Roadmap (2026 - 2027)
    dateFormat  YYYY-MM-DD
    axisFormat  %b %Y

    section Q3 2026: Foundation & Beta
    Wazuh + Suricata + OpenSearch Pipeline       :done,    q3_1, 2026-07-01, 2026-08-15
    FastAPI Correlator & 4-Factor Risk Engine    :done,    q3_2, 2026-08-01, 2026-09-10
    Local Ollama + FAISS Policy RAG Engine       :done,    q3_3, 2026-08-25, 2026-09-25

    section Q4 2026: Production MVP (v1.0)
    Keycloak RBAC + Step-Up MFA Approval Gate    :done,    q4_1, 2026-09-25, 2026-10-20
    Immutable PostgreSQL Audit Ledger            :done,    q4_2, 2026-10-01, 2026-10-24
    React + TS Analyst Workbench & v1.0 Launch   :active,  q4_3, 2026-10-10, 2026-11-15
    M365 & Google Workspace Cloud Log Collectors :         q4_4, 2026-11-15, 2026-12-31

    section Q1 2027: Deep Network & SOAR (v1.1)
    Zeek Network Security Monitoring Integration :         q1_1, 2027-01-01, 2027-02-15
    Shuffle / n8n Visual Playbook Orchestration  :         q1_2, 2027-01-20, 2027-03-01
    Mobile / ChatOps MFA Approval Cards          :         q1_3, 2027-02-15, 2027-03-31

    section Q2 2027: Adaptive AI & Scale (v1.2)
    vLLM Multi-Model Routing & LoRA Fine-Tuning  :         q2_1, 2027-04-01, 2027-05-15
    Automated Compliance Reporting (SOC2/ISO)    :         q2_2, 2027-05-01, 2027-06-15
    Lightweight Multi-Site / vCISO Fleet View    :         q2_3, 2027-05-15, 2027-06-30
```

---

## 📊 Quarterly Milestone Overview

| Quarter & Release | Strategic Theme | Core Engineering Deliverables | Target Business Outcome | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Q3 2026** (`v0.5` – `v0.9`) | **Core Pipeline & Local RAG Foundation** | **Wazuh + OpenSearch**, **Suricata** IDS, **Redis Streams**, **FastAPI** risk engine, **Ollama + FAISS** RAG. | Unified log visibility and local AI alert triage with zero cloud data leakage. | ✅ **Completed** |
| **Q4 2026** (`v1.0.0` MVP) | **Human-Gated Safety & Cloud Identity** | **Keycloak** RBAC + MFA approval gate, immutable `audit_logs`, **Pydantic** citation validator, **M365/Google Workspace** collectors. | Safe, auditable 1-click containment for a single IT generalist; $\le 3\text{ min}$ MTTI. | 🟢 **In Progress (Current)** |
| **Q1 2027** (`v1.1.0`) | **Deep Network Telemetry & Visual SOAR** | **Zeek** protocol metadata, **Shuffle/n8n** visual playbook builders, **TheHive** bi-directional sync, Slack/Teams MFA approval cards. | East-West lateral movement visibility and rapid mobile approval workflows. | 🗓️ **Planned** |
| **Q2 2027** (`v1.2.0`) | **Adaptive Local AI & Audit Automation** | **vLLM** speculative decoding, analyst feedback loop for **Scikit-learn** & RAG tuning, 1-click compliance & cyber-insurance PDF packs. | Reduced false positives over time and effortless quarterly compliance audits. | 🔭 **Future Horizon** |

---

## 🚀 Detailed Phase Breakdown

### Phase 1: Core SIEM, Correlation & Production MVP (`Q3 – Q4 2026`)
*Focus: Establish the end-to-end event pipeline, explainable risk scoring, evidence-grounded local AI investigation, and human-gated response.*

* **Unified Endpoint & Network Ingestion** *(Completed)*:
  * Deploy **Wazuh Agents**, **Sysmon**, and **osquery** for endpoint telemetry alongside **Suricata** for network intrusion detection into **OpenSearch**.
  * Buffer high-priority events via **Redis Streams** to protect downstream services during alert bursts up to $1,000\text{ EPS}$.
* **Explainable Multi-Factor Risk Scoring** *(Completed)*:
  * Combine deterministic SIEM rules with **Scikit-learn** (`Isolation Forest`, `Random Forest`) behavioral anomaly detection.
  * Expose the 4-factor risk formula ($R = w_1\text{Likelihood} + w_2\text{Criticality} + w_3\text{Impact} + w_4\text{Confidence}$) visually in the **React** workbench.
* **Air-Gapped RAG & Citation Validation** *(Completed)*:
  * Index company security policies and asset inventories into **FAISS** via **Sentence Transformers**.
  * Enforce strict **Pydantic v2** post-validation requiring valid `[event_id]` or `[policy_id]` citations on every AI claim.
* **Human-Gated Playbooks & SaaS Identity Collectors** *(Q4 2026 Deliverable)*:
  * Enforce **Keycloak** `soc_approver` RBAC + Step-Up **MFA** on all `MEDIUM`, `HIGH`, and `VERY_HIGH` tier playbooks with append-only **PostgreSQL** audit logging.
  * Add native log pullers for **Microsoft Entra ID / Office 365** and **Google Workspace** to detect business email compromise (BEC) and impossible travel logins.

---

### Phase 2: Deep Network Forensics & Low-Code Automation (`Q1 2027 — v1.1.0`)
*Focus: Expand network visibility beyond signature alerts and empower IT generalists to customize playbooks without writing Python code.*

* **Zeek Network Security Monitoring (NSM)**:
  * Introduce **Zeek** alongside **Suricata** to capture rich protocol-level metadata (`conn.log`, `dns.log`, `http.log`, `ssl.log`) without requiring expensive full-packet (PCAP) disk storage.
  * Enable the local RAG investigator to correlate endpoint process creation (**Sysmon**) directly with outbound DNS queries and TLS certificate anomalies (**Zeek**).
* **Shuffle & n8n Visual Playbook Integration**:
  * Provide pre-built webhook templates connecting **FastAPI** `PENDING_APPROVAL` events to **Shuffle** and **n8n** workflows.
  * Allow IT admins to visually wire custom containment actions (e.g., pfSense/OPNsense firewall blocks, UniFi switch port isolation, Okta session revocation) while retaining the core **AI-SOC** MFA approval gate.
* **Mobile & ChatOps MFA Approval Flow**:
  * Deliver encrypted incident summary cards to **Slack** and **Microsoft Teams** with deep links into the **React** MFA approval modal, reducing containment approval latency when the IT admin is away from their desk.

---

### Phase 3: Adaptive Local AI, Compliance Packs & Fleet View (`Q2 2027 — v1.2.0`)
*Focus: Continuous false-positive reduction grounded in analyst feedback, automated compliance reporting, and multi-site visibility for vCISOs.*

* **Analyst Feedback Loop & Adaptive Anomaly Scoring**:
  * Capture analyst "False Positive / Benign Maintenance" dismissals in **PostgreSQL** to automatically retrain local **Scikit-learn** `IsolationForest` baselines and update **FAISS** policy exceptions.
* **High-Throughput vLLM & Specialized Small Language Models (SLMs)**:
  * Offer drop-in **vLLM** profiles with quantized $7\text{B}\text{--}14\text{B}$ security-tuned models and continuous batching for businesses scaling from $150$ to $500+$ endpoints.
* **1-Click Cyber-Insurance & Compliance Evidence Packs**:
  * Generate cryptographically signed PDF/JSON post-incident reports combining the **MITRE ATT&CK** timeline, cited raw logs, and the immutable `audit_logs` approval chain—mapped directly to **SOC 2**, **ISO 27001**, and **NIST CSF** controls.
* **Lightweight Multi-Branch / vCISO Aggregator**:
  * Enable fractional vCISOs managing multiple small businesses to view aggregated health and pending high-risk approvals across independent on-premise **AI-SOC** nodes without centralizing raw customer logs.

---

## ⚖️ Architectural Guardrails Across All Future Releases

Regardless of new features introduced in `v1.1+` and `v1.2+`, every roadmap item is bound by four permanent architectural invariants:

1. **Local-By-Default Privacy**: Raw business telemetry and internal policies will never be sent to external cloud AI providers by default.
2. **Evidence Over Hallucination**: No AI capability will ship unless its outputs can be deterministically verified against raw event IDs or policy documents.
3. **Human Sign-Off on Disruptive Actions**: High-risk containment (`MEDIUM`, `HIGH`, `VERY_HIGH`) will always require an authenticated human in the loop.
4. **Small-Business Hardware Empathy**: Core services must remain deployable via **Docker Compose** on a single affordable server ($\le 32\text{--}64\text{ GB RAM}$).