// Minimal test harness for the calculation layer. Run: node tests/calc.test.mjs
import {
  sum, inRange, byType, periodTotals, averages, monthComparison,
  categoryBreakdown, monthlySeries, monthsSpanned, formatMoney,
} from '../js/utils.js';

let pass = 0, fail = 0;
const approx = (a, b, eps = 0.01) => Math.abs(a - b) < eps;
function assert(name, cond) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name); }
}

// Fixed "now" so tests are deterministic.
const now = new Date('2026-08-05T12:00:00');
const iso = (d) => new Date(d).toISOString();

const txs = [
  { amount: 100, type: 'personal', category: 'Groceries', date: iso('2026-08-05T09:00') }, // today
  { amount: 50, type: 'professional', category: 'Advertising', date: iso('2026-08-04T09:00') }, // this week/month
  { amount: 200, type: 'personal', category: 'Housing', date: iso('2026-07-15T09:00') }, // last month
  { amount: 80, type: 'professional', category: 'Advertising', date: iso('2026-06-10T09:00') }, // 2 mo ago
  { amount: 20, type: 'personal', category: 'Groceries', date: iso('2026-08-01T09:00') }, // this month
];

console.log('sum & filters');
assert('sum total = 450', sum(txs) === 450);
assert('personal = 320', sum(byType(txs, 'personal')) === 320);
assert('professional = 130', sum(byType(txs, 'professional')) === 130);
assert('inRange July only = 200', sum(inRange(txs, new Date('2026-07-01'), new Date('2026-07-31T23:59'))) === 200);

console.log('periodTotals');
const p = periodTotals(txs, now);
assert('today = 100', p.today === 100);
// Week starts Monday Aug 3, 2026: includes Aug 4 (50) + Aug 5 (100) = 150. Aug 1 is the prior Saturday.
assert('week = 150', p.week === 150);
assert('month Aug = 170', p.month === 170); // 100 + 50 + 20
assert('year 2026 = 450', p.year === 450);

console.log('monthsSpanned & averages');
assert('monthsSpanned = 3 (Jun..Aug)', monthsSpanned(txs, now) === 3);
const a = averages(txs, now);
assert('total monthly avg = 150', approx(a.totalMonthly, 450 / 3));
assert('personal monthly avg ≈ 106.67', approx(a.personalMonthly, 320 / 3));
assert('yearly avg = 1800', approx(a.yearlyAvg, (450 / 3) * 12));

console.log('monthComparison');
const c = monthComparison(txs, now);
assert('this month = 170', c.thisTotal === 170);
assert('last month = 200', c.lastTotal === 200);
assert('diff = -30', c.diff === -30);
assert('pct = -15%', approx(c.pct, -15));

console.log('categoryBreakdown');
const b = categoryBreakdown(txs);
assert('top category Housing (200)', b[0].name === 'Housing' && b[0].total === 200);
assert('groceries = 120', b.find((x) => x.name === 'Groceries').total === 120);

console.log('monthlySeries');
const s = monthlySeries(txs, 3, now);
assert('3 buckets', s.length === 3);
assert('Jun bucket = 80', s[0].total === 80);
assert('Jul bucket = 200', s[1].total === 200);
assert('Aug bucket = 170', s[2].total === 170);

console.log('formatMoney');
assert('MAD format', formatMoney(1234.5, 'MAD') === '1,234.50 DH');
assert('MAD whole number no decimals', formatMoney(1200, 'MAD') === '1,200 DH');
assert('EUR format', formatMoney(1000, 'EUR') === '€1,000');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
