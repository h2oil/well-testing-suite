// Release 5.3 host patch (docs/V5X-PLAN.md §5.3.6, XR-5, X-D8; lead, Wave 0).
//
//   V53P1 order and idempotence: the two existing host patches and the three 5.0 scripts in their fixed order, then the v51 pair in EITHER order,
//         then v53 give the same HTML; a second pass of all eight changes nothing; every v53 edit has a unique done marker naming its script.
//         The planned B1 anchor `loadInputs('bottomsup',['bu_q','bu_vol']);` occurs exactly once in the fully patched host, inside
//         renderBottomsUp, and is disjoint from every other host patch (it is in no other patch's find / replace text, and no other patch's
//         applied text covers it). Once the lane fills EDITS, B1 must be exactly the planned edit.
//   V53P2 the script has the shared API (EDITS, ANCHOR_B1, patch, patchReport, main); a dry run never writes; the harness applies 'v53' right
//         after the v51 pair (last until 5.5 Wave 0 appended 'v55')
//         (loadApp({hostPatches}) in the fixed order whatever order is given).
//   V53P3 the planned B1 line applied in memory with the Wave-0 stub WTS_circUi changes nothing on the page: the legacy Bottoms Up result
//         (2,400 BPD, 58 bbl → 34.8 minutes, 0:34:48) and its report model are identical with and without the line; no circ_ / ci_ control appears.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V53W0';
const BUILD = path.join(__dirname, '..');
const FIXED = ['help', 'wts', 'v5-report', 'v5-shell', 'v5-calc'];
const V51 = ['v51-xlsx', 'v51-tpl'];
const mod = (n) => require(path.join(BUILD, n + '-host-patch.js'));
const B1_MARK = '/* v53-host-patch:B1 */';
const B1_LINE = 'if (window.WTS_circUi && window.WTS_circUi.mount) window.WTS_circUi.mount(body);';
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

module.exports = [
  {
    name: 'V53P1 v53 after the five fixed patches and the v51 pair (either order): same HTML, idempotent; B1 anchor once, in renderBottomsUp, disjoint',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, M = mod('v53');
      const base = H.applyHostPatches(H.buildFromSources({ silent: true }).html, FIXED.concat(V51)).html;   // the 5.2 host (already applied: a no-op)
      const ab = H.applyHostPatches(base, V51.concat(['v53']), V51.concat(['v53'])).html;
      const ba = H.applyHostPatches(base, V51.concat(['v53']), V51.slice().reverse().concat(['v53'])).html;
      assert.ok(ab === ba, 'v51-xlsx → v51-tpl → v53 and v51-tpl → v51-xlsx → v53 give the same HTML');
      assert.ok(H.applyHostPatches(ab, FIXED.concat(V51, ['v53'])).html === ab, 'a second pass of all eight changes nothing');
      if (!M.EDITS.length) assert.ok(ab === base, 'the Wave-0 skeleton (no edits) changes nothing');
      const markers = M.EDITS.map((e) => e.marker);
      assert.strictEqual(new Set(markers).size, markers.length, 'done markers unique');
      M.EDITS.forEach((e) => assert.ok(e.marker.indexOf('v53-host-patch:') !== -1 && Array.isArray(e.steps) && e.steps.length, 'edit shape ' + e.id));
      // the planned anchor
      const A = M.ANCHOR_B1;
      assert.strictEqual(A, "loadInputs('bottomsup',['bu_q','bu_vol']);", 'ANCHOR_B1 = the plan text');
      assert.strictEqual(base.split(A).length - 1, 1, 'B1 anchor occurs once in the patched 5.2 host');
      const at = base.indexOf(A), fnAt = base.indexOf('function renderBottomsUp('), calcAt = base.indexOf('window.calcBottomsUp=function');
      assert.ok(fnAt !== -1 && fnAt < at && at < calcAt, 'inside renderBottomsUp');
      FIXED.concat(V51).forEach((n) => (mod(n).EDITS || []).forEach((e) => (e.steps || []).forEach((st) => {
        ['find', 'replace'].forEach((k) => { if (typeof st[k] === 'string') assert.ok(st[k].indexOf(A) === -1, n + ' ' + e.id + ' ' + k + ' text does not contain the B1 anchor'); });
        if (typeof st.replace === 'string' && st.replace.length) {
          let i = -1; while ((i = base.indexOf(st.replace, i + 1)) !== -1) assert.ok(i + st.replace.length <= at || at + A.length <= i, n + ' ' + e.id + ' applied text overlaps the B1 anchor');
        }
      })));
      const b1 = M.EDITS.find((e) => e.id === 'B1');
      if (b1) {
        assert.strictEqual(b1.marker, B1_MARK, 'B1 marker');
        assert.strictEqual(b1.steps.length, 1); assert.strictEqual(b1.steps[0].find, A, 'B1 anchored on the planned line');
        assert.ok(b1.steps[0].replace.indexOf(A) === 0 && b1.steps[0].replace.indexOf(B1_MARK) !== -1 && b1.steps[0].replace.indexOf(B1_LINE) !== -1, 'B1 appends the planned mount line');
      }
    },
  },
  {
    name: 'V53P2 the v53 script has the shared API; a dry run never writes; the harness applies v53 after the v51 pair',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, M = mod('v53');
      assert.ok(Array.isArray(M.EDITS), 'EDITS');
      ['patch', 'patchReport', 'main'].forEach((fn) => assert.strictEqual(typeof M[fn], 'function', 'v53.' + fn));
      const html = path.join(BUILD, '..', 'well-testing-app.html'), before = fs.statSync(html).mtimeMs;
      const log = console.log; console.log = () => {};
      try { assert.strictEqual(M.main([]), 0, 'dry run ok'); } finally { console.log = log; }
      assert.strictEqual(fs.statSync(html).mtimeMs, before, 'the HTML was not written');
      assert.strictEqual(H.HOST_PATCH_ORDER[H.HOST_PATCH_ORDER.indexOf('v51-tpl') + 1], 'v53', 'harness order: v53 right after the v51 pair (XR-5; 5.5 appends v55 after it, v55-patch.test.js)');
      const a = ctx.loadApp({ hostPatches: ['v53', 'v51-tpl', 'v5-calc', 'v51-xlsx'] });
      try { assert.strictEqual(a.hostPatches.join(','), 'v5-calc,v51-xlsx,v51-tpl,v53', 'loadApp takes v53 after the v51 pair'); } finally { if (a.dispose) a.dispose(); }
    },
  },
  {
    name: 'V53P3 the planned B1 line with the Wave-0 stub WTS_circUi leaves Bottoms Up unchanged (34.8 minutes, 0:34:48; same report model)',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, A = mod('v53').ANCHOR_B1;
      const plain = H.unpatchedHtml(['v53']);   // 5.3 integration: B1 is applied on disk, so the baseline reverses it
      const planned = plain.replace(A, () => A + ' ' + B1_MARK + ' ' + B1_LINE);
      assert.ok(planned !== plain && planned.split(B1_MARK).length === 2, 'planned line applied once in memory');
      const run = (html) => {
        const a = ctx.loadApp({ html });
        try {
          const W = a.win;
          a.hook.nav('home'); a.flush(10); a.hook.nav('bottomsup'); a.flush(100);
          a.el('bu_q').value = '2400'; a.el('bu_vol').value = '58'; W.calcBottomsUp(); a.flush(20);
          const txt = String(a.el('bu_res').textContent).replace(/\s+/g, ' ');
          const m = W.collectPageReport(a.el('pgBody'), { charts: false });
          const ids = a.findAll('input,select,textarea').map((e) => e.id || '').filter((id) => /^(circ_|ci_)/.test(id) && a.el('pgBody').contains(a.el(id)));
          return { txt, model: h16(JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes })), ids, stub: !!(W.WTS_circUi && W.WTS_circUi.NOT_BUILT) };
        } finally { if (a.dispose) a.dispose(); }
      };
      const r0 = run(plain), r1 = run(planned);
      assert.ok(/34\.8\d* minutes/.test(r0.txt) && /0:34:48/.test(r0.txt), 'legacy result: ' + r0.txt);
      if (!r1.stub) return;   // the lane's card is built: hydr-circ owns the page checks from then on
      assert.strictEqual(r1.txt, r0.txt, 'same result text with the planned line');
      assert.strictEqual(r1.model, r0.model, 'same report model');
      assert.deepStrictEqual(r1.ids, [], 'no circ_ / ci_ control while the card is a stub');
    },
  },
];
