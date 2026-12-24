// prism-build/tests/_schem-gen-tables-run.js — runs the seeded tables of _schem-gen-tables.js through the pasting dialogs and groups what went wrong. A report,
// not a gate (exit code 1 only when a case crashes, or with --strict when something was stored wrong in silence).
//
//   node prism-build/tests/_schem-gen-tables-run.js [--n 3000] [--seed 1] [--workers 2] [--kind tally|survey|tops|joints|prog|stack] [--shrink 300] [--refused 100]
//        [--json <file>] [--html] [--strict] [--ditto] (a tally with single joints and ditto marks; --ditto len: under equal lengths as well)
//        [--over '{"ftin":"marks"}'] the same features for every case: the forms of release 6.2 stand in the head of _schem-gen-tables.js
//   … --show <seed>[,<seed>] [--page]      one case in full: text, lines of the page, button, differences (--page: through the document)
//   … --page 40                            as many cases by both ways, with every difference between them
//   … --ordinary                           ordinary tables and tables with one thing changed: which are refused, and what is asked
//   … --self                               the checks of the judge: ordinary tables must be right, a changed truth must be found
//
// --refused N: the same for N refused cases, to see which ordinary tables are turned away.
// --shrink N: up to N wrong cases are made smaller, one feature at a time, while the same value stays wrong in the same way; what is left names the cause.
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const G = require('./_schem-gen-tables.js');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : (A[i + 1] && !/^--/.test(A[i + 1]) ? A[i + 1] : true); };
const N = +opt('n', 3000), S0 = +opt('seed', 1), W = +opt('workers', 2), KIND = opt('kind', ''), SHR = +opt('shrink', 0), REF = +opt('refused', 0);
const DIT = opt('ditto', ''), OVER = opt('over', '') ? JSON.parse(opt('over')) : null;
const quiet = (f) => { const l = console.log, w = console.warn, e = console.error; console.log = console.warn = console.error = () => {}; try { return f(); } finally { console.log = l; console.warn = w; console.error = e; } };
let app = null; const theApp = () => app || (app = quiet(() => require('./_harness.js').loadApp({ fromSources: !opt('html', false) })));
const TIERS = ['silent', 'noted', 'warned'];

function run(c, o) { try { return G.judge(theApp(), c, o); } catch (e) { return { outcome: 'crash', err: String(e.stack).slice(0, 600), diffs: [], asked: [], lines: [], button: '' }; } }
const sig = (d) => d.topic + '|' + d.tier;
function shrink(seed, want) {      // want = topic|tier of the difference that must stay
  let over = Object.assign({}, OVER || {}); const ok = (o) => { const r = run(G.make(seed, o)); return want === 'refused' ? r.outcome === 'refused' : r.diffs.some((d) => sig(d) === want); };
  const f0 = G.make(seed, over).f, P = G.PLAIN;
  Object.keys(P).forEach((k) => {
    if (k === 'metric' || (OVER && k in OVER)) return;
    const now = G.make(seed, over).f;
    if (k === 'dist') { now.dist.slice().forEach((d) => { const t = Object.assign({}, over, { dist: G.make(seed, over).f.dist.filter((x) => x !== d) }); if (ok(t)) over = t; }); return; }
    if (JSON.stringify(now[k]) === JSON.stringify(P[k]) || !(k in f0)) return;
    const t = Object.assign({}, over, { [k]: P[k] }); if (k === 'sys') Object.assign(t, { metric: false, dia: 'in', wtu: 'lb/ft' });
    if (ok(t)) over = t;
  });
  const f = G.make(seed, over).f, left = Object.keys(P).filter((k) => JSON.stringify(f[k]) !== JSON.stringify(P[k]) && k !== 'metric').map((k) => k + '=' + (Array.isArray(f[k]) ? f[k].join('+') : f[k]));
  if (f.metric !== (f.sys === 'm')) left.push(f.foreign ? 'foreign' : 'page=' + (f.metric ? 'metric' : 'imperial'));
  if (/^(tally)$/.test(f.kind)) left.push('str=' + f.str); if (f.kind === 'prog') left.push('route=' + f.route);
  return { over, left };
}
function show(seed, o) {
  const c = G.make(seed, o && o.over), r = run(c, { page: !!(o && o.page) }); console.log('===== seed ' + seed + ' · ' + c.kind + ' · page ' + JSON.stringify(c.page) + ' · ' + r.outcome + '\n' + JSON.stringify(c.f) + '\n' + c.text + '\n--- page'); r.lines.forEach((l) => console.log('  ' + l.kind + ': ' + l.text)); console.log('  button: ' + r.button + ' · asked: ' + r.asked.join('; ')); console.log('--- differences'); r.diffs.forEach((d) => console.log('  ' + JSON.stringify(d))); if (opt('full', false)) { console.log('--- truth ' + JSON.stringify(c.truth)); console.log('--- stored ' + JSON.stringify(r.stored)); } if (r.err) console.log(r.err);
}
function work(from, step, n) {
  const out = []; let left = SHR ? Math.ceil(SHR / step) : 0, ref = REF ? Math.ceil(REF / step) : 0;
  for (let i = from; i < n; i += step) {
    const t = Date.now(); let c, r; try { c = G.make(S0 + i, DIT || KIND || OVER ? Object.assign({}, OVER || {}, DIT ? { kind: 'tally', ditto: DIT, singles: true, jtName: false } : KIND ? { kind: KIND } : {}) : undefined); r = run(c); } catch (e) { c = { seed: S0 + i, kind: KIND || 'make', f: {} }; r = { outcome: 'crash', err: String(e.stack).slice(0, 600), diffs: [], asked: [], lines: [], button: '' }; }
    const x = { seed: c.seed, kind: c.kind, f: c.f, outcome: r.outcome, asked: r.asked, ms: Date.now() - t, diffs: r.diffs.slice(0, 12), err: r.err, why: r.outcome === 'refused' ? r.lines.filter((l) => l.kind === 'bad').map((l) => l.text).slice(0, 3) : undefined, notes: r.lines.filter((l) => l.kind === 'warn').map((l) => l.text) };
    if (left > 0 && !KIND && (r.outcome === 'silent' || r.outcome === 'dropped')) { left--; const d = r.diffs.filter((q) => q.tier === 'silent' && (r.outcome === 'dropped' || !/-lost$/.test(q.topic)))[0]; x.shrunk = shrink(c.seed, sig(d)); x.shrunk.topic = d.topic; }
    if (ref > 0 && !KIND && r.outcome === 'refused') { ref--; x.shrunk = shrink(c.seed, 'refused'); x.shrunk.topic = 'refused'; const q = run(G.make(c.seed, x.shrunk.over)); x.shrunk.why = q.lines.filter((l) => l.kind === 'bad').map((l) => l.text).slice(0, 2); }
    out.push(x);
  }
  return out;
}
function report(all, ms) {
  const cnt = {}; all.forEach((x) => { const k = x.kind; cnt[k] = cnt[k] || {}; cnt[k][x.outcome] = (cnt[k][x.outcome] || 0) + 1; });
  console.log(all.length + ' cases in ' + Math.round(ms / 1000) + ' s (seeds ' + S0 + ' to ' + (S0 + N - 1) + ')'); Object.keys(cnt).forEach((k) => console.log('  ' + k.padEnd(8) + JSON.stringify(cnt[k])));
  const tot = {}; all.forEach((x) => { tot[x.outcome] = (tot[x.outcome] || 0) + 1; }); console.log('  all     ' + JSON.stringify(tot));
  if (OVER) { const q = all.filter((x) => x.asked.length); console.log('  form ' + JSON.stringify(OVER) + ': a question in ' + q.length + ' of ' + all.length + ' (' + q.filter((x) => x.outcome === 'right').length + ' of them right without it); refused ' + (tot.refused || 0)); }
  TIERS.forEach((t) => { const by = {}; all.forEach((x) => { const seen = {}; x.diffs.filter((d) => d.tier === t).forEach((d) => { const k = x.kind + ' · ' + d.topic + (x.f.foreign ? ' (no unit, other system)' : ''); if (seen[k]) return; seen[k] = 1; (by[k] = by[k] || []).push(x.seed + ': ' + d.what + ' stored ' + d.stored + ', is ' + d.truth); }); }); const l = Object.keys(by).sort((a, b) => by[b].length - by[a].length); if (l.length) console.log('\n' + t.toUpperCase() + ', by value'); l.forEach((k) => console.log('  ' + String(by[k].length).padStart(4) + '  ' + k + '   e.g. ' + by[k][0])); });
  const sh = all.filter((x) => x.shrunk); if (sh.length) { const by = {}; sh.forEach((x) => { const k = x.outcome + ' · ' + x.kind + ' · ' + x.shrunk.topic + ' · ' + (x.shrunk.left.join(', ') || 'plain'); (by[k] = by[k] || []).push(x.seed); }); console.log('\nMADE SMALLER (' + sh.length + '): what is left of the case'); Object.keys(by).sort((a, b) => by[b].length - by[a].length).forEach((k) => console.log('  ' + String(by[k].length).padStart(4) + '  ' + k + '   seeds ' + by[k].slice(0, 6).join(' '))); }
  const cr = all.filter((x) => x.outcome === 'crash'); cr.slice(0, 3).forEach((x) => console.log('CRASH ' + x.seed + ' ' + x.err)); return { cr: cr.length, silent: (tot.silent || 0) + (tot.dropped || 0) };
}
function self() {      // the judge itself
  const O = Object.assign({}, G.PLAIN, { dist: [] }); let bad = 0, n = 0;
  ['tally', 'survey', 'tops', 'joints'].forEach((kind) => [false, true].forEach((m) => ['tubing', 'dst', 'casing', 'liner'].forEach((str) => { if (kind !== 'tally' && str !== 'tubing') return; for (let s = 1; s <= 10; s++) { const c = G.make(s, Object.assign({}, O, { kind, str, metric: m, sys: m ? 'm' : 'ft', depths: 'all', well: 'empty' })), r = run(c); n++; if (r.outcome !== 'right') { bad++; console.log('ordinary ' + kind + ' ' + str + (m ? ' m' : ' ft') + ' seed ' + s + ': ' + r.outcome + ' ' + JSON.stringify(r.diffs.slice(0, 2)) + r.lines.filter((l) => l.kind === 'bad').map((l) => l.text).slice(0, 2).join(' / ')); } } })));
  console.log('ordinary tables: ' + (n - bad) + ' of ' + n + ' right');
  const mut = [['tally', (t) => { t.strings[0].items[1].len += 0.1; }], ['tally', (t) => { t.strings[0].top += 0.1; }], ['tally', (t) => { t.strings[0].items[1].od += 0.03; }], ['tally', (t) => { t.strings[0].items[1].wt *= 1.03; }], ['tally', (t) => { t.strings[0].items[0].id = 9; }], ['tally', (t) => { t.strings[0].items.splice(3, 1); }], ['tally', (t) => { t.strings[0].items[0].k = 'packer'; }], ['survey', (t) => { t.survey[3].md += 0.1; }], ['survey', (t) => { t.survey[3].inc += 0.2; }], ['survey', (t) => { t.survey[3].azi += 1; }], ['tops', (t) => { t.tops[1].top += 0.1; }], ['tops', (t) => { t.tops[1].name += ' 2'; }], ['tops', (t) => { t.tops[1].bot = 9; }], ['joints', (t) => { t.joints[2] += 0.1; }]]; let miss = 0;
  mut.forEach(([kind, f], i) => { const c = G.make(3, Object.assign({}, O, { kind, str: 'tubing', depths: 'all' })); f(c.truth); const r = run(c); if (r.outcome === 'right' || !r.diffs.length) { miss++; console.log('a changed truth was not found: ' + i + ' ' + kind + ' ' + r.outcome); } }); console.log('changed truths found: ' + (mut.length - miss) + ' of ' + mut.length);
  // and an error that no line of the page speaks of must come out silent, whatever other lines stand there
  const tier = [['len', (x) => { x.len += 5; }, 'depth'], ['wt', (x) => { x.wt *= 1.3; }, 'wt'], ['od', (x) => { x.od += 0.5; x.od0 += 0.5; }, 'od']], over = [{ up: true, depths: 'len' }, { start: 1 }, { well: 'full' }, { well: 'deviated' }, { dist: ['totwt'] }, { dist: ['maxod'] }, { dist: ['drift', 'burst'] }, { unitAt: 'row' }, { unitAt: 'none' }]; let t1 = 0, t2 = 0;
  over.forEach((v) => tier.forEach(([what, f, topic]) => [11, 12, 13].forEach((s) => { const c = G.make(s, Object.assign({}, O, { kind: 'tally', str: 'tubing', depths: 'all' }, v)); c.truth.strings[0].items.filter((x) => x.k === 'tubing').forEach((x, i) => { if (what !== 'len' || !i) f(x); }); const r = run(c), d = r.diffs.filter((q) => q.topic === topic && (what !== 'len' || /the lengths|place/.test(q.what)))[0]; t1++; if (!d || d.tier !== 'silent') { t2++; console.log('not silent: ' + what + ' ' + JSON.stringify(v) + ' seed ' + s + ' ' + r.outcome + ' ' + JSON.stringify(d || r.diffs[0] || r.lines.filter((l) => l.kind === 'bad')[0])); } })));
  console.log('unspoken errors called silent: ' + (t1 - t2) + ' of ' + t1); miss += t2; process.exit(bad || miss ? 1 : 0);
}
function pages(n) {      // the same cases through the document
  let k = 0, bad = 0; const base = OVER || KIND ? Object.assign({}, OVER || {}, KIND ? { kind: KIND } : {}) : undefined; for (let s = S0; k < n; s++) { const c = G.make(s, base); if (c.kind === 'joints') continue; k++; const a = run(c), b = run(G.make(s, base), { page: true }); const t = (r) => r.outcome + ' ' + JSON.stringify(r.diffs.map((d) => [d.topic, d.tier, d.stored])); if (t(a) !== t(b)) { bad++; console.log('seed ' + s + ' ' + c.kind + '\n  module   ' + t(a).slice(0, 400) + '\n  document ' + t(b).slice(0, 400) + (b.err || '')); } } console.log(k + ' cases by both ways, ' + bad + ' differ');
}
function ordinary() {
  const O = Object.assign({}, G.PLAIN, { dist: [] }), V = { '': [{}], tally: [{ up: true, depths: 'all' }, { depths: 'all' }, { depths: 'topbot' }, { depths: 'botlen' }, { depths: 'toplen' }, { depths: 'range' }, { size: 'cols' }, { size: 'name' }, { sizeFmt: 'dec' }, { sizeFmt: 'space' }, { sizeFmt: 'uni' }, { dia: 'mm' }, { count: 'col' }, { count: 'name' }, { singles: true }, { total: true }, { str: 'dst' }, { str: 'casing' }, { str: 'liner', depths: 'all' }], tops: [{ up: true }, { base: true }, { numName: true }, { dp: 0 }], survey: [{ quad: true }, { dp: 0 }, { head2: true }, { zero: false }], joints: [{ total: true }, { dist: ['cum'] }], prog: [{ route: 'tally' }, { route: 'describe' }], stack: [] };
  const all = [{}, { delim: 'comma' }, { delim: 'semi' }, { delim: 'pipes' }, { delim: 'spaces' }, { dc: true }, { thou: 'mark' }, { title: true }, { blank: true }, { repeat: true }, { unitAt: 'row' }, { unitAt: 'comma' }, { unitAt: 'title' }, { unitAt: 'cell' }, { unitAt: 'none' }, { syn: true }, { shuf: true }, { well: 'cased' }, { well: 'full' }];
  Object.keys(V).filter((k) => k).forEach((kind) => all.concat(V[kind]).forEach((v) => { const n = {}, why = {}, ask = {}; let c0 = null; [false, true].forEach((m) => { for (let s = 1; s <= 6; s++) { const c = G.make(s, Object.assign({}, O, { kind, str: 'tubing', metric: m, sys: m ? 'm' : 'ft' }, v)), r = run(c); n[r.outcome] = (n[r.outcome] || 0) + 1; if (r.outcome === 'refused') r.lines.filter((l) => l.kind === 'bad' && !/attention/.test(l.text)).slice(0, 1).forEach((l) => { why[l.text.slice(0, 110)] = 1; }); r.asked.filter((q) => !/^Press/.test(q)).forEach((q) => { ask[q] = (ask[q] || 0) + 1; }); c0 = c; } }); if (n.refused || Object.keys(ask).length) console.log((kind + ' ' + (JSON.stringify(v) === '{}' ? 'ordinary' : JSON.stringify(v))).padEnd(34) + JSON.stringify(n) + (Object.keys(why).length ? ' refused: ' + Object.keys(why)[0] : '') + (Object.keys(ask).length ? ' asked: ' + Object.keys(ask).map((q) => q + ' x' + ask[q]).join('; ') : '')); }));
}
if (opt('part', '')) { const [i, w] = String(opt('part')).split('/').map(Number); fs.writeFileSync(opt('json'), JSON.stringify(work(i, w, N))); process.exit(0); }
else if (opt('self', false)) self();
else if (opt('ordinary', false)) ordinary();
else if (opt('show', '')) String(opt('show')).split(',').forEach((s) => show(+s, { page: !!opt('page', false), over: OVER || undefined }));
else if (opt('page', false)) pages(+opt('page') || 40);
else {
  const t0 = Date.now(), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'wsb-gen-')), done = []; let open = W;
  for (let i = 0; i < W; i++) { const f = path.join(dir, i + '.json'), a = [__filename, '--part', i + '/' + W, '--json', f, '--n', N, '--seed', S0, '--shrink', SHR, '--refused', REF].concat(DIT ? ['--ditto'].concat(DIT === true ? [] : [DIT]) : [], KIND ? ['--kind', KIND] : [], OVER ? ['--over', JSON.stringify(OVER)] : [], opt('html', false) ? ['--html'] : []).map(String);
    cp.spawn(process.execPath, a, { stdio: 'inherit', env: Object.assign({}, process.env, { NODE_OPTIONS: '--max-old-space-size=' + Math.floor(4096 / W) }) }).on('exit', (code) => { if (code) { console.log('worker ' + i + ' ended with ' + code); process.exitCode = 1; } else done.push(...JSON.parse(fs.readFileSync(f, 'utf8'))); if (--open === 0) { done.sort((a1, b) => a1.seed - b.seed); const r = report(done, Date.now() - t0); if (opt('json', '')) fs.writeFileSync(opt('json'), JSON.stringify(done)); fs.rmSync(dir, { recursive: true, force: true }); if (r.cr || (opt('strict', false) && r.silent)) process.exitCode = 1; } }); }
}
