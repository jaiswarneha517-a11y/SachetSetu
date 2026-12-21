# Architecture — Safe SOS (SachetSetu)

## 1. End-to-End System Diagram

```mermaid
flowchart LR
    subgraph Sources["Incoming Hazard Signals (Simulated)"]
        S1["IMD / Rain Radar"]
        S2["Civic Drain / Reservoir Sensors"]
        S3["CPCB AQI / Heat Feed"]
        S4["Citizen Feedback Reports"]
    end

    subgraph Backend["Local-First Backend (Node.js + SQLite)"]
        D["Deterministic AI Drafter<br/>(Optional LLM Env Hook)"]
        G["HITL Approval Gate<br/>(Strict Server Enforcement)"]
        DB[("SQLite DB<br/>alerts · feedback · sms_queue")]
        AL[("Immutable Audit Log<br/>BEFORE UPDATE/DELETE ABORT")]
    end

    subgraph Coordinator["Coordinator Console (Web)"]
        C1["Draft & Geo-Fence Editor"]
        C2["Approve / Hold / Reject<br/>Correction / All Clear"]
        C3["Offline Bridge Simulator"]
    end

    subgraph Delivery["Zero-Internet Delivery Tiers"]
        T1["Tier 1: Offline PWA Cache<br/>(Service Worker + IndexedDB)"]
        T2["Tier 2: SMS Gateway Queue<br/>(<= 160 chars EN/HI/MR)"]
        T3["Tier 3: LoRa / BLE Relay<br/>(IN865 <= 242B frame)"]
        T4["Carrier Boundary:<br/>SACHET / Cell Broadcast"]
    end

    Sources --> D
    D -->|"AI Draft - Unsent"| G
    C1 --> G
    C2 --> G
    G -->|"Blocked (400/403) if unapproved<br/>or single-source hold"| AL
    G -->|"Approved (Human Verified)"| DB
    G --> AL
    DB --> T1
    DB --> T2
    T2 --> T3
    T3 -.->|"Requires telecom operator<br/>authorization"| T4
    T1 <-->|"Queued offline pings<br/>sync on reconnect"| S4
```

## 2. Data Flow & Human-in-the-Loop (HITL) Gate Rules

All drafting happens into a non-public state (`DRAFT` or `HELD`, provenance `AI Draft - Unsent`). Citizens **only** receive rows returned by `GET /api/alerts?view=citizen`, which filters strictly to `APPROVED`, `CORRECTION`, and `ALL_CLEAR`.

The server-side gate (`server/hitl.js` -> `validateDispatchGate`) rejects a broadcast with HTTP `403` or `400` unless **all** conditions pass:

1. **Named Human Approver:** `approver` must be a non-empty string identifying the reviewing officer/role.
2. **Explicit Confirmation:** `approval_confirmed` must be strictly boolean `true`.
3. **High-Severity Enforcement:** Unapproved high-severity broadcasts (including direct `POST /api/broadcast` attempts) are rejected (`403`) and recorded as `DISPATCH_BLOCKED_HITL` in the immutable audit log.
4. **Low-Confidence Hold Rule:** Any signal with fewer than 2 independent sources (`evidence_count < 2`) is automatically assigned `confidence: 'LOW'` and `status: 'HELD'`. Dispatching a held signal requires a non-empty `override_reason` documenting manual verification.
5. **SMS Payload Limit:** Every English, Hindi, and Marathi SMS payload is strictly checked to be `1..160` characters on both client and server.

## 3. Immutable Audit Log

The `audit_log` table in SQLite enforces append-only immutability at the database engine level using triggers:

```sql
CREATE TRIGGER audit_log_no_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'Audit log is immutable');
END;

CREATE TRIGGER audit_log_no_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'Audit log is immutable');
END;
```

Every draft creation, edit, blocked dispatch attempt, hold, rejection, approval, override, correction, all-clear, and offline queue sync appends an entry containing `approver`, `created_at`, `evidence_count`, `geo_zone`, `severity`, `action`, and `details`.

## 4. CAP-Inspired Alert Schema

Each alert record mirrors the Common Alerting Protocol (CAP) concepts while staying compact enough for local SQLite, IndexedDB, SMS, and LoRa relay frames:

| Field | Description |
| --- | --- |
| `id` | Stable alert identifier (e.g. `del-flood-01`) |
| `scenario` | Operational context (`Delhi (Fast-Onset)`, `North Maharashtra (Slow-Onset)`, `False-Alarm Safeguard`) |
| `hazard_type` | Event category (`Flash Flood & Waterlogging`, `Heat & AQI-GRAP`, `Water Stress & Tanker Dispatch`) |
| `severity` | `HIGH`, `MODERATE`, `LOW`, `ALL_CLEAR` |
| `status` | `DRAFT`, `HELD`, `APPROVED`, `REJECTED`, `CORRECTION`, `ALL_CLEAR` |
| `provenance` | Strictly one of: `AI Draft - Unsent`, `Human Verified`, `Official Feed`, `Community Unverified` |
| `geo_zone`, `radius_km` | Human-readable affected area and blast radius |
| `duration` | Expected validity window |
| `evidence_count`, `confidence` | Independent source count and computed confidence (`HIGH` / `MEDIUM` / `LOW`) |
| `card_en`, `card_hi`, `card_mr` | 4-part advisory objects (`what`, `where_duration`, `actions[3]`, `help_next`) |
| `sms_en`, `sms_hi`, `sms_mr` | Exact ≤160-character SMS fallback strings |
| `supersedes_id` | Links `CORRECTION` / `DOWNGRADE` / `ALL_CLEAR` broadcasts to parent alert |
| `approver`, `approved_at` | Named human sign-off metadata |

## 5. Zero-Internet Mobile Connection Architecture

SachetSetu separates **what works today with zero hardware** from **field relay hardware** and **regulated carrier broadcast**:

1. **Tier 1 — Offline PWA Cache (Zero Hardware, Implemented):**
   - Service Worker (`public/sw.js`) caches the application shell and last-known `GET /api/*` responses.
   - IndexedDB (`public/js/idb.js`) persists approved 4-part cards, emergency helplines, and the `offline_queue` for two-way citizen pings (`Safe`, `Waterlogged`, `Need Tanker`, `False Report`).
   - On reconnect, `POST /api/feedback/sync` performs idempotent batch sync using `client_id` deduplication.

2. **Tier 2 — SMS Fallback Gateway Queue (Simulated in App):**
   - Every approved dispatch or correction queues compact ≤160-character GSM payloads in `sms_gateway_queue` for EN, HI, and MR.
   - Citizens can also view, copy, and share the exact ≤160-character payload directly from any card.
   - In production, a municipal connector (CDAC/NIC/carrier bulkhead) drains this queue to reach feature phones without mobile data.

3. **Tier 3 — Optional LoRa / BLE Community Relay (Simulated Packet Inspector):**
   - Approved alerts are serialized into compact IN865 (865–867 MHz ISM) frames (≤242 bytes) with CRC-16 checksums and hex previews in `server/db.js` (`buildLoraPacket`).
   - Field teams can optionally pair low-cost ESP32/LoRa hardware at a control room or shelter to forward these frames over BLE to nearby phones inside cellular dead zones.

4. **Carrier Boundary — SACHET / NDMA Cell Broadcast:**
   - True nationwide Cell Broadcast (`CMAS`/`ETWS`/NDMA SACHET) operates over regulated telecom radio networks and requires government/carrier authorization. SachetSetu explicitly sits **upstream** as the hyperlocal drafting, verification, translation, and offline-delivery layer rather than claiming unauthorized carrier access.
