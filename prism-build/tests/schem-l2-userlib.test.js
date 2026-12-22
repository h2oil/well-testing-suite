// Release 6.0 wave 1, lane L2 — the device library WTS_schem_lib.userLib (docs/WELL-SCHEMATIC-PLAN.md section 14 L2: kept assemblies and
// own templates in wtspref_schem_lib, ≤ 60 items of ≤ 20 kB, export / import with a version and an answer for a name already there, the
// alias memory of pasted tally names ≤ 200). Storage goes through the WTS_lsSet / WTS_lsRemove doubles of _schem-env (o.store).
//
//   UB1  an empty library; reading never writes; a damaged or newer record reads as empty and is left as it is
//   UB2  save: an item is cleaned (no ids, serials or group tags in its rows, one space between words), stored once under the one key
//   UB3  the same name twice: CONFLICT unless replace (the item keeps its id); rename; remove; the last item out removes the key
//   UB4  limits: 60 items, 20 kB an item, rows that are rows, a name, a type
//   UB5  export / import: the file format and version, BAD_FORMAT, a name already there answered replace / keep / both, twins inside one
//        file, skipped items, nothing written without an answer, the 60-item limit
//   UB6  own templates fitted to a bottom: free pipe runs share the difference, tools and measured runs keep their lengths
//   UB7  the alias memory: names in the matcher's form, a name set again moves to the end, 200 at most (the oldest goes), only catalogue kinds
//   UB8  a write the device refuses: STORAGE, nothing changed; the source never calls the storage writers itself
'use strict';

const fs = require('fs');
const path = require('path');
const WP = 'WSB-L2';
const { engines, plain } = require('./_schem-env.js');

const KEY = 'wtspref_schem_lib';
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js'];
const lib = () => { const E = engines({ files: FILES, store: true }); return { E, U: E.L.userLib, st: E.state }; };
const ASM = (name, more) => Object.assign({ type: 'asm', name, rows: [
  { id: 'r7', kind: 'nipple', name: 'Landing nipple', len_ft: 2, lenNom: true, serial: 'SN-0042', grp: 'g3', partNo: 'P-1', opts: { profile: 'selective', setMax_in: 3 } },
  { id: 'r8', kind: 'tubing', name: 'Tubing', len_ft: 31, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31, count: 1, grade: 'L80' },
  { id: 'r9', kind: 'packer', name: 'Production packer', len_ft: 6, lenNom: true, state: 'set', barrier: 'P' }] }, more || {});
const stored = (st) => (st.ls[KEY] === undefined ? null : JSON.parse(st.ls[KEY]));

module.exports = [
  {
    name: 'UB1 an empty library; reading never writes; a damaged or newer record reads as empty and stays as it was',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      assert.deepStrictEqual(plain(U.read()), { v: 1, next: 1, items: [], alias: [] }); assert.deepStrictEqual(plain(U.list()), []); assert.strictEqual(U.get('u1'), null);
      assert.strictEqual(U.alias.get('anything'), null); assert.deepStrictEqual(plain(U.alias.list()), []); U.exportText();
      assert.deepStrictEqual(st.writes, [], 'reading writes nothing');
      assert.deepStrictEqual([U.KEY, U.VERSION, U.MAX_ITEMS, U.MAX_ITEM_BYTES, U.MAX_ALIAS, U.FORMAT], [KEY, 1, 60, 20000, 200, 'wts-schem-lib']);
      ['{not json', JSON.stringify({ v: 2, items: [ASM('Newer')] }), JSON.stringify([1, 2]), ''].forEach((txt) => {
        st.ls[KEY] = txt; assert.deepStrictEqual(plain(U.list()), [], 'unreadable: empty'); assert.strictEqual(st.ls[KEY], txt, 'left as it was'); assert.deepStrictEqual(st.writes, []);
      });
      // a stored item that is not an item is dropped on reading, the rest kept
      st.ls[KEY] = JSON.stringify({ v: 1, next: 3, items: [{ id: 'u1', type: 'asm', name: 'Good', rows: [{ kind: 'nipple', len_ft: 2 }] }, { id: 'u2', type: 'zzz', name: 'Bad', rows: [] }, { id: 'u1', type: 'asm', name: 'Twin id', rows: [{ kind: 'pup', len_ft: 10 }] }] });
      assert.deepStrictEqual(plain(U.list()).map((x) => x.name), ['Good'], 'a bad item and a second item with the same id are left out');
    },
  },
  {
    name: 'UB2 save: rows cleaned (no ids, serials, group tags), one space between words, stored once under the one key',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      const r = plain(U.save(ASM('  Packer   tail  ', { note: 'Our usual tail', size_in: 3.5, kind: 'tail' }), { now: 1700000000000 }));
      assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.item.id, 'u1'); assert.strictEqual(r.item.name, 'Packer tail'); assert.strictEqual(r.item.t, 1700000000000);
      assert.deepStrictEqual(st.writes, [KEY], 'one write, through WTS_lsSet, to the one key');
      const rec = stored(st); assert.strictEqual(rec.v, 1); assert.strictEqual(rec.next, 2); assert.strictEqual(rec.items.length, 1);
      const rows = rec.items[0].rows;
      rows.forEach((x) => ['id', 'serial', 'grp'].forEach((f) => assert.ok(!(f in x), 'a kept row has no ' + f)));
      assert.deepStrictEqual(rows[0], { kind: 'nipple', name: 'Landing nipple', partNo: 'P-1', len_ft: 2, lenNom: true, opts: { profile: 'selective', setMax_in: 3 } });
      assert.deepStrictEqual(rows[1], { kind: 'tubing', name: 'Tubing', grade: 'L80', len_ft: 31, od_in: 3.5, id_in: 2.992, jt_ft: 31, wt_ppf: 9.3, count: 1 });
      assert.deepStrictEqual(rows[2], { kind: 'packer', name: 'Production packer', state: 'set', len_ft: 6, barrier: 'P', lenNom: true });
      assert.deepStrictEqual([rec.items[0].note, rec.items[0].size_in, rec.items[0].kind], ['Our usual tail', 3.5, 'tail']);
      // get / list hand out copies
      const g = U.get('u1'); g.name = 'changed'; assert.strictEqual(plain(U.get('u1')).name, 'Packer tail');
      U.save({ type: 'tpl', name: 'Our natural flow', rows: [{ kind: 'tubing', len_ft: 500 }, { kind: 'sssv', len_ft: 6 }] }, { now: 1 });
      assert.deepStrictEqual(plain(U.list('asm')).map((x) => x.id), ['u1']); assert.deepStrictEqual(plain(U.list('tpl')).map((x) => x.id), ['u2']); assert.strictEqual(U.list().length, 2);
      // a row without a name takes the catalogue name; an unknown kind keeps its own kind text
      assert.strictEqual(plain(U.get('u2')).rows[1].name, 'Subsurface valve (tubing-retrievable)');
    },
  },
  {
    name: 'UB3 the same name twice is a CONFLICT unless replaced (the id stays); rename; remove; the last item out removes the key',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      U.save(ASM('Packer tail'), { now: 1 }); U.save(ASM('Other'), { now: 2 });
      let r = plain(U.save(ASM('packer  TAIL'), { now: 3 }));
      assert.deepStrictEqual([r.ok, r.error.code, r.conflict], [false, 'CONFLICT', { id: 'u1', name: 'Packer tail' }], 'the same name in another case and spacing');
      assert.strictEqual(U.list().length, 2);
      r = plain(U.save(ASM('packer tail', { note: 'new' }), { replace: true, now: 4 })); assert.ok(r.ok); assert.strictEqual(r.item.id, 'u1', 'the replaced item keeps its id');
      assert.deepStrictEqual(plain(U.list()).map((x) => [x.id, x.name, x.note]), [['u1', 'packer tail', 'new'], ['u2', 'Other', '']]);
      // the same name as a template is no conflict (another type)
      assert.ok(U.save(Object.assign(ASM('Other'), { type: 'tpl' })).ok);
      // saving an item with its id changes that item
      const it = plain(U.get('u2')); it.note = 'edited'; assert.ok(U.save(it).ok); assert.strictEqual(plain(U.get('u2')).note, 'edited'); assert.strictEqual(U.list('asm').length, 2);
      // rename: to a free name, then to a taken one
      assert.ok(U.rename('u2', 'Tail with gauge').ok); assert.strictEqual(plain(U.get('u2')).name, 'Tail with gauge');
      assert.strictEqual(U.rename('u2', 'Packer Tail').error.code, 'CONFLICT'); assert.strictEqual(U.rename('u9', 'x').error.code, 'NO_ROW');
      // remove; the last one out removes the key (through WTS_lsRemove)
      assert.strictEqual(U.remove('u9').error.code, 'NO_ROW');
      ['u1', 'u2', 'u3'].forEach((id) => assert.ok(U.remove(id).ok, id));
      assert.strictEqual(st.ls[KEY], undefined); assert.strictEqual(st.writes.slice(-1)[0], '-' + KEY, 'an empty library removes its key');
      assert.ok(U.save(ASM('Again')).ok); assert.strictEqual(plain(U.list())[0].id, 'u1', 'numbering starts again in an empty library');
    },
  },
  {
    name: 'UB4 limits: 60 items, 20 kB an item, rows that are rows, a name and a type',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      for (let i = 1; i <= 60; i++) assert.ok(U.save(ASM('Assembly ' + i), { now: i }).ok, 'item ' + i);
      let r = plain(U.save(ASM('Assembly 61'))); assert.deepStrictEqual([r.ok, r.error.code], [false, 'TOO_BIG']); assert.ok(/60/.test(r.error.text));
      assert.ok(U.save(ASM('Assembly 7', { note: 'replaced at the limit' }), { replace: true }).ok, 'replacing at the limit is allowed');
      assert.strictEqual(U.list().length, 60); assert.ok(JSON.stringify(stored(st)).length < 60 * 20000);
      const { U: U2 } = lib(), many = [];
      for (let i = 0; i < 400; i++) many.push({ kind: 'tubing', name: 'Tubing joint ' + i, len_ft: 31.12, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31, count: 1, note: 'tally row ' + i });
      r = plain(U2.save({ type: 'asm', name: 'Whole tally', rows: many })); assert.deepStrictEqual([r.ok, r.error.code], [false, 'TOO_BIG']); assert.ok(/20 kB/.test(r.error.text));
      [[{ type: 'zzz', name: 'x', rows: [{ kind: 'pup', len_ft: 10 }] }, 'BAD_KIND'], [{ type: 'asm', name: '   ', rows: [{ kind: 'pup', len_ft: 10 }] }, 'BAD_KIND'],
        [{ type: 'asm', name: 'No rows', rows: [] }, 'BAD_KIND'], [{ type: 'asm', name: 'Bad row', rows: [{ kind: 'pup' }] }, 'BAD_KIND'],
        [{ type: 'asm', name: 'Bad kind', rows: [{ kind: '<b>', len_ft: 1 }] }, 'BAD_KIND'], [null, 'BAD_KIND'], ['text', 'BAD_KIND']].forEach(([it, code]) => {
        const x = plain(U2.save(it)); assert.deepStrictEqual([x.ok, x.error.code], [false, code], JSON.stringify(it));
      });
      // text fields are cut and cleaned of control characters; numbers must be numbers
      const x = plain(U2.save({ type: 'asm', name: 'Clean\u0007 me', rows: [{ kind: 'pup', len_ft: 10, od_in: 'big', note: 'a\nb', equip: 'x'.repeat(200) }] }));
      assert.ok(x.ok); assert.strictEqual(x.item.name, 'Clean me'); assert.ok(!('od_in' in x.item.rows[0])); assert.strictEqual(x.item.rows[0].note, 'a b'); assert.strictEqual(x.item.rows[0].equip.length, 80);
    },
  },
  {
    name: 'UB5 export / import: format and version, BAD_FORMAT, a name already there answered replace / keep / both, twins in one file, skipped items',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      U.save(ASM('Packer tail', { note: 'ours' }), { now: 1 }); U.save(ASM('Gauge tail'), { now: 2 }); U.save({ type: 'tpl', name: 'Our natural flow', rows: [{ kind: 'tubing', len_ft: 500 }, { kind: 'sssv', len_ft: 6 }] });
      const txt = U.exportText(), f = JSON.parse(txt);
      assert.deepStrictEqual([f.format, f.v, f.items.length], ['wts-schem-lib', 1, 3]); f.items.forEach((it) => assert.ok(!('id' in it) && !('t' in it), 'a file carries no ids or times'));
      assert.deepStrictEqual(JSON.parse(U.exportText(['u2'])).items.map((x) => x.name), ['Gauge tail'], 'export the chosen items');
      ['', 'nonsense', JSON.stringify({ format: 'other', v: 1, items: [] }), JSON.stringify({ format: 'wts-schem-lib', v: 1 }), JSON.stringify({ format: 'wts-schem-lib', v: 2, items: [] })].forEach((t) => {
        assert.strictEqual(U.importText(t).error.code, 'BAD_FORMAT', t.slice(0, 40));
      });
      assert.ok(/newer version/.test(U.importText(JSON.stringify({ format: 'wts-schem-lib', v: 2, items: [] })).error.text));
      // into another device: everything new is added
      const { U: V, st: sv } = lib(); let r = plain(V.importText(txt, { now: 5 }));
      assert.deepStrictEqual([r.ok, r.added, r.replaced, r.kept], [true, 3, 0, 0]); assert.deepStrictEqual(plain(V.list()).map((x) => [x.id, x.name, x.t]), [['u1', 'Packer tail', 5], ['u2', 'Gauge tail', 5], ['u3', 'Our natural flow', 5]]);
      assert.strictEqual(sv.writes.length, 1, 'one write for the whole import');
      // back into the first library: names already there
      const n0 = st.writes.length; r = plain(U.importText(txt));
      assert.deepStrictEqual([r.ok, r.error.code, r.conflicts], [false, 'CONFLICT', ['Packer tail', 'Gauge tail', 'Our natural flow']]); assert.strictEqual(st.writes.length, n0, 'nothing written without an answer');
      const edited = JSON.parse(txt); edited.items[0].note = 'from the file';
      r = plain(U.importText(JSON.stringify(edited), { answer: 'keep' })); assert.deepStrictEqual([r.ok, r.added, r.kept], [true, 0, 3]); assert.strictEqual(plain(U.get('u1')).note, 'ours');
      r = plain(U.importText(JSON.stringify(edited), { answer: 'replace' })); assert.deepStrictEqual([r.ok, r.replaced], [true, 3]); assert.deepStrictEqual([plain(U.get('u1')).note, plain(U.get('u1')).id], ['from the file', 'u1']);
      r = plain(U.importText(JSON.stringify(edited), { answer: 'both' })); assert.deepStrictEqual([r.ok, r.added], [true, 3]);
      assert.deepStrictEqual(plain(U.list('asm')).map((x) => x.name), ['Packer tail', 'Gauge tail', 'Packer tail (2)', 'Gauge tail (2)']);
      // two file items of one name, both matching one library item, answered replace: the first replaces it, the second is added as "Name (2)"
      // (verify V-L2-3: never an item written to index -1 and counted as replaced)
      {
        const { U: R } = lib(); R.save(ASM('Alpha', { note: 'lib' }), { now: 1 });
        const f2 = JSON.stringify({ format: 'wts-schem-lib', v: 1, items: [ASM('Alpha', { note: 'one' }), ASM('alpha', { note: 'two' })] });
        r = plain(R.importText(f2, { answer: 'replace' })); assert.deepStrictEqual([r.ok, r.replaced, r.added], [true, 1, 1]);
        assert.deepStrictEqual(plain(R.list()).map((x) => [x.id, x.name, x.note]), [['u1', 'Alpha', 'one'], ['u2', 'alpha (2)', 'two']]);
      }
      // twins inside one file, and items that are not items
      const { U: W } = lib(); r = plain(W.importText(JSON.stringify({ format: 'wts-schem-lib', v: 1, items: [ASM('Twin'), ASM('Twin'), { type: 'asm', name: 'Broken', rows: [{ kind: 'pup' }] }, 'junk'] })));
      assert.deepStrictEqual([r.ok, r.added, r.skipped.length], [true, 2, 2]); assert.deepStrictEqual(plain(W.list()).map((x) => x.name), ['Twin', 'Twin (2)']);
      // the limit: a file that would take the library past 60 imports nothing
      const { U: X, st: sx } = lib(); for (let i = 1; i <= 59; i++) X.save(ASM('A' + i)); const w0 = sx.writes.length;
      r = plain(X.importText(JSON.stringify({ format: 'wts-schem-lib', v: 1, items: [ASM('B1'), ASM('B2')] }))); assert.deepStrictEqual([r.ok, r.error.code], [false, 'TOO_BIG']); assert.strictEqual(sx.writes.length, w0);
    },
  },
  {
    name: 'UB6 own templates fitted to a bottom: free pipe runs share the difference, tools and measured runs keep their lengths',
    wp: WP, opts: false,
    run(app, assert) {
      const { E, U } = lib(), S = engines({ files: FILES.concat(['49-calc-schem-model.js']) }).S;
      U.save({ type: 'tpl', name: 'Our completion', rows: [{ kind: 'thanger', len_ft: 1 }, { kind: 'tubing', len_ft: 300, jt_ft: 30 }, { kind: 'sssv', len_ft: 6 },
        { kind: 'tubing', len_ft: 900, jt_ft: 30 }, { kind: 'packer', len_ft: 6 }, { kind: 'tubing', len_ft: 64, lens_ft: [31, 33], jt_ft: 32 }, { kind: 'guide', len_ft: 2 }] });
      const rows = plain(U.templateRows('u1', null, null, { bottom_ft: 5000 }));
      assert.strictEqual(rows.reduce((a, r) => a + r.len_ft, 0), 5000, 'fills to the bottom');
      assert.deepStrictEqual(rows.map((r) => r.kind), ['thanger', 'tubing', 'sssv', 'tubing', 'packer', 'tubing', 'guide']);
      const room = 5000 - (1 + 6 + 6 + 64 + 2);
      assert.strictEqual(rows[1].len_ft, 300 * room / 1200); assert.strictEqual(rows[3].len_ft, 900 * room / 1200, 'free runs in the share of their kept lengths');
      assert.deepStrictEqual(rows[5].lens_ft, [31, 33], 'a measured run keeps its joints'); assert.strictEqual(rows[1].count, Math.round(rows[1].len_ft / 30));
      // on a model string: its top and, without a depth, its bottom
      const M = plain(S.blank()); M.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'T', top_ft: 100, pipe: { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null }, hole_in: null, toc_ft: null, rows: [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 3000 }] });
      assert.strictEqual(plain(U.templateRows('u1', M, 's1', {})).reduce((a, r) => a + r.len_ft, 0), 3000, 'the string keeps its bottom (3,100 ft) from its top');
      assert.strictEqual(U.templateRows('u1', null, null, { bottom_ft: 70 }), null, 'too short for the tools and measured runs');
      assert.strictEqual(U.templateRows('u1', null, null, {}), null, 'no bottom');
      U.save(ASM('Not a template')); assert.strictEqual(U.templateRows('u2', null, null, { bottom_ft: 5000 }), null, 'a kept assembly is not a template');
      assert.strictEqual(U.templateRows('u9', null, null, { bottom_ft: 5000 }), null);
      assert.ok(E.L.entry('tubing').pipe);
    },
  },
  {
    name: 'UB7 the alias memory: names in the matcher\u2019s form, set again moves to the end, at most 200 (the oldest goes), only catalogue kinds',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      assert.ok(U.alias.set('7" PKR, Type X', 'packer').ok); assert.strictEqual(U.alias.get('7 pkr type x'), 'packer', 'names read in the matcher\u2019s form');
      assert.strictEqual(U.alias.get('7" PKR, TYPE X'), 'packer');
      assert.ok(U.alias.set('No-go nipple 2.75', 'nogo').ok); assert.ok(U.alias.set('7 pkr type x', 'permpkr').ok, 'set again: the new kind');
      assert.deepStrictEqual(plain(U.alias.list()), [{ name: 'no go nipple 2 75', kind: 'nogo' }, { name: '7 pkr type x', kind: 'permpkr' }], 'set again: moved to the end');
      assert.strictEqual(U.alias.set('thing', 'nothing').error.code, 'BAD_KIND'); assert.strictEqual(U.alias.set('   ', 'packer').error.code, 'BAD_KIND');
      assert.strictEqual(U.alias.set('x'.repeat(81), 'packer').error.code, 'BAD_KIND');
      assert.ok(U.alias.remove('NO-GO NIPPLE 2.75').ok); assert.strictEqual(U.alias.remove('no go nipple 2 75').error.code, 'NO_ROW');
      for (let i = 0; i < 205; i++) U.alias.set('tally name ' + i, 'pup');
      const all = plain(U.alias.list()); assert.strictEqual(all.length, 200, 'at most 200');
      assert.strictEqual(U.alias.get('7 pkr type x'), null, 'the oldest went first'); assert.strictEqual(all[0].name, 'tally name 5'); assert.strictEqual(all[199].name, 'tally name 204');
      assert.strictEqual(stored(st).alias.length, 200);
      // an alias to a kind the catalogue no longer has is dropped on reading
      const rec = stored(st); rec.alias.push(['old name', 'gone']); st.ls[KEY] = JSON.stringify(rec); assert.strictEqual(U.alias.get('old name'), null);
    },
  },
  {
    name: 'UB8 a write the device refuses: STORAGE and nothing changed; the source never calls the storage writers itself',
    wp: WP, opts: false,
    run(app, assert) {
      const { U, st } = lib();
      assert.ok(U.save(ASM('Kept')).ok); const before = st.ls[KEY];
      st.failWrites = true;
      [U.save(ASM('New')), U.alias.set('a b', 'packer'), U.importText(U.exportText(), { answer: 'both' }), U.rename('u1', 'Renamed')].forEach((r) => {
        assert.deepStrictEqual([r.ok, r.error.code], [false, 'STORAGE']); assert.ok(/could not be saved/.test(r.error.text));
      });
      assert.strictEqual(st.ls[KEY], before, 'the stored record is unchanged');
      // no direct storage calls in the source: writes go through WTS_lsSet / WTS_lsRemove only
      const src = fs.readFileSync(path.join(__dirname, '..', '40-calc-schem-lib.js'), 'utf8');
      assert.ok(!/\.setItem\s*\(|\.removeItem\s*\(|\.clear\s*\(\s*\)/.test(src), 'no setItem / removeItem / clear');
      assert.deepStrictEqual([...new Set(src.match(/wtspref_[a-z_]+|wts_[a-z_]+(?=')/g))], ['wtspref_schem_lib'], 'one device key');
      // without the storage helpers there is no library to write, and the answer says so
      const E2 = engines({ files: FILES }); assert.strictEqual(E2.L.userLib.save(ASM('x')).error.code, 'STORAGE');
    },
  },
];
