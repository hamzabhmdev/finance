// views/settings.js — categories, budgets, payment methods, backup, security.

import * as store from '../store.js';
import { el, toast, confirmDialog, sheet } from '../ui.js';
import { formatMoney, formatDate } from '../utils.js';
import { setPin, clearPin, hasPin } from '../lock.js';

export function render(container) {
  const state = store.getState();
  const cur = state.settings.defaultCurrency;

  const wrap = el('div', { class: 'view view-settings' });
  wrap.append(el('h1', { class: 'view-title', text: 'Settings' }));

  const rerender = () => { container.innerHTML = ''; render(container); };

  /* ---- General ---- */
  wrap.append(group('General', [
    fieldRow('Default currency', selectEl(state.settings.currencies, cur, (v) => { store.updateSettings({ defaultCurrency: v }); toast('Currency updated'); })),
  ]));

  /* ---- Budgets ---- */
  const b = state.budgets;
  wrap.append(group('Budgets & targets', [
    budgetInput('Monthly personal budget', b.personalMonthly, cur, (v) => store.updateBudgets({ personalMonthly: numOrNull(v) })),
    budgetInput('Monthly professional budget', b.professionalMonthly, cur, (v) => store.updateBudgets({ professionalMonthly: numOrNull(v) })),
    budgetInput('Monthly savings target', b.savingsTarget, cur, (v) => store.updateBudgets({ savingsTarget: numOrNull(v) })),
    navRow('Category budgets', () => openCategoryBudgets(state, cur)),
  ]));

  /* ---- Categories ---- */
  wrap.append(group('Categories', [
    navRow('Personal categories', () => openCategoryManager('personal', rerender)),
    navRow('Professional categories', () => openCategoryManager('professional', rerender)),
    navRow('Payment methods', () => openPaymentMethods(rerender)),
  ]));

  /* ---- Security ---- */
  wrap.append(group('Security', [
    switchRow('App lock (PIN)', hasPin(), async (on) => {
      if (on) { const ok = await openSetPin(); if (!ok) rerender(); }
      else { clearPin(); toast('PIN removed'); }
    }),
    hasPin() ? navRow('Change PIN', async () => { await openSetPin(); }) : null,
  ].filter(Boolean)));

  /* ---- Backup & data ---- */
  const lb = state.settings.lastBackup;
  const stale = !lb || (Date.now() - new Date(lb).getTime()) > 7 * 864e5;
  wrap.append(group('Backup & data', [
    lb ? infoRow('Last backup', formatDate(lb)) : infoRow('Last backup', 'Never'),
    stale ? el('div', { class: 'reminder', text: '⚠ Reminder: export a backup to keep your data safe.' }) : null,
    actionRow('Export backup (JSON)', exportJSON),
    actionRow('Export transactions (CSV)', exportCSV),
    actionRow('Import from backup', importBackup(rerender)),
    dangerRow('Delete all data', async () => {
      if (await confirmDialog({ title: 'Delete ALL data?', message: 'Every transaction, category and budget will be permanently erased. Export a backup first!', confirmText: 'Delete everything', danger: true })) {
        store.clearAll(); toast('All data cleared'); rerender();
      }
    }),
  ].filter(Boolean)));

  wrap.append(el('p', { class: 'app-foot', text: `Skool Finance · local-first · ${store.getTransactions().length} records stored on this device` }));
  container.append(wrap);
}

/* ---------------- Backup ---------------- */

function exportJSON() {
  download(`finance-backup-${todayStamp()}.json`, store.exportJSON(), 'application/json');
  store.markBackedUp();
  toast('Backup exported');
}

function exportCSV() {
  const txs = store.getTransactions();
  const headers = ['date', 'amount', 'currency', 'type', 'category', 'subcategory', 'paymentMethod', 'merchant', 'note', 'recurring', 'recurrence'];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = txs.map((t) => headers.map((h) => escape(t[h])).join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  download(`finance-transactions-${todayStamp()}.csv`, csv, 'text/csv');
  store.markBackedUp();
  toast('CSV exported');
}

function importBackup(rerender) {
  return () => {
    const input = el('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const text = await file.text();
      try {
        const parsed = JSON.parse(text);
        const ok = await confirmDialog({
          title: 'Import backup?',
          message: `This replaces current data with ${parsed.transactions?.length ?? 0} transactions from the file. Consider exporting first.`,
          confirmText: 'Import',
        });
        if (!ok) return;
        store.importJSON(parsed);
        toast('Backup imported');
        rerender();
      } catch (e) {
        toast('Invalid backup file', 'error');
      }
    });
    input.click();
  };
}

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------- Category manager ---------------- */

function openCategoryManager(type, rerender) {
  const body = el('div', { class: 'manager' });
  const draw = () => {
    body.innerHTML = '';
    const cats = store.getCategories(type);
    cats.forEach((c, i) => {
      const editSub = el('button', { class: 'link-btn', type: 'button', text: `${(c.subcategories || []).length} sub` });
      editSub.addEventListener('click', () => openSubManager(type, c.id, draw));
      const up = el('button', { class: 'move-btn', type: 'button', text: '↑', disabled: i === 0 });
      const down = el('button', { class: 'move-btn', type: 'button', text: '↓', disabled: i === cats.length - 1 });
      up.addEventListener('click', () => { store.reorderCategory(type, c.id, -1); draw(); });
      down.addEventListener('click', () => { store.reorderCategory(type, c.id, 1); draw(); });
      const rename = el('input', { class: 'inline-input', type: 'text', value: c.name });
      rename.addEventListener('change', () => { store.updateCategory(type, c.id, { name: rename.value.trim() || c.name }); });
      const del = el('button', { class: 'move-btn danger', type: 'button', text: '✕' });
      del.addEventListener('click', async () => {
        if (await confirmDialog({ title: 'Delete category?', message: `"${c.name}" will be removed. Existing transactions keep their label.`, confirmText: 'Delete', danger: true })) {
          store.deleteCategory(type, c.id); draw();
        }
      });
      body.append(el('div', { class: 'manager-row' }, [rename, editSub, up, down, del]));
    });
    const addInput = el('input', { class: 'text-input', type: 'text', placeholder: 'New category name' });
    const addBtn = el('button', { class: 'btn btn-primary', type: 'button', text: 'Add' });
    const add = () => { const v = addInput.value.trim(); if (v) { store.addCategory(type, v); addInput.value = ''; draw(); } };
    addBtn.addEventListener('click', add);
    addInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    body.append(el('div', { class: 'manager-add' }, [addInput, addBtn]));
  };
  draw();
  sheet(body, { title: `${cap(type)} categories` });
}

function openSubManager(type, catId, redrawParent) {
  const cat = store.getCategories(type).find((c) => c.id === catId);
  const body = el('div', { class: 'manager' });
  const draw = () => {
    body.innerHTML = '';
    (cat.subcategories || []).forEach((s, i) => {
      const del = el('button', { class: 'move-btn danger', type: 'button', text: '✕' });
      del.addEventListener('click', () => { cat.subcategories.splice(i, 1); store.updateCategory(type, catId, { subcategories: cat.subcategories }); draw(); redrawParent(); });
      body.append(el('div', { class: 'manager-row' }, [el('span', { class: 'sub-name', text: s }), del]));
    });
    const input = el('input', { class: 'text-input', type: 'text', placeholder: 'New subcategory' });
    const btn = el('button', { class: 'btn btn-primary', type: 'button', text: 'Add' });
    const add = () => { const v = input.value.trim(); if (v) { cat.subcategories = [...(cat.subcategories || []), v]; store.updateCategory(type, catId, { subcategories: cat.subcategories }); input.value = ''; draw(); redrawParent(); } };
    btn.addEventListener('click', add);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    body.append(el('div', { class: 'manager-add' }, [input, btn]));
  };
  draw();
  sheet(body, { title: cat.name + ' · subcategories' });
}

function openPaymentMethods(rerender) {
  const body = el('div', { class: 'manager' });
  const draw = () => {
    body.innerHTML = '';
    store.getState().paymentMethods.forEach((m) => {
      const del = el('button', { class: 'move-btn danger', type: 'button', text: '✕' });
      del.addEventListener('click', () => { store.removePaymentMethod(m); draw(); });
      body.append(el('div', { class: 'manager-row' }, [el('span', { class: 'sub-name', text: m }), del]));
    });
    const input = el('input', { class: 'text-input', type: 'text', placeholder: 'New payment method' });
    const btn = el('button', { class: 'btn btn-primary', type: 'button', text: 'Add' });
    const add = () => { const v = input.value.trim(); if (v) { store.addPaymentMethod(v); input.value = ''; draw(); } };
    btn.addEventListener('click', add);
    body.append(el('div', { class: 'manager-add' }, [input, btn]));
  };
  draw();
  sheet(body, { title: 'Payment methods' });
}

function openCategoryBudgets(state, cur) {
  const body = el('div', { class: 'manager' });
  const cats = [...store.getCategories('personal'), ...store.getCategories('professional')];
  cats.forEach((c) => {
    const val = state.budgets.categories[c.id] ?? '';
    const input = el('input', { class: 'inline-input', type: 'number', inputmode: 'decimal', placeholder: '—', value: val });
    input.addEventListener('change', () => { store.setCategoryBudget(c.id, input.value); toast('Saved'); });
    body.append(el('div', { class: 'manager-row' }, [el('span', { class: 'sub-name', text: c.name }), input, el('span', { class: 'muted', text: cur })]));
  });
  sheet(body, { title: 'Category budgets' });
}

/* ---------------- PIN ---------------- */

function openSetPin() {
  return new Promise((resolve) => {
    const input = el('input', { class: 'text-input pin-set', type: 'password', inputmode: 'numeric', maxlength: '6', placeholder: '4–6 digits' });
    const confirm = el('input', { class: 'text-input pin-set', type: 'password', inputmode: 'numeric', maxlength: '6', placeholder: 'Confirm PIN' });
    const save = el('button', { class: 'btn btn-primary btn-block', type: 'button', text: 'Set PIN' });
    const body = el('div', { class: 'filter-form' }, [
      el('p', { class: 'muted', text: 'The PIN locks the app on this device. If you forget it, you can clear browser data (this erases the app data too).' }),
      field('Enter PIN', input), field('Confirm PIN', confirm), save,
    ]);
    const s = sheet(body, { title: 'Set app PIN' });
    save.addEventListener('click', async () => {
      const a = input.value, c = confirm.value;
      if (!/^\d{4,6}$/.test(a)) { toast('Use 4–6 digits', 'error'); return; }
      if (a !== c) { toast('PINs do not match', 'error'); return; }
      await setPin(a);
      toast('PIN set'); s.close(); resolve(true);
    });
    s.overlay.addEventListener('click', (e) => { if (e.target === s.overlay) resolve(false); });
  });
}

/* ---------------- row builders ---------------- */
function group(title, rows) { return el('div', { class: 'section' }, [el('h2', { class: 'section-title', text: title }), el('div', { class: 'card list-card' }, rows)]); }
function fieldRow(label, node) { return el('div', { class: 'set-row' }, [el('span', { class: 'set-label', text: label }), node]); }
function infoRow(label, value) { return el('div', { class: 'set-row' }, [el('span', { class: 'set-label', text: label }), el('span', { class: 'muted', text: value })]); }
function navRow(label, onClick) {
  const r = el('button', { class: 'set-row set-nav', type: 'button' }, [el('span', { class: 'set-label', text: label }), el('span', { class: 'chev', text: '›' })]);
  r.addEventListener('click', onClick); return r;
}
function actionRow(label, onClick) {
  const r = el('button', { class: 'set-row set-nav', type: 'button' }, [el('span', { class: 'set-label', text: label }), el('span', { class: 'chev', text: '⤓' })]);
  r.addEventListener('click', onClick); return r;
}
function dangerRow(label, onClick) {
  const r = el('button', { class: 'set-row set-nav danger', type: 'button' }, [el('span', { class: 'set-label', text: label }), el('span', { class: 'chev', text: '›' })]);
  r.addEventListener('click', onClick); return r;
}
function switchRow(label, on, onChange) {
  const t = el('button', { class: 'switch' + (on ? ' on' : ''), type: 'button' }, [el('span', { class: 'knob' })]);
  t.addEventListener('click', () => { const nv = !t.classList.contains('on'); t.classList.toggle('on', nv); onChange(nv); });
  return el('div', { class: 'set-row' }, [el('span', { class: 'set-label', text: label }), t]);
}
function budgetInput(label, value, cur, onSave) {
  const input = el('input', { class: 'inline-input', type: 'number', inputmode: 'decimal', placeholder: '—', value: value ?? '' });
  input.addEventListener('change', () => { onSave(input.value); toast('Saved'); });
  return el('div', { class: 'set-row' }, [el('span', { class: 'set-label', text: label }), el('div', { class: 'inline-money' }, [input, el('span', { class: 'muted', text: cur })])]);
}
function field(label, node) { return el('label', { class: 'field' }, [el('span', { class: 'field-label', text: label }), node]); }
function selectEl(values, current, onChange) {
  const s = el('select', { class: 'select-input' });
  values.forEach((v) => { const o = el('option', { value: v, text: v }); if (v === current) o.selected = true; s.append(o); });
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function numOrNull(v) { return v === '' || v == null ? null : Number(v); }
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function todayStamp() { return new Date().toISOString().slice(0, 10); }
