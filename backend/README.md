# GoPing Backend Monorepo (Part 1)

Multi-module Maven project using **Java 21**, **Spring Boot 3.4.x**, **Spring Cloud Gateway**, **PostgreSQL 16** (logical database-per-service via 5 schemas), **Redis 7**, **Apache Kafka (KRaft mode — no ZooKeeper)**, and **MinIO**.

## Modules

| Module | Schema | Port | Purpose |
| --- | --- | --- | --- |
| `common-events` | — | — | Versioned Kafka event envelope (`schemaVersion: 1`) & topic/payload contracts |
| `api-gateway` | — | `8080` | Spring Cloud Gateway: header sanitization, JWT + Redis blacklist check, CORS, Redis rate limiter, 5 MB upload cap |
| `auth-service` | `auth_schema` | `8081` | BCrypt auth, short-lived JWT (`jti`), rotating HttpOnly refresh cookie, Redis logout blacklist, student profile CRUD |
| `portal-poller-service` | `poller_schema` | `8082` | Non-blocking `WebClient` poller, Resilience4j circuit breaker, Redis distributed locks, anti-flapping hysteresis, JDBC `batchUpdate`, transactional Kafka outbox |

## 1. Start Infrastructure (Lightweight Default)

```bash
cd backend
cp .env.example .env
docker compose up -d
```

Optional Prometheus + Grafana observability stack:

```bash
docker compose --profile observability up -d
```

Services booted by default:
- PostgreSQL 16 (`localhost:5432`) — `init-db.sql` creates `auth_schema`, `poller_schema`, `exam_schema`, `doc_schema`, `notif_schema`
- Redis 7.4 (`localhost:6379`)
- Kafka 3.9 KRaft (`localhost:9092`, zero ZooKeeper)
- MinIO (`localhost:9000` API, `localhost:9001` Console) — `minio-init` creates `goping-docs` bucket with a **1-day (24h) auto-delete lifecycle rule**
- Mailpit (`localhost:1025` SMTP, `http://localhost:8025` Web UI)

## 2. Build & Run Unit Tests (Java 21)

Ensure `JAVA_HOME` points to JDK 21:

```bash
mvn clean test
```

*(Note: `PortalPollerIntegrationTest` uses Testcontainers for PostgreSQL + Redis + Kafka and automatically skips if Docker is not running locally.)*

## 3. Run Services Locally

```bash
# Terminal 1 — API Gateway
mvn -pl api-gateway spring-boot:run

# Terminal 2 — Auth Service
mvn -pl auth-service spring-boot:run

# Terminal 3 — Portal Poller Service
mvn -pl portal-poller-service spring-boot:run
```

## 4. Connect Frontend

In the root Next.js `.env.local`, switch mock mode off:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
NEXT_PUBLIC_USE_MOCKS=false
```
