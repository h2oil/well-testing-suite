// Release 6.2 lane L4 — Test Data Sheet: cumulatives by rule R-CUM-2 (docs/V62-PLAN.md 3.4 and 9.1; known answers in tests/_v62-shapes.js CUM, never retyped here).
//   CU1 the cases of the fixture: cumulative, the two new findings, the hours left out; the report model carries the same findings
//   CU2 CUM_GAP word for word: one period, several, channels with the same gap in one line; shut-ins are not "without a rate"
//   CU3 every row has a rate: rows, periods, advisory and the old findings equal the frozen 6.1 engine bit for bit (random sheets)
//   CU4 5,000 random sheets of mixed rows: R-CUM-2 written here on its own over the rates of 6.1 gives the same sums; no hour twice; meter rows alone never more than the meter moved
//   CU5 INTERVAL_SPANS says which: before the period, over a shut-in, counted already, typed interval; opening rows, rounding and a meter that stood still are left alone
//   CU6 what the meter moved between two periods is said with its volume; with the cumulatives it makes up the whole movement
//   CU7 the clean-up advisory "load fluid recovered" uses the same sum
//   CU8 the page: cumulative in the period table, findings in Metric and with the decimal comma, Notes; the stored sheet has no new field and 6.1 opens it
//   CU9 (9.2) the sand check hands the atmosphere of the sheet to the Erosional Velocity engine; without a setting the input is that of 6.1
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_v62-shapes.js'), WP = 'V62L4';
const plain = (x) => JSON.parse(JSON.stringify(x));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);
const frozen = () => ({ sourceOverrides: { '49-calc-testlog-engine.js': fs.readFileSync(path.join(__dirname, '_v62-frozen/49-calc-testlog-engine.js'), 'utf8'), '49-calc-testlog.js': fs.readFileSync(path.join(__dirname, '_v62-frozen/49-calc-testlog.js'), 'utf8') } });
const TWO = Object.keys(F.CUM.findings), isNew = (f) => TWO.indexOf(f.code) !== -1;
const M = (t, m1, x) => Object.assign({ t }, m1 == null ? {} : { oil: { mode: 'meter', m1_bbl: m1 } }, x), Q = (t, q, x) => Object.assign({ t }, q == null ? {} : { oil: { mode: 'rate', rate_stbd: q } }, x), G = (t, q, x) => Object.assign({ t }, q == null ? {} : { gas: { mode: 'rate', rate_mscfd: q } }, x);
const EV = (type) => ({ event: { type, text: '' } });
const onSheet = (rows, s, fn) => { try { fn(); } catch (e) { e.message += '\nsheet ' + s + ': ' + JSON.stringify(rows); throw e; } };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the two new findings of a sheet, through validate(); per = explicit periods, else the events and period ids of the rows
const found = (T, app, rows, setup, per) => plain(T.validate(app.toWin(rows), {}, app.toWin(Object.assign({ setup: setup || {} }, per ? { periods: per } : {})))).filter(isNew);
const pers = (T, app, rows, setup, per) => plain(T.periods(app.toWin(rows), app.toWin(Object.assign({ setup: setup || {} }, per ? { periods: per } : {}))));
const texts = (f, code) => f.filter((x) => !code || x.code === code).map((x) => x.text);

// one random sheet. full = every row has a rate in every channel it uses; meterOnly = oil meter readings and blank rows, nothing else
function sheet(r, o) {
  o = o || {};
  const n = 3 + Math.floor(r() * 12), rows = [], sty = r(), water = o.meterOnly ? 'none' : ['none', 'meter', 'rate', 'bsw', 'mix'][Math.floor(r() * (o.full ? 4 : 5))], gas = !o.meterOnly && r() < 0.6;
  let t = r() < 0.3 ? Math.round(r() * 1000) / 100 : 0, mo = 1000 + Math.floor(r() * 100), mw = Math.floor(r() * 50);
  for (let i = 0; i < n; i++) {
    const x = { t }, k = r();
    let kind = o.meterOnly ? (k < 0.5 ? 'meter' : null) : o.full ? (water === 'bsw' || sty < 0.5 ? (k < 0.8 ? 'meter' : 'own') : k < 0.4 ? 'meter' : k < 0.7 ? 'rate' : k < 0.85 ? 'own' : 'typed') : k < 0.35 ? 'meter' : k < 0.5 ? 'rate' : k < 0.58 ? 'own' : k < 0.66 ? 'typed' : null;
    if (o.full && i === 0 && kind === 'typed') kind = 'meter';
    if (kind === 'rate') x.oil = { mode: 'rate', rate_stbd: Math.round(r() * 3000) };
    else if (kind) { const m0 = mo; mo += r() < 0.05 ? 0 : Math.round(r() * 6000) / 100; x.oil = { mode: 'meter', m1_bbl: mo }; if (kind === 'own') { x.oil.m0_bbl = m0; x.oil.interval_min = 5 + Math.floor(r() * 60); } if (kind === 'typed') x.oil.interval_min = 5 + Math.floor(r() * 90); if (!o.full && !o.meterOnly && r() < 0.03) x.oil.m1_bbl = mo - 500; }
    if (water === 'bsw' || (water === 'mix' && r() < 0.5)) x.bsw_pct = Math.floor(r() * 40);
    const wm = water === 'meter' || (water === 'mix' && r() < 0.3), wr = !wm && (water === 'rate' || (water === 'mix' && r() < 0.2));
    if (wm && (o.full || r() < 0.7)) { mw += Math.round(r() * 2000) / 100; x.water = { mode: 'meter', m1_bbl: mw }; } else if (wr && (o.full || r() < 0.7)) x.water = { mode: 'rate', rate_bwpd: Math.round(r() * 900) };
    if (gas && (o.full || r() < 0.7)) x.gas = { mode: 'rate', rate_mscfd: Math.round(r() * 5000) };
    if (i && r() < 0.12) x.event = { type: ['choke', 'close', 'open'][Math.floor(r() * 3)], text: '' };
    if (r() < 0.5) x.whp_psig = 800 + Math.floor(r() * 90);
    rows.push(x); t += [0.25, 0.5, 1, 1 / 3, r() * 2][Math.floor(r() * 5)];
  }
  return rows;
}
// R-CUM-2 on its own: rows as typed, rates q (of 6.1) per row, the rows of one period
function ownSum(rows, rate, I, t0) {
  const from = {}, was = { oil: null, water: null }, out = {};
  rows.forEach((r, k) => { ['oil', 'water'].forEach((x) => { const m = r[x]; if (!m || m.mode !== 'meter') return; if (m.m0_bbl == null && m.interval_min == null && was[x] !== null) from[x + k] = was[x]; was[x] = r.t; }); });
  rows.forEach((r, k) => { if (rate[k].src.water === 'bsw' && ('oil' + k) in from) from['water' + k] = from['oil' + k]; else if (rate[k].src.water === 'bsw') delete from['water' + k]; });
  [['oil', 'oil_stbd'], ['gas', 'gas_mscfd'], ['water', 'water_bwpd']].forEach((c) => {
    let last = t0, sum = 0, hours = 0, any = false, implied = 0, moved = 0;
    for (let j = 1; j < I.length; j++) { const k = I[j], v = rate[k][c[1]]; if (typeof v !== 'number') continue; const key = c[0] + k, start = key in from ? Math.max(from[key], t0, last) : rows[I[j - 1]].t, vol = v * (rows[k].t - start) / 24; sum += vol; hours += rows[k].t - start; if (key in from) { implied += vol; moved += v * (rows[k].t - from[key]) / 24; } last = rows[k].t; any = true; }
    out[c[0]] = { sum: any ? sum : null, hours, implied, moved, last: any ? last : null };
  });
  return out;
}

// the hours and the volume (by the rate of the next reading) that lie between the periods P, oil or water; own[j] = ownSum of period j
function ownBetween(rows, rate, P, own, ph) {
  const key = ph === 'oil' ? 'oil_stbd' : 'water_bwpd', at = (k) => P.findIndex((p) => p.rows.indexOf(k) !== -1), o = { h: 0, v: 0 }; let was = null;
  rows.forEach((r, k) => {
    const wm = rate[k].src.water === 'bsw' ? 'oil' : ph, m = ph === 'water' && wm === 'oil' ? r.oil : r[ph], before = ph === 'water' && wm === 'oil' ? rows.slice(0, k).reduce((a, x, i) => (x.oil && x.oil.mode === 'meter' ? i : a), null) : was;
    if (m && m.mode === 'meter' && m.m0_bbl == null && before !== null && rate[k][key] > 0) {
      const j = at(k), e = rows[before].t, lo = Math.max(e, P.slice(0, j).reduce((a, p, i) => (own[i][ph].last === null ? a : Math.max(a, own[i][ph].last)), -1e9)), hi = P[j].t0, iv = m.interval_min == null ? (r.t - e) * 60 : m.interval_min;
      if (r.t > e && hi - lo > 1e-9) { o.h += hi - lo; o.v += rate[k][key] * iv / 1440 * (hi - lo) / (r.t - e); }
    }
    if (r[ph] && r[ph].mode === 'meter') was = k;
  });
  return o;
}

module.exports = [
  { name: 'CU1 the known answers: cumulative, findings and hours left out; the report model says the same', wp: WP, run(app, assert) {
    const T = app.win.WTS_testlog;
    F.CUM.cases.forEach((c) => {
      const p = pers(T, app, c.rows, {}, c.periods)[0], f = found(T, app, c.rows, {}, c.periods);
      if (c.cum === null) assert.strictEqual(p.cum[c.ch], null, c.id); else near(assert, p.cum[c.ch], c.cum, F.CUM.tol, c.id + ' (' + c.what + ')');
      if (c.codes) assert.deepStrictEqual(TWO.filter((k) => f.some((x) => x.code === k)).sort(), c.codes.slice().sort(), c.id + ' findings: ' + JSON.stringify(f));
      if (c.gap_h != null) near(assert, f.filter((x) => x.code === 'CUM_GAP').reduce((s, x) => s + x.hours, 0), c.gap_h, 1e-9, c.id + ' hours');
      f.forEach((x) => { assert.strictEqual(x.severity, F.CUM.findings[x.code]); assert.strictEqual(x.provisional, false); assert.ok(x.text.length <= 200 && /\.$/.test(x.text) && Array.isArray(x.rows) && x.rows.length, JSON.stringify(x)); });
      assert.deepStrictEqual(plain(T.reportModel(app.toWin({ rows: c.rows, setup: {}, periods: c.periods })).findings).filter(isNew), f, c.id + ' in the report model');
    });
    // the same volume with and without pressure rows between the readings
    const by = (id) => F.CUM.cases.find((c) => c.id === id), a = pers(T, app, by('gaps-oil').rows)[0].cum.oil_stb, b = pers(T, app, by('gaps-oil-none').rows)[0].cum.oil_stb; near(assert, a, b, 1e-12, 'with and without pressure rows');
    // the class and the start stand on the row
    const R = plain(T.compute(app.toWin(by('twice-bsw').rows), {}).rows); assert.deepStrictEqual(R[2].span.oil, { cls: 'implied', from: 0, row: 0, iv: 120 }); assert.deepStrictEqual(R[2].span.water, R[2].span.oil, 'water from BS&W takes them from its oil row'); assert.strictEqual(R[1].span.water.cls, 'implied'); assert.strictEqual(R[0].span.oil, null);
    assert.strictEqual(plain(T.compute(app.toWin(by('spot').rows), {}).rows)[1].span.oil.cls, 'own'); assert.strictEqual(plain(T.compute(app.toWin(by('typed-interval').rows), {}).rows)[1].span.oil.cls, 'typed'); assert.strictEqual(plain(T.compute(app.toWin(by('L1-CUM-1').rows), {}).rows)[1].span.oil.cls, 'rate');
  } },
  { name: 'CU2 CUM_GAP: the hours without a rate, word for word', wp: WP, run(app, assert) {
    const T = app.win.WTS_testlog, one = (rows, setup, per) => { const f = found(T, app, rows, setup, per); assert.ok(f.every((x) => x.code === 'CUM_GAP'), JSON.stringify(f)); return f; };
    let f = one([Q(0, 1200), Q(1, 1200), Q(2), Q(3, 1200), Q(3.5)]); assert.deepStrictEqual(texts(f), [F.CUM.text]); assert.deepStrictEqual([f[0].rows, f[0].hours], [[2, 4], 1.5]);
    near(assert, pers(T, app, [Q(0, 1200), Q(1, 1200), Q(2), Q(3, 1200), Q(3.5)])[0].cum.oil_stb, 100, 1e-9, 'nothing is filled in');
    // a gas rate every hour, a pressure every 15 min: three quarters of the time are left out, as in 6.1, and said
    const g = []; for (let i = 0; i <= 8; i++) g.push(G(i / 4, i % 4 ? null : 2400, { whp_psig: 900 + i }));
    assert.deepStrictEqual(texts(one(g)), ['Gas cumulative leaves out 1.50 h without a rate (rows 2–4, 6–8).']); near(assert, pers(T, app, g)[0].cum.gas_mscf, 50, 1e-9, 'gas');
    // channels with the same gap stand in one line, others apart
    const both = [0, 1, 2, 3].map((t) => (t === 2 ? { t } : Object.assign(Q(t, 1200), G(t, 2400)))); assert.deepStrictEqual(texts(one(both)), ['Oil and gas cumulatives leave out 1.00 h without a rate (row 3).']);
    both[3].water = { mode: 'rate', rate_bwpd: 240 }; assert.deepStrictEqual(texts(one(both)), ['Oil and gas cumulatives leave out 1.00 h without a rate (row 3).', 'Water cumulative leaves out 2.00 h without a rate (rows 2, 3).']);
    // several periods: which one; a shut-in without rates is no gap, nor is a channel that was never read
    const two = [Q(0, 1200, EV('open')), Q(1), Q(2, 1200), Q(3, 900, EV('choke')), Q(4, 900), Q(5)]; assert.deepStrictEqual(texts(one(two)), ['Oil cumulatives leave out 2.00 h without a rate (rows 2, 6): P1 1.00 h, P2 1.00 h.']);
    two[1] = Q(1, 1200); assert.deepStrictEqual(texts(one(two)), ['Oil cumulative of P2 leaves out 1.00 h without a rate (row 6).']);
    assert.deepStrictEqual(one([Q(0, 1200, EV('open')), Q(1, 1200), { t: 2, event: { type: 'close' }, whp_psig: 1500 }, { t: 3, whp_psig: 1700 }, { t: 9, whp_psig: 1800 }]), []);
    // before the first reading nothing is known; a falling meter gives no volume, and the row says so
    assert.deepStrictEqual(texts(one([M(0), M(1, 1000), M(2, 1050)])), ['Oil cumulative leaves out 1.00 h without a rate (row 2).']);
    assert.deepStrictEqual(texts(one([M(0, 1000), M(1, 0), M(2, 50)])), ['Oil cumulative leaves out 1.00 h without a rate (row 2).']); near(assert, pers(T, app, [M(0, 1000), M(1, 0), M(2, 50)])[0].cum.oil_stb, 50, 1e-9, 'after the fall of a meter that was set to zero');
    // 6.6 (E7.m7): above the reading before the fall again = the low reading was wrong, so the row after it gives no rate either (it gave 50 bbl)
    assert.deepStrictEqual(texts(one([M(0, 1000), M(1, 990), M(2, 1040)])), []); assert.strictEqual(pers(T, app, [M(0, 1000), M(1, 990), M(2, 1040)])[0].cum.oil_stb, null); near(assert, pers(T, app, [M(0, 1000), M(1, 990), M(2, 1040), M(3, 1090)])[0].cum.oil_stb, 50, 1e-9, 'the next one counts');
    // a long list stays readable and inside the 200 characters
    const long = []; for (let i = 0; i < 400; i++) long.push(Q(i, i % 3 === 0 ? 1000 : null)); f = one(long); assert.ok(f[0].text.length <= 200 && / and \d+ more\)\.$/.test(f[0].text), f[0].text); assert.strictEqual(f[0].rows.length, 266); near(assert, f[0].hours, 266, 1e-9, 'hours');
    // period names of 24 letters, many periods and three channels: still a whole sentence
    const named = []; for (let i = 0; i < 400; i++) named.push(Object.assign({}, i % 2 ? Q(1000 + i, 1000) : { t: 1000 + i }, { period: 'Main flow period no. ' + (100 + Math.floor(i / 40)) }, i % 2 ? { gas: { mode: 'rate', rate_mscfd: 900 }, water: { mode: 'rate', rate_bwpd: 9 } } : {}));
    f = one(named); assert.strictEqual(f.length, 1); assert.ok(f[0].text.length <= 200 && /^Oil, gas and water cumulatives leave out 1\d\d\.00 h without a rate \(rows .* more\): .*Main flow period no\. 100 \d+\.00 h.* and \d more\.$/.test(f[0].text), f[0].text);
    // explicit periods wider than their rows; times that go back: RANGE speaks, no hours are worked out
    assert.deepStrictEqual(texts(one([Q(1, 1200), Q(2, 1200)], {}, [{ id: 'A', kind: 'flow', t0: 0, t1: 4 }])), ['Oil cumulative leaves out 3.00 h without a rate (row 1).']);
    assert.deepStrictEqual(one([Q(0, 1200), Q(3, 1200), Q(1), Q(4, 1200)]), []);
  } },
  { name: 'CU3 every row has a rate: rows, periods, advisory and the other findings equal the frozen 6.1 engine bit for bit', wp: WP, run(app, assert, ctx) {
    const old = ctx.loadApp(Object.assign({ fromSources: true }, frozen()));
    try {
      const T = app.win.WTS_testlog, T0 = old.win.WTS_testlog, r = rng(6201), strip = (rows) => rows.map((x) => { const y = Object.assign({}, x); delete y.span; return y; });
      let per = 0, shares = 0;
      for (let s = 0; s < 1000; s++) {
        const rows = sheet(r, { full: true }), setup = { oil: { mf: 0.99 + r() / 50, shrink: 0.8 + r() / 5, api_obs: r() < 0.5 ? 30 + r() * 20 : null, t_hyd_F: 70, t_line_F: 60 + r() * 60 }, tol: {}, criteria: {}, u95: false }, crit = { loadRecovered_pct_min: 50, load_bbl: 40 + Math.floor(r() * 100), bsw_pct_max: 10, rows: 3 };
        onSheet(rows, s, () => {
        const a = T.compute(rows, setup), b = T0.compute(rows, setup), J = JSON.stringify;
        assert.strictEqual(J(strip(Array.from(a.rows))), J(b.rows), 'rows of sheet ' + s); assert.strictEqual(J(a.warnings), J(b.warnings));
        const pa = T.periods(a.rows, { setup }), p = J(pa); assert.strictEqual(p, J(T0.periods(b.rows, { setup })), 'periods of sheet ' + s); per += pa.length;
        const c = J(T.cleanup(a.rows, crit)); assert.strictEqual(c, J(T0.cleanup(b.rows, crit)), 'advisory of sheet ' + s); if (/"key":"load","label":"[^"]*","value":\d/.test(c)) shares++;
        assert.strictEqual(J(Array.from(T.validate(a.rows, {})).filter((x) => !isNew(x))), J(T0.validate(b.rows, {})), 'other findings of sheet ' + s);
        });
      }
      assert.ok(per > 1700 && shares > 350, 'the sheets have periods and water: ' + per + ', ' + shares);
    } finally { old.dispose(); }
  } },
  { name: 'CU4 5,000 random sheets of mixed rows: the rule on its own gives the same sums, no hour twice, meter rows never more than the meter moved', wp: WP, run(app, assert, ctx) {
    const old = ctx.loadApp(Object.assign({ fromSources: true }, frozen()));
    try {
      const T = app.win.WTS_testlog, T0 = old.win.WTS_testlog, r = rng(6202), SET = { setup: {} }; let more = 0, gaps = 0, spans = 0, tight = 0, btws = 0, refused = 0;
      // 6.6 (E7.m7): a row that counts from a reading which ran backwards, and one whose reading is far above both its neighbours, has no rate now; everything else is that of 6.1
      const after = (R, B) => R.forEach((x, k) => ['oil', 'water'].forEach((c) => { if (!x.refused || !x.refused[c] || !/^(after|high)$/.test(x.refused[c].k)) return; refused++; B[k][c === 'oil' ? 'oil_stbd' : 'water_bwpd'] = null; if (c === 'oil') { B[k].gor_scf_stb = null; if (B[k].src.water === 'bsw') B[k].water_bwpd = null; } }));
      for (let s = 0; s < 5000; s++) {
        const rows = sheet(r), R = T.compute(rows, {}).rows, B = T0.compute(rows, {}).rows, P = Array.from(T.periods(R, SET)), O = (after(R, B), T0.periods(B, SET)), f = Array.from(T.validate(R, {}, SET)).filter(isNew);
        onSheet(rows, s, () => {
        R.forEach((x, k) => { ['oil_stbd', 'gas_mscfd', 'water_bwpd', 'gor_scf_stb'].forEach((q) => assert.strictEqual(x[q], B[k][q], 'the rates are those of 6.1: sheet ' + s)); });
        const owns = P.map((p) => ownSum(rows, B, p.rows, p.t0));
        P.forEach((p, j) => {
          const own = owns[j]; ['oil', 'water'].forEach((c) => assert.ok(own[c].implied <= own[c].moved + 1e-9, 'implied rows never give more than the meter moved: sheet ' + s));
          [['oil', 'oil_stb'], ['gas', 'gas_mscf'], ['water', 'water_bbl']].forEach((c) => {
            const w = own[c[0]], v = p.cum[c[1]]; if (w.sum === null) assert.strictEqual(v, null, 'sheet ' + s); else near(assert, v, w.sum, 1e-9 * Math.max(1, Math.abs(w.sum)), p.id + ' ' + c[0]);
            assert.ok(w.hours <= p.t1 - p.t0 + 1e-9, 'no hour twice: sheet ' + s); if (v !== null && v > O[j].cum[c[1]] + 1e-9) more++; if (w.sum !== null && c[0] !== 'gas') assert.ok(v >= O[j].cum[c[1]] - 1e-9, 'never less than 6.1');
          });
          assert.strictEqual(JSON.stringify([p.rates, p.stable, p.gor_scf_stb]), JSON.stringify([O[j].rates, O[j].stable, O[j].gor_scf_stb]));
        });
        // the hours that CUM_GAP names are the hours the rule leaves out, over all periods
        const left = {}; P.forEach((p, j) => { const own = owns[j]; ['oil', 'gas', 'water'].forEach((c) => { if (own[c].sum !== null && !(p.kind === 'shutin' && own[c].sum === 0)) left[c] = (left[c] || 0) + p.t1 - p.t0 - own[c].hours; }); });
        ['oil', 'gas', 'water'].forEach((c) => { const x = f.filter((y) => y.code === 'CUM_GAP' && y.where === 'inside' && y.channels.indexOf(c) !== -1); if ((left[c] || 0) > 0.005 + 1e-9) { assert.strictEqual(x.length, 1, 'sheet ' + s + ' ' + c + ' ' + left[c]); near(assert, x[0].hours, left[c], 1e-9, 'sheet ' + s); gaps++; } else assert.strictEqual(x.length, 0, 'sheet ' + s + ' ' + c); });
        ['oil', 'water'].forEach((c) => { const w = ownBetween(rows, B, P, owns, c), x = f.filter((y) => y.where === 'between' && y.channels.indexOf(c) !== -1); assert.strictEqual(x.length, w.v >= 0.05 ? 1 : 0, 'between, ' + c); if (x.length) { near(assert, x[0].hours, w.h, 1e-6, 'sheet ' + s + ' hours between'); near(assert, x[0].vol[x[0].channels.indexOf(c)], w.v, 1e-6 * Math.max(1, w.v), 'sheet ' + s + ' volume between'); btws++; } });
        f.forEach((x) => { assert.ok(x.text.length <= 200 && /\.$/.test(x.text) && !/NaN|undefined|null|Infinity/.test(x.text), x.text); if (x.code === 'INTERVAL_SPANS') spans++; });
        });
        // oil meter readings and blank rows only: what the periods add up to, and what is said to lie between them, is what the meter moved
        const mt = sheet(r, { meterOnly: true }); onSheet(mt, s, () => {
        const mv = mt.filter((x) => x.oil).map((x) => x.oil.m1_bbl), moved = mv.length ? mv[mv.length - 1] - mv[0] : 0, C = T.compute(mt, {}).rows, sum = Array.from(T.periods(C, SET)).reduce((a, p) => a + (p.cum.oil_stb || 0), 0), btw = Array.from(T.validate(C, {}, SET)).filter((x) => x.where === 'between').reduce((a, x) => a + x.vol[0], 0);
        assert.ok(sum <= moved + 1e-6, 'sheet ' + s + ': ' + sum + ' of ' + moved); near(assert, sum + btw, moved, 0.05, 'adds up'); if (btw > 0) tight++;
        });
      }
      assert.ok(more > 1500 && gaps > 5000 && spans > 1000 && tight > 800 && btws > 1500 && refused > 300, 'the sheets hold what they are made for: ' + [more, gaps, spans, tight, btws, refused]);
    } finally { old.dispose(); }
  } },
  { name: 'CU5 INTERVAL_SPANS says which: before the period, over a shut-in, counted already, typed interval', wp: WP, run(app, assert) {
    const T = app.win.WTS_testlog, sp = (rows, setup, per) => found(T, app, rows, setup, per).filter((x) => x.code === 'INTERVAL_SPANS'), by = (id) => F.CUM.cases.find((c) => c.id === id);
    // the choke is changed between two readings: 150 bbl in 2 h, half of it before P2
    const a = [M(0, 1000, EV('open')), M(1, 1050), M(2, null, EV('choke')), M(3, 1200)]; let f = sp(a); assert.deepStrictEqual(texts(f), ['The oil rate on row 4 is an average from 1.00 h (row 2), before P2 began at 2.00 h.']); assert.deepStrictEqual([f[0].why, f[0].rows, f[0].channels], ['period', [3], ['oil']]);
    let P = pers(T, app, a); near(assert, P[1].rates.oil_stbd, 1800, 1e-9, 'the rate stays'); near(assert, P[1].cum.oil_stb, 75, 1e-9, 'P2 takes its own hour'); near(assert, P[0].cum.oil_stb, 50, 1e-9, 'P1');
    // a well shut in between two readings: 50 bbl in 4 h
    const b = [M(0, 1000, EV('open')), M(1, 1050), M(2, null, EV('close')), M(3), M(4, null, EV('open')), M(5, 1100)]; f = sp(b); assert.deepStrictEqual(texts(f), ['The oil rate on row 6 is an average from 1.00 h (row 2) over the shut-in P2.']); assert.strictEqual(f[0].why, 'shutin');
    P = pers(T, app, b); near(assert, P[2].rates.oil_stbd, 300, 1e-9, 'average over the shut-in'); near(assert, P[2].cum.oil_stb, 12.5, 1e-9, 'one hour of it');
    // the last reading of the shut-in stands an hour before the well is opened: the shut-in lasts until then
    f = sp([M(0, 1000, EV('open')), M(1, 1050), M(2, 1050, EV('close')), M(3, 1050), M(4, null, EV('open')), M(5, 1100)]); assert.deepStrictEqual(texts(f), ['The oil rate on row 6 is an average from 3.00 h (row 4) over the shut-in P2.']);
    // counted already by a row of another kind; the typed interval
    assert.deepStrictEqual(texts(sp(by('twice-typed').rows)), ['The oil rate on row 3 is an average from 0.00 h (row 1); its time up to 1.00 h was counted already with row 2.']);
    assert.deepStrictEqual(texts(sp([M(0, 1000), Q(1, 1200), Q(2, 1200), M(3, 1150)])), ['The oil rate on row 4 is an average from 0.00 h (row 1); its time up to 2.00 h was counted already with rows 2, 3.']);
    f = sp(by('twice-bsw').rows); assert.deepStrictEqual(texts(f), ['The water rate on row 3 is an average from 0.00 h (row 1); its time up to 1.00 h was counted already with row 2.']); assert.strictEqual(f[0].why, 'counted');
    assert.deepStrictEqual(texts(sp(by('typed-interval').rows)), ['The oil rate on row 2 is worked out over the typed 60 min; the readings are 120 min apart (from row 1).']); assert.strictEqual(sp(by('typed-interval').rows)[0].why, 'interval');
    assert.deepStrictEqual(texts(sp(by('spans-start').rows, {}, by('spans-start').periods)), ['The oil rate on row 3 is an average from 0.00 h (row 1), before F1 began at 1.00 h.']);
    // water from BS&W hangs on the same reading: one line for both; so do two meters read together
    const c = a.map((x) => Object.assign({}, x, { bsw_pct: 10 })); assert.deepStrictEqual(texts(sp(c)), ['The oil and water rates on row 4 are averages from 1.00 h (row 2), before P2 began at 2.00 h.']);
    const d = a.map((x) => (x.oil ? Object.assign({}, x, { water: { mode: 'meter', m1_bbl: x.oil.m1_bbl / 10 } }) : x)); assert.strictEqual(sp(d).length, 1); assert.ok(/^The oil and water rates/.test(sp(d)[0].text));
    // more than one row
    const e = a.concat([M(4, null, EV('choke')), M(5, 1300)]); f = sp(e); assert.deepStrictEqual(texts(f), ['The oil rates on rows 4, 6 are averages that began before their period.']); assert.deepStrictEqual(f[0].rows, [3, 5]);
    // the longest that can stand there: 5,000 rows, names of 24 letters, two meters, wide numbers: every text is a whole sentence of at most 200 characters
    const wide = { setup: {}, fmt: { n: (v, dp) => (dp ? '123,456.78' : '123,456'), vol: (v, u) => '1,234,567.8 ' + u } }, two = (t, k, x) => Object.assign({ t, oil: k == null ? undefined : { mode: 'meter', m1_bbl: k }, water: k == null ? undefined : { mode: 'meter', m1_bbl: k / 2 } }, x), pad = []; for (let i = 0; i < 1000; i++) pad.push({ t: i });
    const id = (k) => 'Period with 24 letters ' + k, rate = (t, x) => Object.assign({ t, oil: { mode: 'rate', rate_stbd: 900 }, water: { mode: 'rate', rate_bwpd: 9 } }, x), seen = {};
    const change = pad.concat([two(1000, 10, { period: id(1) }), two(1001, 50), two(1002, null, { period: id(2) }), two(1003, 90)]), shutin = pad.concat([two(1000, 10, { period: id(1) }), two(1001, 50), two(1002, null, { period: id(2), event: { type: 'close' } }), two(1003, null, { period: id(3), event: { type: 'open' } }), two(1004, 90)]);
    const mixed = [two(0, 10)]; for (let i = 1; i < 4990; i++) mixed.push(i % 4 ? rate(i) : { t: i }); mixed.push(two(4990, 9000)); const often = []; for (let i = 0; i < 4990; i++) often.push(i % 9 === 0 ? two(i, i) : i % 9 < 4 ? rate(i) : { t: i }); const typed = []; for (let i = 0; i < 4990; i++) typed.push(i % 7 ? { t: i } : { t: i, oil: { mode: 'meter', m1_bbl: i, interval_min: 5 }, water: { mode: 'meter', m1_bbl: i, interval_min: 5 } });
    const pers3 = []; for (let i = 0; i < 4990; i++) pers3.push(Object.assign(i % 5 === 1 ? Object.assign(rate(i), { gas: { mode: 'rate', rate_mscfd: 9 } }) : { t: i }, { period: id(Math.floor(i / 900)) }));
    [change, shutin, mixed, often, typed, pers3, pers3.slice(0, 900).map((x) => Object.assign({}, x)).concat([{ t: 5000, period: id(8) }])].forEach((rows) => { const g = plain(T.validate(app.toWin(rows), {}, wide)).filter(isNew); assert.ok(g.length); g.forEach((x) => { seen[x.where || x.why] = Math.max(seen[x.where || x.why] || 0, x.text.length); assert.ok(x.text.length <= 200 && /\.$/.test(x.text), x.text.length + ' ' + x.text); }); });
    assert.deepStrictEqual(Object.keys(seen).sort(), ['between', 'counted', 'inside', 'interval', 'period', 'shutin'], JSON.stringify(seen));
    // times that start again with the second day: RANGE speaks; the shut-in of the first day is not laid over the rates of the second
    f = found(T, app, [M(0, 1000, EV('open')), M(1, 1050), M(2, null, EV('close')), M(6), M(0, null, EV('open')), M(3, 1100), M(3.5), M(4, 1150)]); assert.deepStrictEqual(f, []);
    assert.deepStrictEqual(found(T, app, [M(0, 1000, EV('open')), M(1, 1050), M(2, null, EV('close')), M(6), M(2, null, EV('open')), M(3, 1100), M(4, 1150)]), [], 'nor is anything said about the time from 1.00 h to the second 2.00 h');
    // left alone: a reading on the row that opens a period, times typed to 0.01 h, a meter that stood still, a spot test
    assert.deepStrictEqual(sp([M(0, 1000, EV('open')), M(1, 1050), M(2, 1100, EV('choke')), M(3, 1150)]), []);
    assert.deepStrictEqual(sp([M(0.33, 1000), { t: 0.67, oil: { mode: 'meter', m1_bbl: 1010, interval_min: 20 } }]), []); assert.strictEqual(sp([M(0.33, 1000), { t: 0.67, oil: { mode: 'meter', m1_bbl: 1010, interval_min: 22 } }]).length, 1);
    assert.deepStrictEqual(sp([M(0, 1000, EV('open')), M(1, 1050), M(2, null, EV('close')), M(3), M(4, null, EV('open')), M(5, 1050)]), []); assert.deepStrictEqual(sp(by('spot').rows), []);
  } },
  { name: 'CU6 what the meter moved between two periods is said, and makes up the whole movement', wp: WP, run(app, assert) {
    const T = app.win.WTS_testlog, gap = (rows, setup) => found(T, app, rows, setup).filter((x) => x.where === 'between'), sum = (rows) => pers(T, app, rows).reduce((s, p) => s + (p.cum.oil_stb || 0), 0);
    // readings on every row: the hour before the choke change is in no period, as in 6.1
    const a = [M(0, 1000, EV('open')), M(1, 1050), M(2, 1100, EV('choke')), M(3, 1150)]; let f = gap(a);
    assert.deepStrictEqual(texts(f), ['Oil metered between row 2 (P1) and the start of P2 (row 3), 50.0 STB in 1.00 h, is in no period\'s cumulative.']); assert.deepStrictEqual([f[0].code, f[0].severity, f[0].rows, f[0].hours], ['CUM_GAP', 'info', [1, 2], 1]); near(assert, f[0].vol[0], 50, 1e-9, 'volume'); near(assert, sum(a) + f[0].vol[0], 150, 1e-9, 'adds up');
    // the last reading before the period ends, the first after the next one began: 150 bbl in 2 h, half of it to P2
    const b = [M(0, 1000, EV('open')), M(1, 1050), M(1.5), M(2, null, EV('choke')), M(3, 1200)], all = found(T, app, b); assert.deepStrictEqual(texts(all, 'CUM_GAP'), ['Oil cumulative of P1 leaves out 0.50 h without a rate (row 3).', 'Oil metered between row 2 (P1) and the start of P2 (row 4), about 75.0 STB in 1.00 h, is in no period\'s cumulative.']); near(assert, sum(b) + gap(b)[0].vol[0], 200, 1e-9, 'adds up');
    // a typed rate took the first of the two hours: only the second one lies between, and the statement starts at that row
    const t = [M(0, 1000, EV('open')), M(1, 1050), Q(2, 1200), M(3, 1200, EV('choke')), M(4, 1250)]; assert.deepStrictEqual(texts(gap(t)), ['Oil metered between row 3 (P1) and the start of P2 (row 4), about 75.0 STB in 1.00 h, is in no period\'s cumulative.']); near(assert, sum(t), 150, 1e-9, '50 + 50 by the typed rate + 50');
    assert.deepStrictEqual(gap([M(0, 1000, EV('open')), M(1, 1050), Q(2, 1200), M(3, null, EV('choke')), Q(4, 1200), M(5, 1250)]).map((x) => [x.rows.join(), Math.round(x.hours * 1e6) / 1e6, Math.round(x.vol[0] * 1e6) / 1e6]), [['2,3', 1, 50]], 'the hour before P2 is not lost behind a typed rate inside P2');
    // factors of the meter run through; water from its BS&W and a water meter stand in the same line
    const s = { oil: { mf: 1.01, shrink: 0.9 } }, c = a.map((x) => Object.assign({}, x, { bsw_pct: 2 })); assert.deepStrictEqual(texts(gap(c, s)), ['Oil and water metered between row 2 (P1) and the start of P2 (row 3), 44.5 STB and 1.0 bbl in 1.00 h, are in no period\'s cumulative.']);      // 50 × 1.01 × 0.98 × 0.9 = 44.541; 50 × 1.01 × 0.02 = 1.01
    // three changes; an end of flow (the row that shuts the well in); a meter that stood still during the shut-in is not mentioned
    const d = a.concat([M(4, 1200, EV('choke')), M(5, 1250), M(6, 1300, EV('close')), M(7, 1300), M(8, 1300, EV('open')), M(9, 1350)]); f = gap(d); assert.deepStrictEqual(texts(f), ['Oil metered between periods, 150.0 STB in 3.00 h, is in no period\'s cumulative: rows 2 to 3, 4 to 5, 6 to 7.']); near(assert, sum(d) + f[0].vol[0], 350, 1e-9, 'adds up');
    // typed rates move no meter; a typed opening reading is not joined to the row before
    assert.deepStrictEqual(gap([Q(0, 1200, EV('open')), Q(1, 1200), Q(2, 1200, EV('choke')), Q(3, 1200)]), []); assert.deepStrictEqual(gap([M(0, 1000, EV('open')), M(1, 1050), { t: 2, event: { type: 'choke' }, oil: { mode: 'meter', m0_bbl: 10, m1_bbl: 20, interval_min: 10 } }]), []);
    // the row list of the report model is short however long the gap is
    const q = []; for (let i = 0; i < 300; i++) q.push(Q(i, i % 3 === 0 ? 1000 : null)); const cell = plain(T.reportModel(app.toWin({ rows: q, setup: {} }))).sections.find((x) => x.type === 'quality').items[0].rows.find((x) => x[0] === 'CUM_GAP'); assert.ok(cell[2].length < 80 && /^2, 3, 5, 6, .* and \d+ more$/.test(cell[2]), cell[2]);
    // explicit periods that share a row lose nothing
    assert.deepStrictEqual(found(T, app, [M(0, 1000), M(1, 1050), M(2, 1100), M(3, 1150)], {}, [{ id: 'A', kind: 'flow', t0: 0, t1: 2 }, { id: 'B', kind: 'flow', t0: 2, t1: 3 }]), []);
    assert.deepStrictEqual(found(T, app, [M(0, 1000), M(1, 1050), M(2), M(3, 1150)], {}, [{ id: 'B', kind: 'flow', t0: 2, t1: 3 }, { id: 'A', kind: 'flow', t0: 0, t1: 3 }]).map((x) => x.code + ' ' + (x.why || x.where)), ['INTERVAL_SPANS period'], 'counted in A: not between');
  } },
  { name: 'CU7 clean-up advisory: the load fluid recovered counts the hours between the water readings', wp: WP, run(app, assert) {
    const T = app.win.WTS_testlog, load = (rows, crit) => plain(T.cleanup(app.toWin(rows), app.toWin(Object.assign({ loadRecovered_pct_min: 45, load_bbl: 100 }, crit)))).items[0], W = (t, m1) => Object.assign({ t }, m1 == null ? {} : { water: { mode: 'meter', m1_bbl: m1 } });
    let x = load([W(0, 0), W(0.5), W(1, 50)]); near(assert, x.value, 50, 1e-9, '50 bbl of 100 (6.1: 25)'); assert.strictEqual(x.pass, true);
    // over a choke change and a shut-in the whole sheet is added up: all that the meter moved
    x = load([W(0, 0), W(1, 10), Object.assign(W(2), EV('choke')), W(3, 30), Object.assign(W(4), EV('close')), W(5), Object.assign(W(6), EV('open')), W(7, 40)]); near(assert, x.value, 40, 1e-9, '40 bbl'); assert.strictEqual(x.pass, false);
    // water from the BS&W of the liquid meter, a blank row between: 100 bbl × 20 %
    x = load([M(0, 1000), M(1), M(2, 1100, { bsw_pct: 20 })]); near(assert, x.value, 20, 1e-9, '20 bbl');
    assert.strictEqual(load([W(0), W(1)]).value, null, 'no water read');
  } },
  { name: 'CU8 the page: cumulative, findings in Metric and with the decimal comma, Notes; nothing new is stored and 6.1 opens the sheet', wp: WP, run(app, assert, ctx) {
    const W = app.win, stored = () => W.localStorage.getItem('wts_testlog_rows'), open = (a) => { a.click(a.find('.nav-btn[data-p="testlog"]')); a.flush(50); };
    open(app); app.select('tl_gasmode', 'rate'); app.flush(10);
    const cols = Array.from(W.WTS_testlog_page.cols()).map((c) => c.k), line = (o) => cols.map((k) => (o[k] == null ? '' : o[k])).join('\t');
    const S = [{ t: 0, 'event.type': 'open', whp_psig: 900, 'oil.m1_bbl': 1000 }, { t: 0.5, whp_psig: 901 }, { t: 1, whp_psig: 902, 'oil.m1_bbl': 1050, 'gas.rate_mscfd': 2400 }, { t: 1.5, whp_psig: 903 }, { t: 2, whp_psig: 904, 'oil.m1_bbl': 1100, 'gas.rate_mscfd': 2400 }, { t: 3, 'event.type': 'choke', whp_psig: 905 }, { t: 4, whp_psig: 906, 'oil.m1_bbl': 1200 }];
    app.input('tl_paste', S.map(line).join('\n')); app.click('tl_paste_go'); app.flush(20);
    const cell = (r, c) => app.findAll('#tl_ptable tbody tr')[r].children[c].textContent, find = () => app.findAll('#tl_ftable tbody tr').map((x) => x.textContent).filter((x) => TWO.some((k) => x.indexOf(k) !== -1));
    assert.deepStrictEqual([cell(0, 8), cell(1, 8)], ['100.0', '50.0'], 'cumulative oil of P1 (6.1: 50.0) and P2'); let f = find(); assert.strictEqual(f.length, 3, f.join(' | '));
    assert.ok(/^ⓘ CUM_GAP2, 4Gas cumulative of P1 leaves out 1\.00 h without a rate \(rows 2, 4\)\.$/.test(f[0]), f[0]); assert.ok(/about 50\.0 STB in 1\.00 h/.test(f[1]), f[1]); assert.ok(/^ⓘ INTERVAL_SPANS7The oil rate on row 7 is an average from 2\.00 h \(row 5\), before P2 began at 3\.00 h\.$/.test(f[2]), f[2]);
    assert.strictEqual(W.WTS_calcRegistry.testlog.status().state, 'result', 'information is no warning');
    const notes = app.el('tl_res').textContent; assert.ok(/no hour is counted twice/.test(notes) && !/A rate on a row applies from the previous row/.test(notes), 'the Notes say the rule in force');
    // Metric and the decimal comma: 50 STB = 7.95 m³
    const before = stored(); W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); W.calcTestLog(); app.flush(20); f = find(); assert.ok(/about 7,9 m³ in 1,00 h/.test(f[1]), f[1]); assert.ok(!f.some((x) => /STB|bbl|\d\.\d/.test(x)), f.join(' | '));
    const rep = () => Array.from(W.WTS_report.sections(app.toWin({ type: 'quality' }))).reduce((a, x) => a.concat(Array.from(x.items).map((y) => y.text)), []).filter((x) => TWO.some((k) => x.indexOf(k) === 0)); let q = rep(); assert.strictEqual(q.length, 3); assert.ok(/about 7,9 m³ in 1,00 h/.test(q[1]) && !q.some((x) => /STB|bbl|\d\.\d/.test(x)), 'the job report says it as the page does: ' + q.join(' | '));
    W.WTS_units.setSystem('imperial'); W.WTS_a11y.decimalComma(false); W.calcTestLog(); app.flush(20); assert.strictEqual(stored(), before, 'the stored sheet is as it was'); assert.ok(!/span|cls|from/.test(before), 'no new field in it');
    q = rep(); assert.ok(/about 50\.0 STB in 1\.00 h/.test(q[1]), q[1]);
    // off the page the engine reads the same store and says the same
    const off = plain(W.WTS_testlog.validate()).filter(isNew); assert.deepStrictEqual(off.map((x) => x.text), plain(W.WTS_state.testlog.findings).filter(isNew).map((x) => x.text)); assert.ok(/50\.0 STB/.test(off[1].text));
    // the frozen 6.1 page opens the same storage: its own numbers, no error
    const old = ctx.loadApp(Object.assign({ fromSources: true, storage: ctx.createStorage({ wts_testlog_rows: before, wts_page_testlog: W.localStorage.getItem('wts_page_testlog') }) }, frozen()));
    try { open(old); assert.strictEqual(old.findAll('#tl_ptable tbody tr')[0].children[8].textContent, '50.0', '6.1 shows what it showed'); assert.strictEqual(old.errors.length, 0); } finally { old.dispose(); }
    assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
  } },
  { name: 'CU9 sand check: the atmosphere of the sheet (its own, else the site) goes to the Erosional Velocity engine; without a setting nothing changes', wp: WP, run(app, assert) {
    const W = app.win, T = W.WTS_testlog, real = W.WTS_pipeErosion_compute, S = F.PATM, seen = [];
    // the row of TE8: 1,000 + 200 bbl/d, 1,500 Mscf/d (1,250 scf/bbl), 150 psig, 100 °F, 3.068 in; RP 14E velocity by hand at P psia
    const row = { t: 1, dsc_psig: 150, dsc_F: 100, oil: { mode: 'rate', rate_stbd: 1000 }, water: { mode: 'rate', rate_bwpd: 200 }, gas: { mode: 'rate', rate_mscfd: 1500 }, sand_pptb: 10 }, vm = (P) => 1.2 * (9.35 + 0.9 * 1250 * 559.67 / (21.25 * P)) / (Math.PI / 4 * 3.068 * 3.068);
    const run = (setup) => T.compute(app.toWin([row]), app.toWin(Object.assign({ gas: { sg: 0.7 }, sand: { id_in: 3.068 } }, setup))).rows[0].erosion;
    const base = plain(run({})); assert.ok(base.ok && !(S.key in base.input), 'no setting: the input of 6.1'); near(assert, base.Vm, vm(150 + S.erosionDefault), 1e-9, 'at 14.696 psia');
    assert.deepStrictEqual(plain(run({ patm_psia: S.erosionDefault })), base, '14.696 typed on the sheet is the same');
    const knows = !real(app.toWin(Object.assign({}, base.input, { [S.key]: 29.92 }))).ok;      // 10.0 of the host is in: the real engine; else a stand-in, gauge pressure counted from patm
    try {
      W.WTS_pipeErosion_compute = (i) => { seen.push(plain(i)); return real(knows ? i : app.toWin(Object.assign({}, plain(i), { p: i.p + (i[S.key] == null ? 0 : i[S.key] - S.erosionDefault) }))); };
      let e = run({ patm_psia: S.site }); assert.strictEqual(seen.pop()[S.key], S.site, 'typed on the sheet'); near(assert, e.Vm, vm(150 + S.site), 1e-9, 'velocity at 12.2 psia'); assert.ok(e.Vm / base.Vm > 1.01 && e.E_mm_y > base.E_mm_y, 'faster, more erosion');
      W.WTS_baseConditions.patm.set(S.site); run({}); assert.strictEqual(seen.pop()[S.key], S.site, 'the site setting'); run({ patm_psia: 13 }); assert.strictEqual(seen.pop()[S.key], 13, 'the sheet goes before the site');
      e = run({ patm_psia: S.erosionDefault }); assert.ok(!(S.key in seen.pop())); assert.strictEqual(e.Vm, base.Vm);
    } finally { W.WTS_pipeErosion_compute = real; W.WTS_baseConditions.patm.set(null); }
    assert.deepStrictEqual(plain(run({})), base, 'the setting cleared: as before');
  } },
  { name: 'CU10 the open sheet follows a change of the site pressure: orifice gas and a captured sheet; its own pressure goes before the site; no rows, no error', wp: WP, run(app, assert) {
    const W = app.win, site = (v) => { W.WTS_baseConditions.patm.set(v); app.flush(10); }, gas = () => W.WTS_state.testlog.periods[0].rates.gas_mscfd, snap = () => (JSON.parse(W.localStorage.getItem('wts_report_snapshots') || '{}')).testlog;
    const box = () => app.findAll('#tl_res .rrow').filter((r) => r.querySelector('.rl').textContent === 'Gas rate')[0].querySelector('.rv').textContent;
    app.hook.nav('testlog'); app.flush(50); site(12.2); site(null);      // an empty sheet
    const rows = [0, 1].map((t) => ({ t, gas: { mode: 'orifice', D_in: 4.026, d_in: 2, hw_inH2O: 50, ps_psig: 10, tf_F: 80, sg: 0.65 } })); W.WTS_testlog_store.save(app.toWin(rows)); app.hook.nav('home'); app.hook.nav('testlog'); app.flush(50);
    const q0 = gas(), b0 = box(); near(assert, q0, 845.9064, 1e-3, 'at 14.696 psia');
    site(12.2); near(assert, gas(), 799.7198, 1e-3, 'at 12.2 psia, no press on the page'); assert.strictEqual(box(), '799.7 Mscf/d'); assert.strictEqual(app.find('#tl_grid tr[data-r="1"] .tl-c[data-c="gas"]').textContent, '799.7', 'the grid'); assert.strictEqual(snap(), undefined, 'a sheet that was not captured is not captured now');
    W.WTS_snapshotNow(); assert.ok(/799\.7/.test(JSON.stringify(snap().results))); site(null); assert.strictEqual(gas(), q0); assert.strictEqual(box(), b0); assert.ok(/845\.9/.test(JSON.stringify(snap().results)) && !/799\.7/.test(JSON.stringify(snap().results)), 'the captured sheet says what the page says');
    app.input('tl_patm', '13'); W.calcTestLog(); const q13 = gas(); assert.ok(q13 < q0); site(12.2); assert.strictEqual(gas(), q13, 'typed on the sheet'); site(null);
    app.hook.nav('home'); app.flush(10); site(12.2); app.hook.nav('testlog'); app.flush(50); assert.strictEqual(gas(), q13); site(null); assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
  } },
  { name: 'CU11 sand check with an atmosphere outside 4 to 16 psia: the page says that and why it was not worked out, also in Metric; back in range the rows return', wp: WP, run(app, assert) {
    const W = app.win, real = W.WTS_pipeErosion_compute, text = () => String(app.el('tl_res').textContent), ero = () => app.findAll('#tl_res .rrow').filter((r) => /erosion/i.test(r.querySelector('.rl').textContent)).length;
    // the real engine once it knows patm (10.0); before that a stand-in with its refusal
    const probe = real(app.toWin({ svc: 'cont', sol: 'sand', p: 10, t: 100, ql: 3000, glr: 1000, sl: 0.85, sg: 0.65, z: 0.9, id: 4, sand: 1, dp: 250, rd: 1.5, patm: 29.92 }));
    if (probe.ok) W.WTS_pipeErosion_compute = (i) => (i.patm != null && !(i.patm >= 4 && i.patm <= 16) ? app.toWin({ ok: false, errors: ['Atmospheric pressure must be between 4 and 16 psia (or blank).'] }) : real(i));
    try {
      app.hook.nav('testlog'); app.flush(50); W.WTS_testlog_store.save(app.toWin([0, 1, 2, 3].map((t) => ({ t, sep_psig: 10, sep_F: 100, oil: { mode: 'rate', rate_stbd: 3000 }, gas: { mode: 'rate', rate_mscfd: 3000 }, sand_lbd: 5 })))); app.input('tl_sand_id', '4'); W.calcTestLog();
      assert.strictEqual(ero(), 2); assert.ok(/⚠ Sand erosion above 0\.1 mm\/y/.test(text()) && !/not worked out/.test(text()));
      app.input('tl_patm', '29.92'); W.calcTestLog(); assert.strictEqual(ero(), 0);
      const say = '⚠ Sand erosion not worked out on 4 of 4 rows of P1: the atmospheric pressure of the sheet, 29.92 psia, must be between 4.00 psia and 16.00 psia.'; assert.ok(text().indexOf(say) !== -1, text().slice(0, 900));
      W.WTS_units.setSystem('metric'); app.flush(20); assert.ok(/Sand erosion not worked out on 4 of 4 rows of P1: the atmospheric pressure of the sheet, 206\.\d+ kPa[^,]*, must be between 27\.\d+ kPa[^,]* and 110\.\d+ kPa/.test(text()), text().slice(0, 900)); W.WTS_units.setSystem('imperial'); app.flush(20);
      app.input('tl_patm', '14.696'); W.calcTestLog(); assert.strictEqual(ero(), 2); assert.ok(!/not worked out/.test(text()));
      // another refusal of the engine is said in its own words
      W.WTS_pipeErosion_compute = () => app.toWin({ ok: false, errors: ['Pressure below full vacuum.'] }); W.calcTestLog(); assert.ok(/not worked out on 4 of 4 rows of P1: Pressure below full vacuum\.(?!\.)/.test(text()));
      app.input('tl_sand_id', ''); W.calcTestLog(); assert.ok(!/not worked out/.test(text()), 'no flowline ID: no check, nothing to say');
    } finally { W.WTS_pipeErosion_compute = real; }
    assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
  } },
];
