// Release 6.0 Wave 0 — the frozen contract fixture tests/_schem-shapes.js of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md).
//
//   XS1  the fixture is pinned (SHA-256 of the LF text + VERSION 'schem-2'): a contract change goes through the lead (plan record,
//        VERSION bump, new pin); plain data only (no function, no NaN / Infinity / undefined), frozen at the top
//   XS2  the fixture agrees with itself and with the plan: code lists, the 102 symbol keys, the API table, the two fixed wells against
//        SHAPE (keys, enums, id prefixes, id counter) and EXPECT recomputed here from the model rule "depth = string top + the lengths
//        above" (no engine), the placement cases (every rule, both modes, the kinds the brief lists; row lists add up to the bottom),
//        the phrases (count, ids, what they cover)
//   XS3  every wave-0 API name of the table exists with the right type, for each namespace whose source file is on disk: every file
//        alone in a smoke-shaped context (window a separate object, nothing else defined), all together in Round-9 file order, and as
//        the build loads them (self-tests cut); the frozen lists the engines carry equal the fixture's
//   XS4  (app) the same names in the app build; no other global is added; no route, timer or console error from the engine files; no
//        schematic source file writes another page's key as a literal `key:` property (the help validator's source scan)
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'WSB-W0';
const DIR = __dirname;
const FILE = '_schem-shapes.js';
// 2026-12-21 wave-0 review: schem-1 → schem-2 (LINE_REMOVED, EXT_API mdAt / dropAt, PL-38 / PL-39 PUSHED, PL-46; fixture header D-a, D-f, D-g, D-l … D-n)
const PIN = { version: 'schem-2', sha256: '909c61be1062b70692f20552cd7bf6d94c1a8662089f5fef14fee741cc26e69f' };
const FX = require(path.join(DIR, FILE));
const env = require('./_schem-env.js');
const { engines, errors, plain } = env;

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const onDisk = (f) => fs.existsSync(path.join(env.BUILD, f));
const uniq = (a) => new Set(a).size === a.length;
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const isType = (v, t) => (t === 'array' ? Array.isArray(v) : t === 'object' ? (!!v && typeof v === 'object' && !Array.isArray(v)) : typeof v === t);
// the object a table row describes: 'WTS_schem.op' → window.WTS_schem.op
const nsObject = (win, ns) => ns.split('.').reduce((o, k) => (o == null ? o : o[k]), win);

// loaded = the files a bare context holds (a namespace is only checked where its file was loaded); omitted = the app build, which
// holds every file on disk
function checkApi(assert, win, what, loaded) {
  let checked = 0;
  Object.keys(FX.API).forEach((ns) => {
    const row = FX.API[ns];
    if (!onDisk(row.file) || (loaded && loaded.indexOf(row.file) === -1)) return;
    const obj = nsObject(win, ns);
    assert.ok(obj && typeof obj === 'object', what + ': ' + ns + ' exists');
    row.fn.w0.forEach((n) => assert.strictEqual(typeof obj[n], 'function', what + ': ' + ns + '.' + n + ' is a function'));
    Object.keys(row.val.w0).forEach((n) => assert.ok(isType(obj[n], row.val.w0[n]), what + ': ' + ns + '.' + n + ' is ' + row.val.w0[n]));
    checked++;
  });
  return checked;
}

module.exports = [
  {
    name: 'XS1 the fixture (schem-2) is pinned by SHA-256 and VERSION; plain data, frozen',
    wp: WP, opts: false,
    run(app, assert) {
      assert.strictEqual(sha(FILE), PIN.sha256, FILE + ' changed: a contract change needs a plan record, a VERSION bump and a new pin (ask the lead)');
      assert.strictEqual(FX.VERSION, PIN.version, 'VERSION');
      assert.ok(Object.isFrozen(FX), 'the export is frozen');
      const walk = (o, at) => {
        if (typeof o === 'function') throw new Error('a function at ' + at);
        if (typeof o === 'number') { if (!isFinite(o)) throw new Error('a non-finite number at ' + at); return; }
        if (o === undefined) throw new Error('undefined at ' + at);
        if (o && typeof o === 'object') Object.keys(o).forEach((k) => walk(o[k], at + '.' + k));
      };
      assert.doesNotThrow(() => walk(FX, 'FX'), 'plain data');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(FX)), plain(FX), 'survives a JSON round trip');
      assert.ok(!/\r/.test(fs.readFileSync(path.join(DIR, FILE), 'utf8')), 'LF line endings');
    },
  },
  {
    name: 'XS2 the fixture agrees with itself and the plan: codes, 102 symbol keys, API table, the fixed wells vs SHAPE and EXPECT by hand sums, PLACE and PHRASES coverage',
    wp: WP, opts: false,
    run(app, assert) {
      // codes: the plan's lists, in the plan's order
      assert.deepStrictEqual(FX.CODES.opErrors, ['OUT_ABOVE', 'NO_PIPE', 'NO_STRING', 'NO_ROW', 'WOULD_CUT', 'BAD_DEPTH', 'BAD_LEN', 'BAD_KIND', 'BAD_ORDER', 'OVERLAP', 'TOO_BIG', 'LOCKED']);
      // 2026-12-21 wave-0 review: LINE_REMOVED appended after the plan's seven (fixture D-l: a line is never lost without a note)
      assert.deepStrictEqual(FX.CODES.opNotes, ['EXTENDED', 'PUSHED', 'SNAPPED', 'OCCUPIED', 'SPLIT', 'MERGED', 'NOMINAL_LEN', 'LINE_REMOVED']);
      assert.deepStrictEqual(FX.CODES.cmdErrors, ['EMPTY', 'UNKNOWN_VERB', 'UNKNOWN_ITEM', 'AMBIGUOUS', 'NO_DEPTH', 'BAD_NUMBER', 'BAD_UNIT', 'NO_TARGET', 'TVD_NO_SURVEY', 'OUT_OF_RANGE']);
      assert.strictEqual(FX.CODES.checks.length, 24); ['XOVER_MISSING', 'LEN_NOMINAL', 'INFO_MISSING', 'DUAL_FIT'].forEach((c) => assert.ok(FX.CODES.checks.includes(c), c));
      Object.keys(FX.CODES).forEach((k) => { assert.ok(uniq(FX.CODES[k]), k + ' unique'); FX.CODES[k].forEach((c) => assert.ok(/^[A-Z][A-Z_]+$/.test(c), c)); });
      assert.deepStrictEqual(Object.keys(FX.CODES), ['opErrors', 'opNotes', 'cmdErrors', 'checks']);
      assert.strictEqual(FX.STORE.KEY, 'wts_schematic'); assert.strictEqual(FX.STORE.CAP_BYTES, 400000); assert.strictEqual(FX.CONST.CAP_BYTES, 400000); assert.strictEqual(FX.STORE.EVENT, 'wts:schematic-changed');
      assert.ok(!/^wts_well_|^wtspref_/.test(FX.STORE.KEY), 'a well-scoped key, not a device preference');
      // symbols: the frozen list
      assert.strictEqual(FX.SYMBOL_KEYS.length, 102); assert.ok(uniq(FX.SYMBOL_KEYS));
      assert.strictEqual(FX.SYMBOL_KEYS[0], 'pipe'); assert.strictEqual(FX.SYMBOL_KEYS[12], 'generic'); assert.strictEqual(FX.SYMBOL_KEYS[13], 'packer'); assert.strictEqual(FX.SYMBOL_KEYS[101], 'washpipe');
      FX.SYMBOL_KEYS.forEach((k) => assert.ok(/^[a-z][a-z0-9_]*$/.test(k), 'symbol key ' + k));
      FX.SYMBOLS_W0.forEach((k) => assert.ok(FX.SYMBOL_KEYS.includes(k), 'wave-0 symbol ' + k)); assert.strictEqual(FX.SYMBOLS_W0.length, 9, 'eight symbols and generic');
      // catalogue slice
      assert.strictEqual(FX.LIB_W0.keys.length, 12); assert.ok(uniq(FX.LIB_W0.keys));
      FX.LIB_W0.keys.forEach((k) => assert.ok(FX.SYMBOL_KEYS.includes(FX.LIB_W0.sym[k]), 'entry ' + k + ' draws with a frozen symbol key'));
      FX.LIB_W0.pipe.forEach((k) => assert.ok(FX.LIB_W0.keys.includes(k)));
      // API table
      ['WTS_schem', 'WTS_schem.op', 'WTS_schem.store', 'WTS_schem_fmt', 'WTS_schem_lib', 'WTS_schem_draw', 'WTS_schem_cmd', 'WTS_schem_page'].forEach((ns) => assert.ok(FX.API[ns], 'API has ' + ns));
      Object.keys(FX.API).forEach((ns) => {
        const r = FX.API[ns];
        assert.ok(/^4\d-calc-schem[a-z-]*\.js$/.test(r.file), ns + ' file'); assert.ok(Array.isArray(r.fn.w0) && Array.isArray(r.fn.w1) && r.val.w0 && r.val.w1, ns + ' has wave marks');
        assert.ok(uniq(r.fn.w0.concat(r.fn.w1, Object.keys(r.val.w0), Object.keys(r.val.w1))), ns + ': a name is listed once');
      });
      assert.strictEqual(FX.API['WTS_schem.op'].fn.w0.length, 38); assert.deepStrictEqual(FX.API['WTS_schem.op'].fn.w1, ['spaceOut']);
      assert.deepStrictEqual(FX.API.WTS_schem.fn.w1, ['checks', 'applyFix']);
      // 2026-12-21 wave-0 review: 19 → 21 (mdAt, dropAt: the depth under a pointer and the drop entry for a library rail, fixture D-n)
      assert.strictEqual(FX.EXT_API.w0.length + FX.EXT_API.w1.length, 21); assert.ok(uniq(FX.EXT_API.w0.concat(FX.EXT_API.w1)));
      ['mdAt', 'dropAt'].forEach((k) => assert.ok(FX.EXT_API.w0.includes(k), 'EXT_API has ' + k));
      assert.deepStrictEqual(FX.FMT_CATS, ['length', 'lengthSmall', 'pressure', 'torque', 'capacity', 'volume', 'mass', 'densityLiquid', 'temperature', 'linearMass']);
      assert.strictEqual(FX.FEATURES.length, 6);
      // the two fixed wells against SHAPE
      const S = FX.SHAPE, E = S.enums, rowKeys = S.rowAlways.concat(S.rowOptional);
      ['wellA', 'wellB'].forEach((name) => {
        const M = FX.FIX[name], ids = [];
        assert.deepStrictEqual(Object.keys(M), S.model, name + ': model keys in the plan order'); assert.strictEqual(M.v, 1);
        assert.deepStrictEqual(Object.keys(M.ref), S.ref); assert.ok(E.datum.includes(M.ref.datum));
        assert.deepStrictEqual(Object.keys(M.doc), S.doc); assert.deepStrictEqual(Object.keys(M.sheet), S.sheet); assert.deepStrictEqual(Object.keys(M.sheet.parts), S.sheetParts); assert.deepStrictEqual(Object.keys(M.view), S.view);
        let casingDone = false;
        M.strings.forEach((s) => {
          assert.deepStrictEqual(Object.keys(s), S.string, name + ' ' + s.id + ': string keys'); assert.deepStrictEqual(Object.keys(s.pipe), S.pipe, name + ' ' + s.id + ': pipe keys');
          assert.ok(E.role.includes(s.role) && (s.role === 'casing' ? E.casingKinds : E.tubingKinds).includes(s.kind), name + ' ' + s.id + ': role and kind');
          if (s.role === 'tubing') { casingDone = true; assert.strictEqual(s.hole_in, null); assert.strictEqual(s.toc_ft, null); } else assert.ok(!casingDone, name + ': casing strings first');
          assert.ok(new RegExp('^' + S.idPrefix.string + '\\d+$').test(s.id)); ids.push(s.id);
          s.rows.forEach((r) => {
            S.rowAlways.forEach((k) => assert.ok(k in r, name + ' ' + r.id + ' has ' + k)); Object.keys(r).forEach((k) => assert.ok(rowKeys.includes(k), name + ' ' + r.id + ': ' + k + ' is a row key'));
            assert.ok(new RegExp('^' + S.idPrefix.row + '\\d+$').test(r.id) && r.len_ft > 0 && FX.LIB_W0.keys.includes(r.kind), name + ' ' + r.id); ids.push(r.id);
            if (FX.LIB_W0.pipe.includes(r.kind)) assert.strictEqual(r.count, Math.max(1, Math.round(r.len_ft / r.jt_ft)), name + ' ' + r.id + ': joint count = length / joint length, rounded');
          });
        });
        [['perfs', 'perf'], ['plugs', 'plug'], ['forms', 'form'], ['marks', 'mark'], ['lines', 'line']].forEach(([list, kind]) => M[list].forEach((x) => {
          assert.deepStrictEqual(Object.keys(x), S[kind], name + ' ' + x.id + ': ' + kind + ' keys'); assert.ok(new RegExp('^' + S.idPrefix[kind] + '\\d+$').test(x.id), name + ' ' + x.id + ': prefix'); ids.push(x.id);
        }));
        assert.ok(uniq(ids), name + ': ids unique'); assert.strictEqual(Math.max.apply(null, ids.map((id) => +id.slice(1))) + 1, M.next, name + ': next = one past the highest id');
        M.lines.forEach((l) => { assert.ok(ids.includes(l.sid) && ids.includes(l.toRow), name + ': a line ends on a row that exists'); assert.ok(E.lineKinds.includes(l.kind) && E.lineSide.includes(l.side) && E.lineClamp.includes(l.clamp)); });
        M.perfs.forEach((p) => assert.ok(E.perfStatus.includes(p.status) && p.bot_ft > p.top_ft)); M.plugs.forEach((p) => assert.ok(E.plugKinds.includes(p.kind)));
        if (M.openHole) assert.deepStrictEqual(Object.keys(M.openHole), S.openHole);
        // EXPECT from the model rule alone: a row starts at the string top plus the lengths above it
        const X = FX.EXPECT[name], k = X.unit === 'm' ? 0.3048 : 1, tol = FX.EXPECT.tol_ft, rows = [], strings = [];
        let tools = 0, stringBot = null, shoe = null;
        M.strings.forEach((s) => {
          let d = s.top_ft;
          s.rows.forEach((r) => { rows.push([s.id, r.id, d, d + r.len_ft]); d += r.len_ft; if (!FX.LIB_W0.pipe.includes(r.kind)) tools++; });
          strings.push([s.id, s.top_ft, d]);
          if (s.role === 'tubing') stringBot = stringBot === null ? d : Math.max(stringBot, d); else shoe = shoe === null ? d : Math.max(shoe, d);
        });
        assert.strictEqual(X.rows.length, rows.length, name + ': EXPECT lists every row');
        rows.forEach((r, i) => { assert.deepStrictEqual(X.rows[i].slice(0, 2), r.slice(0, 2)); near(assert, X.rows[i][2] / k, r[2], tol, name + ' ' + r[1] + ' top'); near(assert, X.rows[i][3] / k, r[3], tol, name + ' ' + r[1] + ' bottom'); });
        strings.forEach((r, i) => { assert.strictEqual(X.strings[i][0], r[0]); near(assert, X.strings[i][1] / k, r[1], tol, name + ' ' + r[0] + ' top'); near(assert, X.strings[i][2] / k, r[2], tol, name + ' ' + r[0] + ' bottom'); });
        assert.deepStrictEqual(X.order, M.strings.map((s) => s.id)); assert.deepStrictEqual(Object.keys(X.stats), S.stats0);
        near(assert, X.stats.stringBot / k, stringBot, tol, name + ' stringBot'); near(assert, X.stats.deepestShoe / k, shoe, tol, name + ' deepestShoe');
        near(assert, X.stats.td / k, Math.max(shoe, M.openHole ? M.openHole.td_ft : 0), tol, name + ' td'); assert.strictEqual(X.stats.tools, tools); assert.strictEqual(X.stats.lines, M.lines.length); assert.strictEqual(X.stats.checksOpen, null);
      });
      // wellB sits on round metres: every depth is a whole or half metre
      FX.EXPECT.wellB.rows.forEach((r) => assert.ok(Number.isInteger(r[2] * 2) && Number.isInteger(r[3] * 2), 'wellB ' + r[1] + ' on a round (half) metre'));
      // placement cases
      const P = FX.PLACE, C = P.CASES, ok = C.filter((c) => !c.error);
      assert.ok(C.length >= 16 && uniq(C.map((c) => c.id)), 'at least 16 placement cases with unique ids (' + C.length + ')');
      [1, 2, 3, 4, 5, 6, 7, 8].forEach((rule) => assert.ok(C.some((c) => c.rule === rule), 'a case for rule ' + rule));
      [3, 5, 6].forEach((rule) => ['fit', 'push'].forEach((mode) => assert.ok(C.some((c) => c.rule === rule && c.mode === mode), 'rule ' + rule + ' in mode ' + mode)));
      [1, 2, 4].forEach((rule) => assert.ok(new Set(C.filter((c) => c.rule === rule).map((c) => c.mode)).size === 2, 'rule ' + rule + ' is shown in both modes'));
      const has = (f, what) => assert.ok(C.some(f), 'PLACE covers ' + what);
      has((c) => c.error === 'OUT_ABOVE', 'OUT_ABOVE'); has((c) => c.error === 'NO_PIPE', 'NO_PIPE'); has((c) => c.error === 'WOULD_CUT' && c.op === 'setBottom' && Array.isArray(c.cut), 'a WOULD_CUT refusal that lists rows');
      has((c) => (c.notes || []).includes('EXTENDED'), 'the extension case'); has((c) => (c.notes || []).includes('OCCUPIED'), 'an occupied depth'); has((c) => (c.notes || []).includes('SNAPPED'), 'measured joints');
      has((c) => c.rule === 5 && (c.notes || []).length === 0, 'a boundary insert'); has((c) => c.op === 'moveTo' && !c.error, 'a move'); has((c) => c.op === 'setBottom' && !c.error && c.bot < 1500, 'a setBottom trim');
      has((c) => (c.notes || []).includes('MERGED'), 'a merge'); has((c) => (c.notes || []).includes('NOMINAL_LEN'), 'a placeholder length');
      C.forEach((c) => {
        const B = P.BASE[c.base]; assert.ok(B, c.id + ': base'); assert.ok(['placeAt', 'moveTo', 'setBottom', 'deleteRows'].includes(c.op), c.id + ': op');
        if (c.error) { assert.ok(FX.CODES.opErrors.includes(c.error), c.id + ': an op error code'); assert.ok(!c.rows && !c.notes, c.id + ': a refusal has no rows'); return; }
        assert.ok(Array.isArray(c.rows) && Array.isArray(c.notes) && typeof c.bot === 'number', c.id + ': rows, notes and bottom');
        c.notes.forEach((n) => assert.ok(FX.CODES.opNotes.includes(n), c.id + ': note code ' + n)); assert.ok(uniq(c.notes), c.id + ': a note code once');
        c.rows.forEach((r) => { assert.ok(FX.LIB_W0.keys.includes(r[0]), c.id + ': kind ' + r[0]); if (r[2]) near(assert, r[2].reduce((a, b) => a + b, 0), r[1], 1e-9, c.id + ': measured joints add up to the run'); });
        if (c.rows.every((r) => r[1] !== null)) near(assert, B.top_ft + c.rows.reduce((a, r) => a + r[1], 0), c.bot, 1e-9, c.id + ': the rows add up to the bottom');
        const before = B.top_ft + B.rows.reduce((a, r) => a + r[1], 0);
        if (c.op === 'placeAt') assert.strictEqual(c.notes.includes('PUSHED') || c.notes.includes('EXTENDED'), c.bot > before + 1e-9, c.id + ': the bottom moves down exactly when PUSHED or EXTENDED is noted (D-a)');
      });
      assert.ok(ok.length >= 16, 'at least 16 cases with a full expected row list (' + ok.length + ')');
      Object.keys(P.BASE).forEach((b) => P.BASE[b].rows.forEach((r) => { if (r[2]) near(assert, r[2].reduce((a, x) => a + x, 0), r[1], 1e-9, 'base ' + b + ': measured joints add up'); }));
      // phrases
      const PH = FX.PHRASES;
      assert.ok(PH.length >= 40 && uniq(PH.map((c) => c.id)), 'at least 40 phrases with unique ids (' + PH.length + ')'); assert.ok(uniq(PH.map((c) => [c.t, c.m, c.dc, !!c.tvd, (c.plan || {}).on].join('|'))), 'no phrase twice in the same setting');
      PH.forEach((c) => {
        assert.ok(typeof c.t === 'string' && typeof c.m === 'boolean' && typeof c.dc === 'boolean', c.id + ': text and display setting'); assert.ok(!!c.cmds !== !!c.err, c.id + ': either cmds or err');
        (c.cmds || []).forEach((x) => { assert.ok(S.cmdOps0.includes(x[0]), c.id + ': op ' + x[0]); Object.keys(x[1]).forEach((k) => assert.ok(S.cmdArgs[x[0]].includes(k), c.id + ': ' + x[0] + '.' + k + ' is an argument')); });
        (c.err || []).forEach((code) => assert.ok(FX.CODES.cmdErrors.includes(code), c.id + ': ' + code)); if (c.err) assert.strictEqual(c.at.length, c.err.length, c.id + ': a position per error');
        if (c.plan) { assert.ok(['blank', 'A', 'B'].includes(c.plan.on) || P.BASE[c.plan.on], c.id + ': plan base'); (c.plan.err || []).forEach((code) => assert.ok(FX.CODES.cmdErrors.concat(FX.CODES.opErrors).includes(code), c.id + ': ' + code)); (c.plan.kinds || []).forEach((k) => assert.ok(S.planLineKinds.includes(k))); }
        if (c.err && c.plan) assert.deepStrictEqual(c.plan.err, c.err, c.id + ': an entry that does not read fails the dry run with the same codes');
      });
      FX.CODES.cmdErrors.forEach((code) => assert.ok(PH.some((c) => (c.err || (c.plan && c.plan.err) || []).includes(code)), 'a phrase that fails with ' + code));
      assert.ok(PH.filter((c) => c.cmds && c.m).length >= 10 && PH.filter((c) => c.cmds && !c.m).length >= 10 && PH.filter((c) => c.cmds && c.dc).length >= 5, 'Metric, Imperial and decimal-comma phrases');
      assert.ok(PH.some((c) => c.plan && c.plan.ask) && PH.some((c) => (c.err || [])[0] === 'AMBIGUOUS' && c.cand), 'a typo that asks, an ambiguous name');
      S.cmdOps0.forEach((op) => assert.ok(Array.isArray(S.cmdArgs[op]), 'cmdArgs for ' + op));
      const D = FX.DESCRIBE; assert.strictEqual(D.t.split('\n').length, D.ops.length); assert.strictEqual(D.kinds.filter((k) => k !== 'tubing').length, D.tools); assert.deepStrictEqual(Object.keys(D.tops_m), D.kinds.filter((k) => k !== 'tubing'));
    },
  },
  {
    name: 'XS3 every wave-0 API name exists with the right type: each file alone (smoke shape), all in Round-9 order, and as the build loads them',
    wp: WP, opts: false,
    run(app, assert) {
      const mine = env.SOURCES.filter(onDisk);
      assert.deepStrictEqual(mine, ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js'], 'the five engine files of wave 0');
      assert.deepStrictEqual(env.FILES.slice().sort(), env.FILES, 'the load order is the file-name order (Round 9)');
      // each file alone: no document, no units layer, no other module, window a separate object
      mine.forEach((f) => {
        const E = engines({ files: [f], smoke: true });
        assert.deepStrictEqual(errors(E), [], f + ' alone: no console.error (self-test)');
        assert.strictEqual(checkApi(assert, E.win, f + ' alone', [f]) >= 1, true, f + ': at least one namespace');
        assert.deepStrictEqual(Object.keys(E.win).filter((k) => !/^WTS_schem(_fmt|_lib|_draw|_cmd)?$/.test(k)), [], f + ' alone: nothing else on window');
        Object.keys(E.ctx).forEach((k) => assert.ok(['console', 'Math', 'JSON', 'window'].includes(k), f + ' alone: no global ' + k));
      });
      // all together, three ways
      [['in Round-9 order', {}], ['in the smoke shape', { smoke: true }], ['as the build loads them', { strip: true, smoke: true }], ['with the units layer and the 1,5 option', { metric: true, dc: true }]].forEach(([what, o]) => {
        const E = engines(o);
        assert.deepStrictEqual(errors(E), [], what + ': no console.error');
        assert.strictEqual(checkApi(assert, E.win, what, E.files), 7, what + ': the seven namespaces of the six files these contexts load');
        // the frozen lists the engines carry
        assert.deepStrictEqual(plain(E.D.SYMBOL_KEYS), FX.SYMBOL_KEYS, what + ': SYMBOL_KEYS'); assert.deepStrictEqual(plain(E.F.CATS), FX.FMT_CATS, what + ': fmt CATS');
        FX.LIB_W0.keys.forEach((k) => assert.ok(E.L.ENTRIES[k] && E.L.ENTRIES[k].key === k, what + ': catalogue entry ' + k)); FX.FEATURES.forEach((k) => assert.strictEqual(typeof E.S.FEATURES[k], 'boolean', what + ': feature flag ' + k));
        assert.strictEqual(E.S.VERSION, FX.CONST.VERSION); assert.strictEqual(E.S.CAP_BYTES, FX.CONST.CAP_BYTES); assert.strictEqual(E.S.EPS, FX.CONST.EPS); assert.strictEqual(E.S.store.KEY, FX.STORE.KEY);
        FX.SYMBOLS_W0.forEach((k) => assert.strictEqual(typeof E.D.symbols[k], 'function', what + ': symbol ' + k + ' is drawn natively'));
        FX.LIB_W0.keys.forEach((k) => { assert.strictEqual(E.L.ENTRIES[k].sym, FX.LIB_W0.sym[k], what + ': symbol of ' + k); assert.strictEqual(!!E.L.ENTRIES[k].pipe, FX.LIB_W0.pipe.includes(k), what + ': pipe flag of ' + k); });
      });
      // the page namespace of the table is checked by the same code once its file exists
      assert.strictEqual(FX.API.WTS_schem_page.file, '49-calc-schem.js');
    },
  },
  {
    name: 'XS4 (app) the wave-0 API in the app build; no other global, no timer and no console error from the engine files',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      assert.strictEqual(checkApi(assert, W, 'app build') >= 7, true, 'the namespaces of the files on disk');
      const allowed = ['WTS_schem', 'WTS_schem_fmt', 'WTS_schem_lib', 'WTS_schem_draw', 'WTS_schem_cmd', 'WTS_schem_page', 'WTS_schem_ext', 'WTS_schem_sheet', 'WTS_schem_io', 'WTS_schem_shop'];
      Object.keys(W).filter((k) => /^WTS_schem|^wsb/i.test(k)).forEach((k) => assert.ok(allowed.includes(k), 'global ' + k + ' is a namespace of the plan'));
      assert.deepStrictEqual(plain(W.WTS_schem_draw.SYMBOL_KEYS), FX.SYMBOL_KEYS);
      if (!onDisk('49-calc-schem.js')) {
        assert.ok(!(W.WTS_calcRegistry && W.WTS_calcRegistry.schematic), 'no route until the page file exists'); assert.strictEqual(typeof W.calcSchematic, 'undefined');
      }
      assert.strictEqual(app.storage.getItem(FX.STORE.KEY), null, 'nothing is written at load');
      // a house trap: the help validator takes every Round-9 file that holds the text key: '<route>' for a source file of that page
      // (help-content.test.js srcTexts). Catalogue keys such as casing and gaslift are also page keys, so no schematic file may write
      // another page's key as a literal `key:` property (pass it as an argument instead).
      const host = fs.readFileSync(path.join(env.BUILD, '..', 'well-testing-app.html'), 'utf8'), line = (host.match(/const pages = \{[^\n]*\};/) || [''])[0];
      const routes = new Set((line.match(/[{,]\s*([a-z0-9_]+)\s*:/g) || []).map((t) => t.replace(/[{,:\s]/g, '')).concat(Object.keys(W.WTS_calcRegistry || {})));
      assert.ok(routes.size >= 60 && routes.has('casing') && routes.has('gaslift'), 'the page keys of the app (' + routes.size + ')');
      routes.delete('schematic');
      fs.readdirSync(env.BUILD).filter((f) => /^4\d-calc-schem.*\.js$/.test(f)).forEach((f) => {
        const src = fs.readFileSync(path.join(env.BUILD, f), 'utf8');
        routes.forEach((r) => assert.ok(!new RegExp("key:\\s*['\"]" + r + "['\"]").test(src), f + " writes key: '" + r + "' — the help validator would take it for the source of that page"));
      });
      app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left by the engines'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error');
    },
  },
];
