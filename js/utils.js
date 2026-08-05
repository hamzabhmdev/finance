// utils.js — pure functions for dates, money, and statistics.
// No storage access here; everything takes data as arguments so it's testable.

/* ---------- Money ---------- */

const CURRENCY_SYMBOL = { MAD: 'DH', EUR: '€', USD: '$' };

export function formatMoney(amount, currency = 'MAD') {
  const n = Number(amount) || 0;
  const sym = CURRENCY_SYMBOL[currency] || currency;
  const formatted = n.toLocaleString('en-US', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === 'MAD' ? `${formatted} ${sym}` : `${sym}${formatted}`;
}

/* ---------- Dates ---------- */

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - day);
  return x;
}
export function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
export function startOfQuarter(d = new Date()) {
  return new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);
}
export function startOfYear(d = new Date()) {
  return new Date(d.getFullYear(), 0, 1);
}
export function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

export function monthKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}
export function toInputDateTime(iso) {
  // yyyy-MM-ddThh:mm for <input type="datetime-local">
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- Filtering & aggregation ---------- */

export function sum(txs) {
  return txs.reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

export function inRange(txs, from, to) {
  const f = from ? new Date(from).getTime() : -Infinity;
  const t = to ? new Date(to).getTime() : Infinity;
  return txs.filter((x) => {
    const time = new Date(x.date).getTime();
    return time >= f && time <= t;
  });
}

export function byType(txs, type) {
  return type ? txs.filter((t) => t.type === type) : txs;
}

// Totals for the standard dashboard periods.
export function periodTotals(txs, now = new Date()) {
  return {
    today: sum(inRange(txs, startOfDay(now))),
    week: sum(inRange(txs, startOfWeek(now))),
    month: sum(inRange(txs, startOfMonth(now))),
    quarter: sum(inRange(txs, startOfQuarter(now))),
    year: sum(inRange(txs, startOfYear(now))),
  };
}

// Group totals by month key -> amount, for the last N months (chronological).
export function monthlySeries(txs, months = 6, now = new Date()) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const start = addMonths(startOfMonth(now), -i);
    const end = addMonths(start, 1);
    const key = monthKey(start);
    out.push({ key, label: monthLabel(key), total: sum(inRange(txs, start, new Date(end - 1))) });
  }
  return out;
}

// Category breakdown -> sorted [{name, total}]
export function categoryBreakdown(txs) {
  const map = new Map();
  txs.forEach((t) => map.set(t.category, (map.get(t.category) || 0) + Number(t.amount)));
  return [...map.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
}

// Number of calendar months spanned by the data (min 1) — for realistic averages.
export function monthsSpanned(txs, now = new Date()) {
  if (!txs.length) return 1;
  const dates = txs.map((t) => new Date(t.date).getTime());
  const first = new Date(Math.min(...dates));
  const months =
    (now.getFullYear() - first.getFullYear()) * 12 + (now.getMonth() - first.getMonth()) + 1;
  return Math.max(1, months);
}

export function averages(txs, now = new Date()) {
  const personal = byType(txs, 'personal');
  const professional = byType(txs, 'professional');
  const months = monthsSpanned(txs, now);
  const perMonth = (arr) => sum(arr) / months;
  return {
    months,
    personalMonthly: perMonth(personal),
    professionalMonthly: perMonth(professional),
    totalMonthly: perMonth(txs),
    dailyAvg: sum(txs) / (months * 30.44),
    weeklyAvg: sum(txs) / (months * 4.345),
    yearlyAvg: perMonth(txs) * 12,
  };
}

// This-month vs last-month comparison.
export function monthComparison(txs, now = new Date()) {
  const thisStart = startOfMonth(now);
  const lastStart = addMonths(thisStart, -1);
  const thisTotal = sum(inRange(txs, thisStart, now));
  const lastTotal = sum(inRange(txs, lastStart, new Date(thisStart - 1)));
  const diff = thisTotal - lastTotal;
  const pct = lastTotal ? (diff / lastTotal) * 100 : null;
  return { thisTotal, lastTotal, diff, pct };
}

export function debounce(fn, ms = 200) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}
