import { setSimulatedOffline, isOffline, syncOfflineQueue } from './api.js';
import { getQueuedFeedback } from './idb.js';
import { renderCitizenView } from './citizen.js';
import { renderCoordinatorView } from './coordinator.js';

let currentView = 'citizen';
let currentLang = 'en';
let simOffline = false;

const appRoot = document.getElementById('app-root');
const navCitizen = document.getElementById('nav-citizen');
const navCoordinator = document.getElementById('nav-coordinator');
const offlineToggle = document.getElementById('offline-toggle');
const offlineBanner = document.getElementById('offline-banner');
const offlineBannerText = document.getElementById('offline-banner-text');
const reconnectSyncBtn = document.getElementById('btn-reconnect-sync');

async function updateOfflineBanner() {
  const queued = await getQueuedFeedback();
  const offline = isOffline();
  if (offline || queued.length > 0) {
    offlineBanner.classList.remove('hidden');
    if (offline) {
      offlineBannerText.textContent = `Offline Queue — Reading cached cards & helplines (${queued.length} queued ping${queued.length === 1 ? '' : 's'}).`;
      reconnectSyncBtn.classList.add('hidden');
    } else {
      offlineBannerText.textContent = `Offline Queue — ${queued.length} queued ping${queued.length === 1 ? '' : 's'} ready to sync.`;
      reconnectSyncBtn.classList.remove('hidden');
    }
  } else {
    offlineBanner.classList.add('hidden');
  }
}

async function renderCurrentView() {
  navCitizen.setAttribute('aria-pressed', String(currentView === 'citizen'));
  navCoordinator.setAttribute('aria-pressed', String(currentView === 'coordinator'));
  await updateOfflineBanner();

  if (currentView === 'citizen') {
    await renderCitizenView(appRoot, {
      lang: currentLang,
      onQueueChange: updateOfflineBanner,
    });
  } else {
    await renderCoordinatorView(appRoot);
  }
}

navCitizen.addEventListener('click', () => {
  currentView = 'citizen';
  renderCurrentView();
});

navCoordinator.addEventListener('click', () => {
  currentView = 'coordinator';
  renderCurrentView();
});

document.querySelectorAll('#lang-switcher button').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentLang = btn.getAttribute('data-lang');
    document.querySelectorAll('#lang-switcher button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    if (currentView === 'citizen') {
      renderCurrentView();
    }
  });
});

offlineToggle.addEventListener('click', async () => {
  simOffline = !simOffline;
  setSimulatedOffline(simOffline);
  offlineToggle.setAttribute('aria-pressed', String(simOffline));
  offlineToggle.textContent = simOffline ? 'Reconnect' : 'Simulate Offline';

  if (!simOffline) {
    try {
      await syncOfflineQueue();
    } catch {}
  }
  await renderCurrentView();
});

reconnectSyncBtn.addEventListener('click', async () => {
  try {
    await syncOfflineQueue();
  } catch {}
  await renderCurrentView();
});

window.addEventListener('online', async () => {
  if (!simOffline) {
    try { await syncOfflineQueue(); } catch {}
    await renderCurrentView();
  }
});

window.addEventListener('offline', () => {
  updateOfflineBanner();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

renderCurrentView();
