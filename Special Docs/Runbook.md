# 🚨 Operational Runbook & Emergency Manual (`RUNBOOK.md`): AI-SOC

## 🛠️ Service Description & Criticality Matrix

**AI-SOC** is a single-tenant, on-premise security operations platform orchestrated via **Docker Compose** on **Ubuntu Server**. Because small businesses rely on **AI-SOC** as their primary detection, forensic investigation, and containment layer, any outage in the telemetry pipeline or approval workflow directly degrades the organization's security posture.

| Container / Service Name | Technology | Internal Port | Operational Criticality | Failure Impact |
| :--- | :--- | :--- | :--- | :--- |
| **`ai-soc-wazuh` / `ai-soc-opensearch`** | **Wazuh** + **OpenSearch 2.12** | `1514`, `9200` | **Tier 0 (Mission Critical)** | Raw endpoint and **Suricata** logs stop indexing; active threat visibility is lost (agents buffer locally). |
| **`ai-soc-redis`** | **Redis Streams 7.2** | `6379` | **Tier 0 (Mission Critical)** | Event pipeline stalls between **OpenSearch**, the **FastAPI** correlator, and playbook workers. |
| **`ai-soc-postgres`** | **PostgreSQL 16** | `5432` | **Tier 0 (Mission Critical)** | Incident cases, playbook states, and the immutable `audit_logs` ledger become unavailable. |
| **`ai-soc-backend`** | **FastAPI** + **Scikit-learn** | `8000` | **Tier 1 (High)** | Alert correlation, 4-factor risk scoring, and REST APIs for the **React** workbench go offline. |
| **`ai-soc-keycloak`** | **Keycloak IAM** | `8080` | **Tier 1 (High)** | Analysts cannot authenticate or perform step-up **MFA** sign-offs for `MEDIUM`/`HIGH`/`VERY_HIGH` playbooks. |
| **`ai-soc-ollama`** | **Ollama / vLLM** + **FAISS** | `11434` | **Tier 2 (Degraded Mode Safe)** | Automated AI forensic timelines pause; deterministic **Wazuh** alerts and raw logs remain accessible. |
| **`ai-soc-workers`** | **Python / Shuffle Workers** | N/A | **Tier 1 (High)** | Automated `LOW`-tier enrichment (**MISP**) and human-approved containment actions stop executing. |

---

## 📞 On-Call Escalation Paths

When a **Prometheus Alertmanager** alert fires or an IT generalist reports a platform degradation, follow this escalation tree:

```mermaid
flowchart TD
    A[Alert Fired / Healthcheck Failed] --> B{Identify Severity Tier}
    B -->|SEV-1: Pipeline Down / Unapproved Action / DB Corrupt| C[L1: On-Call IT Generalist / SysAdmin]
    B -->|SEV-2: Ollama OOM / High Queue Lag / Keycloak Auth Fail| C
    B -->|SEV-3: MISP Timeout / UI Slowness| C
    C -->|Unresolved > 15m for SEV-1| D[L2: Lead Platform / SecOps Engineer]
    D -->|Unresolved > 30m or Security Breach| E[L3: vCISO & Principal Solutions Architect]
```

| Escalation Tier | Role | Contact Channel | SLA Response Time | Trigger Condition |
| :--- | :--- | :--- | :--- | :--- |
| **L1 — Primary On-Call** | **IT Generalist / SysAdmin** | PagerDuty / Slack `#soc-ops-alerts` | **$\le 15\text{ minutes}$** | Any container crash, disk space $> 85\%$, or **Redis** lag $> 5,000$ events. |
| **L2 — Secondary Escalation** | **Lead SecOps / Backend Engineer** | PagerDuty Escalation / Phone | **$\le 30\text{ minutes}$** | **PostgreSQL** migration lock, **OpenSearch** `RED` cluster state, or **Keycloak** MFA lockout. |
| **L3 — Executive / Security** | **vCISO & Solutions Architect** | Emergency Bridge / Direct Phone | **$\le 60\text{ minutes}$** | Suspected tampering with `audit_logs`, air-gap egress violation, or active ransomware outbreak. |

---

## 🔥 Common Failure Modes & Step-by-Step Mitigations

### Failure Mode 1: Local LLM (`ai-soc-ollama`) Out-Of-Memory (OOM) or Investigation Timeout
* **Symptoms**: Cases remain stuck in `INVESTIGATING` status; `docker logs ai-soc-ollama` shows `CUDA error: out of memory` or HTTP `504 Gateway Timeout` from `rag_investigator.py`.
* **Root Cause**: Alert storm exceeding GPU VRAM ($12\text{ GB}$) or Zombie model weights loaded concurrently.
* **Step-by-Step Mitigation**:
  ```bash
  # Step 1: Check GPU VRAM allocation and active Ollama processes
  nvidia-smi
  docker exec -it ai-soc-ollama ollama ps

  # Step 2: Restart the Ollama container to flush stuck VRAM allocations
  docker compose restart ollama

  # Step 3: Verify the quantized 8B model responds within < 5 seconds
  docker exec -it ai-soc-ollama ollama run llama3.1:8b-instruct-q4_K_M "Healthcheck ping"

  # Step 4: If GPU hardware failed or VRAM is exhausted, force CPU-fallback & concurrency=1
  sed -i 's/MAX_CONCURRENT_INVESTIGations=2/MAX_CONCURRENT_INVESTIGATIONS=1/' .env
  docker compose up -d backend workers

  # Step 5: Re-queue stuck investigations from PostgreSQL
  docker compose exec backend python -m app.scripts.retry_stuck_investigations --older-than-minutes 10
  ```

---

### Failure Mode 2: OpenSearch Cluster Status `RED` or Disk Watermark Exceeded ($> 90\%$)
* **Symptoms**: **Wazuh** and **Suricata** alerts stop appearing in the dashboard; **OpenSearch** logs report `ClusterBlockException: index read-only / allow delete (api)`.
* **Root Cause**: Host SSD storage exceeded the $90\%$ flood-stage watermark before the 30-day Index Lifecycle Management (ILM) policy rotated old indices.
* **Step-by-Step Mitigation**:
  ```bash
  # Step 1: Inspect cluster health and disk utilization
  curl -k -u "$OPENSEARCH_USER:$OPENSEARCH_PASSWORD" "https://localhost:9200/_cluster/health?pretty"
  df -h /var/lib/docker

  # Step 2: List indices sorted by size and delete telemetry indices older than 21 days
  curl -k -u "$OPENSEARCH_USER:$OPENSEARCH_PASSWORD" "https://localhost:9200/_cat/indices/wazuh-alerts-*?v&s=store.size:desc"
  curl -X DELETE -k -u "$OPENSEARCH_USER:$OPENSEARCH_PASSWORD" "https://localhost:9200/wazuh-alerts-4.x-2026.09.*"

  # Step 3: Clear the read-only cluster block so new logs can ingest immediately
  curl -X PUT -k -u "$OPENSEARCH_USER:$OPENSEARCH_PASSWORD" \
    "https://localhost:9200/_all/_settings" \
    -H "Content-Type: application/json" \
    -d '{"index.blocks.read_only_allow_delete": null}'
  ```

---

### Failure Mode 3: Redis Streams Consumer Group Lag / Dead-Letter Queue (DLQ) Stall
* **Symptoms**: **OpenSearch** is receiving logs, but **FastAPI** is not generating new correlated cases or executing approved playbooks.
* **Root Cause**: A malformed event payload or worker crash left unacknowledged messages (`PEL` - Pending Entries List) blocking the consumer group (`cg-correlator` or `cg-workers`).
* **Step-by-Step Mitigation**:
  ```bash
  # Step 1: Inspect stream length and pending messages for cg-correlator
  docker compose exec redis redis-cli XINFO GROUPS stream:alerts
  docker compose exec redis redis-cli XPENDING stream:alerts cg-correlator - + 10

  # Step 2: Claim and move poison-pill messages (> 5 retries) to the Dead-Letter Queue
  docker compose exec backend python -m app.scripts.flush_redis_dlq --stream stream:alerts --group cg-correlator

  # Step 3: Restart the correlation and playbook worker containers
  docker compose restart backend workers
  ```

---

### Failure Mode 4: Emergency Rollback of a Human-Approved Containment Action
* **Symptoms**: An IT admin approved a `HIGH` (account disable) or `VERY_HIGH` (host network isolation via **Wazuh** active response) playbook action that inadvertently impacted a critical business server.
* **Step-by-Step Mitigation**:
  ```bash
  # Step 1: Query the immutable audit ledger for the exact execution record and target_asset
  docker compose exec postgres psql -U soc_user -d aisoc -c \
    "SELECT id, actor_id, action_tier, target_asset, executed_at FROM audit_logs ORDER BY executed_at DESC LIMIT 5;"

  # Step 2: Trigger the signed Compensating Rollback Playbook (un-isolate host / re-enable user)
  docker compose exec backend python -m app.scripts.rollback_playbook \
    --audit-id "<AUDIT_UUID>" \
    --approver-id "emergency-console-admin" \
    --reason "False positive impacting production server"

  # Step 3: Verify Wazuh agent connectivity is restored
  docker compose exec wazuh-manager /var/ossec/bin/agent_control -l
  ```

---

### Failure Mode 5: Rotating API Keys, DB Credentials & Keycloak Signing Secrets
Perform this procedure quarterly or immediately following a suspected credential exposure:

```bash
# Step 1: Generate new cryptographically strong secrets for Postgres, OpenSearch, and MISP
NEW_PG_PASS=$(openssl rand -base64 32)
NEW_OS_PASS=$(openssl rand -base64 32)

# Step 2: Rotate PostgreSQL application role password
docker compose exec postgres psql -U postgres -d aisoc -c "ALTER USER soc_user WITH PASSWORD '$NEW_PG_PASS';"

# Step 3: Update .env file and reload Keycloak OIDC client secrets
nano .env
docker compose up -d --force-recreate backend workers

# Step 4: Re-verify FAISS RAG index integrity and database connectivity
curl -f http://localhost:8000/api/v1/healthz
```

---

## 📊 Logs, Observability & Monitoring Dashboards

Use the following local endpoints and log commands during any triage session:

| Dashboard / Log Source | URL / Access Command | Key Metrics / Signals to Watch |
| :--- | :--- | :--- |
| **Grafana System & SOC Health** | `http://localhost:3000/d/aisoc-main` | Host RAM ($\le 32\text{ GB}$), GPU VRAM, **Redis** consumer lag, Mean Time to Investigate (MTTI). |
| **Prometheus Alerts & Targets** | `http://localhost:9090/alerts` | Container `up == 0`, `AirGapEgressBytes > 0`, `UnapprovedHighRiskExecution > 0`. |
| **Wazuh / OpenSearch Dashboards** | `https://localhost:5601` | Raw endpoint telemetry ingestion rate (EPS), **Suricata** `EVE JSON` alert spikes. |
| **FastAPI OpenAPI & Healthcheck** | `http://localhost:8000/api/v1/healthz` | JSON status of **PostgreSQL**, **OpenSearch**, **Redis**, **Ollama**, and **FAISS** index load state. |
| **Keycloak Admin Console** | `http://localhost:8080/admin` | Active `soc_approver` sessions, failed **MFA** challenges, JWT signing key rotation. |
| **Live Container Log Tail** | `docker compose logs -f --tail=100 backend workers ollama` | Real-time **Pydantic** citation validation warnings and playbook execution `stdout`. |