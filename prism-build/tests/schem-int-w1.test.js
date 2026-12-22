// Release 6.0 Well Schematic Builder — the wave-1 merge (docs/WELL-SCHEMATIC-PLAN.md sections 17.4 and 18): the seams between the lanes.
//   IW1  M.survey: a blank azimuth is stored blank and no repair; normalize repairs a damaged survey, says so and is idempotent; op.setSurvey takes a survey
//        whole or refuses it with the row; the size limit; view.mode / planInset
//   IW2  rev.diff names a survey put in, changed and taken out as one item; rev.restore brings it back; three snapshots of a full survey against the size limit
//   IW3  ctxFromSurvey is the ctx.path of the True view: a quarter circle by hand (TVD, north, east), blank azimuths by the one rule; ctxOf; the drawing
//        from ctx.path and from M.survey alone is the same, with the same statements
//   IW4  the eight samples: normal models, nothing open but notes, both drawings well formed, the deviated one along its survey; the typed description
//        rebuilds them (the drill pipe of H-8 and what "left" names apart)
//   IW5  every offered template on a sample it suits: nothing open but notes; the velocity string refused while its flag is off
//   IW6  the end of a string: the catalogue entry wins over its symbol; the shoe track of the real float equipment on a sample; a description with an end
//        item part-way down, or a shoe track, rebuilds the same rows
//        (a slotted liner leaves the hole open)
//   IW7  typed commands: "at X tvd" from the survey of the model; true view / simple view / plan view; surface equipment and lines are no rows;
//        a name that ends in s by itself is no plural
//   IW8  (app) the page: Simple | True as one undo step, the ctx from the survey, a drag along the path but no depth away from the well in the True view, every sample in both views
'use strict';

const WP = 'WSB-INT';
const fs = require('fs');
const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { engines, errors, plain, freeze, canon } = env;

const FILES = fs.readdirSync(env.BUILD).filter((f) => /^4\d-calc-(schem-[a-z0-9]+|tubulars|wellbore)\.js$/.test(f)).sort();
const all = (o) => engines(Object.assign({ files: FILES }, o || {}));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const codes = (n) => plain(n).map((x) => x.code);
const withSurvey = (M, rows) => { const W = plain(M); W.survey = { rows: rows.map((r) => ({ md_ft: r[0], inc_deg: r[1], azi_deg: r[2] })), source: 'typed' }; return W; };
const R = 1000 / (Math.PI / 2);                                             // the radius of a 90 degree build over 1,000 ft
const QUARTER = [[0, 0, null], [1000, 0, null], [2000, 90, 60], [3000, 90, null]];      // vertical to 1,000 ft, 0 to 90 degrees towards 060, then level
const open = (S, M) => plain(S.checks(M, S.ctxOf(M))).filter((c) => c.sev !== 'note').map((c) => c.code + ': ' + c.text);
// well formed: every tag closed in order
function balanced(assert, svg, m) {
  const st = []; const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g; let t, last = 0;
  while ((t = re.exec(svg))) { assert.ok(svg.slice(last, t.index).indexOf('<') < 0, m + ': bad tag'); last = re.lastIndex; if (t[1]) assert.strictEqual(st.pop(), t[2], m + ': closing ' + t[2]); else if (!t[4]) st.push(t[2]); }
  assert.ok(!st.length && last === svg.length, m + ': closed');
  assert.ok(!/NaN|undefined|Infinity|\[object/.test(svg), m + ': no NaN');
}
const rowsOf = (M) => M.strings.map((s) => s.rows.map((r) => r.kind + ':' + r.len_ft.toFixed(5)).join(' '));

module.exports = [
  {
    name: 'IW1 M.survey: a blank azimuth is no repair; normalize repairs, says so and is idempotent; op.setSurvey whole or refused with its row; view.mode and planInset',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, A = plain(FX.FIX.wellA);
      let n = plain(S.normalize(withSurvey(A, QUARTER)));
      assert.deepStrictEqual(n.fixes, [], 'blank azimuths are kept without a repair');
      assert.deepStrictEqual(n.M.survey.rows.map((r) => r.azi_deg), [null, null, 60, null]);
      assert.deepStrictEqual([Object.keys(n.M.survey), Object.keys(n.M.survey.rows[0])], [FX.SHAPE.survey, FX.SHAPE.surveyRow]);
      // a record without the new keys reads with the defaults, silently
      const old = plain(A); delete old.survey; delete old.view.mode; delete old.view.planInset;
      n = plain(S.normalize(old)); assert.deepStrictEqual([n.fixes, n.M.survey, n.M.view.mode, n.M.view.planInset], [[], null, 'simple', true]);
      // a damaged one: not sorted, a depth twice, no inclination (never read as 0), an azimuth of 450 and one that is text, an unknown source
      const bad = plain(A);
      bad.survey = { source: 'fax', rows: [{ md_ft: 2000, inc_deg: 20, azi_deg: 450 }, { md_ft: 0, inc_deg: 0, azi_deg: 0 }, { md_ft: 1000, inc_deg: 10, azi_deg: 'north' }, { md_ft: 1000, inc_deg: 11, azi_deg: 5 }, { md_ft: 1500, inc_deg: null, azi_deg: 5 }, 7] };
      n = plain(S.normalize(bad));
      assert.deepStrictEqual(n.M.survey, { rows: [{ md_ft: 0, inc_deg: 0, azi_deg: 0 }, { md_ft: 1000, inc_deg: 10, azi_deg: null }, { md_ft: 2000, inc_deg: 20, azi_deg: 90 }], source: 'typed' });
      ['2 survey rows without a depth', 'azimuth was not a number', 'sorted by depth', 'at the depth of another row', 'brought into 0 to 360'].forEach((t) => assert.ok(n.fixes.some((f) => f.text.includes(t)), t + ': ' + n.fixes.map((f) => f.text).join(' | ')));
      assert.deepStrictEqual(plain(S.normalize(n.M)).fixes, [], 'idempotent');
      ['x', 5, { rows: 3 }, []].forEach((g) => { const x = plain(A); x.survey = g; const q = plain(S.normalize(x)); assert.strictEqual(q.M.survey, null); assert.strictEqual(q.fixes.length, 1, JSON.stringify(g)); });
      // the operation: whole or refused; arrays are taken too; the input is not changed
      const F = freeze(plain(A)); let r = S.op.setSurvey(F, { rows: QUARTER, source: 'pasted' });
      assert.ok(r.ok); assert.strictEqual(plain(r.M).survey.source, 'pasted'); assert.deepStrictEqual(plain(r.M).survey.rows[3], { md_ft: 3000, inc_deg: 90, azi_deg: null });
      [[[[0, 0, 0], [100, 5, 0], [100, 6, 0]], 'BAD_ORDER', 2], [[[0, 0, 0], [null, 5, 0]], 'BAD_DEPTH', 1], [[[0, null, 0]], 'BAD_LEN', 0], [[[0, 181, 0]], 'BAD_LEN', 0], [[[0, 0, 'n']], 'BAD_LEN', 0]].forEach(([rows, code, row]) => {
        const x = S.op.setSurvey(F, { rows }); assert.ok(!x.ok && FX.CODES.opErrors.includes(x.error.code)); assert.deepStrictEqual([x.error.code, x.error.row], [code, row], JSON.stringify(rows)); assert.ok(x.error.text.includes('row ' + (row + 1)), x.error.text);
      });
      assert.strictEqual(S.op.setSurvey(F, 5).error.code, 'BAD_KIND'); assert.strictEqual(S.op.setSurvey(F, { rows: QUARTER, source: 'fax' }).error.code, 'BAD_KIND');
      const many = []; for (let i = 0; i <= 2000; i++) many.push([i * 10, 5, 90]);
      assert.strictEqual(S.op.setSurvey(F, many).error.code, 'TOO_BIG', '2,001 rows'); assert.ok(S.op.setSurvey(F, many.slice(1)).ok, '2,000 rows');
      const M2 = freeze(plain(r.M)); assert.strictEqual(S.op.setSurvey(M2, null).M.survey, null, 'removed'); assert.strictEqual(S.op.setSurvey(M2, []).M.survey, null);
      assert.strictEqual(plain(S.op.placeAt(M2, 's5', { kind: 'nipple' }, 1000).M).survey.rows.length, 4, 'another edit keeps the survey');
      assert.strictEqual(S.op.setView(F, { mode: 'true', planInset: false }).M.view.mode, 'true'); assert.strictEqual(S.op.setView(F, { mode: 'side' }).error.code, 'BAD_KIND');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'IW2 rev.diff names a survey put in, changed and taken out as one item; rev.restore brings it back; the size limit with snapshots is said, not cut',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, A = plain(FX.FIX.wellA);
      const issue = (M, rev) => { const r = S.rev.issue(M, { rev, date: '2026-12-22' }); assert.ok(r.ok, JSON.stringify(r.error)); return plain(r.M); };
      const item = (M) => plain(S.rev.diff(M)).items.map((x) => [x.change, x.type, x.id]);
      let M = issue(A, 'A'); assert.strictEqual(S.rev.diff(M).n, 0);
      M = plain(S.op.setSurvey(M, QUARTER).M); assert.deepStrictEqual(item(M), [['added', 'survey', 'survey']]); assert.deepStrictEqual(plain(S.rev.diff(M)).added, ['survey']);
      M = issue(M, 'B'); assert.strictEqual(S.rev.diff(M).n, 0, 'unchanged');
      const C = plain(S.op.setSurvey(M, [[0, 0, 0], [3000, 10, 60]]).M); assert.deepStrictEqual(item(C), [['changed', 'survey', 'survey']]);
      const N = plain(S.op.setSurvey(M, null).M); assert.deepStrictEqual(item(N), [['removed', 'survey', 'survey']]);
      assert.strictEqual(plain(S.rev.restore(N, 'B').M).survey.rows.length, 4, 'restored');
      // the drawings take the difference as it is
      ['svg', 'trueView'].forEach((f) => { const d = plain(S.rev.diff(N)); balanced(assert, E.D[f](N, S.ctxOf(N), { diff: { added: d.added, changed: d.changed, removed: d.items.filter((x) => x.change === 'removed') } }).svg, f); });
      const many = []; for (let i = 0; i < 2000; i++) many.push([i * 10 / 0.3048, 5 + i / 300, 90 + i / 700]);
      let B = plain(S.op.setSurvey(A, many).M), k = 0, res;
      do { res = S.rev.issue(B, { rev: 'R' + (++k) }); if (res.ok) B = plain(res.M); } while (res.ok && k < 4);
      if (!res.ok) assert.ok(res.error.code === 'TOO_BIG' && /nothing was issued/.test(res.error.text), res.error.text);
      assert.strictEqual(B.survey.rows.length, 2000, 'the survey itself is never cut');
    },
  },
  {
    name: 'IW3 ctxFromSurvey is the ctx.path of the True view: a quarter circle by hand, blank azimuths by the one rule; ctxOf; the same drawing from ctx.path and from M.survey',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, X = FX.L1, M = freeze(withSurvey(FX.FIX.wellA, QUARTER));
      const c = S.ctxOf(M); assert.deepStrictEqual(Object.keys(c), X.ctxOf);
      const p = c.path; assert.deepStrictEqual(Object.keys(p), X.ctx.concat(X.ctxMc)); assert.strictEqual(p.kind, 'mc'); assert.strictEqual(p.tdMd, 3000);
      assert.deepStrictEqual(Object.keys(p.at(10)), X.ctxAt);
      const q = p.at(2000), z = p.at(3000);
      near(assert, q.tvd, 1000 + R, 1e-6, 'TVD at the end of the build'); near(assert, q.dep, R, 1e-6, 'displacement'); near(assert, q.n, R * 0.5, 1e-6, 'north'); near(assert, q.e, R * Math.sqrt(3) / 2, 1e-6, 'east');
      near(assert, z.tvd, 1000 + R, 1e-6, 'level'); near(assert, z.dep, R + 1000, 1e-6, 'the blank azimuth goes on towards 060'); near(assert, c.tvdAt(1500), 1000 + R * Math.SQRT1_2, 1e-6, 'tvdAt'); near(assert, c.incAt(1500), 45, 1e-6, 'incAt');
      assert.strictEqual(p.at(-1), null); assert.strictEqual(p.at(NaN), null);
      assert.deepStrictEqual([p.noAzi, p.anyAzi, p.dropped, p.tieIn], [1, true, 0, null]); assert.ok(codes(p.warnings).includes('SURVEY_NO_AZIMUTH'));
      // the same survey as arrays, as objects and as M.survey
      [QUARTER, plain(M).survey.rows, plain(M).survey].forEach((s) => near(assert, S.ctxFromSurvey(s).at(3000).e, z.e, 1e-9, 'one reader'));
      assert.deepStrictEqual(plain(S.surveyRows([[0, 0, null], [500, 10, null], [900, 20, 30], [1200, 20, null], [1500, 20, 300], [1800, 5, null]]).rows.map((r) => r[2])), [30, 30, 30, 30, 300, 300], 'the inclined station before, else the first one below');
      assert.deepStrictEqual(plain(S.surveyRows([[0, 0], [500, 10]])), { rows: [[0, 0, 0], [500, 10, 0]], noAzi: 1, anyAzi: false }, 'no azimuth at all: north, counted');
      // no survey, one station at the surface, MD / TVD pairs
      const none = S.ctxOf(plain(FX.FIX.wellA)); assert.deepStrictEqual([none.tvdAt, none.incAt, none.path], [null, null, null]);
      assert.strictEqual(S.ctxFromSurvey([[0, 30, 10]]).kind, 'vertical'); const t = S.ctxFromSurvey([[0, 0], [1000, 900]]); assert.deepStrictEqual([t.kind, t.at], ['tvd', null]);
      near(assert, S.ctxOf(M, { fluid_ppg: 9 }).fluid_ppg, 9, 0, 'fluid passed on');
      // the drawing: by ctx.path (the page) and by M.survey alone (a caller without a ctx)
      const said = [[QUARTER, 'Azimuth missing in 1 survey row'], [[[500, 20, 10], [9000, 20, 10]], 'Survey starts at'], [[[0, 0, 0], [3000, 10, 60]], 'Survey ends at']];
      said.forEach(([rows, what]) => {
        const W = freeze(withSurvey(FX.FIX.wellA, rows)), a = E.D.trueView(W, S.ctxOf(W), {}), b = E.D.trueView(W, null, {});
        assert.deepStrictEqual([a.source, b.source], ['path', 'survey']); assert.strictEqual(a.svg, b.svg, what + ': the same picture'); assert.deepStrictEqual(plain(a.notes), plain(b.notes));
        assert.ok(a.notes.some((x) => x.includes(what)), what + ' is stated: ' + a.notes.join(' | '));
        balanced(assert, a.svg, what);
      });
      // stored rows without an inclination (a record not read through normalize) are dropped and said, never read as vertical
      const D = plain(FX.FIX.wellA); D.survey = { rows: [{ md_ft: 0, inc_deg: 0, azi_deg: 0 }, { md_ft: 500, inc_deg: null, azi_deg: 0 }, { md_ft: 9000, inc_deg: 40, azi_deg: 0 }], source: 'typed' };
      assert.ok(E.D.trueView(D, S.ctxOf(D), {}).notes.some((x) => /1 survey row not used/.test(x)));
    },
  },
  {
    name: 'IW4 the nine samples: normal models, nothing open but notes, both drawings well formed, D-4 along its survey; the typed description rebuilds them',
    wp: WP, opts: false,
    run(app, assert) {
      [false, true].forEach((metric) => {
        const E = all({ metric }), S = E.S, L = E.L, ks = Object.keys(L.SAMPLES);
        assert.deepStrictEqual(ks, ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8', 'i9']);
        S.FEATURES.velocityTemplate = true;                                    // I-9 has a string inside the tubing: its description is typed again with the flag on
        ks.forEach((k) => {
          const M = freeze(plain(L.SAMPLES[k].build())), what = k + (metric ? ' metric' : ''), c = S.ctxOf(M);
          assert.deepStrictEqual(plain(S.normalize(M).fixes), [], what + ': normal'); assert.deepStrictEqual(open(S, M), [], what + ': nothing open');
          assert.strictEqual(S.stats(M, c).checksOpen, 0); assert.strictEqual(!!M.survey, k === 'd4', what + ': survey');
          const a = E.D.svg(M, c, {}), t = E.D.trueView(M, c, {});
          balanced(assert, a.svg, what + ' simple'); balanced(assert, t.svg, what + ' true'); assert.deepStrictEqual(Object.keys(t), FX.SHAPE.trueView);
          [358, 500, 760].forEach((w) => {
            const z = E.D.trueView(M, c, { width: w }), back = z.svg.slice(z.svg.indexOf('data-part="label-back"')), at = what + ' ' + w + ' px';
            assert.ok(z.width <= w + 6, at + ': the True view keeps to the width');
            const box = (back.slice(0, back.indexOf('</g>')).match(/<rect[^>]*>/g) || []).map((q) => { const v = (a) => +new RegExp(' ' + a + '="(-?[\\d.]+)"').exec(q)[1]; return [v('x'), v('y'), v('x') + v('width'), v('y') + v('height')]; });
            assert.ok(box.length > 5, at + ': labels');
            box.forEach((b, i) => { assert.ok(b[0] >= -1 && b[2] <= z.width + 1 && b[1] >= 0 && b[3] <= z.height, at + ': label inside ' + b); box.slice(i + 1).forEach((q) => assert.ok(b[0] >= q[2] || b[2] <= q[0] || b[1] >= q[3] || b[3] <= q[1], at + ': labels apart ' + b + ' / ' + q)); });
          });
          assert.strictEqual(t.source, k === 'd4' ? 'path' : 'vertical', what); if (k !== 'd4') assert.ok(t.notes.some((x) => /No survey: drawn vertical/.test(x)), what + ': said');
          const d = plain(E.C.describe(M, { metric })), Q = plain(E.C.plan(freeze(plain(S.blank())), d.text, { metric }));
          assert.ok(Q.ok && !Q.ask, what + ': the description reads: ' + Q.lines.filter((l) => l.kind === 'error').map((l) => l.text).join(' | '));
          d.left.forEach((x) => assert.ok(/^the (survey|surface equipment)|"dp" is described as tubing/.test(x), what + ' left: ' + x));
          const dp = (s) => s.replace(/\bdp:/g, 'tubing:');
          assert.deepStrictEqual(rowsOf(Q.M2), rowsOf(M).map(dp), what + ': the same rows'); ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach((l) => assert.strictEqual(Q.M2[l].length, M[l].length, what + ': ' + l));
        });
        const D4 = plain(L.SAMPLES.d4.build()); assert.strictEqual(D4.survey.rows.length, L.SAMPLES.d4.survey.length);
        near(assert, S.ctxOf(D4).tvdAt(9000), L.SAMPLES.d4.ctx().tvdAt(9000), 1e-9, 'the sample ctx and the model ctx agree');
        assert.deepStrictEqual(errors(E), []);
      });
    },
  },
  {
    name: 'IW5 every offered template on a sample it suits: nothing open but notes; the velocity string is offered, goes inside a tubing only, and is refused while its flag is off',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, L = E.L, ks = plain(L.templateKeys());
      assert.strictEqual(S.FEATURES.velocityTemplate, true); assert.ok(ks.includes('velocity') && ks.length === Object.keys(L.TEMPLATES).length);
      const A = plain(L.SAMPLES.a1.build()); A.openHole = { dia_in: 6, td_ft: S.depths(A).deepestShoe + 400 }; A.plugs = [];
      // the velocity string is a string of its own inside the tubing of A-1, below its valve
      const V = S.op.addInner(freeze(plain(L.SAMPLES.a1.build())), { in: plain(L.SAMPLES.a1.build()).strings.filter((x) => x.role === 'tubing')[0].id, pipe: { od_in: 1.9, id_in: 1.61, wt_ppf: 2.9, jt_ft: 31 }, top_ft: 330, bot_ft: 7000 });
      assert.ok(V.ok); assert.strictEqual(open(S, V.M).length, 0, 'velocity: nothing open but notes'); assert.deepStrictEqual(plain(S.normalize(V.M).fixes), []);
      ks.filter((k) => k !== 'velocity').forEach((k) => {
        let done = false;
        [A].concat(Object.keys(L.SAMPLES).map((q) => plain(L.SAMPLES[q].build()))).forEach((M) => {
          const s = M.strings.filter((x) => x.role === (L.TEMPLATES[k].role || 'tubing'))[0];
          if (done || !s || !L.fits(k, M, s.id).ok) return;
          const r = S.op.applyTemplate(freeze(M), s.id, k, { bottom_ft: S.depths(M).byString[s.id].bot });
          if (!r.ok || open(S, r.M).length) return;
          done = true; assert.deepStrictEqual(plain(S.normalize(r.M).fixes), [], k);
        });
        assert.ok(done || k === 'ohtest', k + ': a sample it suits with nothing open');      // the open-hole test string needs an open hole below the last shoe
      });
      const sid = A.strings.filter((x) => x.role === 'tubing')[0].id, r0 = S.op.applyTemplate(A, sid, 'velocity', {});
      assert.ok(!r0.ok && /inside Tubing: add it as a new string/.test(r0.error.text));
      S.FEATURES.velocityTemplate = false; const r = S.op.applyTemplate(A, sid, 'velocity', {});
      assert.ok(!r.ok); assert.strictEqual(r.error.code, 'BAD_KIND'); assert.ok(/not available/.test(r.error.text));
      const P = plain(E.C.parse('template velocity', {})); assert.strictEqual(P.errors[0].code, 'UNKNOWN_ITEM'); assert.ok(!/velocity\)/.test(P.errors[0].text), 'not named among the templates');
      S.FEATURES.velocityTemplate = true; assert.ok(plain(E.C.parse('template velocity', {})).ok); assert.ok(L.templateKeys().includes('velocity'));
      assert.ok(!/not available/.test((S.op.applyTemplate(A, sid, 'velocity', {}).error || { text: '' }).text), 'with the flag it is applied like any other');
    },
  },
  {
    name: 'IW6 the end of a string: the entry wins over its symbol; the shoe track of real float equipment; a description with an end item part-way down or a shoe track rebuilds the same rows',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, k = (x, role) => S.kindInfo(x, role || 'tubing');
      assert.deepStrictEqual([k('thanger').topItem, k('fluted').topItem, k('mudline').topItem], [true, false, false], 'one symbol, three hangers');
      ['rbp', 'pbp', 'retainer', 'guide', 'muleshoe', 'bullplug'].forEach((x) => assert.ok(k(x).endItem, x + ' ends a string')); assert.ok(!k('packer').endItem && !k('collar', 'casing').endItem);
      // 9-5/8 in casing to 5,000 ft with a float collar two joints above a float shoe; deepened to 6,000 ft: the pipe goes in above the track
      let M = S.op.addString(S.blank(), { role: 'casing', kind: 'production', pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', jt_ft: 40 }, bot_ft: 4916 }).M;
      const sid = M.strings[0].id, add = (r) => { const x = S.op.appendRow(M, sid, r); assert.ok(x.ok, JSON.stringify(x.error)); M = x.M; };
      add({ kind: 'collar' }); add(Object.assign({ len_ft: 80 }, plain(M).strings[0].pipe)); add({ kind: 'shoe' });
      const show = (W) => plain(W).strings[0].rows.map((r) => r.kind + ' ' + r.len_ft).join(', ');
      assert.strictEqual(show(M), 'casing 4916, collar 2, casing 80, shoe 2'); assert.strictEqual(S.endAssembly(M.strings[0]), 3);
      assert.strictEqual(show(S.op.setBottom(M, sid, 6000).M), 'casing 5916, collar 2, casing 80, shoe 2');
      const back = (W, what) => { const d = plain(E.C.describe(W, {})), q = plain(E.C.plan(freeze(plain(S.blank())), d.text, {})); assert.ok(q.ok, what + ': ' + d.text); assert.deepStrictEqual(rowsOf(q.M2), rowsOf(plain(W)), what + ': ' + d.text); };
      back(M, 'a shoe track');
      let T = S.op.addString(S.blank(), { role: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 }, bot_ft: 5000 }).M;
      T = S.op.placeAt(T, T.strings[0].id, { kind: 'muleshoe' }, 2000).M; T = S.op.placeAt(T, T.strings[0].id, { kind: 'nipple' }, 3000).M; back(T, 'an end item part-way down');
      // a slotted liner run to TD hangs in the open hole: the hole wall is drawn from the solid casing shoe, as the checks read it
      let H = plain(FX.FIX.wellA); H.strings.filter((s) => s.id === 's4')[0].kind = 'slotted'; H = plain(S.normalize(H).M);
      const oh = E.D.probe(H, S.ctxOf(H), 9000), was = E.D.probe(plain(FX.FIX.wellA), null, 9000);
      assert.ok(oh.open && oh.open.dia_in === 6 && oh.casing.some((c) => c.sid === 's4') && !was.open, 'open hole and slotted liner at 9,000 ft'); assert.ok(E.D.trueView(H, S.ctxOf(H), {}).svg.includes('data-part="open-hole"'));
    },
  },
  {
    name: 'IW7 typed commands: "at X tvd" from the survey of the model; true / simple / plan view; surface equipment and lines are no rows; a name ending in s by itself is no plural',
    wp: WP, opts: false,
    run(app, assert) {
      const E = all(), S = E.S, C = E.C, e = { metric: false, sid: 's5' };
      const M = freeze(withSurvey(FX.FIX.wellA, [[0, 60, 0], [12000, 60, 0]]));       // 60 degrees from the surface: TVD = MD / 2
      const topOf = (r) => { const f = S.find(r.M2, r.sel[0]); return S.depths(r.M2).byString[f.sid].rows[f.i].top; };
      let r = C.plan(M, 'landing nipple at 1000 ft tvd', e); assert.ok(r.ok, JSON.stringify(plain(r.lines))); near(assert, topOf(r), 2000, 1e-5, 'TVD 1,000 ft is MD 2,000 ft');
      assert.ok(plain(r.lines).some((l) => l.kind === 'note' && /TVD is/.test(l.text)));
      near(assert, topOf(C.plan(M, 'landing nipple at 1000 ft tvd', Object.assign({ ctx: S.ctxOf(M) }, e))), 2000, 1e-5, 'the same with the page ctx');
      near(assert, topOf(C.plan(M, 'landing nipple at 1000 ft tvd', Object.assign({ ctx: { tvdAt: (md) => md / 4 } }, e))), 4000, 1e-5, 'a ctx that is given wins');
      assert.strictEqual(C.plan(freeze(plain(FX.FIX.wellA)), 'landing nipple at 1000 ft tvd', e).errors[0].code, 'TVD_NO_SURVEY'); assert.strictEqual(C.parse('landing nipple at 1000 ft tvd', e).errors[0].code, 'TVD_NO_SURVEY');
      assert.strictEqual(C.plan(M, 'landing nipple at 40000 ft tvd', e).errors[0].code, 'OUT_OF_RANGE', 'deeper than any depth the box takes');
      [['true view', 'mode', 'true'], ['show the true view', 'mode', 'true'], ['view simple', 'mode', 'simple'], ['plan view off', 'planInset', false], ['hide the plan view', 'planInset', false], ['true scale', 'scale', 'true']].forEach(([t, k, v]) => {
        const q = C.plan(M, t, e); assert.ok(q.ok, t + ': ' + JSON.stringify(plain(q.lines))); assert.strictEqual(q.M2.view[k], v, t);
      });
      const V = plain(M); V.view.mode = 'true'; V.view.planInset = false;
      const d = plain(C.describe(V, { metric: false })); assert.ok(d.lines.includes('true view') && d.lines.includes('plan view off')); assert.ok(d.left.some((x) => /^the survey \(2 rows\)/.test(x)));
      ['production tree at 500 ft', 'blowout preventer stack at 500 ft', 'electric cable at 500 ft', 'surface test tree 10 ft above the packer'].forEach((t) => { const q = C.plan(M, t, e); assert.ok(!q.ok && q.errors[0].code === 'UNKNOWN_ITEM', t + ': ' + JSON.stringify(plain(q.lines))); });
      assert.ok(C.plan(M, 'control line to 5000 ft', e).ok || C.plan(M, 'control line to row 4', e).ok, 'the way the refusal names works');
      // two rows of drill collars: "the drill collars" is their name, not "all of them"
      let W = S.op.placeAt(freeze(plain(FX.FIX.wellA)), 's5', { kind: 'dc', len_ft: 60 }, 1000).M; W = S.op.placeAt(W, 's5', { kind: 'dc', len_ft: 60 }, 3000).M;
      assert.strictEqual(C.plan(W, 'delete the drill collars', e).errors[0].code, 'AMBIGUOUS'); assert.ok(C.plan(W, 'delete all drill collars', e).ok, 'all: said');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'IW8 (app) the page: Simple | True as one undo step, the ctx from the survey, a drag along the path but no depth away from the well in the True view, every sample in both views',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page, S = W.WTS_schem;
      app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
      const mode = (v) => app.find('#wsb_tb [data-act="mode"][data-v="' + v + '"]'), pressed = () => ['simple', 'true'].map((v) => mode(v).getAttribute('aria-pressed')).join();
      assert.strictEqual(mode('true').getAttribute('aria-disabled'), 'true', 'nothing is drawn yet'); app.click(mode('true')); app.flush(5); assert.strictEqual(P.model(), null, 'no record for it');
      Object.keys(W.WTS_schem_lib.SAMPLES).forEach((k) => {
        app.click(app.find('#wsb_tb_menus [data-act="sample"][data-v="' + k + '"]')); app.flush(20);
        assert.strictEqual(pressed(), 'true,false', k + ': simple first'); assert.ok(app.find('#wsb_draw [data-wsb="row"]'), k + ' simple');
        const c = P.api().ctx(), dev = k === 'd4'; assert.strictEqual(typeof c.tvdAt === 'function', dev, k + ': ctx'); assert.strictEqual(P.api().ctx(), c, 'made once');
        if (dev) near(assert, c.tvdAt(9000), S.ctxOf(P.model()).tvdAt(9000), 1e-9, 'TVD of the survey');
        const undo = P.state().undo; app.click(mode('true')); app.flush(20);
        assert.strictEqual(P.model().view.mode, 'true'); assert.strictEqual(P.state().undo, undo + 1, 'one undo step'); assert.strictEqual(pressed(), 'false,true');
        const svg = app.el('wsb_draw').innerHTML; assert.ok(app.find('#wsb_draw [data-wsb="row"]') && !/NaN|undefined/.test(svg), k + ' true'); assert.strictEqual(/No survey: drawn vertical/.test(svg), !dev, k + ': stated');
        assert.strictEqual(P.test.layout(), null, 'the boxes of the simple drawing are not used');
        if (dev) {
          const t = P.model().strings.filter((s) => s.role === 'tubing')[0], pk = t.rows.filter((r) => r.kind === 'packer')[0], before = W.localStorage.getItem(FX.STORE.KEY);
          P.select([pk.id]); app.flush(5);
          assert.ok(app.find('#wsb_draw .wsb-grab'), 'the selected tool can be dragged along the path (schem-p1-canvas PC3)'); assert.strictEqual(W.localStorage.getItem(FX.STORE.KEY), before, 'selecting stores nothing');
          assert.strictEqual(P.api().mdAt(1, 1), null, 'no depth away from the well');
        }
        P.undo(); app.flush(5); assert.strictEqual(P.model().view.mode, 'simple', 'undone');
      });
      assert.strictEqual(app.pendingTimers(), 0); assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
];
