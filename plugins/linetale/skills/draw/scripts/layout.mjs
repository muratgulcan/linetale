// Turns the steps and edges of one flow into an SVG flowchart with classic shapes.
export const KINDS = { start: 50, end: 50, io: 84, process: 78, call: 78, store: 96, decision: 134, error: 84 };
const COLUMN = [255, 665], WIDTH = [330, 300], GAP = 50, JOIN = 22, RAIL = 868, LEFT = 28, LANE = 20;
const FIT = { start: [16, 16], end: [16, 16], decision: [21, 19], io: [30, 26], error: [30, 26] };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const size = t => [...t].reduce((n, c) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1), 0);

// Splits a label into at most two balanced lines; null when it does not fit.
export function wrap(text, kind, side) {
  const max = (FIT[kind] || [32, 28])[side ? 1 : 0], words = text.trim().split(/\s+/);
  if (size(text) <= max) return [words.join(' ')];
  if (kind === 'start' || kind === 'end') return null;
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')], w = Math.max(...pair.map(size));
    if (w <= max && (!best || w < best.w)) best = { w, pair };
  }
  return best && best.pair;
}

export function shape(kind, x, y, w, h) {
  const a = x - w / 2, b = x + w / 2, t = y - h / 2, u = y + h / 2, p = d => `<path class="sh" d="${d}"/>`;
  if (kind === 'start' || kind === 'end') return `<rect class="sh" x="${x - 85}" y="${t}" width="170" height="${h}" rx="${h / 2}"/>`;
  if (kind === 'decision') return p(`M${x} ${t}L${b} ${y}L${x} ${u}L${a} ${y}Z`);
  if (kind === 'io' || kind === 'error') return p(`M${a + 24} ${t}H${b}L${b - 24} ${u}H${a}Z`);
  if (kind === 'store') return p(`M${a} ${t + 10}V${u - 10}A${w / 2} 10 0 0 0 ${b} ${u - 10}V${t + 10}A${w / 2} 10 0 0 0 ${a} ${t + 10}A${w / 2} 10 0 0 0 ${b} ${t + 10}A${w / 2} 10 0 0 0 ${a} ${t + 10}`);
  return p(`M${a} ${t}H${b}V${u}H${a}Z` + (kind === 'call' ? `M${a + 11} ${t}V${u}M${b - 11} ${t}V${u}` : ''));
}

function place(flow, fail) {
  const pos = {}, rows = [];
  for (const s of flow.steps) {
    if (!s.side) rows.push({ main: s });
    else {
      const row = s.beside ? rows.findIndex(r => r.main.id === s.beside) : rows.length - 1;
      if (row < 0) { fail(`${s.id}: "beside" must name an earlier main step`); continue; }
      if (rows[row].side) { fail(`${s.id}: ${rows[row].side.id} is already beside ${rows[row].main.id}; give one of them another "beside"`); continue; }
      rows[row].side = s;
    }
  }
  let y = 14;
  rows.forEach((r, row) => {
    const h = Math.max(KINDS[r.main.kind], r.side ? KINDS[r.side.kind] : 0), cy = y + h / 2;
    for (const [col, s] of [r.main, r.side].entries()) if (s)
      pos[s.id] = { x: COLUMN[col], y: cy, h: KINDS[s.kind], w: WIDTH[col] + (s.kind === 'decision' ? 40 : 0), top: y, col, row, kind: s.kind };
    y += h + GAP;
  });
  return { pos, rows, height: y - GAP + 14 };
}

// Gives overlapping vertical lines their own lane; lines to the same step share one.
function lanes(list) {
  const used = [];
  for (const e of list.sort((p, q) => (p.hi - p.lo) - (q.hi - q.lo))) {
    let i = used.findIndex(l => l.every(o => o.to === e.to || o.hi < e.lo || o.lo > e.hi));
    if (i < 0) i = used.push([]) - 1;
    used[i].push(e); e.lane = i;
  }
  return used.length;
}

export function draw(flow, refs, labels, fail) {
  const { pos, rows, height } = place(flow, fail), last = flow.steps[flow.steps.length - 1].id;
  const left = [], right = [], out = [], bottom = new Set();
  const sideBetween = (a, b) => rows.slice(a, b).some(r => r.side);
  for (const [from, to, label = ''] of flow.edges) {
    const A = pos[from], B = pos[to];
    if (!A || !B) continue;
    const e = { from, to, label, A, B, lo: Math.min(A.row, B.row), hi: Math.max(A.row, B.row) };
    if (A.col === 0 && B.col === 0) { if (B.row === A.row + 1) e.way = 'down'; else { e.way = 'left'; left.push(e); } }
    else if (A.col === 0) {
      if (B.row === A.row) e.way = 'across';
      else if (B.row > A.row && !sideBetween(A.row, B.row)) e.way = 'over';
      else { fail(`${from} -> ${to}: no room for this line; put ${to} beside ${from} or move it lower`); continue; }
    } else if (to === last) e.way = 'rail';
    else if (B.row > A.row && !sideBetween(A.row + 1, B.row) && !bottom.has(from)) { e.way = B.col ? 'down' : 'join'; bottom.add(from); }
    else { e.way = 'right'; right.push(e); }
    out.push(e);
  }
  const nl = lanes(left), nr = lanes(right);
  let svg = '';
  for (const e of out) {
    const { A, B } = e, bt = B.y - B.h / 2, ab = A.y + A.h / 2, join = B.top - JOIN, red = A.kind === 'error';
    const enter = `V${join}H${B.x}V${bt - 4}`;
    let d, lx, ly = A.y - 10, anchor = 'middle';
    if (e.way === 'down') { d = `M${A.x} ${ab}V${bt - 4}`; lx = A.x + 12; ly = ab + 20; anchor = 'start'; }
    else if (e.way === 'across') { d = `M${A.x + A.w / 2} ${A.y}H${B.x - B.w / 2 + (B.kind === 'io' || B.kind === 'error' ? 8 : -4)}`; lx = (A.x + A.w / 2 + B.x - B.w / 2) / 2; }
    else if (e.way === 'over') { d = `M${A.x + A.w / 2} ${A.y}H${B.x}V${bt - 4}`; lx = A.x + A.w / 2 + 8; anchor = 'start'; }
    else if (e.way === 'join') { d = `M${A.x} ${ab}${enter}`; lx = A.x + 12; ly = ab + 20; anchor = 'start'; }
    else if (e.way === 'left') { d = `M${A.x - A.w / 2} ${A.y}H${LEFT - e.lane * LANE}${enter}`; lx = A.x - A.w / 2 - 4; anchor = 'end'; }
    else if (e.way === 'rail') { d = `M${A.x + A.w / 2 - (red || A.kind === 'io' ? 12 : 0)} ${A.y}H${RAIL}V${B.y}H${B.x + 91}`; lx = A.x + A.w / 2 + 4; anchor = 'start'; }
    else { d = `M${A.x + A.w / 2 - (red || A.kind === 'io' ? 12 : 0)} ${A.y}H${RAIL + (e.lane + 1) * LANE}${enter}`; lx = A.x + A.w / 2 + 4; anchor = 'start'; }
    svg += `<path class="ed${red ? ' x' : ''}" marker-end="url(#${red ? 'ax' : 'ar'}-${flow.id})" d="${d}"/>` + (e.label ? `<text class="lb" style="text-anchor:${anchor}" x="${lx}" y="${ly}">${esc(e.label)}</text>` : '');
  }
  for (const s of flow.steps) {
    const q = pos[s.id]; if (!q) continue;
    const lines = wrap(s.text, s.kind, s.side) || [s.text], ref = refs[s.id], k = lines.length + (ref ? 1 : 0), dy = s.kind === 'store' ? 6 : 0;
    svg += `<g class="g ${s.kind}" id="s-${s.id}" role="button" tabindex="0" aria-label="${esc(s.text)}">${shape(s.kind, q.x, q.y, q.w, q.h)}` +
      lines.map((t, i) => `<text x="${q.x}" y="${q.y + 6 + (i - (k - 1) / 2) * 21 + dy}">${esc(t)}</text>`).join('') +
      (ref ? `<text class="ref" x="${q.x}" y="${q.y + 5 + (k - 1) / 2 * 21 + dy}">${esc(ref)}</text>` : '') + '</g>';
  }
  const x0 = -Math.max(0, nl - 1) * LANE - (left.some(e => size(e.label) > 5) ? 20 : 0), w = 890 - x0 + nr * LANE;
  const mark = (n, c) => `<marker id="${n}-${flow.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto" style="overflow:visible"><path d="M-4 -3L10 5L-4 13Z" fill="${c}"/></marker>`;
  return `<svg viewBox="${x0} 0 ${w} ${height}" role="group" aria-label="${esc(flow.title)}"><defs>${mark('ar', 'var(--ink)')}${mark('ax', 'var(--stop)')}</defs>${svg}</svg>`;
}

export const legend = L => [['start', L.kStart], ['io', L.kIo], ['process', L.kProcess], ['call', L.kCall], ['decision', L.kDecision], ['store', L.kStore]]
  .map(([k, t]) => `<span><svg viewBox="0 0 176 96" aria-hidden="true">${shape(k, 88, 48, 160, 80)}</svg>${esc(t)}</span>`).join('');
