// views/transactions.js — searchable, filterable history with edit/duplicate/delete.

import * as store from '../store.js';
import { el, toast, confirmDialog, sheet } from '../ui.js';
import { formatMoney, formatDate, debounce, inRange } from '../utils.js';

const filters = { q: '', type: '', category: '', method: '', from: '', to: '', min: '', max: '', recurring: false };

export function render(container) {
  const state = store.getState();
  const cur = state.settings.defaultCurrency;

  const wrap = el('div', { class: 'view view-transactions' });
  wrap.append(el('h1', { class: 'view-title', text: 'Transactions' }));

  // Search + filter button.
  const search = el('input', { class: 'search-input', type: 'search', placeholder: 'Search merchant, note, category…', value: filters.q });
  const filterBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Filters', html: '⚙' });
  wrap.append(el('div', { class: 'search-row' }, [search, filterBtn]));

  const activeChips = el('div', { class: 'active-filters' });
  wrap.append(activeChips);

  const summary = el('div', { class: 'list-summary' });
  wrap.append(summary);

  const list = el('div', { class: 'tx-list' });
  wrap.append(list);

  const draw = () => renderList(list, summary, activeChips, cur, filterBtn);
  search.addEventListener('input', debounce(() => { filters.q = search.value.trim().toLowerCase(); draw(); }, 150));
  filterBtn.addEventListener('click', () => openFilterSheet(state, draw));

  draw();
  container.append(wrap);
}

function applyFilters(txs) {
  let out = txs;
  if (filters.type) out = out.filter((t) => t.type === filters.type);
  if (filters.category) out = out.filter((t) => t.category === filters.category);
  if (filters.method) out = out.filter((t) => t.paymentMethod === filters.method);
  if (filters.recurring) out = out.filter((t) => t.recurring);
  if (filters.from || filters.to) out = inRange(out, filters.from || null, filters.to ? filters.to + 'T23:59:59' : null);
  if (filters.min) out = out.filter((t) => t.amount >= Number(filters.min));
  if (filters.max) out = out.filter((t) => t.amount <= Number(filters.max));
  if (filters.q) {
    out = out.filter((t) =>
      [t.merchant, t.note, t.category, t.subcategory, t.paymentMethod]
        .join(' ').toLowerCase().includes(filters.q));
  }
  return out;
}

function renderList(list, summary, activeChips, cur, filterBtn) {
  const txs = applyFilters(store.getTransactions());
  const fmt = (n) => formatMoney(n, cur);

  const activeCount = ['type', 'category', 'method', 'from', 'to', 'min', 'max']
    .filter((k) => filters[k]).length + (filters.recurring ? 1 : 0);
  filterBtn.classList.toggle('has-filters', activeCount > 0);

  activeChips.innerHTML = '';
  const addChip = (label, key) => {
    const c = el('button', { class: 'filter-chip', type: 'button', html: `${label} ✕` });
    c.addEventListener('click', () => { filters[key] = key === 'recurring' ? false : ''; renderList(list, summary, activeChips, cur, filterBtn); });
    activeChips.append(c);
  };
  if (filters.type) addChip(cap(filters.type), 'type');
  if (filters.category) addChip(filters.category, 'category');
  if (filters.method) addChip(filters.method, 'method');
  if (filters.recurring) addChip('Recurring', 'recurring');
  if (filters.from) addChip('From ' + filters.from, 'from');
  if (filters.to) addChip('To ' + filters.to, 'to');
  if (filters.min) addChip('≥ ' + filters.min, 'min');
  if (filters.max) addChip('≤ ' + filters.max, 'max');

  const total = txs.reduce((s, t) => s + t.amount, 0);
  summary.textContent = `${txs.length} transaction${txs.length === 1 ? '' : 's'} · ${fmt(total)}`;

  list.innerHTML = '';
  if (!txs.length) {
    list.append(el('p', { class: 'muted center', text: 'No transactions match.' }));
    return;
  }

  // Group by date.
  const groups = new Map();
  txs.forEach((t) => {
    const key = formatDate(t.date);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  });
  for (const [date, items] of groups) {
    list.append(el('div', { class: 'tx-day', text: date }));
    items.forEach((t) => list.append(txRow(t, cur, () => renderList(list, summary, activeChips, cur, filterBtn))));
  }
}

function txRow(t, cur, refresh) {
  const fmt = (n) => formatMoney(n, cur);
  const row = el('div', { class: 'tx-row' }, [
    el('div', { class: `tx-dot ${t.type === 'personal' ? 'dot-personal' : 'dot-pro'}` }),
    el('div', { class: 'tx-main' }, [
      el('span', { class: 'tx-title', text: t.merchant || t.category }),
      el('span', { class: 'tx-sub', text: [t.category, t.subcategory, t.paymentMethod].filter(Boolean).join(' · ') + (t.recurring ? ' · ↻' : '') }),
    ]),
    el('span', { class: 'tx-amount', text: fmt(t.amount) }),
  ]);
  row.addEventListener('click', () => openActions(t, cur, refresh));
  return row;
}

function openActions(t, cur, refresh) {
  const body = el('div', { class: 'sheet-actions' }, [
    el('div', { class: 'sheet-tx-head', html: `<strong>${formatMoney(t.amount, cur)}</strong><span>${t.merchant || t.category}</span>` }),
    actionBtn('Edit', () => { s.close(); location.hash = '#/add?edit=' + t.id; }),
    actionBtn('Duplicate', () => { store.duplicateTransaction(t.id); s.close(); toast('Duplicated'); refresh(); }),
    actionBtn('Delete', async () => {
      s.close();
      if (await confirmDialog({ title: 'Delete expense?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true })) {
        store.deleteTransaction(t.id); toast('Deleted'); refresh();
      }
    }, true),
  ]);
  const s = sheet(body, { title: 'Transaction' });
}

function actionBtn(label, onClick, danger) {
  return el('button', { class: 'sheet-btn' + (danger ? ' danger' : ''), type: 'button', text: label, onClick });
}

function openFilterSheet(state, draw) {
  const cats = [...store.getCategories('personal'), ...store.getCategories('professional')].map((c) => c.name);
  const body = el('div', { class: 'filter-form' }, [
    field('Type', selectEl(['', 'personal', 'professional'], filters.type, (v) => (filters.type = v), ['All', 'Personal', 'Professional'])),
    field('Category', selectEl(['', ...cats], filters.category, (v) => (filters.category = v))),
    field('Payment method', selectEl(['', ...state.paymentMethods], filters.method, (v) => (filters.method = v))),
    row([
      field('From', inputEl('date', filters.from, (v) => (filters.from = v))),
      field('To', inputEl('date', filters.to, (v) => (filters.to = v))),
    ]),
    row([
      field('Min amount', inputEl('number', filters.min, (v) => (filters.min = v))),
      field('Max amount', inputEl('number', filters.max, (v) => (filters.max = v))),
    ]),
    checkRow('Recurring only', filters.recurring, (v) => (filters.recurring = v)),
  ]);
  const apply = el('button', { class: 'btn btn-primary btn-block', type: 'button', text: 'Apply filters' });
  const reset = el('button', { class: 'btn btn-ghost btn-block', type: 'button', text: 'Clear all' });
  body.append(apply, reset);
  const s = sheet(body, { title: 'Filters' });
  apply.addEventListener('click', () => { s.close(); draw(); });
  reset.addEventListener('click', () => {
    Object.assign(filters, { type: '', category: '', method: '', from: '', to: '', min: '', max: '', recurring: false });
    s.close(); draw();
  });
}

/* tiny form helpers */
function field(label, node) { return el('label', { class: 'field' }, [el('span', { class: 'field-label', text: label }), node]); }
function row(children) { return el('div', { class: 'field-row' }, children); }
function selectEl(values, current, onChange, labels) {
  const s = el('select', { class: 'select-input' });
  values.forEach((v, i) => {
    const o = el('option', { value: v, text: labels ? labels[i] : (v ? cap(v) : 'All') });
    if (v === current) o.selected = true;
    s.append(o);
  });
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function inputEl(type, val, onChange) {
  const i = el('input', { class: 'text-input', type, value: val || '' });
  i.addEventListener('input', () => onChange(i.value));
  return i;
}
function checkRow(label, val, onChange) {
  const t = el('button', { class: 'switch' + (val ? ' on' : ''), type: 'button' }, [el('span', { class: 'knob' })]);
  t.addEventListener('click', () => { const nv = !t.classList.contains('on'); t.classList.toggle('on', nv); onChange(nv); });
  return el('div', { class: 'switch-row' }, [el('span', { text: label }), t]);
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
