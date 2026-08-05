// views/reports.js — deeper analysis over a selectable period.

import * as store from '../store.js';
import { el } from '../ui.js';
import {
  formatMoney, inRange, byType, sum, categoryBreakdown, monthlySeries,
  averages, startOfWeek, startOfMonth, startOfYear, monthKey, monthLabel,
} from '../utils.js';
import { barChart, lineChart, donutChart } from '../charts.js';

let period = 'month'; // day | week | month | year | all

export function render(container) {
  const state = store.getState();
  const cur = state.settings.defaultCurrency;
  const fmt = (n) => formatMoney(n, cur);
  const allTx = store.getTransactions();

  const wrap = el('div', { class: 'view view-reports' });
  wrap.append(el('h1', { class: 'view-title', text: 'Reports' }));

  // Period selector.
  const seg = el('div', { class: 'seg seg-scroll' });
  [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All']].forEach(([v, label]) => {
    const b = el('button', { class: 'seg-btn' + (period === v ? ' active' : ''), type: 'button', text: label });
    b.addEventListener('click', () => { period = v; render(clearAndReturn(container), ); });
    seg.append(b);
  });
  wrap.append(seg);

  if (!allTx.length) {
    wrap.append(el('p', { class: 'muted center', text: 'Add expenses to see reports.' }));
    container.append(wrap);
    return;
  }

  const from = periodStart(period);
  const txs = from ? inRange(allTx, from) : allTx;

  const personal = sum(byType(txs, 'personal'));
  const professional = sum(byType(txs, 'professional'));
  const total = personal + professional;

  // Summary.
  wrap.append(el('div', { class: 'card report-summary' }, [
    line('Total', fmt(total), true),
    line('Personal', fmt(personal)),
    line('Professional', fmt(professional)),
    line('Transactions', String(txs.length)),
  ]));

  // Personal vs professional bar.
  wrap.append(section('Personal vs professional', el('div', { class: 'card' }, [
    svg(barChart([
      { label: 'Personal', total: personal },
      { label: 'Professional', total: professional },
    ], { currencyFmt: true })),
  ])));

  // Trend (12 months line).
  const series = monthlySeries(allTx, 12);
  wrap.append(section('Spending trend (12 months)', el('div', { class: 'card' }, [svg(lineChart(series))])));

  // Category breakdown.
  const breakdown = categoryBreakdown(txs);
  if (breakdown.length) {
    wrap.append(section('Category breakdown', el('div', { class: 'card' }, [svg(donutChart(breakdown, { currencyFmt: fmt }))])));
  }

  // Highest-expense months (all time).
  const monthTotals = monthlyTotals(allTx).sort((a, b) => b.total - a.total).slice(0, 5);
  wrap.append(section('Highest-expense months', el('div', { class: 'card' },
    monthTotals.map((m) => line(monthLabel(m.key), fmt(m.total))))));

  // Recurring expenses.
  const recurring = allTx.filter((t) => t.recurring);
  if (recurring.length) {
    const recTotal = sum(recurring);
    wrap.append(section('Recurring expenses', el('div', { class: 'card' }, [
      line('Committed (as recorded)', fmt(recTotal), true),
      ...dedupeRecurring(recurring).map((r) => line(`${r.merchant || r.category} · ${r.recurrence}`, fmt(r.amount))),
    ])));
  }

  // Averages for the period basis.
  const avg = averages(allTx);
  wrap.append(section('Average spending', el('div', { class: 'card' }, [
    line('Per day', fmt(avg.dailyAvg)),
    line('Per week', fmt(avg.weeklyAvg)),
    line('Per month', fmt(avg.totalMonthly)),
    line('Per year', fmt(avg.yearlyAvg)),
    line('Based on', `${avg.months} month${avg.months === 1 ? '' : 's'} of data`),
  ])));

  container.append(wrap);
}

function periodStart(p) {
  const now = new Date();
  if (p === 'day') { const d = new Date(now); d.setHours(0, 0, 0, 0); return d; }
  if (p === 'week') return startOfWeek(now);
  if (p === 'month') return startOfMonth(now);
  if (p === 'year') return startOfYear(now);
  return null; // all
}

function monthlyTotals(txs) {
  const map = new Map();
  txs.forEach((t) => { const k = monthKey(t.date); map.set(k, (map.get(k) || 0) + t.amount); });
  return [...map.entries()].map(([key, total]) => ({ key, total }));
}

function dedupeRecurring(recurring) {
  const map = new Map();
  recurring.forEach((r) => {
    const k = (r.merchant || r.category) + '|' + r.recurrence;
    if (!map.has(k)) map.set(k, r);
  });
  return [...map.values()];
}

/* helpers */
function section(title, node) { return el('div', { class: 'section' }, [el('h2', { class: 'section-title', text: title }), node]); }
function line(label, value, strong) {
  return el('div', { class: 'kv' + (strong ? ' kv-strong' : '') }, [
    el('span', { class: 'kv-label', text: label }),
    el('span', { class: 'kv-value', text: value }),
  ]);
}
function svg(str) { const d = el('div', { class: 'svg-host' }); d.innerHTML = str; return d; }
function clearAndReturn(container) { container.innerHTML = ''; return container; }
