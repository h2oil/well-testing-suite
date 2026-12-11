// Release 5.0 — frozen contract fixtures (docs/V5-PLAN.md §3.0, §3.9 item 1; lead, Wave 0).
//
//   V5S1 hash pins: each of the eight lane fixtures tests/_v5-l<n>-shapes.js is pinned by the SHA-256 of its text (LF). A contract
//        change goes through the lead: a plan §10 record, a VERSION bump inside the fixture and a new pin here (never in a lane).
//   V5S2 each fixture loads as plain data (module.exports, VERSION 'v5-l<n>-<k>', CASES / API objects), case ids unique per fixture.
//   V5S3 every 5.0 namespace a fixture names exists on window: built, or the Wave-0 stub ({ok:false, code:'NOT_BUILT'} and listed in
//        window.__V5_STUBS). Once a lane replaces its stub the namespace must not be NOT_BUILT any more (no half-stub).
//   V5S6 (5.1 Wave 0, docs/V5X-PLAN.md §5.1-5 / §5.1-12) the 5.1 fixture tests/_v5x-51-shapes.js and the frozen copy tests/_zip65-v50.js are
//        pinned by SHA-256 (LF) and VERSION; the 5.1 fixture is plain data. Later 5.x fixtures are pinned at their own release's Wave 0.
//   V5S7 every 5.1 namespace (WTS_zip, WTS_xlsx, WTS_reportTpl, WTS_runSnap) exists, built or a Wave-0 stub listed in __V5_STUBS; the frozen
//        _zip65-v50.js zip() gives the bytes of the shipped 65 WTS_modbusBridgeSetup.zip and the fixture digests (F2, F2b).
//   V5S8 (5.2 Wave 0, docs/V5X-PLAN.md §5.2.9 / §5.2.14) the 5.2 fixture tests/_v5x-52-shapes.js is pinned (SHA-256 of the LF text + VERSION),
//        the same pin as v5x-52-shapes.test.js X52-1 (each fixture pinned twice: its release test and this shared list).
//   V5S9 (5.3 Wave 0, docs/V5X-PLAN.md §5.3.9 / §5.3.15) the 5.3 fixture tests/_v5x-53-shapes.js (VERSION v5x-53-3) and the two frozen copies
//        tests/_v53-frozen/48-calc-wellkill.js / 49-calc-fluids.js are pinned (the same pins as v53-shapes.test.js X53-1).
//   V5S10 (5.5 Wave 0, docs/V5X-PLAN.md §5.5-9 / §5.5-12) the 5.5 fixture tests/_v5x-55-shapes.js (VERSION v5x-55-2) and the frozen copy
//        tests/_v55-frozen/29-multiwell-v53.js are pinned (the same pins as v55-shapes.test.js X55-1).
//   V5S11 (5.4 Wave 0, docs/V5X-PLAN.md section 5.4 §7 / §15) the 5.4 fixture tests/_v5x-54-shapes.js (VERSION v5x-54-1, confirmed unchanged at the
//        Wave 0) is pinned (the same pin as wp-plan-shapes.test.js PS1).
//   V5S4 the Wave-0 wiring: Round-8 FILES carry the three new names in place, STATE_FIELDS / PRISM_KEYS carry design / matbal /
//        rtaMatch, PRiSM_reportSectionsExtra is an array whose entries reach the PRiSM report model, the testlog row sits after wts.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V5W0';
const DIR = __dirname;
// SHA-256 of the fixture text with CRLF → LF (Wave 0, 2026-12-05; plan §10.0 lists the corrections behind each VERSION).
const PINS = {
  '_v5-l1-shapes.js': { version: 'v5-l1-2', sha256: 'ee2cec4d522379bfcd281df4d2e499ed490ea22e7d04ea90e5496dae5aed8b25' },
  '_v5-l2-shapes.js': { version: 'v5-l2-3', sha256: 'ee46f11444100c4e98d2e9c81947fb10c0d31d7a8960873c505f9d728a0d9c22' },
  '_v5-l3-shapes.js': { version: 'v5-l3-1', sha256: 'a4de294bb542d855539b2781b053d76ff16e507c881d9ecc921428debc92c8e4' },
  '_v5-l4-shapes.js': { version: 'v5-l4-2', sha256: '74c7abeddf8babb7134d9f43b0667435109a9ef92a6c954d6b73acd2b5d26933' },
  '_v5-l5-shapes.js': { version: 'v5-l5-2', sha256: '902f768aab974d6d50326d8154c03c0feff8edee4919ece488b85341d7ec8f20' },
  '_v5-l6-shapes.js': { version: 'v5-l6-2', sha256: '81a89c06fbf2b2c476169a3528a83ceb0d4d1707c902e5179e8138686d3e53bb' },
  '_v5-l7-shapes.js': { version: 'v5-l7-3', sha256: '440402e606da5d95d6ac71c373dce7f6baa79ed795bcc5c7a46d8e760c0a8018' },
  '_v5-l8-shapes.js': { version: 'v5-l8-2', sha256: 'acec021dadad7c4b6f94c8c526a9c85fe2197a4c1aa53b6958f089133ad09d1a' },
};
// The namespaces each lane delivers (stubbed at Wave 0 by the lead; the lane replaces the file).
const NAMESPACES = {
  WTS_testlog: { lane: 'L1', file: '49-calc-testlog-engine.js', fns: ['compute', 'periods', 'validate', 'cleanup', 'reportModel', 'toPrism', 'toGasdeliv', 'toWpTests'] },
  WTS_uncert: { lane: 'L2', file: '49-calc-uncert.js', fns: ['combine', 'budget', 'perturb', 'reconcile'] },
  WTS_import: { lane: 'L2', file: '49-calc-import.js', fns: ['map', 'detect', 'datum', 'gaugeDiff'] },
  PRiSM_design: { lane: 'L3', file: '39-prism-design.js', fns: ['plan'] },
  PRiSM_matbal: { lane: 'L3', file: '52-prism-matbal.js', fns: ['oil', 'gas', 'aquifer'] },
  PRiSM_rtaTC: { lane: 'L4', file: '35-rta-tc.js', fns: ['stems', 'match', 'qc'] },
  WTS_methods: { lane: 'L5', file: '49-calc-methods.js', fns: ['list', 'badge', 'render'] },
  WTS_wp_integrity: { lane: 'L5', file: '49-calc-wp-integrity.js', fns: ['compute', 'sustained', 'validateRec'] },
  WTS_store: { lane: 'L6', file: '40-calc-store.js', fns: ['init', 'get', 'put', 'list', 'remove', 'usage', 'getSync', 'migrate'] },
  WTS_docx: { lane: 'L7', file: '49-calc-docx.js', fns: ['build'] },
  WTS_audit: { lane: 'L7', file: '49-calc-audit.js', fns: ['append', 'list', 'verify', 'chainHash'] },
};
// 5.1 Wave 0 (2026-12-05; docs/V5X-PLAN.md §5.1-12 lists the corrections behind v5x-51-3). A contract change goes through the lead: a §5.1-12
// record, a VERSION bump inside the fixture and a new pin here.
const PINS51 = {
  '_v5x-51-shapes.js': { version: 'v5x-51-3', sha256: '84717730c64f31c1386aa5cecfc793e9eb7c438cb6feae8978b0ab5bf8203842' },
  '_zip65-v50.js': { version: null, sha256: '3005eb14b0db4ef4e684220981dfe9752b0316dc1704d1bb31409314bba68375' },
};
const NAMESPACES51 = {
  WTS_zip: { lane: '5.1/L1', file: '40-calc-zip.js', fns: ['crc32', 'utf8', 'write', 'read'], async: ['read'] },
  WTS_xlsx: { lane: '5.1/L1', file: '49-calc-xlsx.js', fns: ['build', 'fromReportModel', 'grid', 'read', 'exportPage', 'exportJob'], async: ['read'] },
  WTS_reportTpl: { lane: '5.1/L2', file: '49-calc-reptpl.js', fns: ['sanitizeExtra', 'sanitizePageDefault', 'applyBlocks', 'pageTemplate'], async: [] },
  WTS_runSnap: { lane: '5.1/L2', file: '49-calc-runsnap.js', fns: ['sha256', 'build', 'check', 'keep', 'list', 'clear', 'verifyWorkbook', 'verifyJson'], async: ['keep', 'verifyWorkbook'] },
};
// 5.2 Wave 0 (2026-12-05; docs/V5X-PLAN.md §5.2.14 lists the corrections behind v5x-52-4).
const PINS52 = {
  '_v5x-52-shapes.js': { version: 'v5x-52-4', sha256: '2e757342cf5ed254cb0d9ab3eb5941f0b122856d3baf4a90e7462626b172a54f' },
};
// 5.3 Wave 0 (2026-12-05; docs/V5X-PLAN.md §5.3.15 lists the corrections behind v5x-53-3; the frozen copies are the 5.2 tip c77ca82).
const PINS53 = {
  '_v5x-53-shapes.js': { version: 'v5x-53-3', sha256: 'e31f7e9cfec1d2bfa1dd5187f0ff20ad5e0a2d276ee879aaa751a3e4e62053d4' },
  '_v53-frozen/48-calc-wellkill.js': { version: null, sha256: 'c1a40bbcedfaec8fbdb67f923b55cbb2778e21c933bb61c579febf725ca1c1ad' },
  '_v53-frozen/49-calc-fluids.js': { version: null, sha256: '9d1cd36763fd63c3564e26cb839d9bff90027e845a1e97f048f3ec19ae7e2b6f' },
};
// 5.5 Wave 0 (2026-12-10; docs/V5X-PLAN.md §5.5-12 lists the corrections behind v5x-55-2; the frozen copy is the 5.3 tag 42d1cb5).
const PINS55 = {
  '_v5x-55-shapes.js': { version: 'v5x-55-2', sha256: '09430dd97b68db1b55af5f29e8a2adb787cb322bb9da39b9475a85169ec359f4' },
  '_v55-frozen/29-multiwell-v53.js': { version: null, sha256: '81784dfff094427acd8f880a3b73d4e17af5ab7815f18247d20d2b773699d496' },
};
// 5.4 Wave 0 (2026-12-11; docs/V5X-PLAN.md section 5.4 §15: every number re-checked against the shipped surveyMC, no fixture change — the
// Wave-0 corrections W0-C1 … are plan-text / lane-contract corrections outside the fixture).
const PINS54 = {
  '_v5x-54-shapes.js': { version: 'v5x-54-1', sha256: '8513185eee742b050a0083194c9381ffd60436d7d5d53d99dad27d38ddf9e51d' },
};
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');

module.exports = [
  {
    name: 'V5S1 the eight 5.0 lane fixtures are frozen: SHA-256 pins and VERSION strings (bump only through the lead, plan §3.0)',
    wp: WP,
    opts: false,
    run(app, assert) {
      const files = fs.readdirSync(DIR).filter((f) => /^_v5-l\d-shapes\.js$/.test(f)).sort();
      assert.strictEqual(JSON.stringify(files), JSON.stringify(Object.keys(PINS).sort()), 'exactly the eight lane fixtures');
      Object.keys(PINS).forEach((f) => {
        assert.strictEqual(sha(f), PINS[f].sha256, f + ' changed: a contract change needs a plan §10 record, a VERSION bump and a new pin');
        assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS[f].version, f + ' VERSION');
      });
    },
  },
  {
    name: 'V5S2 fixtures are plain data: VERSION, unique case ids, no functions',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS).forEach((f) => {
        const F = require(path.join(DIR, f));
        const n = f.match(/l(\d)/)[1];
        assert.match(F.VERSION, new RegExp('^v5-l' + n + '-\\d+$'), f + ' VERSION form');
        const ids = [];
        Object.keys(F).forEach((k) => { if (Array.isArray(F[k])) F[k].forEach((c) => { if (c && typeof c === 'object' && c.id) ids.push(c.id); }); });
        assert.ok(ids.length > 0, f + ' has cases');
        assert.strictEqual(new Set(ids).size, ids.length, f + ' case ids unique: ' + ids.join(', '));
        const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
        assert.ok(!hasFn(F), f + ' holds no functions (plain data)');
      });
    },
  },
  {
    name: 'V5S3 every 5.0 namespace exists: built, or a Wave-0 stub answering NOT_BUILT and listed in __V5_STUBS; PRiSM_runAsync likewise',
    wp: WP,
    run(app, assert) {
      const W = app.win, stubs = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS : [];
      Object.keys(NAMESPACES).forEach((ns) => {
        const N = NAMESPACES[ns], v = W[ns];
        assert.ok(v && typeof v === 'object', ns + ' (' + N.file + ', ' + N.lane + ') exists');
        N.fns.forEach((f) => assert.strictEqual(typeof v[f], 'function', ns + '.' + f));
        assert.ok(fs.existsSync(path.join(DIR, '..', N.file)), N.file + ' exists');
        if (v.NOT_BUILT) {
          assert.ok(stubs.indexOf(ns) !== -1, ns + ' stub listed in __V5_STUBS');
          const syncFns = N.fns.filter((f) => !(ns === 'WTS_store' && f !== 'getSync'));
          syncFns.filter((f) => !(ns === 'WTS_store' && f === 'getSync')).forEach((f) => {
            const r = v[f]();
            assert.strictEqual(r && r.code, 'NOT_BUILT', ns + '.' + f + '() → NOT_BUILT');
            assert.strictEqual(r.ok, false);
          });
        } else {
          assert.ok(stubs.indexOf(ns) === -1, ns + ' is built: it must not be listed as a stub');
        }
      });
      assert.strictEqual(typeof W.PRiSM_runAsync, 'function', 'PRiSM_runAsync');
      assert.ok(Array.isArray(W.WTS_methods.queue), 'WTS_methods keeps the queue (entries registered before the collector are never lost)');
      assert.strictEqual(W.WTS_methods.register === undefined || typeof W.WTS_methods.register === 'function', true);
      const e = W.WTS_calcRegistry && W.WTS_calcRegistry.testlog;
      assert.ok(e && e.group === 'Well Test & Flowlines' && e.title === 'Test Data Sheet', 'testlog registry entry');
    },
  },
  {
    name: 'V5S4 Wave-0 wiring: Round-8 FILES, STATE_FIELDS / PRISM_KEYS, PRiSM_reportSectionsExtra reaches the report model, testlog after wts',
    wp: WP,
    run(app, assert) {
      const R8 = require(path.join(DIR, '..', 'concat-round8.js')).FILES;
      [['35-rta-dca.js', '35-rta-tc.js'], ['39-prism-fieldtools.js', '39-prism-design.js'], ['52-prism-gas.js', '52-prism-matbal.js']].forEach(([a, b]) => {
        assert.strictEqual(R8.indexOf(b), R8.indexOf(a) + 1, b + ' right after ' + a + ' in the Round-8 FILES list');
      });
      const src33 = fs.readFileSync(path.join(DIR, '..', '33-pta-core.js'), 'utf8');
      const src29 = fs.readFileSync(path.join(DIR, '..', '29-project-save.js'), 'utf8');
      const sf = src33.match(/var STATE_FIELDS = \[([\s\S]*?)\];/)[1], pk = src29.match(/var PRISM_KEYS = \[([\s\S]*?)\];/)[1];
      ['design', 'matbal', 'rtaMatch'].forEach((k) => {
        assert.ok(sf.indexOf("'" + k + "'") !== -1, 'STATE_FIELDS has ' + k);
        assert.ok(pk.indexOf("'" + k + "'") !== -1, 'PRISM_KEYS has ' + k);
      });
      // a PRiSM_reportSectionsExtra entry lands in the report model; when() false or a throwing block is skipped
      const W = app.win;
      assert.ok(Array.isArray(W.PRiSM_reportSectionsExtra), 'array hook');
      // restore round trip of the new state fields (plain objects; absent = as before)
      W.PRiSM_state = W.PRiSM_state || {};
      W.PRiSM_state.design = { v: 1, objectives: [{ kind: 'radial' }] };
      const snap = W.PRiSM_saveState();
      assert.ok(snap && snap.design && snap.design.v === 1, 'design saved');
      delete W.PRiSM_state.design;
      W.PRiSM_restoreState(snap);
      assert.ok(W.PRiSM_state.design && W.PRiSM_state.design.v === 1, 'design restored');
      delete W.PRiSM_state.design;
      const html = fs.readFileSync(path.join(DIR, '..', '..', 'well-testing-app.html'), 'utf8');
      assert.match(html, /'wts', 'testlog', 'bottomsup'/, '__NAV_ORDER: testlog after wts');
    },
  },
  {
    name: 'V5S5 PRiSM_reportSectionsExtra: an entry with when() true reaches the PRiSM report model as a block section; when() false / a throw are skipped',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.PRiSM_reportSectionsExtra.push({ id: 'w0demo', title: 'Wave-0 demo', order: 5, when: () => true, blocks: () => [{ kind: 'kv', pairs: [['a', '1']] }] });
      W.PRiSM_reportSectionsExtra.push({ id: 'w0off', title: 'Off', when: () => false, blocks: () => [] });
      W.PRiSM_reportSectionsExtra.push({ id: 'w0bad', title: 'Bad', blocks: () => { throw new Error('boom'); } });
      app.seedSample();
      const m = W.PRiSM_reportData();
      assert.ok(m && Array.isArray(m.extra), 'report model with extra sections (PRiSM_reportData)');
      const ids = m.extra.map((s) => s.id);
      assert.ok(ids.indexOf('w0demo') !== -1, 'entry reached the model: ' + ids.join(', '));
      assert.ok(ids.indexOf('w0off') === -1 && ids.indexOf('w0bad') === -1, 'when() false and a throwing entry are skipped');
      const s = m.extra.filter((x) => x.id === 'w0demo')[0];
      assert.strictEqual(JSON.stringify(s.blocks), JSON.stringify([{ kind: 'kv', pairs: [['a', '1']] }]), 'blocks normalised');
      W.PRiSM_reportSectionsExtra.length = 0;
    },
  },
  {
    name: 'V5S6 the 5.1 fixture and the frozen 65 ZIP copy are pinned (SHA-256 + VERSION; bump only through the lead, V5X-PLAN §5.1-12); plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS51).forEach((f) => {
        assert.strictEqual(sha(f), PINS51[f].sha256, f + ' changed: a contract change needs a §5.1-12 record, a VERSION bump and a new pin');
        if (PINS51[f].version) assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS51[f].version, f + ' VERSION');
      });
      const F = require(path.join(DIR, '_v5x-51-shapes.js'));
      assert.match(F.VERSION, /^v5x-51-\d+$/, 'VERSION form');
      assert.ok(Object.isFrozen(F), 'module.exports is frozen');
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.strictEqual(F.INTEGRITY.id, 'wellintegrity');
      assert.ok(F.INTEGRITY.name && F.INTEGRITY.builtin === true, 'the built-in carries the RT_BUILTIN fields (name, builtin)');
      assert.strictEqual(F.SHEET_ORDER.length, 6);
      assert.strictEqual(F.PARTS_ONE_TABLE_ONE_CHART.length, 17, 'F9 17 parts');
      const Z = require(path.join(DIR, '_zip65-v50.js'));
      ['utf8', 'crc32', 'zip'].forEach((k) => assert.strictEqual(typeof Z[k], 'function', '_zip65-v50.js exports ' + k));
    },
  },
  {
    name: 'V5S7 every 5.1 namespace exists (built, or a Wave-0 stub answering NOT_BUILT and listed in __V5_STUBS); frozen 65 zip = shipped 65 = fixture digests',
    wp: WP,
    async run(app, assert) {
      const W = app.win, stubs = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS : [];
      for (const ns of Object.keys(NAMESPACES51)) {
        const N = NAMESPACES51[ns], v = W[ns];
        assert.ok(v && typeof v === 'object', ns + ' (' + N.file + ', ' + N.lane + ') exists');
        N.fns.forEach((f) => assert.strictEqual(typeof v[f], 'function', ns + '.' + f));
        assert.ok(fs.existsSync(path.join(DIR, '..', N.file)), N.file + ' exists');
        if (v.NOT_BUILT) {
          assert.ok(stubs.indexOf(ns) !== -1, ns + ' stub listed in __V5_STUBS');
          for (const f of N.fns) {
            const r0 = v[f](), r = N.async.indexOf(f) !== -1 ? await r0 : r0;
            assert.ok(N.async.indexOf(f) === -1 || (r0 && typeof r0.then === 'function'), ns + '.' + f + ' returns a Promise (asynchronous in the contract)');
            assert.strictEqual(r && r.code, 'NOT_BUILT', ns + '.' + f + '() → NOT_BUILT');
            assert.strictEqual(r.ok, false);
          }
        } else {
          assert.ok(stubs.indexOf(ns) === -1, ns + ' is built: it must not be listed as a stub');
        }
      }
      // the frozen copy is the shipped 65 writer, and both give the fixture digests
      const F = require(path.join(DIR, '_v5x-51-shapes.js')), Z = require(path.join(DIR, '_zip65-v50.js'));
      const hex = (b) => crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
      const d = new Date(2026, 8, 30, 12, 34, 56), e = [{ name: 'a.txt', data: 'hello' }];
      const mine = Z.zip(e, d), shipped = W.WTS_modbusBridgeSetup.zip(e, new W.Date(d.getTime()));
      assert.strictEqual(mine.length, F.ZIP.oneEntryBytes, 'F2b 113 bytes');
      assert.strictEqual(hex(mine), F.ZIP.profile65.sha256, 'F2b 65 profile SHA-256');
      assert.strictEqual(hex(shipped), hex(mine), 'the shipped 65 zip gives the frozen bytes');
      assert.strictEqual(Z.crc32(Z.utf8('123456789')), F.CRC32['123456789'], 'F2 check value');
      assert.strictEqual(W.WTS_modbusBridgeSetup.crc32(Z.utf8('hello')), F.CRC32.hello, 'F2 hello (shipped 65)');
      const dv = new DataView(mine.buffer);
      assert.strictEqual(dv.getUint16(10, true), F.ZIP.profile65.dosTime, 'dosTime');
      assert.strictEqual(dv.getUint16(12, true), F.ZIP.profile65.dosDate, 'dosDate');
      assert.strictEqual(dv.getUint32(40 + 38, true), F.ZIP.profile65.extAttr644, 'external attributes 0o644');
    },
  },
  {
    name: 'V5S8 the 5.2 fixture is pinned (SHA-256 + VERSION; bump only through the lead, V5X-PLAN §5.2.14) and is plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS52).forEach((f) => {
        assert.strictEqual(sha(f), PINS52[f].sha256, f + ' changed: a contract change needs a §5.2.14 record, a VERSION bump and a new pin');
        assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS52[f].version, f + ' VERSION');
      });
      const F = require(path.join(DIR, '_v5x-52-shapes.js'));
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.strictEqual(F.ROUTE.key, 'integrity');
    },
  },
  {
    name: 'V5S9 the 5.3 fixture and the frozen wellkill / fluids copies are pinned (SHA-256 + VERSION; bump only through the lead, V5X-PLAN §5.3.15); plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS53).forEach((f) => {
        assert.strictEqual(sha(f), PINS53[f].sha256, f + ' changed: a contract change needs a §5.3.15 record, a VERSION bump and a new pin');
        if (PINS53[f].version) assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS53[f].version, f + ' VERSION');
      });
      const F = require(path.join(DIR, '_v5x-53-shapes.js'));
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.strictEqual(F.STORAGE.rheoFluids, 'wts_rheo_fluids');
    },
  },
  {
    name: 'V5S10 the 5.5 fixture and the frozen 29-multiwell copy are pinned (SHA-256 + VERSION; bump only through the lead, V5X-PLAN §5.5-12); plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS55).forEach((f) => {
        assert.strictEqual(sha(f), PINS55[f].sha256, f + ' changed: a contract change needs a §5.5-12 record, a VERSION bump and a new pin');
        if (PINS55[f].version) assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS55[f].version, f + ' VERSION');
      });
      const F = require(path.join(DIR, '_v5x-55-shapes.js'));
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.strictEqual(F.AUDIT_1.journalKey, 'wts_audit_journal');
    },
  },
  {
    name: 'V5S11 the 5.4 fixture is pinned (SHA-256 + VERSION; bump only through the lead, V5X-PLAN section 5.4 §15); plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      Object.keys(PINS54).forEach((f) => {
        assert.strictEqual(sha(f), PINS54[f].sha256, f + ' changed: a contract change needs a 5.4 §15 record, a VERSION bump and a new pin');
        assert.strictEqual(require(path.join(DIR, f)).VERSION, PINS54[f].version, f + ' VERSION');
      });
      const F = require(path.join(DIR, '_v5x-54-shapes.js'));
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.strictEqual(F.METHODS_D17.planGeometry, 'pinned');
    },
  },
];
