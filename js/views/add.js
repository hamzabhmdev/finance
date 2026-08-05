// views/add.js — fast expense entry, optimized for one-thumb iPhone use.

import * as store from '../store.js';
import { el, toast } from '../ui.js';
import { toInputDateTime } from '../utils.js';

// If editId is passed, the form edits an existing transaction.
export function render(container, { editId } = {}) {
  const state = store.getState();
  const editing = editId ? store.getTransactions().find((t) => t.id === editId) : null;

  const form = {
    amount: editing ? editing.amount : '',
    currency: editing ? editing.currency : state.settings.defaultCurrency,
    type: editing ? editing.type : 'personal',
    category: editing ? editing.category : '',
    subcategory: editing ? editing.subcategory : '',
    paymentMethod: editing ? editing.paymentMethod : (state.paymentMethods[0] || ''),
    merchant: editing ? editing.merchant : '',
    note: editing ? editing.note : '',
    date: editing ? editing.date : new Date().toISOString(),
    recurring: editing ? editing.recurring : false,
    recurrence: editing ? editing.recurrence || 'monthly' : 'monthly',
  };

  const wrap = el('div', { class: 'view view-add' });
  wrap.append(el('h1', { class: 'view-title', text: editing ? 'Edit expense' : 'Add expense' }));

  // Amount — big, autofocused, numeric keypad.
  const amountInput = el('input', {
    class: 'amount-input',
    type: 'text',
    inputmode: 'decimal',
    placeholder: '0',
    value: form.amount || '',
    'aria-label': 'Amount',
  });
  amountInput.addEventListener('input', () => {
    amountInput.value = amountInput.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    form.amount = amountInput.value;
  });

  const currencySel = selectField(state.settings.currencies, form.currency, (v) => (form.currency = v));
  currencySel.classList.add('currency-mini');

  wrap.append(
    el('div', { class: 'amount-row' }, [
      el('span', { class: 'amount-currency', text: form.currency }),
      amountInput,
    ]),
    el('div', { class: 'amount-currency-picker' }, [labelWrap('Currency', currencySel)]),
  );

  // Type toggle — personal / professional.
  const typeToggle = el('div', { class: 'seg' });
  ['personal', 'professional'].forEach((t) => {
    const b = el('button', { class: 'seg-btn' + (form.type === t ? ' active' : ''), type: 'button', text: cap(t) });
    b.addEventListener('click', () => {
      form.type = t;
      form.category = '';
      form.subcategory = '';
      typeToggle.querySelectorAll('.seg-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      rebuildCategories();
    });
    typeToggle.append(b);
  });
  wrap.append(labelWrap('Type', typeToggle));

  // Categories — chips.
  const catHost = el('div', { class: 'chips' });
  const subHost = el('div', { class: 'chips chips-sub' });
  function rebuildCategories() {
    catHost.innerHTML = '';
    subHost.innerHTML = '';
    const cats = store.getCategories(form.type);
    cats.forEach((c) => {
      const chip = el('button', { class: 'chip' + (form.category === c.name ? ' active' : ''), type: 'button', text: c.name });
      chip.addEventListener('click', () => {
        form.category = c.name;
        form.subcategory = '';
        catHost.querySelectorAll('.chip').forEach((x) => x.classList.remove('active'));
        chip.classList.add('active');
        buildSubs(c);
      });
      catHost.append(chip);
    });
    const current = cats.find((c) => c.name === form.category);
    if (current) buildSubs(current);
  }
  function buildSubs(cat) {
    subHost.innerHTML = '';
    (cat.subcategories || []).forEach((s) => {
      const chip = el('button', { class: 'chip chip-sm' + (form.subcategory === s ? ' active' : ''), type: 'button', text: s });
      chip.addEventListener('click', () => {
        form.subcategory = form.subcategory === s ? '' : s;
        subHost.querySelectorAll('.chip').forEach((x) => x.classList.remove('active'));
        if (form.subcategory) chip.classList.add('active');
      });
      subHost.append(chip);
    });
  }
  rebuildCategories();
  wrap.append(labelWrap('Category', catHost), subHost);

  // Payment method.
  const paySel = selectField(state.paymentMethods, form.paymentMethod, (v) => (form.paymentMethod = v));
  wrap.append(labelWrap('Payment method', paySel));

  // Merchant + note.
  const merchant = el('input', { class: 'text-input', type: 'text', placeholder: 'e.g. Marjane, Meta Ads', value: form.merchant });
  merchant.addEventListener('input', () => (form.merchant = merchant.value));
  wrap.append(labelWrap('Merchant / recipient', merchant));

  const note = el('input', { class: 'text-input', type: 'text', placeholder: 'Optional note', value: form.note });
  note.addEventListener('input', () => (form.note = note.value));
  wrap.append(labelWrap('Note', note));

  // Date/time.
  const dateInput = el('input', { class: 'text-input', type: 'datetime-local', value: toInputDateTime(form.date) });
  dateInput.addEventListener('input', () => (form.date = new Date(dateInput.value).toISOString()));
  wrap.append(labelWrap('Date & time', dateInput));

  // Recurring toggle.
  const recWrap = el('div', { class: 'switch-row' });
  const recToggle = el('button', { class: 'switch' + (form.recurring ? ' on' : ''), type: 'button', 'aria-label': 'Recurring' }, [el('span', { class: 'knob' })]);
  const recSel = selectField(['monthly', 'weekly', 'yearly'], form.recurrence, (v) => (form.recurrence = v));
  recSel.style.display = form.recurring ? '' : 'none';
  recToggle.addEventListener('click', () => {
    form.recurring = !form.recurring;
    recToggle.classList.toggle('on', form.recurring);
    recSel.style.display = form.recurring ? '' : 'none';
  });
  recWrap.append(el('span', { text: 'Recurring expense' }), recToggle);
  wrap.append(labelWrap('', recWrap), recSel);

  // Save.
  const saveBtn = el('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button', text: editing ? 'Save changes' : 'Add expense' });
  saveBtn.addEventListener('click', () => {
    const amt = parseFloat(form.amount);
    if (!amt || amt <= 0) { toast('Enter a valid amount', 'error'); amountInput.focus(); return; }
    if (!form.category) { toast('Pick a category', 'error'); return; }
    if (editing) {
      store.updateTransaction(editing.id, form);
      toast('Expense updated');
      location.hash = '#/transactions';
    } else {
      store.addTransaction(form);
      toast('Expense added');
      location.hash = '#/dashboard';
    }
  });
  wrap.append(saveBtn);

  if (editing) {
    const del = el('button', { class: 'btn btn-ghost btn-block', type: 'button', text: 'Delete this expense' });
    del.addEventListener('click', async () => {
      const { confirmDialog } = await import('../ui.js');
      if (await confirmDialog({ title: 'Delete expense?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true })) {
        store.deleteTransaction(editing.id);
        toast('Expense deleted');
        location.hash = '#/transactions';
      }
    });
    wrap.append(del);
  }

  container.append(wrap);
  if (!editing) setTimeout(() => amountInput.focus(), 60);
}

/* helpers */
function labelWrap(label, node) {
  return el('label', { class: 'field' }, [label ? el('span', { class: 'field-label', text: label }) : null, node]);
}
function selectField(options, value, onChange) {
  const sel = el('select', { class: 'select-input' });
  options.forEach((o) => {
    const opt = el('option', { value: o, text: cap(o) });
    if (o === value) opt.selected = true;
    sel.append(opt);
  });
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
