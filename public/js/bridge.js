import { fetchBridgeState } from './api.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function renderBridgePanel(container) {
  container.innerHTML = `<p class="muted">Loading offline bridge state...</p>`;
  let state;
  try {
    state = await fetchBridgeState();
  } catch (err) {
    container.innerHTML = `<div class="error-box">Could not load bridge state: ${esc(err.message)}</div>`;
    return;
  }

  const smsRows = (state.sms_queue || [])
    .map(
      (m) => `
      <tr>
        <td><span class="pill">${esc(m.language.toUpperCase())}</span></td>
        <td class="sms-payload">${esc(m.payload)}</td>
        <td class="tabular">${m.char_count}/160</td>
        <td>${esc(m.status)}</td>
      </tr>`
    )
    .join('');

  const loraBlocks = (state.lora_packets || [])
    .map(
      (p) => `
      <div class="card">
        <div class="card-meta">
          <strong>${esc(p.packet_id)}</strong>
          <span class="pill ${p.fits_single_frame ? 'pill-verified' : 'pill-high'}">
            ${p.byte_length}/${p.max_frame_bytes} bytes
          </span>
        </div>
        <div class="muted">${esc(p.protocol)} · ${esc(p.frequency_band)} · CRC16 ${esc(p.checksum_crc16)}</div>
        <pre class="code-block">${esc(JSON.stringify(p.payload_json, null, 2))}</pre>
        <pre class="code-block">HEX: ${esc(p.payload_hex)}</pre>
      </div>`
    )
    .join('');

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Simulated Offline Bridge</h2>
        <p class="section-note">Shows how approved advisories reach phones with zero internet. Simulated locally — no hardware or paid gateway required.</p>
      </div>
    </div>

    <div class="bridge-pipeline">
      <div class="bridge-stage">
        <div class="bridge-stage-title">1. Offline PWA Cache</div>
        <div class="bridge-stage-val">${state.cached_advisory_count}</div>
        <div class="muted">Approved cards cached via Service Worker &amp; IndexedDB for airplane-mode access.</div>
      </div>
      <div class="bridge-stage">
        <div class="bridge-stage-title">2. SMS Gateway Queue</div>
        <div class="bridge-stage-val">${(state.sms_queue || []).length}</div>
        <div class="muted">Exact &le;160-character GSM payloads queued per dispatch (EN / HI / MR).</div>
      </div>
      <div class="bridge-stage">
        <div class="bridge-stage-title">3. LoRa / BLE Relay Frame</div>
        <div class="bridge-stage-val">${(state.lora_packets || []).length}</div>
        <div class="muted">Compact IN865 sub-GHz frames (&le;242 bytes) for volunteer field relay nodes.</div>
      </div>
    </div>

    <section class="card">
      <h3 class="card-title">SMS Gateway Queue (Simulated)</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Lang</th><th>Payload</th><th>Chars</th><th>Status</th></tr></thead>
          <tbody>${smsRows || '<tr><td colspan="4" class="muted">No SMS payloads queued yet.</td></tr>'}</tbody>
        </table>
      </div>
    </section>

    <section style="margin-bottom:20px;">
      <h3 class="card-title">LoRa / BLE Relay Packet Inspector (Simulated)</h3>
      ${loraBlocks || '<div class="card"><p class="muted">No approved alerts available to serialize.</p></div>'}
    </section>

    <section class="card">
      <h3 class="card-title">Non-Technical Setup Path (Optional Hardware)</h3>
      <ol class="action-list">
        <li><strong>Tier 1 — Zero Hardware (Default):</strong> Devices open Safe SOS once on Wi-Fi or mobile data; the Service Worker and IndexedDB store cards, helplines, and queued pings for full offline use.</li>
        <li><strong>Tier 2 — SMS Fallback:</strong> Coordinators approve &le;160-character messages which are pushed through any municipal SMS gateway (e.g., CDAC/NIC/carrier bulkhead) to reach basic feature phones without data.</li>
        <li><strong>Tier 3 — Optional LoRa/BLE Community Relay:</strong> Pair a low-cost IN865 ESP32/LoRa node (~₹1,500) running Meshtastic-style firmware at the district control room; it broadcasts the compact JSON frame shown above to nearby BLE-paired phones inside dead zones.</li>
        <li><strong>Carrier Boundary:</strong> Nationwide Cell Broadcast (SACHET/NDMA CAP) requires telecom operator authorization and cannot be triggered from an open laptop prototype.</li>
      </ol>
    </section>
  `;
}
