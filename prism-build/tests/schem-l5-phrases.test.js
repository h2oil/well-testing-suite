// prism-build/tests/schem-l5-phrases.test.js — Well Schematic Builder, lane L5 (wave 1): the typed-command grammar on the lane fixture
// tests/_schem-l5.js (364 phrase cases in both unit systems, with the decimal comma on and off: every verb, every reference kind, typos,
// ambiguities and refusals) and on the frozen PHRASES of tests/_schem-shapes.js. docs/WELL-SCHEMATIC-PLAN.md sections 8 and 14 L5.
//   L5P1  every lane case: parse (ops, args), plan (ok or the error code, ask, line kinds, the tops of the selected rows, the string
//         bottom, its row kinds, its own check); the model given is never changed; a failed plan returns no model; plain text; Metric
//         text without an imperial unit token in our own words
//   L5P2  never drop a number: a stray number after any line that reads gives an error that names it, or other commands (never the same)
//   L5P3  a larger catalogue (twenty entries of the kind lane L2 adds, plain family words kept on the most common entry): every case keeps
//         its outcome, and a command word that is also an exact catalogue name asks, "add" placing the item
//   L5P4  whole wells typed from a blank schematic: one entry builds them, the rows, depths and lists by hand; a bad line applies nothing
//   L5P5  (app) a sample of the cases with the real units layer and number format in both systems and with the 1,5 option
'use strict';

const WP = 'WSB-L5';
const FX = require('./_schem-shapes.js');
const L5 = require('./_schem-l5.js');
const env = require('./_schem-env.js');
const { engines, errors, plain, freeze, canon } = env;

const IMPERIAL_TOKEN = /(^|[^A-Za-z0-9_])(psig|psia|psi|\u00b0F|ft|feet|bbl|lb|lbm|inH2O)(?![A-Za-z0-9_])/;
const unquoted = (t) => t.replace(/"[^"]*"/g, '""');
const codesOf = (errs) => errs.map((e) => e.code);

function contexts(extra) {
  const made = {};
  return (m, dc) => {
    const k = (m ? 'm' : 'i') + (dc ? 'c' : 'p');
    if (!made[k]) { made[k] = engines({ metric: m, dc }); if (extra) extra(made[k]); }
    return made[k];
  };
}
function metricOf(c) { return c.m !== undefined ? c.m : (c.on === 'B' || c.on === 'blank'); }
function modelOn(E, on) {
  if (on === 'blank') return freeze(plain(E.S.blank()));
  if (on === 'A' || on === 'B') return freeze(plain(FX.FIX[on === 'A' ? 'wellA' : 'wellB']));
  if (/^P\d+$/.test(on)) return freeze(env.baseModel(E.S, E.L, FX, on));
  return freeze(plain(L5.MODELS[on](E.S)));
}
function envOf(c) {
  const e = { metric: metricOf(c) };
  if (c.sid) e.sid = c.sid;
  if (c.sel) e.sel = c.sel.slice();
  if (c.mode) e.mode = c.mode;
  if (c.tvd) e.ctx = { tvdAt: (md) => c.tvd * md };
  if (c.pageCmds) e.pageCmds = c.pageCmds.slice();
  return e;
}
function helpers(assert, E, what, m) {
  const unit = (ft) => (m ? ft * L5.FT : ft);
  const H = {
    eq: (a, b, t) => assert.deepStrictEqual(a, b, what + ': ' + t),
    same: (a, b, t) => assert.deepStrictEqual(plain(a), plain(b), what + ': ' + t),
    near: (a, b, t, tol) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(b)), what + ': ' + t + ' (' + a + ' vs ' + b + ')'),
    no: (R, re) => assert.ok(!R.lines.some((l) => re.test(l.text)), what + ': no line matches ' + re),
    last: (a) => a[a.length - 1],
    str: (R, id) => { const sid = id === 'sel' ? H.selString(R) : id; const s = R.M2.strings.filter((x) => x.id === sid)[0]; assert.ok(s, what + ': string ' + id); return s; },
    row: (R, sid, rid) => { const r = H.str(R, sid).rows.filter((x) => x.id === rid)[0]; assert.ok(r, what + ': row ' + rid); return r; },
    selString: (R) => { const f = E.S.find(R.M2, R.sel[0]); assert.ok(f, what + ': a selection'); return f.type === 'string' ? f.obj.id : f.sid; },
    selRow: (R) => { const f = E.S.find(R.M2, R.sel[0]); assert.ok(f && f.type === 'row', what + ': a selected row'); return f.obj; },
    // the top (in feet) of the first row of a kind in a string
    topOf: (R, sid, kind) => { const s = H.str(R, sid), D = E.S.depths(R.M2).byString[sid], i = s.rows.findIndex((r) => r.kind === kind); assert.ok(i >= 0, what + ': a ' + kind); return unit(D.rows[i].top); },
  };
  return H;
}

// one case → [] of failures is not used: the asserts throw with the case id in the message
// c.noOp: the case runs on the engine without that operation (put back afterwards)
function runCase(assert, E, c, o) {
  if (!c.noOp || !E.S.op[c.noOp]) return runCase0(assert, E, c, o);
  const keep = E.S.op[c.noOp];
  delete E.S.op[c.noOp];
  try { return runCase0(assert, E, c, o); } finally { E.S.op[c.noOp] = keep; }
}
function runCase0(assert, E, c, o) {
  o = o || {};
  const m = metricOf(c), e = envOf(c), what = c.id + ' ' + JSON.stringify(c.t.length > 80 ? c.t.slice(0, 80) + '…' : c.t);
  const M = modelOn(E, c.on), before = canon(M);
  const P = plain(E.C.parse(c.t, e));
  if (c.ops) assert.deepStrictEqual(P.cmds.map((x) => x.op), c.ops, what + ': ops (' + JSON.stringify(P.errors) + ')');
  if (c.a) Object.keys(c.a).forEach((k) => {
    const got = P.cmds[0] && P.cmds[0].args[k], want = c.a[k];
    if (Array.isArray(want) && want.every((x) => typeof x === 'number')) { assert.ok(Array.isArray(got) && got.length === want.length, what + ': args.' + k); want.forEach((x, i) => assert.ok(Math.abs(got[i] - x) <= 1e-9 * Math.max(1, x), what + ': args.' + k + '[' + i + ']')); }
    else assert.deepStrictEqual(got, want, what + ': args.' + k + ' (' + JSON.stringify(P.cmds[0] && P.cmds[0].args) + ')');
  });
  const R = plain(E.C.plan(M, c.t, e));
  assert.strictEqual(canon(M), before, what + ': the model given is not changed');
  const lines = R.lines.map((l) => l.kind + ': ' + l.text).join(' | ');
  if (c.err) {
    assert.strictEqual(R.ok, false, what + ': fails (' + lines + ')');
    assert.strictEqual(R.M2, null, what + ': a failed plan returns no model');
    assert.deepStrictEqual(codesOf(R.errors).filter((x, i, a) => a.indexOf(x) === i), c.err, what + ': error codes (' + lines + ')');
  } else {
    assert.strictEqual(R.ok, c.ok === undefined ? true : c.ok, what + ': plan ok (' + lines + ')');
    assert.strictEqual(R.ask, !!c.ask, what + ': ask');
    assert.strictEqual(R.page, c.page || null, what + ': page');
  }
  (c.kinds || []).forEach((k) => assert.ok(R.lines.some((l) => l.kind === k), what + ': a ' + k + ' line (' + lines + ')'));
  if (c.say) assert.ok(R.lines.some((l) => (c.say instanceof RegExp ? c.say.test(l.text) : l.text.indexOf(c.say) !== -1)), what + ': a line says ' + String(c.say) + ' (' + lines + ')');
  R.lines.forEach((l) => {
    assert.ok(!/could not be run/.test(l.text), what + ': no command threw inside plan: ' + l.text);
    assert.ok(typeof l.text === 'string' && l.text.length > 0 && l.text.length < 300, what + ': text under 300 characters');
    assert.ok(!/[<>]/.test(l.text) && !/NaN|undefined|\[object|Infinity/.test(unquoted(l.text)), what + ': plain text: ' + l.text);
    if (m && !o.noUnits) assert.ok(!IMPERIAL_TOKEN.test(unquoted(l.text)), what + ': Metric text without an imperial unit: ' + l.text);
  });
  if (R.ok && !R.page) {
    const H = helpers(assert, E, what, m), sid = c.str === 'sel' ? H.selString(R) : (c.str || ((c.on === 'A' || c.on === 'B') ? 's5' : (R.M2.strings[0] || {}).id));
    const D = E.S.depths(R.M2).byString[sid], s = R.M2.strings.filter((x) => x.id === sid)[0], disp = (ft) => (m ? ft * L5.FT : ft);
    if (c.top) {
      assert.strictEqual(R.sel.length, c.top.length, what + ': one selected row per depth (' + R.sel.join() + ')');
      c.top.forEach((want, i) => {
        const f = E.S.find(R.M2, R.sel[i]); assert.ok(f && f.type === 'row', what + ': selected row ' + i);
        const d = E.S.depths(R.M2).byString[f.sid].rows[f.i];
        assert.ok(Math.abs(disp(d.top) - want) <= (c.tvd ? 1e-5 : 1e-7), what + ': top ' + i + ' ' + disp(d.top) + ' vs ' + want);
      });
    }
    if (c.bot !== undefined) { assert.ok(D, what + ': the string ' + sid); assert.ok(Math.abs(disp(D.bot) - c.bot) <= 1e-7, what + ': bottom ' + disp(D.bot) + ' vs ' + c.bot); }
    if (c.rows) assert.strictEqual(s.rows.map((r) => r.kind).join(' '), c.rows, what + ': row kinds');
    if (c.x) c.x(R, H);
  }
  return { P, R };
}

// a summary that two catalogues must agree on
function outcome(E, c) {
  const e = envOf(c), M = modelOn(E, c.on), P = plain(E.C.parse(c.t, e)), R = plain(E.C.plan(M, c.t, e));
  const tops = R.ok && R.M2 ? R.sel.map((id) => { const f = E.S.find(R.M2, id); return f && f.type === 'row' ? +E.S.depths(R.M2).byString[f.sid].rows[f.i].top.toFixed(6) : id; }) : null;
  return JSON.stringify({ ok: P.ok, ops: P.cmds.map((x) => x.op), perr: codesOf(P.errors), plan: R.ok, err: codesOf(R.errors), ask: R.ask, tops });
}
// entries of the kind lane L2 adds; plain family words (packer, nipple, sleeve, mandrel, screen, pump, gauge, plug, shoe …) stay on the
// most common entry, so none of these takes one
const EXTRA = {
  packer_hyd: ['packers', 'Hydraulic-set packer', ['hydraulic-set packer', 'hydraulic set packer', 'hydraulic packer'], 'packer', 6],
  packer_ret: ['packers', 'Retrievable packer', ['retrievable packer'], 'packer_ret', 6],
  testpacker: ['welltest', 'Test packer', ['test packer', 'cased hole test packer'], 'packer_ret', 6],
  anchor: ['packers', 'Tubing anchor', ['tubing anchor', 'anchor catcher', 'anchor'], 'anchor', 3],
  nipple_nogo: ['nipples', 'No-go nipple', ['no-go nipple', 'nogo nipple'], 'nipple', 2],
  nipple_sel: ['nipples', 'Selective nipple', ['selective nipple'], 'nipple', 2],
  bridgeplug: ['plugs', 'Bridge plug', ['bridge plug', 'retrievable bridge plug', 'rbp'], 'bridgeplug', 4],
  screen: ['sand', 'Sand screen', ['screen', 'sand screen', 'wire-wrapped screen'], 'generic', 20],
  esp: ['lift', 'Electric submersible pump', ['pump', 'esp', 'electric submersible pump'], 'generic', 60],
  gauge: ['monitor', 'Downhole gauge', ['gauge', 'downhole gauge', 'permanent gauge'], 'generic', 4],
  pbr: ['seals', 'Polished bore receptacle', ['pbr', 'polished bore receptacle'], 'generic', 20],
  seal: ['seals', 'Seal assembly', ['seal assembly', 'seal stack'], 'seal', 10],
  blast: ['tubulars', 'Blast joint', ['blast joint'], 'generic', 20],
  flowcpl: ['tubulars', 'Flow coupling', ['flow coupling'], 'generic', 6],
  tester: ['welltest', 'Tester valve', ['tester valve', 'tester'], 'generic', 10],
  circ: ['welltest', 'Circulating valve', ['circulating valve', 'reversing valve'], 'generic', 3],
  jar: ['welltest', 'Hydraulic jar', ['hydraulic jar', 'jar'], 'generic', 8],
  guns: ['perforating', 'Perforating guns', ['perforating guns', 'tcp guns', 'guns'], 'generic', 30],
  hanger: ['liner', 'Liner hanger', ['liner hanger'], 'hanger_liner', 10],
  floatcollar: ['casingacc', 'Float collar', ['float collar'], 'generic', 2],
};
function enlarge(E) {
  Object.keys(EXTRA).forEach((k) => {
    const [cat, name, syn, sym, len] = EXTRA[k];
    E.L.ENTRIES[k] = { key: k, cat, name, syn, sym, len_ft: len, roles: k === 'hanger' || k === 'floatcollar' ? ['casing'] : ['tubing'], fields: [] };
  });
}

module.exports = [
  {
    name: 'L5P1 the lane cases (' + L5.CASES.length + '): parse and plan in both unit systems and with the 1,5 option; the input never changes; plain text in display units',
    wp: WP, opts: false,
    run(app, assert) {
      assert.ok(L5.CASES.length >= 250, 'at least 250 phrase cases');
      const ids = L5.CASES.map((c) => c.id); assert.strictEqual(new Set(ids).size, ids.length, 'unique ids');
      const ctx = contexts();
      const seen = { m: 0, i: 0, dc: 0, ops: {}, err: {} };
      L5.CASES.forEach((c) => {
        const E = ctx(metricOf(c), !!c.dc), r = runCase(assert, E, c);
        seen[metricOf(c) ? 'm' : 'i']++; if (c.dc) seen.dc++;
        r.P.cmds.forEach((x) => { seen.ops[x.op] = 1; });
        (c.err || []).forEach((x) => { seen.err[x] = 1; });
      });
      assert.ok(seen.m >= 50 && seen.i >= 40 && seen.dc >= 15, 'both unit systems and the decimal comma: ' + JSON.stringify(seen).slice(0, 80));
      ['place', 'placeRef', 'stringTo', 'section', 'casing', 'openHole', 'td', 'toc', 'perf', 'form', 'plug', 'mark', 'line', 'moveRow', 'moveRef', 'deleteRows', 'delRef',
        'dup', 'select', 'group', 'set', 'joints', 'addRun', 'tail', 'spaceOut', 'setView', 'setSheet', 'setRef', 'setDoc', 'newModel', 'sample', 'layout', 'template', 'page', 'undo', 'redo']
        .forEach((op) => assert.ok(seen.ops[op], 'every verb has a case: ' + op));
      FX.CODES.cmdErrors.forEach((code) => assert.ok(seen.err[code] || code === 'EMPTY', 'every error code has a case: ' + code));
      ['A', 'B'].forEach((k) => { const E = ctx(k === 'B', false); assert.deepStrictEqual(errors(E), [], 'no console error'); });
    },
  },
  {
    name: 'L5P2 never drop a number: a stray number after a line that reads is an error that names it, or reads as other commands',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = contexts();
      let named = 0, other = 0;
      const all = L5.CASES.concat(FX.PHRASES.map((p) => ({ id: p.id, t: p.t, m: p.m, dc: p.dc, on: 'B' })));
      all.forEach((c) => {
        const E = ctx(metricOf(c), !!c.dc), e = envOf(c), P = plain(E.C.parse(c.t, e));
        if (!P.ok || c.t.indexOf('\n') !== -1 || /;| then /.test(c.t)) return;
        ['7', '77.5'].forEach((n) => {
          const Q = plain(E.C.parse(c.t + ' ' + n, e)), what = c.id + ' ' + JSON.stringify(c.t + ' ' + n);
          if (Q.ok) { assert.notStrictEqual(canon(Q.cmds.map((x) => [x.op, x.args])), canon(P.cmds.map((x) => [x.op, x.args])), what + ': the number changed the command'); other++; return; }
          assert.ok(Q.errors.some((x) => x.text.indexOf(n) !== -1), what + ': the error names the number (' + Q.errors.map((x) => x.code + ' ' + x.text).join(' | ') + ')');
          named++;
        });
      });
      assert.ok(named > 300, 'numbers named: ' + named + ' (and ' + other + ' read as other commands)');
    },
  },
  {
    name: 'L5P3 a larger catalogue: every lane case keeps its outcome; a command word that is an exact catalogue name asks, "add" places the item, "in the well" the plug',
    wp: WP, opts: false,
    run(app, assert) {
      const base = contexts(), big = contexts(enlarge);
      const COLLIDE = { 'L5-F16': 1 };      // "bridge plug at 3100 m": a plug in the well or the catalogue's bridge plug
      L5.CASES.forEach((c) => {
        if (COLLIDE[c.id]) return;
        const m = metricOf(c), a = outcome(base(m, !!c.dc), c), b = outcome(big(m, !!c.dc), c);
        assert.strictEqual(b, a, c.id + ' ' + JSON.stringify(c.t) + ': the same outcome with the larger catalogue');
      });
      const E = big(true, false), M = modelOn(E, 'B'), e = { metric: true };
      let P = plain(E.C.parse('bridge plug at 3100 m', e));
      assert.deepStrictEqual(codesOf(P.errors), ['AMBIGUOUS'], 'asked'); assert.deepStrictEqual(P.errors[0].candidates, ['bridgeplug']);
      assert.ok(/add bridge plug at/.test(P.errors[0].text) && /in the well/.test(P.errors[0].text), 'the question says both ways: ' + P.errors[0].text);
      P = plain(E.C.parse('set a bridge plug at 3100 m', e)); assert.deepStrictEqual(codesOf(P.errors), ['AMBIGUOUS'], '"set" does not decide');
      P = plain(E.C.parse('add bridge plug at 3100 m', e)); assert.ok(P.ok && P.cmds[0].op === 'place' && P.cmds[0].args.key === 'bridgeplug', '"add": the item');
      P = plain(E.C.parse('bridge plug at 3100 m on tubing', e)); assert.ok(P.ok && P.cmds[0].op === 'place', '"on tubing": a row of the tubing');
      P = plain(E.C.parse('bridge plug in the well at 3100 m', e)); assert.ok(P.ok && P.cmds[0].op === 'plug', '"in the well": the plug');
      // the plain family words keep naming the most common entry
      [['packer', 'packer'], ['nipple', 'nipple'], ['sleeve', 'sleeve'], ['mandrel', 'spm'], ['screen', 'screen'], ['pump', 'esp'], ['gauge', 'gauge']].forEach(([w, k]) => {
        const Q = plain(E.C.parse(w + ' at 2000 m', e)); assert.ok(Q.ok && Q.cmds[0].args.key === k, w + ' → ' + k + ' (' + JSON.stringify(Q.errors) + ')');
      });
      // a reference by a family word finds the row whatever the entry ("the packer" on a hydraulic-set packer row)
      let R = plain(E.C.plan(M, 'hydraulic packer at 2300 m\nnipple 10 m above the hydraulic packer', e));
      assert.ok(R.ok, R.lines.map((l) => l.text).join(' | '));
      R = plain(E.C.plan(M, 'hydraulic packer at 2300 m\nnipple 10 m above the packer', e));
      assert.deepStrictEqual(codesOf(R.errors), ['AMBIGUOUS'], 'two packers: asked');
      R = plain(E.C.plan(M, 'nipple 10 m above the HSP', e)); assert.deepStrictEqual(codesOf(R.errors), ['NO_TARGET'], 'no such row yet');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'L5P4 whole wells typed from a blank schematic: one entry, every line read, rows and depths by hand; one bad line applies nothing',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = contexts();
      L5.WELLS.forEach((w) => {
        const E = ctx(w.m, w.dc), M = freeze(plain(E.S.blank())), e = { metric: w.m }, P = plain(E.C.parse(w.text, e));
        assert.ok(P.ok, w.id + ': every line reads: ' + JSON.stringify(P.errors));
        const R = plain(E.C.plan(M, w.text, e)), what = w.id, disp = (ft) => (w.m ? ft * L5.FT : ft);
        assert.ok(R.ok && !R.ask, what + ': ' + R.lines.filter((l) => l.kind === 'error').map((l) => l.text).join(' | '));
        assert.strictEqual(R.label, P.cmds.length + ' commands', what + ': one undo step labelled with the count');
        assert.strictEqual(R.M2.strings.length, w.strings, what + ': strings');
        const t = R.M2.strings.filter((s) => s.role === 'tubing')[0], D = E.S.depths(R.M2).byString[t.id];
        assert.strictEqual(t.rows.map((r) => r.kind).join(' '), w.tubing, what + ': tubing rows');
        Object.keys(w.tops).forEach((k) => { const i = t.rows.findIndex((r) => r.kind === k); assert.ok(Math.abs(disp(D.rows[i].top) - w.tops[k]) <= 1e-7, what + ': ' + k + ' top ' + disp(D.rows[i].top) + ' vs ' + w.tops[k]); });
        assert.ok(Math.abs(disp(D.bot) - w.bot) <= 1e-7, what + ': tubing bottom ' + disp(D.bot) + ' vs ' + w.bot);
        ['perfs', 'forms', 'plugs', 'lines', 'marks'].forEach((k) => { if (w[k] !== undefined) assert.strictEqual(R.M2[k].length, w[k], what + ': ' + k); });
        if (w.td) assert.ok(Math.abs(disp(R.M2.openHole.td_ft) - w.td) <= 1e-7, what + ': td');
        R.lines.forEach((l) => { if (w.m) assert.ok(!IMPERIAL_TOKEN.test(unquoted(l.text)), what + ': Metric preview: ' + l.text); });
        // the same entry with one bad line: nothing is applied and the line is named
        const bad = w.text.split('\n'); bad.splice(2, 0, 'packer at nowhere');
        const B = plain(E.C.plan(M, bad.join('\n'), e));
        assert.ok(!B.ok && B.M2 === null && B.lines.every((l) => l.kind === 'error') && B.lines.some((l) => /packer at nowhere/.test(l.text)), what + ': a bad line stops the entry');
      });
    },
  },
  {
    name: 'L5P5 (app) a sample of the lane cases with the real units layer and number format, in both systems and with the 1,5 option',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, E = { C: W.WTS_schem_cmd, S: W.WTS_schem, L: W.WTS_schem_lib, F: W.WTS_schem_fmt };
      assert.ok(E.C && typeof E.C.describe === 'function' && typeof E.C.readTable === 'function', 'the L5 API is in the app build');
      const set = (m, dc) => { U.setSystem(m ? 'metric' : 'imperial'); W.WTS_a11y.decimalComma(!!dc); };
      const pick = L5.CASES.filter((c, i) => i % 6 === 0 || c.dc);
      pick.forEach((c) => { set(metricOf(c), !!c.dc); runCase(assert, E, c, { noUnits: false }); });
      set(true, false);
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error');
    },
  },
];
