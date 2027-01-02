---
title: "Build a Real-Time AI Streaming Pipeline with Redpanda, Quix Streams, Neutrino-2 & DuckDB"
description: "A hands-on, Docker-based tutorial showing how to process support tickets in real time—combining deterministic SLA rules, local LLM triage with dead-letter queue (DLQ) error handling, and live SQL analytics in DuckDB."
pubDate: 2027-01-01
tags: ["data engineering", "streaming data pipeline", "llm"]
---
Modern applications generate events continuously—user signups, payments, clicks, and support tickets. Instead of waiting until midnight to process them in a giant batch job, **streaming pipelines** process each event the moment it arrives.

In this tutorial, you will learn the core concepts behind event-driven streaming, understand how this repository's pipeline fits together, and run a complete local demo that combines:

- **Redpanda** (Kafka-compatible event broker)
- **Quix Streams** (Python stream processing)
- **Neutrino-2** (local LLM for structured JSON triage)
- **DuckDB** (fast embedded analytical database)

---

## 1. High-Level Concepts

### Batch vs. Streaming
- **Batch processing** collects data over time (e.g., hourly or nightly) and processes it all at once. Great for historical reports, slow for urgent alerts.
- **Stream processing** handles one event at a time in near real time. Great for fraud detection, live dashboards, and urgent support ticket routing.

### Topics, Keys, and Consumer Groups
- A **topic** is an append-only log of events, similar to a named stream (for example, `tickets.raw`).
- A **key** (here, `ticket_id`) identifies an event and ensures related events stay ordered in the same partition.
- A **consumer group** is a named reader (like `ticket-processor-v1` or `ticket-triage-v1`). Because each service uses its own consumer group, **multiple services can read the exact same topic independently** without stealing messages from one another.

### Deterministic Processing vs. LLM Enrichment
Not every task needs an AI model:
1. **Deterministic processing** is fast, cheap, and exact—perfect for validating required fields, normalizing text, and calculating SLA deadlines (`sla_hours`, `sla_deadline`).
2. **LLM enrichment** understands unstructured human text—perfect for reading a customer's message and extracting structured triage data (`category`, `sentiment`, `urgency`, `summary`, and `routing_queue`).

Splitting these into two stages keeps your fast, reliable rules separate from slower, probabilistic AI calls.

### Dead-Letter Queue (DLQ)
When a downstream service fails (for example, the LLM is down, times out, or returns invalid JSON), you don't want the entire pipeline to crash or stall. Instead, the worker wraps the failed message with error metadata and sends it to a **Dead-Letter Queue (`tickets.dlq`)**. You can inspect the failure, fix the root cause, and replay the original ticket later.

### Single-Writer Analytical Sink (DuckDB)
DuckDB is a lightweight, high-speed analytical database stored in a single file (`./data/tickets.duckdb`). Because DuckDB expects a single writer at a time, this demo uses **one** `duckdb-sink` container to write both `processed_tickets` and `enriched_tickets`. Any notebook, script, or CLI query simply opens the file with `read_only=True`.

---

## 2. Pipeline Architecture

Here is the end-to-end data flow of the demo:

```mermaid
flowchart LR
    P["ticket-producer\n(Python + Faker)"] --> RAW[("tickets.raw")]
    RAW --> SP["stream-processor\n(Quix Streams)"]
    SP --> PROC[("tickets.processed")]

    PROC --> LLM["llm-triage\n(group: ticket-triage-v1)"]
    LLM -->|"Valid JSON"| ENR[("tickets.enriched")]
    LLM -->|"Timeout / Error / Bad JSON"| DLQ[("tickets.dlq")]

    PROC --> SINK["duckdb-sink\n(group: duckdb-sink-v1)"]
    ENR --> SINK
    SINK --> DB[("DuckDB\n/data/tickets.duckdb")]
```

Notice how `tickets.processed` feeds **two** independent consumers:
1. `llm-triage` (adds AI triage fields and sends to `tickets.enriched` or `tickets.dlq`).
2. `duckdb-sink` (stores both `processed_tickets` and `enriched_tickets` into DuckDB).

### What Happens Inside `llm-triage`

```mermaid
sequenceDiagram
    participant T as tickets.processed
    participant W as llm-triage worker
    participant M as Neutrino-2 (host:8000)
    participant E as tickets.enriched
    participant D as tickets.dlq

    T->>W: Read processed ticket
    W->>M: POST /v1/chat/completions (timeout=30s)
    alt Valid JSON with required fields
        M-->>W: {category, sentiment, urgency, summary, routing_queue}
        W->>E: Publish enriched ticket
    else Timeout, connection error, or invalid JSON
        M-->>W: Error / malformed output
        W->>D: Publish error metadata + original_ticket
    end
```

---

## 3. Running the Demo

### Prerequisites
- Docker Desktop (with Docker Compose)
- *(Optional for live LLM enrichment)* `fermion` CLI on macOS Apple Silicon to serve **Neutrino-2** locally on port `8000`

### Step 1: Configure Environment Variables
Copy the example configuration file:

```bash
cp .env.example .env
```

Key settings in `.env`:
- `EVENT_INTERVAL_SEC=1.5` — how often the producer generates a new support ticket.
- `LLM_BASE_URL=http://host.docker.internal:8000/v1` — where Docker containers reach Neutrino-2 on your host machine.
- `LLM_TIMEOUT_SEC=30` — how long to wait for the LLM before routing a ticket to `tickets.dlq`.

### Step 2: Start Neutrino-2 (Optional)
If you want live AI triage into `tickets.enriched`, start Neutrino-2 on your host machine:

```bash
fermion serve neutrino-2 --host 0.0.0.0 --port 8000 --api-key "local-neutrino-key"
```

> **Tip:** If you skip this step, the pipeline still runs! Failed LLM calls will safely route to `tickets.dlq`, which is a great way to see dead-letter handling in action.

### Step 3: Start the Streaming Stack
Build and launch all services with Docker Compose:

```bash
docker compose up -d --build
```

This starts:
- `redpanda` and `redpanda-init` (creates `tickets.raw`, `tickets.processed`, `tickets.enriched`, and `tickets.dlq`)
- `console` (Redpanda Console UI at `http://localhost:8080`)
- `ticket-producer`
- `stream-processor`
- `llm-triage`
- `duckdb-sink`

### Step 4: Watch the Data Flow
Open **Redpanda Console** in your browser at `http://localhost:8080` to browse topics and messages visually, or inspect them from the terminal:

```bash
# Raw tickets from Faker
docker exec redpanda rpk topic consume tickets.raw -n 3 --brokers redpanda:9092

# Normalized tickets with SLA deadlines
docker exec redpanda rpk topic consume tickets.processed -n 3 --brokers redpanda:9092

# AI-triaged tickets (when Neutrino-2 is running)
docker exec redpanda rpk topic consume tickets.enriched -n 3 --brokers redpanda:9092

# Failed triage events (if Neutrino-2 is down or returns invalid JSON)
docker exec redpanda rpk topic consume tickets.dlq -n 3 --brokers redpanda:9092
```

### Step 5: Query DuckDB (Read-Only)
Because `duckdb-sink` is actively writing to `./data/tickets.duckdb`, always query it in **read-only mode**:

```bash
docker exec duckdb-sink python -c "
import duckdb
con = duckdb.connect('/data/tickets.duckdb', read_only=True)
print('processed_tickets:', con.execute('SELECT COUNT(*) FROM processed_tickets').fetchone()[0])
print('enriched_tickets:', con.execute('SELECT COUNT(*) FROM enriched_tickets').fetchone()[0])
"
```

Or run analytical SQL joining both tables:

```sql
SELECT
    p.ticket_id,
    p.customer_tier,
    p.sla_hours,
    e.category,
    e.sentiment,
    e.urgency,
    e.routing_queue,
    e.summary
FROM processed_tickets p
JOIN enriched_tickets e USING (ticket_id)
ORDER BY e.enriched_at DESC
LIMIT 10;
```

### Step 6: Stopping the Demo
Stop an individual service anytime:

```bash
docker compose stop ticket-producer
docker compose stop stream-processor
docker compose stop llm-triage
docker compose stop duckdb-sink
```

Or shut down the entire stack:

```bash
docker compose down
```

---

## 4. Conclusion

In this tutorial, you built and ran a complete, production-inspired streaming architecture on your laptop:

- **Decoupled ingestion:** `ticket-producer` publishes events without knowing who consumes them.
- **Reliable deterministic rules:** `stream-processor` (Quix Streams) validates data and assigns SLA deadlines quickly and predictably.
- **Resilient AI enrichment:** `llm-triage` enriches tickets with **Neutrino-2** and isolates errors in `tickets.dlq` so the stream never stalls.
- **Simple analytics:** `duckdb-sink` persists both stages into a single DuckDB file for instant SQL analysis.

### Ideas to Explore Next
- **Replay the DLQ:** Stop Neutrino-2 to collect a few messages in `tickets.dlq`, start it back up, and replay `original_ticket` back into `tickets.processed`.
- **Add a new consumer:** Create a second consumer group on `tickets.enriched` to send Slack/email alerts for `urgency == "critical"` tickets.
- **Build a dashboard:** Point Streamlit or Jupyter at `./data/tickets.duckdb` (`read_only=True`) to chart ticket volume by category and SLA tier in real time.
