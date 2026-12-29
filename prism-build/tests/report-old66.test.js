// Release 6.6: results that an older release left for the Quick Report on a page whose calculation was corrected say so, until the page has been opened again.
'use strict';
const KEY = 'wts_report_snapshots', WP = 'WPV66O', HEAD = 'Results of an older release';
const old = (t, v) => ({ title: t, subtitle: '', inputs: [], results: [{ title: 'Results', items: [{ type: 'kv', label: 'Value', value: v, kind: 'result' }] }], at: '2026-12-26T08:00:00.000Z' });
const read = (app) => JSON.parse(app.storage.getItem(KEY) || '{}');
module.exports = [
  { name: 'RO1 a result of 6.5 stands in the Quick Report with its warning; opening the page works it out again and the warning goes; pages that were not corrected stay as they are', wp: WP, run(app, assert, ctx) {
    app.storage.setItem(KEY, JSON.stringify({ pipelife: old('Pipe Service Life', '9.7 days'), mcfshr: old('MCF & Shrinkage', '12.3') }));
    const b = app.reload(), W = b.win, html = () => { const m = W.WTS_reportModel.job(); return JSON.stringify(m); };
    let j = html(); assert.ok(j.indexOf(HEAD) >= 0 && j.indexOf('9.7 days') >= 0, 'the old number stays, with the warning'); assert.strictEqual(j.split(HEAD).length, 2, 'only on the corrected page');
    b.hook.nav('pipelife'); b.flush(3000); const s = read(b).pipelife; assert.ok(s.rel && !s.results.some((x) => x.oldRel), JSON.stringify(s.results).slice(0, 200)); assert.ok(html().indexOf(HEAD) < 0 && html().indexOf('9.7 days') < 0);
    assert.ok(!read(b).mcfshr.results.some((x) => x.oldRel)); assert.strictEqual(b.errors.length, 0);
  } },
  { name: 'RO2 a project saved by an older release brings the warning, one saved by this release does not', wp: WP, run(app, assert) {
    const W = app.win, o = JSON.stringify({ flare: old('Flare', 'not reached') }); app.storage.setItem(KEY, o); W.document.dispatchEvent(new W.CustomEvent('wts:project-loaded', { detail: {} }));
    assert.ok(JSON.stringify(W.WTS_reportModel.job()).indexOf(HEAD) >= 0); const n = JSON.parse(o); n.flare.rel = '6.6'; app.storage.setItem(KEY, JSON.stringify(n)); W.document.dispatchEvent(new W.CustomEvent('wts:project-loaded', { detail: {} }));
    assert.ok(JSON.stringify(W.WTS_reportModel.job()).indexOf(HEAD) < 0);
  } },
];
