import { demo } from '../scripts/demo.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from '../plugins/linetale/skills/draw/scripts/build.mjs';
import { LABELS } from '../plugins/linetale/skills/draw/scripts/labels.mjs';

const SHOP = fileURLToPath(new URL('../examples/shop', import.meta.url));
// A private copy of the example, changed by the test before it is built.
const run = (change = () => {}, before) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'linetale-'));
  try {
    fs.cpSync(SHOP, dir, { recursive: true });
    const file = path.join(dir, '.flows/order/order.flow.json'), doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    before?.(dir);
    change(doc, Object.fromEntries(doc.flows.flatMap(f => f.steps).map(s => [s.id, s])), dir);
    fs.writeFileSync(file, JSON.stringify(doc));
    return build(file);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
const fails = (change, pattern) => { const r = run(change); assert.match(r.errors.join('\n'), pattern); assert.equal(r.html, undefined); };
const edit = (dir, file, a, b) => { const p = path.join(dir, file), t = fs.readFileSync(p, 'utf8'); assert.ok(t.includes(a)); fs.writeFileSync(p, t.replace(a, b)); };

test('the example builds and its page is up to date', () => {
  const r = run();
  assert.deepEqual(r.errors, []);
  assert.equal(r.html, fs.readFileSync(path.join(SHOP, '.flows/order/order.html'), 'utf8').replace(/\r\n/g, '\n'));
});
test('the live demo is the example page with the intro bar', () => {
  const read = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read(fileURLToPath(new URL('../docs/index.html', import.meta.url))), demo());
});
test('a moved line stops the build and tells where it is now', () => fails((d, s, dir) => edit(dir, 'src/orders.js', 'const orders', '\nconst orders'), /o3 src\/orders\.js:9 says .* now on line 10/));
test('a changed line stops the build', () => fails((d, s, dir) => edit(dir, 'src/orders.js', 'quantity < 1', 'quantity < 2'), /o5 .*says/));
test('a message that is not in the code stops the build', () => {
  fails((d, s) => { s.o4.problems[0].message = 'Please log in.'; }, /does not match the source text/);
  fails((d, s) => { s.o4.problems[0].source.text = 'Please log in.'; }, /does not contain/);
  fails((d, s) => { delete s.o4.problems[0].source; }, /needs "source"/);
});
test('escaped characters in resource files are read as the user sees them', () => {
  const r = run((d, s, dir) => {
    fs.writeFileSync(path.join(dir, 'tr.properties'), "a=M\\u00fc\\u015fteri {0} yok, ''{1}'' dene.\n");
    s.o4.problems[0] = { message: "Müşteri … yok, '…' dene.", why: 'x', fix: 'y', source: { file: 'tr.properties', text: "M\\u00fc\\u015fteri {0} yok, ''{1}'' dene." } };
  });
  assert.deepEqual(r.errors, []);
});
test('an incomplete algorithm stops the build', () => {
  fails(d => { d.flows[0].edges = d.flows[0].edges.filter(e => e[1] !== 'o4'); }, /o3: a decision needs two or more exits/);
  fails(d => { d.flows[0].edges.push(['o2', 'o7']); }, /o2: needs exactly one exit/);
  fails(d => { d.flows[1].edges = d.flows[1].edges.map(e => e[0] === 'p6' ? ['p6', 'p4'] : e[0] === 'p3' ? ['p3', 'p2'] : e); }, /never reaches the end/);
});
test('files outside the project and secrets are refused', () => {
  fails((d, s) => { s.o3.code[0].file = '../../../secret.txt'; }, /file (not found|is outside)/);
  fails((d, s) => { s.o3.code[0].file = 'src/../../' + 'x'; }, /file (not found|is outside)/);
  fails((d, s, dir) => { edit(dir, 'src/orders.js', 'const orders = [];', 'const password = "hunter2hunter2";'); s.o3.code[0].from = 4; }, /looks like a secret/);
});
test('text from the flow file and the code cannot become markup', () => {
  const r = run((d, s, dir) => { d.title = '<img src=x>{{DATA}}'; s.o3.text = '<b>hi</b> & "x"?'; s.o3.note = '</script><script>alert(1)</script>'; });
  assert.deepEqual(r.errors, []);
  assert.ok(r.html.includes('<title>&lt;img src=x>{{DATA}}</title>') && !r.html.includes('</script><script>alert') && !r.html.includes('<b>hi'));
  fails((d, s) => { s.o3.links = [{ title: 'x', href: 'javascript:alert(1)' }]; }, /a link is/);
});
test('two explanations for one line and long names are refused', () => {
  fails((d, s) => { s.o3.code[0].say.push(s.o3.code[0].say[0]); }, /explained twice/);
  fails((d, s) => { s.o3.text = 'x'.repeat(60); }, /does not fit/);
});
test('other languages need all page texts', () => {
  fails(d => { d.lang = 'de'; }, /"de" is not built in/);
  assert.deepEqual(run(d => { d.lang = 'de'; d.labels = LABELS.en; }).errors, []);
  assert.deepEqual(Object.keys(LABELS.tr), Object.keys(LABELS.en));
});
test('changed lines are marked against a git base', () => {
  const r = run(d => { d.diffBase = 'HEAD'; d.flows[0].steps[2].code[0].say[0].code = 'if (!customerId) { // now'; }, dir => {
    const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { stdio: 'pipe' });
    git('init', '-q'); git('add', '.'); git('commit', '-qm', 'x'); edit(dir, 'src/orders.js', 'if (!customerId) {', 'if (!customerId) { // now');
  });
  assert.deepEqual(r.errors, []);
  const s = JSON.parse(r.html.match(/id="data" type="application\/json">(.*?)<\/script>/s)[1]).find(x => x.id === 'o3');
  assert.deepEqual(s.c[0].l.flatMap((l, i) => l[2] ? [s.c[0].a + i] : []), [9]);
  fails(d => { d.diffBase = '--output=x'; }, /diffBase/);
});
test('an explanation is listed when only the code below it changed', () => {
  const r = run((d, s, dir) => { edit(dir, 'src/orders.js', 'quantity < 1', 'quantity < 5'); s.o5.code[0].say[0].code = 'if (!Number.isInteger(quantity) || quantity < 5) {'; });
  assert.deepEqual(r.errors, []);
  assert.match(r.notes.join('\n'), /o5 src\/orders\.js:12: code changed/);
});
