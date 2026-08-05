// store.js — the ONLY module that touches persistence.
// Swap this file for IndexedDB or a cloud backend later without changing views.

import { STORAGE_KEY, SCHEMA_VERSION, defaultData, uid } from './models.js';

let state = null;
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const data = JSON.parse(raw);
    return migrate(data);
  } catch (e) {
    console.error('Failed to read storage, starting fresh copy is NOT auto-applied.', e);
    // Never silently wipe: surface a recoverable error object.
    throw new Error('CORRUPT_STORAGE');
  }
}

function migrate(data) {
  // Future schema upgrades go here. For now just ensure shape.
  if (!data.version) data.version = SCHEMA_VERSION;
  const base = defaultData();
  return {
    ...base,
    ...data,
    settings: { ...base.settings, ...(data.settings || {}) },
    categories: { ...base.categories, ...(data.categories || {}) },
    budgets: { ...base.budgets, ...(data.budgets || {}) },
    transactions: Array.isArray(data.transactions) ? data.transactions : [],
    paymentMethods: data.paymentMethods || base.paymentMethods,
  };
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
}

export function init() {
  state = load();
  // Persist immediately so a first-run default set exists on disk.
  persist();
  return state;
}

export function getState() {
  if (!state) state = load();
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---------- Transactions ---------- */

export function getTransactions() {
  return getState().transactions;
}

export function addTransaction(tx) {
  const now = new Date().toISOString();
  const record = {
    id: uid(),
    amount: Number(tx.amount),
    currency: tx.currency || getState().settings.defaultCurrency,
    date: tx.date || now,
    type: tx.type || 'personal',
    category: tx.category || 'Other',
    subcategory: tx.subcategory || '',
    paymentMethod: tx.paymentMethod || '',
    merchant: tx.merchant || '',
    note: tx.note || '',
    recurring: !!tx.recurring,
    recurrence: tx.recurring ? tx.recurrence || 'monthly' : null,
    createdAt: now,
    updatedAt: now,
  };
  state.transactions.unshift(record);
  persist();
  return record;
}

export function updateTransaction(id, patch) {
  const t = state.transactions.find((x) => x.id === id);
  if (!t) return null;
  Object.assign(t, patch, { updatedAt: new Date().toISOString() });
  if (patch.amount != null) t.amount = Number(patch.amount);
  if (!t.recurring) t.recurrence = null;
  persist();
  return t;
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((x) => x.id !== id);
  persist();
}

export function duplicateTransaction(id) {
  const t = state.transactions.find((x) => x.id === id);
  if (!t) return null;
  const copy = { ...t, id: uid(), createdAt: new Date().toISOString(), date: new Date().toISOString() };
  state.transactions.unshift(copy);
  persist();
  return copy;
}

/* ---------- Categories ---------- */

export function getCategories(type) {
  return getState().categories[type] || [];
}

export function addCategory(type, name) {
  const c = { id: uid(), name: name.trim(), subcategories: [] };
  state.categories[type].push(c);
  persist();
  return c;
}

export function updateCategory(type, id, patch) {
  const c = state.categories[type].find((x) => x.id === id);
  if (c) Object.assign(c, patch);
  persist();
}

export function deleteCategory(type, id) {
  const c = state.categories[type].find((x) => x.id === id);
  state.categories[type] = state.categories[type].filter((x) => x.id !== id);
  persist();
  return c;
}

export function reorderCategory(type, id, direction) {
  const arr = state.categories[type];
  const i = arr.findIndex((x) => x.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  persist();
}

/* ---------- Settings / budgets / payment methods ---------- */

export function updateSettings(patch) {
  Object.assign(state.settings, patch);
  persist();
}

export function updateBudgets(patch) {
  Object.assign(state.budgets, patch);
  persist();
}

export function setCategoryBudget(categoryId, amount) {
  if (amount == null || amount === '') delete state.budgets.categories[categoryId];
  else state.budgets.categories[categoryId] = Number(amount);
  persist();
}

export function addPaymentMethod(name) {
  if (!state.paymentMethods.includes(name)) state.paymentMethods.push(name);
  persist();
}

export function removePaymentMethod(name) {
  state.paymentMethods = state.paymentMethods.filter((m) => m !== name);
  persist();
}

/* ---------- Backup / restore ---------- */

export function exportJSON() {
  return JSON.stringify(getState(), null, 2);
}

export function importJSON(json) {
  const parsed = typeof json === 'string' ? JSON.parse(json) : json;
  if (!parsed || !Array.isArray(parsed.transactions)) throw new Error('INVALID_BACKUP');
  state = migrate(parsed);
  persist();
  return state;
}

export function markBackedUp() {
  state.settings.lastBackup = new Date().toISOString();
  persist();
}

export function replaceState(newState) {
  state = migrate(newState);
  persist();
}

export function clearAll() {
  state = defaultData();
  persist();
}
