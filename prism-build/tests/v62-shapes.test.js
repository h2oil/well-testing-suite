// Release 6.2 Wave 0 (docs/V62-PLAN.md section 5) — the frozen fixture tests/_v62-shapes.js, the frozen 6.1 files, and the known answers worked out again here.
//
//   V62-1 the fixture (VERSION v62-1) and tests/_v62-frozen are pinned (SHA-256 of the LF text, directory list); the 6.1 base of the well kill is _v61-frozen/48-calc-wellkill.js
//   V62-2 section 6 by hand: volumes, friction (Colebrook solved by bisection), pumping schedule over straight line and survey, size of the front error
//   V62-3 section 9: rule R-CUM-2 written here on its own over the rates of the frozen 6.1 engine gives `cum`; the frozen engine gives `cum61`
//   V62-4 section 10 by hand: gas factor at the site pressure, pipe velocities, relief area
//   V62-5 (app) the 'run' numbers: example wells, separator, Z at the line temperature
//   V62-6 the shared parts of the table readers (WTS_schem_cmd.kit) that the casing programme reads with
//   V62-7 the new forms of the table generator: made, printed as asked, and the judge finds what it must (refused, asked, a second press)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const WP = 'V62-W0', DIR = __dirname, F = require('./_v62-shapes.js'), T = require('./_schem-gen-tables.js'), L = require('./_schem-gen-lines.js');
const PIN = { version: 'v62-1', sha256: '0b0b181eec7155ab7324ba6572db217ce6de0c232cb1fda4f0214108baa85593' };
const FROZEN = { '_v62-frozen/49-calc-testlog.js': '0ca9d78e676e8f2ad905eb0e1ff048de473da4c89a5c3a6139ab3d0b5f5c032f', '_v62-frozen/49-calc-testlog-engine.js': '13cd1774281d8c86f96bdb51f0e12d4c4a152ee7b9fcb8d5119b35b722583032',
  '_v61-frozen/48-calc-wellkill.js': '8371289791d0bfcc79bef4683a85e5ab9a9d8838a07256d2ba068092dd5c726f' };
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const cap = (d) => Math.PI / 4 * d * d * 12 / 9702, sum = (a) => a.reduce((x, y) => x + y, 0);
const plain = (x) => JSON.parse(JSON.stringify(x));

module.exports = [
  { name: 'V62-1 the fixture and the frozen 6.1 files are pinned; plain data', wp: WP, opts: false, run(app, assert) {
    assert.strictEqual(sha('_v62-shapes.js'), PIN.sha256, '_v62-shapes.js changed: a contract change needs a plan record, a VERSION bump and a new pin (ask the lead)');
    assert.strictEqual(F.VERSION, PIN.version); assert.ok(/^41b5e42[0-9a-f]{33}$/.test(F.B0)); assert.ok(Object.isFrozen(F) && Object.isFrozen(F.CUM.cases[0].rows[0]));
    Object.keys(FROZEN).forEach((f) => assert.strictEqual(sha(f), FROZEN[f], f + ' is frozen: never edit it'));
    assert.deepStrictEqual(fs.readdirSync(path.join(DIR, '_v62-frozen')).sort(), ['49-calc-testlog-engine.js', '49-calc-testlog.js']);
    assert.deepStrictEqual(plain(F), F, 'survives a JSON round trip');
    const P = F.PATH_EXAMPLE; assert.deepStrictEqual(Object.keys(P), F.PATH.keys);
    P.sections.forEach((s, i) => { assert.deepStrictEqual(Object.keys(s), F.PATH.section); assert.strictEqual(s.from, i ? P.sections[i - 1].to : 0); assert.ok(F.PATH.kinds.includes(s.kind)); }); assert.strictEqual(P.sections[2].to, P.pbtd);
    P.annulus.forEach((s) => assert.deepStrictEqual(Object.keys(s), F.PATH.annulus));
  } },
  { name: 'V62-2 section 6 by hand: volumes, friction, schedule, the error of the front depth', wp: WP, opts: false, run(app, assert) {
    const W = F.WK, t = W.tapered, i = W.inner, c = W.casing2;
    const v = t.sections.map((s) => (s[1] - s[0]) * cap(s[2])); near(assert, v[0], t.vol.v1, t.tol, 'upper'); near(assert, v[1], t.vol.v2, t.tol, 'lower'); near(assert, sum(v), t.vol.total, t.tol, 'both'); near(assert, 9800 * cap(2.441), t.vol.oneSize, t.tol, 'one size');
    const fan = (re, rr) => { if (re < 2100) return 16 / re; let lo = 1, hi = 40; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (m + 4 * Math.log10(rr / 3.7 + 1.255 * m / re) < 0) lo = m; else hi = m; } return 1 / (lo * lo); };
    const dp = (bpm, d, len) => { const u = bpm * 42 / (2.448 * d * d), re = 928 * t.kwo * u * d / t.mu_cp; return fan(re, t.rough_in / d) * t.kwo * u * u / (25.8 * d) * len; };
    t.friction.forEach((q) => { near(assert, sum(t.sections.map((s) => dp(q.bpm, s[2], s[1] - s[0]))), q.psi, t.fricTol, 'friction at ' + q.bpm); near(assert, dp(q.bpm, 2.441, 9800), q.oneSize, t.fricTol, 'one size at ' + q.bpm); });
    const a = i.inner.from * cap(i.tubing.id_in) + (i.tubing.to - i.inner.to) * cap(i.tubing.id_in), len = i.inner.to - i.inner.from;
    near(assert, a + len * cap(i.inner.id_in), i.through, i.tol, 'through'); near(assert, a + len * (cap(i.inner.id_in) + cap(i.tubing.id_in) - cap(i.inner.od_in)), i.both, i.tol, 'both ways'); near(assert, i.tubing.to * cap(i.tubing.id_in), i.alone, i.tol, 'alone');
    near(assert, sum(c.pieces.map((p) => p[0] * cap(p[1]))), c.vol, c.tol, 'two casing sizes');
    const S = W.schedule, q = S.input, vol = q.pmd * cap(S.tubing_id) + (q.tmd - q.pmd) * cap(S.casing_id); near(assert, vol, S.vol, 1e-3, 'volume of the schedule');
    const sv = (md) => Math.min(md, S.survey.kop) + Math.max(0, md - S.survey.kop) * Math.cos(S.survey.inc_deg * Math.PI / 180), masp = (z) => 0.052 * (q.fg * q.tvd - q.kwo * z - q.wf * (q.tvd - z)); near(assert, sv(q.pmd), q.ptvd, 1e-9, 'packer'); near(assert, sv(q.tmd), q.tvd, 1e-9, 'perforations');
    S.rows.forEach((r) => { const md = vol * r.pct / 100 / cap(S.tubing_id), l = md / q.pmd * q.ptvd; near(assert, md, r.frontMd, S.tol, r.pct + ' % front'); near(assert, l, r.line.tvd, S.tol, 'line'); near(assert, masp(l), r.line.masp, S.tol, 'line limit'); near(assert, sv(md), r.survey.tvd, S.tol, 'survey'); near(assert, masp(sv(md)), r.survey.masp, S.tol, 'survey limit'); });
    const e = W.frontErr, dM = e.perfs[0] - e.packer[0], dT = e.perfs[1] - e.packer[1]; near(assert, dT * (1 - dT / dM), e.dTvd, 1e-9, 'front error'); near(assert, 0.052 * (e.kill - e.wf) * e.dTvd, e.psi, e.tol, 'as pressure'); assert.ok(dT / dM < e.ratio);
  } },
  { name: 'V62-3 section 9: R-CUM-2 on the rates of the frozen 6.1 engine, and what 6.1 shows', wp: WP, opts: { sourceOverrides: { '49-calc-testlog-engine.js': fs.readFileSync(path.join(DIR, '_v62-frozen/49-calc-testlog-engine.js'), 'utf8'), '49-calc-testlog.js': fs.readFileSync(path.join(DIR, '_v62-frozen/49-calc-testlog.js'), 'utf8') } }, run(app, assert) {
    const E = app.win.WTS_testlog, n = (x) => (typeof x === 'number' ? x : null);
    F.CUM.cases.forEach((c) => {
      const R = plain(E.compute(plain(c.rows), {}).rows), p = plain(E.periods(plain(c.rows), { setup: {}, periods: plain(c.periods) }))[0], tol = F.CUM.tol;
      if (c.cum61 === null) assert.strictEqual(p.cum[c.ch], null, c.id); else near(assert, p.cum[c.ch], c.cum61, tol, c.id + ' in 6.1');
      // the rule, from the rows as typed: which rows are implied, and from when
      const ph = c.ch === 'water_bbl' ? 'water' : 'oil', q = ph === 'oil' ? 'oil_stbd' : 'water_bwpd', from = {}; let was = { oil: null, water: null };
      c.rows.forEach((r, k) => { ['oil', 'water'].forEach((x) => { const m = r[x]; if (!m || m.mode !== 'meter') return; if (m.m0_bbl == null && m.interval_min == null && was[x] !== null) from[x + k] = was[x]; was[x] = r.t; }); if (!r.water && r.bsw_pct != null && ('oil' + k) in from) from['water' + k] = from['oil' + k]; });
      const t0 = c.periods[0].t0, t1 = c.periods[0].t1, I = c.rows.map((r, k) => k).filter((k) => c.rows[k].t >= t0 && c.rows[k].t <= t1); let last = t0, cum = 0, any = false, hours = 0;
      I.slice(1).forEach((k, j) => { const v = n(R[k][q]); if (v === null) return; const start = (ph + k) in from ? Math.max(from[ph + k], t0, last) : c.rows[I[j]].t; cum += v * (c.rows[k].t - start) / 24; hours += c.rows[k].t - start; last = c.rows[k].t; any = true; });
      if (c.cum === null) assert.strictEqual(any, false, c.id); else near(assert, cum, c.cum, tol, c.id + ' by R-CUM-2');
      assert.ok(hours <= t1 - t0 + 1e-9, c.id + ': no hour twice'); if (c.gap_h != null) near(assert, t1 - t0 - hours, c.gap_h, 1e-9, c.id + ' hours without a rate');
      if (c.codes && c.codes.indexOf('CUM_GAP') === -1) near(assert, hours, t1 - t0, 1e-9, c.id + ' leaves no hour out');
    });
  } },
  { name: 'V62-4 section 10 by hand: gas factor, pipe velocities, relief area', wp: WP, opts: false, run(app, assert) {
    const H = F.HOST; near(assert, Math.sqrt((H.oilgas.ps_psig + H.oilgas.patm) / (H.oilgas.ps_psig + 14.696)), H.oilgas.factor, H.oilgas.tol, 'gas factor');
    near(assert, (H.prv.set_psig * (1 + H.prv.over_pct / 100) + 14.7) / (H.prv.set_psig * (1 + H.prv.over_pct / 100) + H.prv.patm), H.prv.areaFactor, H.prv.tol, 'relief area');
    H.pipesz.cases.forEach((c) => {
      const Q = c.q * 1e6 * 14.7 / (c.p_psig + 14.7) * (c.t_F + 460) / 520 * c.z / 86400 * 0.0283168, v = (d) => Q / (Math.PI / 4 * d * d), rho = (c.p_psig + 14.7) * c.sg * 28.97 / (c.z * 10.7316 * (c.t_F + 460)), max = Math.min(H.pipesz.vMax, 100 / Math.sqrt(rho) * 0.3048);
      near(assert, v(H.pipesz.id3_m), c.v3, H.pipesz.tol, 'velocity in 3 in'); if (c.rec) assert.strictEqual(v(H.pipesz.id3_m) <= max ? '3"' : v(H.pipesz.id4_m) <= max ? '4"' : '', c.rec);
    });
  } },
  { name: 'V62-5 (app) the numbers seen on the engines: example wells, separator, Z', wp: WP, run(app, assert) {
    const W = app.win, S = F.WK.samples, X = W.WTS_schem_take, B = W.WTS_schem_lib.SAMPLES, vol = (a) => sum(Array.from(a).map((g) => cap(g.id_in) * (g.to - g.from)));
    Object.keys(S.tubing).forEach((k) => { const M = B[k].build(); let p = X.path(M, {}); if (k === 'i9') { assert.ok(!p.ok, 'asks which string'); p = X.path(M, { flow: M.strings.filter((s) => s.in)[0].id }); near(assert, vol(X.through(p).rows), S.i9.through, S.tol, 'i9 through'); }
      near(assert, vol(p.tubing), S.tubing[k], S.tol, k + ' tubing'); if (S.casing[k]) { const e = p.end.tubing, t = p.perfs[0].top; near(assert, vol(Array.from(p.casing).map((g) => ({ id_in: g.id_in, from: Math.max(e, g.from), to: Math.min(t, g.to) })).filter((g) => g.to > g.from)), S.casing[k], S.tol, k + ' casing'); } });
    assert.strictEqual(X.path(B.e5.build(), {}).code, S.refused.e5); assert.strictEqual(X.path(B.f6.build(), {}).packers.length, 0); assert.strictEqual(X.path(B.h8.build(), {}).perfs.length, 0);
    const H = F.HOST.separator, at = (p) => W.WTS_separator.capacity(Object.assign({}, H.input, { P_psig: p })), a = at(10), b = at(10 + F.PATM.site - 14.7);      // the site pressure as a lower gauge pressure: the engine has no input for it yet
    [[a, H.none], [b, H.site]].forEach(([r, w]) => { near(assert, r.V_gas, w.v, H.tol, 'velocity'); near(assert, r.V_allow, w.allow, H.tol, 'allowable'); assert.strictEqual(r.gasOK, w.ok); });
    near(assert, W.WTS_gaspvt_z({ sg: 0.65, p: 114.7, t: 150 }).z, F.HOST.pipesz.cases[1].z, 5e-5, 'Z');
  } },
  { name: 'V62-6 the shared parts of the table readers are there and pure', wp: WP, opts: false, run(app, assert) {
    const X = L.engines().of(false), K = X.C.kit;
    ['splitLines', 'delim', 'cells', 'isTitle', 'decimalMark', 'num', 'unitOf', 'asLen', 'mark', 'clip', 'q', 'norm', 'unitName', 'size', 'nameNums', 'listed', 'near', 'nearMm', 'snap64', 'surfDepth', 'bars', 'barBad', 'feetIn', 'above', 'spans', 'aligned', 'doubt', 'readingOf'].forEach((k) => assert.strictEqual(typeof K[k], 'function', 'kit.' + k));
    assert.deepStrictEqual(plain(K.splitLines('a\tb\r\n\r\nc')), ['a\tb', 'c']); assert.deepStrictEqual(plain(K.cells('x\t9 5/8"\t', 'tab')), ['x', '9 5/8"', '']); assert.strictEqual(K.num('2.438,4', true), 2438.4); assert.strictEqual(K.unitOf('metres').unit, 'm'); assert.strictEqual(K.near(K.listed().od, 9.6245), 9.625); assert.strictEqual(K.size('9-5/8', { metric: false }, 'od').in, 9.625);
    const D = (r) => K.surfDepth({ ref: r }); assert.deepStrictEqual([D({ elev_ft: 30, gl_ft: 0 }), D({ elev_ft: 80, water_ft: 300, offshore: true }), D({ elev_ft: 80, water_ft: 300 }), D({}), D({ elev_ft: 10, gl_ft: 40 }), K.surfDepth(null)], [30, 380, 380, 0, 0, 0]);
  } },
  { name: 'V62-7 the new forms of the table generator: printed as asked, with the right truth, and judged', wp: WP, run(app, assert) {
    const make = (o, n) => { const a = []; for (let s = 1; s <= (n || 120); s++) { const c = T.make(s, o); assert.ok(c.text && !/undefined|NaN|\[object/.test(c.text), JSON.stringify(o) + ' ' + s); a.push(c); } return a; }, S = (c) => c.truth.strings[0].items;
    make({ kind: 'tally', wrongHead: 'ft' }).forEach((c) => { assert.ok(c.truth.mustAsk && /ft|feet/i.test(c.text) && !/\(m\)|\[m\]/.test(c.text)); const j = S(c).filter((x) => x.pipe && x.k !== 'pup' && x.n); assert.ok(j.length > 1 && j.every((x) => x.len / x.n > 29 && x.len / x.n < 33), 'joints of 31 ft are the truth'); });
    make({ kind: 'joints', wrongHead: 'ft' }).forEach((c) => assert.ok(c.truth.mustAsk && c.truth.joints.every((x) => x > 29 && x < 33)));
    ['tally', 'tops', 'joints'].forEach((k) => ['marks', 'dash', 'cols', 'bad'].forEach((w) => make({ kind: k, ftin: w }, 80).forEach((c) => {
      const v = k === 'tally' ? S(c).map((x) => x.len) : k === 'tops' ? c.truth.tops.map((t) => t.top) : c.truth.joints; assert.ok(v.every((x) => Math.abs(x * 96 - Math.round(x * 96)) < 1e-6), 'whole eighths of an inch');
      assert.strictEqual(!!c.truth.mustRefuse, w === 'bad'); assert.strictEqual(!!c.truth.mustAsk, w === 'dash' || w === 'cols');
      if (w === 'bad') assert.ok({ over: /1[2-9]"|1[2-9] in/, decft: /\d\.5(?:'| ft )/, minus: /-\d+(?:'| ft )/, dashft: /\d-\d/, dec: /ft.in/i, metre: /\bm\b/i }[c.f.bad].test(c.text), c.f.bad + '\n' + c.text);
      if (w === 'marks' && k === 'joints' && !c.f.dist.length) { const m = /(\d+)(?:'[ -]?| ft )(?:(\d+)(?: (?=\d+\/))?)??(?:(\d+)\/(\d+))?(?:"| in)/.exec(c.text.replace(/""/g, '"')); near(assert, +m[1] + ((+m[2] || 0) + (m[3] ? m[3] / m[4] : 0)) / 12, v[0], 1e-9, c.text.slice(0, 80)); }
    })));
    make({ kind: 'tally', blankName: true }).forEach((c) => assert.ok(c.truth.mustAsk && c.f.singles)); make({ kind: 'tally', blankTool: true }).forEach((c) => assert.ok(c.truth.mustRefuse));
    make({ kind: 'prog', noTop: true }).forEach((c) => assert.ok(c.truth.strings.every((t) => t.top === 0 && t.kind !== 'liner') && !('top' in c.heads))); make({ kind: 'prog', lostTop: true }).forEach((c) => assert.ok(c.truth.mustRefuse && c.truth.strings.some((t) => t.kind === 'liner')));
    make({ kind: 'prog', drawn: true }).forEach((c) => assert.ok((c.truth.mustAsk || c.truth.mustRefuse) && !c.truth.strings.some((t) => t.kind === 'surface') && c.page.well === 'surf'));
    ['land', 'sea'].forEach((r) => { let z = 0; make({ kind: 'prog', ref: r }).forEach((c) => { const t = c.truth.strings.filter((x) => x.kind === 'surface')[0]; assert.strictEqual(t.toc, r === 'land' ? 30 : 380); if (c.truth.mustAsk) z++; else assert.ok(/surface(?! casing)/i.test(c.text)); }); assert.ok(z > 20 && z < 90); });
    make({ kind: 'prog' }).forEach((c) => { if (c.truth.strings.some((t) => t.toc < 0)) assert.ok(c.truth.mustRefuse); });
    // the judge: a stored programme, by typed lines on the engines, is right; a changed one is found; refused, asked, second press
    const C = app.win.WTS_schem_cmd, ext = app.win.WTS_schem_ext, c = T.make(3, { kind: 'prog', route: 'describe', ref: 'sea', metric: false, sys: 'ft', dia: 'in', wtu: 'lb/ft' }), n = (v) => String(Math.round(v * 1000) / 1000);
    const words = c.truth.strings.map((t) => { const x = t.items[0]; return n(x.od) + '" ' + x.wt + ' lb/ft ' + x.grade + ' ' + (t.kind === 'liner' ? 'liner from ' + n(t.top) + ' ft to ' : t.kind + ' casing to ') + n(t.top + x.len) + ' ft' + (t.hole ? ' in ' + n(t.hole) + '" hole' : '') + (t.toc != null ? ', cemented to ' + (t.toc === 380 ? 'surface' : n(t.toc) + ' ft') : ''); }).join('\n');
    const real = ext.start.act, html = ext.start.html; let presses = 0, need = 1, text = words;
    ext.start.html = () => '<button data-act="stgo">Draw this well</button>'; ext.start.act = (name, e, a) => { if (++presses < need) return true; const P = C.plan(a.M(), text, { model: a.M(), metric: false, ctx: a.ctx(), fmt: a.fmt, mode: 'fit', pageCmds: [] }); if (!P.ok) throw new Error(JSON.stringify(P.lines)); return a.commit({ ok: true, M: P.M2, notes: [] }, 'x'); };
    try {
      let r = T.judge(app, c); assert.strictEqual(r.outcome, 'right', JSON.stringify(r.diffs)); assert.strictEqual(r.asked.length, 0);
      need = 2; presses = 0; r = T.judge(app, c); assert.strictEqual(r.outcome, 'right'); assert.strictEqual(r.asked.length, 1, 'the first press is counted as a question');
      need = 1; r = T.judge(app, Object.assign({}, c, { truth: Object.assign({ mustRefuse: true }, c.truth) })); assert.strictEqual(r.outcome, 'silent', 'stored where it had to be refused');
      r = T.judge(app, Object.assign({}, c, { truth: Object.assign({ mustAsk: true }, c.truth) })); assert.strictEqual(r.outcome, 'silent', 'read without a question');
      const s0 = c.truth.strings.filter((t) => t.kind === 'surface')[0], other = (from, to) => { assert.ok(words.includes(from), from + ' in ' + words); text = words.replace(from, to); const q = T.judge(app, c); text = words; return q; };
      r = other('cemented to surface', 'cemented to 0 ft'); assert.ok(r.outcome === 'silent' && r.diffs.some((d) => d.topic === 'toc'), 'cement at the rig floor is found'); r = other(s0.items[0].grade, 'P110'); assert.ok(r.diffs.some((d) => d.topic === 'grade')); r = other('surface casing to', 'intermediate casing to'); assert.ok(r.diffs.some((d) => d.topic === 'kind'));
    } finally { ext.start.act = real; ext.start.html = html; }
  } },
];
