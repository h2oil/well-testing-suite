// Release 5.0 naming rule (docs/V5-PLAN.md V5-D12, §5.4; lead, Wave 0).
//
// Every new or edited 5.0 file, the fixtures and both plans are scanned with the banned-name lists of tests/wellperf-names.test.js —
// READ from that file (character codes; no name is written here), never copied — plus a web-address rule: the only address allowed in
// these files is the app's own host. The account / server exceptions of CLAUDE.md (two sign-in providers; the hosting platform and the
// e-mail service inside server/) do not apply to any file listed here. The list grows as lanes add files (append below).
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'V5W0';
const REPO = path.join(__dirname, '..', '..');
// 5.0 files (Wave 0). Lanes append their new files; a listed file that does not exist yet is skipped.
const FILES = [
  'docs/V5-PLAN.md', 'docs/V5X-PLAN.md',
  'prism-build/tests/_v5-l1-shapes.js', 'prism-build/tests/_v5-l2-shapes.js', 'prism-build/tests/_v5-l3-shapes.js', 'prism-build/tests/_v5-l4-shapes.js',
  'prism-build/tests/_v5-l5-shapes.js', 'prism-build/tests/_v5-l6-shapes.js', 'prism-build/tests/_v5-l7-shapes.js', 'prism-build/tests/_v5-l8-shapes.js',
  'prism-build/49-calc-testlog.js', 'prism-build/49-calc-testlog-engine.js', 'prism-build/49-calc-uncert.js', 'prism-build/49-calc-import.js',
  'prism-build/49-calc-methods.js', 'prism-build/49-calc-wp-integrity.js', 'prism-build/40-calc-store.js', 'prism-build/49-calc-worker.js',
  'prism-build/49-calc-docx.js', 'prism-build/49-calc-audit.js', 'prism-build/35-rta-tc.js', 'prism-build/39-prism-design.js',
  'prism-build/52-prism-matbal.js', 'prism-build/v5-report-host-patch.js', 'prism-build/v5-shell-host-patch.js', 'prism-build/v5-calc-host-patch.js',
  'prism-build/tests/v5-shapes.test.js', 'prism-build/tests/v5-names.test.js', 'prism-build/tests/v5-patches.test.js',
  'prism-build/tests/v5-w0-units.test.js', 'prism-build/tests/report-snapshots.test.js', 'prism-build/rebuild-check.js', 'manifest.webmanifest',
  'prism-build/tests/report-v5.test.js', 'prism-build/tests/docx.test.js', 'prism-build/tests/audit.test.js',   // lane L7
  // integration (5.0): every other new 5.0 test file and the service worker
  'prism-build/tests/_store-helpers.js', 'prism-build/tests/_v5-l2-adapter-samples.js', 'prism-build/tests/_worker-emu.js', 'prism-build/tests/async-identity.test.js',
  'prism-build/tests/automatch-l6.test.js', 'prism-build/tests/calc-v5-minors.test.js', 'prism-build/tests/d17-sprint.test.js', 'prism-build/tests/hydrate-v5.test.js',
  'prism-build/tests/import-adapters.test.js', 'prism-build/tests/import-engine.test.js', 'prism-build/tests/install-v5.test.js', 'prism-build/tests/livedata-v5.test.js',
  'prism-build/tests/methods-register.test.js', 'prism-build/tests/prism-34perf.test.js', 'prism-build/tests/prism-design.test.js', 'prism-build/tests/prism-gaspt.test.js',
  'prism-build/tests/prism-matbal.test.js', 'prism-build/tests/prism-refs.test.js', 'prism-build/tests/prism-rtatc.test.js', 'prism-build/tests/shell-v5.test.js',
  'prism-build/tests/store-engine.test.js', 'prism-build/tests/store-migrate.test.js', 'prism-build/tests/store-project.test.js', 'prism-build/tests/testlog-engine.test.js',
  'prism-build/tests/testlog-handoff.test.js', 'prism-build/tests/testlog-page.test.js', 'prism-build/tests/testlog-report.test.js', 'prism-build/tests/uncert-engine.test.js',
  'prism-build/tests/uncert-page.test.js', 'prism-build/tests/welldyn-v5.test.js', 'prism-build/tests/wellperf-v5.test.js', 'prism-build/tests/wp-integrity.test.js',
  'prism-build/tests/int-v5.test.js',
  // release 5.1 (docs/V5X-PLAN.md §2.2; Wave 0 lists every new 5.1 file, the lanes' tests are skipped until they exist)
  'prism-build/tests/_v5x-51-shapes.js', 'prism-build/tests/_zip65-v50.js', 'prism-build/40-calc-zip.js', 'prism-build/49-calc-xlsx.js',
  'prism-build/49-calc-reptpl.js', 'prism-build/49-calc-runsnap.js', 'prism-build/v51-xlsx-host-patch.js', 'prism-build/v51-tpl-host-patch.js',
  'prism-build/tests/zip-shared.test.js', 'prism-build/tests/xlsx-writer.test.js', 'prism-build/tests/xlsx-charts.test.js', 'prism-build/tests/xlsx-page.test.js',
  'prism-build/tests/historian-xlsx.test.js', 'prism-build/tests/reptpl.test.js', 'prism-build/tests/runsnap.test.js', 'prism-build/tests/verify.test.js',
  'prism-build/tests/autoreport.test.js',
  'prism-build/tests/int-v51.test.js',
  // release 5.2 (docs/V5X-PLAN.md §2.2; Wave 0 lists every new 5.2 file, the lanes' tests are skipped until they exist)
  'prism-build/tests/_v5x-52-shapes.js', 'prism-build/tests/v5x-52-shapes.test.js', 'prism-build/49-calc-wp-integ-loads.js', 'prism-build/49-calc-integrity.js',
  'prism-build/49-calc-wp-integ-tsf.js', 'prism-build/49-calc-integ-tsfui.js', 'prism-build/49-calc-wp-integ-apb.js', 'prism-build/49-calc-integ-apbui.js',
  'prism-build/tests/integ-ratings.test.js', 'prism-build/tests/integ-loads.test.js', 'prism-build/tests/integ-triaxial.test.js', 'prism-build/tests/integ-page.test.js',
  'prism-build/tests/integ-identity.test.js', 'prism-build/tests/integ-tsf.test.js', 'prism-build/tests/integ-annt.test.js', 'prism-build/tests/integ-tsfui.test.js',
  'prism-build/tests/integ-apb.test.js', 'prism-build/tests/integ-apbui.test.js',
  // release 5.3 (docs/V5X-PLAN.md §2.2; Wave 0 lists every new 5.3 file, the lanes' files are skipped until they exist; v53-names.test.js adds the
  // instrument-maker list and the edited 5.3 files)
  'prism-build/tests/_v5x-53-shapes.js', 'prism-build/49-calc-hydraulics.js', 'prism-build/49-calc-circ.js', 'prism-build/v53-host-patch.js',
  'prism-build/48-calc-wk-dynamic.js', 'prism-build/49-calc-wp-wcd.js', 'prism-build/49-calc-wp-wcdui.js',
  'prism-build/tests/_v53-frozen/48-calc-wellkill.js', 'prism-build/tests/_v53-frozen/49-calc-fluids.js',
  'prism-build/tests/v53-shapes.test.js', 'prism-build/tests/v53-patch.test.js', 'prism-build/tests/v53-names.test.js', 'prism-build/tests/v53-scope.test.js',
  'prism-build/tests/hydr-rheology.test.js', 'prism-build/tests/hydr-flow.test.js', 'prism-build/tests/hydr-circ.test.js', 'prism-build/tests/hydr-surge.test.js',
  'prism-build/tests/fluids-rheo.test.js', 'prism-build/tests/wcd-engine.test.js', 'prism-build/tests/wcd-page.test.js', 'prism-build/tests/wk-dynamic.test.js',
  'prism-build/tests/wk-v53.test.js',
  // release 5.5 (docs/V5X-PLAN.md §2.2; Wave 0 lists every new 5.5 file, the lanes' files are skipped until they exist)
  'prism-build/tests/_v5x-55-shapes.js', 'prism-build/tests/_v55-frozen/29-multiwell-v53.js', 'prism-build/49-calc-testcost.js', 'prism-build/49-calc-testcost-ui.js',
  'prism-build/49-calc-api.js', 'prism-build/49-calc-batch-ui.js', 'prism-build/49-calc-explain.js', 'prism-build/v55-host-patch.js', 'docs/CASE-FORMAT.md',
  'prism-build/tests/v55-shapes.test.js', 'prism-build/tests/v55-patch.test.js', 'prism-build/tests/int-v55.test.js',
  'prism-build/tests/testcost-engine.test.js', 'prism-build/tests/testcost-plan.test.js', 'prism-build/tests/testcost-ui.test.js',
  'prism-build/tests/wells-tree.test.js', 'prism-build/tests/wells-audit.test.js', 'prism-build/tests/wells-compat.test.js',
  'prism-build/tests/calcapi-engine.test.js', 'prism-build/tests/calcapi-batch.test.js', 'prism-build/tests/explain.test.js',
  // release 5.4 (docs/V5X-PLAN.md §2.2; Wave 0 lists every new 5.4 file, the lanes' files are skipped until they exist)
  'prism-build/tests/_v5x-54-shapes.js', 'prism-build/49-calc-wp-plan.js', 'prism-build/49-calc-wp-planui.js', 'prism-build/49-calc-wp-plan3d.js',
  'prism-build/tests/wp-plan-shapes.test.js', 'prism-build/tests/wp-plan-engine.test.js', 'prism-build/tests/wp-plan-unc.test.js',
  'prism-build/tests/wp-plan-model.test.js', 'prism-build/tests/wp-plan-integrity.test.js', 'prism-build/tests/wp-view-xy.test.js',
  'prism-build/tests/wp-plan-page.test.js', 'prism-build/tests/wp-plan-3d.test.js', 'prism-build/tests/wp-plan-feed.test.js',
  'prism-build/tests/wp-plan-identity.test.js', 'prism-build/tests/_v54-plan-double.js', 'prism-build/tests/int-v54.test.js', 'prism-build/tests/int-v54r.test.js',
  // existing files edited in 5.0 are not scanned here (their own naming rules / reviews apply); lanes append the files they create
  // 5.6.1 Surge tank template (Live Data)
  'prism-build/61-modbus-surge.js', 'prism-build/63-wellos-spread.js', 'prism-build/tests/livedata-sgt.test.js',
  // 5.6.3 Mini WellOS Viewer
  'prism-build/63-wellos-viewer.js', 'prism-build/tests/livedata-wosv.test.js',
  // release 6.0 Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 3; Wave 0 lists the plan, the engine files, the fixture and
  // their tests; the lanes append the files they create)
  'docs/WELL-SCHEMATIC-PLAN.md',
  'prism-build/40-calc-schem-fmt.js', 'prism-build/40-calc-schem-lib.js', 'prism-build/49-calc-schem-model.js', 'prism-build/49-calc-schem-draw.js',
  'prism-build/49-calc-schem-cmd.js',
  'prism-build/tests/_schem-shapes.js', 'prism-build/tests/_schem-env.js', 'prism-build/tests/schem-shapes.test.js', 'prism-build/tests/schem-fmt.test.js',
  'prism-build/tests/schem-lib.test.js', 'prism-build/tests/schem-engine.test.js', 'prism-build/tests/schem-draw.test.js', 'prism-build/tests/schem-cmd.test.js',
  // 6.0 Wave 0 page shell (route schematic)
  'prism-build/49-calc-schem.js', 'prism-build/tests/schem-page.test.js',
  // 6.0 wave 1: the checks, the symbols, the True view, the lane fixtures and tests, the merge tests
  'prism-build/49-calc-schem-checks.js', 'prism-build/49-calc-schem-sym.js', 'prism-build/49-calc-schem-sym2.js',
  'prism-build/49-calc-schem-true.js', 'prism-build/tests/_schem-l1.js', 'prism-build/tests/_schem-l2.js',
  'prism-build/tests/_schem-l3a.js', 'prism-build/tests/_schem-l5.js', 'prism-build/tests/_schem-tv.js',
  'prism-build/tests/schem-int-w1.test.js', 'prism-build/tests/schem-l1-app.test.js', 'prism-build/tests/schem-l1-checks.test.js',
  'prism-build/tests/schem-l1-lists.test.js', 'prism-build/tests/schem-l1-ops.test.js', 'prism-build/tests/schem-l1-rev.test.js',
  'prism-build/tests/schem-l1-stats.test.js', 'prism-build/tests/schem-l2-catalogue.test.js', 'prism-build/tests/schem-l2-samples.test.js',
  'prism-build/tests/schem-l2-templates.test.js', 'prism-build/tests/schem-l2-userlib.test.js', 'prism-build/tests/schem-l3a-draw.test.js',
  'prism-build/tests/schem-l3a-parts.test.js', 'prism-build/tests/schem-l5-phrases.test.js', 'prism-build/tests/schem-l5-review.test.js',
  'prism-build/tests/schem-l5-text.test.js', 'prism-build/tests/schem-sym.test.js', 'prism-build/tests/schem-tv-view.test.js',
  // 6.0 wave 2 (page modules, sheet, exports, assembly records)
  'prism-build/40-calc-schem-qr.js', 'prism-build/49-calc-schem-sheet.js', 'prism-build/49-calc-schem-io.js',
  'prism-build/49-calc-schem-shop.js', 'prism-build/49-calc-schem-ui-lib.js', 'prism-build/49-calc-schem-ui-row.js',
  'prism-build/49-calc-schem-ui-tally.js', 'prism-build/49-calc-schem-ui-well.js', 'prism-build/49-calc-schem-ui-sheet.js',
  'prism-build/49-calc-schem-ui-shop.js', 'prism-build/tests/schem-p1-canvas.test.js', 'prism-build/tests/schem-p1-side.test.js',
  'prism-build/tests/schem-p2-lib.test.js', 'prism-build/tests/schem-p2-row.test.js', 'prism-build/tests/schem-p3-tally.test.js',
  'prism-build/tests/schem-p3-well.test.js', 'prism-build/tests/schem-p4-io.test.js', 'prism-build/tests/schem-p4-page.test.js',
  'prism-build/tests/schem-p4-sheet.test.js', 'prism-build/tests/schem-p5-page.test.js', 'prism-build/tests/schem-p5-qr.test.js',
  'prism-build/tests/schem-p5-shop.test.js', 'prism-build/tests/schem-int-w2.test.js',
  // 6.0 string inside the tubing, release reviews, rule R-CLOSED with its generators, and the replay of the review findings (plan 17.8 to 17.13, 19)
  'prism-build/tests/_schem-gen-lines-run.js', 'prism-build/tests/_schem-gen-lines.js', 'prism-build/tests/_schem-gen-tables-run.js',
  'prism-build/tests/_schem-gen-tables.js', 'prism-build/tests/_schem-inner-base.js', 'prism-build/tests/_schem-inner-base.json',
  'prism-build/tests/_schem-inner-cmd.js', 'prism-build/tests/_schem-inner.js', 'prism-build/tests/_schem-samples-60a.json',
  'prism-build/tests/schem-closed.test.js', 'prism-build/tests/schem-closed2.test.js', 'prism-build/tests/schem-inner-checks.test.js',
  'prism-build/tests/schem-inner-cmd.test.js', 'prism-build/tests/schem-inner-draw.test.js', 'prism-build/tests/schem-inner-fix.test.js',
  'prism-build/tests/schem-inner-identity.test.js', 'prism-build/tests/schem-inner-int.test.js', 'prism-build/tests/schem-inner-model.test.js',
  'prism-build/tests/schem-inner-page.test.js', 'prism-build/tests/schem-inner-words.test.js', 'prism-build/tests/schem-inner-wp.test.js',
  'prism-build/tests/schem-inner-wp2.test.js', 'prism-build/tests/schem-release.test.js', 'prism-build/tests/schem-release2.test.js',
  'prism-build/tests/schem-release3.test.js', 'prism-build/tests/schem-release4.test.js', 'prism-build/tests/schem-replay.test.js',
  'prism-build/tests/schem-review.test.js',
  'prism-build/tests/schem-maker.test.js',   // 6.1.1
  // release 6.1 (docs/V61-PLAN.md; Wave 0 lists every new source and test file, the lanes' files are skipped until they exist)
  'docs/V61-PLAN.md',
  'prism-build/40-calc-ct.js', 'prism-build/49-calc-wp-integ-ct.js', 'prism-build/49-calc-integ-ctui.js',
  'prism-build/49-calc-schem-compare.js', 'prism-build/49-calc-schem-take.js',
  'prism-build/tests/_v61-frozen/49-calc-schem-model.js', 'prism-build/tests/_v61-frozen/49-calc-schem-checks.js',
  'prism-build/tests/_v61-frozen/48-calc-wellkill.js', 'prism-build/tests/schem-inject-model.test.js', 'prism-build/tests/schem-flowruns.test.js',
  'prism-build/tests/schem-input61.test.js', 'prism-build/tests/schem-inject.test.js', 'prism-build/tests/schem-stung.test.js', 'prism-build/tests/schem-take.test.js',
  'prism-build/tests/circ-take61.test.js', 'prism-build/tests/cheminj-dh.test.js', 'prism-build/tests/integ-ct.test.js', 'prism-build/tests/integ-ctui.test.js',
  'prism-build/tests/schem-compare.test.js', 'prism-build/tests/schem-pdftext.test.js', 'prism-build/tests/testlog-fill61.test.js', 'prism-build/tests/prism-import61.test.js',
  'prism-build/tests/wellperf-draft61.test.js', 'prism-build/tests/int-v61.test.js',
  // release 6.2 (docs/V62-PLAN.md; Wave 0 lists every new source and test file, the lanes' files are skipped until they exist)
  'docs/V62-PLAN.md', 'prism-build/48-calc-wk-path.js', 'prism-build/49-calc-schem-prog.js',
  'prism-build/tests/_v62-shapes.js', 'prism-build/tests/v62-shapes.test.js', 'prism-build/tests/_v62-frozen/49-calc-testlog.js', 'prism-build/tests/_v62-frozen/49-calc-testlog-engine.js',
  'prism-build/tests/wk-dynamic62.test.js', 'prism-build/tests/wellkill-path.test.js', 'prism-build/tests/wk-path-page.test.js', 'prism-build/tests/schem-input62.test.js',
  'prism-build/tests/schem-prog.test.js', 'prism-build/tests/schem-prog-page.test.js', 'prism-build/tests/testlog-cum62.test.js', 'prism-build/tests/calc-f62-pipesz.test.js',
  'prism-build/tests/calc-f62-patm.test.js', 'prism-build/tests/int-v62.test.js',
  // release 6.3: the two new simulator pictures, the door and the rig view behind them, their tools and tests
  'prism-build/40-calc-simrig.js', 'prism-build/49-calc-simview.js', 'prism-build/49-calc-simview-cad.js', 'prism-build/49-calc-simview-pid.js',
  'prism-build/simview-bench.js', 'prism-build/simview-check.js', 'prism-build/tests/_simview-cad-box.js', 'prism-build/tests/_simview-cases.js',
  'prism-build/tests/_simview-limits.js', 'prism-build/tests/_simview-pid-clash.js', 'prism-build/tests/_simview-pid-start.js', 'prism-build/tests/_simview-stand.js',
  'prism-build/tests/simview-both.test.js', 'prism-build/tests/simview-cad-flags.test.js', 'prism-build/tests/simview-cad-mount.test.js',
  'prism-build/tests/simview-cad-shapes.test.js', 'prism-build/tests/simview-cad-signs.test.js', 'prism-build/tests/simview-cad-use.test.js',
  'prism-build/tests/simview-door.test.js', 'prism-build/tests/simview-host.test.js', 'prism-build/tests/simview-pid-hand.test.js',
  'prism-build/tests/simview-pid-layout.test.js', 'prism-build/tests/simview-pid-signs.test.js', 'prism-build/tests/simview-pid-use.test.js',
  'prism-build/tests/simview-pid-view.test.js', 'prism-build/tests/simview-report.test.js', 'prism-build/tests/simview-wellos.test.js',
  'prism-build/tests/simrig-alarms.test.js', 'prism-build/tests/simrig-cases.test.js', 'prism-build/tests/simrig-fixes.test.js',
  'prism-build/tests/simrig-live.test.js', 'prism-build/tests/simrig-sweep.test.js', 'prism-build/tests/simrig-view.test.js',
];
// The banned lists, read from the Well Performance naming test (single source).
function lists() {
  const src = fs.readFileSync(path.join(__dirname, 'wellperf-names.test.js'), 'utf8');
  const grab = (name) => {
    const m = src.match(new RegExp('const ' + name + ' = (\\[[\\s\\S]*?\\]);\\n'));
    if (!m) throw new Error('list ' + name + ' not found in wellperf-names.test.js');
    return JSON.parse(m[1].replace(/\s+/g, '').replace(/,\]/g, ']'));
  };
  return { CI: grab('CI'), CS: grab('CS') };
}
const cc = (a) => String.fromCharCode.apply(null, a);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
function patterns(L) {
  return [new RegExp('\\b(' + L.CI.map(cc).map(esc).join('|') + ')\\b', 'gi'), new RegExp('\\b(' + L.CS.map(cc).map(esc).join('|') + ')\\b', 'g')];
}
function scan(text, res) {
  const hits = [];
  res.forEach((re) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) hits.push(m[1]); });
  return hits;
}
// Web addresses: only the app's own host may appear.
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s'"`)<>\]]+/gi;
const OWN = /^(?:https?:\/\/)?(?:www\.)?welltest\.h2oil\.co\.uk(?:[/?#]|$)/i;

module.exports = [
  {
    name: 'V5N1 names: no company, product or vendor name and no foreign web address in any 5.0 file, fixture or plan; the check bites',
    wp: WP,
    opts: false,
    run(app, assert) {
      const L = lists(), res = patterns(L), bad = [];
      assert.ok(L.CI.length >= 40 && L.CS.length >= 8, 'lists read from wellperf-names.test.js');
      const present = FILES.filter((f) => fs.existsSync(path.join(REPO, f)));
      assert.ok(present.length >= 31, 'files scanned: ' + present.length);
      present.forEach((f) => {
        const lines = fs.readFileSync(path.join(REPO, f), 'utf8').split('\n');
        lines.forEach((ln, i) => {
          const h = scan(ln, res);
          (ln.match(URL_RE) || []).forEach((u) => { if (!OWN.test(u)) h.push('address ' + u); });
          if (h.length) bad.push(f + ':' + (i + 1) + ' ' + h.join(', '));
        });
      });
      assert.strictEqual(bad.length, 0, 'banned names / addresses:\n  ' + bad.slice(0, 30).join('\n  '));
      assert.ok(scan('see ' + cc(L.CI[0]) + ' for it', res).length === 1, 'any-case name found');
      assert.ok(scan('a ' + cc(L.CS[0]) + ' chart', res).length === 1 && scan('a ' + cc(L.CS[0]).toLowerCase() + ' chart', res).length === 0, 'exact-case acronym');
      const other = 'https:' + '//other.example/x';
      assert.ok((other.match(URL_RE) || []).length === 1 && !OWN.test(other) && OWN.test('https://welltest.h2oil.co.uk/well-testing-app.html'), 'address rule bites');
    },
  },
];
