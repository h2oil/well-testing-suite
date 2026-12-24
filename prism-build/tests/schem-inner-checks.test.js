// A string inside the tubing: fit, volumes, statistics and checks (docs/WELL-SCHEMATIC-PLAN.md sections 19.3 to 19.5; base models tests/_schem-inner.js,
// contract tests/_schem-shapes.js key INNER). Volumes are written as terms: cap(d) = capacity(d) in bbl/ft × length; the drifts are rows of the pipe
// table. No expected number is read back from the engine.
//
//   INC1  the fit table of 19.4 on the pipe body, below the tubing the casing, the seat exception (0.02 in), the texts
//   INC2  "passes" is never said while a bore on the way is unknown; the worst row of the string and the order of the verdicts
//   INC3  each new check with its text, severity and place, and its silence in the opposite case; the hang-off cases; every fix clears its check
//   INC4  a wireline-retrievable valve, the annular valve, every symbol that has to close, a job string, a barrier mark, states
//   INC5  no dual check and an unchanged casing annulus on the dual well
//   INC6  innerOf: the frozen shape and key order; volumes and areas by hand on IN1, IN6 and IN10; in + ann + above + below + metal = tubing bore; no size
//   INC7  capTbg, capAnn, the packer list and the rows left out equal to the well without the string; the optional keys only where they belong
//   INC8  INNER_ASK and its fix; no fix when it cannot be made
//   INC9  a no-go nipple with a seal bore and no ID (release 6.1): its bore is not known, what lands in it uses the seal bore, what is wider than that does not pass
'use strict';

const B = require('./_schem-inner-base.js');
const I = require('./_schem-inner.js');
const FX = require('./_schem-shapes.js');
const { plain, canon, freeze } = require('./_schem-env.js');

const X = FX.INNER, L1 = FX.L1, WP = 'WSB-INNER', T = I.TBG, V = 's100';
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const INNER = FX.CODES.checks.filter((c) => /^INNER_/.test(c));
const of = (S, M, code) => plain(S.checks(M)).filter((c) => (code ? c.code === code : INNER.includes(c.code)));
const keys = (S, M) => of(S, M).map((c) => c.sev + ' ' + c.key).sort();
const set = (M, rowId, patch) => { Object.assign(I.rowOf(M, rowId), patch); return M; };
// a row of the tubing of A-1 replaced by another kind (same length)
const swap = (E, M, rowId, kind, patch) => { const r = I.rowOf(M, rowId); r.kind = kind; r.name = E.L.entry(kind).name; return set(M, rowId, patch || {}); };

module.exports = [
  {
    name: 'INC1 the fit of a string run through the tubing: partial, passes, too wide, close, the casing below the tubing, what lands in a nipple; texts',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = () => I.models(E), D = E.L.pipeSpec(3.5, 9.3, 'tubing').drift_in;
      assert.strictEqual(D, 2.867, 'the drift of the pipe table');
      const f = (M, id) => plain(S.fitAt(M, id));
      // the table of 19.4: the pipe body, r102
      let x = f(MS().IN1, 'r102');
      assert.deepStrictEqual([x.verdict, x.words, x.unknown, x.host], ['partial', 'not fully checked', ['r15'], T]); near(assert, x.clearDrift_in, D - 1.9, 1e-12, 'against the drift');
      assert.strictEqual(x.text, 'Tubing (Velocity string, row 2) against Tubing: OD 1.9 in, tightest known bore 2.867 in; not checked through 1 tool without a bore: Subsurface valve (tubing-retrievable) (row 2).');
      assert.strictEqual(x.aboveShoe_ft, null, 'in the tubing no shoe is below it'); assert.deepStrictEqual([x.casing.sid, x.pass.sid], [T, T]);
      x = f(set(MS().IN1, 'r15', { id_in: 2.75 }), 'r102'); assert.strictEqual(x.verdict, 'passes'); near(assert, x.clearId_in, 2.75 - 1.9, 1e-12, 'clearance');
      assert.strictEqual(x.text, 'Tubing (Velocity string, row 2) passes Tubing: OD 1.9 in, tightest bore 2.75 in (Subsurface valve (tubing-retrievable), row 2); 0.85 in clearance (screening; body OD only).');
      x = f(MS().IN3, 'r102'); assert.strictEqual(x.verdict, 'tooWide'); near(assert, x.clearId_in, 1.8 - 1.9, 1e-12, 'too wide by 0.1 in');
      assert.strictEqual(x.text, 'Tubing (Velocity string, row 2) does not pass Subsurface valve (tubing-retrievable) (Tubing, row 2): OD 1.9 in against 1.8 in. Coupling ODs are not checked (screening).');
      // the limits of the verdicts: OD at the bore, less than 0.125 in, 0.125 in
      [[1.9, 'tooWide'], [1.901, 'close'], [2.024, 'close'], [2.025, 'passes']].forEach(([id, v]) => assert.strictEqual(f(set(MS().IN1, 'r15', { id_in: id }), 'r102').verdict, v, 'bore ' + id));
      // the seal bore counts when it is the smaller one; a host pipe without a drift in the table is at best close
      assert.strictEqual(f(set(MS().IN1, 'r15', { id_in: 2.75, sealBore_in: 1.8 }), 'r102').verdict, 'tooWide');
      const nd = set(MS().IN1, 'r15', { id_in: 2.75 }); I.string(nd, T).rows[0].wt_ppf = 9.9; assert.strictEqual(f(nd, 'r102').verdict, 'close'); assert.ok(/no drift in the pipe table/.test(f(nd, 'r102').text));
      // it is run from the top of the tubing: what is above the hang-off counts, what is below the row does not
      x = f(set(set(MS().IN1, 'r15', { id_in: 2.75 }), 'r17', { id_in: 1 }), 'r102'); assert.strictEqual(x.verdict, 'passes', 'the sleeve at 7440 is below the string');
      // below the end of the tubing the casing: with every tubing bore known the packer meets the 9-5/8" casing (drift 8.525) — the tubing stays the tighter one
      const six = MS().IN6; ['r15', 'r17', 'r19', 'r21', 'r23'].forEach((id) => set(six, id, { id_in: 2.75 }));
      x = f(set(six, 'r103', { od_in: 2.5 }), 'r103'); assert.deepStrictEqual([x.verdict, x.host, x.casing.sid], ['passes', null, 's5']); near(assert, x.aboveShoe_ft, 8000 - 7636, 1e-9, 'above the shoe'); near(assert, x.clearId_in, 2.75 - 2.5, 1e-12, 'the tubing on the way');
      assert.strictEqual(f(set(six, 'r103', { od_in: 5 }), 'r103').verdict, 'tooWide', 'wider than the tubing: it cannot get there');
      // the seat: a seal in a nipple of its own bore lands; up to 0.02 in larger; more is too wide; an unknown bore is not passed over; the rows above still count
      const e8 = () => MS().IN8;
      x = f(e8(), 'r101'); assert.strictEqual(x.verdict, 'passes'); assert.strictEqual(x.text, 'Seal assembly (Velocity string, row 1) lands in LN1 of Tubing: OD 2.31 in, its bore 2.31 in (screening; body OD only).');
      assert.strictEqual(f(set(e8(), 'r101', { od_in: 2.33 }), 'r101').verdict, 'passes', '0.02 in larger'); x = f(set(e8(), 'r101', { od_in: 2.34 }), 'r101'); assert.strictEqual(x.verdict, 'tooWide'); assert.ok(/does not pass Landing nipple \(Tubing, row 8\): OD 2\.34 in against 2\.31 in/.test(x.text), x.text);
      const nb = e8(); delete I.rowOf(nb, 'r21').sealBore_in; x = f(nb, 'r101'); assert.deepStrictEqual([x.verdict, x.unknown], ['partial', ['r21']]);
      assert.strictEqual(f(set(e8(), 'r15', { id_in: 2.2 }), 'r101').verdict, 'tooWide', 'the valve above it is narrower');
      assert.strictEqual(f(e8(), 'r102').pass.id_in, 2.31, 'the pipe below the seal goes through the nipple');
      // a packer with a setting range: against the bore it sets in
      x = f(set(MS().IN1, 'r101', { od_in: 2.5, opts: { setMin_in: 2.3, setMax_in: 2.6 } }), 'r101'); assert.strictEqual(x.verdict, 'outsideRange'); assert.strictEqual(x.setId_in, 2.992);
      // keys: the shape of fitAt, and the two more only here
      assert.deepStrictEqual(Object.keys(S.fitAt(MS().IN1, 'r102')), L1.fitAt.concat(L1.fitAtOptional)); assert.deepStrictEqual(Object.keys(S.fitAt(MS().IN1, 'r19')), L1.fitAt); assert.deepStrictEqual(plain(S.VERDICTS), L1.verdicts);
    },
  },
  {
    name: 'INC2 "passes" is never said with an unknown bore on the way; the string takes its worst row',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E);
      Object.keys(MS).filter((k) => k !== 'SZ1').forEach((k) => {
        const M = MS[k], s = I.string(M, V), rows = s.rows.map((r) => plain(S.fitAt(M, r.id)));
        rows.forEach((x) => { if (x.unknown.length) assert.ok(x.verdict !== 'passes' && x.verdict !== 'close', k + ' ' + x.rowId + ': ' + x.verdict); assert.ok(x.text.length <= 290); });
        const RANK = ['tooWide', 'outsideRange', 'close', 'partial', 'noSize', 'passes'], w = rows.map((x) => x.verdict).sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0], i = plain(S.innerOf(M, V));
        assert.strictEqual(i.fit.verdict, w, k + ': the worst row'); assert.strictEqual(rows.filter((x) => x.rowId === i.fit.rowId)[0].verdict, w);
        assert.deepStrictEqual(i.fit.noOd, s.rows.filter((r) => r.od_in == null).map((r) => r.id), k + ': rows without an OD');
      });
      // IN1 by hand: the pipe is not fully checked (the valve has no bore), its tools have no OD; the clearance is that of the pipe
      const f = plain(S.innerOf(MS.IN1, V)).fit; assert.deepStrictEqual([f.verdict, f.rowId, f.od_in, f.lim_in, f.hostRowId, f.unknown, f.noOd], ['partial', 'r102', 1.9, 2.867, 'r14', ['r15'], ['r101', 'r103', 'r105']]); near(assert, f.clear_in, 0.967, 1e-12, 'clearance');
      const all = I.models(E).IN1; set(all, 'r15', { id_in: 2.75 }); assert.strictEqual(S.innerOf(all, V).fit.verdict, 'noSize', 'its own tools have no OD'); ['r101', 'r103', 'r105'].forEach((id) => set(all, id, { od_in: 2 })); assert.strictEqual(S.innerOf(all, V).fit.verdict, 'passes');
      near(assert, S.innerOf(all, V).fit.clear_in, 2.75 - 2, 1e-12, 'of equal verdicts the smallest clearance'); set(all, 'r103', { od_in: 2.7 }); assert.deepStrictEqual([S.innerOf(all, V).fit.verdict, S.innerOf(all, V).fit.rowId], ['close', 'r103']);
      // below the tubing a casing without a bore: not passed over either
      const six = I.models(E).IN6; ['r15', 'r17', 'r19', 'r21', 'r23'].forEach((id) => set(six, id, { id_in: 2.75 })); const c = I.string(six, 's5'); delete c.rows[0].id_in; delete c.rows[0].wt_ppf; c.pipe.id_in = null; c.pipe.wt_ppf = null;
      assert.strictEqual(S.fitAt(six, 'r104').verdict, 'partial', S.fitAt(six, 'r104').text);
    },
  },
  {
    name: 'INC3 the checks of a string inside the tubing: exactly the ones by hand on every base model, their texts and places, silence in the opposite case',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E);
      const want = { IN1: ['note INNER_END:s100'], IN2: ['note INNER_END:s100', 'warn INNER_VALVE:s100:r15'], IN3: ['error INNER_FIT:r102', 'error INNER_FIT:r104', 'note INNER_END:s100'], IN4: ['note INNER_END:s100'],
        IN5: ['note INNER_VALVE:s100:r15'], IN6: ['note INNER_BEHIND:s100:r17', 'note INNER_END:s100'], IN7: ['note INNER_END:s100'], IN8: ['note INNER_END:s100'], IN9: ['error INNER_BLOCKED:s100:r120', 'note INNER_END:s100'],
        IN10: ['note INNER_END:s100'], SZ1: ['note INNER_ASK:s100:s13'] };
      Object.keys(want).forEach((k) => {
        const M = freeze(MS[k]), before = canon(M), list = of(S, M); assert.deepStrictEqual(keys(S, M), want[k].slice().sort(), k);
        list.forEach((c) => { assert.ok(c.text.length <= 290 && !/undefined|NaN|null/.test(c.text), c.text); assert.ok(c.sev === L1.sev[c.code] || X.sevOther[c.code] === c.sev, k + ' ' + c.key + ': severity'); assert.deepStrictEqual(Object.keys(c).filter((q) => q !== 'fixes'), L1.check); });
        assert.ok(!S.checks(M).some((c) => c.sev !== 'note' && !/^INNER_/.test(c.code)), k + ': nothing else is open — ' + S.checks(M).filter((c) => c.sev !== 'note').map((c) => c.key)); assert.strictEqual(canon(M), before);
      });
      const t = (M, code) => { const a = of(S, M, code); assert.strictEqual(a.length, 1, code + ': one (' + a.map((c) => c.key) + ')'); return a[0]; };
      assert.strictEqual(t(MS.IN1, 'INNER_END').text, 'Velocity string ends 2,850.00 ft above the top perforation, inside Tubing. Below it the flow is through larger bores, where liquid can still collect: see the loading check in Well Performance.');
      assert.strictEqual(t(MS.IN6, 'INNER_END').text, 'Velocity string ends 50.00 ft below Tubing: from there it stands in Production casing. It ends 2,200.00 ft above the top perforation.');
      let c = t(MS.IN2, 'INNER_VALVE'); assert.deepStrictEqual([c.at.sid, c.at.rowId], [T, 'r15']);
      assert.strictEqual(c.text, 'Subsurface valve (tubing-retrievable) (Tubing, row 2) cannot close with Velocity string through it: it does not shut the well in downhole. Hang the string below it, or show the valve that takes over.');
      assert.strictEqual(t(MS.IN9, 'INNER_BLOCKED').text, 'Nipple plug (Tubing, row 4) closes the bore of Tubing at 5,000.00 ft: Velocity string cannot be run through it.');
      assert.strictEqual(t(MS.IN6, 'INNER_BEHIND').text, 'Behind Velocity string: Sliding sleeve (row 4). A sleeve cannot be shifted and a side-pocket valve cannot be pulled with the string in; what enters there goes into the space between the strings.');
      // INNER_END: no perforation and an end inside the tubing says nothing; a planned interval is no open one; an end below the top perforation
      let M = plain(MS.IN1); M.perfs = []; assert.deepStrictEqual(keys(S, M), []); M = plain(MS.IN1); M.perfs[0].status = 'planned'; assert.strictEqual(S.innerOf(M, V).toTopPerf_ft, null); M = plain(MS.IN6); M.perfs = []; assert.strictEqual(t(M, 'INNER_END').text, 'Velocity string ends 50.00 ft below Tubing: from there it stands in Production casing.');
      M = plain(MS.IN1); Object.assign(M.perfs[0], { top_ft: 6900, bot_ft: 6950 }); assert.ok(/^Velocity string ends 100\.00 ft below the top perforation, inside Tubing\./.test(t(M, 'INNER_END').text));
      // INNER_BEHIND: a warning with an open sleeve or a live valve; a packer below the hang-off closes the space
      assert.strictEqual(t(set(plain(MS.IN6), 'r17', { state: 'open' }), 'INNER_BEHIND').sev, 'warn'); assert.strictEqual(t(set(plain(MS.IN6), 'r17', { state: 'closed' }), 'INNER_BEHIND').sev, 'note');
      assert.strictEqual(t(swap(E, plain(MS.IN6), 'r17', 'spm', { state: 'live' }), 'INNER_BEHIND').sev, 'warn'); assert.strictEqual(t(swap(E, plain(MS.IN6), 'r17', 'spm', { state: 'dummy' }), 'INNER_BEHIND').sev, 'note'); assert.strictEqual(t(swap(E, plain(MS.IN6), 'r17', 'icv'), 'INNER_BEHIND').sev, 'note');
      M = plain(MS.IN1); I.string(M, V).rows[2] = Object.assign(I.string(M, V).rows[2], { kind: 'packer', name: 'Production packer' }); c = t(M, 'INNER_BEHIND'); assert.deepStrictEqual([c.key, c.sev, c.text], ['INNER_BEHIND:s100:r103', 'warn', 'Production packer (Velocity string, row 3) closes the space between Velocity string and Tubing.']);
      assert.deepStrictEqual(plain(S.innerOf(M, V).packers), ['r101', 'r103']);
      // INNER_HANG: no hang-off at a depth; a seal with nothing to land in; above, or below, the tubing; none for the wellhead, a hang-off item or a landed seal
      M = plain(MS.IN1); const s = I.string(M, V); s.rows.shift(); s.rows[0].len_ft += 6; assert.strictEqual(t(M, 'INNER_HANG').text, 'Velocity string starts at 330.00 ft without a hang-off: say what holds it.'); assert.strictEqual(S.innerOf(M, V).hang.how, 'none');
      M = plain(MS.IN8); I.rowOf(M, 'r21').kind = 'pup'; assert.strictEqual(t(M, 'INNER_HANG').text, 'Seal assembly (Velocity string, row 1) has no nipple or seal bore of Tubing at 7,570.00 ft to land in.');
      M = plain(MS.IN1); I.string(M, T).top_ft = 400; assert.ok(/^Velocity string starts at 330\.00 ft, above the top of Tubing at 400\.00 ft: say what holds it\.$/.test(t(M, 'INNER_HANG').text));
      M = plain(MS.IN1); I.string(M, V).top_ft = 7700; assert.ok(/^Velocity string starts at 7,700\.00 ft, below the end of Tubing at 7,600\.00 ft: it does not hang in it\.$/.test(t(M, 'INNER_HANG').text)); assert.strictEqual(S.innerOf(M, V).over, null);
      // two strings in one host at one depth
      M = plain(MS.IN1); const w = plain(I.string(M, V)); w.id = 's150'; w.name = 'Second'; w.top_ft = 6000; w.rows = w.rows.slice(0, 1).map((r) => Object.assign(r, { id: 'r151', len_ft: 1500 })); M.strings.push(w); M.next = 152;
      c = of(S, M, 'INNER_FIT').filter((q) => q.key === 'INNER_FIT:s100:s150'); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].text, 'Velocity string and Second are both inside Tubing from 6,000.00 ft to 7,000.00 ft: one string at a time is drawn and checked there.');
      // through the number format of the caller: metres
      const met = B.load({ metric: true }), mt = plain(met.S.checks(I.models(met).IN1, null, { fmt: met.F })).filter((q) => q.code === 'INNER_END')[0]; assert.ok(/ends 868\.68 m above/.test(mt.text), mt.text);       // 2850 × 0.3048
    },
  },
  {
    name: 'INC4 valves the string passes: each symbol that has to close, the insert of a wireline-retrievable one, not the annular valve; a job string; a barrier; a closed valve blocks',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = () => I.models(E), t = (M, code) => of(S, M, code)[0];
      const by = { sssv: 'sssv', sssv_wr: 'wrsv', injv: 'injv', tester: 'fiv', lubricator: 'lubval', sstt: 'sstt' }; assert.deepStrictEqual(Object.keys(by), X.closeSyms);
      Object.keys(by).forEach((sym) => {
        assert.strictEqual(E.L.entry(by[sym]).sym, sym); const M = swap(E, MS().IN2, 'r15', by[sym]), c = t(M, 'INNER_VALVE');
        assert.strictEqual(c.sev, 'warn', sym); assert.strictEqual(/Its insert has to come out before the string is run\.$/.test(c.text), sym === 'sssv_wr', c.text); assert.deepStrictEqual(plain(S.innerOf(M, V).valves), ['r15']);
        // closed in the record: it blocks, and is not said twice
        const C = swap(E, MS().IN2, 'r15', by[sym], { state: 'closed' }); assert.strictEqual(t(C, 'INNER_BLOCKED').sev, 'error', sym); assert.strictEqual(of(S, C, 'INNER_VALVE').length, 0); assert.deepStrictEqual([plain(S.innerOf(C, V).valves), plain(S.innerOf(C, V).blocks)], [[], ['r15']]);
        assert.strictEqual(of(S, swap(E, MS().IN2, 'r15', by[sym], { state: 'open' }), 'INNER_BLOCKED').length, 0);
      });
      ['plug', 'standing', 'checkv'].forEach((k) => assert.strictEqual(t(swap(E, MS().IN2, 'r15', k), 'INNER_BLOCKED').code, 'INNER_BLOCKED', k)); assert.deepStrictEqual(X.plugSyms, ['plug', 'standing', 'checkv']);
      assert.ok(t(swap(E, MS().IN2, 'r15', 'shearout', { state: 'closed' }), 'INNER_BLOCKED')); assert.ok(!t(swap(E, MS().IN2, 'r15', 'shearout'), 'INNER_BLOCKED'), 'no state entered');
      const asv = swap(E, MS().IN2, 'r15', 'asv', { state: 'closed' }); assert.deepStrictEqual([of(S, asv, 'INNER_VALVE'), of(S, asv, 'INNER_BLOCKED')], [[], []], 'the annular valve');
      assert.strictEqual(of(S, MS().IN1, 'INNER_VALVE').length, 0, 'hung below the valve'); assert.strictEqual(of(S, MS().IN2, 'INNER_BLOCKED').length, 0);
      const at = MS().IN1; I.string(at, V).top_ft = 316; assert.strictEqual(of(S, at, 'INNER_VALVE').length, 0, 'right below it: 316 ft');
      const job = t(MS().IN5, 'INNER_VALVE'); assert.deepStrictEqual([job.sev, job.text], ['note', 'Hold Subsurface valve (tubing-retrievable) (Tubing, row 2) open while Coiled tubing is through it: it is no barrier until the string is above it.']);
      ['IN2', 'IN5'].forEach((k) => assert.ok(/ It is marked as a barrier and is not drawn as one\.$/.test(t(set(MS()[k], 'r15', { barrier: 'P' }), 'INNER_VALVE').text), k));
      assert.strictEqual(of(S, MS().IN5, 'INNER_END').length, 0, 'no end note for a job string');
    },
  },
  {
    name: 'INC5 a string inside the short string of a dual well: no dual check, nothing said about the casing, the annulus as before',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, M = I.models(E).IN7, D = plain(E.L.SAMPLES.e5.build()), list = plain(S.checks(M));
      assert.deepStrictEqual(list.filter((c) => /^DUAL_|TOO_WIDE|NOT_IN_CASING/.test(c.code)), []); assert.deepStrictEqual(list.filter((c) => c.sev !== 'note'), []);
      assert.strictEqual(S.stats(M).capAnn_bbl, S.stats(D).capAnn_bbl); assert.strictEqual(S.stats(M).capTbg_bbl, S.stats(D).capTbg_bbl); assert.strictEqual(S.stats(M).fit.list.length, 2);
      // without `in` the same rows are a third string beside the two: the dual checks run
      delete I.string(M, V).in; assert.ok(S.checks(M).some((c) => /^DUAL_/.test(c.code)), 'on its own it is judged as one more string');
      // no casing drawn yet: a string wholly inside the tubing is not asked for one
      const N = I.models(E).IN1; N.strings = N.strings.filter((s) => s.role !== 'casing'); assert.deepStrictEqual(plain(S.checks(N)).filter((c) => c.code === 'NOT_IN_CASING').map((c) => c.at.sid), [T]);
      const six = I.models(E).IN6; six.strings = six.strings.filter((s) => s.role !== 'casing'); assert.ok(S.checks(six).some((c) => c.key === 'NOT_IN_CASING:s100'), 'the part below the tubing');
    },
  },
  {
    name: 'INC6 innerOf: the frozen shape; volumes and flow areas by hand on IN1, IN5, IN6 and IN10, the parts add up to the tubing bore; no volume while a size is missing',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E), cap = (d) => E.T.capacity(d), K = cap(1), A = (d) => Math.PI / 4 * d * d;
      near(assert, K, 0.000971426, 5e-10, 'bbl/ft per in²'); near(assert, cap(2.992), 2.992 * 2.992 * K, 1e-15, 'the square law');
      const o = (k) => S.innerOf(MS[k], V), vol = (k, w) => { const v = o(k).vol; Object.keys(w).forEach((p) => near(assert, v[p], w[p], 1e-9, k + ' ' + p)); near(assert, v.in_bbl + v.ann_bbl + v.above_bbl + v.below_bbl + v.metal_bbl, v.host_bbl, 1e-9, k + ': the parts make up the tubing bore'); return v; };
      Object.keys(MS).filter((k) => k !== 'SZ1').forEach((k) => {
        const x = o(k); assert.deepStrictEqual(Object.keys(x), X.innerOf, k); assert.deepStrictEqual([Object.keys(x.hang), Object.keys(x.fit)], [X.hang, X.fit]); if (x.over) assert.deepStrictEqual(Object.keys(x.over), X.over);
        if (x.vol) { assert.deepStrictEqual(Object.keys(x.vol), X.vol); assert.deepStrictEqual(Object.keys(x.area), X.area); } assert.ok(X.hangHow.includes(x.hang.how)); JSON.stringify(x, (q, v) => { if (typeof v === 'number') assert.ok(isFinite(v)); return v; });
      });
      // IN1: 330 to 7000 ft in 0 to 7600 ft (the numbers of the table in 19.4, to three places)
      const v1 = vol('IN1', { in_bbl: cap(1.61) * 6670, ann_bbl: (cap(2.992) - cap(1.9)) * 6670, above_bbl: cap(2.992) * 330, below_bbl: cap(2.992) * 600, metal_bbl: (cap(1.9) - cap(1.61)) * 6670, host_bbl: cap(2.992) * 7600, tail_bbl: 0, closed_bbl: cap(1.9) * 6670,
        liquid_bbl: cap(1.61) * 6670 + (cap(2.992) - cap(1.9)) * 6670 + cap(2.992) * 930 });
      [['in_bbl', 16.795], ['ann_bbl', 34.613], ['above_bbl', 2.870], ['below_bbl', 5.218], ['liquid_bbl', 59.496], ['metal_bbl', 6.595], ['host_bbl', 66.092], ['closed_bbl', 23.391]].forEach(([k, w]) => near(assert, v1[k], w, 0.0006, 'plan 19.4 ' + k));
      const a1 = o('IN1').area; near(assert, a1.in_in2, A(1.61), 1e-12, 'string'); near(assert, a1.ann_in2, A(2.992) - A(1.9), 1e-12, 'between'); near(assert, a1.host_in2, A(2.992), 1e-12, 'bare tubing'); near(assert, a1.ann_in2, 4.196, 0.0006, 'plan 19.4');
      near(assert, o('IN1').wtAir_lb, 2.9 * (6629 + 31), 1e-9, 'the weight of its pipe; its tools have none entered');
      assert.deepStrictEqual(plain(o('IN1').hang), { how: 'sealed', rowId: 'r101', md_ft: 330 }); assert.deepStrictEqual([o('IN1').on, o('IN2').on, o('IN5').on], [T, 'wellhead', 'wellhead']); assert.deepStrictEqual(plain(o('IN2').hang), { how: 'wellhead', rowId: 'r101', md_ft: 0 }); assert.deepStrictEqual(plain(o('IN5').hang), { how: 'wellhead', rowId: null, md_ft: 0 });
      assert.strictEqual(o('IN8').hang.how, 'sealed'); near(assert, o('IN1').toTopPerf_ft, 9850 - 7000, 1e-9, 'to the top perforation'); near(assert, o('IN6').belowHost_ft, 50, 1e-9, 'below the tubing'); assert.strictEqual(o('IN1').belowHost_ft, 0);
      // IN5: 50 / 40 mm to 2100 m; IN6: 7270 ft in the tubing, 50 ft below it
      const Lm = 2100 / 0.3048, od = 50 / 25.4, id = 40 / 25.4; vol('IN5', { in_bbl: cap(id) * Lm, ann_bbl: (cap(2.992) - cap(od)) * Lm, above_bbl: 0, below_bbl: cap(2.992) * (7600 - Lm), closed_bbl: cap(od) * Lm });
      vol('IN6', { in_bbl: cap(1.61) * 7270, ann_bbl: (cap(2.992) - cap(1.9)) * 7270, above_bbl: cap(2.992) * 330, below_bbl: 0, tail_bbl: cap(1.61) * 50, closed_bbl: cap(1.9) * 7320, host_bbl: cap(2.992) * 7600 });
      // IN10: 4-1/2" to 4000 ft and its crossover to 4002 ft count as 3.958 in, then 2.992 in; the flow area over the longer part
      vol('IN10', { in_bbl: cap(1.61) * 6670, ann_bbl: (cap(3.958) - cap(1.9)) * (4002 - 330) + (cap(2.992) - cap(1.9)) * (7000 - 4002), above_bbl: cap(3.958) * 330, below_bbl: cap(2.992) * 600, host_bbl: cap(3.958) * 4002 + cap(2.992) * 3598 });
      near(assert, o('IN10').area.host_in2, A(3.958), 1e-12, '3672 ft of the 4-1/2", 2998 ft of the 3-1/2"');
      // a missing size: no volume; wider than the bore: no space to measure; nothing in common: nothing
      assert.deepStrictEqual([o('IN4').vol, o('IN4').area, o('IN4').wtAir_lb], [null, null, null]); let M = plain(MS.IN5); I.string(M, V).rows.forEach((r) => { delete r.id_in; }); I.string(M, V).pipe.id_in = null; assert.strictEqual(S.innerOf(M, V).vol, null);
      M = plain(MS.IN1); I.string(M, V).rows.forEach((r) => { if (r.od_in) { r.od_in = 3; } }); assert.strictEqual(S.innerOf(M, V).vol, null, '3 in in a bore of 2.992 in');
      assert.strictEqual(S.innerOf(MS.SZ1, V), null, 'without `in`'); assert.strictEqual(S.innerOf(MS.IN1, T), null); assert.strictEqual(S.innerOf(MS.IN1, 's99'), null); assert.strictEqual(S.innerOf(null, V), null);
      M = plain(MS.IN1); I.string(M, V).rows = []; const e = S.innerOf(M, V); assert.deepStrictEqual([e.over, e.vol, e.fit.verdict, e.hang.how], [null, null, null, 'none'], 'an empty string'); S.checks(M);
    },
  },
  {
    name: 'INC7 the totals of the tubing stay: capacity 65.918 bbl, annulus 460.41 bbl, the packer list, the rows left out; stats().inner only with such a string',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E), A = E.L.SAMPLES.a1.build(), a = S.stats(A), cap = (d) => E.T.capacity(d);
      near(assert, a.capTbg_bbl, cap(2.992) * 7580, 1e-9, 'the pipe rows of the tubing'); near(assert, a.capAnn_bbl, E.T.annularCapacity(8.681, 3.5) * 7510, 1e-9, 'to the packer');
      ['IN1', 'IN2', 'IN4', 'IN5'].forEach((k) => {
        const s = S.stats(MS[k]); assert.strictEqual(s.capTbg_bbl, a.capTbg_bbl, k + ' tubing'); assert.strictEqual(s.capAnn_bbl, a.capAnn_bbl, k + ' annulus'); assert.strictEqual(canon(plain(s.fit)), canon(plain(a.fit)), k + ' fit');
        assert.deepStrictEqual(plain(S.leftOut(MS[k])).id, plain(S.leftOut(A)).id, k + ': rows without a bore'); assert.deepStrictEqual(Object.keys(s), FX.SHAPE.stats.concat(FX.SHAPE.statsOptional)); assert.strictEqual(canon(plain(s.inner)), canon([plain(S.innerOf(MS[k], V))]));
      });
      near(assert, a.capTbg_bbl, 65.918, 0.0006, 'plan 19.4'); near(assert, a.capAnn_bbl, 460.41, 0.006, 'plan 19.4');
      // the sums over all strings stay sums; the string of the smallest bore is named by its row
      const s1 = S.stats(MS.IN1); near(assert, s1.len_ft, 7600 + 6670, 1e-9, 'length'); assert.deepStrictEqual(plain(s1.minId), { in: 1.61, rowId: 'r102' }); near(assert, s1.wtAir_lb, a.wtAir_lb + 2.9 * 6660, 1e-6, 'weight');
      // a packer of the string that sets in the casing below the tubing is a packer against the casing: listed, and the deepest one ends the annulus
      const s6 = S.stats(MS.IN6); assert.deepStrictEqual(plain(s6.fit.list).map((f) => f.rowId), ['r19', 'r103']); assert.strictEqual(s6.fit.rowId, 'r103'); near(assert, s6.fit.setId_in, 8.681, 1e-12, 'it sets in the casing');
      near(assert, s6.capAnn_bbl, E.T.annularCapacity(8.681, 3.5) * 7600 + E.T.annularCapacity(8.681, 1.9) * 30, 1e-9, 'tubing to 7600 ft, the string to 7630 ft');
      // nothing more for the other wells
      Object.keys(E.L.SAMPLES).filter((k) => k !== 'i9').forEach((k) => { const M = E.L.SAMPLES[k].build(); assert.deepStrictEqual(Object.keys(S.stats(M)), FX.SHAPE.stats, k); M.strings.forEach((s) => s.rows.slice(0, 3).forEach((r) => assert.deepStrictEqual(Object.keys(S.fitAt(M, r.id)), L1.fitAt, k))); });
      assert.ok(!('inner' in S.stats(MS.SZ1)), 'inside by its size alone: no change');
      // speed: the checks and statistics of a well with 2 × 400 rows
      const big = plain(MS.IN1), t = I.string(big, T), v = I.string(big, V); let n = 1000; const many = (s, k, len) => { s.rows = []; for (let i = 0; i < 200; i++) s.rows.push(I.row('r' + (n++), 'tubing', len, s.pipe, { grade: 'G' + (i % 2) }), I.row('r' + (n++), k, 2, null, { od_in: 1.5, id_in: 2.5 })); };
      many(t, 'nipple', 36); many(v, 'nipple', 31); big.lines = []; big.next = n; const t0 = Date.now(); S.stats(big); S.checks(big); const ms = Date.now() - t0; assert.ok(ms < 1500, ms + ' ms');
    },
  },
  {
    name: 'INC8 INNER_ASK: a string drawn inside another one by its size alone; its fix sets the field and the checks follow; no fix where it cannot be made',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, M = freeze(I.models(E).SZ1), c = of(S, M, 'INNER_ASK')[0];
      assert.strictEqual(c.text, 'Velocity string is drawn inside Tubing because it fits. Say so, and the checks and volumes follow.'); assert.deepStrictEqual(c.fix, { label: 'Set inside Tubing', op: 'updateString', args: [V, { in: T }] });
      const r = S.applyFix(M, c, { fmt: E.F }); assert.ok(r.ok, JSON.stringify(r.error)); assert.strictEqual(I.string(r.M, V).in, T); assert.deepStrictEqual(keys(S, r.M), ['note INNER_END:s100', 'warn INNER_VALVE:s100:r15'], 'now it is judged as one inside the tubing');
      assert.strictEqual(canon(plain(r.M)), canon(I.models(E).IN2), 'the well of IN2');
      // another string stands in the tubing there: asked, without a fix
      const two = plain(I.models(E).IN1), x = plain(I.string(M, V)); x.id = 's150'; x.name = 'Second'; x.rows.forEach((q, i) => { q.id = 'r' + (151 + i); }); two.strings.splice(5, 0, x); two.next = 160;
      const q = of(S, two, 'INNER_ASK'); assert.strictEqual(q.length, 1); assert.strictEqual(q[0].fix, null);
      assert.strictEqual(of(S, I.models(E).IN1, 'INNER_ASK').length, 0);
      const m = plain(E.win.WTS_methods.list ? E.win.WTS_methods.list() : E.win.WTS_methods.queue).filter((e) => e.key === 'schem.inner_volumes')[0]; assert.ok(m && m.status === 'assumption' && /screening/.test(m.note)); assert.ok(L1.methods.includes('schem.inner_volumes'));
    },
  },
  {
    name: 'INC9 a no-go nipple with its seal bore only: the bore is not known; what lands in it uses the seal bore; an ID ends the question',
    wp: 'V61-L2', opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, all = (M) => { M.strings.forEach((s) => { if (s.id === T) s.rows.forEach((r) => { if (r.kind !== 'tubing') r.id_in = 2.8; }); }); return M; };
      const nip = plain(E.L.SAMPLES.a1.build()).strings.filter((s) => s.id === T)[0].rows.filter((r) => r.kind === 'nipple')[0].id;
      const well = (kind, patch, od) => { const M = all(I.models(E).IN2), v = M.strings.filter((s) => s.id === V)[0]; v.rows.filter((r) => r.kind === 'tubing')[0].len_ft += 598; if (od) v.rows.filter((r) => r.kind === 'tubing')[0].od_in = od; return swap(E, M, nip, kind, Object.assign({ id_in: null, sealBore_in: 2.75 }, patch)); };
      let x; const M = well('nogo'), v = M.strings.filter((s) => s.id === V)[0]; assert.strictEqual(S.depths(M).byString[V].bot, 7598, 'the string stands through the nipple at 7,570 ft');
      x = plain(S.fitAt(well('nogo'), v.rows[v.rows.length - 2].id));
      assert.strictEqual(x.verdict, 'partial'); assert.deepStrictEqual(x.unknown, [nip]); assert.ok(/ No-go bore not entered: the smallest bore can be less than 2\.75 in\.$/.test(x.text), x.text);
      assert.strictEqual(plain(S.fitAt(well('nogo', { id_in: 2.6 }), v.rows[v.rows.length - 2].id)).verdict, 'passes'); assert.strictEqual(plain(S.fitAt(well('nipple'), v.rows[v.rows.length - 2].id)).verdict, 'passes', 'a nipple without a no-go: its seal bore is its bore, as in 6.0');
      // the seal bore stays the upper limit
      x = plain(S.fitAt(well('nogo', { sealBore_in: 1.9 }), v.rows[v.rows.length - 2].id)); assert.strictEqual(x.verdict, 'tooWide'); assert.ok(/against its seal bore of 1\.9/.test(x.text), x.text);
      // review of 6.1, C60B-2: the clearance is never more than the seal bore leaves. By hand: 2.313 - 1.9 = 0.413 in (the drift of the tubing would say 2.867 - 1.9 = 0.967)
      const bare = (M) => { const q = M.strings.filter((s) => s.id === V)[0], p = q.rows.filter((r) => r.kind === 'tubing')[0]; p.len_ft = 7590 - q.top_ft; q.rows = [p]; return M; }, low = bare(well('nogo', { sealBore_in: 2.313 }, 1.9)), ref = bare(well('nipple', { sealBore_in: 2.313 }, 1.9)), fi = plain(S.innerOf(low, V).fit), fr = plain(S.innerOf(ref, V).fit), ft = plain(S.fitAt(low, fi.rowId));
      assert.ok(Math.abs(fi.lim_in - 2.313) < 1e-9 && Math.abs(fi.clear_in - 0.413) < 1e-9 && fi.upTo === true && fi.hostRowId === nip && fi.verdict === 'partial', JSON.stringify(fi)); assert.ok(!('upTo' in fr) && Math.abs(fr.clear_in - 0.413) < 1e-9, JSON.stringify(fr));
      assert.ok(/tightest known bore 2\.313 in or less;/.test(ft.text) && Math.abs(ft.clearId_in - 0.413) < 1e-9 && ft.unknown.includes(nip), ft.text);
      const io = B.load({ files: B.FILES.concat(['40-calc-zip.js', '49-calc-schem-io.js', '49-calc-xlsx.js'].filter((f) => !B.FILES.includes(f))).sort() }), rw = plain(io.win.WTS_schem_io.innerRows(low, V, null, {})).rows.find((r) => /^Clearance/.test(r.k)); assert.strictEqual(rw.t, '0.413 in or less');
      // the smallest bore of the well
      const m0 = plain(S.stats(well('nipple', { sealBore_in: 1.5 }))).minId, m1 = plain(S.stats(well('nogo', { sealBore_in: 1.5 }))).minId, m2 = plain(S.stats(well('nogo', { sealBore_in: 1.5, id_in: 1.4 }))).minId;
      assert.deepStrictEqual(m0, { in: 1.5, rowId: nip }); assert.deepStrictEqual(m1, { in: 1.5, rowId: nip, nogo_in: 1.5 }, 'the seal bore is the upper limit of the smallest bore'); assert.deepStrictEqual(m2, { in: 1.4, rowId: nip });
      // the sheet and the workbook never print more than that limit: 2.75 in, not the 2.992 in of the pipe; the sentence for beside it
      const E2 = B.load({ files: B.FILES.concat(['40-calc-zip.js', '49-calc-schem-io.js', '49-calc-schem-sheet.js', '49-calc-xlsx.js'].filter((f) => !B.FILES.includes(f))).sort() }), a1 = plain(E2.L.SAMPLES.a1.build()); a1.strings.forEach((s) => s.rows.forEach((r) => { if (r.id === nip) Object.assign(r, { kind: 'nogo', sealBore_in: 2.75, id_in: null }); }));
      const c1 = E2.S.ctxOf(a1, {}), sh = E2.win.WTS_schem_sheet.build(a1, c1, { date: '2026-12-22' }), bk = E2.win.WTS_schem_io.book(a1, c1, {}); assert.ok(sh.ok);
      assert.ok(/Smallest entered ID[^<]*<\/text><text[^>]*>[^<\d]*2\.75 in/.test(sh.sheets.map((z) => (typeof z === 'string' ? z : z.svg)).join('')), 'sheet'); assert.ok(/Smallest entered ID",\{"v":2\.75,/.test(JSON.stringify(bk)), 'workbook');
      assert.strictEqual(S.nogoText(E2.S.stats(a1).minId.nogo_in, E2.fmt || null), 'No-go bore not entered: the smallest bore can be less than 2.75 in.'); assert.strictEqual(S.nogoText(undefined, null), '');
      assert.strictEqual(plain(S.leftOut(well('nogo'))).noId, plain(S.leftOut(well('nipple'))).noId + 1);
      // landed in it: the seal bore, as before
      const L = (kind) => swap(E, all(I.models(E).IN8), nip, kind, { id_in: null, sealBore_in: 2.313 }), a = plain(S.fitAt(L('nogo'), 'r101')), b = plain(S.fitAt(L('nipple'), 'r101')); assert.strictEqual(a.verdict, b.verdict); assert.strictEqual(a.verdict, 'passes'); assert.ok(/its bore 2\.313 in/.test(a.text), a.text);
    },
  },
];
