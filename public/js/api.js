import {
  cacheAdvisories,
  getCachedAdvisories,
  cacheHelplines,
  getCachedHelplines,
  enqueueFeedback,
  getQueuedFeedback,
  removeQueuedFeedback,
} from './idb.js';

let simulatedOffline = false;

export function setSimulatedOffline(flag) {
  simulatedOffline = Boolean(flag);
}

export function isOffline() {
  return simulatedOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);
}

async function apiFetch(url, options = {}) {
  if (isOffline()) {
    const err = new Error('Offline mode active');
    err.offline = true;
    throw err;
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.errors || [data.error];
    throw err;
  }
  return data;
}

export async function fetchCitizenAlerts() {
  try {
    const data = await apiFetch('/api/alerts?view=citizen');
    await cacheAdvisories(data.alerts);
    return { alerts: data.alerts, fromCache: false };
  } catch {
    const cached = await getCachedAdvisories();
    return { alerts: cached, fromCache: true };
  }
}

export async function fetchHelplines() {
  try {
    const data = await apiFetch('/api/helplines');
    await cacheHelplines(data.helplines);
    return data.helplines;
  } catch {
    return getCachedHelplines();
  }
}

export async function submitCitizenFeedback(payload) {
  if (isOffline()) {
    const entry = await enqueueFeedback(payload);
    return { queued: true, entry };
  }
  try {
    const data = await apiFetch('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { queued: false, entry: data.feedback };
  } catch (err) {
    if (err.offline || err.name === 'TypeError') {
      const entry = await enqueueFeedback(payload);
      return { queued: true, entry };
    }
    throw err;
  }
}

export async function syncOfflineQueue() {
  if (isOffline()) return { syncedCount: 0, remaining: (await getQueuedFeedback()).length };
  const queued = await getQueuedFeedback();
  if (queued.length === 0) return { syncedCount: 0, remaining: 0 };

  const data = await apiFetch('/api/feedback/sync', {
    method: 'POST',
    body: JSON.stringify({ items: queued }),
  });
  const ids = (data.synced || []).map((r) => r.client_id);
  await removeQueuedFeedback(ids);
  const remaining = await getQueuedFeedback();
  return { syncedCount: ids.length, remaining: remaining.length };
}

export async function fetchAllAlerts() {
  const data = await apiFetch('/api/alerts');
  return data.alerts;
}

export async function fetchFeedbackQueue() {
  const data = await apiFetch('/api/feedback');
  return data.feedback;
}

export async function fetchAuditLog() {
  const data = await apiFetch('/api/audit');
  return data.audit;
}

export async function fetchBridgeState() {
  return apiFetch('/api/bridge');
}

export async function createDraftSignal(payload) {
  const data = await apiFetch('/api/alerts/draft', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.alert;
}

export async function updateAlertDraft(id, payload) {
  const data = await apiFetch(`/api/alerts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return data.alert;
}

export async function dispatchAlert(id, payload) {
  return apiFetch(`/api/alerts/${encodeURIComponent(id)}/dispatch`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function holdAlert(id, payload) {
  const data = await apiFetch(`/api/alerts/${encodeURIComponent(id)}/hold`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.alert;
}

export async function rejectAlert(id, payload) {
  const data = await apiFetch(`/api/alerts/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.alert;
}

export async function issueCorrection(id, payload) {
  const data = await apiFetch(`/api/alerts/${encodeURIComponent(id)}/correction`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.alert;
}
