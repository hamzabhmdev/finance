// lock.js — optional PIN lock. Stores only a salted SHA-256 hash, never the PIN.

import * as store from './store.js';

const SESSION_KEY = 'finance:unlocked';

async function hash(pin, salt) {
  const enc = new TextEncoder().encode(salt + ':' + pin);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hasPin() {
  return !!store.getState().settings.pinHash;
}

export async function setPin(pin) {
  const salt = crypto.getRandomValues(new Uint32Array(2)).join('');
  const h = await hash(pin, salt);
  store.updateSettings({ pinHash: `${salt}$${h}` });
  sessionStorage.setItem(SESSION_KEY, '1');
}

export function clearPin() {
  store.updateSettings({ pinHash: null });
  sessionStorage.removeItem(SESSION_KEY);
}

export async function verifyPin(pin) {
  const stored = store.getState().settings.pinHash;
  if (!stored) return true;
  const [salt, h] = stored.split('$');
  const got = await hash(pin, salt);
  const ok = got === h;
  if (ok) sessionStorage.setItem(SESSION_KEY, '1');
  return ok;
}

export function isUnlocked() {
  return !hasPin() || sessionStorage.getItem(SESSION_KEY) === '1';
}

export function lock() {
  sessionStorage.removeItem(SESSION_KEY);
}

// Renders a full-screen lock overlay; resolves when unlocked.
export function showLockScreen() {
  return new Promise((resolve) => {
    const root = document.getElementById('lock-root');
    root.innerHTML = '';
    const dots = document.createElement('div');
    dots.className = 'pin-dots';
    let entry = '';
    const render = () => {
      dots.innerHTML = '';
      for (let i = 0; i < 6; i++) {
        const d = document.createElement('span');
        d.className = 'pin-dot' + (i < entry.length ? ' filled' : '');
        dots.append(d);
      }
    };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
    const pad = document.createElement('div');
    pad.className = 'pin-pad';
    keys.forEach((k) => {
      const b = document.createElement('button');
      b.className = 'pin-key' + (k === '' ? ' pin-key-empty' : '');
      b.textContent = k;
      if (k === '') b.disabled = true;
      b.addEventListener('click', async () => {
        if (k === '⌫') { entry = entry.slice(0, -1); render(); return; }
        if (entry.length >= 6) return;
        entry += k;
        render();
        if (entry.length >= 4) {
          const ok = await verifyPin(entry);
          if (ok) { root.classList.remove('show'); root.innerHTML = ''; resolve(); }
          else if (entry.length >= 6) { entry = ''; render(); shake(box); }
        }
      });
      pad.append(b);
    });
    const box = document.createElement('div');
    box.className = 'lock-box';
    box.innerHTML = '<div class="lock-mark">✦</div><h2>Skool Finance</h2><p class="muted">Enter your PIN</p>';
    box.append(dots, pad);
    root.append(box);
    root.classList.add('show');
    render();
  });
}

function shake(node) {
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}
