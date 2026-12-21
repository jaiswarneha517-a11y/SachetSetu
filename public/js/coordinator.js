import {
  fetchAllAlerts,
  fetchFeedbackQueue,
  fetchAuditLog,
  createDraftSignal,
  updateAlertDraft,
  dispatchAlert,
  holdAlert,
  rejectAlert,
  issueCorrection,
} from './api.js';
import { renderBridgePanel } from './bridge.js';

let activeTab = 'signals';
let selectedAlertId = null;

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function provPill(prov) {
  if (prov === 'Human Verified') return '<span class="pill pill-verified">Human Verified</span>';
  if (prov === 'Official Feed') return '<span class="pill pill-official">Official Feed</span>';
  if (prov === 'Community Unverified') return '<span class="pill pill-community">Community Unverified</span>';
  return `<span class="pill pill-draft">${esc(prov)}</span>`;
}

export async function renderCoordinatorView(root) {
  let alerts = [];
  let feedback = [];
  let audit = [];

  try {
    [alerts, feedback, audit] = await Promise.all([
      fetchAllAlerts(),
      fetchFeedbackQueue(),
      fetchAuditLog(),
    ]);
  } catch (err) {
    root.innerHTML = `<div class="container"><div class="error-box">Coordinator Console requires backend connectivity: ${esc(err.message)}</div></div>`;
    return;
  }

  if (!selectedAlertId && alerts.length > 0) {
    const heldOrDraft = alerts.find((a) => a.status === 'DRAFT' || a.status === 'HELD');
    selectedAlertId = (heldOrDraft || alerts[0]).id;
  }

  root.innerHTML = `
    <div class="container">
      <div class="section-header">
        <div>
          <h1 class="section-title">Coordinator Console</h1>
          <p class="section-note">Human-in-the-Loop review gate. Simulated hazard feeds are labeled explicitly. Unapproved high-severity broadcasts are blocked by backend policy.</p>
        </div>
      </div>

      <div class="coord-tabs" role="tablist">
        <button type="button" class="coord-tab" data-tab="signals" aria-selected="${activeTab === 'signals'}">Signals &amp; HITL Gate (${alerts.length})</button>
        <button type="button" class="coord-tab" data-tab="feedback" aria-selected="${activeTab === 'feedback'}">Citizen Feedback (${feedback.length})</button>
        <button type="button" class="coord-tab" data-tab="audit" aria-selected="${activeTab === 'audit'}">Immutable Audit Log (${audit.length})</button>
        <button type="button" class="coord-tab" data-tab="bridge" aria-selected="${activeTab === 'bridge'}">Offline Bridge Simulator</button>
      </div>

      <div id="coord-panel"></div>
    </div>
  `;

  root.querySelectorAll('.coord-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab');
      renderCoordinatorView(root);
    });
  });

  const panel = root.querySelector('#coord-panel');
  if (activeTab === 'bridge') {
    await renderBridgePanel(panel);
    return;
  }
  if (activeTab === 'feedback') {
    renderFeedbackTab(panel, feedback);
    return;
  }
  if (activeTab === 'audit') {
    renderAuditTab(panel, audit);
    return;
  }

  renderSignalsTab(panel, root, alerts);
}

function renderSignalsTab(panel, root, alerts) {
  const selected = alerts.find((a) => a.id === selectedAlertId) || alerts[0];

  const listHtml = alerts
    .map((a) => {
      const sevCls = a.severity === 'HIGH' ? 'pill-high' : a.severity === 'ALL_CLEAR' ? 'pill-clear' : '';
      return `
        <button type="button" class="signal-item" data-select="${esc(a.id)}" aria-current="${selected && selected.id === a.id}">
          <div class="pill-group">
            ${provPill(a.provenance)}
            <span class="pill ${sevCls}">${esc(a.status)}</span>
            ${a.is_simulated ? '<span class="pill pill-community">Simulated Feed</span>' : ''}
          </div>
          <div class="signal-item-title">${esc(a.title)}</div>
          <div class="signal-item-sub">${esc(a.scenario)} · ${a.evidence_count} source(s) · ${esc(a.radius_km)} km</div>
        </button>
      `;
    })
    .join('');

  const detailHtml = !selected
    ? `<div class="card"><p class="muted">Select a signal to inspect.</p></div>`
    : `
      <div class="card">
        <div class="card-meta">
          <div class="pill-group">
            ${provPill(selected.provenance)}
            <span class="pill ${selected.severity === 'HIGH' ? 'pill-high' : selected.severity === 'ALL_CLEAR' ? 'pill-clear' : ''}">${esc(selected.severity)}</span>
            <span class="pill">${esc(selected.status)}</span>
          </div>
          <span class="muted tabular">Evidence: ${selected.evidence_count} source(s) · Confidence: ${esc(selected.confidence)}</span>
        </div>

        <h2 class="card-title">${esc(selected.title)}</h2>
        <p class="muted" style="margin-top:-6px;">${esc(selected.sources_summary || '')}</p>

        ${selected.confidence === 'LOW' || selected.status === 'HELD'
          ? `<div class="hold-box"><strong>Low-Confidence Hold:</strong> ${esc(selected.hold_reason || 'Single-source spike held pending corroboration.')}</div>`
          : ''}

        <div class="row-inline">
          <div class="field" style="flex:2; min-width:220px;">
            <label for="ed-zone">Geo-Fence Zone</label>
            <input id="ed-zone" class="input" value="${esc(selected.geo_zone)}" />
          </div>
          <div class="field" style="width:120px;">
            <label for="ed-radius">Radius (km)</label>
            <input id="ed-radius" class="input tabular" type="number" step="0.5" min="0.5" value="${esc(selected.radius_km)}" />
          </div>
          <div class="field" style="width:120px;">
            <label for="ed-evidence">Sources</label>
            <input id="ed-evidence" class="input tabular" type="number" min="1" value="${esc(selected.evidence_count)}" />
          </div>
        </div>

        <div class="field">
          <label for="ed-sms-en">
            SMS Payload (English) —
            <span id="cnt-en" class="char-counter ${selected.sms_en.length > 160 ? 'char-over' : ''}">${selected.sms_en.length}/160</span>
          </label>
          <textarea id="ed-sms-en" class="textarea mono-input">${esc(selected.sms_en)}</textarea>
        </div>
        <div class="field">
          <label for="ed-sms-hi">
            SMS Payload (Hindi) —
            <span id="cnt-hi" class="char-counter ${selected.sms_hi.length > 160 ? 'char-over' : ''}">${selected.sms_hi.length}/160</span>
          </label>
          <textarea id="ed-sms-hi" class="textarea mono-input">${esc(selected.sms_hi)}</textarea>
        </div>
        <div class="field">
          <label for="ed-sms-mr">
            SMS Payload (Marathi) —
            <span id="cnt-mr" class="char-counter ${selected.sms_mr.length > 160 ? 'char-counter char-over' : ''}">${selected.sms_mr.length}/160</span>
          </label>
          <textarea id="ed-sms-mr" class="textarea mono-input">${esc(selected.sms_mr)}</textarea>
        </div>

        <div class="row-inline" style="margin-bottom:8px;">
          <div class="field" style="flex:1; min-width:200px;">
            <label for="ed-approver">Human Approver Name / Role</label>
            <input id="ed-approver" class="input" type="text" placeholder="e.g. Duty Officer — DDMA" value="${esc(selected.approver || '')}" />
          </div>
          <div class="field" style="flex:1; min-width:200px;">
            <label for="ed-override">Hold Override / Rejection Note</label>
            <input id="ed-override" class="input" type="text" placeholder="Required only to override a low-confidence hold" />
          </div>
        </div>

        <label class="checkbox-row">
          <input type="checkbox" id="ed-confirm" />
          <span>I have reviewed the evidence, geo-fence, and &le;160-character SMS payloads and authorize human-verified dispatch.</span>
        </label>

        <div class="card-actions">
          <button type="button" class="btn" id="btn-save-draft">Save Draft Edits</button>
          <button type="button" class="btn btn-primary" id="btn-approve">Approve &amp; Dispatch</button>
          <button type="button" class="btn" id="btn-hold">Hold</button>
          <button type="button" class="btn btn-danger" id="btn-reject">Reject</button>
        </div>

        ${selected.status === 'APPROVED' || selected.status === 'CORRECTION'
          ? `
            <hr style="border:0; border-top:1px solid var(--border); margin:18px 0;" />
            <div class="part-label">Post-Broadcast Controls</div>
            <div class="field" style="margin-top:8px;">
              <label for="ed-corr-note">Correction / All-Clear Note</label>
              <input id="ed-corr-note" class="input" type="text" placeholder="e.g. Water receded; underpass reopened to traffic." />
            </div>
            <div class="card-actions">
              <button type="button" class="btn btn-clear" id="btn-all-clear">Issue All Clear</button>
              <button type="button" class="btn" id="btn-downgrade">Issue Downgrade</button>
              <button type="button" class="btn" id="btn-correction">Issue Correction</button>
            </div>
          `
          : ''}

        <div id="coord-msg"></div>
      </div>

      <div class="card">
        <h3 class="card-title">Draft New Incoming Signal (Simulated Feed)</h3>
        <div class="row-inline">
          <div class="field" style="flex:2; min-width:200px;">
            <label for="new-title">Title</label>
            <input id="new-title" class="input" placeholder="e.g. Yamuna Floodplain Advisory" />
          </div>
          <div class="field" style="flex:1; min-width:140px;">
            <label for="new-sev">Severity</label>
            <select id="new-sev" class="select">
              <option value="MODERATE">MODERATE</option>
              <option value="HIGH">HIGH</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
          <div class="field" style="width:100px;">
            <label for="new-ev">Sources</label>
            <input id="new-ev" class="input tabular" type="number" min="1" value="1" />
          </div>
        </div>
        <div class="row-inline">
          <div class="field" style="flex:2; min-width:200px;">
            <label for="new-zone">Geo-Zone</label>
            <input id="new-zone" class="input" placeholder="e.g. Mayur Vihar Phase 1 (2 km)" />
          </div>
          <div class="field" style="flex:1; min-width:160px;">
            <label for="new-type">Hazard Type</label>
            <select id="new-type" class="select">
              <option value="Flash Flood">Flash Flood</option>
              <option value="Heat & AQI">Heat &amp; AQI</option>
              <option value="Water Stress Tanker">Water Stress / Tanker</option>
            </select>
          </div>
        </div>
        <button type="button" class="btn" id="btn-create-draft">Generate AI Draft (EN / HI / MR)</button>
        <div id="new-draft-msg"></div>
      </div>
    `;

  panel.innerHTML = `<div class="coord-grid"><div>${listHtml}</div><div>${detailHtml}</div></div>`;

  panel.querySelectorAll('[data-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedAlertId = btn.getAttribute('data-select');
      renderCoordinatorView(root);
    });
  });

  if (!selected) return;

  const msgEl = panel.querySelector('#coord-msg');
  const bindCounter = (inputSel, cntSel) => {
    const inp = panel.querySelector(inputSel);
    const cnt = panel.querySelector(cntSel);
    if (!inp || !cnt) return;
    inp.addEventListener('input', () => {
      const len = inp.value.trim().length;
      cnt.textContent = `${len}/160`;
      cnt.classList.toggle('char-over', len > 160);
    });
  };
  bindCounter('#ed-sms-en', '#cnt-en');
  bindCounter('#ed-sms-hi', '#cnt-hi');
  bindCounter('#ed-sms-mr', '#cnt-mr');

  const collectEdits = () => ({
    geo_zone: panel.querySelector('#ed-zone').value.trim(),
    radius_km: Number(panel.querySelector('#ed-radius').value) || 2.0,
    evidence_count: Number(panel.querySelector('#ed-evidence').value) || 1,
    sms_en: panel.querySelector('#ed-sms-en').value.trim(),
    sms_hi: panel.querySelector('#ed-sms-hi').value.trim(),
    sms_mr: panel.querySelector('#ed-sms-mr').value.trim(),
    editor: panel.querySelector('#ed-approver').value.trim() || 'Coordinator',
  });

  panel.querySelector('#btn-save-draft').addEventListener('click', async () => {
    try {
      await updateAlertDraft(selected.id, collectEdits());
      msgEl.innerHTML = `<div class="success-box">Draft saved and logged.</div>`;
      setTimeout(() => renderCoordinatorView(root), 500);
    } catch (err) {
      msgEl.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  });

  panel.querySelector('#btn-approve').addEventListener('click', async () => {
    const approver = panel.querySelector('#ed-approver').value.trim();
    const confirmed = panel.querySelector('#ed-confirm').checked;
    const overrideReason = panel.querySelector('#ed-override').value.trim();
    try {
      await dispatchAlert(selected.id, {
        approver,
        approval_confirmed: confirmed,
        override_reason: overrideReason,
        sms_en: panel.querySelector('#ed-sms-en').value.trim(),
        sms_hi: panel.querySelector('#ed-sms-hi').value.trim(),
        sms_mr: panel.querySelector('#ed-sms-mr').value.trim(),
      });
      msgEl.innerHTML = `<div class="success-box">Approved &amp; dispatched. Visible in Citizen View and queued in Offline Bridge.</div>`;
      setTimeout(() => renderCoordinatorView(root), 600);
    } catch (err) {
      msgEl.innerHTML = `<div class="error-box"><strong>HITL Gate Blocked:</strong> ${esc(err.message)}</div>`;
    }
  });

  panel.querySelector('#btn-hold').addEventListener('click', async () => {
    try {
      await holdAlert(selected.id, {
        approver: panel.querySelector('#ed-approver').value.trim() || 'Coordinator',
        reason: panel.querySelector('#ed-override').value.trim() || 'Held manually for field verification.',
      });
      renderCoordinatorView(root);
    } catch (err) {
      msgEl.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  });

  panel.querySelector('#btn-reject').addEventListener('click', async () => {
    try {
      await rejectAlert(selected.id, {
        approver: panel.querySelector('#ed-approver').value.trim() || 'Coordinator',
        reason: panel.querySelector('#ed-override').value.trim() || 'Rejected after coordinator review.',
      });
      renderCoordinatorView(root);
    } catch (err) {
      msgEl.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  });

  const handleCorr = async (type) => {
    const approver = panel.querySelector('#ed-approver').value.trim();
    const confirmed = panel.querySelector('#ed-confirm').checked;
    const note = panel.querySelector('#ed-corr-note').value.trim();
    try {
      const created = await issueCorrection(selected.id, {
        type,
        note,
        approver,
        approval_confirmed: confirmed,
      });
      selectedAlertId = created.id;
      renderCoordinatorView(root);
    } catch (err) {
      msgEl.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  };

  panel.querySelector('#btn-all-clear')?.addEventListener('click', () => handleCorr('ALL_CLEAR'));
  panel.querySelector('#btn-downgrade')?.addEventListener('click', () => handleCorr('DOWNGRADE'));
  panel.querySelector('#btn-correction')?.addEventListener('click', () => handleCorr('CORRECTION'));

  panel.querySelector('#btn-create-draft').addEventListener('click', async () => {
    const title = panel.querySelector('#new-title').value.trim();
    const geo_zone = panel.querySelector('#new-zone').value.trim();
    const severity = panel.querySelector('#new-sev').value;
    const evidence_count = Number(panel.querySelector('#new-ev').value) || 1;
    const hazard_type = panel.querySelector('#new-type').value;
    const out = panel.querySelector('#new-draft-msg');
    try {
      const created = await createDraftSignal({ title, geo_zone, severity, evidence_count, hazard_type });
      selectedAlertId = created.id;
      renderCoordinatorView(root);
    } catch (err) {
      out.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
    }
  });
}

function renderFeedbackTab(panel, feedback) {
  const rows = feedback
    .map(
      (f) => `
      <tr>
        <td><span class="pill pill-community">${esc(f.provenance)}</span></td>
        <td><strong>${esc(f.type)}</strong></td>
        <td>${esc(f.zone)}</td>
        <td>${esc(f.note || '—')}</td>
        <td class="tabular">${esc(new Date(f.created_at).toLocaleString())}</td>
      </tr>`
    )
    .join('');

  panel.innerHTML = `
    <div class="card">
      <h2 class="card-title">Two-Way Citizen Feedback Queue</h2>
      <p class="muted" style="margin-top:-6px;">Includes pings synced from offline devices. All entries remain unverified until triaged by a human coordinator.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Provenance</th><th>Type</th><th>Zone</th><th>Note</th><th>Timestamp</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="5" class="muted">No citizen feedback received yet.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAuditTab(panel, audit) {
  const rows = audit
    .map(
      (e) => `
      <tr>
        <td class="tabular">#${esc(e.id)}</td>
        <td><strong>${esc(e.action)}</strong></td>
        <td>${esc(e.approver)}</td>
        <td class="tabular">${esc(e.evidence_count)}</td>
        <td>${esc(e.geo_zone || '—')}</td>
        <td>${esc(e.details || '—')}</td>
        <td class="tabular">${esc(new Date(e.created_at).toLocaleString())}</td>
      </tr>`
    )
    .join('');

  panel.innerHTML = `
    <div class="card">
      <h2 class="card-title">Immutable Audit Log</h2>
      <p class="muted" style="margin-top:-6px;">Enforced by SQLite append-only triggers (updates and deletes are aborted at the database layer).</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Action</th><th>Approver</th><th>Sources</th><th>Geo-Zone</th><th>Details</th><th>Timestamp</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}
