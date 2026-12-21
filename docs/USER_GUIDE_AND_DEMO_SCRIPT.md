# User Guide & Judge Demo Script

This walkthrough takes approximately **4 minutes** and covers every scenario and safety guarantee in Safe SOS (SachetSetu).

## Before You Start

1. Start the app with `npm start` and open `http://localhost:3000`.
2. (Optional) To start from a clean slate after practicing, run `npm run reset-db` and restart `npm start`.

---

## Step 1 — Citizen View (Delhi Fast-Onset Advisory & Multilingual Voice)

1. Stay on the **Citizen** tab.
2. Observe the pre-approved **Minto Bridge & ITO Underpass Waterlogging** card:
   - Provenance pill: `Human Verified`
   - 4-part structure: **What is happening**, **Where & duration**, **Top 3 immediate actions**, **Help & next update time**.
   - Exact **SMS Fallback Payload** with live character count (≤160 chars) plus **Copy SMS** and **Share** controls.
3. Click **हिन्दी** and then **मराठी** in the top bar to switch the full 4-part card and SMS fallback payload cleanly.
4. Click **Read Aloud** to hear Web Speech API readout (depends on browser/OS installed voices).

---

## Step 2 — Offline Queue & Zero-Network Sync

1. Click **Simulate Offline** in the top bar. An amber **Offline Queue** banner appears.
2. Scroll down to **Report Status (Works Offline)**, enter an area (e.g., `ITO Gate 4`), and click **Waterlogged** or **Need Tanker**.
3. Notice the ping immediately appears in the **Offline Queue** table while cached advisories and helplines remain fully readable.
4. Click **Reconnect** in the top bar. The queued ping automatically syncs to the backend and clears from the local queue.
5. Open **Coordinator → Citizen Feedback** to confirm the synced ping appears tagged `Community Unverified`.

---

## Step 3 — False-Alarm Safeguard (HITL Enforcement)

1. Go to **Coordinator → Signals & HITL Gate**.
2. Select **Rohini Sector 7 Drain Level Spike (Single Sensor)** (`HELD`, `1 source`, `LOW` confidence).
3. Try clicking **Approve & Dispatch** without filling in the override reason or checking confirmation.
   - The backend **strictly rejects** the dispatch and records `DISPATCH_BLOCKED_HITL` in the immutable audit log.
4. Check **Immutable Audit Log** to show judges the blocked attempt is permanently logged.
5. Click **Reject** on the Rohini spike to close out the false alarm cleanly.

---

## Step 4 — North Maharashtra Slow-Onset Scenario (Jalgaon / Dhule Tanker Dispatch)

1. In **Coordinator → Signals & HITL Gate**, select **Jalgaon–Dhule Ward Tanker Schedule & Rationing** (`5 sources`, `HIGH` confidence, `AI Draft - Unsent`).
2. Adjust **Radius (km)** or trim an SMS line to demonstrate the live **≤160 character** counter.
3. Enter a **Human Approver Name / Role** (e.g., `District Officer — Jalgaon`), check the confirmation box, and click **Approve & Dispatch**.
4. Switch back to **Citizen** (and toggle **मराठी**) to show the approved Jalgaon/Dhule tanker card is now live for citizens.

---

## Step 5 — One-Click All Clear / Correction Broadcast

1. Return to **Coordinator → Signals & HITL Gate** and select the approved **Minto Bridge & ITO Underpass Waterlogging** card.
2. Scroll to **Post-Broadcast Controls**, type a brief note (e.g., `Water receded; underpass reopened.`), confirm the approver name and checkbox, and click **Issue All Clear**.
3. Switch to **Citizen** to show the linked `All Clear` advisory superseding the earlier warning.

---

## Step 6 — Simulated Offline Bridge Panel

1. Open **Coordinator → Offline Bridge Simulator**.
2. Point out the three-tier pipeline:
   - **Offline PWA Cache** (Service Worker + IndexedDB count)
   - **SMS Gateway Queue** (exact ≤160-character EN/HI/MR payloads queued on every approval)
   - **LoRa / BLE Relay Packet Inspector** (compact IN865 frames ≤242 bytes with CRC-16 checksum & hex preview)
3. Walk through the **Non-Technical Setup Path** section explaining how the prototype runs with zero hardware today, scales with optional ₹1,500 ESP32/LoRa nodes, and respects the regulated carrier boundary for SACHET/Cell Broadcast.
