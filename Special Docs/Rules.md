# 🤖 Cursor & AI Coding Rules (`rules.md`): AI-SOC

> **System Instruction for AI Assistants (Cursor / Copilot / Windsurf):**
> You are an expert Principal Security Engineer and Full-Stack Architect building **AI-SOC**, a privacy-preserving, human-gated Security Operations Center platform for small businesses. Always adhere strictly to the architectural constraints, security guardrails, and coding conventions defined in this file.

---

## 🛠️ Tech Stack Baseline

All generated code, configurations, and scripts **must** align with the following locked stack versions and libraries:

| Layer | Technology / Library | Version / Standard | Architectural Constraint |
| :--- | :--- | :--- | :--- |
| **Backend API** | **Python**, **FastAPI**, **Pydantic v2** | Python `3.11+`, FastAPI `0.110+` | Fully asynchronous (`async`/`await`) I/O for DB, Redis, and LLM calls. |
| **Database & ORM** | **PostgreSQL**, **SQLAlchemy 2.0**, **Alembic** | PostgreSQL `16+`, `asyncpg` | Use SQLAlchemy 2.0 typed `Mapped[]` syntax; never use legacy 1.x `.query()`. |
| **SIEM & Search** | **Wazuh**, **Suricata**, **OpenSearch** | OpenSearch `2.12+` (`opensearch-py`) | Query via async client; normalize all logs into the `NormalizedEvent` schema. |
| **Streaming & Queue** | **Redis Streams** | Redis `7.2+` (`redis.asyncio`) | Consumer groups required for correlation, ML scoring, and playbook workers. |
| **Local AI & RAG** | **Ollama** / **vLLM**, **FAISS**, **Sentence-Transformers** | Local HTTP API only | **Zero external LLM API calls** (no OpenAI/Anthropic SDKs). Every AI output must be validated against a strict **Pydantic** citation schema. |
| **Anomaly Detection** | **Scikit-learn** | `IsolationForest`, `RandomForestClassifier` | Run inference in background worker pool or `asyncio.to_thread` to avoid blocking the FastAPI event loop. |
| **Identity & Access** | **Keycloak** | OIDC / OAuth2 JWT + RBAC + MFA | High-risk playbook approvals require verified JWT `soc_approver` role + `acr`/`amr` MFA claim. |
| **Frontend UI** | **React**, **TypeScript**, **Vite**, **Tailwind CSS** | React `18+`, TypeScript `5.x` (`strict: true`) | Functional components only; **TanStack Query v5** for server state; **Zustand** for local UI state. |

---

## 🎨 Code Style & Security Preferences

### 1. Python & FastAPI Conventions
* **Strict Type Hinting**: Every function signature, return value, and variable must use standard Python `3.11+` type annotations (use native `list[str]`, `dict[str, Any]`, and `X | None` instead of `typing.List`, `typing.Dict`, or `typing.Optional`).
* **Pydantic v2 Enforcement**:
  * Use `model_config = ConfigDict(...)` instead of inner `class Config:`.
  * Use `@field_validator` and `@model_validator` instead of `@validator`.
  * Use `.model_dump()` and `.model_validate()` instead of `.dict()` and `.parse_obj()`.
* **Non-Blocking Async**: Never call synchronous blocking libraries (`requests`, `time.sleep`, CPU-bound `scikit-learn` or `faiss` searches) directly inside an `async def` FastAPI route. Use `httpx.AsyncClient` for HTTP and `await asyncio.to_thread(...)` for CPU-bound ML/FAISS operations.
* **Structured Exception Handling**: Raise custom domain exceptions (inheriting from `AISOCError`) that map cleanly to RFC 7807 Problem Details JSON responses. Never leak raw stack traces or database connection strings to the client.

### 2. TypeScript & React Conventions
* **Strict TypeScript**: Enable `"strict": true` in `tsconfig.json`. Never use `any`; use `unknown` with Zod or type guards when parsing untrusted payloads.
* **Functional & Declarative**: Use **functional components** with explicit props interfaces. Avoid `React.FC`; declare functions directly:
  ```tsx
  interface RiskScoreBadgeProps {
    readonly score: number;
    readonly breakdown: RiskBreakdown;
  }

  export function RiskScoreBadge({ score, breakdown }: RiskScoreBadgeProps) {
    // Component logic
  }
  ```
* **Named Exports**: Prefer **named exports** (`export function ...`) over default exports across all components, hooks, and utilities for reliable refactoring.

### 3. Non-Negotiable AI-SOC Domain Guardrails
1. **Privacy-First Local AI**: Never import or configure cloud LLM SDKs (`openai`, `anthropic`, `google-generativeai`). All inference requests must target `settings.LLM_PROVIDER_URL` (local **Ollama** or **vLLM**).
2. **Evidence-Grounded Citations**: Any LLM prompt or parser built for incident summarization **must** require inline citations (`[event_id: <uuid>]` or `[policy_id: <id>]`). The backend post-processor must verify that every cited ID exists in the correlated case context before saving to **PostgreSQL**.
3. **Human-Gated Playbook Execution**:
   * Actions in tiers `MEDIUM`, `HIGH`, and `VERY_HIGH` **must never** execute automatically.
   * Worker dispatch functions for non-`LOW` tiers must verify a cryptographically signed approval record in `audit_logs` linked to a valid **Keycloak** user ID and MFA timestamp.
4. **Append-Only Audit Logging**: Never generate `UPDATE` or `DELETE` SQL statements or ORM methods against the `audit_logs` model.

---

## 🔄 State Management & Data Flow Patterns

```mermaid
flowchart TD
    subgraph Frontend["React + TypeScript Frontend"]
        UI[Analyst UI Components]
        TQ[TanStack Query v5 Cache]
        ZS[Zustand Local UI Store]
    end

    subgraph Backend["FastAPI Backend"]
        RT[API Routers / Dependency Injection]
        SV[Domain Services: Correlation / RAG / Playbooks]
        RP[Async Repositories]
    end

    subgraph Storage["Data & Streaming Layer"]
        PG[(PostgreSQL: Cases & Audit)]
        OS[(OpenSearch: Raw Telemetry)]
        RD[(Redis Streams: Event Queue)]
    end

    UI <-->|Server State & Polling/SSE| TQ
    UI <-->|Filters, Modals, Theme| ZS
    TQ <-->|REST / JSON + Keycloak JWT| RT
    RT --> SV
    SV --> RP
    RP <--> PG
    RP <--> OS
    SV <--> RD
```

### Frontend State Rules
* **Server State (`@tanstack/react-query`)**:
  * All API fetches (incidents, forensic timelines, risk score breakdowns, playbook statuses, and audit trails) **must** be managed via custom hooks wrapping `useQuery` and `useMutation`.
  * Do **not** copy API response data into `useState` or `Zustand`.
  * Centralize query keys per feature module (e.g., `incidentKeys.detail(caseId)`).
* **Client UI State (`zustand`)**:
  * Reserve **Zustand** strictly for ephemeral client state: active timeline zoom window, selected log drawer filters, sidebar collapse state, and the multi-step MFA approval confirmation modal.

### Backend State & Layering Rules
* **Router $\rightarrow$ Service $\rightarrow$ Repository Pattern**:
  * **Routers (`app/api/v1/endpoints/`)**: Handle HTTP parsing, **Keycloak** RBAC dependency injection, and status codes only. Zero business logic or raw SQL queries in routers.
  * **Services (`app/services/`)**: Contain core business logic—alert correlation, explainable risk calculation:
    $$R = w_1(\text{Threat Likelihood}) + w_2(\text{Asset Criticality}) + w_3(\text{Impact}) + w_4(\text{Detection Confidence})$$
    RAG context assembly, citation validation, and human-approval gating.
  * **Repositories (`app/repositories/`)**: Encapsulate all **SQLAlchemy 2.0**, **OpenSearch**, and **FAISS** data access calls.

---

## 🧪 Testing Expectations

Every PR and AI-generated feature must include automated tests meeting the following standards:

| Test Level | Framework & Tools | Scope & Requirements | Coverage Target |
| :--- | :--- | :--- | :--- |
| **Backend Unit Tests** | `pytest`, `pytest-asyncio`, `pytest-mock` | Test risk scoring math, alert correlation grouping logic, **Pydantic** citation validators (ensuring uncited AI claims fail validation), and RBAC tier guards. | **$\ge 85\%$** line coverage (`app/services/`) |
| **Backend Integration Tests** | `httpx.AsyncClient`, `testcontainers` | Test end-to-end FastAPI endpoints against ephemeral PostgreSQL & Redis containers, including `audit_logs` immutability and `PENDING_APPROVAL` state transitions. | **100%** of critical approval & audit endpoints |
| **AI / RAG Evaluation** | `pytest` + Mock Ollama Fixtures | Deterministic tests verifying prompt templates, **FAISS** retrieval formatting, and graceful fallback when the local **Ollama** container times out. | All RAG pipeline branches |
| **Frontend Component Tests** | `Vitest`, `@testing-library/react`, `MSW` | Test Risk Score breakdown rendering, Forensic Timeline node filtering, and High-Risk Action approval modals using Mock Service Worker (`MSW`). | **$\ge 80\%$** on core case & approval views |

### Mandatory Security Test Cases
Whenever modifying playbook execution or AI investigation code, you **must** include tests asserting:
1. A `HIGH` or `VERY_HIGH` tier action raises `ApprovalRequiredError` (`HTTP 403`) if triggered without a valid human approval token.
2. An LLM response containing a fabricated `[event_id: fake-id]` not present in the input event bundle is rejected by the citation validator.

---

## 📁 File & Repository Organization

Maintain a strict monorepo structure separating the **FastAPI** backend, **React** frontend, infrastructure configs, and local RAG policies:

```text
ai-soc/
├── backend/
│   ├── alembic/                        # Database migrations (PostgreSQL)
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py                 # FastAPI dependencies (DB session, Keycloak RBAC/MFA)
│   │   │   └── v1/
│   │   │       └── endpoints/          # Route handlers (incidents.py, playbooks.py, audit.py)
│   │   ├── core/
│   │   │   ├── config.py               # Pydantic BaseSettings (.env loader)
│   │   │   ├── security.py             # Keycloak JWT verification & role guards
│   │   │   └── exceptions.py           # Custom domain exceptions & RFC 7807 handlers
│   │   ├── models/                     # SQLAlchemy 2.0 ORM models (case.py, playbook.py, audit.py)
│   │   ├── schemas/                    # Pydantic v2 request/response & AI citation schemas
│   │   ├── repositories/               # Async data access (Postgres, OpenSearch, FAISS)
│   │   ├── services/
│   │   │   ├── correlation_service.py  # Event grouping & sliding-window correlation
│   │   │   ├── risk_engine.py          # Explainable 4-factor risk scoring + Scikit-learn
│   │   │   ├── rag_investigator.py     # Local Ollama/vLLM + FAISS evidence-grounded RAG
│   │   │   └── playbook_dispatcher.py  # Tiered risk gating & approval verification
│   │   ├── workers/                    # Redis Streams async consumers & playbook runners
│   │   └── main.py                     # FastAPI application entrypoint
│   └── tests/
│       ├── unit/
│       └── integration/
├── frontend/
│   ├── src/
│   │   ├── api/                        # Axios/Fetch client & TanStack Query hooks
│   │   ├── components/
│   │   │   ├── ui/                     # Reusable atomic UI primitives
│   │   │   ├── timeline/               # Forensic timeline & MITRE ATT&CK badges
│   │   │   ├── risk/                   # Explainable risk score breakdown visualizations
│   │   │   └── playbooks/              # Human-in-the-loop MFA approval modals
│   │   ├── features/                   # Feature modules (cases, investigations, audit-log)
│   │   ├── stores/                     # Zustand stores for local UI state
│   │   ├── types/                      # Strict TypeScript interfaces mirroring Pydantic schemas
│   │   └── main.tsx
│   └── tests/
├── deploy/
│   ├── docker-compose.yml              # Full stack orchestration
│   ├── wazuh/                          # Wazuh manager & agent ruleset configs
│   ├── suricata/                       # Suricata NIDS configs
│   └── prometheus/                     # Prometheus + Grafana scrape & dashboard definitions
├── data/
│   └── policies/                       # Markdown/YAML company security policies indexed into FAISS
├── README.md
├── PRD.md
└── rules.md
```