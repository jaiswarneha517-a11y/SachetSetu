import {
  fetchCitizenAlerts,
  fetchHelplines,
  submitCitizenFeedback,
  isOffline,
} from './api.js';
import { getQueuedFeedback } from './idb.js';
import { speakCard, stopSpeaking, isSpeechSupported } from './speech.js';

const UI_COPY = {
  en: {
    heading: 'Verified Local Advisories',
    sub: 'Action-first notices approved by human coordinators. Cached for zero-network reading.',
    what: '1. What is happening',
    where: '2. Where & duration',
    actions: '3. Top 3 immediate actions',
    help: '4. Help & next update time',
    smsLabel: 'SMS Fallback Payload',
    copySms: 'Copy SMS',
    shareSms: 'Share',
    readAloud: 'Read Aloud',
    stopAudio: 'Stop Audio',
    copied: 'Copied',
    feedbackTitle: 'Report Status (Works Offline)',
    feedbackSub: 'Pings are labeled Community Unverified and queued locally when offline until reconnect.',
    zoneLabel: 'Area / Landmark',
    noteLabel: 'Brief Note (Optional)',
    helplinesTitle: 'Emergency Helplines (Cached)',
    queueTitle: 'Offline Queue',
    noAlerts: 'No approved advisories currently cached.',
  },
  hi: {
    heading: 'सत्यापित स्थानीय सूचनाएं',
    sub: 'मानव समन्वयकों द्वारा स्वीकृत निर्देश। बिना इंटरनेट पढ़ने के लिए सुरक्षित।',
    what: '1. क्या हो रहा है',
    where: '2. स्थान और अवधि',
    actions: '3. तुरंत करने योग्य 3 काम',
    help: '4. सहायता और अगला अपडेट समय',
    smsLabel: 'SMS फॉलबैक संदेश',
    copySms: 'SMS कॉपी करें',
    shareSms: 'साझा करें',
    readAloud: 'बोलकर सुनाएं',
    stopAudio: 'ऑडियो रोकें',
    copied: 'कॉपी हो गया',
    feedbackTitle: 'स्थिति रिपोर्ट करें (ऑफलाइन उपलब्ध)',
    feedbackSub: 'ऑफलाइन होने पर सूचनाएं लोकल क्यू में सेव होती हैं और कनेक्ट होने पर सिंक होती हैं।',
    zoneLabel: 'क्षेत्र / लैंडमार्क',
    noteLabel: 'संक्षिप्त टिप्पणी (वैकल्पिक)',
    helplinesTitle: 'आपातकालीन हेल्पलाइन (कैश की गई)',
    queueTitle: 'Offline Queue',
    noAlerts: 'अभी कोई स्वीकृत सूचना उपलब्ध नहीं है।',
  },
  mr: {
    heading: 'पडताळणी केलेल्या स्थानिक सूचना',
    sub: 'मानवी समन्वयकांनी मंजूर केलेल्या सूचना. इंटरनेटशिवाय वाचण्यासाठी जतन केलेल्या.',
    what: '1. काय घडत आहे',
    where: '2. ठिकाण आणि कालावधी',
    actions: '3. तात्काळ करण्याच्या ३ कृती',
    help: '4. मदत आणि पुढील अद्यतन वेळ',
    smsLabel: 'SMS पर्यायी संदेश',
    copySms: 'SMS कॉपी करा',
    shareSms: 'शेअर करा',
    readAloud: 'वाचून दाखवा',
    stopAudio: 'ऑडियो थांबवा',
    copied: 'कॉपी झाले',
    feedbackTitle: 'स्थिती कळवा (ऑफलाइन उपलब्ध)',
    feedbackSub: 'ऑफलाइन असताना संदेश स्थानिक रांगेत जतन होतात आणि जोडणी मिळताच सिंक होतात.',
    zoneLabel: 'परिसर / खूण',
    noteLabel: 'थोडक्यात माहिती (ऐच्छिक)',
    helplinesTitle: 'आपत्कालीन हेल्पलाइन (जतन केलेले)',
    queueTitle: 'Offline Queue',
    noAlerts: 'सध्या कोणतीही मंजूर सूचना उपलब्ध नाही.',
  },
};

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function severityClass(sev) {
  if (sev === 'HIGH') return 'card-high';
  if (sev === 'ALL_CLEAR') return 'card-clear';
  if (sev === 'LOW') return 'card-low';
  return 'card-moderate';
}

function provenancePill(prov) {
  if (prov === 'Human Verified') return '<span class="pill pill-verified">Human Verified</span>';
  if (prov === 'Official Feed') return '<span class="pill pill-official">Official Feed</span>';
  if (prov === 'Community Unverified') return '<span class="pill pill-community">Community Unverified</span>';
  return `<span class="pill pill-draft">${esc(prov)}</span>`;
}

export async function renderCitizenView(root, { lang, onQueueChange }) {
  const t = UI_COPY[lang] || UI_COPY.en;
  const [{ alerts, fromCache }, helplines, queued] = await Promise.all([
    fetchCitizenAlerts(),
    fetchHelplines(),
    getQueuedFeedback(),
  ]);

  const cardsHtml = alerts.length === 0
    ? `<div class="card"><p class="muted">${esc(t.noAlerts)}</p></div>`
    : alerts
        .map((alert) => {
          const card = lang === 'hi' ? alert.card_hi : lang === 'mr' ? alert.card_mr : alert.card_en;
          const sms = lang === 'hi' ? alert.sms_hi : lang === 'mr' ? alert.sms_mr : alert.sms_en;
          const actionsHtml = (card.actions || [])
            .slice(0, 3)
            .map((a) => `<li>${esc(a)}</li>`)
            .join('');
          const sevBadge = alert.severity === 'ALL_CLEAR'
            ? '<span class="pill pill-clear">All Clear</span>'
            : alert.severity === 'HIGH'
              ? '<span class="pill pill-high">High Severity</span>'
              : `<span class="pill">${esc(alert.severity)}</span>`;

          return `
            <article class="card ${severityClass(alert.severity)}" data-alert-id="${esc(alert.id)}">
              <div class="card-meta">
                <div class="pill-group">
                  ${provenancePill(alert.provenance)}
                  ${sevBadge}
                  ${fromCache ? '<span class="pill pill-draft">Offline Queue</span>' : ''}
                </div>
                <span class="muted tabular">${esc(alert.scenario)}</span>
              </div>
              <h2 class="card-title">${esc(alert.title)}</h2>
              <div class="four-part">
                <div class="part-block">
                  <div class="part-label">${esc(t.what)}</div>
                  <p class="part-body">${esc(card.what)}</p>
                </div>
                <div class="part-block">
                  <div class="part-label">${esc(t.where)}</div>
                  <p class="part-body">${esc(card.where_duration)}</p>
                </div>
                <div class="part-block">
                  <div class="part-label">${esc(t.actions)}</div>
                  <ol class="action-list">${actionsHtml}</ol>
                </div>
                <div class="part-block">
                  <div class="part-label">${esc(t.help)}</div>
                  <p class="part-body">${esc(card.help_next)}</p>
                </div>
              </div>
              <div class="sms-box">
                <div class="sms-header">
                  <span>${esc(t.smsLabel)}</span>
                  <span class="char-counter ${sms.length > 160 ? 'char-over' : ''}">${sms.length}/160 chars</span>
                </div>
                <p class="sms-payload">${esc(sms)}</p>
              </div>
              <div class="card-actions">
                <button type="button" class="btn btn-sm" data-action="copy" data-sms="${esc(sms)}">${esc(t.copySms)}</button>
                <button type="button" class="btn btn-sm" data-action="share" data-sms="${esc(sms)}" data-title="${esc(alert.title)}">${esc(t.shareSms)}</button>
                ${isSpeechSupported()
                  ? `<button type="button" class="btn btn-sm" data-action="speak" data-id="${esc(alert.id)}">${esc(t.readAloud)}</button>`
                  : ''}
              </div>
            </article>
          `;
        })
        .join('');

  const helplinesHtml = helplines
    .map(
      (h) => `
      <div class="helpline-row">
        <div>
          <strong>${esc(h.label)}</strong>
          <div class="muted">${esc(h.scope)}</div>
        </div>
        <a class="helpline-number" href="tel:${esc(h.number)}">${esc(h.number)}</a>
      </div>`
    )
    .join('');

  const queueHtml = queued.length === 0
    ? ''
    : `
      <section class="card" style="border-left: 4px solid var(--mod-fg);">
        <div class="card-meta">
          <span class="pill pill-draft">Offline Queue</span>
          <span class="muted tabular">${queued.length} waiting to sync</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Type</th><th>Area</th><th>Note</th><th>Queued At</th></tr></thead>
            <tbody>
              ${queued
                .map(
                  (q) => `<tr>
                    <td><strong>${esc(q.type)}</strong></td>
                    <td>${esc(q.zone)}</td>
                    <td>${esc(q.note || '—')}</td>
                    <td class="tabular">${esc(new Date(q.created_at).toLocaleTimeString())}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

  root.innerHTML = `
    <div class="container container-narrow">
      <div class="section-header">
        <div>
          <h1 class="section-title">${esc(t.heading)}</h1>
          <p class="section-note">${esc(t.sub)}</p>
        </div>
      </div>

      ${queueHtml}
      ${cardsHtml}

      <section class="card">
        <h2 class="card-title">${esc(t.feedbackTitle)}</h2>
        <p class="muted" style="margin-top:-6px;">${esc(t.feedbackSub)}</p>
        <div class="field">
          <label for="fb-zone">${esc(t.zoneLabel)}</label>
          <input id="fb-zone" class="input" type="text" placeholder="e.g. ITO Gate 4 / Dhule Ward 4" />
        </div>
        <div class="field">
          <label for="fb-note">${esc(t.noteLabel)}</label>
          <textarea id="fb-note" class="textarea" placeholder="Short factual observation"></textarea>
        </div>
        <div class="feedback-grid">
          <button type="button" class="btn" data-feedback="Safe">Safe</button>
          <button type="button" class="btn" data-feedback="Waterlogged">Waterlogged</button>
          <button type="button" class="btn" data-feedback="Need Tanker">Need Tanker</button>
          <button type="button" class="btn" data-feedback="False Report">False Report</button>
        </div>
        <div id="fb-status"></div>
      </section>

      <section class="card">
        <h2 class="card-title">${esc(t.helplinesTitle)}</h2>
        <div class="helpline-list">${helplinesHtml}</div>
      </section>
    </div>
  `;

  root.querySelectorAll('[data-action="copy"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sms = btn.getAttribute('data-sms') || '';
      try {
        await navigator.clipboard.writeText(sms);
        const orig = btn.textContent;
        btn.textContent = t.copied;
        setTimeout(() => { btn.textContent = orig; }, 1400);
      } catch {
        btn.textContent = 'Select text';
      }
    });
  });

  root.querySelectorAll('[data-action="share"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sms = btn.getAttribute('data-sms') || '';
      const title = btn.getAttribute('data-title') || 'Safe SOS';
      if (navigator.share) {
        try { await navigator.share({ title, text: sms }); } catch {}
      } else {
        try {
          await navigator.clipboard.writeText(sms);
          const orig = btn.textContent;
          btn.textContent = t.copied;
          setTimeout(() => { btn.textContent = orig; }, 1400);
        } catch {}
      }
    });
  });

  let speakingId = null;
  root.querySelectorAll('[data-action="speak"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      if (speakingId === id) {
        stopSpeaking();
        speakingId = null;
        btn.textContent = t.readAloud;
        return;
      }
      const alert = alerts.find((a) => a.id === id);
      if (!alert) return;
      const card = lang === 'hi' ? alert.card_hi : lang === 'mr' ? alert.card_mr : alert.card_en;
      speakingId = id;
      btn.textContent = t.stopAudio;
      speakCard(card, lang, () => {
        speakingId = null;
        btn.textContent = t.readAloud;
      });
    });
  });

  root.querySelectorAll('[data-feedback]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const type = btn.getAttribute('data-feedback');
      const zone = root.querySelector('#fb-zone').value.trim() || 'Unspecified local zone';
      const note = root.querySelector('#fb-note').value.trim();
      const statusBox = root.querySelector('#fb-status');
      const primaryAlertId = alerts[0]?.id || null;

      try {
        const res = await submitCitizenFeedback({ type, zone, note, alert_id: primaryAlertId });
        root.querySelector('#fb-note').value = '';
        if (res.queued) {
          statusBox.innerHTML = `<div class="success-box">Saved in <strong>Offline Queue</strong> (${esc(type)} — ${esc(zone)}). Will sync automatically when back online.</div>`;
        } else {
          statusBox.innerHTML = `<div class="success-box">Submitted (${esc(type)} — ${esc(zone)}). Tagged <strong>Community Unverified</strong> for coordinator review.</div>`;
        }
        if (onQueueChange) await onQueueChange();
        if (isOffline()) {
          await renderCitizenView(root, { lang, onQueueChange });
        }
      } catch (err) {
        statusBox.innerHTML = `<div class="error-box">${esc(err.message)}</div>`;
      }
    });
  });
}
