// prism-build/tests/_schem-gen-lines-run.js — runs the typed lines of _schem-gen-lines.js and groups what was stored wrong without a word.
//
//   node prism-build/tests/_schem-gen-lines-run.js [--n 6000] [--seed 1] [--page 60] [--json <file>] [--hand 40] [--grep <text>] [--self]
//     --page k   k of the cases also through the real page (type, Enter, read the preview, Enter): the same lines and the same well, or the run fails
//     --hand k   prints k cases in full, spread over the operations, to be read by a person
//     --form f   the forms of release 6.1 instead: inject | nipple; prints the silent ones and samples of the refusals (--hand k)
//     --self     the judge against itself: right wells pass, wells with one thing changed do not
// A report, not a gate: exit code 1 only when the two ways differ or the judge fails its own check.
'use strict';
const fs = require('fs'), G = require('./_schem-gen-lines.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !/^--/.test(process.argv[i + 1]) ? process.argv[i + 1] : true); };
const N = +arg('n', 6000), S0 = +arg('seed', 1), t0 = Date.now(), E = G.engines(), count = {}, silent = [], refusedPlain = [], byOp = {}, cases = [];
let bad = 0;
const show = (c, J) => [`#${c.seed} [${c.well}, ${c.metric ? 'metric' : 'imperial'}, ${c.op}] ${JSON.stringify(c.text)}`, '   says   ' + JSON.stringify(c.eff) + (c.refuse ? ' (nothing without a question)' : ''), '   ' + J.verdict + '  ' + J.mism.map((m) => `${m.cls}: ${m.what}: want ${m.want}, stored ${m.got}${m.said ? ' [said]' : ''}`).join(' | ')].concat(J.lines.map((l) => '      ' + l.kind + ': ' + l.text)).join('\n');
// what went wrong, without the numbers
const sig = (c, J) => (c.refuse ? 'stored a line that should be asked: ' + (c.stray ? (/\d/.test(c.stray) ? 'stray number' : 'stray word ' + c.stray) : c.tags[0]) : J.mism.filter((m) => !m.said).map((m) => m.cls + ' ' + m.what.replace(/[\d.]+/g, '#') + (m.ratio && (Math.abs(m.ratio - 3.2808) < 0.01 || Math.abs(m.ratio - 0.3048) < 0.002) ? ' (unit)' : '')).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2).join(' + '));

if (arg('form', false)) {
  const of = G.formEngines(), cnt = {}, by = {}, sil = [], ref = [];
  for (let i = 0; i < N; i++) { const c = G.makeForm(S0 + i, arg('form'), { words: process.argv.indexOf('--words') > 0 }), J = G.judgeForm(of, c); cnt[J.verdict] = (cnt[J.verdict] || 0) + 1; const k = c.how + (c.truth ? '' : ' (to be refused)'); by[k] = by[k] || {}; by[k][J.verdict] = (by[k][J.verdict] || 0) + 1; if (J.verdict === 'silent') sil.push([c, J]); if (J.verdict === 'refused' && c.truth) ref.push([c, J]); }
  const p = (x) => console.log('#' + x[0].seed + ' [' + (x[0].metric ? 'm' : 'ft') + (x[0].dc ? ',' : '') + ' ' + x[0].how + '] ' + x[0].text + '   ' + x[1].why.join(', ') + '\n     ' + x[1].lines.map((l) => l.kind + ': ' + l.text).join('\n     '));
  console.log('[form ' + arg('form') + '] ' + N + ' cases from seed ' + S0 + ': ' + JSON.stringify(cnt)); Object.keys(by).sort().forEach((k) => console.log('  ' + k.padEnd(34) + JSON.stringify(by[k])));
  console.log('silent: ' + sil.length); sil.slice(0, +arg('show', 12)).forEach(p); console.log('refused although complete: ' + ref.length); ref.slice(0, +arg('hand', 8)).forEach(p); process.exit(sil.length ? 1 : 0);
}
if (arg('self', false)) {
  // for every line the page reads right: the same well with one thing changed must not pass
  let ok = 0, miss = [];
  for (let i = 0; i < 1500; i++) {
    const c = G.make(S0 + i), J = G.judge(E, c); if (J.verdict !== 'right' && J.verdict !== 'asked') continue;
    const re = (f) => { const B = JSON.parse(JSON.stringify(J.B)); if (f(B) === false) return null; return G.compare(J.A, B, c, { tvdAt: (x) => E.of(c.metric).S.ctxOf(J.M).tvdAt ? E.of(c.metric).S.ctxOf(J.M).tvdAt(x) : x }).length; };
    const n = (V, k) => Object.values(V[k]), nw = (k) => (B) => { const x = n(B, k).filter((q) => !J.A[k][q.id])[0]; return x || false; };
    const tests = {
      shifted: (B) => { if (c.op === 'inner' && c.eff[0].in) return false; const x = nw('tools')(B) || nw('items')(B); if (!x) return false; x.top += 5; if (x.bot != null) x.bot += 5; },
      'old tool gone': (B) => { const x = n(B, 'tools').filter((q) => J.A.tools[q.id])[0]; if (!x) return false; delete B.tools[x.id]; },
      'old tool moved': (B) => { const x = n(B, 'tools').filter((q) => J.A.tools[q.id] && q.kind === 'shoe')[0]; if (!x || c.eff.some((e) => e.sid)) return false; x.top += 50; },
      'other string': (B) => { const x = nw('tools')(B), s = n(B, 'strings').filter((q) => q.role === 'casing')[0]; if (!x || !s) return false; x.sid = s.id; },
      'number in the name': (B) => { const x = n(B, 'items').filter((q) => !J.A.items[q.id] && q.t === 'form')[0]; if (!x) return false; x.name += ' 9000'; },
      'other kind': (B) => { const x = nw('tools')(B); if (!x) return false; x.kind = 'mill'; },
      'one more': (B) => { B.items.z9 = { id: 'z9', t: 'mark', name: 'x', top: 5 }; },
      'nothing done': (B) => { Object.keys(B).forEach((k) => { B[k] = JSON.parse(JSON.stringify(J.A[k])); }); const e = c.eff[0]; if (!e || JSON.stringify(J.A) === JSON.stringify(J.B)) return false; },
      'cement changed': (B) => { const x = n(B, 'strings').filter((q) => J.A.strings[q.id] && q.role === 'casing')[0]; if (!x || c.eff.some((e) => e.t === 'toc' || e.t === 'gone')) return false; x.toc = 123; }
    };
    Object.keys(tests).forEach((k) => { const q = re(tests[k]); if (q === null) return; if (q > 0) ok++; else miss.push(k + ' ' + JSON.stringify(c.text)); });
  }
  console.log(`[self] ${ok} changed wells found, ${miss.length} missed`); miss.slice(0, 20).forEach((m) => console.log('   ' + m)); process.exit(miss.length ? 1 : 0);
}

const grep = arg('grep', null), hand = +arg('hand', 0), handed = {};
for (let i = 0; i < N; i++) {
  const c = G.make(S0 + i); if (grep && !(c.text + ' ' + c.tags.join(' ')).includes(grep)) continue;
  let J; try { J = G.judge(E, c); } catch (e) { console.log('[error] ' + c.seed + ' ' + JSON.stringify(c.text) + '\n' + e.stack); bad++; continue; }
  count[J.verdict] = (count[J.verdict] || 0) + 1; const o = byOp[c.op] = byOp[c.op] || {}; o[J.verdict] = (o[J.verdict] || 0) + 1;
  if (J.verdict === 'silent') silent.push({ c, J, k: c.op + ' | ' + sig(c, J) }); else if (c.plain && (J.verdict === 'refused' || J.verdict === 'warned')) refusedPlain.push({ c, J });
  if (hand) { const q = c.op + J.verdict; handed[q] = (handed[q] || 0) + 1; if (handed[q] === 2 && cases.length < hand) cases.push(show(c, J)); }
  if (grep) console.log(show(c, J) + '\n');
}
cases.forEach((x) => console.log(x + '\n'));
const groups = {}; silent.forEach((x) => { (groups[x.k] = groups[x.k] || []).push(x); });
const order = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
console.log(`[lines] ${N} cases from seed ${S0} in ${((Date.now() - t0) / 1000).toFixed(1)} s: ` + JSON.stringify(count)); console.log(Object.keys(byOp).map((k) => '  ' + k + ' ' + JSON.stringify(byOp[k])).join('\n'));
if (!arg('quiet', false)) order.forEach((k) => { const g = groups[k]; console.log(`\n== ${g.length} x ${k}`); g.slice(0, +arg('show', 2)).forEach((x) => console.log(show(x.c, x.J))); });
console.log('\n== plain lines refused: ' + refusedPlain.length); refusedPlain.slice(0, +arg('refused', 60)).forEach((x) => console.log(`#${x.c.seed} [${x.c.well}] ${JSON.stringify(x.c.text)} -> ${x.J.verdict}: ${(x.J.lines.filter((l) => l.kind === 'error')[0] || { text: x.J.mism.map((m) => m.what + ' ' + m.want + ' / ' + m.got).join('; ') }).text}`));
const js = arg('json', null); if (js) fs.writeFileSync(js, JSON.stringify({ n: N, count, byOp, silent: silent.map((x) => ({ seed: x.c.seed, k: x.k, text: x.c.text, well: x.c.well, metric: x.c.metric, tags: x.c.tags, eff: x.c.eff, mism: x.J.mism, lines: x.J.lines })), refusedPlain: refusedPlain.map((x) => ({ seed: x.c.seed, text: x.c.text, well: x.c.well, metric: x.c.metric, tags: x.c.tags, lines: x.J.lines })) }, null, 1));

const pg = +arg('page', 60);
if (pg && !grep) {
  const app = require('./_harness.js').loadApp({ fromSources: true }), P = G.page(app); let same = 0; const t1 = Date.now();
  for (let i = 0; i < pg; i++) {
    const c = G.make(S0 + Math.floor(i * N / pg)), a = G.judge(E, c), b = G.judge(P, c), li = (J) => JSON.stringify(J.lines.map((l) => l.kind + l.text)), w = (J) => JSON.stringify(J.A && J.B ? [J.A.tools, J.A.items, J.A.strings, J.B.tools, J.B.items, J.B.strings, J.B.ref, J.B.openHole] : null);
    if (a.verdict === b.verdict && li(a) === li(b) && w(a) === w(b)) same++; else { bad++; console.log('[page differs] ' + show(c, a) + '\n   page: ' + b.verdict + '\n' + b.lines.map((l) => '      ' + l.kind + ': ' + l.text).join('\n')); }
  }
  console.log(`[page] ${same} of ${pg} cases the same on the page (${((Date.now() - t1) / 1000).toFixed(1)} s)`);
}
process.exit(bad ? 1 : 0);
