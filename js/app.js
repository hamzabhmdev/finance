// app.js — bootstrap, PIN gate, hash router, bottom navigation.

import * as store from './store.js';
import { isUnlocked, showLockScreen } from './lock.js';
import { render as dashboard } from './views/dashboard.js';
import { render as transactions } from './views/transactions.js';
import { render as add } from './views/add.js';
import { render as reports } from './views/reports.js';
import { render as settings } from './views/settings.js';

const routes = {
  dashboard: { render: dashboard, nav: 'dashboard' },
  transactions: { render: transactions, nav: 'transactions' },
  add: { render: add, nav: 'add' },
  reports: { render: reports, nav: 'reports' },
  settings: { render: settings, nav: 'settings' },
};

const appRoot = document.getElementById('app');

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [path, query] = raw.split('?');
  const params = {};
  if (query) query.split('&').forEach((p) => { const [k, v] = p.split('='); params[k] = decodeURIComponent(v || ''); });
  return { name: routes[path] ? path : 'dashboard', params };
}

function router() {
  const { name, params } = parseHash();
  const route = routes[name];
  appRoot.innerHTML = '';
  appRoot.scrollTop = 0;
  const opts = name === 'add' && params.edit ? { editId: params.edit } : {};
  route.render(appRoot, opts);
  setActiveNav(route.nav);
  appRoot.classList.remove('fade');
  void appRoot.offsetWidth;
  appRoot.classList.add('fade');
}

function setActiveNav(active) {
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.nav === active));
}

function buildNav() {
  const nav = document.getElementById('bottom-nav');
  const items = [
    { nav: 'dashboard', label: 'Home', icon: iconHome, hash: '#/dashboard' },
    { nav: 'transactions', label: 'History', icon: iconList, hash: '#/transactions' },
    { nav: 'add', label: '', icon: iconPlus, hash: '#/add', center: true },
    { nav: 'reports', label: 'Reports', icon: iconChart, hash: '#/reports' },
    { nav: 'settings', label: 'Settings', icon: iconGear, hash: '#/settings' },
  ];
  items.forEach((it) => {
    const a = document.createElement('a');
    a.className = 'nav-item' + (it.center ? ' nav-center' : '');
    a.dataset.nav = it.nav;
    a.href = it.hash;
    a.innerHTML = `<span class="nav-icon">${it.icon}</span>${it.label ? `<span class="nav-label">${it.label}</span>` : ''}`;
    nav.append(a);
  });
}

async function boot() {
  try {
    store.init();
  } catch (e) {
    if (e.message === 'CORRUPT_STORAGE') {
      appRoot.innerHTML = '<div class="view"><h1 class="view-title">Data could not be read</h1><p class="muted">Your saved data appears corrupted. To avoid losing it, do NOT clear anything yet — export from another device if you have a backup. You can reset from Settings once you have secured a copy.</p></div>';
      return;
    }
    throw e;
  }
  buildNav();

  if (!isUnlocked()) await showLockScreen();

  window.addEventListener('hashchange', router);
  router();

  // Re-lock when returning to the app after being hidden (if PIN set).
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && !isUnlocked()) {
      await showLockScreen();
      router();
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

/* inline SVG icons (stroke = currentColor) */
const iconHome = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/></svg>';
const iconList = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/></svg>';
const iconPlus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>';
const iconChart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="5" width="3" height="12" rx="1"/></svg>';
const iconGear = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.5M12 19v2.5M4.5 4.5l1.8 1.8M17.7 17.7l1.8 1.8M2.5 12H5M19 12h2.5M4.5 19.5l1.8-1.8M17.7 6.3l1.8-1.8"/></svg>';

boot();
