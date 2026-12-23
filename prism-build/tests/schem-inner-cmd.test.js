// A string inside the tubing, typed (docs/WELL-SCHEMATIC-PLAN.md section 19.11; contract phrases tests/_schem-shapes.js INNER.PHRASES, lane phrases
// tests/_schem-inner-cmd.js, base models tests/_schem-inner.js).
//
//   INX1  the 22 phrases of the contract, with their preview texts, from both string tabs where the phrase says so
//   INX2  describe -> plan on a blank well gives the same model: IN1 to IN10, SZ1 and example I-9, in feet and metres, with and without the decimal comma
//   INX3  suggestions of the box, HELP, and nothing of it while WTS_schem.FEATURES.velocityTemplate is off
//   INX4  no other pinned phrase changes: parse and plan of the frozen and of the lane phrases are the same with the flag on and off
//   INX4b wells without `in`: "tubing to" and "string to" keep their target, also when the string is called Velocity string or Coiled tubing
//   INX5  the lane phrases (more than 60 natural forms and the refusals), each in feet, in metres and with the decimal comma; an error draws nothing
//   INX6  two strings: names, codes and rows from either tab; two strings inside in a dual well are a question; deleting the tubing
//   INX7  random lines: no throw, plain text, the strings that were there are never touched by a line about the string inside, no number is dropped
//   INX8  (app) a sample with the real units layer and number format
'use strict';

const B = require('./_schem-inner-base.js');
const I = require('./_schem-inner.js');
const LANE = require('./_schem-inner-cmd.js');
const L5 = require('./_schem-l5.js');
const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { plain, canon, freeze } = env;

const X = FX.INNER, WP = 'WSB-INNER';
const IMPERIAL_TOKEN = /(^|[^A-Za-z0-9_])(psig|psia|psi|\u00b0F|ft|feet|bbl|lb|lbm|inH2O)(?![A-Za-z0-9_])/;
const unquoted = (t) => t.replace(/"[^"]*"/g, '""');
const engines = (m, dc, off) => { const E = B.load({ metric: !!m, dc: !!dc }); E.S.FEATURES.velocityTemplate = !off; return E; };
const bot = (s) => s.rows.reduce((d, r) => d + r.len_ft, s.top_ft);
const byName = (M, n) => M.strings.filter((s) => s.name === n)[0];
const inner = (M) => M.strings.filter((s) => s.in);
const kinds = (s) => s.rows.map((r) => r.kind).join(' ');
const near = (assert, a, b, m, tol) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-6), m + ': ' + a + ' vs ' + b);
const comma = (t) => t.replace(/(\d)\.(\d)/g, '$1,$2');
const said = (R) => R.lines.map((l) => l.text).join('\n');
const CTX = [[false, false], [true, false], [false, true], [true, true]];
// typed: the line, whose own depths ("330 ft") a question may repeat in Metric; the question about a name gives the typed line back with quote marks
function texts(assert, R, m, what, typed) {
  const own = (t) => ((typed || '').match(/[\d.,]+ (?:ft|lb\/ft)/g) || []).reduce((x, w) => x.split(w).join(''), t);
  R.lines.concat(R.errors).map((l) => ({ text: l.text.replace(/( put it in quote marks: ).*$/, '$1') })).forEach((l) => { assert.ok(l.text.length > 0 && l.text.length < 300 && !/NaN|undefined|null|[<>]|\[object/.test(unquoted(l.text)), what + ': plain text: ' + l.text); if (m) assert.ok(!IMPERIAL_TOKEN.test(unquoted(own(l.text))), what + ': Metric text: ' + l.text); });
}
// plan with a string named as the current one (undefined: the first tubing string, null: none)
function go(E, M, t, m, on) {
  const s = on ? byName(M, on) : (on === null ? null : M.strings.filter((x) => x.role === 'tubing')[0]);
  return plain(E.C.plan(freeze(M), t, { metric: m, sid: s ? s.id : undefined }));
}
function strOk(assert, M, s, want, what) {
  const nil = (v) => (v === undefined ? null : v);
  if (want.host !== undefined || want.in !== undefined) assert.strictEqual((M.strings.filter((x) => x.id === s.in)[0] || {}).name, want.host || want.in, what + ': inside');
  if (want.top !== undefined) near(assert, s.top_ft, want.top, what + ' top');
  if (want.bot !== undefined) near(assert, bot(s), want.bot, what + ' end');
  if (want.kind) assert.strictEqual(s.kind, want.kind, what + ' kind');
  if (want.pipe) assert.strictEqual(s.pipe.kind, want.pipe, what + ' pipe');
  [['od', 'od_in'], ['id', 'id_in'], ['wt', 'wt_ppf']].forEach(([k, f]) => { if (want[k] === undefined) return; if (want[k] === null) assert.strictEqual(nil(s.pipe[f]), null, what + ' ' + k + ' blank'); else near(assert, s.pipe[f], want[k], what + ' ' + k, 1e-9); });
  ['grade', 'conn'].forEach((k) => { if (want[k]) assert.strictEqual(s.pipe[k], want[k], what + ' ' + k); });
  if (want.first) assert.strictEqual(s.rows[0].kind, want.first, what + ' first row');
  if (want.rows) assert.strictEqual(kinds(s), want.rows, what + ' rows');
  // the pipe rows carry the pipe of the string
  if (want.od !== undefined) s.rows.filter((r) => r.kind === s.pipe.kind).forEach((r) => assert.strictEqual(nil(r.od_in), nil(s.pipe.od_in), what + ': the runs have its size'));
}
const strip = (M) => {      // ids by order; without what a description does not carry
  const m = plain(M), map = {}; let n = 0;
  m.strings.forEach((s) => { map[s.id] = 'S' + (n++); s.rows.forEach((r) => { map[r.id] = 'R' + (n++); }); });
  ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach((k) => m[k].forEach((x) => { map[x.id] = k + (n++); }));
  ['next', 'surface', 'survey'].forEach((k) => delete m[k]);
  return JSON.parse(JSON.stringify(m), (k, v) => (typeof v === 'string' && map[v] ? map[v] : (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)));
};

module.exports = [
  {
    name: 'INX1 the 22 phrases of the contract: the string they make, the refusals with their texts, the inner nipple from both tabs',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), A1 = plain(E.L.SAMPLES.a1.build()), by = {};
      X.PHRASES.forEach((p) => { by[p.id] = p; });
      assert.strictEqual(X.PHRASES.length, 22);
      X.PHRASES.forEach((p) => {
        let M = p.blank ? plain(E.S.blank()) : A1;
        (p.after || []).forEach((id) => { const r = go(E, M, by[id].t, false); assert.ok(r.ok, id); M = r.M2; });
        (p.bothTabs ? ['Tubing', 'Velocity string'] : [p.on]).forEach((on) => {
          const R = go(E, M, p.t, false, on), what = p.id + ' "' + p.t + '"' + (on ? ' on ' + on : '');
          texts(assert, R, false, what);
          // 7,500 ft lies above the packer of A-1 (7,510 ft): the Tubing refuses it by the rule of every string (plan 4.3) and names its own rows
          if (p.id === 'IX-13') { const z = go(E, M, 'tubing to 7500', false, on); assert.deepStrictEqual(z.errors.map((e) => e.code), ['WOULD_CUT']); assert.ok(/the bottom of Tubing/.test(said(z)) && /Production packer/.test(said(z)), said(z)); }
          if (p.err) { assert.ok(!R.ok && R.M2 === null, what + ' refused'); assert.deepStrictEqual(R.errors.map((e) => e.code), [p.err], what + ': ' + said(R)); }
          else assert.ok(R.ok, what + ': ' + said(R));
          (p.say || []).forEach((t) => assert.ok(said(R).includes(t), what + ' says ' + t + ': ' + said(R)));
          if (p.err) return;
          const w = p.str || (p.same && by[p.same].str);
          if (w) { const s = byName(R.M2, w.name); assert.ok(s, what + ': ' + w.name); strOk(assert, R.M2, s, Object.assign({}, w, { first: w.rows0 || undefined }), what); if (w.rows0 === null) assert.strictEqual(kinds(s), 'ct', what + ': bare pipe'); }
          if (p.other) strOk(assert, R.M2, byName(R.M2, p.other.name), p.other, what + ' other');
          if (p.gone) assert.ok(!byName(R.M2, p.gone), what + ': gone');
          if (p.row) { const s = byName(R.M2, p.row.str), i = s.rows.findIndex((r) => r.kind === p.row.kind); near(assert, plain(E.S.depths(R.M2)).byString[s.id].rows[i].top, p.row.top, what + ' row'); assert.ok(/of Velocity string/.test(said(R)), what + ': names the string'); }
          // the tubing around it is as it was
          if (!p.other && !p.gone && (!w || w.name !== 'Tubing')) assert.strictEqual(canon(byName(R.M2, 'Tubing')), canon(byName(M, 'Tubing')), what + ': the Tubing is unchanged');
        });
      });
    },
  },
  {
    name: 'INX2 describe -> plan on a blank well gives the same model: IN1 to IN10, SZ1 and example I-9, feet and metres, decimal point and comma',
    wp: WP, opts: false,
    run(app, assert) {
      CTX.forEach(([m, dc]) => {
        const E = engines(m, dc), MS = Object.assign(I.models(E), { I9: plain(E.L.SAMPLES.i9.build()) });
        Object.keys(MS).forEach((k) => {
          const M = plain(E.S.normalize(MS[k]).M), d = plain(E.C.describe(M, { metric: m })), what = k + (m ? ' metric' : ' feet') + (dc ? ' comma' : '');
          const line = d.lines.filter((l) => /^(?:new )?inner string/.test(l));
          assert.strictEqual(line.length, k === 'SZ1' ? 0 : 1, what + ': one line for the string inside, none for one that is only drawn inside');
          if (line.length) assert.ok(/ inside string \d+ from /.test(line[0]) && /, hang none$/.test(line[0]), what + ': ' + line[0]);
          assert.ok(!d.left.some((t) => /coiled tubing/i.test(t)), what + ': nothing left out about its pipe: ' + d.left);
          const R = plain(E.C.plan(E.S.blank(), d.text, { metric: m })); assert.ok(R.ok, what + ': ' + JSON.stringify(R.errors.slice(0, 2)));
          assert.deepStrictEqual(strip(R.M2).strings, strip(M).strings, what); assert.strictEqual(canon(strip(R.M2)), canon(strip(M)), what + ': the whole well');
        });
      });
      // two strings inside: the second line says new; a job string and drill pipe say so
      const E = engines(); let M = plain(E.L.SAMPLES.e5.build());
      M = go(E, M, 'velocity string 1.9 inside the long string from 460 ft to 8000 ft; coiled tubing 1-1/4 inside the short string from the wellhead to 8000 ft, id 1 in, name CT job', false).M2;
      const d = plain(E.C.describe(M, { metric: false })), ls = d.lines.filter((l) => /inner string/.test(l));
      assert.ok(ls.length === 2 && /^inner/.test(ls[0]) && /^new inner/.test(ls[1]) && /pipe coiled tubing, kind work, hang none$/.test(ls[1]), ls.join(' | '));
      assert.strictEqual(canon(strip(plain(E.C.plan(E.S.blank(), d.text, { metric: false })).M2)), canon(strip(M)));
    },
  },
  {
    name: 'INX3 suggestions, HELP; with the flag off the names are not read as a new string and nothing is offered',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), A1 = plain(E.L.SAMPLES.a1.build()), V = go(E, A1, LANE.ONE, false).M2, tx = (E1, t, M, m) => plain(E1.C.complete(t, { metric: !!m, model: M, sid: 's13' })).map((x) => x.text);
      assert.ok(tx(E, 'vel', A1).includes('velocity string ')); assert.ok(tx(E, 'template v', A1).includes('template velocity'));
      assert.deepStrictEqual(tx(E, 'velocity string 1.9 from ', A1), ['velocity string 1.9 from 316 ft to ', 'velocity string 1.9 from the wellhead to '], 'the first depth is the one right below the valve');
      assert.deepStrictEqual(tx(E, 'velocity string 1.9 from 330', A1), ['velocity string 1.9 from 330 ft to ', 'velocity string 1.9 from 330 m to ']);
      assert.strictEqual(tx(E, 'velocity string ', V)[0], 'velocity string to ', 'one that is there: its end first'); assert.ok(tx(E, 'pull the v', V).includes('pull the velocity string'));
      // the depth offered in Metric reads back below the valve (316 ft = 96.3168 m)
      const EM = engines(true, true), off = tx(EM, 'velocity string 1,9 from ', A1, true)[0]; assert.strictEqual(off, 'velocity string 1,9 from 96,32 m to ');
      assert.ok(go(EM, A1, off + '2000 m', true).ok, 'it runs');
      const E0 = engines(false, false, true);
      assert.ok(!tx(E0, 'vel', A1).some((t) => /velocity/.test(t)) && !tx(E0, 'velocity string ', A1).length);
      assert.strictEqual(E.C.HELP.length, E0.C.HELP.length + 1); assert.ok(plain(E.C.HELP).some((h) => h.title === 'A string inside the tubing')); assert.ok(!JSON.stringify(plain(E0.C.HELP)).includes('elocity'));
      [LANE.ONE, 'coiled tubing 50 mm from the wellhead to 7000 ft', 'template velocity to 7000 ft'].forEach((t) => { const R = go(E0, A1, t, false); assert.ok(!R.ok && !(R.cmds || []).some((c) => c.op === 'innerTo'), t + ' with the flag off'); });
      // a stored string is still changed, pulled and named with the flag off; a second one is not added
      assert.strictEqual(inner(go(E0, V, 'pull the velocity string', false).M2).length, 0); near(assert, bot(inner(go(E0, V, 'velocity string to 7100 ft', false).M2)[0]), 7100, 'changed');
      assert.deepStrictEqual(go(E0, V, 'new velocity string 1.9 from 7100 ft to 7500 ft', false).errors.map((e) => e.code), ['UNKNOWN_VERB']);
      // every example of the help reads and runs on the wells it speaks of
      const EH = engines(true), b2 = plain(EH.L.SAMPLES.b2.build()); let N = b2;
      ['velocity string 1.9" from 100 m to 2100 m', 'velocity string to 2200 m', 'velocity string from 120 m', 'set velocity string top to 120 m', 'nipple on the velocity string at 1500 m', 'pull the velocity string', 'coiled tubing 50 mm from the wellhead to 2100 m, id 40 mm'].forEach((t) => {
        assert.ok(JSON.stringify(plain(EH.C.HELP)).replace(/\\"/g, '"').includes(t), 'in the help: ' + t); const R = go(EH, N, t, true); assert.ok(R.ok, t + ': ' + said(R)); N = R.M2;
      });
    },
  },
  {
    name: 'INX4 no other pinned phrase changes: the frozen and the lane phrases give the same commands and previews with the flag on and off',
    wp: WP, opts: false,
    run(app, assert) {
      const C = {}, eng = (m, dc, off) => { const k = [m, dc, off].join(); return C[k] || (C[k] = engines(m, dc, off)); };
      const model = (E, on) => (on === 'blank' ? plain(E.S.blank()) : on === 'A' || on === 'B' ? plain(FX.FIX[on === 'A' ? 'wellA' : 'wellB']) : /^P\d+$/.test(on) ? env.baseModel(E.S, E.L, FX, on) : plain(L5.MODELS[on](E.S)));
      let n = 0;
      const same = (t, on, m, dc, e) => { const r = [false, true].map((off) => { const E = eng(m, dc, off); return JSON.stringify([plain(E.C.parse(t, e)), plain(E.C.plan(model(E, on), t, e))]); }); assert.strictEqual(r[0], r[1], t + ' on ' + on); n++; };
      FX.PHRASES.forEach((c) => ['A', 'B', 'blank'].forEach((on) => same(c.t, on, !!c.m, !!c.dc, { metric: !!c.m })));
      L5.CASES.forEach((c) => { const m = c.m !== undefined ? c.m : (c.on === 'B' || c.on === 'blank'), e = { metric: m }; ['sid', 'sel', 'mode', 'pageCmds'].forEach((k) => { if (c[k]) e[k] = c[k]; }); same(c.t, c.on, m, !!c.dc, e); });
      assert.ok(n > 600, 'phrases compared: ' + n);
    },
  },
  {
    name: 'INX4b wells without a string inside: "tubing to" and "string to" mean the string they meant before section 19, whatever its name is',
    wp: WP, opts: false,
    run(app, assert) {
      [true, false].forEach((off) => {
        const E = engines(false, false, off), SZ = plain(E.S.normalize(I.models(E).SZ1).M);      // Tubing to 7600 and, standing on its own, Velocity string to 7000
        ['string to 7100 ft', 'tubing to 7100 ft'].forEach((t) => { const R = go(E, SZ, t, false, 'Velocity string'); assert.ok(R.ok, said(R)); near(assert, bot(byName(R.M2, 'Velocity string')), 7100, t + ': the current string'); near(assert, bot(byName(R.M2, 'Tubing')), 7600, t + ': the other one stays'); });
        const W0 = plain(E.S.op.addString(E.S.blank(), { role: 'tubing', kind: 'work', name: 'Coiled tubing', pipe: { kind: 'ct', od_in: 2 }, bot_ft: 5000 }).M);
        ['string to 6000 ft', 'tubing to 6000 ft'].forEach((t) => { const R = go(E, W0, t, false); assert.ok(R.ok && R.M2.strings.length === 1, t + ': ' + said(R)); near(assert, bot(R.M2.strings[0]), 6000, t); });
      });
    },
  },
  {
    name: 'INX5 the lane phrases in feet, in metres and with the decimal comma: the string typed, its depths and rows, or a refusal that draws nothing',
    wp: WP, opts: false,
    run(app, assert) {
      assert.ok(LANE.CASES.filter((c) => !c.err).length >= 60, 'natural forms: ' + LANE.CASES.filter((c) => !c.err).length);
      const bad = [];
      CTX.forEach(([m, dc]) => {
        const E = engines(m, dc), W = {};
        LANE.CASES.forEach((c) => { try { one(E, W, m, dc, c); } catch (e) { bad.push(e.message); } });
      });
      assert.deepStrictEqual(bad, []);
      function one(E, W, m, dc, c) {
          if (c.u && (c.u === 'm') !== m) return;
          const w = c.w || 'a1', what = '"' + c.t + '"' + (m ? ' metric' : '') + (dc ? ' comma' : ''), ty = (t) => (dc ? comma(t) : t);
          let M = W[w] || (W[w] = plain(E.L.SAMPLES[w].build()));
          (c.after || []).forEach((t) => { const r = go(E, M, ty(t), m); assert.ok(r.ok, what + ' after ' + t + ': ' + said(r)); M = r.M2; });
          const R = go(E, M, ty(c.t), m, c.on);
          texts(assert, R, m, what, ty(c.t));
          (c.say || []).forEach((t) => assert.ok(t.split('|').some((q) => said(R).includes(q) || said(R).includes(comma(q))), what + ' says ' + t + ': ' + said(R)));
          if (c.err) { assert.ok(!R.ok && R.M2 === null, what + ' is refused: ' + said(R)); assert.ok(R.errors.length === 1 && c.err.split('|').includes(R.errors[0].code), what + ': ' + JSON.stringify(R.errors)); return; }
          assert.ok(R.ok, what + ': ' + said(R)); assert.strictEqual(R.ask, !!c.ask, what + ': a question');
          const n = c.n !== undefined ? c.n : 1; assert.strictEqual(inner(R.M2).length, n, what + ': strings inside');
          assert.deepStrictEqual(plain(E.S.normalize(R.M2)).fixes, [], what + ': a normal model');
          if (c.s) {
            const s = byName(R.M2, c.s.name); assert.ok(s, what + ': ' + c.s.name + ' of ' + R.M2.strings.map((x) => x.name)); strOk(assert, R.M2, s, c.s, what);
            if (!(c.after || []).length) assert.ok(new RegExp('inside ' + c.s.host).test(said(R)), what + ': the preview says inside what: ' + said(R));
            if (!/^delete/.test(c.t)) assert.ok(R.sel.length, what + ': something is selected');
          }
          // no other string changes, but the Tubing where the line names it
          if (c.tbg !== null) near(assert, bot(byName(R.M2, w === 'e5' ? 'Long string' : 'Tubing')), c.tbg || (w === 'e5' ? 9372 : 7600), what + ': the tubing');
          M.strings.forEach((s) => { if (s.in || c.tbg !== undefined || (c.s && s.name === c.s.name)) return; assert.strictEqual(canon(R.M2.strings.filter((x) => x.id === s.id)[0]), canon(s), what + ': ' + s.name + ' is unchanged'); });
      }
    },
  },
  {
    name: 'INX6 two strings of one well: rows and names from either tab, the string named in the preview, the dual well asks, steps in one entry',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), A1 = plain(E.L.SAMPLES.a1.build()), V = go(E, A1, LANE.ONE, false).M2, tops = (R, n, k) => { const s = byName(R.M2, n), D = plain(E.S.depths(R.M2)).byString[s.id]; return s.rows.map((r, i) => (r.kind === k ? D.rows[i].top : null)).filter((x) => x !== null); };
      // a name is looked for on the current string first, a code is one row of the well
      let R = go(E, V, 'move the nipple to 6900 ft', false, 'Velocity string'); assert.deepStrictEqual([tops(R, 'Velocity string', 'nipple'), tops(R, 'Tubing', 'nipple')], [[6900], [7570]]);
      R = go(E, V, 'move the nipple to 7580 ft', false, 'Tubing'); assert.deepStrictEqual([tops(R, 'Velocity string', 'nipple'), tops(R, 'Tubing', 'nipple')], [[6965], [7580]]);
      R = go(E, V, 'move LN1 to 7580 ft', false, 'Velocity string'); assert.deepStrictEqual([tops(R, 'Velocity string', 'nipple'), tops(R, 'Tubing', 'nipple')], [[6965], [7580]]); assert.ok(/of Tubing/.test(said(R)));
      R = go(E, V, 'move LN 2 to 6900 ft', false, 'Tubing'); assert.deepStrictEqual(tops(R, 'Velocity string', 'nipple'), [6900]);
      R = go(E, V, 'packer 100 ft above the sleeve on the tubing', false, 'Velocity string'); assert.strictEqual(byName(R.M2, 'Velocity string').rows.length, 5, 'on the tubing as said');
      R = go(E, V, 'set the grade of the velocity string to N80', false, 'Tubing'); assert.strictEqual(byName(R.M2, 'Velocity string').pipe.grade, 'N80'); assert.strictEqual(byName(R.M2, 'Tubing').pipe.grade, 'L80');
      R = go(E, V, 'set the size of the velocity string to 3-1/2"', false); assert.deepStrictEqual(R.errors.map((e) => e.code), ['BAD_LEN']);
      // two strings inside, one in each string of the dual well
      let D = plain(E.L.SAMPLES.e5.build());
      R = go(E, D, 'velocity string 1.9 inside the long string from 460 ft to 8000 ft; velocity string 1.9 inside the short string from 460 ft to 8100 ft', false); assert.ok(R.ok, said(R)); D = R.M2;
      assert.deepStrictEqual(inner(D).map((s) => [s.name, D.strings.filter((x) => x.id === s.in)[0].name]), [['Velocity string', 'Long string'], ['Velocity string 2', 'Short string']]);
      ['velocity string to 8200 ft', 'pull the velocity string', 'delete the velocity string', 'rename the velocity string to X'].forEach((t) => assert.deepStrictEqual(go(E, D, t, false, 'Short string').errors.map((e) => e.code), ['AMBIGUOUS'], t + ' on the Short string: which of the two'));
      R = go(E, D, 'velocity string inside the short string to 8200 ft', false, 'Long string'); near(assert, bot(byName(R.M2, 'Velocity string 2')), 8200, 'named by the string it is in'); near(assert, bot(byName(R.M2, 'Velocity string')), 8000, 'the other one stays');
      R = go(E, D, 'velocity string 2 to 8300 ft', false, 'Long string'); near(assert, bot(byName(R.M2, 'Velocity string 2')), 8300, 'by its name');
      // a whole job in one entry; one bad line applies nothing
      R = go(E, plain(E.S.blank()), '7" 29 lb/ft casing to 9600 ft\ntubing 3-1/2" 9.3 lb/ft to 9120 ft\nsubsurface valve at 300 ft\nvelocity string 1.9 from 400 ft to 9080 ft\npacker at 9000 ft on the tubing', false, null);
      assert.ok(R.ok, said(R)); assert.strictEqual(kinds(byName(R.M2, 'Velocity string')), 'hangpack tubing nipple tubing muleshoe'); assert.deepStrictEqual(tops(R, 'Tubing', 'packer'), [9000]);
      R = go(E, A1, 'velocity string 1.9 from 330 ft to 7000 ft\nvelocity string to 200 ft', false); assert.ok(!R.ok && R.M2 === null);
    },
  },
  {
    name: 'INX7 random lines about a string inside: no throw, plain text, the strings that were there stay as they are, every number typed is in the preview or refused',
    wp: WP, opts: false,
    run(app, assert) {
      let a = 20261222; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const W = ['velocity string', 'coiled tubing', 'inner string', '1.9', '2 in', '50 mm', '2.9 lb/ft', 'L80', 'from', 'to', 'at', 'hung at', 'down to', '330 ft', '7000 ft', '650', '100 m', '2100 m', '-', ',', 'inside the tubing', 'inside string 2',
        'the wellhead', 'above', 'below', 'the packer', 'the valve', 'hang', 'hang open', 'hang none', 'id 40 mm', 'name', '"A; b"', 'new', 'run', 'with', 'x', 'pipe', 'kind work', 'top', 'end', 'and', '#', '<b>', 'NaN', '__proto__', 'constructor'];
      const E = engines(), A1 = plain(E.L.SAMPLES.a1.build()), V = go(E, A1, LANE.ONE, false).M2; let ok = 0;
      for (let i = 0; i < 6000; i++) {
        const k = i % 3 ? 1 + Math.floor(rnd() * 9) : Math.floor(rnd() * 2), pick = (l) => l[Math.floor(rnd() * l.length)];
        const t = ((i % 3 ? '' : pick(['velocity string', 'hang coiled tubing', 'new velocity string', 'run velocity string']) + ' ' + pick(['1.9', '50 mm', '2 in', '']) + ' ' + pick(['from', 'at', 'hung at']) + ' ' + pick(['330 ft', '100 m', 'the wellhead']) + ' ' + pick(['to', 'down to']) + ' ' + pick(['7000 ft', '2100 m']) + ' ') + [i % 3 && rnd() < 0.7 ? ['velocity string', 'coiled tubing 50 mm', 'hang velocity string 1.9', 'velocity string 1.9'][Math.floor(rnd() * 4)] : ''].concat(Array.from({ length: k }, () => W[Math.floor(rnd() * W.length)])).filter(Boolean).join(' ')).replace(/\s+/g, ' ').trim(), M = i % 2 ? V : A1;
        const R = go(E, M, t, false); texts(assert, R, false, t);
        if (!R.ok) { assert.strictEqual(R.M2, null, t); assert.ok(R.errors.length, t); continue; }
        if (!(R.cmds || []).length || !R.cmds.every((c) => c.op === 'innerTo')) continue;
        ok++;
        M.strings.filter((s) => !s.in).forEach((s) => assert.strictEqual(canon(R.M2.strings.filter((x) => x.id === s.id)[0]), canon(s), t + ': ' + s.name));
        // a depth that was typed is the top or the end, or the distance to something named in a note
        const sx = inner(R.M2)[0], q = said(R).replace(/,/g, '');
        [['330 ft', 330], ['7000 ft', 7000], ['100 m', 100 / 0.3048], ['2100 m', 2100 / 0.3048]].forEach(([w, ft]) => { if (!new RegExp('(^|\\s)' + w + '(\\s|$)').test(t.replace(/"[^"]*"/g, '')) || t.includes('#')) return; assert.ok(Math.abs(sx.top_ft - ft) < 1e-6 || Math.abs(bot(sx) - ft) < 1e-6 || q.includes(ft.toFixed(2) + ' ft '), t + ': ' + w + ' was used: ' + said(R)); });
      }
      assert.ok(ok > 700, 'lines that read: ' + ok);
    },
  },
  {
    name: 'INX8 (app) the real units layer and number format: feet, metres and the decimal comma',
    wp: WP,
    run(app, assert) {
      const w = app.win, E = { C: w.WTS_schem_cmd, S: w.WTS_schem, L: w.WTS_schem_lib }, keep = E.S.FEATURES.velocityTemplate;
      E.S.FEATURES.velocityTemplate = true;
      const A1 = plain(E.L.SAMPLES.a1.build());
      [[false, false, LANE.ONE], [true, false, 'velocity string 1.9 from 330 ft to 7000 ft'], [true, true, 'velocity string 1,9 from 330 ft to 7000 ft']].forEach(([m, dc, t]) => {
        w.WTS_units.setSystem(m ? 'metric' : 'imperial'); w.WTS_a11y.decimalComma(dc);
        const R = go(E, A1, t, m); assert.ok(R.ok, t + ': ' + said(R)); texts(assert, R, m, t); strOk(assert, R.M2, byName(R.M2, 'Velocity string'), LANE.CASES[0].s, t);
        const d = plain(E.C.describe(R.M2, { metric: m })), R2 = plain(E.C.plan(E.S.blank(), d.text, { metric: m })); assert.ok(R2.ok, JSON.stringify(R2.errors)); assert.strictEqual(canon(strip(R2.M2)), canon(strip(R.M2)), t + ': described and typed again');
      });
      E.S.FEATURES.velocityTemplate = keep; w.WTS_a11y.decimalComma(false); w.WTS_units.setSystem('imperial');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error');
    },
  },
];
