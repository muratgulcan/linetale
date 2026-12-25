#!/usr/bin/env node
// Usage: node build.mjs <name.flow.json> [--check]
// Checks every quoted line and message against the real source, then writes <name>.html next to the flow file.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { KINDS, wrap, draw, legend } from './layout.mjs';
import { LABELS } from './labels.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_\w{30,}|\bxox[baprs]-\w|(?:password|passwd|secret|api[_-]?key|token)["']?\s*[:=]\s*["'][^"'\s${}<>]{8,}["']/i;
const squash = t => t.replace(/\s+/g, ' ').trim();
// Resource files may hold \u00e7 or '' where the user sees the plain character.
const decode = t => t.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(["'])/g, '$1').replace(/''/g, "'");
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const isText = v => typeof v === 'string' && v.trim() !== '';

export function build(flowFile) {
  const errors = [], notes = [], fail = m => { errors.push(m); };
  const dir = path.dirname(path.resolve(flowFile)), out = path.resolve(flowFile).replace(/(\.flow)?\.json$/, '') + '.html';
  let doc;
  try { doc = JSON.parse(fs.readFileSync(flowFile, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return { errors: [`${flowFile}: ${e.message}`], notes, out }; }

  // --- page texts
  const lang = doc.lang || 'en', L = { ...(LABELS[lang] || {}), ...(doc.labels || {}) };
  const missing = Object.keys(LABELS.en).filter(k => !isText(L[k]));
  if (missing.length) fail(`labels: "${lang}" is not built in; add these keys under "labels": ${missing.join(', ')}`);
  for (const k of ['title', 'intro']) if (!isText(doc[k])) fail(`"${k}" is empty`);

  // --- source files, always inside one of the declared roots
  const roots = {}, files = {};
  for (const [k, p] of Object.entries({ '': doc.root || '.', ...(doc.roots || {}) })) {
    try { roots[k] = fs.realpathSync(path.resolve(dir, p)); } catch { fail(`root "${k || 'root'}" not found: ${p}`); }
  }
  const load = name => files[name] ??= (() => {
    const m = String(name).match(/^([\w-]{2,}):(.+)$/), root = roots[m ? m[1] : ''], rel = m ? m[2] : String(name);
    if (!root) return { error: `unknown root in "${name}"` };
    let full;
    try { full = fs.realpathSync(path.resolve(root, rel)); } catch { return { error: `file not found: ${name}` }; }
    const inside = path.relative(root, full);
    if (inside.startsWith('..') || path.isAbsolute(inside)) return { error: `file is outside the project: ${name}` };
    const rel1 = inside.replace(/\\/g, '/'), f = { root, rel: rel1, shown: m ? `${m[1]}/${rel1}` : rel1, lines: fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/), added: new Set() };
    f.text = decode(f.lines.join('\n'));
    if (doc.diffBase) f.added = changed(f, doc.diffBase);
    return f;
  })();
  const changed = (f, base) => {
    const git = (...a) => execFileSync('git', ['-C', f.root, ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(), set = new Set();
    try {
      if (base.startsWith('-')) throw Error('not a commit or branch');
      if (!git('ls-files', '--', f.rel).trim()) return new Set(f.lines.map((_, i) => i + 1));
      for (const m of git('diff', '-U0', '--no-ext-diff', base, '--', f.rel).matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm))
        for (let i = 0; i < Number(m[2] ?? 1); i++) set.add(Number(m[1]) + i);
    } catch (e) { fail(`diffBase "${base}": ${squash(String(e.stderr || e.message)).slice(0, 160)}`); }
    return set;
  };

  const seen = {}, explained = {};
  const block = (id, c) => {
    const at = `${id} ${c.file}`, f = load(c.file);
    if (f.error) return fail(`${id}: ${f.error}`);
    if (!isText(c.name)) fail(`${at}: "name" is empty (function or section shown to the reader)`);
    if (!(Number.isInteger(c.from) && Number.isInteger(c.to) && c.from >= 1 && c.from <= c.to && c.to <= f.lines.length)) return fail(`${at}: "from"/"to" must be line numbers between 1 and ${f.lines.length}`);
    if (!Array.isArray(c.say) || !c.say.length) return fail(`${at}: "say" is empty; explain the lines that run in this step`);
    const hi = new Set(), say = {};
    for (const s of c.say) {
      const a = s.line, b = s.to ?? a;
      if (!(Number.isInteger(a) && Number.isInteger(b) && a >= c.from && b <= c.to && a <= b)) { fail(`${at}: line ${a}-${b} is not inside ${c.from}-${c.to}`); continue; }
      if (!isText(s.text)) fail(`${at}:${a} has no explanation`);
      const want = squash(String(s.code ?? '')), cut = want.replace(/\s*(\.\.\.|…)$/, ''), have = squash(f.lines[a - 1]);
      if (!want || (cut === want ? have !== want : cut.length < 8 || !have.startsWith(cut))) {
        const near = cut ? f.lines.flatMap((l, i) => squash(l).startsWith(cut) ? [i + 1] : []).slice(0, 3) : [];
        fail(`${at}:${a} says "${want}" but the file has "${have}"${near.length ? `; that text is now on line ${near.join(', ')}` : ''}`);
      }
      for (let i = a; i <= b; i++) { if (hi.has(i)) fail(`${at}:${i} is explained twice in one step`); hi.add(i); }
      say[b - c.from] = s.text;
    }
    const raw = f.lines.slice(c.from - 1, c.to), pad = Math.min(...raw.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length));
    raw.forEach((l, i) => { if (SECRET.test(l)) fail(`${at}:${c.from + i} looks like a secret; choose a smaller block that leaves it out`); });
    const S = seen[c.file] ??= new Set(), E = explained[c.file] ??= new Set();
    raw.forEach((l, i) => { if (/[\p{L}\p{N}]/u.test(l) && !/^\s*(\/\/|\/?\*|#|--|<!--|"""|''')/.test(l)) S.add(c.from + i); });
    hi.forEach(i => E.add(i));
    return { f: f.shown, n: c.name, a: c.from, w: say,
      l: raw.map((t, i) => [t.slice(Math.min(pad, t.match(/^\s*/)[0].length)), hi.has(c.from + i) ? 1 : 0, f.added.has(c.from + i) ? 1 : 0]) };
  };

  // A message must come from the code: every fixed part of the source text has to be in it.
  const problem = (id, p) => {
    for (const k of ['message', 'why', 'fix']) if (!isText(p[k])) fail(`${id}: problem "${k}" is empty`);
    if (isText(p.unverified)) { notes.push(`${id}: message not checked against the code (${p.unverified})`); return [p.message, p.why, p.fix]; }
    if (!p.source || !isText(p.source.file) || !isText(p.source.text)) { fail(`${id}: problem needs "source": {"file","text"}, or "unverified": "<reason>"`); return [p.message, p.why, p.fix]; }
    const f = load(p.source.file), text = decode(p.source.text);
    if (f.error) fail(`${id}: ${f.error}`);
    else if (!f.text.includes(text)) fail(`${id}: ${p.source.file} does not contain "${p.source.text}"`);
    else for (const part of text.split(/\$?\{+[^{}]*\}+|%\d*\$?[-.\d]*[sdfv@]|#\{[^}]*\}|["'`]\s*\+[^+]*\+\s*["'`]/).map(squash).filter(t => /[\p{L}\p{N}]/u.test(t)))
      if (!squash(String(p.message)).includes(part)) fail(`${id}: message "${p.message}" does not match the source text "${text}"`);
    return [p.message, p.why, p.fix];
  };

  // --- flows
  const flows = Array.isArray(doc.flows) ? doc.flows : [], ids = new Set(), data = [], sections = [];
  if (!flows.length) fail('"flows" is empty');
  const flowIds = new Set(flows.map(f => f.id));
  if (flowIds.size !== flows.length) fail('two flows have the same id');
  for (const g of flows) {
    const n0 = errors.length, steps = Array.isArray(g.steps) ? g.steps : [], edges = Array.isArray(g.edges) ? g.edges : [], refs = {}, texts = new Set();
    if (!/^[a-z][\w-]*$/i.test(g.id || '')) fail(`flow id "${g.id}" must be letters, digits, - or _`);
    if (!isText(g.title)) fail(`${g.id}: "title" is empty`);
    if (steps.length < 3) { fail(`${g.id}: a flow needs at least start, one step and end`); continue; }
    if (steps.length > 70) notes.push(`${g.id}: ${steps.length} steps; consider splitting it into linked flows`);
    steps.forEach((s, i) => {
      if (!/^[a-z][\w-]*$/i.test(s.id || '')) return fail(`${g.id}: step id "${s.id}" must be letters, digits, - or _`);
      if (ids.has(s.id)) fail(`${s.id}: step id is used twice`); ids.add(s.id);
      if (!KINDS[s.kind]) return fail(`${s.id}: kind "${s.kind}" must be one of ${Object.keys(KINDS).join(', ')}`);
      if ((s.kind === 'start') !== (i === 0) || (s.kind === 'end') !== (i === steps.length - 1)) fail(`${s.id}: the first step must be the only "start", the last step the only "end"`);
      if (s.side && (s.kind === 'start' || s.kind === 'end')) fail(`${s.id}: start and end stay in the main column`);
      if (!isText(s.text)) return fail(`${s.id}: "text" is empty`);
      if (!wrap(s.text, s.kind, s.side)) fail(`${s.id}: "${s.text}" does not fit in the shape; shorten it`);
      if (texts.has(s.text)) fail(`${s.id}: "${s.text}" is used by another step; make the names different`); texts.add(s.text);
      if (s.kind === 'error' && !s.problems?.length) fail(`${s.id}: an error step needs "problems"`);
      const code = (s.code || []).map(c => block(s.id, c)).filter(Boolean);
      if (!s.code?.length && s.kind !== 'start' && s.kind !== 'end' && !isText(s.noCode)) fail(`${s.id}: add "code", or "noCode": "<why no code is shown>"`);
      if (code[0]) {
        const b = code[0], base = b.f.split('/').pop().replace(/(.)\.\w+$/, '$1'), line = ':' + (b.a + b.l.findIndex(l => l[1])), max = s.kind === 'decision' ? 20 : 30;
        refs[s.id] = (base.length + line.length > max ? base.slice(0, max - line.length - 1) + '…' : base) + line;
      }
      const links = (s.links || []).map(l => {
        if (typeof l === 'string') { if (!flowIds.has(l)) fail(`${s.id}: linked flow "${l}" does not exist`); return [flows.find(f => f.id === l)?.title || l, '#f-' + l]; }
        if (!isText(l?.title) || !/^(https?:\/\/|[\w./-]+\.html(#[\w-]+)?$)/.test(l?.href || '')) fail(`${s.id}: a link is a flow id or {"title","href"} with an http(s) address or an .html file`);
        return [l?.title || '', l?.href || ''];
      });
      data.push({ id: s.id, g: g.id, gt: g.title, t: s.text, d: s.note || '', x: s.noCode || '', p: (s.problems || []).map(p => problem(s.id, p)), k: links, c: code });
    });
    // --- the drawing must be a complete algorithm
    const known = new Set(steps.map(s => s.id)), pairs = new Set();
    for (const e of edges) {
      if (!Array.isArray(e) || !known.has(e[0]) || !known.has(e[1]) || e[0] === e[1]) { fail(`${g.id}: edge ${JSON.stringify(e)} must join two different steps of this flow`); continue; }
      if (pairs.has(e[0] + ' ' + e[1])) fail(`${g.id}: ${e[0]} -> ${e[1]} is written twice`); pairs.add(e[0] + ' ' + e[1]);
      if ((e[2] || '').length > 12) fail(`${g.id}: label "${e[2]}" is longer than 12 characters`);
    }
    const last = steps[steps.length - 1].id;
    for (const s of steps) {
      const exits = edges.filter(e => e[0] === s.id), names = exits.map(e => e[2]);
      if (s.id === last) { if (exits.length) fail(`${s.id}: the end has no exit`); }
      else if (s.kind === 'decision') { if (exits.length < 2 || names.some(t => !isText(t)) || new Set(names).size !== names.length) fail(`${s.id}: a decision needs two or more exits with different labels`); }
      else if (exits.length !== 1 || names[0]) fail(`${s.id}: needs exactly one exit without a label, has ${exits.length}`);
    }
    const reach = (from, a, b) => { const r = new Set([from]); for (const x of r) for (const e of edges) if (e[a] === x) r.add(e[b]); return r; };
    const fwd = reach(steps[0].id, 0, 1), back = reach(last, 1, 0);
    for (const s of steps) { if (!fwd.has(s.id)) fail(`${s.id}: cannot be reached from the start`); if (!back.has(s.id)) fail(`${s.id}: never reaches the end`); }
    if (errors.length === n0) sections.push(`<section id="f-${g.id}"><h2>${esc(g.title)}</h2>${g.note ? `<p>${esc(g.note)}</p>` : ''}${sections.length ? '' : `<div id="key">${legend(L)}</div>`}<div class="pan">${draw(g, refs, L, fail)}</div></section>`);
  }

  for (const f in seen) {
    const rest = [...seen[f]].filter(i => !explained[f].has(i)).sort((a, b) => a - b);
    if (rest.length) notes.push(`${f}: shown but not explained in any step: ${ranges(rest)}`);
  }
  notes.push(...drift(out, data));
  if (errors.length) return { errors, notes, out };
  const json = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');
  const put = { LANG: esc(lang), TITLE: esc(doc.title), INTRO: esc(doc.intro), SECTIONS: sections.join('\n'), DATA: json(data), LABELS: json(L),
    SEARCH: esc(L.search), HINT: esc(L.searchHint), STUCK: esc(L.stuck), PREV: esc(L.prev), NEXT: esc(L.next), CLOSE: esc(L.close), PANEL: esc(L.panel) };
  const html = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8').replace(/\{\{([A-Z]+)\}\}/g, (_, k) => put[k]);
  return { errors, notes, out, html, stats: { flows: flows.length, steps: data.length, lines: Object.values(explained).reduce((n, s) => n + s.size, 0), problems: data.reduce((n, s) => n + s.p.length, 0) } };
}

const ranges = a => a.reduce((r, n) => { const l = r[r.length - 1]; if (l && l[1] === n - 1) l[1] = n; else r.push([n, n]); return r; }, []).map(([x, y]) => x === y ? x : `${x}-${y}`).join(', ');

// Compares the explained lines with the previous page, so an explanation of changed code is read again.
function drift(out, data) {
  if (!fs.existsSync(out)) return [];
  const m = fs.readFileSync(out, 'utf8').match(/<script id="data" type="application\/json">(.*?)<\/script>/s);
  let old; try { old = JSON.parse(m[1]); } catch { return []; }
  const parts = s => s.c.flatMap(b => { let from = b.l.findIndex(l => l[1]); return Object.keys(b.w).map(Number).sort((x, y) => x - y).map(end => { while (from < end && !b.l[from][1]) from++; const code = b.l.slice(from, end + 1).map(l => l[0].trim()).join('\n'); const r = { say: b.w[end], code, at: `${b.f}:${b.a + from}` }; from = end + 1; return r; }); });
  return data.flatMap(s => { const o = old.find(x => x.id === s.id); if (!o) return []; const before = parts(o); return parts(s).filter(p => before.some(b => b.say === p.say && b.code !== p.code) && !before.some(b => b.say === p.say && b.code === p.code)).map(p => `${s.id} ${p.at}: code changed since the last page, the explanation did not; read it again`); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--'));
  if (!file) { console.error('Usage: node build.mjs <name.flow.json> [--check]'); process.exit(2); }
  const r = build(file);
  for (const n of r.notes) console.log('note: ' + n);
  if (r.errors.length) { for (const e of r.errors) console.error('ERROR ' + e); console.error(`${r.errors.length} error(s); no page written`); process.exit(1); }
  if (!args.includes('--check')) fs.writeFileSync(r.out, r.html);
  console.log(`${args.includes('--check') ? 'OK' : 'Written: ' + r.out} (${r.stats.flows} flows, ${r.stats.steps} steps, ${r.stats.lines} explained lines, ${r.stats.problems} problems)`);
}
