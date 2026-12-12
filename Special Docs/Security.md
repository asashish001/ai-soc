# 🔒 Security Policy (`SECURITY.md`): AI-SOC

As an AI-assisted Security Operations Center platform built to protect sensitive small-business infrastructure, **AI-SOC** holds security, data residency, and cryptographic execution boundaries as our highest engineering priorities. This document outlines our **supported versions**, **vulnerability disclosure pipeline**, **response SLAs**, and **domain-specific threat scope**.

---

## 📌 Supported Versions

Only the following release branches of **AI-SOC** actively receive security patches, dependency updates, and CVE remediations. Deployments running ` EOL` (End-of-Life) or pre-release alpha builds should upgrade immediately.

| Version Branch | Release Status | Security Updates Supported | Upstream Dependency Patching (`Wazuh`, `OpenSearch`, `Ollama`) |
| :--- | :--- | :--- | :--- |
| **`1.0.x` (Current MVP)** | **Active / Stable** | ✅ **Yes (Full Support)** | ✅ **Yes** |
| **`0.9.x` (Beta RC)** | **Maintenance Only** | ⚠️ **Critical CVEs Only** (Until Dec 31, 2026) | ⚠️ **Critical Only** |
| **`< 0.9.0` (Alpha)** | **End of Life (EOL)** | ❌ **No** | ❌ **No** |

---

## 🚨 Vulnerability Reporting Pipeline

> **⚠️ CRITICAL RULE: DO NOT report security vulnerabilities through public GitHub Issues, Discussions, or Pull Requests.**

If you are an external security researcher, customer, or internal team member who has discovered a potential vulnerability in **AI-SOC**, please follow our coordinated disclosure pipeline:

```mermaid
sequenceDiagram
    autonumber
    participant Res as Security Researcher / Reporter
    participant Sec as AI-SOC Security Team
    participant Eng as Core Engineering
    participant Pub as Public Advisory (GHSA / CVE)

    Res->>Sec: Submit encrypted report via GHSA or security@aisoc.local
    Sec-->>Res: Acknowledge receipt within 24 hours (assign Tracking ID)
    Sec->>Eng: Reproduce in isolated lab & compute CVSS v4.0 score
    Sec-->>Res: Confirm triage status & remediation timeline (<= 72 hours)
    Eng->>Eng: Develop patch, regression tests & verify audit/RBAC gates
    Sec->>Res: Share release candidate patch for verification
    Sec->>Pub: Publish patched release & Coordinated Security Advisory
```

### 1. Where to Submit Reports
Please submit vulnerability reports through one of the following encrypted channels:
* **Preferred Channel (GitHub Private Vulnerability Reporting)**: Navigate to the repository's **Security** tab $\rightarrow$ **Report a vulnerability** to open a private **GitHub Security Advisory (GHSA)** draft.
* **Encrypted Email**: Send your report to **`security@your-org.com`** encrypted with our team PGP key:
  * **PGP Key Fingerprint**: `4A8F 92C1 77E0 B319 D442  881A C09E 551B 33F1 90A2`
  * Fetch Public Key: `curl -s https://your-org.com/.well-known/security.asc | gpg --import`

### 2. Required Report Contents
To help our team reproduce and remediate the issue rapidly, please include the following in your submission:

```yaml
vulnerability_report:
  title: "Short descriptive title of the vulnerability"
  affected_component: "e.g., FastAPI Playbook Dispatcher / RAG Citation Validator / Keycloak JWT Guard"
  affected_version: "v1.0.0 (Commit SHA or Docker Image Tag)"
  vulnerability_type: "e.g., CWE-285 (Improper Authorization) / Indirect Prompt Injection"
  cvss_estimate: "High / Critical (Optional CVSS v3.1 or v4.0 vector)"
  reproduction_steps:
    - "Step 1: Send crafted Sysmon event payload to OpenSearch..."
    - "Step 2: Trigger RAG investigation on correlated Case ID..."
  proof_of_concept: "cURL command, Python script, or sanitized log payload"
  impact_assessment: "What security boundary is crossed? (e.g., Executing HIGH tier playbook without MFA)"
```

---

## ⏱️ Triage & Remediation SLAs

We commit to transparent communication and strict remediation timelines based on severity (**CVSS v4.0** combined with **AI-SOC** domain impact):

| Severity Level | CVSS Score Range | Initial Acknowledgment | Triage & Validation | Target Patch Release |AI-SOC Domain Examples |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Critical** | $9.0 - 10.0$ | **$\le 24\text{ hours}$** | **$\le 48\text{ hours}$** | **$\le 7\text{ days}$** | Bypassing human MFA approval on `HIGH`/`VERY_HIGH` playbooks; Remote Code Execution (RCE) in **FastAPI** or workers; unauthorized external egress of raw logs from the air-gapped **Ollama** enclave. |
| **High** | $7.0 - 8.9$ | **$\le 24\text{ hours}$** | **$\le 72\text{ hours}$** | **$\le 14\text{ days}$** | `UPDATE` or `DELETE` privilege escalation on the append-only `audit_logs` table; Indirect **Prompt Injection** via raw logs that bypasses the **Pydantic** citation validator to fabricate evidence. |
| **Medium** | $4.0 - 6.9$ | **$\le 48\text{ hours}$** | **$\le 5\text{ business days}$** | **$\le 30\text{ days}$** | Cross-Site Scripting (XSS) in the **React** forensic timeline viewer; Denial of Service (DoS) exhausting **Ollama** VRAM via unthrottled investigation requests. |
| **Low** | $0.1 - 3.9$ | **$\le 72\text{ hours}$** | **$\le 10\text{ business days}$** | **Next Scheduled Minor Release** | Minor information disclosure in RFC 7807 error responses; missing non-critical HTTP security headers. |

---

## 🎯 Scope & AI-Specific Threat Classifications

Because **AI-SOC** combines traditional SIEM/SOAR infrastructure with a local Large Language Model (**Ollama/vLLM**) and **FAISS** RAG pipeline, we explicitly classify the following behaviors as **In-Scope Security Vulnerabilities**:

### ✅ In-Scope Vulnerabilities
1. **Human-Gate & RBAC Bypass**: Any mechanism allowing a `MEDIUM`, `HIGH`, or `VERY_HIGH` tier playbook action to execute without a cryptographically verified **Keycloak** `soc_approver` role and valid step-up **MFA** token.
2. **Indirect Log Prompt Injection**: Crafting a malicious endpoint/network log payload (e.g., via a crafted HTTP User-Agent in **Suricata** or process command-line in **Wazuh**) that hijacks the local LLM prompt **and** successfully bypasses the backend **Pydantic** `[event_id]` / `[policy_id]` citation validator to inject false instructions or hide malicious activity.
3. **Audit Ledger Tampering**: Any SQL injection, ORM flaw, or API path that allows modifying or deleting existing records in the `audit_logs` PostgreSQL table.
4. **Air-Gap Data Egress**: Any configuration flaw or SSRF vulnerability that forces the local AI container or **FastAPI** RAG service to transmit raw telemetry or company policy vectors to an external IP address.
5. **Authentication & Session Flaws**: JWT signature bypass, token replay, or privilege escalation between `soc_viewer`, `soc_analyst`, and `soc_approver` roles.

### ❌ Out-of-Scope Issues
* Hallucinations or poor phrasing by the local 8B LLM that **are properly caught and stripped** by the **Pydantic** citation validator.
* Resource exhaustion caused by running the stack on hardware below the documented minimum requirements ($< 8\text{ vCPUs}$ or $< 32\text{ GB RAM}$).
* Vulnerabilities in upstream open-source components (**Wazuh**, **OpenSearch**, **Suricata**, **Keycloak**, **PostgreSQL**, **Ollama**) that have already been publicly disclosed upstream and have not yet had a patched upstream container release, unless the issue stems from our custom configuration in `deploy/docker-compose.yml`.
* Social engineering, phishing of **IT Generalists**, or physical attacks against on-premise server hardware.

---

## 🛡️ Safe Harbor & Coordinated Disclosure

We support **Safe Harbor** for security researchers who act in good faith:
* We will not pursue legal action or initiate law enforcement inquiries against researchers who discover and report vulnerabilities in accordance with this `SECURITY.md` policy.
* Please perform all testing against **your own local Docker Compose deployment** of **AI-SOC**; never test against production infrastructure belonging to third-party small businesses without explicit written authorization.
* Once a patch is released, we gladly credit reporting researchers in our **GitHub Security Advisories** and `CHANGELOG.md` (unless anonymity is requested).