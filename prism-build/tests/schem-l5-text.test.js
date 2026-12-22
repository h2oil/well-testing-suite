// prism-build/tests/schem-l5-text.test.js — Well Schematic Builder, lane L5 (wave 1): the text side of WTS_schem_cmd.
// docs/WELL-SCHEMATIC-PLAN.md sections 8 and 14 L5; cases in tests/_schem-l5.js (READ).
//   L5X1  readTable / readTops / readJoints on the READ cases: rows, kinds, lengths, units from headings and cells, fractions, the decimal
//         comma (setting and detection), "78 jts", unknown names for a kind picker, cumulative and depth columns, equal or reversed tops
//   L5X2  describe(M) → the well as command lines; the lines typed on a blank schematic rebuild the same model (every string, row and field,
//         perforations, plugs, formations, marks, lines, well data, view and sheet) in both unit systems and with the 1,5 option; nothing left
//   L5X3  complete(text, env): at most 8 suggestions, each the whole new box text; starters, item names, references from the model, sample keys
//   L5X4  a seeded fuzz: random text and mutated lane phrases never throw, never return a changed model without ok:true, never change the
//         model given; the readers, describe and complete never throw on random text
//   L5X5  family words with a larger catalogue (entries named "Tubing anchor", "Tubing hanger", "Liner hanger" in the strings): a string's
//         own name stays the string ("set bottom of the tubing"), the rows keep their own names
//   L5X6  space-out: without op.spaceOut a clear refusal; with an operation of the section 4.2 shape the plan calls it with the pups typed
//   L5X7  Metric message text: every lane case and every error message in Metric has no token of the metric sweep's list (UA10)
//   L5X8  describe on a larger catalogue: one row of every entry comes back with its own kind; view and well-data fields round trip;
//         what the commands cannot say (sheet parts, surface equipment, revisions, assembly records, dismissed checks, a rock name that
//         is not a rock key) is named in left
//   L5X9  (app) describe round trip, the readers and complete with the real units layer, number format and import helpers, Metric + 1,5
'use strict';

const WP = 'WSB-L5';
const FX = require('./_schem-shapes.js');
const L5 = require('./_schem-l5.js');
const env = require('./_schem-env.js');
const { engines, plain, freeze, canon, errors } = env;

const FT = L5.FT;
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/;
// our own words only: nominal size names (9-5/8") first, then the text the user typed (quoted by the messages)
const ownWords = (t) => t.replace(/\d+(?:-\d+\/\d+)?"/g, 'SIZE').replace(/"[^"]*"/g, '""');
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(b));

function contexts(extra) {
  const made = {};
  return (m, dc) => {
    const k = (m ? 'm' : 'i') + (dc ? 'c' : 'p');
    if (!made[k]) { made[k] = engines({ metric: m, dc }); if (extra) extra(made[k]); }
    return made[k];
  };
}

// an id-free view of a model: rows by position, lines by the position of the row they end on
function shape(M) {
  const at = {};
  M.strings.forEach((s, si) => s.rows.forEach((r, i) => { at[r.id] = si + ':' + i; }));
  const strip = (o, drop) => { const x = {}; Object.keys(o).sort().forEach((k) => { const v = o[k]; if (drop.indexOf(k) !== -1 || v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return; x[k] = v; }); return x; };
  return {
    ref: M.ref, doc: M.doc, view: M.view, sheet: M.sheet, openHole: M.openHole, surface: M.surface,
    strings: M.strings.map((s) => Object.assign(strip(s, ['id', 'rows']), { rows: s.rows.map((r) => strip(r, ['id'])) })),
    perfs: M.perfs.map((p) => strip(p, ['id'])), plugs: M.plugs.map((p) => strip(p, ['id'])), forms: M.forms.map((p) => strip(p, ['id'])),
    marks: M.marks.map((p) => strip(p, ['id'])), lines: M.lines.map((l) => Object.assign(strip(l, ['id', 'sid', 'toRow']), { to: at[l.toRow] })),
  };
}
function diff(a, b, path, out) {
  if (typeof a === 'number' && typeof b === 'number') { if (!near(a, b, 1e-6)) out.push(path + ': ' + a + ' vs ' + b); return; }
  if (a && b && typeof a === 'object' && typeof b === 'object') { new Set(Object.keys(a).concat(Object.keys(b))).forEach((k) => diff(a[k], b[k], path + '.' + k, out)); return; }
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push(path + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b));
}

// a model with every optional field: well data, view, sheet, a casing with hole and cement top, a tubing string with a packer that carries
// every row field, a group of two rows, a tapered run, a run of measured joints, perforations of each status, plugs, a formation, a mark,
// an electric line, open hole
function rich(S, L) {
  let M = S.blank();
  const run = (x, w) => { if (!x.ok) throw new Error('rich ' + w + ': ' + JSON.stringify(x.error)); M = x.M; return x; };
  run(S.op.setRef(M, { datum: 'KB', name: 'KB', elev_ft: 30, gl_ft: 10 }), 'ref');
  run(S.op.setDoc(M, { title: 'Example well C-3', no: 'DWG-001', by: 'AB', chk: 'CD', app: 'EF', status: 'Draft', notes: ['first note', 'second; with a semicolon'] }), 'doc');
  run(S.op.setView(M, { labels: 'all', line2: 'size', shoes: false, scale: 'true', theme: 'paper', keep: false, tvd: true }), 'view');
  run(S.op.setSheet(M, { paper: 'A3', land: true }), 'sheet');
  run(S.op.addString(M, { role: 'casing', kind: 'production', pipe: { kind: 'casing', od_in: 7, wt_ppf: 29, id_in: 6.184, jt_ft: 40, grade: 'L80', conn: 'BTC' }, bot_ft: 9000, hole_in: 8.5, toc_ft: 6000 }), 'casing');
  const t = run(S.op.addString(M, { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, wt_ppf: 9.3, id_in: 2.992, jt_ft: 31, grade: 'L80' }, bot_ft: 6000 }), 'tubing').sel[0];
  run(S.op.placeAt(M, t, { kind: 'packer', od_in: 5.9, id_in: 2.9, len_ft: 7.25, rating_psi: 7500, grade: '4140', conn: 'EUE', topEnd: '3-1/2 EUE box', botEnd: '3-1/2 EUE pin',
    material: 'alloy', equip: 'hydraulic', partNo: 'P-1', serial: 'S-9', label: 'Upper packer', note: 'set with care', barrier: 'P', state: 'set' }, 5000, { mode: 'fit' }), 'packer');
  run(S.op.placeAt(M, t, { kind: 'nipple', sealBore_in: 2.75 }, 5100, { mode: 'fit' }), 'nipple');
  run(S.op.appendRow(M, t, { kind: 'tubing', len_ft: 500, od_in: 2.875, wt_ppf: 6.5, id_in: 2.441, jt_ft: 31, grade: 'N80' }, { mode: 'push' }), 'taper');
  run(S.op.appendRow(M, t, { kind: 'tubing', len_ft: 93.6, od_in: 2.875, wt_ppf: 6.5, id_in: 2.441, jt_ft: 31, lens_ft: [31.1, 31.2, 31.3] }, { mode: 'push' }), 'measured');
  run(S.op.appendRow(M, t, { kind: 'guide' }, { mode: 'push' }), 'guide');
  let s = M.strings.filter((x) => x.id === t)[0];
  run(S.op.group(M, t, s.rows.filter((r) => r.kind === 'nipple' || r.kind === 'packer').map((r) => r.id), 'upper'), 'group');
  run(S.op.addPerf(M, { top_ft: 8500, bot_ft: 8550, spf: 6, phase: 60, status: 'squeezed', name: 'Z1' }), 'perf');
  run(S.op.addPerf(M, { top_ft: 8600, bot_ft: 8620, status: 'planned' }), 'perf 2');
  run(S.op.addPlug(M, { kind: 'bridge', top_ft: 8580, name: 'BP', note: 'set in 2020' }), 'plug');
  run(S.op.addPlug(M, { kind: 'sand', top_ft: 8900, bot_ft: 8950 }), 'plug 2');
  run(S.op.addForm(M, { name: 'Top A', top_ft: 8400, bot_ft: 8700, rock: L.ROCKS[0].key }), 'form');
  run(S.op.addMark(M, { name: 'KOP', md_ft: 3000 }), 'mark');
  s = M.strings.filter((x) => x.id === t)[0];
  run(S.op.addLine(M, { kind: 'elec', name: 'Gauge cable', sid: t, toRow: s.rows.filter((r) => r.kind === 'nipple')[0].id, side: 'R', clamp: 'mid', ch: 2 }), 'line');
  run(S.op.setOpenHole(M, { dia_in: 6, td_ft: 9500 }), 'open hole');
  return M;
}

// entries of the kind lane L2 adds (names with family words, a plug entry, a parenthesis, a hyphen)
const EXTRA = {
  packer_hyd: ['packers', 'Hydraulic-set packer', ['hydraulic-set packer', 'hydraulic packer'], 6, ['tubing']],
  testpacker: ['welltest', 'Test packer', ['test packer'], 6, ['tubing']],
  anchor: ['packers', 'Tubing anchor', ['tubing anchor', 'anchor'], 3, ['tubing']],
  thanger: ['wellhead', 'Tubing hanger', ['tubing hanger'], 1, ['tubing']],
  bridgeplug: ['plugs', 'Bridge plug', ['bridge plug', 'rbp'], 4, ['tubing']],
  screen: ['sand', 'Sand screen', ['screen', 'sand screen'], 20, ['tubing']],
  gauge: ['monitor', 'Downhole gauge (memory)', ['gauge', 'downhole gauge'], 4, ['tubing']],
  tester: ['welltest', 'Tester valve', ['tester valve', 'tester'], 10, ['tubing']],
  guns: ['perforating', 'Perforating guns', ['perforating guns', 'tcp guns', 'guns'], 30, ['tubing']],
  lhanger: ['liner', 'Liner hanger', ['liner hanger'], 10, ['casing']],
  floatcollar: ['casingacc', 'Float collar', ['float collar'], 2, ['casing']],
};
function enlarge(E) { Object.keys(EXTRA).forEach((k) => { const [cat, name, syn, len, roles] = EXTRA[k]; E.L.ENTRIES[k] = { key: k, cat, name, syn, sym: 'generic', len_ft: len, roles, fields: [] }; }); }

// a seeded generator (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const WORDS = ['packer', 'nipple', 'at', '@', 'to', 'from', 'above', 'below', 'the', 'row', 'rows', 'delete', 'move', 'set', 'tubing', 'casing', 'liner', 'open hole', 'td',
  'pbtd', 'perforate', 'formation', 'mark', 'line', 'cable', 'tail', 'space out', 'undo', 'redo', 'sample', 'layout', 'template', 'datum', 'rkb', 'title', 'm', 'ft', 'mm', 'in',
  '"', '9-5/8"', '3-1/2', '2500', '2,500', '2.500', '2 500', '7', '-5', '0', '1e9', 'and', ',', ';', 'then', '\n', 'shoe', 'top', 'bottom', 'of', 'length', 'od', 'grade', 'L80',
  'spf', 'tvd', 'jts', 'joints', 'pup', 'x', '#', '()', '<b>', 'NaN', 'undefined', '__proto__', 'constructor', 'select', 'zoom in', 'labels off', 'paper a3', 'string 2', 'on'];

module.exports = [
  {
    name: 'L5X1 the text readers on the READ cases: tallies (delimiters, headings, units, fractions, decimal comma, counts, unknown names, cross-check), formation tops and joint lists',
    wp: WP, opts: false,
    run(app, assert) {
      const R = L5.READ;
      assert.ok(R.TABLE.length >= 15 && R.TOPS.length >= 12 && R.JOINTS.length >= 10, 'reader cases');
      R.TABLE.forEach((c) => {
        assert.ok(!c.rows || c.unit === 'm' || c.unit === 'ft', c.id + ': the unit of its lengths');
        const E = engines({ metric: !!c.env.metric, dc: c.dc !== undefined ? c.dc : !!c.env.dc }), r = plain(E.C.readTable(c.text, c.env)), what = c.id;
        if (c.err) { assert.strictEqual(r.ok, false, what + ': refused'); assert.ok(r.issues.some((x) => x.code === c.err), what + ': ' + c.err + ' (' + JSON.stringify(r.issues) + ')'); }
        else assert.strictEqual(r.ok, !c.unknown, what + ': ok (' + JSON.stringify(r.issues) + ')');
        if (c.rows) {
          assert.strictEqual(r.rows.length, c.rows.length, what + ': rows');
          c.rows.forEach(([kind, len, count], i) => {
            assert.strictEqual(r.rows[i].kind, kind, what + ': kind ' + i);
            const want = c.unit === 'm' ? len / FT : len;
            assert.ok(near(r.rows[i].len_ft, want, 1e-9), what + ': length ' + i + ' ' + r.rows[i].len_ft + ' vs ' + want);
            if (count !== undefined) assert.strictEqual(r.rows[i].count, count, what + ': count ' + i);
          });
        }
        if (c.od) c.od.forEach((d, i) => assert.ok(near(r.rows[i].od_in, d, 1e-9), what + ': od ' + i));
        if (c.unknown) assert.deepStrictEqual(r.unknown, c.unknown, what + ': unknown names for a kind picker');
        if (c.candidates) assert.deepStrictEqual(r.rows[0].candidates, c.candidates, what + ': candidates');
        if (c.check !== undefined) assert.strictEqual(r.check.length, c.check, what + ': depth cross-check');
        if (c.header !== undefined) assert.strictEqual(r.header, c.header, what + ': heading row');
        if (c.decimalComma !== undefined) assert.strictEqual(r.decimalComma, c.decimalComma, what + ': decimal comma');
        if (c.x) assert.ok(c.x(r), what + ': own check');
        r.rows.forEach((row) => { if (row.row) { assert.ok(row.row.len_ft > 0, what + ': a row has a length'); if (!row.row.wt_ppf) assert.strictEqual(row.row.id_in, undefined, what + ': no ID invented'); } });
        [].concat(r.issues.map((x) => x.text), r.notes).forEach((t) => assert.ok(typeof t === 'string' && t.length < 300 && !/NaN|undefined|[<>]/.test(t), what + ': plain text: ' + t));
      });
      // a tally whose numbers say 2,500 both ways: the app setting decides and a note says so
      let E = engines({ metric: true, dc: false }), r = plain(E.C.readTable('Item\tLength (m)\nTubing\t2,500\nPacker\t2,100', { metric: true }));
      assert.ok(r.ok && r.dcHow === 'ambiguous' && near(r.rows[0].len_ft, 2500 / FT) && r.notes.some((n) => /two ways/.test(n)), 'ambiguous marks: the setting and a note');
      E = engines({ metric: true, dc: true }); r = plain(E.C.readTable('Item\tLength (m)\nTubing\t2,500\nPacker\t2,100', { metric: true }));
      assert.ok(r.ok && near(r.rows[0].len_ft, 2.5 / FT), 'with the 1,5 option the same cells are 2.5 m');
      // aliases picked for unknown names are used
      E = engines({ metric: false, dc: false }); r = plain(E.C.readTable('widget\t3\ntubing\t31', { metric: false, aliases: { widget: 'nipple' } }));
      assert.ok(r.ok && r.rows[0].kind === 'nipple' && r.rows[0].how === 'alias', 'an alias picked once');

      R.TOPS.forEach((c) => {
        const E2 = engines({ metric: !!c.env.metric, dc: !!c.env.dc }), t = plain(E2.C.readTops(c.text, c.env)), what = c.id;
        if (c.err) { assert.strictEqual(t.ok, false, what + ': refused'); assert.ok(t.issues.some((x) => x.code === c.err), what + ': ' + c.err + ' (' + JSON.stringify(t.issues) + ')'); return; }
        assert.ok(t.ok, what + ': ' + JSON.stringify(t.issues));
        assert.strictEqual(t.tops.length, c.tops.length, what + ': tops');
        c.tops.forEach(([name, top, bot, rock], i) => {
          assert.strictEqual(t.tops[i].name, name, what + ': name ' + i);
          const topFt = c.unit === 'm' ? top / FT : top;
          assert.ok(near(t.tops[i].top_ft, topFt, 1e-9), what + ': top ' + i + ' ' + t.tops[i].top_ft + ' vs ' + topFt);
          if (bot === null) assert.strictEqual(t.tops[i].bot_ft, null, what + ': no bottom'); else assert.ok(near(t.tops[i].bot_ft, bot, 1e-9), what + ': bottom');
          assert.strictEqual(t.tops[i].rock, rock, what + ': rock ' + i);
        });
      });
      R.JOINTS.forEach((c) => {
        const E3 = engines({ metric: !!c.env.metric, dc: !!c.env.dc }), j = plain(E3.C.readJoints(c.text, c.env)), what = c.id;
        if (c.err) { assert.strictEqual(j.ok, false, what + ': refused'); assert.ok(j.issues.some((x) => x.code === c.err), what + ': ' + c.err); return; }
        assert.ok(j.ok, what + ': ' + JSON.stringify(j.issues));
        const want = c.lens_ft || c.lens_m.map((x) => x / FT);
        assert.strictEqual(j.count, want.length, what + ': count');
        want.forEach((x, i) => assert.ok(near(j.lens_ft[i], x, 1e-9), what + ': joint ' + i));
        assert.ok(near(j.total_ft, want.reduce((p, q) => p + q, 0), 1e-9), what + ': total');
        if (c.assumed) assert.strictEqual(j.assumed, c.assumed, what + ': assumed unit said');
      });
    },
  },
  {
    name: 'L5X2 describe: the command lines rebuild the same model on a blank schematic (wells A, B, dual, two packers, every field) in both systems and with the 1,5 option',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = contexts();
      const models = { A: () => plain(FX.FIX.wellA), B: () => plain(FX.FIX.wellB), DUAL: (E) => plain(L5.MODELS.DUAL(E.S)), TWO: (E) => plain(L5.MODELS.TWO(E.S)), RICH: (E) => plain(rich(E.S, E.L)) };
      let n = 0;
      [false, true].forEach((m) => [false, true].forEach((dc) => {
        const E = ctx(m, dc);
        Object.keys(models).forEach((k) => {
          const M = freeze(models[k](E)), before = canon(M), what = k + (m ? ' metric' : ' imperial') + (dc ? ' 1,5' : '');
          const d = plain(E.C.describe(M, { metric: m }));
          assert.strictEqual(canon(M), before, what + ': describe does not change the model');
          assert.ok(d.ok && d.lines.length > 3 && d.text === d.lines.join('\n'), what + ': lines');
          assert.deepStrictEqual(d.left, [], what + ': nothing left out');
          d.lines.forEach((l) => { assert.ok(!/NaN|undefined|Infinity|\[object/.test(l), what + ': ' + l); if (m) assert.ok(!UA10.test(ownWords(l)), what + ': Metric line without an imperial unit: ' + l); });
          const R = plain(E.C.plan(freeze(plain(E.S.blank())), d.text, { metric: m }));
          assert.ok(R.ok && !R.ask, what + ': the lines rebuild it: ' + R.lines.filter((l) => l.kind !== 'do' && l.kind !== 'note').map((l) => l.text).join(' | '));
          const out = []; diff(shape(E.S.normalize(plain(M)).M), shape(R.M2), '', out);
          assert.deepStrictEqual(out, [], what + ': the same model');
          // the text carries its units: read on a page in the other unit system it builds the same model
          const O = ctx(!m, dc), R2 = plain(O.C.plan(freeze(plain(O.S.blank())), d.text, { metric: !m }));
          assert.ok(R2.ok, what + ': read in the other unit system');
          const out2 = []; diff(shape(R.M2), shape(R2.M2), '', out2); assert.deepStrictEqual(out2, [], what + ': same model in the other unit system');
          // a fixed point
          assert.strictEqual(plain(E.C.describe(R.M2, { metric: m })).text, d.text, what + ': describing the rebuilt model gives the same lines');
          n++;
        });
      }));
      assert.strictEqual(n, 20);
      // a blank model, and no model
      const E = ctx(true, false);
      let d = plain(E.C.describe(E.S.blank(), { metric: true })); assert.ok(d.ok, 'a blank model');
      assert.ok(plain(E.C.plan(freeze(plain(E.S.blank())), d.text, { metric: true })).ok, 'its lines apply');
      d = plain(E.C.describe(null, {})); assert.ok(!d.ok && d.left.length === 1 && d.text === '', 'no model');
      // a row kind the catalogue does not know (kept by the engine) is written with its key in brackets and comes back
      const M = plain(FX.FIX.wellB); M.strings[4].rows.splice(3, 0, { id: 'r999', kind: 'mystery', name: 'Mystery tool', len_ft: 3 });
      d = plain(E.C.describe(M, { metric: true }));
      assert.ok(d.left.length === 0 && d.lines.some((l) => /^\[mystery\] at 2400 m/.test(l)), 'an unknown kind: ' + JSON.stringify(d.lines.filter((l) => /myst/i.test(l))));
      const RM = plain(E.C.plan(freeze(plain(E.S.blank())), d.text, { metric: true }));
      assert.ok(RM.ok && RM.M2.strings[4].rows.some((r) => r.kind === 'mystery' && r.name === 'Mystery tool' && near(r.len_ft, 3)), 'rebuilt with its kind');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'L5X3 complete: at most 8 suggestions, each the whole new box text; starters, item names, references from the model, sample and template keys',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), B = plain(FX.FIX.wellB), C = E.C, txt = (a) => a.map((x) => x.text);
      const check = (input, o, what) => {
        const a = plain(C.complete(input, o));
        assert.ok(Array.isArray(a) && a.length <= 8, what + ': at most 8');
        const inp = String(input == null ? '' : input), head = inp.slice(0, Math.max(inp.lastIndexOf('\n'), inp.lastIndexOf(';')) + 1);
        a.forEach((x) => { assert.ok(typeof x.text === 'string' && x.text.indexOf(head) === 0 && typeof x.label === 'string' && x.label && typeof x.kind === 'string', what + ': ' + JSON.stringify(x)); assert.ok(!/NaN|undefined|[<>]/.test(x.label), what + ': plain label'); });
        assert.strictEqual(new Set(txt(a)).size, a.length, what + ': no repeats');
        return a;
      };
      let a = check('', { metric: true }, 'empty'); assert.ok(a.length >= 5 && txt(a).indexOf('packer at ') !== -1, 'starters');
      a = check('pac', { metric: true }, 'pac'); assert.ok(txt(a).indexOf('packer at ') !== -1, 'packer: ' + JSON.stringify(txt(a)));
      a = check('land', { metric: true }, 'land'); assert.ok(txt(a).some((t) => /^landing nipple/.test(t)), 'landing nipple');
      a = check('nipple 50 m above the p', { metric: true, model: B }, 'ref'); assert.ok(txt(a).indexOf('nipple 50 m above the production packer ') !== -1 && txt(a).indexOf('nipple 50 m above the pbtd ') !== -1, 'references: ' + JSON.stringify(txt(a)));
      a = check('delete the sl', { metric: true, model: B }, 'delete'); assert.ok(txt(a).some((t) => /sleeve/.test(t)), 'a row of the model: ' + JSON.stringify(txt(a)));
      // every row suggestion, finished into a command, acts on a row of its own kind
      a = check('delete the ', { metric: true, model: B }, 'all rows'); assert.ok(a.filter((x) => x.kind === 'ref').length >= 5, 'one per tool kind');
      a.filter((x) => x.kind === 'ref').forEach((x) => {
        const R = plain(E.C.plan(freeze(plain(B)), x.text.trim(), { metric: true }));
        assert.ok(R.ok && !R.ask, x.text + ': resolves (' + R.lines.map((l) => l.text).join(' | ') + ')');
        const gone = B.strings[4].rows.filter((r) => r.kind !== 'tubing' && !R.M2.strings[4].rows.some((q) => q.id === r.id));      // pipe runs that merged are not counted
        assert.ok(gone.length === 1 && E.C.parse('add ' + x.label + ' at 100 m', { metric: true }).cmds[0].args.key === gone[0].kind, x.text + ': the row it came from');
      });
      a = check('sample ', { metric: true }, 'sample'); Object.keys(E.L.SAMPLES).forEach((k) => assert.ok(txt(a).indexOf('sample ' + k) !== -1, 'sample ' + k));
      a = check('template ', { metric: true }, 'template'); Object.keys(E.L.TEMPLATES).forEach((k) => assert.ok(txt(a).indexOf('template ' + k) !== -1, 'template ' + k));
      a = check('packer at 2500 m\npac', { metric: true }, 'second line'); assert.ok(txt(a).indexOf('packer at 2500 m\npacker at ') !== -1, 'the lines before stay');
      a = check('packer at 2500 m; ni', { metric: false }, 'after ;'); assert.ok(txt(a).some((t) => t.indexOf('packer at 2500 m; ') === 0 && /nipple/.test(t)), 'after a semicolon');
      check('zzzzzz qqq', { metric: true }, 'nothing'); check(null, {}, 'null'); check('x'.repeat(5000), { metric: true }, 'long');
      // a suggestion that is a whole command reads
      a = check('pac', { metric: true }, 'pac'); a.forEach((x) => { const P = plain(C.parse(x.text + '2500 m', { metric: true })); assert.ok(P.ok || P.errors.length, 'parses: ' + x.text); });
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'L5X4 seeded fuzz: random text and mutated phrases never throw, never return a changed model without ok:true and never change the model given',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = contexts();
      const rand = rng(20261222), pick = (a) => a[Math.floor(rand() * a.length)];
      const bases = ['A', 'B', 'blank'], texts = L5.CASES.map((c) => c.t).concat(FX.PHRASES.map((p) => p.t)).concat(L5.WELLS.map((w) => w.text));
      const models = {};
      const modelOf = (E, k, key) => { const id = key + k; if (!models[id]) models[id] = freeze(plain(k === 'blank' ? E.S.blank() : FX.FIX[k === 'A' ? 'wellA' : 'wellB'])); return models[id]; };
      let n = 0, applied = 0;
      for (let i = 0; i < 1500; i++) {
        let t;
        const mode = rand();
        if (mode < 0.35) { t = ''; const k = 1 + Math.floor(rand() * 8); for (let j = 0; j < k; j++) t += (j ? ' ' : '') + pick(WORDS); }
        else if (mode < 0.7) {
          t = pick(texts);
          const ops = 1 + Math.floor(rand() * 3);
          for (let j = 0; j < ops; j++) {
            const p = Math.floor(rand() * (t.length + 1)), r = rand();
            if (r < 0.3) t = t.slice(0, p) + t.slice(p + 1);
            else if (r < 0.6) t = t.slice(0, p) + pick(WORDS) + t.slice(p);
            else if (r < 0.8) t = t.slice(0, p) + String.fromCharCode(32 + Math.floor(rand() * 95)) + t.slice(p);
            else { const w = t.split(' '); const a = Math.floor(rand() * w.length), b = Math.floor(rand() * w.length); const x = w[a]; w[a] = w[b]; w[b] = x; t = w.join(' '); }
          }
        } else { t = ''; const k = Math.floor(rand() * 40); for (let j = 0; j < k; j++) t += String.fromCharCode(rand() < 0.1 ? 10 : 32 + Math.floor(rand() * 95)); }
        const m = rand() < 0.5, dc = rand() < 0.3, E = ctx(m, dc), base = pick(bases), M = modelOf(E, base, (m ? 'm' : 'i') + (dc ? 'c' : 'p')), before = canon(M), what = 'fuzz ' + i + ' ' + JSON.stringify(t).slice(0, 120);
        const e = { metric: m, sel: rand() < 0.3 ? ['r6'] : [], pageCmds: rand() < 0.3 ? ['zoom', 'select', 'view'] : undefined };
        let P, R;
        try { P = plain(E.C.parse(t, e)); R = plain(E.C.plan(M, t, e)); } catch (err) { assert.fail(what + ': threw ' + (err && err.stack)); }
        assert.strictEqual(canon(M), before, what + ': the model given is not changed');
        assert.ok(P && typeof P.ok === 'boolean' && Array.isArray(P.cmds) && Array.isArray(P.errors), what + ': parse shape');
        assert.ok(R && typeof R.ok === 'boolean' && Array.isArray(R.lines), what + ': plan shape');
        if (!R.ok) assert.strictEqual(R.M2, null, what + ': no model without ok');
        if (R.M2) { assert.strictEqual(R.ok, true, what + ': a model only with ok'); applied++; const v = E.S.validate(R.M2); assert.ok(v.ok, what + ': a valid model: ' + JSON.stringify(v.errors).slice(0, 200)); }
        if (!P.ok) assert.ok(P.errors.length > 0 && P.errors.every((x) => typeof x.code === 'string' && typeof x.text === 'string'), what + ': errors with codes');
        R.lines.forEach((l) => assert.ok(typeof l.text === 'string' && l.text.length < 300 && !/[<>]/.test(l.text.replace(/"[^"]*"/g, '')), what + ': plain line'));
        assert.ok(!R.lines.some((l) => /could not be run/.test(l.text)), what + ': no command threw inside plan (' + R.lines.map((l) => l.text).join(' | ') + ')');
        if (i % 5 === 0) {
          try { E.C.readTable(t, { metric: m }); E.C.readTops(t, { metric: m }); E.C.readJoints(t, { metric: m }); E.C.complete(t, { metric: m, model: M }); } catch (err) { assert.fail(what + ': a reader threw ' + (err && err.stack)); }
        }
        n++;
      }
      assert.strictEqual(n, 1500);
      assert.ok(applied > 20, 'some fuzz entries are whole commands that apply: ' + applied);
      ['mp', 'ip', 'mc', 'ic'].forEach((k) => { const E = ctx(k[0] === 'm', k[1] === 'c'); assert.deepStrictEqual(errors(E), [], 'no console error'); });
    },
  },
  {
    name: 'L5X5 family words with a larger catalogue: a string named "the tubing" or "the liner" stays the string when rows are named "Tubing anchor" or "Liner hanger"',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), S = E.S;
      const add = (k, cat, name, syn, len, roles) => { E.L.ENTRIES[k] = { key: k, cat, name, syn, sym: 'generic', len_ft: len, roles, fields: [] }; };
      add('anchor', 'packers', 'Tubing anchor', ['tubing anchor', 'anchor'], 3, ['tubing']);
      add('thanger', 'wellhead', 'Tubing hanger', ['tubing hanger'], 1, ['tubing']);
      add('lhanger', 'liner', 'Liner hanger', ['liner hanger'], 10, ['casing']);
      let M = plain(FX.FIX.wellA);
      const run = (x) => { assert.ok(x.ok, JSON.stringify(x.error)); M = x.M; };
      run(S.op.placeAt(M, 's5', { kind: 'anchor' }, 7000, { mode: 'fit' }));
      run(S.op.insertRow(M, 's5', 0, { kind: 'thanger' }, { mode: 'fit' }));
      run(S.op.insertRow(M, 's4', 0, { kind: 'lhanger' }, { mode: 'fit' }));
      M = freeze(plain(M));
      const e = { metric: false }, P = (t) => plain(E.C.plan(M, t, e)), bot = (R, sid) => S.depths(R.M2).byString[sid].bot;
      let R = P('set bottom of the tubing to 7700 ft'); assert.ok(R.ok && near(bot(R, 's5'), 7700), 'the string bottom: ' + R.lines.map((l) => l.text).join(' | '));
      R = P('set grade of the tubing to N80'); assert.ok(R.ok, 'grade of the string');
      const s5 = R.M2.strings[4]; assert.strictEqual(s5.pipe.grade, 'N80', 'the string pipe');
      assert.ok(!s5.rows.filter((r) => r.kind === 'anchor')[0].grade, 'the anchor row keeps its fields');
      R = P('set hole of the liner to 8-1/2"'); assert.ok(R.ok && R.M2.strings[3].hole_in === 8.5, 'the liner string');
      R = P('nipple 10 ft below the tubing anchor'); assert.ok(R.ok, 'the anchor row by its whole name');
      R = P('delete the anchor'); assert.ok(R.ok && !R.M2.strings[4].rows.some((r) => r.kind === 'anchor'), 'the anchor row');
      R = P('packer 20 ft above the liner top'); assert.ok(R.ok, 'the liner top is a reference, not a row: ' + R.lines.map((l) => l.text).join(' | '));
      R = P('tubing to 7700 ft'); assert.ok(R.ok && near(bot(R, 's5'), 7700), 'tubing to');
      // "the hanger" is searched on the tubing first (the active string): its hanger is at the top, so 10 ft above it is out of the string
      R = P('nipple 10 ft above the hanger'); assert.deepStrictEqual(R.errors.map((x) => x.code), ['OUT_ABOVE'], 'the tubing hanger');
      R = P('nipple 10 ft below the hanger'); assert.ok(R.ok, 'below the tubing hanger');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'L5X6 space out: a refusal without op.spaceOut; with the section 4.2 operation the plan calls it with the typed pups and shows its notes',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), S = E.S, M = freeze(plain(FX.FIX.wellB)), keep = S.op.spaceOut;
      delete S.op.spaceOut;
      let R = plain(E.C.plan(M, 'space out to 2481 m', { metric: true }));
      assert.ok(!R.ok && R.errors[0].code === 'UNKNOWN_VERB' && R.M2 === null, 'refused');
      const calls = [];
      S.op.spaceOut = function (W, sid, md, pups, opts) { calls.push({ sid, md, pups: pups ? pups.slice() : pups }); return S.op.setBottom(W, sid, md, opts); };
      try {
        R = plain(E.C.plan(M, 'space out to 2481 m with 2.44, 1.22 m pups', { metric: true }));
        assert.ok(R.ok, R.lines.map((l) => l.text).join(' | '));
        assert.strictEqual(calls.length, 1); assert.strictEqual(calls[0].sid, 's5'); assert.ok(near(calls[0].md, 2481 / FT), 'depth');
        assert.ok(near(calls[0].pups[0], 2.44 / FT) && near(calls[0].pups[1], 1.22 / FT), 'pups in feet');
        assert.ok(R.lines.some((l) => /Space out Tubing to 2,481\.00 m/.test(l.text)), 'the preview says it');
        assert.ok(near(S.depths(R.M2).byString.s5.bot, 2481 / FT), 'the bottom');
        R = plain(E.C.plan(M, 'space out to 2481 m', { metric: true })); assert.ok(R.ok && calls[1].pups === undefined, 'no pups: the operation chooses');
      } finally { if (keep) S.op.spaceOut = keep; else delete S.op.spaceOut; }
    },
  },
  {
    name: 'L5X7 Metric text: no token of the metric sweep in any lane case, error message or describe line in Metric',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = contexts();
      let n = 0;
      const models = { A: () => FX.FIX.wellA, B: () => FX.FIX.wellB, blank: (E) => E.S.blank() };
      L5.CASES.concat(FX.PHRASES.map((p) => ({ id: p.id, t: p.t, dc: p.dc }))).forEach((c) => {
        [false, true].forEach((dc) => Object.keys(models).forEach((k) => {
          const E = ctx(true, dc && !!c.dc), M = freeze(plain(models[k](E))), e = { metric: true, sel: ['r6'] };
          const P = plain(E.C.parse(c.t, e)), R = plain(E.C.plan(M, c.t, e));
          P.errors.map((x) => x.text).concat(R.lines.map((l) => l.text)).forEach((t) => { assert.ok(!UA10.test(ownWords(t)), c.id + ' on ' + k + ': ' + t); n++; });
        }));
      });
      assert.ok(n > 1000, 'lines checked: ' + n);
      const E = ctx(true, false);
      E.C.HELP.forEach((h) => h.lines.forEach((l) => assert.ok(!UA10.test(ownWords(l)), 'HELP: ' + l)));
      E.C.EXAMPLES.forEach((l) => assert.ok(!UA10.test(ownWords(l)), 'EXAMPLES: ' + l));
    },
  },
  {
    name: 'L5X8 describe on a larger catalogue: every entry comes back with its own kind; view and well-data fields round trip; what commands cannot say is in left',
    wp: WP, opts: false,
    run(app, assert) {
      [false, true].forEach((m) => [false, true].forEach((dc) => {
        const E = engines({ metric: m, dc }); enlarge(E);
        const S = E.S, what = (m ? 'metric' : 'imperial') + (dc ? ' 1,5' : '');
        let M = S.blank();
        const run = (x, w) => { assert.ok(x.ok, what + ' ' + w + ': ' + JSON.stringify(x.error)); M = x.M; return x; };
        run(S.op.addString(M, { role: 'casing', kind: 'production', pipe: { kind: 'casing', od_in: 9.625, wt_ppf: 47, id_in: 8.681, jt_ft: 40 }, bot_ft: 12000 }), 'casing');
        const t = run(S.op.addString(M, { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, wt_ppf: 9.3, id_in: 2.992, jt_ft: 31 }, bot_ft: 11000 }), 'tubing').sel[0];
        const keys = Object.keys(E.L.ENTRIES).filter((k) => !E.L.ENTRIES[k].pipe);
        keys.forEach((k, i) => run(S.op.placeAt(M, t, { kind: k }, 500 + i * 400, { mode: 'fit' }), k));
        run(S.op.setRef(M, { water_ft: 400, offshore: true }), 'ref');
        run(S.op.setView(M, { marks: false, rock: false, numbers: false, barriers: true }), 'view');
        const s0 = M.strings[1], pk = s0.rows.filter((r) => r.kind === 'packer')[0];
        run(S.op.updateRow(M, t, pk.id, { opts: { size_in: 7 }, pen: '2 x 1/4 in lines' }, { mode: 'fit' }), 'row fields');
        M = freeze(plain(M));
        const d = plain(E.C.describe(M, { metric: m }));
        assert.deepStrictEqual(d.left, [], what + ': nothing left');
        const R = plain(E.C.plan(freeze(plain(S.blank())), d.text, { metric: m }));
        assert.ok(R.ok, what + ': rebuilds: ' + R.lines.filter((l) => l.kind === 'error').map((l) => l.text).join(' | '));
        assert.deepStrictEqual(R.M2.strings[1].rows.map((r) => r.kind), M.strings[1].rows.map((r) => r.kind), what + ': every row with its own kind');
        const out = []; diff(shape(S.normalize(plain(M)).M), shape(R.M2), '', out); assert.deepStrictEqual(out, [], what + ': the same model');
        // what the commands cannot say: named in left, the rest still rebuilds
        const X = plain(M);
        X.sheet.parts.rock = false; X.surface = { kind: 'tree', size: '', rating_psi: null, note: '' }; X.revs = [{ rev: 'A', status: 'Issued', desc: 'first', by: 'AB', date: '2026-12-01', snap: null }];
        X.asm = [{ id: 'a1' }]; X.ignore = ['LEN_NOMINAL:r5']; X.forms = [{ id: 'f9', name: 'Top B', top_ft: 9000, bot_ft: null, rock: 'sandstone' }];
        const d2 = plain(E.C.describe(X, { metric: m })), L2 = d2.left.join(' | ');
        ['parts shown on the drawing sheet', 'surface equipment', '1 issued revision', '1 assembly record', '1 dismissed check', 'comes back as the rock type'].forEach((w) => assert.ok(L2.indexOf(w) !== -1, what + ': left names ' + w + ' (' + L2 + ')'));
        assert.ok(plain(E.C.plan(freeze(plain(S.blank())), d2.text, { metric: m })).ok, what + ': the rest rebuilds');
      }));
    },
  },
  {
    name: 'L5X9 (app) describe round trip, the readers and complete with the real units layer, number format and import helpers, in Metric with the 1,5 option',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, C = W.WTS_schem_cmd, S = W.WTS_schem;
      assert.ok(C && S && typeof C.describe === 'function', 'the L5 API is in the app build');
      [['metric', true], ['metric', false], ['imperial', true], ['imperial', false]].forEach(([sys, dc]) => {
        U.setSystem(sys); W.WTS_a11y.decimalComma(dc);
        const m = sys === 'metric', what = sys + (dc ? ' 1,5' : '');
        ['wellA', 'wellB'].forEach((k) => {
          const M = plain(FX.FIX[k]), d = plain(C.describe(M, { metric: m }));
          assert.ok(d.ok && d.left.length === 0, what + ' ' + k + ': described');
          const R = plain(C.plan(plain(S.blank()), d.text, { metric: m }));
          assert.ok(R.ok, what + ' ' + k + ': rebuilds: ' + R.lines.filter((l) => l.kind === 'error').map((l) => l.text).join(' | '));
          const out = []; diff(shape(S.normalize(M).M), shape(R.M2), '', out); assert.deepStrictEqual(out, [], what + ' ' + k + ': same model');
          if (m) d.lines.forEach((l) => assert.ok(!UA10.test(ownWords(l)), what + ': ' + l));
        });
        const T = plain(C.readTable(dc ? 'Item;Length (m)\nTubing;2400,5\nPacker;2,1' : 'Item\tLength (m)\nTubing\t2400.5\nPacker\t2.1', { metric: m }));
        assert.ok(T.ok && near(T.rows[0].len_ft, 2400.5 / FT) && T.rows[1].kind === 'packer', what + ': readTable ' + JSON.stringify(T.issues));
        const O = plain(C.readTops(dc ? 'Cap shale 2950,5 m\nExample sand 3040 m' : 'Cap shale 2950.5 m\nExample sand 3040 m', { metric: m }));
        assert.ok(O.ok && near(O.tops[0].top_ft, 2950.5 / FT) && O.tops[1].name === 'Example sand', what + ': readTops ' + JSON.stringify(O.issues));
        const J = plain(C.readJoints(dc ? '9,45; 9,52 m' : '9.45, 9.52 m', { metric: m }));
        assert.ok(J.ok && J.count === 2 && near(J.lens_ft[0], 9.45 / FT), what + ': readJoints');
        const A = plain(C.complete('pac', { metric: m })); assert.ok(A.some((x) => x.text === 'packer at '), what + ': complete');
      });
      U.setSystem('imperial'); W.WTS_a11y.decimalComma(false);
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error');
    },
  },
];
