# SachetSetu — Safe SOS

Hyperlocal emergency and everyday safety prototype built on a zero-cost, offline-first, Human-in-the-Loop (HITL) architecture. Runs 100% locally with **zero paid API keys** and **zero external package installation required** (uses Node.js built-in HTTP server and `node:sqlite`, plus a standard offline PWA frontend with Service Worker, IndexedDB, and Web Speech API).

## Requirements

- **Node.js 22.5+** (tested on Node 24.20.0)
- Any modern browser (Chrome, Edge, Safari, Firefox)

No database server, cloud account, or API key is needed.

## Quickstart (Copy-Paste Commands)

Open a terminal in the project directory (the folder containing `package.json`).

### Windows (PowerShell)

```powershell
npm start
```

### macOS / Linux

```bash
npm start
```

Open **http://localhost:3000** in your browser.

### Reset Demo Data

To wipe the local SQLite database and reload the pre-seeded Delhi, North Maharashtra, and False-Alarm Safeguard scenarios:

```bash
npm run reset-db
```

### Run Automated Tests

```bash
npm test
```

## Open on a Real Phone Over Local Wi-Fi

1. Connect your laptop and phone to the **same Wi-Fi network** (or use your phone's mobile hotspot).
2. Find your laptop's local IP address:
   - **Windows:** run `ipconfig` and look for `IPv4 Address` (e.g., `192.168.1.42`).
   - **macOS:** run `ipconfig getifaddr en0`.
   - **Linux:** run `hostname -I`.
3. Keep `npm start` running on your laptop (the server binds to `0.0.0.0:3000`).
4. On your phone's browser, open `http://<YOUR-IP>:3000` (for example, `http://192.168.1.42:3000`).
5. **Tip for judges:** Once the page loads on the phone, tap **Simulate Offline** (or turn on Airplane Mode) to prove cached 4-part cards, helplines, and queued pings work with zero network and sync on reconnect.

> **Note:** On plain `http://` LAN addresses, browsers restrict full Service Worker install prompts and Web Share to `localhost` or `https://`. Cached IndexedDB cards, language switching, SMS copy, and the **Simulate Offline** queue work on both `localhost` and LAN Wi-Fi.

## Optional LLM Drafting Hook

By default, SachetSetu uses a deterministic local AI drafter (`server/ai-drafter.js`) supporting English, Hindi, and Marathi with exact ≤160-character SMS payloads. To connect an OpenAI-compatible endpoint (such as local Ollama), copy `.env.example` and set:

```bash
SACHETSETU_LLM_URL=http://localhost:11434/v1/chat/completions
SACHETSETU_LLM_MODEL=llama3.2
SACHETSETU_LLM_API_KEY=
```

If unset or unreachable, the app falls back cleanly to the deterministic local drafter.

## Simulated Data Notice

All pre-seeded hazard signals (Delhi flash flood, Delhi heat/AQI-GRAP commute advisory, North Maharashtra Jalgaon/Dhule water stress & tanker dispatch, and Rohini Sector 7 single-sensor spike) are **simulated** and clearly labeled `Simulated Feed` in the Coordinator Console.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System diagram, HITL gate rules, CAP-inspired schema, and zero-internet mobile architecture.
- [docs/USER_GUIDE_AND_DEMO_SCRIPT.md](docs/USER_GUIDE_AND_DEMO_SCRIPT.md) — Step-by-step judge demo walkthrough.
- [docs/PRESENTATION_ALIGNMENT.md](docs/PRESENTATION_ALIGNMENT.md) — Traceability mapping and source reconciliation.
