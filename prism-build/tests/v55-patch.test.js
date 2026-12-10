// Release 5.5 host patch (docs/V5X-PLAN.md 55-D10, §5.5-6 lane 5.5/L3, X-D8, XR-5; lead, Wave 0).
//
//   V55P1 order and idempotence: the five fixed patches, the v51 pair, v53, then v55 give one HTML; the 5.x patches applied in the REVERSE
//         order (v55 → v53 → v51-tpl → v51-xlsx) after the five fixed ones give the same HTML; a second pass of all nine changes nothing; with
//         the Wave-0 skeleton (no edits) v55 changes nothing. The three frozen anchors occur exactly once in the fully patched host; each is text
//         that help-host-patch H3 itself writes (re-check R55-C9) and no later patch (wts, v5-*, v51-*, v53) has it in its find / replace text.
//         Every v55 edit (once the lane fills EDITS) has a unique done marker naming its script.
//   V55P2 the script has the shared API (EDITS, PLANNED, the three anchors, patch, patchReport, main); a dry run never writes; the harness
//         applies 'v55' last (loadApp({hostPatches}) in the fixed order whatever order is given).
//   V55P3 the PLANNED edits applied in memory: idempotent, every earlier patch then reports 'already' (a re-application is a no-op), reversing
//         the planned steps gives the host back byte for byte; with the Wave-0 stub WTS_explain the page is unchanged — #pgExplainBtn exists
//         and stays hidden on every page visited, #pgHelpBtn behaves as before, and the report models of the visited pages are identical.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V55W0';
const BUILD = path.join(__dirname, '..');
const FIXED = ['help', 'wts', 'v5-report', 'v5-shell', 'v5-calc'];
const V5X = ['v51-xlsx', 'v51-tpl', 'v53', 'v55'];
const mod = (n) => require(path.join(BUILD, n + '-host-patch.js'));
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

module.exports = [
  {
    name: 'V55P1 v55 last after the fixed five, the v51 pair and v53; the 5.x patches in reverse give the same HTML; idempotent; anchors once, owned by help H3 only',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, M = mod('v55');
      const base = H.applyHostPatches(H.buildFromSources({ silent: true }).html, FIXED.concat(V5X.slice(0, 3))).html;   // the 5.3 host (applied: no-op)
      const fwd = H.applyHostPatches(base, V5X, V5X).html;
      const rev = H.applyHostPatches(base, V5X, V5X.slice().reverse()).html;
      assert.ok(fwd === rev, 'v51-xlsx → v51-tpl → v53 → v55 and v55 → v53 → v51-tpl → v51-xlsx give the same HTML');
      assert.ok(H.applyHostPatches(fwd, FIXED.concat(V5X)).html === fwd, 'a second pass of all nine changes nothing');
      if (!M.EDITS.length) assert.ok(fwd === base, 'the Wave-0 skeleton (no edits) changes nothing');
      const markers = M.EDITS.map((e) => e.marker);
      assert.strictEqual(new Set(markers).size, markers.length, 'done markers unique');
      M.EDITS.forEach((e) => assert.ok(e.marker.indexOf('v55-host-patch:') !== -1 && Array.isArray(e.steps) && e.steps.length, 'edit shape ' + e.id));
      const anchors = { E1: M.ANCHOR_E1, E1_CSS: M.ANCHOR_E1_CSS, E2: M.ANCHOR_E2 };
      const helpText = (mod('help').EDITS || []).filter((e) => e.id === 'H3').map((e) => e.steps.map((s) => s.replace).join('\n')).join('\n');
      Object.keys(anchors).forEach((k) => {
        const A = anchors[k];
        assert.strictEqual(base.split(A).length - 1, 1, k + ' anchor occurs once in the fully patched 5.3 host');
        assert.ok(helpText.indexOf(A.replace(/\n$/, '')) !== -1, k + ' anchor is text written by help-host-patch H3 (R55-C9)');
        FIXED.slice(1).concat(V5X.slice(0, 3)).forEach((n) => (mod(n).EDITS || []).forEach((e) => (e.steps || []).forEach((st) => {
          ['find', 'replace'].forEach((f) => { if (typeof st[f] === 'string') assert.ok(st[f].indexOf(A.replace(/\n$/, '')) === -1, n + ' ' + e.id + ' ' + f + ' does not contain the ' + k + ' anchor'); });
        })));
      });
      assert.ok(base.indexOf(M.ANCHOR_E2) > base.indexOf('function render() {') && base.indexOf(M.ANCHOR_E2) < base.indexOf("CustomEvent('h2oil:pagechange'"), 'E2 anchor is the H3 sync line in render(), before the pagechange event');
    },
  },
  {
    name: 'V55P2 the v55 script has the shared API; a dry run never writes; the harness applies v55 last',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, M = mod('v55');
      assert.ok(Array.isArray(M.EDITS) && Array.isArray(M.PLANNED) && M.PLANNED.length === 2, 'EDITS / PLANNED');
      ['patch', 'patchReport', 'main'].forEach((fn) => assert.strictEqual(typeof M[fn], 'function', 'v55.' + fn));
      ['ANCHOR_E1', 'ANCHOR_E1_CSS', 'ANCHOR_E2'].forEach((k) => assert.ok(typeof M[k] === 'string' && M[k].length > 20, k));
      const html = path.join(BUILD, '..', 'well-testing-app.html'), before = fs.statSync(html).mtimeMs;
      const log = console.log; console.log = () => {};
      try { assert.strictEqual(M.main([]), 0, 'dry run ok'); } finally { console.log = log; }
      assert.strictEqual(fs.statSync(html).mtimeMs, before, 'the HTML was not written');
      assert.strictEqual(H.HOST_PATCH_ORDER[H.HOST_PATCH_ORDER.length - 1], 'v55', 'harness order: v55 last (X-D8)');
      assert.strictEqual(H.HOST_PATCH_ORDER[H.HOST_PATCH_ORDER.length - 2], 'v53', 'v53 right before it');
      const a = ctx.loadApp({ hostPatches: ['v55', 'v53', 'v51-tpl', 'v5-calc', 'v51-xlsx'] });
      try { assert.strictEqual(a.hostPatches.join(','), 'v5-calc,v51-xlsx,v51-tpl,v53,v55', 'loadApp takes v55 last'); } finally { if (a.dispose) a.dispose(); }
    },
  },
  {
    name: 'V55P3 the PLANNED edits in memory: idempotent, reversible, earlier patches report already; with the stub WTS_explain the button stays hidden and pages are unchanged',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness, M = mod('v55');
      const plain = H.unpatchedHtml(['v55']);   // no-op while EDITS is empty; reverses the lane's edits once they are applied on disk
      const planned = M.patch(plain, M.PLANNED);
      assert.ok(planned !== plain, 'planned edits applied');
      assert.ok(M.patch(planned, M.PLANNED) === planned, 'a second application changes nothing');
      M.PLANNED.forEach((e) => assert.strictEqual(planned.split(e.marker).length, 2, e.id + ' marker once'));
      FIXED.concat(V5X.slice(0, 3)).forEach((n) => {
        const m = mod(n), r = typeof m.patchReport === 'function' ? m.patchReport(planned) : m.patch(planned);
        const out = (r && typeof r === 'object') ? r.out : r, rep = (r && Array.isArray(r.report)) ? r.report : [];
        assert.ok(out === planned, n + ' is a no-op on the planned host');
        assert.ok(rep.every((x) => x.status === 'already'), n + ' reports already on the planned host: ' + JSON.stringify(rep.filter((x) => x.status !== 'already')));
      });
      let back = planned;
      M.PLANNED.slice().reverse().forEach((e) => e.steps.slice().reverse().forEach((st) => { assert.strictEqual(back.split(st.replace).length, 2, e.id + ' replacement once'); back = back.replace(st.replace, () => st.find); }));
      assert.ok(back === plain, 'reversing the planned steps gives the host back byte for byte');
      const ROUTES = ['home', 'units', 'wellkill', 'testlog', 'aga3', 'wells', 'prism'];
      const run = (html) => {
        const a = ctx.loadApp({ html });
        try {
          const W = a.win, out = {};
          ROUTES.forEach((r) => {
            a.hook.nav(r); a.flush(200);
            const b = a.el('pgExplainBtn'), h = a.el('pgHelpBtn');
            const m = W.collectPageReport(a.el('pgBody'), { charts: false });
            out[r] = { explain: b ? !!b.hidden : 'absent', help: h ? !!h.hidden : 'absent', model: h16(JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes })) };
          });
          return { out, stub: !!(W.WTS_explain && W.WTS_explain.NOT_BUILT), errors: a.consoleErrors ? a.consoleErrors().length : 0 };
        } finally { if (a.dispose) a.dispose(); }
      };
      const r0 = run(plain), r1 = run(planned);
      ROUTES.forEach((r) => {
        assert.strictEqual(r0.out[r].explain, 'absent', r + ': no Explain button without the patch');
        assert.strictEqual(r1.out[r].help, r0.out[r].help, r + ': the ? button behaves as before');
        assert.strictEqual(r1.out[r].model, r0.out[r].model, r + ': same report model');
      });
      if (!r1.stub) return;   // the lane's panel is built: explain.test.js owns the visibility checks from then on
      ROUTES.forEach((r) => assert.strictEqual(r1.out[r].explain, true, r + ': #pgExplainBtn present and hidden with the stub'));
      assert.strictEqual(r1.errors, r0.errors, 'no new console error');
    },
  },
];
