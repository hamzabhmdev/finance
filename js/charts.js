// charts.js — dependency-free SVG charts. Return SVG strings.

const NS = 'http://www.w3.org/2000/svg';
const PALETTE = ['#b8926a', '#7d8b74', '#9a8577', '#6f7b8a', '#a8756a', '#8a8779', '#7a8b8b', '#9b7d8a'];

function esc(s) {
  return String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
}

// Bar chart for a monthly series [{label,total}]
export function barChart(series, { currencyFmt } = {}) {
  const w = 320, h = 160, pad = 24, bottom = 20;
  const max = Math.max(1, ...series.map((s) => s.total));
  const n = series.length || 1;
  const bw = (w - pad * 2) / n;
  const bars = series
    .map((s, i) => {
      const bh = ((s.total / max) * (h - pad - bottom));
      const x = pad + i * bw + bw * 0.18;
      const y = h - bottom - bh;
      const val = s.total > 0 ? `<text x="${x + bw * 0.32}" y="${y - 4}" class="ch-val" text-anchor="middle">${currencyFmt ? shortNum(s.total) : s.total}</text>` : '';
      return `<rect x="${x}" y="${y}" width="${bw * 0.64}" height="${Math.max(0, bh)}" rx="4" fill="#b8926a"></rect>
        <text x="${x + bw * 0.32}" y="${h - 6}" class="ch-lbl" text-anchor="middle">${esc(s.label)}</text>${val}`;
    })
    .join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">${bars}</svg>`;
}

// Simple line chart for a series [{label,total}]
export function lineChart(series) {
  const w = 320, h = 160, pad = 24, bottom = 20;
  const max = Math.max(1, ...series.map((s) => s.total));
  const n = series.length;
  if (n < 2) return barChart(series);
  const stepX = (w - pad * 2) / (n - 1);
  const pts = series.map((s, i) => {
    const x = pad + i * stepX;
    const y = h - bottom - (s.total / max) * (h - pad - bottom);
    return [x, y];
  });
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = `M${pts[0][0]} ${h - bottom} ` + pts.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ` L${pts[n - 1][0]} ${h - bottom} Z`;
  const dots = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="#b8926a"/>`).join('');
  const labels = series.map((s, i) => `<text x="${pad + i * stepX}" y="${h - 6}" class="ch-lbl" text-anchor="middle">${esc(s.label)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">
    <path d="${area}" fill="#b8926a" opacity="0.10"/>
    <path d="${path}" fill="none" stroke="#b8926a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}${labels}</svg>`;
}

// Donut chart for breakdown [{name,total}]
export function donutChart(items, { currencyFmt } = {}) {
  const top = items.slice(0, 6);
  const rest = items.slice(6);
  if (rest.length) top.push({ name: 'Other', total: rest.reduce((s, x) => s + x.total, 0) });
  const total = top.reduce((s, x) => s + x.total, 0) || 1;
  const size = 160, r = 60, cx = size / 2, cy = size / 2, sw = 22;
  let acc = 0;
  const circ = 2 * Math.PI * r;
  const rings = top
    .map((it, i) => {
      const frac = it.total / total;
      const dash = frac * circ;
      const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${PALETTE[i % PALETTE.length]}"
        stroke-width="${sw}" stroke-dasharray="${dash} ${circ - dash}"
        stroke-dashoffset="${-acc * circ}" transform="rotate(-90 ${cx} ${cy})"/>`;
      acc += frac;
      return seg;
    })
    .join('');
  const legend = top
    .map((it, i) => `<div class="legend-row"><span class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
      <span class="legend-name">${esc(it.name)}</span>
      <span class="legend-val">${currencyFmt ? currencyFmt(it.total) : it.total}</span></div>`)
    .join('');
  return `<div class="donut-wrap">
    <svg viewBox="0 0 ${size} ${size}" class="donut" role="img">${rings}</svg>
    <div class="legend">${legend}</div></div>`;
}

function shortNum(n) {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
  return String(Math.round(n));
}
