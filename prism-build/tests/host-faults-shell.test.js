// Fault-fix release, lane H (host shell). Known answers:
//   HF1 "Save project" of the backup reminder writes a file (one download) with the header's status text; the 7 days start then, not before
//   HF2 a cancelled save dialog: nothing is stamped and the reminder stays; the same button then saves through the dialog
//   HF3 the search box: "save project" writes one file, "open project" opens the header's own hidden file input (no unhandled rejection)
//   HF4 "New" is not a save: the reminder is not stamped
//   HF5 Settings says that each calculator keeps its own standard conditions while the Std selector is on "calculator default"
//   HF6 the question about 15 °C goes away with Imperial and with a choice in the Std selector; unanswered it is asked again with the next Metric
//   HF7 iPhone app: a share sheet closed without a choice is a cancelled save: one sheet, no "Downloaded", no stamp, the reminder stays
'use strict';

const WP = 'V62FH';
const KEY = 'wtspref_backup_nudge_at';
const msgOf = (app) => app.find('[data-wts-project-toolbar="1"] [data-role="msg"]').textContent;
// a page with a result, as the reminder wants one
function withResult(app) {
  app.flush(5);
  app.hook.nav('choke'); app.flush(40); app.win.calcChoke(); app.win.WTS_snapshotNow(); app.flush(5);
}

module.exports = [
  {
    name: 'HF1 backup reminder "Save project": one project file is written, the header says "Downloaded …", the bar goes and the 7 days start at the save',
    wp: WP,
    async run(app, assert) {
      withResult(app);
      const S = app.win.WTS_shell, n0 = app.downloads.length;
      assert.strictEqual(S.nudge(), true, 'reminder shown');
      assert.ok(app.el('wtsNudge'), 'bar on screen');
      assert.strictEqual(app.storage.getItem(KEY), null, 'not stamped by showing it');
      app.click('wtsNudgeSave'); await app.flushAsync(20);
      assert.strictEqual(app.downloads.length, n0 + 1, 'exactly one file');
      const d = app.downloads[n0];
      assert.ok(/\.h2oilproj$/.test(d.name || d.filename || d.download || ''), 'a project file: ' + JSON.stringify(Object.keys(d)));
      assert.ok(/^Downloaded .*\.h2oilproj$/.test(msgOf(app)), 'header status text: ' + msgOf(app));
      assert.ok(!app.el('wtsNudge'), 'the bar went away');
      assert.ok(app.storage.getItem(KEY), 'stamped after the save');
      assert.strictEqual(S.nudge(), false, 'silent for the rest of the visit');
    },
  },
  {
    name: 'HF2 a cancelled save dialog stamps nothing and leaves the reminder on screen; Save again writes through the dialog',
    wp: WP,
    async run(app, assert) {
      withResult(app);
      const w = app.win, S = w.WTS_shell;
      let calls = 0, written = 0, cancel = true;
      w.showSaveFilePicker = () => { calls++; return cancel ? w.Promise.reject(Object.assign(new w.Error('x'), { name: 'AbortError' }))
        : w.Promise.resolve({ name: 'job.h2oilproj', createWritable: () => w.Promise.resolve({ write: (t) => { written = String(t).length; return w.Promise.resolve(); }, close: () => w.Promise.resolve() }) }); };
      S.nudge(); app.click('wtsNudgeSave'); await app.flushAsync(20);
      assert.strictEqual(calls, 1, 'the dialog was shown');
      assert.ok(app.el('wtsNudge'), 'the reminder stays after Cancel');
      assert.strictEqual(app.storage.getItem(KEY), null, 'nothing stamped');
      cancel = false;
      app.click('wtsNudgeSave'); await app.flushAsync(20);
      assert.strictEqual(calls, 2); assert.ok(written > 200, 'the file was written (' + written + ')');
      assert.strictEqual(msgOf(app), 'Saved.', 'the header status text');
      assert.ok(!app.el('wtsNudge') && app.storage.getItem(KEY), 'gone and stamped');
    },
  },
  {
    name: 'HF3 search box: "Save project" writes one file with the status text; "Open project" opens the header file picker where the browser has no file dialog',
    wp: WP,
    async run(app, assert) {
      app.flush(5);
      const S = app.win.WTS_shell, act = (q, id) => S.search(q).find((x) => x.id === 'action:' + id);
      const n0 = app.downloads.length;
      act('save project', 'save').run(); await app.flushAsync(20);
      assert.strictEqual(app.downloads.length, n0 + 1, 'one file');
      assert.ok(/^Downloaded /.test(msgOf(app)), msgOf(app));
      const picker = app.find('[data-wts-project-toolbar="1"] [data-role="picker"]');
      let clicks = 0; picker.addEventListener('click', () => { clicks++; });
      act('open project', 'open').run(); await app.flushAsync(20);
      assert.strictEqual(clicks, 1, 'the hidden file input was opened');
    },
  },
  {
    name: 'HF4 New is not a save: the reminder is not stamped by it',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      app.win.WTS_project['new'](); app.flush(20);
      assert.strictEqual(app.storage.getItem(KEY), null, 'no stamp after New');
    },
  },
  {
    name: 'HF5 Settings, standard conditions: "each calculator’s own" while the Std selector is on calculator default, the chosen base otherwise',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      const w = app.win, txt = () => { w.WTS_shell.openSettings(); const t = app.el('wtsSetStd').textContent; w.WTS_shell.closeSettings(); return t; };
      assert.ok(/^each calculator’s own$/.test(txt()), txt());
      assert.ok(!/60 °F/.test(txt()), 'no single base is named');
      w.WTS_baseConditions.set('60F_14.73');
      assert.ok(/^60 °F \/ 14\.73 psia/.test(txt()), txt());
      w.WTS_baseConditions.set('calc');
      assert.ok(/^each calculator’s own$/.test(txt()), 'back');
    },
  },
  {
    name: 'HF6 the 15 °C question goes away with Imperial, comes back with the next Metric while it is not answered, and goes with a choice in the Std selector',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      const U = app.win.WTS_units, B = app.win.WTS_baseConditions;
      app.hook.nav('aga3'); app.flush(5);      // 6.6: only on a page that shows standard volumes
      U.setSystem('metric'); assert.ok(app.el('wtsB9'), 'asked');
      U.setSystem('imperial'); assert.ok(!app.el('wtsB9'), 'gone with Imperial');
      assert.strictEqual(B.isSet(), false, 'nothing was changed');
      U.setSystem('metric'); assert.ok(app.el('wtsB9'), 'asked again, not answered yet');
      B.set('60F_14.65'); assert.ok(!app.el('wtsB9'), 'gone with a choice in the header');
      B.set('calc'); U.setSystem('imperial'); U.setSystem('metric');
      assert.ok(!app.el('wtsB9'), 'once per visit after an answer');
      U.setSystem('imperial');
    },
  },
  {
    name: 'HF7 iPhone app, the bridge\'s own share function: a cancelled share sheet is a cancelled save (one sheet, nothing stamped, the reminder stays); a failure still falls back; sharing saves',
    wp: WP,
    async run(app, assert) {
      withResult(app); const w = app.win, src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'ios-bridge.js'), 'utf8');
      const a = src.indexOf('async function writeAndShare('), fn = src.slice(a, src.indexOf('\n  }\n', a) + 4); let sheets = 0, mode = 'Share canceled';
      const share = new Function('Filesystem', 'Share', 'console', fn + '; return writeAndShare;')({ writeFile: async (o) => ({ uri: 'file:///' + o.path }) }, { share: async () => { sheets++; if (mode) throw new Error(mode); return {}; } }, { warn() {} });
      w.__projectSaveOverride = (n, t) => share(n, t, false); const n0 = app.downloads.length, S = w.WTS_shell;
      S.nudge(); app.click('wtsNudgeSave'); await app.flushAsync(20);
      assert.strictEqual(sheets, 1); assert.strictEqual(app.downloads.length, n0, 'no second way'); assert.ok(app.el('wtsNudge'), 'the reminder stays'); assert.strictEqual(app.storage.getItem(KEY), null); assert.ok(!/Downloaded|Saved/.test(msgOf(app)), msgOf(app));
      mode = ''; app.click('wtsNudgeSave'); await app.flushAsync(20); assert.strictEqual(sheets, 2); assert.ok(/^Saved /.test(msgOf(app)), msgOf(app)); assert.ok(!app.el('wtsNudge') && app.storage.getItem(KEY));
      mode = 'No space left'; app.click(app.find('[data-wts-project-toolbar="1"] [data-act="save"]')); await app.flushAsync(20); assert.strictEqual(app.downloads.length, n0 + 1, 'a failure falls back to the download');
    },
  },
];
