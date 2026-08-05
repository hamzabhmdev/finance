// views/dashboard.js — overview of spending, averages, budgets and trends.

import * as store from '../store.js';
import { el } from '../ui.js';
import {
  formatMoney, periodTotals, averages, monthComparison, monthlySeries,
  categoryBreakdown, byType, inRange, startOfMonth, sum,
} from '../utils.js';
import { barChart, donutChart } from '../charts.js';

export function render(container) {
  const state = store.getState();
  const txs = store.getTransactions();
  const cur = state.settings.defaultCurrency;
  const fmt = (n) => formatMoney(n, cur);

  const wrap = el('div', { class: 'view view-dashboard' });
  wrap.append(el('h1', { class: 'view-title', text: 'Overview' }));

  if (!txs.length) {
    wrap.append(emptyState());
    container.append(wrap);
    return;
  }

  const p = periodTotals(txs);
  const avg = averages(txs);
  const cmp = monthComparison(txs);

  // Hero: this month total + comparison.
  const cmpText = cmp.pct == null ? 'No data last month'
    : `${cmp.diff >= 0 ? '▲' : '▼'} ${fmt(Math.abs(cmp.diff))} (${Math.abs(cmp.pct).toFixed(0)}%) vs last month`;
  wrap.append(el('div', { class: 'hero-card' }, [
    el('span', { class: 'hero-label', text: 'Spent this month' }),
    el('span', { class: 'hero-value', text: fmt(p.month) }),
    el('span', { class: `hero-cmp ${cmp.diff >= 0 ? 'up' : 'down'}`, text: cmpText }),
  ]));

  // Period stat grid.
  wrap.append(grid([
    stat('Today', fmt(p.today)),
    stat('This week', fmt(p.week)),
    stat('This month', fmt(p.month)),
    stat('This year', fmt(p.year)),
  ]));

  // Personal vs professional (this month).
  const monthTx = inRange(txs, startOfMonth());
  const perMonth = sum(byType(monthTx, 'personal'));
  const proMonth = sum(byType(monthTx, 'professional'));
  wrap.append(section('This month split', grid([
    stat('Personal', fmt(perMonth), 'accent-personal'),
    stat('Professional', fmt(proMonth), 'accent-pro'),
  ])));

  // Averages.
  wrap.append(section('Monthly averages', grid([
    stat('Personal / mo', fmt(avg.personalMonthly)),
    stat('Professional / mo', fmt(avg.professionalMonthly)),
    stat('Total / mo', fmt(avg.totalMonthly)),
    stat('Total / year', fmt(avg.yearlyAvg)),
  ])));

  // "How much you need" — headline insight.
  wrap.append(section('What you need to earn', el('div', { class: 'need-card' }, [
    needRow('Personal income needed / month', fmt(avg.personalMonthly)),
    needRow('Business must generate / month', fmt(avg.totalMonthly), 'To cover business + personal life'),
    state.budgets.savingsTarget
      ? needRow('Incl. savings target', fmt(avg.totalMonthly + Number(state.budgets.savingsTarget)))
      : null,
  ])));

  // Trend chart (6 months).
  const series = monthlySeries(txs, 6);
  wrap.append(section('Spending over time', el('div', { class: 'card chart-card' }, [svgHost(barChart(series, { currencyFmt: true }))])));

  // Category breakdown donut (this month, fallback all-time).
  const breakdownTx = monthTx.length ? monthTx : txs;
  const breakdown = categoryBreakdown(breakdownTx);
  if (breakdown.length) {
    const top = breakdown[0];
    wrap.append(section(`Top category${monthTx.length ? ' (this month)' : ''}`, el('div', { class: 'card' }, [
      el('div', { class: 'top-cat', html: `<strong>${top.name}</strong> · ${fmt(top.total)}` }),
      svgHost(donutChart(breakdown, { currencyFmt: fmt })),
    ])));
  }

  // Budget progress.
  const budgetCard = renderBudgets(state, monthTx, fmt);
  if (budgetCard) wrap.append(section('Budgets', budgetCard));

  container.append(wrap);
}

function renderBudgets(state, monthTx, fmt) {
  const b = state.budgets;
  if (!b.personalMonthly && !b.professionalMonthly) return null;
  const rows = [];
  const spent = (type) => sum(byType(monthTx, type));
  if (b.personalMonthly) rows.push(budgetBar('Personal', spent('personal'), b.personalMonthly, fmt));
  if (b.professionalMonthly) rows.push(budgetBar('Professional', spent('professional'), b.professionalMonthly, fmt));
  return el('div', { class: 'card' }, rows);
}

function budgetBar(label, spent, budget, fmt) {
  const pct = Math.min(100, (spent / budget) * 100);
  const over = spent > budget;
  return el('div', { class: 'budget-row' }, [
    el('div', { class: 'budget-head' }, [
      el('span', { text: label }),
      el('span', { class: over ? 'over' : '', text: `${fmt(spent)} / ${fmt(budget)}` }),
    ]),
    el('div', { class: 'bar' }, [el('div', { class: 'bar-fill' + (over ? ' over' : ''), style: `width:${pct}%` })]),
    el('span', { class: 'budget-note', text: over ? `Over by ${fmt(spent - budget)}` : `${fmt(budget - spent)} left` }),
  ]);
}

/* small builders */
function grid(cards) { return el('div', { class: 'stat-grid' }, cards); }
function stat(label, value, extra = '') {
  return el('div', { class: `stat-card ${extra}` }, [
    el('span', { class: 'stat-label', text: label }),
    el('span', { class: 'stat-value', text: value }),
  ]);
}
function section(title, node) {
  return el('div', { class: 'section' }, [el('h2', { class: 'section-title', text: title }), node]);
}
function needRow(label, value, sub) {
  return el('div', { class: 'need-row' }, [
    el('div', {}, [el('span', { class: 'need-label', text: label }), sub ? el('span', { class: 'need-sub', text: sub }) : null]),
    el('span', { class: 'need-value', text: value }),
  ]);
}
function svgHost(svgString) { const d = el('div', { class: 'svg-host' }); d.innerHTML = svgString; return d; }
function emptyState() {
  return el('div', { class: 'empty' }, [
    el('div', { class: 'empty-icon', text: '✦' }),
    el('h2', { text: 'No expenses yet' }),
    el('p', { text: 'Tap the + button to record your first expense. Your dashboard will fill in automatically.' }),
    el('a', { class: 'btn btn-primary', href: '#/add', text: 'Add first expense' }),
  ]);
}
