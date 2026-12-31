// Release 6.6, repairs after seven people used the finished app for their own work: the shared parts (page kit, Take from, Quick Report, units question, menu search, help
// panel). The name of each test begins with the number of the finding. h1 (a tap lands where the finger is) and w15 (the message lies over no field) need real sizes and real
// touch: they were checked in Chromium at 390x844 and 1180x820; here only the rule behind them is held.
'use strict';
const WP = 'V66R1';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.hook.nav(r); app.flush(400); };
const snaps = (app) => JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}');
const menu = (app, r, n) => Array.from(app.win.WTS_takeFrom.menu(r)).find((x) => x.label.indexOf(n) === 0);
const type = (app, id, v) => { const e = app.$(id); e.focus(); app.win.WTS_units.typeInto(e, String(v)); ['input', 'change'].forEach((t) => e.dispatchEvent(new app.win.CustomEvent(t, { bubbles: true, detail: { user: true } }))); app.flush(1300); };
const sheet = (app) => { const rows = [0, 1, 2, 3].map((t) => ({ t, whp_psig: 2100 - t, dsc_psig: 480, sep_psig: 420, sep_F: 95, oil: { rate_stbd: 1800 }, gas: { rate_mscfd: 6039.123 } })); app.storage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows })); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'none' } })); };
const summary = (app, k) => { const j = app.win.WTS_reportModel.job({ template: 'all' }), t = j.sections[0].items[0]; const r = Array.from(t.rows).find((x) => x[1].t.indexOf(k) === 0); return r && r[2].t; };
// what a snapshot of 6.5.1 looks like: no mark of the release, no key of its own
const older = (app, keys) => { const s = snaps(app); keys.forEach((k) => { delete s[k].rel; delete s[k].key; delete s[k].bad; }); app.storage.setItem('wts_report_snapshots', JSON.stringify(s)); };

module.exports = [
  {
    name: 'h1 a finger on a field takes no mark away from the field the cursor stands in (the browser would scroll that one into view under the tap); a mouse does as before', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'gascalc'); let n = 0; const W = app.win; W.getSelection = () => ({ removeAllRanges() { n++; }, rangeCount: 0 }); const press = (pt) => { const e = new W.Event('pointerdown', { bubbles: true }); e.pointerType = pt; app.$('gv_t').dispatchEvent(e); };
      app.$('gs_z').focus(); press('touch'); press('pen'); assert.strictEqual(n, 0, 'touch'); press('mouse'); assert.strictEqual(n, 1, 'mouse');
    },
  },
  {
    name: 's5 g4 p15 after a new start Take from works out the source pages from what they stored; the open page, the storage and the Quick Report stay untouched', wp: WP,
    run(app, assert, ctx) {
      app.flush(5); sheet(app); ['wts_wts', 'wts_page_wts'].forEach((k, i) => app.storage.setItem(k, JSON.stringify(i ? { v: 1, f: { wts_Pwh: '3100' } } : { wts_Pwh: '3100' }))); go(app, 'lineheat'); type(app, 'lh_p0', 2500); go(app, 'aga3'); type(app, 'a_dP', 90); const q = app.win.WTS_state.aga3.gas_mscfd; go(app, 'flareghg'); type(app, 'fe_qg', 6); go(app, 'home');
      const b = app.reload(); b.flush(5); const W = b.win; go(b, 'flowline'); assert.ok(!W.WTS_lastCalc && !W.WTS_state.lineheat, 'nothing worked out yet');
      const page = () => b.$('pgTitle').textContent + b.findAll('#pgBody input[id],#pgBody select[id]').map((e) => e.id + '=' + e.value).join('|') + b.$('fl_res').innerHTML, all = () => JSON.stringify(Object.keys(b.storage._dump ? b.storage._dump() : {}).sort()) + b.storage.getItem('wts_report_snapshots') + b.storage.getItem('wts_page_lineheat') + b.storage.getItem('wts_wts') + b.storage.getItem('wts_page_wts');
      const p0 = page(), s0 = all(), F0 = W.WTS_pageKit.get().route; const M = Array.from(W.WTS_takeFrom.menu('flowline'));
      assert.deepStrictEqual(M.map((x) => [x.label, x.why || '']), [['Well Test Simulator', ''], ['Test Data Sheet', ''], ['Line Heat Loss', ''], ['Gas composition', 'No composition for this well yet']]); assert.strictEqual(W.WTS_lastCalc.inputs.Pwh, 3100);
      assert.strictEqual(page(), p0, 'the open page'); assert.strictEqual(all(), s0, 'the storage'); assert.strictEqual(W.WTS_pageKit.get().route, F0); assert.strictEqual(b.findAll('#pgBody').length, 1); assert.ok(!b.$('pgBody_open')); b.flush(2000); assert.ok(!snaps(b).flowline, 'the open page does not count as calculated');
      go(b, 'orifice'); assert.ok(!menu(b, 'orifice', 'AGA-3').why); menu(b, 'orifice', 'AGA-3').run(); const r = b.findAll('.wts-take-r').map((x) => Array.from(x.children).slice(1).map(txt)).find((x) => /Target/i.test(x[0])); assert.ok(r && !/not known/.test(r[2]), JSON.stringify(r)); assert.rel(W.WTS_state.aga3.gas_mscfd, q, 1e-9, 'the same rate as on the page');
      go(b, 'flare'); assert.ok(!menu(b, 'flare', 'Flare Emissions').why, menu(b, 'flare', 'Flare Emissions').why); assert.strictEqual(b.errors.length, 0);
    },
  },
  {
    name: 's5 a source that cannot be worked out says to open it once; one without stored values says that nothing is there', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'flowline'); assert.match(menu(app, 'flowline', 'Line Heat Loss').why, /No result there yet/); assert.match(menu(app, 'flowline', 'Test Data Sheet').why, /no period with rates/);
      W.WTS_calcRegistry.lineheat = Object.assign({}, W.WTS_calcRegistry.lineheat, { render() { throw new Error('x'); } }); app.storage.setItem('wts_page_lineheat', '{"f":{"lh_p0":"2500"}}'); app.emit ? app.emit('wts:project-loaded') : W.document.dispatchEvent(new W.CustomEvent('wts:project-loaded', { detail: { loaded: [], skipped: [] } })); app.flush(50); go(app, 'flowline');
      assert.strictEqual(menu(app, 'flowline', 'Line Heat Loss').why, 'Open Line Heat Loss once: it is worked out there'); assert.strictEqual(app.findAll('#pgBody').length, 1);
    },
  },
  {
    name: 'p19 the field gets the number the box shows, in Field and in Metric', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; sheet(app); ['imperial', 'metric'].forEach((s) => { W.WTS_units.setSystem(s); app.flush(300); go(app, 'orifice'); menu(app, 'orifice', 'Test Data Sheet').run(); const r = app.findAll('.wts-take-r').find((x) => /Target/i.test(txt(x.children[1]))), said = txt(r.children[3]).replace(/[^\d.]*$/, '').replace(/,/g, '').replace(/ .*/, ''); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(400); assert.strictEqual(String(parseFloat(W.WTS_units.displayValue(app.$('op_q')))), String(parseFloat(said)), s); });
      W.WTS_units.runCanonical(() => assert.rel(parseFloat(app.$('op_q').value), 6039.123, 1e-4, 'five figures: nothing is lost'));
    },
  },
  {
    name: 'g1 PRV: every tab that was calculated is worked out when the page opens, so the report keeps gas, steam and inlet line; a tab nobody used is not added', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'prv'); type(app, 'pg_w', 42000); const tab = (k) => { app.click(app.find('#wts_t_prv_' + k)); app.flush(300); }; tab('steam'); type(app, 'ps_w', 9000); tab('inlet'); type(app, 'pi_w', 21000); app.win.WTS_snapshotNow();
      const T = (a) => snaps(a).prv.results.filter((s) => !s.oldRel).map((s) => s.title), t0 = T(app); assert.ok(t0.length >= 3, t0.join()); older(app, ['prv']);
      const b = app.reload(); b.flush(5); go(b, 'prv'); b.flush(2000); assert.deepStrictEqual(T(b), t0); assert.ok(!snaps(b).prv.results.some((s) => s.oldRel), 'worked out by this release'); assert.ok(!/Liquid PRV/.test(T(b).join())); assert.strictEqual(b.$('wts_t_prv_inlet').getAttribute('aria-selected'), 'true', 'the tab of last time is open');
    },
  },
  {
    name: 'g1 opening a page, or another tab of it, never drops a kept result of this release; a changed input does', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'aga3'); type(app, 'a_dP', 90); const s = snaps(app); s.aga3.results.push({ title: 'Another box', items: [{ type: 'kv', label: 'A', value: '1' }] }); app.storage.setItem('wts_report_snapshots', JSON.stringify(s));
      const b = app.reload(); b.flush(5); go(b, 'aga3'); b.win.WTS_snapshotNow(); assert.ok(snaps(b).aga3.results.some((x) => x.title === 'Another box'), 'kept'); type(b, 'a_dP', 95); assert.ok(!snaps(b).aga3.results.some((x) => x.title === 'Another box'), 'gone with a new input');
    },
  },
  {
    name: 'g2 g10 results of an older release: their own words in the summary, on the Dashboard and in the template list; one press works them out again', wp: WP,
    async run(app, assert) {
      app.flush(5); go(app, 'aga3'); type(app, 'a_dP', 90); go(app, 'vdrop'); type(app, 'vd_l', 120); go(app, 'gensz'); go(app, 'pipesz'); type(app, app.findAll('#pgBody input[type=number][id]')[0].id, 5); older(app, ['vdrop', 'pipesz']);
      const b = app.reload(), W = b.win; b.flush(5); go(b, 'home'); assert.match(summary(b, 'Voltage Drop'), / \(older release\)$/); assert.ok(!/inputs changed/.test(summary(b, 'Voltage Drop'))); const d = txt(b.$('wtsJobDash')); assert.match(d, /Results of an older release/); assert.ok(!/Inputs changed/.test(d), d);
      W.WTS_reportTemplates.openPicker(); assert.match(txt(b.$('wts_rt_box')), /2 pages hold results of an older release\. Work them out again/); W.WTS_reportTemplates.closePicker();
      const done = W.WTS_reworkOld(); for (let i = 0; i < 40; i++) await b.flushAsync(200); assert.strictEqual(await done, 2); assert.ok(!/older release/.test(summary(b, 'Voltage Drop') + txt(b.$('wtsJobDash')))); assert.strictEqual(b.win.WTS_pageAutosave.page(), 'home', 'back where it was'); assert.ok(snaps(b).vdrop.rel); assert.match(txt(b.find('.wts-msg')), /2 pages worked out again/);
    },
  },
  {
    name: 'g3 Check report: a report of the older release is still recognised beside its kept results, and a foreign number says why it proves nothing', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vdrop'); type(app, 'vd_l', 120); older(app, ['vdrop']); const s = snaps(app), W0 = app.win;
      // the report as 6.5.1 made it: the same results without the note, the key result by the old rule (first verdict, else first row)
      const m = JSON.parse(JSON.stringify(W0.WTS_reportModel.job({ template: 'all', canonical: true }))), row = s.vdrop.results[0].items.find((i) => i.type === 'note' && i.verdict) || null, kv = s.vdrop.results[0].items.find((i) => i.type === 'kv'); m.sections[0].items[0].rows[0][2].t = row ? row.text : kv.label + ': ' + kv.value;
      const fp = W0.WTS_report.fingerprintSync(m).hex16, b = app.reload(); b.flush(5); go(b, 'home'); const r = b.win.WTS_report.check(fp); assert.strictEqual(r.state, 'unchanged', r.msg); assert.match(r.msg, /kept results of the older release/); assert.ok(snaps(b), 'nothing written');
      const x = b.win.WTS_report.check('0123456789abcdef'); assert.strictEqual(x.state, 'changed'); assert.match(x.msg, /a report made by an earlier release cannot match, so this alone does not say that it was edited/); assert.match(summary(b, 'Voltage Drop'), /older release/, 'the marks are back');
    },
  },
  {
    name: 'g8 client data mark no calculation as old; a page that calculates by itself takes its mark away when it is opened', wp: WP,
    run(app, assert) {
      app.flush(5); const S = app.win.WTS_shell; go(app, 'aga3'); type(app, 'a_dP', 90); go(app, 'clientinfo'); app.$('ci_rig').value = 'Rig 7'; ['input', 'change'].forEach((t) => app.$('ci_rig').dispatchEvent(new app.win.Event(t, { bubbles: true }))); app.flush(1500); assert.match(app.storage.getItem('h2oil_client_info'), /Rig 7/); assert.strictEqual(S.status('aga3').state, 'result');
      S.markStale(['aga3'], 'standard conditions'); assert.strictEqual(S.status('aga3').state, 'stale'); app.flush(5); go(app, 'aga3'); app.flush(1500); assert.ok(!app.$('pgStaleChip') || !app.$('pgStaleChip').isConnected, 'the mark went by itself'); assert.strictEqual(S.status('aga3').state, 'result');
    },
  },
  {
    name: 'g9 a session file brings its wells into the header, and asks before it replaces those of the project', wp: WP,
    async run(app, assert) {
      app.flush(5); const W = app.win; W.WTS_wells.create('NM-20'); app.flush(300); const file = { _format: 'H2Oil_WTS_Session_v1', _version: 2, wts_wells: { v: 1, active: 'w1', wells: [{ id: 'w1', name: 'NM-7H' }, { id: 'w2', name: 'NM-12X' }] }, wts_well_w2: { v: 1, keys: {}, modules: {} }, h2oil_client_info: { client: 'Operator Energy Ltd', well: 'NM-7H' } };
      const names = () => Array.from(W.WTS_wells.list()).map((w) => w.name).join(), head = () => txt(app.find('#wts_well_sel') || app.find('.page-header select')); let asked = ''; W.FileReader = class { readAsText(f) { this.onload({ target: { result: f.text } }); } };
      const open = async (yes) => { W.confirm = (m) => { asked = m; return yes; }; W.importSession({ files: [{ name: 'a.txt', text: JSON.stringify(file) }], value: '' }); await app.flushAsync(50); app.flush(600); };
      await open(false); assert.match(asked, /2 wells take the place of the 2 wells of this project \(.*NM-20\)/); assert.match(names(), /NM-20/); await open(true); assert.strictEqual(names(), 'NM-7H,NM-12X'); assert.match(head(), /NM-7H/); assert.ok(!/NM-20/.test(head()), head());
    },
  },
  {
    name: 'g11 AGA-3: Clear the page empties readings, run and gas without an error, and Undo brings them back', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'aga3'); type(app, 'a_dP', 90); const ids = ['a_dP', 'a_Ps', 'a_Tf', 'a_oD', 'a_pD', 'a_SG', 'a_CO2'], v = () => ids.map((i) => app.$(i).value).join(), was = v(), res = txt(app.$('a_res')), more = app.findAll('#pgBody .wts-bar button').find((b) => /^More/.test(txt(b))); app.click(more); app.click(app.findAll('.wts-row').find((r) => /^Clear the page/.test(txt(r)))); app.flush(400);
      assert.strictEqual(v(), ids.map(() => '').join()); assert.ok(!app.find('#pgBody .input-err,#pgBody .val-error')); assert.match(txt(app.$('a_res')), /The result stands here as soon as/); app.click(app.findAll('.wts-msg button').find((b) => txt(b) === 'Undo')); app.flush(400); assert.strictEqual(v(), was); assert.strictEqual(txt(app.$('a_res')), res);
    },
  },
  {
    name: 's8 daily report: rates and cumulatives in the units of the header, also after a new start', wp: WP,
    run(app, assert) {
      app.flush(5); sheet(app); app.win.WTS_units.setSystem('metric'); go(app, 'aga3'); type(app, 'a_dP', 100); go(app, 'testlog'); go(app, 'home'); const b = app.reload(); b.flush(5); go(b, 'home');
      const T = Array.from(b.win.WTS_reportModel.job({ template: 'daily' }).sections).reduce((a, s) => a.concat(Array.from(s.items || []).filter((i) => i.type === 'table')), []), rate = T.find((t) => t.head[0] === 'Source'), per = T.find((t) => t.head[0] === 'Period'); assert.match(Array.from(rate.rows).find((r) => /AGA-3/.test(r[0].t))[2].t, /^[\d,.]+ Sm³\/d$/);
      const c = Array.from(per.head).findIndex((h) => /^Cum gas/.test(h)), P = b.win.WTS_testlog.periods()[0]; assert.strictEqual(per.head[c], 'Cum gas (10³ Sm³)'); assert.rel(parseFloat(per.rows[0][c].t.replace(/,/g, '')), P.cum.gas_mscf * 0.028316846592, 1e-3); b.win.WTS_units.setSystem('imperial'); assert.match(JSON.stringify(b.win.WTS_reportModel.job({ template: 'daily' })), /Cum gas \(Mscf\)/);
    },
  },
  {
    name: 's9 the key result is a line that is not met, else the main answer of the page in the units of the report; such a check line stands in the page report too', wp: WP,
    run(app, assert) {
      app.flush(5); app.win.WTS_units.setSystem('metric'); go(app, 'aga3'); type(app, 'a_dP', 100); assert.match(summary(app, 'AGA-3'), /^Gas Rate \(Sm³\/d\): [\d,]+$/); go(app, 'turbmeter'); type(app, 'tm_pv', 3400); type(app, 'tm_p', 3400); assert.match(summary(app, 'Turbine Meter'), /^✗ /);
      const notes = Array.from(app.win.WTS_reportModel.page().results).reduce((a, s) => a.concat(Array.from(s.items).filter((i) => i.type === 'note').map((i) => i.text)), []); assert.ok(notes.some((t) => /^✗ .*cavitation|^✗ Cavitation/i.test(t)), notes.join(' | '));
    },
  },
  {
    name: 's7 u13 the question about standard volumes: only on pages that show them, gone with a choice of what an Sm³ is, and that choice moves no standard', wp: WP,
    async run(app, assert) {
      app.flush(5); const W = app.win, q = () => !!app.el('wtsB9'); go(app, 'gensz'); W.WTS_units.setSystem('metric'); await app.flushAsync(5); assert.ok(!q(), 'no gas volume on this page'); go(app, 'aga3'); await app.flushAsync(5); assert.ok(q()); assert.match(txt(app.el('wtsB9')), /Keep = each calculator uses its own default/); go(app, 'cablesz'); await app.flushAsync(5); assert.ok(!q()); go(app, 'aga3'); await app.flushAsync(5); assert.ok(q(), 'not answered yet');
      const s = app.$('wts_gasbasis_select'); s.value = '15C'; s.dispatchEvent(new W.Event('change', { bubbles: true })); await app.flushAsync(5); assert.ok(!q()); go(app, 'testlog'); go(app, 'aga3'); await app.flushAsync(5); assert.ok(!q(), 'and it does not come back'); assert.strictEqual(W.WTS_baseConditions.isSet(), false);
      assert.strictEqual(app.findAll('#pgUnitsPanel .wts-uline').filter((e) => !e.hidden).length, 2, 'one line per list'); W.WTS_units.setSystem('imperial'); assert.strictEqual(app.findAll('#pgUnitsPanel .wts-uline').filter((e) => !e.hidden).length, 1);
    },
  },
  {
    name: 'h13 the menu on a phone opens with an empty search; Enter goes to the page that has the word in its name', wp: WP, opts: { viewport: { width: 390, height: 844 } },
    run(app, assert) {
      app.flush(5); const W = app.win, i = app.$('sb_search'); W.toggleMobileSidebar(); app.input('sb_search', 'choke perf'); W.WTS_nav('chokeperf'); app.flush(100); W.toggleMobileSidebar(); assert.strictEqual(i.value, ''); assert.strictEqual(app.findAll('#sidebar .sb-hide').length, 0); app.input('sb_search', 'tank'); app.key('sb_search', 'Enter'); app.flush(100); assert.strictEqual(W.WTS_pageAutosave.page(), 'tank');
      assert.strictEqual(app.find('.nav-btn[data-p=tank]').style.order, '-1');
    },
  },
  {
    name: 'n3 each tab offers its own example: that of another tab goes out first, a changed one stays, and the last press brings every own value back', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, H = W.WTS_help, ids = () => app.findAll('#pgBody input[id],#pgBody select[id]').map((e) => e.id + '=' + e.value).join('|'), tab = (n) => { app.click(app.findAll('#pgBody [role=tab]')[n]); app.flush(300); }, ex = () => app.find('[data-help-ex]'), set = (t) => H.load().guides.sephand.topics.find((x) => x.id === t).example.set;
      go(app, 'sephand'); type(app, 'sh_id', 47); const own = ids(); H.dock.open(); app.flush(50); const t1 = H.dock.topic().split(':')[1]; app.click(ex()); app.flush(400); assert.strictEqual(txt(ex()), 'Put my values back'); tab(1); const t2 = H.dock.topic().split(':')[1]; assert.notStrictEqual(t1, t2); assert.strictEqual(txt(ex()), 'Load this example'); assert.match(txt(app.find('.hd-ex')), /The fields hold the example of/);
      app.click(ex()); app.flush(400); assert.strictEqual(txt(ex()), 'Put my values back'); W.WTS_units.runCanonical(() => { const s = set(t2); Object.keys(s).forEach((k) => assert.strictEqual(String(app.$(k).type === 'checkbox' ? app.$(k).checked : app.$(k).value), String(s[k]), k)); }); app.click(ex()); app.flush(400); assert.strictEqual(ids(), own, 'every value of before');
      // an example that was changed is the own work: that of the next tab leaves it, and the values from before the first one are still kept
      go(app, 'prv'); const pv = () => app.$('pg_w').value + '/' + app.$('ps_w').value, open = (k) => { app.click(app.find('#wts_t_prv_' + k)); app.flush(300); }; open('steam'); open('gas'); type(app, 'pg_w', 41000); const was = pv(); H.dock.open(); app.flush(50); app.click(ex()); app.flush(300); assert.notStrictEqual(pv(), was); type(app, 'pg_w', 777); open('steam'); assert.strictEqual(txt(ex()), 'Load this example'); app.click(ex()); app.flush(300); assert.match(pv(), /^777\//); app.click(ex()); app.flush(300); assert.strictEqual(pv(), was);
      // the press changes the page, not the topic of the panel: it stays with the example it loaded
      go(app, 'wellkill'); app.$('wk_tvd').focus(); app.$('wk_tvd').blur(); H.dock.open('wellkill:strip'); app.flush(50); app.click(ex()); app.flush(400); assert.strictEqual(H.dock.topic(), 'wellkill:strip'); assert.strictEqual(txt(ex()), 'Put my values back'); app.click(ex()); app.flush(300); assert.strictEqual(H.dock.topic(), 'wellkill:strip');
    },
  },
  {
    name: 'n7 n9 n11 help panel: an example without a button says why; hits of the open page first, numbers with their unit; each link once and by its name', wp: WP,
    run(app, assert) {
      app.flush(5); const H = app.win.WTS_help, box = () => app.$('help_dock'); go(app, 'integrity'); H.dock.open(); app.flush(50); assert.match(txt(box()), /Type it: this example needs the well model/);
      assert.strictEqual(H.search('foam', 'sephand')[0].route, 'sephand'); assert.ok(H.search('foam')[0].route); const s = H.search('foam', 'sephand')[0].snippet.replace(/<[^>]+>/g, ''); assert.ok(!/[.!?],/.test(s), s); assert.match(H.search('plus the diameter', 'sephand')[0].snippet.replace(/<[^>]+>/g, ''), /40 in plus the diameter/);
      const C = H.load().guides; let n = 0; Object.keys(C).forEach((r) => (C[r].topics || []).forEach((t) => { const c = H.dock.card(r + ':' + t.id), l = ((c && c.rel) || '').replace(/^.*?See also: /, '').replace(/<\/p>$/, '').split(' · ').filter(Boolean); n += l.length; assert.strictEqual(new Set(l).size, l.length, r + ':' + t.id); l.forEach((x) => assert.ok(!/^gor$/.test(txt({ textContent: x.replace(/<[^>]+>/g, '') })), r + ':' + t.id)); })); assert.ok(n > 100, String(n));
    },
  },
];
