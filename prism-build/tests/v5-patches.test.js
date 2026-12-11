// Release 5.0 host patches (docs/V5-PLAN.md V5-D10, §5.3; lead, Wave 0) and the Wave-0 harness hooks (§3.9 item 4).
//
//   V5P1 the five host patches apply in the fixed order help → wts → v5-report → v5-shell → v5-calc; the three v5 patches applied in
//        reverse give the same HTML; a second pass changes nothing (idempotent); every v5 edit has a unique done marker and anchors
//        that occur exactly once in the base and are disjoint from every other v5 patch's anchors.
//   V5P2 each v5 patch script has the help-host-patch.js API (EDITS, patch, patchReport, main) and a dry run never writes.
//   V5P3 harness hooks: loadApp({hostPatches}) applies them in the fixed order whatever the given order; loadApp({idb:'fake'}) puts the
//        IndexedDB fake on the global before the app loads and shares it across reload(); loadApp({worker:'shim'}) sets the shim flag.
//   V5P4 (5.1 Wave 0, docs/V5X-PLAN.md X-D8 / §5.1-4) the two v51 patches (v51-xlsx, v51-tpl) apply after the five fixed patches in EITHER order
//        with the same HTML, a second pass changes nothing, done markers are unique, each anchor occurs once in the patched 5.0 host and the
//        anchors of the two v51 patches are disjoint; both scripts have the shared API, a dry run never writes, and loadApp({hostPatches})
//        takes them. The Wave-0 skeletons have empty EDITS; the check bites once the lanes fill them.
//   V5P5 (5.1 Wave 0) harness hooks for the workbook lanes: loadApp({blob:'binary'}) keeps a Blob's exact bytes (a stored ZIP survives the round
//        trip and app.downloads[i].bytes holds them); loadApp({streams:'node'}) adds DecompressionStream / Response and Blob.stream(), and
//        globals can take one away again; the default app keeps the text Blob and has no DecompressionStream (unchanged).
//   V5P6 (5.5 Wave 0, docs/V5X-PLAN.md X-D8 / XR-5) v55 after the whole fixed order: the 5.x patches (v51-xlsx, v51-tpl, v53, v55) applied in the
//        reverse order after the five fixed ones give the same HTML as the fixed order, and a second pass changes nothing (v55-patch.test.js
//        checks the anchors and the planned edits).
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'V5W0';
const BUILD = path.join(__dirname, '..');
const V5 = ['v5-report', 'v5-shell', 'v5-calc'];
const V51 = ['v51-xlsx', 'v51-tpl'];
const mod = (n) => require(path.join(BUILD, n + '-host-patch.js'));

module.exports = [
  {
    name: 'V5P1 host patches: fixed order = reversed v5 order, idempotent, unique markers, disjoint anchors (plan §5.3)',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness;
      const base = H.buildFromSources({ silent: true }).html;
      // After the integrator's --apply (release 5.0) the host already carries every v5 edit: the anchors are consumed, so check that
      // every done marker is present exactly once and that a further pass in either order changes nothing.
      if (V5.every((n) => mod(n).EDITS.every((e) => base.includes(e.marker)))) {
        V5.forEach((n) => mod(n).EDITS.forEach((e) => assert.ok(base.split(e.marker).length - 1 >= 1, n + ' ' + e.id + ' marker present')));
        assert.ok(H.applyHostPatches(base, ['help', 'wts'].concat(V5)).html === base, 'applied host: a second pass changes nothing');
        assert.ok(H.applyHostPatches(base, V5.slice().reverse(), V5.slice().reverse()).html === base, 'applied host: reverse pass changes nothing');
        const mk = []; V5.forEach((n) => mod(n).EDITS.forEach((e) => mk.push(e.marker)));
        assert.strictEqual(new Set(mk).size, mk.length, 'done markers unique');
        return;
      }
      const fwd = H.applyHostPatches(base, ['help', 'wts'].concat(V5)).html;
      const pre = H.applyHostPatches(base, ['help', 'wts']).html;
      const rev = H.applyHostPatches(pre, V5.slice().reverse(), V5.slice().reverse()).html;
      assert.ok(fwd === rev, 'v5 patches in reverse order give the same HTML');
      const again = H.applyHostPatches(fwd, ['help', 'wts'].concat(V5)).html;
      assert.ok(again === fwd, 'a second pass changes nothing');
      const markers = [], anchors = [];
      V5.forEach((n) => {
        const E = mod(n).EDITS;
        assert.ok(Array.isArray(E), n + ' EDITS');
        E.forEach((e) => {
          assert.ok(e.id && e.marker && Array.isArray(e.steps) && e.steps.length, n + ' edit shape ' + e.id);
          markers.push(e.marker);
          e.steps.forEach((s) => {
            const k = base.split(s.find).length - 1;
            assert.strictEqual(k, 1, n + ' ' + e.id + ': anchor occurs once in the base (' + k + ')');
            anchors.push({ n, id: e.id, at: base.indexOf(s.find), end: base.indexOf(s.find) + s.find.length });
          });
        });
      });
      assert.strictEqual(new Set(markers).size, markers.length, 'done markers unique');
      for (let i = 0; i < anchors.length; i++) for (let j = i + 1; j < anchors.length; j++) {
        const a = anchors[i], b = anchors[j];
        if (a.n === b.n) continue;
        assert.ok(a.end <= b.at || b.end <= a.at, 'anchors of ' + a.n + ' ' + a.id + ' and ' + b.n + ' ' + b.id + ' overlap');
      }
    },
  },
  {
    name: 'V5P2 each v5 patch script has the shared API; a dry run never writes',
    wp: WP,
    opts: false,
    run(app, assert) {
      const html = path.join(BUILD, '..', 'well-testing-app.html');
      const before = fs.statSync(html).mtimeMs;
      V5.forEach((n) => {
        const M = mod(n);
        ['patch', 'patchReport', 'main'].forEach((f) => assert.strictEqual(typeof M[f], 'function', n + '.' + f));
        const log = console.log; console.log = () => {};
        try { assert.strictEqual(M.main([]), 0, n + ' dry run ok'); } finally { console.log = log; }
      });
      assert.strictEqual(fs.statSync(html).mtimeMs, before, 'the HTML was not written');
    },
  },
  {
    name: 'V5P3 harness hooks: hostPatches in the fixed order, idb fake (shared across reload), worker shim flag',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const a = ctx.loadApp({ hostPatches: ['v5-calc', 'help', 'v5-report'] });
      assert.strictEqual(a.hostPatches.join(','), 'help,v5-report,v5-calc', 'fixed order whatever the given order');
      assert.ok(!a.win.indexedDB, 'no IndexedDB by default');
      a.dispose && a.dispose();
      let threw = false;
      try { ctx.loadApp({ hostPatches: ['nope'] }); } catch (e) { threw = /unknown host patch/.test(e.message); }
      assert.ok(threw, 'unknown patch name throws');
      const b = ctx.loadApp({ idb: 'fake', worker: 'shim' });
      assert.ok(b.win.indexedDB && typeof b.win.indexedDB.open === 'function', 'IndexedDB fake on the global');
      assert.ok(b.idb && b.idb.indexedDB === b.win.indexedDB, 'app.idb is the mock');
      assert.strictEqual(b.win.__V5_WORKER, 'shim', 'worker shim flag');
      assert.ok(typeof b.win.Worker === 'undefined', 'no Worker under the shim');
      const c = b.reload();
      assert.ok(c.win.indexedDB === b.idb.indexedDB, 'reload shares the IndexedDB fake');
      b.dispose && b.dispose(); c.dispose && c.dispose();
    },
  },
  {
    name: 'V5P4 v51 host patches: either order after the five fixed ones, idempotent, unique markers, anchors once and disjoint; API; harness hook',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness;
      const fixed = ['help', 'wts'].concat(V5);
      const base = H.applyHostPatches(H.buildFromSources({ silent: true }).html, fixed).html;   // the 5.0 host (already applied: a no-op)
      const ab = H.applyHostPatches(base, V51, V51).html, ba = H.applyHostPatches(base, V51, V51.slice().reverse()).html;
      assert.ok(ab === ba, 'v51-xlsx → v51-tpl and v51-tpl → v51-xlsx give the same HTML');
      assert.ok(H.applyHostPatches(ab, fixed.concat(V51)).html === ab, 'a second pass of all seven changes nothing');
      const markers = [], anchors = [];
      V51.forEach((n) => {
        const M = mod(n);
        assert.ok(Array.isArray(M.EDITS), n + ' EDITS');
        ['patch', 'patchReport', 'main'].forEach((fn) => assert.strictEqual(typeof M[fn], 'function', n + '.' + fn));
        M.EDITS.forEach((e) => {
          assert.ok(e.id && e.marker && Array.isArray(e.steps) && e.steps.length, n + ' edit shape ' + e.id);
          assert.ok(e.marker.indexOf(n + '-host-patch:') !== -1, n + ' ' + e.id + ' marker names its script');
          markers.push(e.marker);
          if (base.includes(e.marker)) return;   // already applied to the host (after the integrator's --apply)
          e.steps.forEach((st) => {
            const k = base.split(st.find).length - 1;
            assert.strictEqual(k, 1, n + ' ' + e.id + ': anchor occurs once in the 5.0 host (' + k + ')');
            anchors.push({ n, id: e.id, at: base.indexOf(st.find), end: base.indexOf(st.find) + st.find.length });
          });
        });
      });
      assert.strictEqual(new Set(markers).size, markers.length, 'done markers unique');
      for (let i = 0; i < anchors.length; i++) for (let j = i + 1; j < anchors.length; j++) {
        const a = anchors[i], b = anchors[j];
        if (a.n === b.n) continue;
        assert.ok(a.end <= b.at || b.end <= a.at, 'anchors of ' + a.n + ' ' + a.id + ' and ' + b.n + ' ' + b.id + ' overlap');
      }
      const html = path.join(BUILD, '..', 'well-testing-app.html'), before = fs.statSync(html).mtimeMs;
      V51.forEach((n) => { const log = console.log; console.log = () => {}; try { assert.strictEqual(mod(n).main([]), 0, n + ' dry run ok'); } finally { console.log = log; } });
      assert.strictEqual(fs.statSync(html).mtimeMs, before, 'the HTML was not written');
      assert.strictEqual(H.HOST_PATCH_ORDER.slice(H.HOST_PATCH_ORDER.indexOf('v5-calc') + 1, H.HOST_PATCH_ORDER.indexOf('v5-calc') + 3).join(','), 'v51-xlsx,v51-tpl', 'harness order: the v51 pair right after v5-calc (5.3 appends v53 after them, v53-patch.test.js)');
      const a = ctx.loadApp({ hostPatches: ['v51-tpl', 'v5-calc', 'v51-xlsx'] });
      assert.strictEqual(a.hostPatches.join(','), 'v5-calc,v51-xlsx,v51-tpl', 'loadApp takes the v51 names in the fixed order');
      a.dispose && a.dispose();
    },
  },
  {
    name: 'V5P5 harness hooks: blob "binary" keeps exact bytes, streams "node" inflates deflate-raw, globals can remove a stream; default unchanged',
    wp: WP,
    opts: false,
    async run(app, assert, ctx) {
      const zlib = require('zlib');
      const bin = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff, 0x00, 0x80, 0xc3, 0x28]);
      const d = ctx.loadApp({});
      assert.strictEqual(typeof d.win.DecompressionStream, 'undefined', 'default: no DecompressionStream');
      assert.strictEqual(new d.win.Blob(['abc']).size, 3, 'default text Blob unchanged');
      d.dispose && d.dispose();
      const b = ctx.loadApp({ blob: 'binary' });
      const bb = new b.win.Blob([bin], { type: 'application/zip' }), back = new Uint8Array(await bb.arrayBuffer());
      assert.ok(bb.size === bin.length && back.length === bin.length && back.every((v, i) => v === bin[i]), 'exact bytes');
      assert.strictEqual(new b.win.File([bin], 'a.xlsx').size, bin.length, 'File too');
      assert.strictEqual(new b.win.Blob(['a', bb.slice(0, 2)]).size, 3, 'slice by byte, mixed parts');
      assert.strictEqual(typeof b.win.DecompressionStream, 'undefined', 'binary alone adds no streams');
      const u = b.win.URL.createObjectURL(bb), a = b.win.document.createElement('a');
      a.href = u; a.download = 'x.zip'; b.win.document.body.appendChild(a); a.click(); b.flush(10);
      const dl = b.downloads.filter((x) => x.filename === 'x.zip')[0];
      assert.ok(dl && dl.bytes && dl.bytes.length === bin.length && dl.bytes[4] === 0xff, 'download keeps the bytes');
      b.dispose && b.dispose();
      const s = ctx.loadApp({ streams: 'node' }), W = s.win;
      const raw = zlib.deflateRawSync(Buffer.from('hello workbook'));
      const st = new W.Blob([new Uint8Array(raw)]).stream().pipeThrough(new W.DecompressionStream('deflate-raw'));
      assert.strictEqual(new TextDecoder().decode(new Uint8Array(await new W.Response(st).arrayBuffer())), 'hello workbook', 'deflate-raw inflated');
      s.dispose && s.dispose();
      const n = ctx.loadApp({ streams: 'node', globals: { DecompressionStream: undefined } });
      assert.ok(typeof n.win.DecompressionStream === 'undefined' && typeof n.win.Response === 'function', 'globals take one stream away');
      n.dispose && n.dispose();
    },
  },
  {
    name: 'V5P6 the 5.x patches (v51 pair, v53, v55) in reverse after the five fixed ones give the fixed-order HTML; idempotent',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, X = ['v51-xlsx', 'v51-tpl', 'v53', 'v55'], FX = ['help', 'wts'].concat(V5);
      const base = H.applyHostPatches(H.buildFromSources({ silent: true }).html, FX).html;
      const fwd = H.applyHostPatches(base, X, X).html, rev = H.applyHostPatches(base, X, X.slice().reverse()).html;
      assert.ok(fwd === rev, 'reverse order of the 5.x patches = fixed order');
      assert.ok(H.applyHostPatches(fwd, FX.concat(X)).html === fwd, 'a second pass changes nothing');
      assert.strictEqual(H.HOST_PATCH_ORDER.slice(-4).join(','), X.join(','), 'harness order ends with the 5.x patches in shipping order');
    },
  },
];
