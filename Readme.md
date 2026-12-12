# 🛡️ AI-SOC: AI-Powered Security Operations Center for Small Businesses

![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Python Version](https://img.shields.io/badge/python-3.11%2B-blue)
![React Version](https://img.shields.io/badge/react-18.x-61dafb)
![Docker](https://img.shields.io/badge/docker-compose-2496ED)
![AI Inference](https://img.shields.io/badge/AI-Local%20Ollama%20%7C%20vLLM-orange)

## 💡 Value Proposition
**AI-SOC** is a lightweight, privacy-preserving security operations platform designed specifically for small businesses that cannot staff a dedicated 24/7 security team. It centralizes endpoint, network, and cloud logs to automatically investigate threats using **local AI inference** and **evidence-grounded RAG**, drafting actionable response playbooks that require **human-in-the-loop approval** before executing any high-risk containment actions.

---

## 🏗️ System Overview

```mermaid
flowchart LR
    subgraph Collectors["Log & Network Collection"]
        A[Wazuh Agents / Sysmon / osquery]
        B[Suricata IDS]
    end

    subgraph Core["SIEM & Event Pipeline"]
        C[(Wazuh + OpenSearch)]
        D[Redis Streams Queue]
    end

    subgraph Brain["Correlation & Local AI Engine"]
        E[FastAPI Backend & ML Scoring]
        F[Ollama / vLLM Local Inference]
        G[(FAISS Vector DB + Policies)]
        H[(PostgreSQL Case DB)]
    end

    subgraph Action["Human-Gated Response"]
        I[React + TypeScript Dashboard]
        J[Python / Shuffle Playbook Workers]
    end

    A & B --> C
    C --> D
    D --> E
    E <--> F
    F <--> G
    E <--> H
    E --> I
    I -- "Human Approval" --> J
```

---

## 📋 Prerequisites

Ensure your host machine meets the following requirements before deploying **AI-SOC**:

* **Operating System**: Ubuntu Server 22.04 LTS or 24.04 LTS (64-bit)
* **CPU / RAM**: Minimum 8 vCPUs and 32 GB RAM (64 GB recommended for smooth local LLM inference alongside OpenSearch)
* **GPU (Optional but Recommended)**: NVIDIA GPU with **12 GB+ VRAM** and `nvidia-container-toolkit` installed for accelerated local inference
* **Container Runtime**: **Docker Engine** (`v24.0+`) and **Docker Compose** (`v2.20+`)
* **Local Development Tools**:
  * **Python** `3.11+` (with `poetry` or `venv`)
  * **Node.js** `20.x LTS` & **npm** / **pnpm**
  * **Git** `2.34+`

---

## 🚀 Quick Start

Follow these steps to clone, configure, and run the **AI-SOC** stack locally or on an on-premise server.

### 1. Clone the Repository & Configure Environment
```bash
git clone https://github.com/your-org/ai-soc.git
cd ai-soc

# Copy the template environment file and update secrets
cp .env.example .env
```

### 2. Launch the Core Infrastructure (Docker Compose)
Bring up the full pipeline (Wazuh, OpenSearch, PostgreSQL, Redis, Keycloak, and Ollama) and pull the default local investigation model:

```bash
# Start all infrastructure and core services in detached mode
docker compose up -d

# Pull the default local LLM into the Ollama container
docker exec -it ai-soc-ollama ollama pull llama3.1:8b-instruct-q4_K_M

# Run database migrations and seed initial MITRE & policy vector indices
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.scripts.seed_rag_index
```

### 3. Local Development Run (Backend & Frontend)
If you are actively developing the **FastAPI** correlation service or the **React** dashboard outside of Docker:

```bash
# --- Terminal 1: Run FastAPI Backend & Workers ---
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# --- Terminal 2: Run React + TypeScript Dashboard ---
cd frontend
npm install
npm run dev
```

* **SOC Analyst Dashboard**: `http://localhost:5173`
* **FastAPI Swagger / OpenAPI Docs**: `http://localhost:8000/docs`
* **Wazuh / OpenSearch Dashboards**: `https://localhost:5601`
* **Keycloak Identity Console**: `http://localhost:8080`

---

## 🔐 Environment Variables

Configure the following variables in your root `.env` file before starting the services:

| Variable Name | Description | Default / Example | Required |
| :--- | :--- | :--- | :---: |
| `ENVIRONMENT` | Execution environment (`development`, `staging`, `production`) | `development` | **Yes** |
| `POSTGRES_URI` | Connection string for structured case, playbook, and audit storage | `postgresql+asyncpg://soc_user:secret@postgres:5432/aisoc` | **Yes** |
| `OPENSEARCH_URL` | Endpoint for querying Wazuh and Suricata normalized telemetry | `https://opensearch-node1:9200` | **Yes** |
| `OPENSEARCH_USER` | Username for authenticating with the OpenSearch cluster | `admin` | **Yes** |
| `OPENSEARCH_PASSWORD` | Password for authenticating with the OpenSearch cluster | `SecretAdminPass123!` | **Yes** |
| `REDIS_STREAM_URL` | Redis connection URL for event ingestion queues and worker jobs | `redis://redis:6379/0` | **Yes** |
| `LLM_PROVIDER_URL` | Base URL for local **Ollama** or **vLLM** inference server | `http://ollama:11434` | **Yes** |
| `LLM_MODEL_NAME` | Local model identifier used for forensic summarization | `llama3.1:8b-instruct-q4_K_M` | **Yes** |
| `FAISS_INDEX_PATH` | Local volume path storing vectorized business policies and asset context | `/app/data/faiss_index` | **Yes** |
| `KEYCLOAK_SERVER_URL` | Base URL of the Keycloak authentication & RBAC provider | `http://keycloak:8080/realms/ai-soc` | **Yes** |
| `MISP_API_URL` | Endpoint for the Threat Intelligence platform enrichment | `https://misp.local` | No |
| `MISP_API_KEY` | API key for querying indicators of compromise (IoCs) from MISP | `your_misp_api_key_here` | No |
| `AUTO_APPROVE_MAX_TIER` | Highest risk tier allowed to execute without human approval (`LOW` only recommended) | `LOW` | **Yes** |

---

## 🛠️ Tech Stack

The **AI-SOC** platform combines battle-tested open-source detection tools with a strictly local, evidence-grounded AI layer:

| Architecture Layer | Technologies Used | Purpose |
| :--- | :--- | :--- |
| **Endpoint & Log Collection** | **Wazuh Agents**, **Sysmon**, **osquery** | Host-level telemetry, file integrity monitoring, and process tracking |
| **Network Detection** | **Suricata** *(Zeek planned for Phase 2)* | Network intrusion detection (NIDS) and protocol anomaly inspection |
| **SIEM & Event Store** | **Wazuh** + **OpenSearch** | Log normalization, rule-based detection, and high-speed full-text indexing |
| **Threat Intelligence** | **MISP** | Automated IoC enrichment (IPs, domains, file hashes) |
| **Message Queue** | **Redis Streams** | Asynchronous event buffering between OpenSearch, ML scorers, and workers |
| **Backend API & Correlation** | **Python 3.11**, **FastAPI**, **Pydantic** | Alert correlation, explainable risk-scoring engine, and approval workflows |
| **Anomaly Detection** | **Scikit-learn** (`Isolation Forest`, `Random Forest`) | Behavioral anomaly scoring alongside deterministic SIEM rules |
| **Local AI & RAG** | **Ollama** / **vLLM**, **Sentence Transformers**, **FAISS** | Privacy-preserving forensic timeline synthesis grounded in local company policies |
| **Case & Audit Database** | **PostgreSQL** (+ **TheHive** / Custom Module) | Structured incident records, RBAC state, and immutable human-approval audit logs |
| **Automation & Playbooks** | **Python Workers**, **Shuffle** / **n8n** | Tiered response execution (enrichment, ticketing, host isolation, account lock) |
| **Identity & Access** | **Keycloak** | Role-Based Access Control (RBAC) and Multi-Factor Authentication (MFA) for approvals |
| **Frontend Dashboard** | **React**, **TypeScript**, **Grafana / Kibana Panels** | Single-pane analyst workbench, forensic timeline viewer, and 1-click sign-off UI |
| **Deployment & Monitoring** | **Docker Compose** (Ubuntu Server), **Prometheus + Grafana** | Low-resource container orchestration and platform health observability |