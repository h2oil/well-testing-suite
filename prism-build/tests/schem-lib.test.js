// Release 6.0 — Well Schematic Builder catalogue, WTS_schem_lib (docs/WELL-SCHEMATIC-PLAN.md section 5, D7; fixture _schem-shapes.js
// LIB_W0 / SYMBOL_KEYS / SHAPE.entry; lane fixture _schem-l2.js). Wave 0 wrote these five tests for the 12-entry slice; wave 1 (lane L2)
// keeps each one's subject and checks the full catalogue (the lane's own files are schem-l2-*.test.js).
//
//   LB1  alone in a smoke-shaped context: loads, self-test silent, the plan API of both waves; the 12 wave-0 entries keep their keys,
//        names, pipe flags, symbols and placeholder lengths; every entry has the SHAPE.entry keys, a frozen symbol key, valid roles, fields
//        that the FIELDS table describes, lower-case synonyms and no dimension (plan D7); a placeholder length only where a row is a tool;
//        23 categories; rocks with groups and described patterns; at least 6 layouts, 13 templates, 8 samples; nothing built without the
//        other modules
//   LB2  names: exact synonyms (the short forms), any case and punctuation; a unique prefix; a prefix shared by several entries lists
//        them, the closer match first; a five-letter typo comes back as 'fuzzy'; short or unknown words find nothing
//   LB3  pipeSpec / sizes read WTS_tubulars only: the row within 0.002 in; a weight is never picked (several weights → the OD alone);
//        unknown size / weight / type → null; no WTS_tubulars → null; byCat / entry / search
//   LB4  the two wave-0 samples built by code: valid models that normalize without a fix; every pipe row is a WTS_tubulars row; tools
//        carry placeholder lengths (lenNom) and no size or rating; 'Example well B-2' sits on round metres (packer top exactly 2500 m,
//        shoes 60 / 600 / 2700 / 3300 m, liner top 2600 m); no model engine or no WTS_tubulars → build() is null
//   LB5  the land4 layout and the natural-flow template through the engine: land4 gives four casing strings outer → inner with the
//        wave-0 shoes; the template fits a string to its bottom (the valve 500 ft below the top, the guide at the very bottom)
'use strict';

const WP = 'WSB-W1';
const FX = require('./_schem-shapes.js');
const L2 = require('./_schem-l2.js');
const { engines, errors, plain, canon, freeze } = require('./_schem-env.js');
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const keys = (r) => plain(r).map((x) => x.key);
const isPipe = (L, kind) => !!(L.entry(kind) && L.entry(kind).pipe);
const kinds2 = (s) => s.rows.map((r) => r.kind);

module.exports = [
  {
    name: 'LB1 lib alone in a smoke-shaped context: API of both waves, the 12 wave-0 entries unchanged, every entry well-formed (D7), categories, rocks, layouts, templates, samples',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ['40-calc-schem-lib.js'], smoke: true }), L = E.L;
      assert.deepStrictEqual(errors(E), [], 'no console.error at load (self-test)');
      const A = FX.API.WTS_schem_lib;
      A.fn.w0.concat(A.fn.w1).forEach((n) => assert.strictEqual(typeof L[n], 'function', 'WTS_schem_lib.' + n));
      Object.keys(A.val.w0).concat(Object.keys(A.val.w1)).forEach((n) => assert.ok(L[n] && typeof L[n] === 'object', 'WTS_schem_lib.' + n));
      // the wave-0 slice: same keys, names, pipe flags, symbols and placeholder lengths (the fixed wells, the page tests and the engine tests read them)
      FX.LIB_W0.keys.forEach((k) => {
        const e = L.ENTRIES[k];
        assert.ok(e && e.key === k, k + ' is still an entry');
        assert.strictEqual(!!e.pipe, FX.LIB_W0.pipe.includes(k), k + ' pipe flag'); assert.strictEqual(e.sym, FX.LIB_W0.sym[k], k + ' symbol');
        assert.strictEqual(e.name, L2.W0[k][0], k + ' name'); assert.strictEqual(L2.W0[k][1] === null ? !('len_ft' in e) : e.len_ft === L2.W0[k][1], true, k + ' placeholder length');
      });
      const all = Object.keys(L.ENTRIES), sym = new Set(FX.SYMBOL_KEYS);
      assert.ok(all.length >= 140 && all.length <= 200, 'about 150 entries (' + all.length + ')');
      all.forEach((k) => {
        const e = L.ENTRIES[k];
        FX.SHAPE.entry.forEach((f) => assert.ok(f in e, k + ' has ' + f));
        Object.keys(e).forEach((f) => assert.ok(FX.SHAPE.entry.includes(f) || FX.SHAPE.entryOptional.includes(f) || ['table', 'end', 'states', 'floatEq', 'also', 'surface', 'line'].includes(f), k + ': ' + f + ' is a known entry key'));
        assert.strictEqual(e.key, k); assert.ok(/^[a-z][a-z0-9]*$/.test(k), k + ': a plain key');
        assert.ok(sym.has(e.sym), k + ': symbol ' + e.sym + ' is a frozen key');
        assert.ok(typeof e.name === 'string' && e.name.length > 1 && e.name.length <= 60 && Array.isArray(e.syn) && e.syn.length >= 2, k + ' name and synonyms');
        assert.ok(/^[A-Z]{1,8}$/.test(e.abbr), k + ': abbreviation ' + e.abbr);
        assert.ok(Array.isArray(e.roles) && e.roles.every((r) => FX.SHAPE.enums.role.includes(r)), k + ' roles');
        assert.ok(L.CATS.some((c) => c.key === e.cat), k + ': category ' + e.cat + ' exists');
        e.syn.forEach((s) => assert.strictEqual(s, s.toLowerCase(), k + ' lower case: ' + s));
        ['od_in', 'id_in', 'wt_ppf', 'rating_psi', 'sealBore_in', 'conn', 'grade', 'torque', 'drift_in'].forEach((f) => assert.ok(!(f in e), k + ' carries no ' + f + ' (plan D7)'));
        assert.ok(Array.isArray(e.fields), k + ' fields');
        e.fields.forEach((f) => { assert.ok(L.FIELDS[f], k + ': field ' + f + ' is described'); if (L.FIELDS[f].where === 'row') assert.ok(FX.SHAPE.rowOptional.includes(f), k + ': ' + f + ' is a row field'); });
        if (e.pipe) { assert.ok(!('len_ft' in e), k + ': a pipe run has no placeholder length'); assert.ok(FX.SHAPE.enums.role.includes(e.role), k + ' role'); }
        else if (e.surface || e.line) { assert.deepStrictEqual(plain(e.roles), [], k + ': not a row'); assert.ok(!('len_ft' in e), k + ': no length'); }
        else assert.ok(e.len_ft > 0 && e.len_ft <= 40 && e.roles.length >= 1, k + ': a placeholder length (' + e.len_ft + ')');
        if (e.endOfLine) assert.ok(FX.SHAPE.enums.lineKinds.includes(e.endOfLine), k + ' line kind');
        if (e.surface) assert.ok(FX.SHAPE.enums.surfaceKind.includes(e.surface), k + ' surface kind');
        if (e.line) assert.ok(FX.SHAPE.enums.lineKinds.includes(e.line), k + ' line kind');
        if (e.opts) Object.keys(e.opts).forEach((o) => assert.ok(!/(_in|_ft|_psi|_ppf)$/.test(o), k + ': option ' + o + ' is not a dimension'));
      });
      // the FIELDS table: a label without a unit, a type, row fields are row fields
      Object.keys(L.FIELDS).forEach((f) => { const d = L.FIELDS[f]; assert.ok(d.label && !/\(|\bft\b|\bin\b|psi/.test(d.label.replace('(degrees)', '')), f + ' label: ' + d.label); assert.ok(['row', 'opts'].includes(d.where) && ['num', 'int', 'text', 'choice', 'size'].includes(d.type), f); });
      assert.strictEqual(L.CATS.length, 23); assert.strictEqual(new Set(L.CATS.map((c) => c.key)).size, 23, 'category keys unique');
      L.CATS.forEach((c) => assert.ok(/^[a-z]+$/.test(c.key) && c.name));
      // rocks: about 28 in groups, each pattern described; the six of wave 0 keep their keys and patterns
      assert.ok(L.ROCKS.length >= 26 && L.ROCKS.length <= 32, 'about 28 rock types (' + L.ROCKS.length + ')');
      const pats = new Set(L.PATTERNS.map((p) => p.key)), groups = new Set(L.ROCK_GROUPS.map((g) => g.key));
      L.ROCKS.forEach((r) => { assert.ok(r.key && r.name && pats.has(r.pat) && groups.has(r.group) && r.desc, 'rock ' + r.key); });
      assert.strictEqual(new Set(L.ROCKS.map((r) => r.key)).size, L.ROCKS.length, 'rock keys unique');
      [['sand', 'dots'], ['shale', 'dashes'], ['lime', 'bricks'], ['dolo', 'rhombs'], ['salt', 'crosses'], ['coal', 'solid']].forEach(([k, p]) => assert.strictEqual(L.ROCKS.filter((r) => r.key === k)[0].pat, p, 'wave-0 rock ' + k));
      L.PATTERNS.forEach((p) => assert.ok(/^[a-z_]+$/.test(p.key) && typeof p.desc === 'string' && p.desc.length > 8, 'pattern ' + p.key));
      assert.ok(Object.keys(L.LAYOUTS).length >= 6, 'at least 6 layouts'); assert.ok(Object.keys(L.TEMPLATES).length >= 13, 'at least 13 templates');
      assert.deepStrictEqual(Object.keys(L.SAMPLES), ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8', 'i9'], 'nine samples, the wave-0 keys first');
      assert.deepStrictEqual(['a1', 'b2'].map((k) => L.SAMPLES[k].name), FX.LIB_W0.samples, 'the wave-0 titles');
      // with nothing else loaded the samples and the pipe table answer null / empty, never a throw
      Object.keys(L.SAMPLES).forEach((k) => assert.strictEqual(L.SAMPLES[k].build(), null, k + ' without the engine'));
      assert.strictEqual(L.SAMPLES.d4.ctx(), null, 'no survey engine: no TVD');
      assert.strictEqual(L.pipeSpec(9.625, 47, 'casing'), null); assert.deepStrictEqual(plain(L.sizes('casing')), []);
      assert.deepStrictEqual(Object.keys(E.win).filter((k) => k !== 'WTS_schem_lib'), [], 'nothing else on window');
    },
  },
  {
    name: 'LB2 find: exact synonyms and short forms, a unique prefix, a shared prefix lists them all (closer first), a typo is fuzzy, short or unknown words find nothing',
    wp: WP, opts: false,
    run(app, assert) {
      const L = engines({ files: ['40-calc-schem-lib.js'] }).L;
      const one = (t, key, how) => { const r = plain(L.find(t)); assert.strictEqual(r.length, 1, JSON.stringify(t) + ' → ' + JSON.stringify(r)); assert.strictEqual(r[0].key, key, t); assert.strictEqual(r[0].how, how, t + ' how'); };
      L2.SHORT.forEach((r) => one(r[0], r[1], 'exact'));
      [['packer', 'packer'], ['Production Packer', 'packer'], ['liner', 'liner'], ['float shoe', 'shoe'], ['pup joint', 'pup'], ['landing nipple', 'nipple'], ['  Sliding   Sleeve ', 'sleeve'],
        ['wireline entry guide', 'guide'], ['tubing', 'tubing']].forEach((r) => one(r[0], r[1], 'exact'));
      Object.keys(L2.FAMILY).forEach((w) => one(w, L2.FAMILY[w], 'exact'));
      [['production pack', 'packer'], ['wireline entry', 'guide'], ['cross', 'xover'], ['sliding', 'sleeve'], ['side-pock', 'spm']].forEach((r) => one(r[0], r[1], 'prefix'));
      // a prefix shared by several entries: all listed, the closer match first
      const amb = plain(L.find('tub'));
      assert.ok(amb.length >= 2 && amb.every((x) => x.how === 'prefix'), 'tub: ' + JSON.stringify(amb));
      assert.ok(keys(amb).includes('tubing') && keys(amb).includes('sssv'), 'tub is the start of tubing and of a tubing-retrievable valve');
      assert.strictEqual(amb[0].key, 'tubing', 'the closer match first'); assert.ok(amb[0].score > amb[1].score);
      ['pack', 'pro', 'landing', 'wireline', 'nippl'].forEach((t) => assert.ok(L.find(t).length >= 2, t + ' is the start of several names'));
      assert.ok(keys(L.find('pro')).includes('packer') && keys(L.find('pack'))[0] === 'packer', 'the production packer is among them, first for "pack"');
      assert.strictEqual(keys(L.find('liners'))[0], 'liner', 'liners: the liner first (the start of "liner string"), the liner tools after it');
      [['packet', 'packer'], ['paker', 'packer'], ['sleve', 'sleeve'], ['tubng', 'tubing'], ['caseing', 'casing'], ['linner', 'liner'], ['prodution packer', 'packer'],
        ['landing niple', 'nipple']].forEach((r) => one(r[0], r[1], 'fuzzy'));
      ['', '   ', 'zzz', 'pkt', 'pakr', 'q', 'gizmo', 'packetty', 'the packer please', 'thingamajig'].forEach((t) => assert.deepStrictEqual(plain(L.find(t)), [], JSON.stringify(t) + ' finds nothing'));
      plain(L.find('p')).forEach((x) => assert.fail('a one-letter text is not a prefix search: ' + x.key));
      // a marked size is not part of the name: it comes back as a hint; a bare number stays (the command box asks for its mark)
      assert.deepStrictEqual(plain(L.find('9-5/8" production packer')), [{ key: 'packer', score: 1, how: 'exact', size_in: 9.625 }]);
      assert.deepStrictEqual(plain(L.find('production packer 7 in')).map((x) => [x.key, x.size_in]), [['packer', 7]]);
      assert.deepStrictEqual(plain(L.find('production packer 9.625')), [], 'a bare number stays in the name: nothing matches');
    },
  },
  {
    name: 'LB3 pipeSpec / sizes read WTS_tubulars only: within 0.002 in, a weight is never picked, unknown → null; entry / byCat / search',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js'] }), L = E.L, T = E.T;
      const row = (k) => { const r = T.find(k); return { od_in: r.od, id_in: r.id, wt_ppf: r.wt, drift_in: r.drift, key: r.key }; };
      assert.deepStrictEqual(plain(L.pipeSpec(9.625, 47, 'casing')), row('casing-9.625-47'));
      assert.deepStrictEqual(plain(L.pipeSpec(9.625, 47, 'casing')), { od_in: 9.625, id_in: 8.681, wt_ppf: 47, drift_in: 8.525, key: 'casing-9.625-47' }, 'the catalogue numbers');
      assert.deepStrictEqual(plain(L.pipeSpec(9.6259842, 47, 'casing')), row('casing-9.625-47'), '244.5 mm typed as inches is within 0.002 in: the catalogue OD is returned');
      assert.strictEqual(L.pipeSpec(9.63, 47, 'casing'), null, '0.005 in away is not that size');
      assert.deepStrictEqual(plain(L.pipeSpec(7, 29, 'liner')), row('liner-7-29')); assert.deepStrictEqual(plain(L.pipeSpec(3.5, 9.3, 'tubing')), row('tubing-3.5-9.3'));
      assert.deepStrictEqual(plain(L.pipeSpec(3.5, 9.3)), row('tubing-3.5-9.3'), 'type defaults to tubing');
      assert.deepStrictEqual(plain(L.pipeSpec(3.5, 9.25, 'tubing')), row('tubing-3.5-9.3'), 'a weight within 0.06 lb/ft'); assert.strictEqual(L.pipeSpec(3.5, 9, 'tubing'), null, 'no such weight');
      assert.deepStrictEqual(plain(L.pipeSpec(3.5, null, 'tubing')), { od_in: 3.5, id_in: null, wt_ppf: null, drift_in: null, key: null }, 'four weights exist: the size only, no weight picked');
      assert.deepStrictEqual(plain(L.pipeSpec(1.9, undefined, 'tubing')), row('tubing-1.9-2.9'), 'one weight exists for 1.9 in');
      assert.strictEqual(L.pipeSpec(5.5, 17, 'tubing'), null, '5-1/2 is not in the tubing table'); assert.deepStrictEqual(plain(L.pipeSpec(5.5, 17, 'casing')), row('casing-5.5-17'));
      assert.strictEqual(L.pipeSpec(5, 19.5, 'drillpipe').drift_in, null, 'drill pipe has no drift');
      [[NaN, 47, 'casing'], [null, 47, 'casing'], ['9.625', 47, 'casing'], [9.625, 47, 'conductor'], [9.625, 47, ''], [30, null, 'casing']].forEach((a) => assert.strictEqual(L.pipeSpec(a[0], a[1], a[2]), null, JSON.stringify(a)));
      const tub = plain(L.sizes('tubing'));
      assert.deepStrictEqual(tub.map((s) => s.od_in), [1.9, 2.375, 2.875, 3.5, 4, 4.5]); assert.deepStrictEqual(tub.map((s) => s.name), ['1.9"', '2-3/8"', '2-7/8"', '3-1/2"', '4"', '4-1/2"']);
      assert.deepStrictEqual(tub[3].weights, [7.7, 9.3, 10.3, 12.95]);
      const cas = plain(L.sizes('casing')), c958 = cas.filter((s) => s.od_in === 9.625)[0];
      assert.strictEqual(cas.length, 12); assert.strictEqual(c958.name, '9-5/8"'); assert.deepStrictEqual(c958.weights, [32.3, 36, 40, 43.5, 47, 53.5]);
      assert.strictEqual(cas.reduce((n, s) => n + s.weights.length, 0), T.casing.length, 'every casing row is in one size');
      assert.deepStrictEqual(plain(L.sizes('nothing')), []);
      // entry / byCat (its own entries, then those that list the category in `also`)
      assert.strictEqual(L.entry('packer').name, 'Production packer'); assert.strictEqual(L.entry('nope'), null); assert.strictEqual(L.entry('toString'), null); assert.strictEqual(L.entry(null), null);
      assert.deepStrictEqual(keys(L.byCat('tubulars')).slice(0, 3), ['tubing', 'pup', 'xover']);
      ['tubing', 'pup', 'xover', 'guide'].forEach((k) => assert.ok(keys(L.byCat('tubulars')).includes(k), 'tubulars holds ' + k));
      const own = L.byCat('testing').filter((e) => e.cat === 'testing'), also = L.byCat('testing').filter((e) => e.cat !== 'testing');
      assert.ok(own.length >= 15 && also.length >= 4 && also.every((e) => e.also.includes('testing')), 'testing: own entries, then the listed ones');
      assert.deepStrictEqual(keys(L.byCat('nothing')), []);
      L.CATS.forEach((c) => assert.ok(L.byCat(c.key).length >= 2, 'category ' + c.key + ' has entries'));
      // search: every word starts a word of the name, a synonym, the category or the abbreviation; '' = all
      assert.strictEqual(L.search('').length, Object.keys(L.ENTRIES).length);
      assert.strictEqual(keys(L.search('mandrel'))[0], 'spm', 'the entry the word names first'); assert.ok(keys(L.search('mandrel')).includes('cim'));
      assert.ok(keys(L.search('gas lift')).includes('spm') && keys(L.search('gas lift')).includes('convglm'));
      ['tubing', 'pup', 'casing', 'liner', 'blast', 'safetyjt'].forEach((k) => assert.ok(keys(L.search('joint')).includes(k), 'joint: ' + k));
      assert.deepStrictEqual(keys(L.search('zzz')), []);
      assert.strictEqual(keys(L.search('gauge'))[0], 'gauge'); assert.strictEqual(keys(L.search('ESP'))[0], 'espump', 'the abbreviation');
    },
  },
  {
    name: 'LB4 the two wave-0 samples built by code: normal models, pipe rows are WTS_tubulars rows, tools are placeholders, B-2 sits on round metres',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S, T = E.T;
      const ok = (M, what) => { assert.ok(M, what + ' builds'); assert.deepStrictEqual(plain(S.normalize(M).fixes), [], what + ' is a normal model'); assert.strictEqual(S.validate(M).ok, true); return plain(M); };
      const A = ok(L.SAMPLES.a1.build(), 'A-1'), B = ok(L.SAMPLES.b2.build(), 'B-2');
      assert.strictEqual(A.doc.title, 'Example well A-1'); assert.strictEqual(B.doc.title, 'Example well B-2'); assert.strictEqual(L.SAMPLES.a1.units, 'ft'); assert.strictEqual(L.SAMPLES.b2.units, 'm');
      assert.strictEqual(canon(plain(L.SAMPLES.a1.build())), canon(A), 'a sample builds the same model every time');
      [A, B].forEach((M) => {
        assert.deepStrictEqual(M.strings.map((s) => s.role + ':' + s.kind), ['casing:conductor', 'casing:surface', 'casing:production', 'casing:liner', 'tubing:tubing']);
        M.strings.forEach((s) => {
          const type = s.pipe.kind, spec = plain(L.pipeSpec(s.pipe.od_in, s.pipe.wt_ppf, type)), row = T.find(spec.key);
          assert.ok(row, s.name + ': the pipe is a row of the pipe table'); assert.strictEqual(s.pipe.id_in, row.id); assert.strictEqual(s.pipe.od_in, row.od); assert.strictEqual(s.pipe.wt_ppf, row.wt);
          s.rows.forEach((r) => {
            if (isPipe(L, r.kind)) { assert.strictEqual(r.od_in, row.od); assert.strictEqual(r.id_in, row.id); assert.strictEqual(r.wt_ppf, row.wt); assert.ok(r.count >= 1); return; }
            assert.strictEqual(r.lenNom, true, r.name + ': a placeholder length'); assert.strictEqual(r.len_ft, L.entry(r.kind).len_ft);
            ['od_in', 'id_in', 'wt_ppf', 'rating_psi', 'sealBore_in'].forEach((f) => assert.ok(!(f in r), r.name + ' has no ' + f + ' (plan D7)'));
          });
        });
        assert.strictEqual(M.lines.length, 1); assert.strictEqual(S.find(M, M.lines[0].toRow).obj.kind, 'sssv', 'the control line ends at the valve');
        assert.ok(M.perfs.length === 1 && M.plugs.length === 1 && M.forms.length === 2 && M.marks.length === 1);
      });
      // A-1 in feet
      const DA = plain(S.depths(A)), sa = A.strings.map((s) => s.id);
      assert.deepStrictEqual(sa.map((id) => DA.byString[id].bot), [320, 2000, 8000, 10180, 7600]); assert.strictEqual(DA.byString[sa[3]].top, 7700); assert.deepStrictEqual(A.openHole, { dia_in: 6, td_ft: 10400 });
      const topsA = {}; A.strings[4].rows.forEach((r, i) => { if (!isPipe(L, r.kind)) topsA[r.kind] = DA.byString[sa[4]].rows[i].top; });
      assert.deepStrictEqual(topsA, { sssv: 310, sleeve: 7440, packer: 7510, nipple: 7570, guide: 7598 }); assert.deepStrictEqual(kinds2(A.strings[2]), ['casing', 'shoe']);
      // B-2 on round metres: stored as metres / 0.3048, shown back as round metres
      const DB = plain(S.depths(B)), sb = B.strings.map((s) => s.id), m = (x) => x / 0.3048;
      [60, 600, 2700, 3300, 2560].forEach((x, i) => near(assert, DB.byString[sb[i]].bot, m(x), 1e-9, 'B-2 bottom ' + x + ' m'));
      assert.strictEqual(DB.byString[sb[3]].top, m(2600), 'the liner top is exactly 2600 / 0.3048'); assert.strictEqual(B.openHole, null);
      const topsB = {}; B.strings[4].rows.forEach((r, i) => { if (!isPipe(L, r.kind)) topsB[r.kind] = DB.byString[sb[4]].rows[i].top; });
      assert.strictEqual(topsB.packer, m(2500), 'the packer top is exactly 2500 / 0.3048 ft'); assert.strictEqual(topsB.sssv, m(60));
      near(assert, topsB.sleeve, m(2480), 1e-9, 'sleeve at 2480 m'); near(assert, topsB.nipple, m(2530), 1e-9, 'nipple at 2530 m');
      assert.strictEqual(E.F.depth(topsB.packer), '8,202.10 ft', 'no units layer here: feet'); assert.strictEqual(B.perfs[0].top_ft, m(3150)); assert.strictEqual(B.marks[0].md_ft, m(2600));
      near(assert, B.strings[0].pipe.jt_ft, m(12), 1e-12, 'a 12 m casing joint'); assert.strictEqual(B.strings[0].rows[0].count, 5);
      // the wave-0 page reads: 5 strings, 16 rows and 7 tools in A-1 (SP3), the string bottom at 7,600 ft
      assert.strictEqual(A.strings.reduce((n, s) => n + s.rows.length, 0), 16); assert.strictEqual(S.stats(A).tools, 7);
      // no model engine, or no pipe table: null, never a throw
      ['a1', 'b2', 'c3', 'h8'].forEach((k) => {
        assert.strictEqual(engines({ files: ['40-calc-schem-lib.js', '40-calc-tubulars.js'] }).L.SAMPLES[k].build(), null, k + ' without the engine');
        assert.strictEqual(engines({ files: ['40-calc-schem-lib.js', '49-calc-schem-model.js'] }).L.SAMPLES[k].build(), null, k + ' without the pipe table');
      });
    },
  },
  {
    name: 'LB5 the land4 layout and the natural-flow template through the engine: four casing strings outer → inner; a natural-flow string fitted to its bottom',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S, op = S.op, lay = L.LAYOUTS.land4, tpl = L.TEMPLATES.natflow;
      assert.strictEqual(lay.key, 'land4'); assert.ok(lay.name && lay.strings.length === 4); assert.strictEqual(tpl.key, 'natflow'); assert.strictEqual(tpl.role, 'tubing');
      lay.strings.forEach((c) => assert.ok(L.pipeSpec(c.od_in, c.wt_ppf, c.type).key, c.name + ': a row of the pipe table'));
      // on a model that already has casing and tubing: the casing is replaced, the tubing kept
      let r = op.addString(S.blank(), { role: 'casing', kind: 'surface', pipe: { kind: 'casing', od_in: 16, id_in: 15.25, wt_ppf: 65, jt_ft: 40 }, bot_ft: 500 });
      r = op.addString(r.M, { role: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 }, bot_ft: 6000 }); const tub = r.sel[0], M0 = freeze(plain(r.M));
      r = plain(op.applyLayout(M0, 'land4')); assert.ok(r.ok, JSON.stringify(r.error));
      assert.deepStrictEqual(r.M.strings.map((s) => s.kind), ['conductor', 'surface', 'production', 'liner', 'tubing']); assert.strictEqual(r.M.strings[4].id, tub); assert.strictEqual(r.sel.length, 4);
      const D = plain(S.depths(r.M));
      assert.deepStrictEqual(r.M.strings.slice(0, 4).map((s) => [s.pipe.od_in, s.pipe.id_in, s.top_ft, D.byString[s.id].bot, s.hole_in, s.toc_ft]), L2.LAND4_W0, 'the wave-0 layout, in feet');
      assert.deepStrictEqual(plain(S.normalize(r.M).fixes), []); assert.strictEqual(op.applyLayout(M0, 'nope').error.code, 'BAD_KIND'); assert.strictEqual(op.applyLayout(M0, 'toString').error.code, 'BAD_KIND');
      assert.strictEqual(engines({ files: ['40-calc-schem-lib.js', '49-calc-schem-model.js'] }).S.op.applyLayout(M0, 'land4').error.code, 'NO_PIPE', 'no pipe table: the layout is not sized from memory');
      // the template through the engine: the valve 500 ft below the top, the guide at the very bottom, the bottom as asked; tools in order
      r = plain(op.applyTemplate(M0, tub, 'natflow', { bottom_ft: 8000 })); assert.ok(r.ok, JSON.stringify(r.error));
      const rows = r.M.strings.filter((s) => s.id === tub)[0].rows, dd = plain(S.depths(r.M)).byString[tub], at = {};
      rows.forEach((x, i) => { if (!isPipe(L, x.kind)) at[x.kind] = [dd.rows[i].top, dd.rows[i].bot]; });
      assert.deepStrictEqual(rows.filter((x) => !isPipe(L, x.kind)).map((x) => x.kind), L2.NATFLOW_FT.rows.filter((x) => !isPipe(L, x[0])).map((x) => x[0]), 'the tools in order');
      near(assert, at.sssv[0], 500, 1e-9, 'the valve 500 ft below the top'); near(assert, at.guide[1], 8000, 1e-9, 'the guide ends at the bottom asked for');
      // below the guide at most the remainder of a joint (the wave-0 placement keeps it; the end-assembly rule of plan 17.2 puts the guide last)
      const gi = rows.map((x) => x.kind).lastIndexOf('guide');
      rows.slice(gi + 1).forEach((x) => assert.ok(isPipe(L, x.kind) && x.len_ft <= 31 + 1e-9, 'only a pipe remainder below the guide: ' + x.kind));
      // the catalogue's own plan of the same string: the rows of the lane fixture, worked by hand
      const pl = plain(tpl.plan(r.M, tub, { bottom_ft: 8000 }));
      assert.ok(pl.ok); assert.deepStrictEqual(pl.rows.map((x) => [x.kind, Math.round(x.len_ft * 1e6) / 1e6]), L2.NATFLOW_FT.rows, 'the plan: rows and lengths');
      assert.strictEqual(pl.bottom_ft, 8000);
      Object.keys(L2.NATFLOW_FT.tops).forEach((k) => near(assert, at[k][0], L2.NATFLOW_FT.tops[k], 1e-6, k + ' top (31 ft joints)'));
      assert.deepStrictEqual(plain(S.normalize(r.M).fixes), []);
      r = plain(op.applyTemplate(M0, tub, 'natflow')); assert.ok(r.ok);
      const r2 = r.M.strings.filter((s) => s.id === tub)[0].rows, d2 = plain(S.depths(r.M)).byString[tub];
      near(assert, d2.rows[r2.map((x) => x.kind).lastIndexOf('guide')].bot, 6000, 1e-9, 'without a depth the guide ends at the string\u2019s own bottom');
      assert.strictEqual(op.applyTemplate(M0, tub, 'nope', { bottom_ft: 8000 }).error.code, 'BAD_KIND'); assert.strictEqual(op.applyTemplate(M0, 's99', 'natflow', {}).error.code, 'NO_STRING');
      assert.strictEqual(op.applyTemplate(M0, M0.strings[0].id, 'natflow', { bottom_ft: 900 }).error.code, 'BAD_KIND', 'a tubing template on a casing string');
      assert.strictEqual(canon(M0), canon(plain(M0)), 'the input is untouched');
    },
  },
];
