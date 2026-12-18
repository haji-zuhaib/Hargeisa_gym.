/** Tiny inline-SVG charts (no libraries, works offline). */
import { esc, formatDate } from './utils.js';

/**
 * Body-weight trend line.
 * @param {{kg:number,date:string}[]} entries  oldest → newest
 * @returns {string} SVG markup, or an empty-state message.
 */
export function weightChart(entries) {
  const data = entries.slice(-30);
  if (data.length < 2) {
    return '<p class="chart-empty">Log at least two weights to see your trend.</p>';
  }

  const W = 320, H = 150, padL = 34, padR = 12, padT = 14, padB = 24;
  const values = data.map((e) => e.kg);
  const lo = Math.floor(Math.min(...values) - 1);
  const hi = Math.ceil(Math.max(...values) + 1);
  const x = (i) => padL + (i * (W - padL - padR)) / (data.length - 1);
  const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

  const line = data.map((e, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(e.kg).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1).toFixed(1)},${H - padB} L${padL},${H - padB} Z`;
  const last = data[data.length - 1];
  const first = data[0];
  const delta = Math.round((last.kg - first.kg) * 10) / 10;
  const summary = `Weight trend: ${first.kg} kg on ${formatDate(first.date)} to ${last.kg} kg on ${formatDate(last.date)} `
    + `(${delta >= 0 ? '+' : ''}${delta} kg).`;

  return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
      <defs>
        <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#27d6a2" stop-opacity=".35"/>
          <stop offset="1" stop-color="#27d6a2" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="chart__grid" stroke="currentColor" stroke-opacity=".12">
        <line x1="${padL}" y1="${y(hi)}" x2="${W - padR}" y2="${y(hi)}"/>
        <line x1="${padL}" y1="${y((hi + lo) / 2)}" x2="${W - padR}" y2="${y((hi + lo) / 2)}"/>
        <line x1="${padL}" y1="${y(lo)}" x2="${W - padR}" y2="${y(lo)}"/>
      </g>
      <g class="chart__labels" fill="currentColor" font-size="10" text-anchor="end">
        <text x="${padL - 6}" y="${y(hi) + 3}">${hi}</text>
        <text x="${padL - 6}" y="${y(lo) + 3}">${lo}</text>
      </g>
      <path d="${area}" fill="url(#wfill)"/>
      <path d="${line}" fill="none" stroke="#27d6a2" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${x(data.length - 1)}" cy="${y(last.kg)}" r="4.5" fill="#27d6a2" stroke="#07110f" stroke-width="2"/>
      <g fill="currentColor" font-size="10">
        <text x="${padL}" y="${H - 6}">${esc(formatDate(first.date, { day: 'numeric', month: 'short' }))}</text>
        <text x="${W - padR}" y="${H - 6}" text-anchor="end">${esc(formatDate(last.date, { day: 'numeric', month: 'short' }))}</text>
      </g>
    </svg>
    <p class="chart-caption">${delta >= 0 ? '+' : ''}${delta} kg since ${esc(formatDate(first.date, { day: 'numeric', month: 'short' }))}</p>`;
}
