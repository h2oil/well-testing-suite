// Release 6.3, repair of W0a: what the mark in Save says, the left menu over the page, the chip after a recalculation (docs/UI-PLAN.md 3.2, 3.3, 3.11).
//   SW1  a full device storage: the file, the page and the mark hold the typed value; the warning comes back with the next value; free again: all quiet
//   SW2  a full storage and two wells: the parked copy holds the typed value; New project forgets what was not stored
//   SW3  the mark follows the well, not the key: another well and back is no change; a change in either well, a new name is one
//   SW4  an opened file is as old as it says; New gives the plain word back at once; the version in the account is named
//   SW5  the press beside the open menu closes it and nothing else; the phone drawer goes when the window gets wide
//   SW6  units, standard conditions and site pressure work a result out again: the chip goes, also when the new result is a message
//   SW7  rules of the style sheet: message in the working area, clear layer, open boxes on paper, touch rows
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_ui63-frame'), WP = 'V63W0A';
const chip = (app) => app.$('pgStaleChip'), note = (app) => (app.$('pgNote') ? app.$('pgNote').textContent : '');
function store() {                                     // a storage that can be full for the project keys
  const m = new Map(), s = { full: false, m, getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem(k, v) { if (s.full && /^(wts_|h2oil)/.test(k)) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => Array.from(m.keys())[i] ?? null, get length() { return m.size; } };
  return s;
}
const mark = (app) => app.win.WTS_header.saveState(), word = (app) => app.find('[data-act=save] [data-role=savetxt]').textContent;
const save = async (app) => { app.win.__projectSaveOverride = (n, j) => { app.__file = JSON.parse(j); return true; }; app.click(app.find('[data-act=save]')); app.flush(5); await app.flushAsync(20); };
const inFile = (app) => parseFloat(JSON.parse(app.__file.modules.storage.keys.wts_page_choke).f.c_P1);

module.exports = [
  {
    name: 'SW1 full storage: Save writes the value on the screen, the mark never calls an unsaved value equal, the warning comes back, a page left and opened again keeps the value',
    wp: WP, opts: false,
    async run(_, assert) {
      const s = store(), app = require('./_harness').loadApp({ storage: s }), W = app.win; app.flush(5); F.go(app, 'choke'); app.input('c_P1', '3000'); app.flush(1500); await save(app); assert.strictEqual(inFile(app), 3000); assert.strictEqual(mark(app).form, 'equal');
      s.full = true; app.input('c_P1', '3300'); app.flush(1500); assert.strictEqual(word(app), 'Not saved'); assert.match(note(app), /Device storage is full.*Press Save/); assert.strictEqual(mark(app).form, 'changed'); assert.match(mark(app).text, /could not keep the last changes/);
      await save(app); assert.strictEqual(inFile(app), 3300, 'the file holds what the screen shows'); assert.strictEqual(word(app), 'Saved'); assert.strictEqual(note(app), ''); assert.strictEqual(mark(app).form, 'equal'); assert.match(mark(app).text, /could not keep the last changes/); assert.strictEqual(s.getItem('wtspref_file_state') === null || JSON.parse(s.getItem('wtspref_file_state')).sums !== null, true);
      app.flush(4100); app.input('c_P1', '3500'); app.flush(1500); assert.strictEqual(word(app), 'Not saved', 'the warning comes back'); assert.match(note(app), /Device storage is full/); assert.strictEqual(mark(app).form, 'changed');
      F.go(app, 'aga3'); F.go(app, 'choke'); assert.strictEqual(parseFloat(app.$('c_P1').value), 3500, 'still there after another page');
      s.full = false; app.input('c_P1', '3510'); app.flush(1500); W.WTS_pageAutosave.flush(); F.go(app, 'aga3'); app.flush(2000); ['wts_report_snapshots', 'wts_choke', 'wts_mw_results'].forEach((k) => { if (W.WTS_lsLost.keys(true).includes(k)) W.WTS_lsSet(k, W.WTS_lsLost.get(k) || '{}'); }); assert.strictEqual(Array.from(W.WTS_lsLost.keys(true).filter((k) => /^wts_page_|^h2oil/.test(k))).join(), ""); assert.strictEqual(parseFloat(JSON.parse(s.getItem('wts_page_choke')).f.c_P1), 3510);
      assert.strictEqual(mark(app).form, 'changed'); assert.ok(!/could not keep/.test(mark(app).text), mark(app).text); assert.strictEqual(note(app), '', 'room again: the warning goes by itself');
    },
  },
  {
    name: 'SW2 full storage and wells: the parked copy of a well holds the typed value; New project forgets what was not stored',
    wp: WP, opts: false,
    async run(_, assert) {
      const s = store(), app = require('./_harness').loadApp({ storage: s }), W = app.win; app.flush(5); F.go(app, 'choke'); app.input('c_P1', '3000'); app.flush(1500); W.WTS_wells.create('B'); app.flush(500); const [a, b] = W.WTS_wells.list().map((w) => w.id); W.WTS_wells.switchTo(a); app.flush(500); F.go(app, 'choke');
      s.full = true; app.input('c_P1', '3300'); app.flush(1500); assert.strictEqual(parseFloat(JSON.parse(W.WTS_wells.captureWell(a).keys.wts_page_choke).f.c_P1), 3300); const r = W.WTS_wells.switchTo(b); assert.strictEqual(r.ok, false); assert.strictEqual(parseFloat(app.$('c_P1').value), 3300, 'refused, nothing lost'); assert.strictEqual(W.WTS_wells.active(), a);
      s.full = false; assert.strictEqual(W.WTS_wells.switchTo(b).ok, true); app.flush(500); assert.strictEqual(Array.from(W.WTS_lsLost.keys(true).filter((k) => /page_choke/.test(k))).join(), ""); W.WTS_wells.switchTo(a); app.flush(500); F.go(app, 'choke'); assert.strictEqual(parseFloat(app.$('c_P1').value), 3300);
      s.full = true; app.input('c_P1', '3400'); app.flush(1500); s.full = false; W.WTS_project.new(); app.flush(500); assert.strictEqual(Array.from(W.WTS_lsLost.keys(true).filter((k) => /page_/.test(k))).join(), ""); F.go(app, 'choke'); assert.notStrictEqual(parseFloat(app.$('c_P1').value), 3400);
    },
  },
  {
    name: 'SW3 the mark in Save: another well and back is no change, also with its pages opened; a value or a name changed in any well is one, taken back it is none',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Q = W.WTS_wells; app.flush(5); F.go(app, 'choke'); app.input('c_P1', '1600'); app.flush(1500); Q.create('Jebel 8'); app.flush(500); const [a, b] = Q.list().map((w) => w.id); F.go(app, 'choke'); app.input('c_P1', '1900'); app.click(app.find('#pgBody button[onclick^="calcChoke"]')); app.flush(1500); F.go(app, 'prism'); F.go(app, 'choke'); app.flush(1500); await save(app); assert.strictEqual(mark(app).form, 'equal');
      Q.switchTo(a); app.flush(1500); assert.strictEqual(Array.from(mark(app).changed).join(), "", 'the other well'); ['choke', 'prism', 'aga3', 'choke'].forEach((r) => { F.go(app, r); app.flush(1200); }); assert.strictEqual(Array.from(mark(app).changed).join(), ""); Q.switchTo(b); app.flush(1500); assert.strictEqual(Array.from(mark(app).changed).join(), "", 'and back'); assert.strictEqual(mark(app).form, 'equal');
      Q.switchTo(a); app.flush(500); F.go(app, 'choke'); W.WTS_header.touch(); app.input('c_P1', '1650'); app.flush(1500); assert.strictEqual(Array.from(mark(app).changed).join(), a + "/wts_page_choke"); Q.switchTo(b); app.flush(1500); assert.strictEqual(mark(app).form, 'changed', 'the change stays known while its well is parked'); Q.switchTo(a); app.flush(500); F.go(app, 'choke'); W.WTS_header.touch(); app.input('c_P1', '1600'); app.flush(1500); assert.strictEqual(Array.from(mark(app).changed).join(), "");
      Q.rename(b, 'Jebel 9'); app.flush(1500); assert.ok(mark(app).changed.includes('wells'), 'a new name'); Q.rename(b, 'Jebel 8'); app.flush(1500); assert.strictEqual(Array.from(mark(app).changed).join(), 'wts_audit_journal', 'only the two lines in the journal of the project');
    },
  },
  {
    name: 'SW4 the file: the time it was saved, not opened; without one "opened"; New sets the word back at once; the version in the account is named, also after a reload',
    wp: WP, opts: false,
    async run(_, assert) {
      const s = store(), app = require('./_harness').loadApp({ storage: s }), W = app.win, D = W.document, ev = (d) => D.dispatchEvent(new W.CustomEvent('wts:projectfile', { detail: d })), at = new Date(Date.now() - 5 * 864e5); at.setHours(9, 15, 0, 0); app.flush(5); F.go(app, 'choke');
      const p = W.WTS_project.payload(); p.savedAt = at.toISOString(); assert.strictEqual(W.WTS_project.loadFromObject(JSON.parse(JSON.stringify(p))).savedAt, p.savedAt); ev({ name: 'last-week.h2oilproj', opened: true, savedAt: p.savedAt }); assert.match(mark(app).text, /Equal to last-week\.h2oilproj, saved \d+ \w+ (\d{4} )?09:15$/); ev({ name: 'old.h2oilproj', opened: true, savedAt: null }); assert.match(mark(app).text, /Equal to old\.h2oilproj, opened (\d+ \w+ )?\d\d:\d\d$/);
      await save(app); assert.strictEqual(word(app), 'Saved'); W.confirm = () => true; app.click(app.find('[data-act=new]')); app.flush(5); await app.flushAsync(5); assert.strictEqual(word(app), 'Save'); assert.strictEqual(mark(app).form, 'browser'); assert.match(mark(app).text, /Kept in this browser/);
      const sync = (d) => D.dispatchEvent(new W.CustomEvent('wts:sync-status', { detail: d })); sync({ state: 'idle', projectId: 'p1', baseRev: 1, lastSyncAt: Date.now() }); assert.match(mark(app).text, /No project file on this device · Cloud version 1, (\d+ \w+ )?\d\d:\d\d$/); sync({ state: 'dirty', projectId: 'p1', baseRev: 1, lastSyncAt: Date.now() }); assert.match(mark(app).text, /changed since$/);
      sync({ state: 'signedOut', projectId: 'p1', baseRev: 1, lastSyncAt: Date.now() }); assert.match(mark(app).text, /changed since, signed out$/, 'what was known last, and that nobody compares now'); sync({ state: 'idle', projectId: 'p1', baseRev: 2, lastSyncAt: Date.now() }); assert.match(mark(app).text, /Cloud version 2, (\d+ \w+ )?\d\d:\d\d$/); sync({ state: 'signedOut', projectId: 'p1', baseRev: 2, lastSyncAt: Date.now() }); assert.match(mark(app).text, /\d\d:\d\d, signed out$/);
      // the order of a real sign-out: the last status of the cloud still says idle, then the account says that nobody is signed in
      const acc = (st) => D.dispatchEvent(new W.CustomEvent('wts:account-changed', { detail: { status: st, reason: null } })), end = (re, m) => assert.match(mark(app).text, re, m); acc('signedIn'); end(/Cloud version 2, .*\d\d:\d\d$/, 'signed in again'); acc('unavailable'); end(/\d\d:\d\d$/, 'an outage is no sign-out'); acc('signedOut'); end(/Cloud version 2, .*\d\d:\d\d, signed out$/);
      const B = require('./_harness').loadApp({ storage: s }); B.flush(5); assert.match(mark(B).text, /Cloud version 2, .*signed out$/); B.win.document.dispatchEvent(new B.win.CustomEvent('wts:sync-status', { detail: { state: 'off', projectId: null, baseRev: null } })); assert.match(mark(B).text, /No project file yet\. Kept in this browser/);
    },
  },
  {
    name: 'SW5 the press beside the open menu closes it and reaches nothing else; the drawer of the phone goes when the window gets wide',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_sidebar, D = W.document, ov = app.$('sidebarOverlay'), pd = (e) => e.dispatchEvent(new W.Event('pointerdown', { bubbles: true })); F.go(app, 'choke'); assert.strictEqual(S.ready(), true); S.hide(); S.pop(true); assert.strictEqual(S.state().pop, true);
      pd(ov); assert.strictEqual(S.state().pop, true, 'the layer must still be there when the finger goes up, or the click falls through'); app.click(ov); assert.strictEqual(S.state().pop, false); assert.strictEqual(S.state().off, true); S.pop(true); pd(app.$('pgBody')); assert.strictEqual(S.state().pop, false); S.show(); app.$('sb_search').blur();
      W.localStorage.removeItem('wts_ui_nav_hidden'); app.resize(390, 844); W.toggleMobileSidebar(); assert.ok(ov.classList.contains('show')); app.resize(844, 390); assert.ok(!ov.classList.contains('show')); assert.strictEqual(app.$('sidebar').style.display, ''); assert.strictEqual(S.state().off, true, 'hidden, with ☰ in the header'); S.pop(true); app.resize(390, 844); assert.strictEqual(S.state().pop, false); assert.ok(!D.body.classList.contains('nav-pop')); app.resize(1440, 900); assert.strictEqual(S.state().off, false);
    },
  },
  {
    name: 'SW6 a result worked out again by a change of units, standard conditions, site pressure or number format takes the chip away, also when it is only a message',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, calc = (n) => app.click(app.find('#pgBody button[onclick^="' + n + '"]')); F.bare(app, 'mcfshr'); calc('calcMCFShr'); app.flush(1000); app.input('ms_ti', '1070'); app.flush(20); assert.ok(chip(app)); W.WTS_units.setSystem('metric'); app.flush(5); assert.ok(!app.find('#pgBody .wts-stale')); assert.ok(!chip(app), 'the new result is a message, the mark goes all the same'); W.WTS_units.setSystem('imperial'); app.flush(5); assert.ok(!chip(app));
      F.bare(app, 'choke'); calc('calcChoke'); app.flush(1000); app.input('c_P1', '4300'); app.flush(20); assert.ok(chip(app)); W.WTS_baseConditions.set('15C_101.325'); app.flush(5); assert.strictEqual(!!chip(app), !!app.find('#pgBody .wts-stale')); assert.ok(!chip(app));
      app.input('c_P1', '4400'); app.flush(20); assert.ok(chip(app)); W.WTS_a11y.decimalComma(true); app.flush(5); assert.strictEqual(!!chip(app), !!app.find('#pgBody .wts-stale')); W.WTS_a11y.decimalComma(false); app.flush(5);
    },
  },
  {
    name: 'SW7 style sheet: the message counts from the working area, a clear layer under the open menu, paper shows whole tables, 40 px rows on touch, no text names a PNG button',
    wp: WP, opts: false,
    run(_, assert) {
      const h = fs.readFileSync(path.join(__dirname, '../../well-testing-app.html'), 'utf8'), css = h.slice(h.indexOf('/* UI63:START */'), h.indexOf('/* UI63:END */')), pr = css.slice(css.lastIndexOf('@media print'));
      assert.match(css, /@media \(min-width:769px\)\{\.main\{position:relative\}\}/); assert.match(css, /body\.nav-off\.nav-pop \.sidebar-overlay\{display:block;position:fixed;[^}]*z-index:119;background:transparent\}/); assert.match(pr, /:not\(\.wts-pane-off\)\{overflow:visible!important;max-height:none!important\}/); assert.match(pr, /\.page-body \.dtable\{display:table!important;width:100%!important/);
      assert.match(css, /\[data-role=items\] :is\(button,\[role=menu\]>button\)\{min-height:40px\}/); assert.match(h, /\.wts-mw-menu \.wts-mw-row button\{min-height:40px\}\.wts-mw-menu \.wts-mw-row select\{height:40px\}/); assert.ok(!/<strong>PNG<\/strong> (export )?buttons/.test(h));
    },
  },
];
