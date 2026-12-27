# GoPing — Sarkari Portal Health Tracker & Smart Exam Co-Pilot

Full-stack telemetry, eligibility matching, and document preparation platform built for **Indian students** (mobile-first, low-bandwidth) and **cyber-cafe operators**.

> **Unofficial Monitoring Notice:** Portal status, latency, and recovery estimates are independent monitoring snapshots—not official government SLAs.
> **Zero Government Credentials:** GoPing **never** asks for, accepts, or stores SSC, RRB, UPPSC, UPSC, IBPS, or NTA portal passwords or OTPs.

---

## Project Overview

GoPing combines a **Next.js 15 App Router** SaaS-grade Obsidian Dark Mode frontend with an event-driven **Java 21 / Spring Boot 3.4** microservices backend to help candidates monitor government exam portals in real time, verify exam eligibility with category relaxations, receive outage/deadline alerts, and prepare compliant photos, signatures, and certificates.

---

## Key Features

### Frontend (`Next.js 15 + TypeScript + Tailwind CSS + Framer Motion`)
- **Live Portal Health Dashboard (`/`, `/portals`)** — 4-card KPI telemetry strip, live status pills (`UP`, `DEGRADED`, `DOWN`, `RECOVERED`), SSL expiry indicators, interactive inline SVG sparklines (last ~60 probes), copy-URL toast, and real-time Server-Sent Events (`EventSource`) with exponential backoff + polling fallback.
- **Public SEO Exam Catalog (`/exams`, `/exams/[slug]`)** — ISR (`revalidate = 300`), dynamic OpenGraph metadata, sticky category/status filter bar, deadline countdowns, correction-window alert pills, parsed eligibility & category age-relaxation tables, and document spec cards.
- **Smart Eligibility Matcher (`/eligibility`)** — Dynamic candidate filtering (DOB, category `GEN`/`OBC`/`SC`/`ST`/`EWS`, degree, domicile), match explanation chips, and alert channel toggles (`WEB_PUSH`, `EMAIL`, `TELEGRAM`) with optimistic UI rollback.
- **Document Validator & Auto-Fixer Studio (`/tools/document-validator`)** — Split-pane studio with searchable exam selector, segmented control (`PHOTO`, `SIGNATURE`, `PDF_CERTIFICATE`), aspect-ratio-locked crop box, live client-side preview, and Before vs. After metrics comparison (auto-delete privacy note: ~24h).
- **Cyber-Cafe Operator Workspace (`/operator/workspace`)** — Role-gated (`CYBER_CAFE_OP`) multi-candidate batch queue UI.
- **Admin Monitoring & DLQ Panel (`/admin`)** — Role-gated (`ADMIN`) failed-message inspection, payload modal, replay action, and portal monitoring toggles.
- **Production Auth & Security UI** — `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/profile`, `/settings` with show/hide password, remember-me, inline validation, Obsidian Dark/Light theme toggle, and `⌘K` quick search palette.
- **Toggleable Mock Mode** — Run standalone with `NEXT_PUBLIC_USE_MOCKS=true` or connected to the live Spring Cloud Gateway with `NEXT_PUBLIC_USE_MOCKS=false`.

### Backend (`Java 21 + Spring Boot 3.4.5 + Spring Cloud Gateway`)
- **API Gateway (`api-gateway`, `:8080`)** — Strips spoofed `X-User-*` headers, validates JWTs against Redis `jwt:blacklist:{jti}`, enforces CORS (`allowCredentials: true`), Redis Token Bucket rate limiting, and 5 MB upload cap.
- **Auth Service (`auth-service`, `:8081`, `auth_schema`)** — BCrypt password hashing, short-lived in-memory JWT (`jti`), SHA-256 hashed rotating HttpOnly refresh cookies with reuse detection, normalized RBAC tables (`users`, `roles`, `user_roles`), single-use email verification & password reset tokens (Mailpit SMTP locally), Redis-backed login/reset rate limiting, and `STUDENT` / `USER` / `CYBER_CAFE_OP` / `ADMIN` authorization.
- **Portal Poller Service (`portal-poller-service`, `:8082`, `poller_schema`)** — Non-blocking `WebClient` probes with Resilience4j circuit breaker, Redis distributed poll locks (`SET NX EX`), anti-flapping hysteresis, JDBC `batchUpdate` raw logging, and Transactional Outbox publishing to Kafka `portal.health.events`.
- **Exam Eligibility Service (`exam-eligibility-service`, `:8083`, `exam_schema`)** — JSONB eligibility config, `@Version` optimistic locking, cached eligibility evaluations, Kafka consumer on `portal.health.events`, and keyset-paginated JDBC alert fan-out to `exam.alert.dispatch`.
- **Document Validator Service (`document-validator-service`, `:8084`, `doc_schema`)** — Magic-byte validation (JPEG/PNG/PDF), image center-crop/resize + explicit DPI + binary-search JPEG KB compression, Apache PDFBox validation, and MinIO S3 storage with ~24h auto-delete lifecycle *(optional `storage` profile)*.
- **Notification Dispatch Service (`notification-dispatch-service`, `:8085`, `notif_schema`)** — Manual-ack Kafka consumer, Redis deduplication & anti-flapping cooldown, recovery cohort staggering, retry topics (`retry-1m`, `retry-5m`) → `exam.alert.dlq` with admin replay API, and Redis Pub/Sub-backed multi-pod SSE (`/api/v1/stream/portals`).

---

## Technologies Used

| Layer | Stack |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Framer Motion, Lucide Icons |
| **Backend** | Java 21, Spring Boot 3.4.5, Spring Cloud Gateway (`2024.0.1`), Spring Security, Spring Data JPA, Spring JDBC, Flyway, Resilience4j (`2.2.0`), Apache PDFBox, Thumbnailator |
| **Data & Messaging** | PostgreSQL 16 (5 logical schemas), Redis 7.4, Apache Kafka 3.9 (KRaft mode), MinIO S3 (optional profile), Mailpit |
| **Testing** | JUnit 5, Mockito, Testcontainers (`1.21.4` — Postgres, Redis, Kafka) |
| **Observability** | Spring Boot Actuator, Micrometer Prometheus, optional Grafana (`observability` profile) |

---

## Project Structure

```text
GoPing/
├── src/
│   ├── app/                     # Next.js App Router pages (public, auth, operator, admin)
│   ├── components/              # UI, layout, portals, exams, eligibility, validator, auth
│   ├── lib/                     # API clients, in-memory auth store, mocks, utilities
│   └── types/                   # Strict TypeScript DTO interfaces
├── design-system/               # Design tokens JSON
├── backend/
│   ├── common-events/           # Shared versioned Kafka event envelopes & payloads
│   ├── api-gateway/             # Spring Cloud Gateway (:8080)
│   ├── auth-service/            # Auth, RBAC, email verify/reset (:8081)
│   ├── portal-poller-service/   # WebClient poller, hysteresis, outbox (:8082)
│   ├── exam-eligibility-service/# Exams, eligibility evaluator, keyset fan-out (:8083)
│   ├── document-validator-service/ # Magic bytes, JPEG compressor, PDFBox, MinIO (:8084)
│   ├── notification-dispatch-service/ # Retries, DLQ, multi-pod SSE (:8085)
│   ├── infra/                   # Postgres schema init script & Prometheus config
│   ├── docker-compose.yml       # Local Postgres, Redis, Kafka (KRaft), Mailpit + profiles
│   ├── .env.example             # Safe backend local defaults
│   └── pom.xml                  # Multi-module Maven parent (Java 21)
├── .env.example                 # Safe frontend local defaults
└── README.md
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js 20+** and `npm`
- **JDK 21** and **Maven 3.9+**
- **Docker Desktop** (for PostgreSQL, Redis, Kafka, Mailpit, and Testcontainers ITs)

### 1. Start Infrastructure (Docker)
```bash
cd backend
cp .env.example .env
docker compose up -d
# Optional observability stack (Prometheus + Grafana):
# docker compose --profile observability up -d
# Optional MinIO storage (for document-validator-service):
# docker compose --profile storage up -d
```

> **Tip:** If ports `5432`, `6379`, or `9092` are already used on your machine, override `POSTGRES_PORT`, `REDIS_PORT`, `KAFKA_PORT`, and `KAFKA_BOOTSTRAP_SERVERS` in `backend/.env` (never commit `.env`).

### 2. Build & Test Backend (Java 21)
```bash
# Ensure JAVA_HOME points to JDK 21
mvn -f backend/pom.xml test
```
*(Testcontainers integration tests use `testcontainers-bom 1.21.4` and automatically run when Docker is available.)*

### 3. Start Backend Microservices (separate terminals)
```bash
mvn -f backend/pom.xml -pl api-gateway spring-boot:run
mvn -f backend/pom.xml -pl auth-service spring-boot:run
mvn -f backend/pom.xml -pl portal-poller-service spring-boot:run
mvn -f backend/pom.xml -pl exam-eligibility-service spring-boot:run
mvn -f backend/pom.xml -pl notification-dispatch-service spring-boot:run
# Optional (requires MinIO / S3 storage profile):
mvn -f backend/pom.xml -pl document-validator-service spring-boot:run
```

### 4. Start Frontend (Next.js)
```bash
cp .env.example .env.local
# Keep NEXT_PUBLIC_USE_MOCKS=true for standalone demo mode,
# or set NEXT_PUBLIC_USE_MOCKS=false to connect to http://localhost:8080.
npm install
npm run dev
```

- **Frontend:** http://localhost:3000
- **API Gateway Health:** http://localhost:8080/actuator/health
- **Mailpit Inbox (verify/reset emails):** http://localhost:8025

---

## Smoke Tests (`curl`)

```bash
# 1. Public Redis-backed portal snapshots
curl -s http://localhost:8080/api/v1/portals/status

# 2. Public exam catalog
curl -s http://localhost:8080/api/v1/exams

# 3. Register a user (returns short-lived accessToken + HttpOnly refresh cookie)
curl -i -c cookies.txt -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarav Verma","email":"aarav@example.com","mobileNumber":"9876543210","password":"StrongPassword123","confirmPassword":"StrongPassword123","role":"USER"}'

# 4. Silent refresh using HttpOnly cookie
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:8080/api/v1/auth/refresh

# 5. Live SSE portal health stream
curl -N http://localhost:8080/api/v1/stream/portals
```

---

## Screenshots

*No screenshots committed yet. Capture and place images in `docs/screenshots/` for:*
- Live Portal Health Dashboard (`/`)
- Active Sarkari Exams Catalog (`/exams`)
- Smart Eligibility Matcher (`/eligibility`)
- Document Validator Studio (`/tools/document-validator`)

---

## Security & Notes
- Access tokens live strictly in memory (never `localStorage` or `sessionStorage`).
- Refresh tokens, password reset tokens, and email verification tokens are stored SHA-256 hashed in PostgreSQL.
- Never commit `.env`, `.env.local`, or real production credentials — always replace dev defaults via environment variables or a secret manager in production.
- See `backend/README.md` for additional backend architecture notes.
