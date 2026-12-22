// Release 6.0 Wave 1, lane L1 — Well Schematic Builder casing programme and depth lists (49-calc-schem-model.js; docs/WELL-SCHEMATIC-PLAN.md
// sections 4.2, 14 "Casing programme" / "Depth lists" and 17.2; frozen contract tests/_schem-shapes.js key L1). Expected values by hand.
//
//   LS1  addString of every kind: casing with a second weight section, a conductor, a liner below the surface, a tie-back, a slotted
//        section, a tapered tubing string with a crossover (placeholder length taken from the section below); outer → inner order;
//        updateString: re-spec of the free runs of the old pipe (other runs stay), a top moved in Keep depths (TOOK), the shoe through
//        setBottom; refusals
//   LS2  removeString names the perforations its casing held (PERF_LEFT, the innermost casing at the middle of each interval) and the
//        lines that went with it; the other perforations stay silent
//   LS3  depth lists: perforations (touching allowed, overlap refused within a status, names P1… by depth), one PBTD, marks; formations:
//        touching neighbours stay touching when an edge moves, a top inside an interval splits it, a removed formation gives its interval
//        to the one above (else below), refusals
//   LS4  normalize reports every repair of plan section 17.2 (plug and formation bottoms, perforation status / density / phasing, line
//        side / clamp / channels) and is idempotent; setSurface
'use strict';

const WP = 'WSB-L1';
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');
const env = require('./_schem-env.js');
const { errors, plain, freeze } = env;

const X = FX.L1;
const casing = (od, id, wt, kind) => ({ kind: kind || 'casing', od_in: od, id_in: id, wt_ppf: wt, grade: 'L80', conn: '', jt_ft: 40 });
const near = (assert, a, b, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-9, m + ': ' + a + ' vs ' + b);
const codes = (notes) => plain(notes).map((n) => n.code).sort();
const forms = (M) => plain(M).forms.slice().sort((a, b) => a.top_ft - b.top_ft).map((f) => [f.id, f.top_ft, f.bot_ft]);

module.exports = [
  {
    name: 'LS1 addString of every kind (weight sections, conductor, liner, tie-back, slotted, tapered with a crossover), outer → inner order, updateString re-spec / top / shoe',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      assert.deepStrictEqual(errors(E), []);
      let M = freeze(plain(S.blank())), r;
      const add = (spec, what) => { r = op.addString(M, spec); assert.ok(r.ok, what + ': ' + JSON.stringify(r.error)); M = freeze(plain(r.M)); return r; };
      // 9-5/8" production casing: 47 lb/ft to 5,000 ft, 53.5 lb/ft below to 8,000 ft (a second weight section = another run, same OD)
      const prod = add({ role: 'casing', kind: 'production', name: 'Production casing', pipe: casing(9.625, 8.681, 47), hole_in: 12.25, toc_ft: 5000,
        sections: [{ to_ft: 5000 }, { to_ft: 8000, wt_ppf: 53.5 }] }, 'two weights').sel[0];
      let s = M.strings.filter((x) => x.id === prod)[0];
      assert.deepStrictEqual(s.rows.map((x) => [x.kind, x.len_ft, x.od_in, x.wt_ppf]), [['casing', 5000, 9.625, 47], ['casing', 3000, 9.625, 53.5]]);
      // the 53.5 lb/ft row takes its bore from the pipe table (9-5/8" 53.5: ID 8.535), never the 47 lb/ft bore (rule 7)
      assert.strictEqual(s.rows[1].id_in, E.T.find('casing-9.625-53.5').id, 'the bore of the second weight from the table');
      // a conductor added after it goes outside it
      const cond = add({ role: 'casing', kind: 'conductor', pipe: casing(20, 19.124, 94), bot_ft: 300 }, 'conductor').sel[0];
      // a liner hung at 7,700 ft (top below the surface), a tie-back over it, a slotted section below
      const lin = add({ role: 'casing', kind: 'liner', top_ft: 7700, pipe: casing(7, 6.184, 29, 'liner'), bot_ft: 10000, hole_in: 8.5, toc_ft: 7700 }, 'liner').sel[0];
      const tie = add({ role: 'casing', kind: 'tieback', top_ft: 0, pipe: casing(7, 6.184, 29, 'liner'), bot_ft: 7700 }, 'tie-back').sel[0];
      const slot = add({ role: 'casing', kind: 'slotted', top_ft: 9900, pipe: { kind: 'casing', od_in: 4.5, id_in: 4, wt_ppf: 11.6, jt_ft: 40 }, sections: [{ to_ft: 10500, kind: 'slotted' }] }, 'slotted').sel[0];
      // a tapered tubing string: 3-1/2" to 5,000 ft, 2-7/8" 6.5 lb/ft to 9,000 ft; the crossover's placeholder length comes out of the 2-7/8"
      add({ role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 }, sections: [{ to_ft: 5000 }, { to_ft: 9000, od_in: 2.875, wt_ppf: 6.5 }] }, 'tapered');
      assert.deepStrictEqual(codes(r.notes), ['NOMINAL_LEN'], 'the crossover length is a placeholder');
      const tub = M.strings[M.strings.length - 1], D = plain(S.depths(M));
      assert.deepStrictEqual(tub.rows.map((x) => [x.kind, x.od_in || null, x.wt_ppf || null]), [['tubing', 3.5, 9.3], ['xover', null, null], ['tubing', 2.875, 6.5]]);
      const xo = tub.rows[1].len_ft;
      assert.deepStrictEqual(D.byString[tub.id].rows.map((x) => [x.top, x.bot]), [[0, 5000], [5000, 5000 + xo], [5000 + xo, 9000]], 'every section bottom where asked');
      assert.strictEqual(tub.rows[2].id_in, 2.441, '2-7/8" 6.5 lb/ft bore from the table'); assert.strictEqual(tub.rows[1].lenNom, true);
      // outer → inner: conductor, production, liner, tie-back, slotted (the casing strings in order of size), then the inner string
      assert.deepStrictEqual(M.strings.map((x) => x.id), [cond, prod, lin, tie, slot, tub.id]);
      assert.deepStrictEqual([D.byString[lin].top, D.byString[lin].bot, D.byString[tie].bot, D.byString[slot].top, D.byString[slot].bot], [7700, 10000, 7700, 9900, 10500]);
      assert.strictEqual(M.strings.filter((x) => x.id === slot)[0].rows[0].kind, 'slotted', 'the slotted section is a row of its own kind');
      assert.deepStrictEqual(plain(S.normalize(M).fixes), [], 'a normal model');
      // updateString: a new pipe weight re-specs the free runs of the OLD spec only (the 53.5 lb/ft run stays)
      r = op.updateString(M, prod, { pipe: { wt_ppf: 43.5, id_in: 8.755 } }); assert.ok(r.ok);
      s = plain(r.M).strings.filter((x) => x.id === prod)[0];
      assert.deepStrictEqual(s.rows.map((x) => [x.len_ft, x.wt_ppf, x.id_in]), [[5000, 43.5, 8.755], [3000, 53.5, E.T.find('casing-9.625-53.5').id]]);
      // the top moved 100 ft down in Keep depths: the first free run gives 100 ft (TOOK), the shoe stays
      r = op.updateString(M, prod, { top_ft: 100 }); assert.ok(r.ok);
      assert.deepStrictEqual(codes(r.notes), ['TOOK']); assert.strictEqual(r.notes[0].by_ft, -100);
      assert.deepStrictEqual([S.depths(r.M).byString[prod].top, S.depths(r.M).byString[prod].bot], [100, 8000]);
      // in tally mode the whole string moves
      r = op.updateString(M, prod, { top_ft: 100 }, { mode: 'push' }); assert.strictEqual(S.depths(r.M).byString[prod].bot, 8100, 'tally: the shoe moves with the top');
      // the shoe through setBottom: the last free run (53.5 lb/ft) takes the 50 ft
      r = op.updateString(M, prod, { bot_ft: 8050, toc_ft: 4500, hole_in: 12.25 }); assert.ok(r.ok);
      s = plain(r.M).strings.filter((x) => x.id === prod)[0];
      assert.deepStrictEqual([s.rows[1].len_ft, s.toc_ft, S.depths(r.M).byString[prod].bot], [3050, 4500, 8050]);
      // refusals
      assert.strictEqual(op.addString(M, { role: 'pipe' }).error.code, 'BAD_KIND');
      assert.strictEqual(op.addString(M, { role: 'casing', kind: 'tubing' }).error.code, 'BAD_KIND', 'a casing string kind');
      assert.strictEqual(op.addString(M, { role: 'casing', pipe: casing(7, 6.276, 26), sections: [{ to_ft: 5000 }, { to_ft: 4000 }] }).error.code, 'BAD_ORDER', 'sections downward');
      assert.strictEqual(op.addString(M, { role: 'casing', pipe: casing(7, 6.276, 26), sections: [] }).error.code, 'BAD_KIND');
      assert.strictEqual(op.addString(M, { role: 'casing', pipe: casing(7, 6.276, 26), sections: [{ to_ft: 5000 }], bot_ft: 6000 }).error.code, 'BAD_ORDER', 'bottom = last section');
      assert.strictEqual(op.addString(M, { role: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }, sections: [{ to_ft: 5000 }, { to_ft: 5001, od_in: 2.875 }] }).error.code, 'BAD_LEN', 'too short for the crossover');
      assert.strictEqual(op.addString(M, { role: 'casing', pipe: { kind: '', od_in: 7 }, bot_ft: 5000 }).error.code, 'NO_PIPE');
      assert.strictEqual(op.updateString(M, prod, { role: 'tubing' }).error.code, 'BAD_KIND'); assert.strictEqual(op.updateString(M, 's99', { name: 'x' }).error.code, 'NO_STRING');
      assert.strictEqual(op.updateString(M, prod, { top_ft: 6000 }).error.code, 'WOULD_CUT', 'the top past the first run');
    },
  },
  {
    name: 'LS2 removeString names the perforations its casing held (PERF_LEFT) and the lines that went with it; other perforations stay silent',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      // A-1: p22 9,850 … 9,910 ft lies in the liner s4 (7,700 … 10,180 ft, inside the production casing that ends at 8,000 ft). A second
      // interval at 6,000 … 6,020 ft lies in the production casing s3 (the liner starts below it)
      let M = plain(op.addPerf(freeze(plain(FX.FIX.wellA)), { top_ft: 6000, bot_ft: 6020, name: 'Upper' }).M);
      const up = M.perfs.filter((p) => p.top_ft === 6000)[0].id;
      let r = op.removeString(freeze(M), 's4');
      assert.ok(r.ok); assert.deepStrictEqual(codes(r.notes), ['PERF_LEFT']);
      assert.deepStrictEqual(Object.keys(r.notes[0]), ['code', 'text'].concat(X.noteKeys.PERF_LEFT), 'note keys');
      assert.deepStrictEqual(plain(r.notes[0].ids), ['p22']); assert.ok(/P2 Zone 1/.test(r.notes[0].text) && /stays/.test(r.notes[0].text), r.notes[0].text);
      assert.strictEqual(plain(r.M).perfs.length, 2, 'the intervals stay in the list');
      r = op.removeString(freeze(M), 's3');
      assert.deepStrictEqual(plain(r.notes[0].ids), [up], 'the production casing held the upper interval'); assert.ok(/P1 Upper/.test(r.notes[0].text));
      // a casing string that held nothing, and the tubing with its control line
      r = op.removeString(freeze(M), 's1'); assert.deepStrictEqual(plain(r.notes), [], 'the conductor held no perforation');
      r = op.removeString(freeze(M), 's5'); assert.deepStrictEqual(codes(r.notes), ['LINE_REMOVED'], 'the tubing takes its line with it'); assert.deepStrictEqual(plain(r.M).lines, []);
      // PERF_LEFT and IMPORTED are the codes of key L1, outside the wave-0 list
      X.opNotes.forEach((c) => assert.ok(!FX.CODES.opNotes.includes(c), c));
      assert.strictEqual(op.removeString(freeze(M), 's99').error.code, 'NO_STRING');
    },
  },
  {
    name: 'LS3 depth lists: perforations (touching, overlap, names by depth), one PBTD, marks; formations keep touching neighbours, split, give their interval; refusals',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      let M = freeze(plain(S.blank())), r;
      const step = (x, what) => { assert.ok(x.ok, what + ': ' + JSON.stringify(x.error)); M = freeze(plain(x.M)); return x.sel[0]; };
      // perforations: 5,000 … 5,050, touching 5,050 … 5,100 (allowed), then a shallower one 4,900 … 4,950 → names by depth
      const a = step(op.addPerf(M, { top_ft: 5000, bot_ft: 5050, spf: 6, phase: 60 }), 'perf a');
      const b = step(op.addPerf(M, { top_ft: 5050, bot_ft: 5100 }), 'touching');
      const c = step(op.addPerf(M, { top_ft: 4900, bot_ft: 4950, status: 'planned' }), 'perf c');
      const names = {}; names[c] = 'P1'; names[a] = 'P2'; names[b] = 'P3';
      assert.deepStrictEqual(plain(S.perfNames(M)), names);
      assert.strictEqual(op.addPerf(M, { top_ft: 5040, bot_ft: 5060 }).error.code, 'OVERLAP', 'two open intervals overlap');
      assert.ok(op.addPerf(M, { top_ft: 5040, bot_ft: 5060, status: 'squeezed' }).ok, 'a squeezed interval may lie over an open one');
      [[{ top_ft: 5200, bot_ft: 5200 }, 'BAD_ORDER'], [{ top_ft: 5200, bot_ft: 5250, status: 'shut' }, 'BAD_KIND'], [{ top_ft: 5200, bot_ft: 5250, spf: -1 }, 'BAD_LEN'],
        [{ top_ft: -5, bot_ft: 5 }, 'BAD_DEPTH']].forEach(([x, code]) => assert.strictEqual(op.addPerf(M, x).error.code, code, JSON.stringify(x)));
      assert.strictEqual(op.updatePerf(M, a, { bot_ft: 5070 }).error.code, 'OVERLAP', 'an edit that runs into the next one');
      assert.strictEqual(plain(op.updatePerf(M, a, { status: 'squeezed' }).M).perfs.filter((p) => p.id === a)[0].status, 'squeezed');
      // one PBTD; other plugs any number
      const pb = step(op.addPlug(M, { kind: 'pbtd', top_ft: 6000 }), 'pbtd');
      assert.strictEqual(op.addPlug(M, { kind: 'pbtd', top_ft: 6100 }).error.code, 'OVERLAP', 'one PBTD');
      assert.ok(op.updatePlug(M, pb, { top_ft: 5900 }).ok, 'the PBTD itself moves');
      step(op.addPlug(M, { kind: 'bridge', top_ft: 5500 }), 'bridge'); step(op.addPlug(M, { kind: 'cement', top_ft: 5400, bot_ft: 5500 }), 'cement');
      assert.strictEqual(op.addPlug(M, { kind: 'cement', top_ft: 5400, bot_ft: 5300 }).error.code, 'BAD_ORDER'); assert.strictEqual(op.addPlug(M, { kind: 'cork', top_ft: 5 }).error.code, 'BAD_KIND');
      step(op.addMark(M, { name: 'Datum check', md_ft: 1234.5 }), 'mark'); assert.strictEqual(plain(M).marks[0].md_ft, 1234.5);
      // formations: A 1,000 … 2,000, B 2,000 … 3,000 (touching), C from 3,000 (down to the next top)
      M = freeze(plain(S.blank()));
      const fa = step(op.addForm(M, { name: 'A', top_ft: 1000, bot_ft: 2000, rock: 'sand' }), 'A');
      const fb = step(op.addForm(M, { name: 'B', top_ft: 2000, bot_ft: 3000, rock: 'shale' }), 'B');
      const fc = step(op.addForm(M, { name: 'C', top_ft: 3000, rock: 'lime' }), 'C');
      // the top of B moves up: A's bottom follows (both selected); B's bottom moves down: C's top follows
      r = op.updateForm(M, fb, { top_ft: 1800 }); assert.deepStrictEqual(forms(r.M), [[fa, 1000, 1800], [fb, 1800, 3000], [fc, 3000, null]]); assert.deepStrictEqual(plain(r.sel).sort(), [fa, fb].sort());
      r = op.updateForm(M, fb, { bot_ft: 2600 }); assert.deepStrictEqual(forms(r.M), [[fa, 1000, 2000], [fb, 2000, 2600], [fc, 2600, null]]);
      assert.strictEqual(op.updateForm(M, fb, { top_ft: 900 }).error.code, 'BAD_ORDER', 'not above the top of the one above');
      // a top inside A splits it: the new one takes A's bottom, name and rock
      r = op.addForm(M, { top_ft: 1500 }); const fs = r.sel[0];
      assert.deepStrictEqual(forms(r.M), [[fa, 1000, 1500], [fs, 1500, 2000], [fb, 2000, 3000], [fc, 3000, null]]);
      const split = plain(r.M).forms.filter((f) => f.id === fs)[0]; assert.deepStrictEqual([split.name, split.rock], ['A', 'sand']);
      // a removed formation gives its interval to the one above (else the one below)
      r = op.removeForm(M, fb); assert.deepStrictEqual(forms(r.M), [[fa, 1000, 3000], [fc, 3000, null]]); assert.deepStrictEqual(plain(r.sel), [fa]);
      r = op.removeForm(M, fa); assert.deepStrictEqual(forms(r.M), [[fb, 1000, 3000], [fc, 3000, null]]); assert.deepStrictEqual(plain(r.sel), [fb]);
      assert.strictEqual(op.addForm(M, { name: 'Twin', top_ft: 2000 }).error.code, 'OVERLAP'); assert.strictEqual(op.removeForm(M, 'f99').error.code, 'NO_ROW');
      assert.strictEqual(op.addForm(M, { name: 'X', top_ft: 2500, bot_ft: 3500 }).error.code, 'OVERLAP', 'an entered interval past the next top');
    },
  },
  {
    name: 'LS4 normalize reports every repair of plan section 17.2 and is idempotent; setSurface sets and clears the surface equipment',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      const A = plain(FX.FIX.wellA);
      A.plugs.push({ id: 'k30', kind: 'cement', top_ft: 9000, bot_ft: 8900, name: '', note: '' });
      A.forms.push({ id: 'f31', name: 'Deep', top_ft: 10000, bot_ft: 9990, rock: '' });
      A.perfs.push({ id: 'p32', top_ft: 9960, bot_ft: 9990, spf: -2, phase: -60, status: 'shut', name: '' });
      A.lines.push({ id: 'l33', kind: 'hyd', name: '', sid: 's5', toRow: 'r13', side: 'X', clamp: 'tape', ch: 0 });
      A.next = 40;
      const n = S.normalize(freeze(A)), f = plain(n.fixes), M = plain(n.M);
      // one fix per repair: plug bottom, formation bottom, perforation status / shot density / phasing, line side / clamp / channels
      const has = (re) => f.some((x) => re.test(x.text));
      [/plug had a bottom/, /formation had a bottom/, /unknown status/, /shot density/, /phasing/, /unknown side/, /unknown clamp/, /channel/].forEach((re) => assert.ok(has(re), 'a fix for ' + re + ': ' + JSON.stringify(f)));
      f.forEach((x) => { assert.ok(FX.CODES.opErrors.includes(x.code), x.code); assert.ok(x.text.length < 300 && !/NaN|undefined/.test(x.text)); });
      assert.deepStrictEqual(M.plugs.filter((p) => p.id === 'k30')[0].bot_ft, null); assert.strictEqual(M.forms.filter((x) => x.id === 'f31')[0].bot_ft, null);
      assert.deepStrictEqual((({ spf, phase, status }) => [spf, phase, status])(M.perfs.filter((p) => p.id === 'p32')[0]), [null, null, 'open']);
      const l = M.lines.filter((x) => x.id === 'l33')[0]; assert.deepStrictEqual([l.side, l.clamp, l.ch], ['L', 'cross', 1]);
      assert.deepStrictEqual(plain(S.normalize(M).fixes), [], 'idempotent: nothing more to repair');
      // validate lists the same repairs without changing anything
      const v = plain(S.validate(A)); assert.ok(!v.ok || v.warnings.length >= 1, 'validate sees them');
      // a model without these faults is left alone (no repair without a fix entry)
      assert.deepStrictEqual(plain(S.normalize(plain(FX.FIX.wellA)).fixes), []); assert.deepStrictEqual(plain(S.normalize(plain(FX.FIX.wellB)).fixes), []);
      // a blank string kind or top is a repair too, said like an invalid one (review L1-V2): never a silent default
      [['kind', null, 'BAD_KIND', /kind of a casing string was missing/], ['kind', '', 'BAD_KIND', /kind of a casing string was missing/], ['kind', 'xyz', 'BAD_KIND', /Unknown string kind/],
        ['top_ft', null, 'BAD_DEPTH', /top of .* was missing/], ['top_ft', undefined, 'BAD_DEPTH', /top of .* was missing/], ['top_ft', -5, 'BAD_DEPTH', /not a depth/]].forEach(([k, v, code, re]) => {
        const B = plain(FX.FIX.wellA), lin = B.strings.filter((x) => x.kind === 'liner')[0];
        if (v === undefined) delete lin[k]; else lin[k] = v;
        const nb = S.normalize(freeze(B)), fb = plain(nb.fixes);
        assert.strictEqual(fb.length, 1, k + ' = ' + JSON.stringify(v) + ': one fix ' + JSON.stringify(fb));
        assert.ok(fb[0].code === code && re.test(fb[0].text) && fb[0].text.length < 300, JSON.stringify(fb[0]));
        assert.deepStrictEqual(plain(S.normalize(plain(nb.M)).fixes), [], 'idempotent');
        assert.ok(!plain(S.validate(B)).ok || plain(S.validate(B)).warnings.length >= 1, 'validate sees it');
      });
      // setSurface
      const W = freeze(plain(FX.FIX.wellA));
      let r = op.setSurface(W, { kind: 'tree', size: '3-1/16" 5K', rating_psi: 5000, note: 'Example' });
      assert.ok(r.ok); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk);
      assert.deepStrictEqual(plain(r.M).surface, { kind: 'tree', size: '3-1/16" 5K', rating_psi: 5000, note: 'Example' });
      assert.strictEqual(plain(op.setSurface(freeze(plain(r.M)), null).M).surface, null);
      assert.strictEqual(op.setSurface(W, { kind: 'boat' }).error.code, 'BAD_KIND');
      assert.strictEqual(op.setSurface(W, { kind: 'bop', rating_psi: -5 }).error.code, 'BAD_LEN', 'a rating is a number above 0 or blank');
      assert.strictEqual(plain(op.setSurface(W, { kind: 'bop', rating_psi: '' }).M).surface.rating_psi, null);
    },
  },
];
