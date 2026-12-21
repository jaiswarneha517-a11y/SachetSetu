const DB_NAME = 'sachetsetu-offline-db';
const DB_VERSION = 1;

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  dbPromise = new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('advisories')) {
        db.createObjectStore('advisories', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('helplines')) {
        db.createObjectStore('helplines', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('offline_queue')) {
        db.createObjectStore('offline_queue', { keyPath: 'client_id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return dbPromise;
}

export async function cacheAdvisories(alerts) {
  const db = await openDb();
  if (!db) {
    try { localStorage.setItem('ss_advisories', JSON.stringify(alerts)); } catch {}
    return;
  }
  const tx = db.transaction('advisories', 'readwrite');
  const store = tx.objectStore('advisories');
  store.clear();
  for (const a of alerts) store.put(a);
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function getCachedAdvisories() {
  const db = await openDb();
  if (!db) {
    try { return JSON.parse(localStorage.getItem('ss_advisories') || '[]'); } catch { return []; }
  }
  const tx = db.transaction('advisories', 'readonly');
  const req = tx.objectStore('advisories').getAll();
  return new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

export async function cacheHelplines(helplines) {
  const db = await openDb();
  if (!db) {
    try { localStorage.setItem('ss_helplines', JSON.stringify(helplines)); } catch {}
    return;
  }
  const tx = db.transaction('helplines', 'readwrite');
  const store = tx.objectStore('helplines');
  store.clear();
  for (const h of helplines) store.put(h);
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function getCachedHelplines() {
  const db = await openDb();
  if (!db) {
    try { return JSON.parse(localStorage.getItem('ss_helplines') || '[]'); } catch { return []; }
  }
  const tx = db.transaction('helplines', 'readonly');
  const req = tx.objectStore('helplines').getAll();
  return new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

export async function enqueueFeedback(item) {
  const entry = {
    ...item,
    client_id: item.client_id || `off-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    created_at: item.created_at || new Date().toISOString(),
  };
  const db = await openDb();
  if (!db) {
    const existing = JSON.parse(localStorage.getItem('ss_queue') || '[]');
    existing.push(entry);
    localStorage.setItem('ss_queue', JSON.stringify(existing));
    return entry;
  }
  const tx = db.transaction('offline_queue', 'readwrite');
  tx.objectStore('offline_queue').put(entry);
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => resolve(entry);
  });
}

export async function getQueuedFeedback() {
  const db = await openDb();
  if (!db) {
    try { return JSON.parse(localStorage.getItem('ss_queue') || '[]'); } catch { return []; }
  }
  const tx = db.transaction('offline_queue', 'readonly');
  const req = tx.objectStore('offline_queue').getAll();
  return new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

export async function removeQueuedFeedback(clientIds) {
  if (!clientIds || clientIds.length === 0) return;
  const db = await openDb();
  if (!db) {
    const existing = JSON.parse(localStorage.getItem('ss_queue') || '[]');
    const keep = existing.filter((i) => !clientIds.includes(i.client_id));
    localStorage.setItem('ss_queue', JSON.stringify(keep));
    return;
  }
  const tx = db.transaction('offline_queue', 'readwrite');
  const store = tx.objectStore('offline_queue');
  for (const id of clientIds) store.delete(id);
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}
