// Release 6.4, the seams between the three rebuilt modules (simulator, schematic, PRiSM) and the shared parts; findings of the check of the joined page (docs/UI-PLAN.md 7.5).
// Sizes that only a browser knows (a message that can be read, whole names in the strip, heads below the alarm line) are looked at by ui-check.js --layout.
//   IB1  "See also" of the help names topics in words, in the panel, on the Help page and in the printed guide; a press opens that topic
//   IB2  one message at a time: the line of a module that writes its own takes it, one that has no room gives it to a box above all that lies at the lower edge
//   IB3  PRiSM: Example and Clear over a record of one's own ask first; Undo, the arrows and a reload keep record, trim, rates, period and well values together
//   IB4  search box: the short names of the page and the fields a page hands over stand first; a press goes there
//   IB5  hand-overs into PRiSM open on the plot; the cards say how many events and gauges they hold; the head names a period only when one was chosen
//   IB6  no place that is gone is named; one word for one thing in the three modules
//   IB7  the workbook and the data file of PRiSM carry the whole model name and the day
//   IB8  a line typed in the schematic and never applied is said when the page is left and stands there again on the way back
//   IB9  the simulator left while it is being opened: no error, and its late start touches no other page
//   IB10 an input changed after a fit: status, model line and findings read as from before, until it is typed back or fitted again
//   IB11 the strip on a phone held sideways: the cells that do not fit go as a whole, the button gives its words first; a list whose text is too long shows its short form
//   IB12 the labels of the solid picture keep clear of the boxes the page lays over it
//   IB13 the opened results of PRiSM on a phone held sideways end inside the window, whatever part of the page is in view
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_ui63-frame'), UI = require('./_schem-ui.js');
const WP = 'V64INT', ROOT = path.join(__dirname, '..', '..');
const J = (x) => JSON.parse(JSON.stringify(x)), txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const page = (app) => (app.find('.nav-btn.active') || { getAttribute: () => '' }).getAttribute('data-p');
const quiet = (app, assert) => { app.flush(3000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), []); };
// a flow of 36 h and a build-up of 72 h in the closed form of radial flow (k 85 md, S 6, h 42 ft, q 1450 STB/d)
const K = 85, H = 42, SK = 6, Q = 1450, WELL = { q: Q, h: H, B: 1.28, mu: 0.9, phi: 0.19, ct: 1.4e-5, rw: 0.354, pi: 4350 };
function record() {
  const M = 162.6 * Q * WELL.B * WELL.mu / (K * H), dp = (t) => M * (Math.log10(t) + Math.log10(K / (WELL.phi * WELL.mu * WELL.ct * WELL.rw * WELL.rw)) - 3.23 + 0.8686 * SK), r = ['Time (h),Pressure (psia),Oil rate (STB/d)', '0,4350,' + Q], T = [];
  for (let t = 0.01; t < 36; t *= 1.12) T.push(t); T.push(36); for (let d = 0.005; d < 72; d *= 1.08) T.push(36 + d);
  T.forEach((t) => { const d = t - 36; r.push(t.toPrecision(12) + ',' + (4350 - dp(t) + (d > 0 ? dp(d) * (1 - Math.exp(-6 * d)) : 0)).toFixed(4) + ',' + (d > 0 ? 0 : Q)); }); return r.join('\n');
}
function prism(app) { app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', record()); app.click('prism_data_parse'); app.flush(800); app.win.PRiSM_setWell(app.toWin(WELL), app.toWin({ source: 'user' })); app.flush(300); }
const FIT = { source: 'regression', kind: 'pressure', converged: true, r2: 0.9999, modelKey: 'homogeneous', testType: 'buildup', params: { Cd: 100, S: 6 }, phys: { k: 85, kh: 3570, S: 6, C: 0.0064, pi: 4350 }, ci95: { k: [84, 86], S: [5.9, 6.1], C: [0.0063, 0.0065] }, identifiable: { k: true, S: true, C: true } };
const find = (app, q) => { const S = app.win.WTS_shell; S.openPalette(q); const l = Array.from(S.search(q)); S.closePalette(true); return l; };
const msg = (app) => txt(app.find('.wts-msg span'));

module.exports = [
  {
    name: 'IB1 See also: titles in words in every topic of every page, of First steps, of the course and in the printed guide; each target is there; a press opens that topic in the panel and on the Help page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const HELP = app.win.WTS_help, C = HELP.load(), O = app.toWin({ units: 'imperial' }), KEY = /^[a-z][a-z0-9_-]*[:#]|^(course|scenarios|tasks|glossary|start)$/; let n = 0; const seen = {};
      const look = (list, where) => { const d = app.document.createElement('div'); d.innerHTML = HELP.relHTML(app.toWin(J(list || [])), O); Array.from(d.querySelectorAll('[data-help-go]')).forEach((b) => {
        const t = txt(b), go = b.getAttribute('data-help-go'), sec = b.getAttribute('data-help-sec'), key = go + (sec ? '#' + sec : ''); n++; assert.ok(t && !KEY.test(t), where + ': "' + t + '"'); if (seen[key]) return; seen[key] = 1;
        const g = C.guides[go]; if (sec && g) { const p = HELP.topicOfKey(g, sec) || Array.from(g.parts || []).filter((x) => x && x.id === sec)[0]; assert.ok(p, where + ': no topic ' + key); assert.strictEqual(t, HELP.plain(p.title), key); } else if (!g) assert.ok(/^(start|task|course|wpcourse|fs|glossary|tasks|scenarios)$/.test(go), where + ': no page ' + key);
      }); };
      Object.keys(C.guides).forEach((r) => { const g = C.guides[r]; look(g.related, r); Array.from(g.topics || []).forEach((t) => look(t.related, r + ':' + t.id)); });
      ['start', 'tasks', 'course', 'fs'].forEach((k) => Array.from(C[k] || []).forEach((t) => look(t.related, k + '#' + t.id))); assert.ok(n > 150 && Object.keys(seen).filter((k) => /^prism#/.test(k)).length > 12, n + ' links');
      const D = HELP.dock, press = (from, to) => { D.open(from, { focus: false }); const b = app.findAll('#help_dock .help-rel [data-help-go]').filter((x) => x.getAttribute('data-help-sec') === to.split(':')[1])[0]; assert.ok(b, from + ' names ' + to); app.click(b); app.flush(20); assert.strictEqual(D.topic(), to); };
      F.go(app, 'prism'); press('prism:fit', 'prism:models'); press('prism:fit', 'prism:skin'); F.go(app, 'wts'); press('wts:strip', 'wts:choke'); D.close();
      F.go(app, 'help'); HELP.open('prism', 'fit'); app.flush(50); const b = app.findAll('#pgBody .help-rel [data-help-go=prism][data-help-sec=models]')[0]; assert.strictEqual(txt(b), 'Models'); app.click(b); app.flush(50); assert.strictEqual(page(app), 'help'); assert.ok(app.find('#pgBody [id$="prism-models"]'), 'the part of the guide');
      const guide = fs.readFileSync(path.join(ROOT, 'help', 'user-guide.html'), 'utf8'), rel = guide.match(/See also:[^\n]*?<\/p>/g) || []; assert.ok(rel.length > 60, rel.length + ' in the guide'); rel.forEach((x) => { const bad = x.replace(/<[^>]*>/g, '\u0001').split('\u0001').filter((t) => /^\s*[a-z][a-z0-9_-]*[:#][a-z]/i.test(t) && !/^\s*See also:/.test(t)); assert.deepStrictEqual(bad, [], x.slice(0, 200)); });
    },
  },
  {
    name: 'IB2 messages: one at a time; the line of a module that writes its own takes it with its Undo; a line without room gives it to a box; the box stands above what lies at the lower edge and leaves with it',
    wp: WP, opts: { viewport: { width: 390, height: 844 } },
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_ui, hit = [], all = () => app.findAll('.wts-msg'), D = app.document, rect = (l, t, r, b) => () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t, x: l, y: t }), size = (e, o) => Object.keys(o).forEach((k) => Object.defineProperty(e, k, { configurable: true, get: () => o[k] }));
      F.go(app, 'aga3'); U.done('First', { undo: () => hit.push(1) }); U.done('Second', { undo: () => hit.push(2) }); assert.strictEqual(all().length, 1); assert.ok(all()[0].classList.contains('wts-layer') && all()[0].parentNode === app.find('.main'), 'no line: a box over the page'); app.click(all()[0].querySelector('button')); assert.deepStrictEqual(hit, [2]); assert.strictEqual(all().length, 0);
      // a line with room, then without: the message leaves it as a whole
      const line = F.mk(app, 'div', 'wts-status', '<span>RUNNING</span>'); app.$('pgBody').appendChild(line); line.getBoundingClientRect = rect(12, 800, 378, 832); line.getClientRects = () => [1]; size(line, { clientWidth: 366, scrollWidth: 366 }); app.find('.main').getBoundingClientRect = rect(0, 0, 390, 844);
      U.done('Results copied'); assert.strictEqual(all()[0].parentNode, line); size(line, { scrollWidth: 520 }); U.layout(); assert.ok(all()[0].classList.contains('wts-layer') && all()[0].parentNode === app.find('.main'), 'no room: out of the line'); assert.strictEqual(all().length, 1);
      // above the line, and above the results sheet of a narrow page while it stands there
      const m = all()[0], low = F.mk(app, 'div', '', ''); m.getBoundingClientRect = rect(12, 794, 378, 844); const off = () => parseFloat(m.style.bottom) || 0; U.layout(); assert.strictEqual(off(), 844 - 800 + 8, 'above the status line'); line.remove(); low.setAttribute('data-wts-low', ''); low.getClientRects = () => [1]; low.getBoundingClientRect = rect(0, 565, 390, 844); app.find('.main').appendChild(low); U.layout(); assert.strictEqual(off(), 844 - 565 + 8, 'above the sheet'); low.remove(); U.layout(); assert.strictEqual(off(), 0, 'the sheet is gone'); U.done(null); assert.strictEqual(all().length, 0);
      // the schematic writes its own line: it takes the message, one stands there, Undo works; the next word of the page takes its place
      UI.open ? UI.open(app, 'a1') : 0; F.go(app, 'schematic'); app.win.WTS_schem_page.load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(20); app.el('wsb_status').getClientRects = () => [1]; app.el('wsb_status').closest('.wts-pane-off');
      U.done('Results copied', { undo: () => hit.push('s') }); app.flush(10); assert.strictEqual(all().length, 0, 'no second message beside it'); assert.strictEqual(UI.msg(app), 'Results copied'); app.click(app.find('#wsb_msg [data-act="msgundo"]')); app.flush(10); assert.deepStrictEqual(hit, [2, 's']); U.done('Results copied'); UI.land(app, '7000'); assert.ok(!/Results copied/.test(app.el('wsb_status').textContent), 'the question of the page stands alone');
      // PRiSM on a phone: its results lie at the lower edge
      app.openPRiSM(); app.flush(200); assert.ok(app.$('prism_railwrap').hasAttribute('data-wts-low')); app.resize(1440, 900); app.flush(50); assert.ok(!app.$('prism_railwrap').hasAttribute('data-wts-low'), 'beside the page: not low');
    },
  },
  {
    name: 'IB3 PRiSM, Example and Clear: over a record of one\'s own the first press asks, another press or place takes the question back; Undo, both arrows and a reload keep record, trim, rates, period and well values together; the example alone asks nothing; no step leads into another well',
    wp: WP,
    run(app, assert) {
      app.openPRiSM(); app.gotoTab(1); app.flush(300); const W = app.win, ex = () => app.$('prism_data_demo'), cl = () => app.$('prism_data_clear'), press = (b) => { app.click(b); app.flush(400); };
      const now = () => { const d = W.PRiSM_dataset, w = W.PRiSM_getWell(), C = W.PRiSM_cropState; return [d && d.name, d && d.t ? d.t.length : 0, w.h, w.pi, w.phi, W.PRiSM_state.activePeriod, W.PRiSM.multiRate.length, !!(C && C.fullDataset && C.owned === d)].join('|'); };
      const was0 = txt(ex()); press(ex()); assert.strictEqual(W.PRiSM_dataset.source, 'sample'); assert.strictEqual(txt(ex()), was0, 'only the example is there: no question');
      prism(app); W.PRiSM_state.activePeriod = 1; W.PRiSM.multiRate = app.toWin([{ t: 0, q: 800 }, { t: 36, q: 0 }]); W.dispatchEvent(new W.CustomEvent('prism:period-changed', { detail: app.toWin({ source: 'rates' }) })); W.PRiSM_applyCrop(1, 100); app.gotoTab(1); app.flush(900); const own = now(); assert.ok(/\|42\|4350\|0\.19\|1\|2\|true$/.test(own), own);
      press(ex()); assert.strictEqual(now(), own); assert.match(txt(ex()), /^Press again to replace this record/); app.document.dispatchEvent(new W.Event('pointerdown', { bubbles: true })); ex().dispatchEvent(new W.FocusEvent('focusout', { bubbles: true, relatedTarget: cl() })); assert.strictEqual(txt(ex()), was0, 'the question is taken back'); press(cl()); assert.match(txt(cl()), /^Press again to clear/); assert.strictEqual(now(), own); press(ex()); assert.match(txt(ex()), /^Press again to replace/); assert.strictEqual(txt(cl()), 'Clear', 'one question at a time');
      press(ex()); assert.strictEqual(W.PRiSM_dataset.source, 'sample'); const demo = now(); assert.match(msg(app), /example was loaded\. Undo brings back/); assert.strictEqual(app.findAll('.wts-msg').length, 1); app.click(app.find('.wts-msg button')); app.flush(500); assert.strictEqual(now(), own, 'Undo in the message'); assert.ok(!app.find('.wts-msg'));
      W.PRiSM_redo(); app.flush(500); assert.strictEqual(now(), demo); W.PRiSM_undo(); app.flush(500); assert.strictEqual(now(), own, 'the arrow brings all of it back, nothing of the example is left');
      press(cl()); press(cl()); assert.ok(!W.PRiSM_dataset || !W.PRiSM_dataset.t); W.PRiSM_undo(); app.flush(500); assert.strictEqual(now(), own, 'the arrow after Clear');
      // a value typed on top of the example goes with it
      press(ex()); press(ex()); W.PRiSM_setWell(app.toWin({ h: 99 }), app.toWin({ source: 'user' })); app.flush(300); app.click(app.find('.wts-msg button')); app.flush(500); assert.strictEqual(now(), own);
      app.flush(3000); const b = app.reload(); b.openPRiSM(); b.flush(900); const d = b.win.PRiSM_dataset; assert.strictEqual([d.name, d.t.length, b.win.PRiSM_getWell().h, b.win.PRiSM_state.activePeriod].join('|'), own.split('|').slice(0, 3).concat('1').join('|'), 'after a reload');
      // cleared stays cleared; another well has no steps of this one
      b.gotoTab(1); b.flush(200); b.click(b.$('prism_data_clear')); b.flush(200); b.click(b.$('prism_data_clear')); b.flush(3000); const c = b.reload(); c.openPRiSM(); c.flush(900); assert.ok(!c.win.PRiSM_dataset || !(c.win.PRiSM_dataset.t || []).length, 'cleared, also after a reload');
      const n = b.win.WTS_wells.create('B'); if (b.win.WTS_wells.active() !== n.id) b.win.WTS_wells.switchTo(n.id); b.flush(1500); b.openPRiSM(); b.flush(500); const w0 = b.win.PRiSM_getWell().h; assert.strictEqual(b.win.PRiSM_undo(), false, 'no step of the other well'); assert.strictEqual(b.win.PRiSM_getWell().h, w0);
    },
  },
  {
    name: 'IB4 search box: WHP, WHT, GOR, Standby, Sand pot, Holds and Heater out in the simulator; paper, elevation, drawing number and ground level in the schematic; p_i and q in PRiSM; first, and a press goes there; pages still come first for their own names',
    wp: WP,
    run(app, assert) {
      app.flush(5); const A = () => app.document.activeElement, first = (q, id, label) => { const l = find(app, q), x = l[0]; assert.ok(x && x.kind === 'field', q + ': ' + (x && x.label)); if (label) assert.strictEqual(x.label, label); x.run(); app.flush(50); if (id) assert.strictEqual(A().id, id, q); return l; };
      F.go(app, 'wts'); app.flush(300); first('WHP', 'wts_Pwh', 'WHP · Wellhead Pressure'); first('WHT', 'wts_Twh'); first('GOR'); assert.strictEqual(A().getAttribute('data-k'), 'gor'); first('Heater out', 'wts_Thtr', 'Heater out · Outlet Temp'); first('Standby', 'wts_stby'); first('Sand pot', 'wts_dsAcc'); assert.strictEqual(app.win.WTS_panes.list().filter((x) => x.key === 'wts')[0].id, 'setup', 'its tab opened');
      assert.deepStrictEqual(J(find(app, 'Holds').filter((x) => x.kind === 'field').map((x) => x.id)), ['field:wts_surgeCap', 'field:wts_surge2Cap']); assert.strictEqual(find(app, 'hydrate')[0].kind, 'page'); assert.ok(find(app, 'WHP').some((x) => x.kind === 'page'), 'the pages follow');
      F.go(app, 'schematic'); app.win.WTS_schem_page.load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(20);
      first('paper', 'wsb_s_paper', 'Paper · Sheet'); first('drawing number', 'wsb_s_doc_no'); first('elevation', 'wsb_w_ref_elev_ft'); first('ground level', 'wsb_w_ref_gl_ft', 'Ground level · Depth reference'); first('casing', '', 'Casing and open hole · Well data'); assert.strictEqual(A().getAttribute('data-v'), 'casing'); assert.strictEqual(find(app, 'nodal')[0].kind, 'page');
      app.win.WTS_calcRegistry.schematic.find().forEach((x) => { x.run(); app.flush(20); if (x.id[0] !== '#') assert.strictEqual(A().id, x.id, x.label); }); assert.deepStrictEqual(app.consoleErrors(), []);
      prism(app); first('pi', 'prism_strip_pi'); first('p_i', 'prism_strip_pi'); first('q', 'prism_strip_q'); F.go(app, 'home'); assert.ok(!find(app, 'WHP').some((x) => x.kind === 'field'));
    },
  },
  {
    name: 'IB5 hand-overs into PRiSM: a build-up opens Diagnose, Plot whatever small tab was open last; the head says Model over the whole record; the card of the events and of the gauges says how many it holds, the sheet says where they are',
    wp: WP,
    run(app, assert) {
      prism(app); const W = app.win, src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), tab = () => app.findAll('#prism_row2 [role=tab]').filter((t) => t.getAttribute('aria-selected') === 'true').map(txt).join();
      ['49-calc-buildup.js', '49-calc-welldyn.js'].forEach((f) => { const s = src(f); assert.ok(/PRiSM_showView\(3, 'plot'\)/.test(s), f); }); W.PRiSM_showView(3, 'compare'); app.flush(100); assert.strictEqual(tab(), 'Compare'); W.PRiSM_showView(3, 'plot'); app.flush(100); assert.strictEqual(tab(), 'Plot'); assert.strictEqual(W.PRiSM_currentStep(), 3);
      const head = () => app.findAll('#prism_rail_results th').map(txt).filter((t) => /^Model/.test(t))[0]; W.PRiSM_state.model = 'homogeneous'; W.PRiSM_state.activePeriod = null; W.PRiSM_setLastFit(app.toWin(Object.assign({}, FIT, { periodIndex: 1 }))); W.PRiSM_renderRail(app.$('prism_rail')); app.flush(100); assert.strictEqual(head(), 'Model');
      const n = (id) => { const c = app.findAll('#pgBody .prism-panel-n').filter((e) => e.closest('[data-panel="' + id + '"],#' + id + ',[id*="' + id + '"]'))[0]; return c ? txt(c) : null; }, cards = () => app.findAll('#pgBody .prism-panel-n').map(txt).join('|'); W.PRiSM_showView(1, 'gauges'); app.flush(200); assert.strictEqual(cards().replace(/\|/g, ''), '', 'empty lists carry no number');
      const rows = [0, 1, 2, 3, 4].map((t) => ({ t, whp_psig: 900, oil: { mode: 'rate', rate_stbd: 1200 }, gas: { mode: 'rate', rate_mscfd: 600 } })); rows[0].event = { type: 'open', text: '' }; rows.push({ t: 5, event: { type: 'close', text: '' }, whp_psig: 1500 }, { t: 6, whp_psig: 1700 }); const r = W.WTS_testlog.sendToPrism(null, app.toWin({ rows, fluid: 'oil' })); assert.ok(r.ok && r.added === 2); app.flush(300);
      assert.match(cards(), /2 events/); assert.ok(!/gauge/.test(cards()), cards()); assert.ok(/In PRiSM they stand in Data, Gauges &amp; events\./.test(src('49-calc-testlog.js'))); void n;
    },
  },
  {
    name: 'IB6 words: no text names a numbered tab of PRiSM, the old Tools drawer or a step number of Nodal Analysis; Take, Example, Build-up, Reset ESD, STB/d, one word each',
    wp: WP,
    run(app, assert) {
      const DIR = path.join(__dirname, '..'), files = fs.readdirSync(DIR).filter((f) => /^(0\d|1\d|2[01]|3[3-9]|5[1-4])-.*\.js$|^(40|49)-calc-(schem|testcost)/.test(f)), bad = [];      // the three modules and the cost card; the views for DFIT and the pages of the other lanes keep their words until their step
      files.forEach((f) => fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').forEach((l, i) => { const t = l.trim(); if (/^(\/\/|\*|\/\*)/.test(t) || /check\(|checks\.push|log\(/.test(l)) return; const s = l.replace(/(^|\s)\/\/[^'"`]*$/, ''); if (/\bon Tab [1-7]\b|\(Tab [1-7]\)|→ Tools|PRiSM Tools|Well Performance step|Import (it |the strings |)from Nodal|Import the strings/.test(s)) bad.push(f + ':' + (i + 1) + ' ' + t.slice(0, 120)); })); assert.deepStrictEqual(bad, []);
      // a pick on the semilog plot with typical values
      app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', record()); app.click('prism_data_parse'); app.flush(800); assert.ok(/Example/.test(txt(app.$('prism_data_demo')))); const P = app.win; F.go(app, 'wts'); app.flush(400);
      assert.strictEqual(app.$('wts_Qo').parentNode.querySelector('.wts-u,.wts-u0').textContent.trim().replace(/\s*▾$/, ''), 'STB/d'); const esd = () => app.find('#wtsl_tb [data-act="esd"]'); app.click(esd()); app.flush(50); app.click(app.find('#wts_live [data-act="confirm-yes"]')); app.flush(1500); assert.match(txt(app.find('#wtsl_tb [data-act^="esd"],#wtsl_tb [data-act="reset"]') || esd()), /Reset ESD|ESD/); assert.ok(app.findAll('#wtsl_tb button').some((x) => txt(x) === 'Reset ESD'), app.findAll('#wtsl_tb button').map(txt).join('|')); void P;
    },
  },
  {
    name: 'IB7 the file names of PRiSM: the whole model name and the day, no colon, no space, no cut word',
    wp: WP,
    async run(app, assert) {
      prism(app); const W = app.win; W.PRiSM_state.model = 'infiniteFrac'; W.PRiSM_setLastFit(app.toWin(Object.assign({}, FIT, { modelKey: 'infiniteFrac', phys: { k: 85, xf: 120, C: 0.0064, pi: 4350 } }))); app.flush(200);
      const p = W.PRiSM_exportWorkbook(app.toWin({ save: false, now: '2026-12-04T10:15:00Z' })); for (let i = 0; i < 40; i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } const r = await p; assert.ok(r.ok, JSON.stringify(r).slice(0, 200)); assert.match(r.filename, /^PRiSM_[A-Za-z0-9_-]*fracture[A-Za-z0-9_-]*_\d{4}-\d\d-\d\d\.xlsx$/); assert.ok(!/[: ]/.test(r.filename), r.filename);
    },
  },
  {
    name: 'IB8 schematic: a typed line that was never applied is said on the next page and stands in the line again on the way back, not in another well, not after it was applied or emptied',
    wp: WP,
    run(app, assert) {
      F.go(app, 'schematic'); const P = app.win.WTS_schem_page; P.load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(20); const line = () => app.el('wsb_cmd').value, type = (t) => { app.input(app.el('wsb_cmd'), t, { change: false }); app.flush(10); }, u = P.state().undo;
      type('packer at 6000 ft'); F.go(app, 'aga3'); assert.match(msg(app), /^Not set: “packer at 6000 ft”$/); F.go(app, 'orifice'); assert.ok(!app.find('.wts-msg'), 'said once'); F.go(app, 'schematic'); assert.strictEqual(line(), 'packer at 6000 ft'); assert.strictEqual(P.state().undo, u, 'nothing was applied');
      type(''); F.go(app, 'aga3'); assert.ok(!app.find('.wts-msg')); F.go(app, 'schematic'); assert.strictEqual(line(), '');
      type('nipple at 5000 ft'); const n = app.win.WTS_wells.create('B'); if (app.win.WTS_wells.active() !== n.id) app.win.WTS_wells.switchTo(n.id); app.flush(1500); F.go(app, 'schematic'); assert.strictEqual(line(), '', 'another well');
    },
  },
  {
    name: 'IB9 the simulator left at once, after 5 ms and after 40 ms: no error, and the page that follows is not touched by its late start',
    wp: WP,
    run(app, assert) {
      app.flush(5); [0, 5, 40].forEach((ms) => { app.hook.nav('wts'); if (ms) app.flush(ms); app.hook.nav('aga3'); app.flush(400); assert.ok(!app.$('wts_live')); assert.strictEqual(page(app), 'aga3'); }); assert.deepStrictEqual(app.consoleErrors(), []); const e = app.$('a_Ps'); app.input(e, '512'); app.flush(50); assert.strictEqual(e.value, '512'); quiet(app, assert);
      F.go(app, 'wts'); app.flush(300); assert.ok(app.find('#wtsl_tb button'), 'and it opens as before');
    },
  },
  {
    name: 'IB10 an input changed after a fit: the status line names the change, the model line and the findings lose their green; typed back, everything is as before',
    wp: WP,
    run(app, assert) {
      prism(app); const W = app.win; W.PRiSM_state.model = 'homogeneous'; W.PRiSM_setLastFit(app.toWin(J(FIT))); app.flush(200); const st = () => app.$('prism_regress_status'), rail = () => { W.PRiSM_renderRail(app.$('prism_rail')); app.flush(50); return txt(app.$('prism_rail_model')); }, set = (o) => { W.PRiSM_setWell(app.toWin(o), app.toWin({ source: 'user' })); app.flush(300); }; W.PRiSM_showView(4, 'fit'); app.flush(300);
      const ok = txt(st()); assert.match(ok, /^Fit converged/); assert.ok(st().classList.contains('prism-ok')); assert.match(rail(), /✓ converged/); set({ phi: 0.25 }); assert.strictEqual(txt(st()), 'Inputs changed since this fit: φ 0.19 to 0.25. Press Run fit.'); assert.ok(st().classList.contains('prism-warn')); assert.match(rail(), /inputs changed/); assert.ok(!/converged/.test(rail())); assert.ok(app.$('prism_regress_results').classList.contains('wts-old'));
      W.PRiSM_showView(4, 'interp'); app.flush(300); assert.ok(app.findAll('.prism-interp-tags').every((e) => e.classList.contains('wts-old'))); W.PRiSM_showView(4, 'fit'); app.flush(300); assert.match(txt(st()), /^Inputs changed since this fit/, 'also when the tab is opened again'); set({ phi: 0.19 }); assert.strictEqual(txt(st()), ok); assert.match(rail(), /✓ converged/); assert.ok(!app.$('prism_regress_results').classList.contains('wts-old'));
      assert.ok(!('staleVals' in J(W.PRiSM_state.lastFit)), 'nothing of it is stored');
    },
  },
  {
    name: 'IB11 the strip on a phone held sideways: with room all key cells stand; without it the button gives its words away, then the last cells go as a whole, and they come back with the room; the period reads #2 BU where #2 build-up has no room',
    wp: WP, opts: { viewport: { width: 844, height: 390 } },
    run(app, assert) {
      const fr = F.frame(app, { strip: [['fl_pwh', 'WHP', 50], ['fl_qg', 'Gas', 1], ['fl_qo', 'Oil', 50], ['fl_qw', 'Water', 10]] }), U = app.win.WTS_ui, el = fr.strip, S = U.strip(el, app.toWin({ keys: ['fl_pwh', 'fl_qg', 'fl_qo'] })); app.find('.main').setAttribute('data-h', 'min'); let room = 800;
      const def = (e, k, f) => Object.defineProperty(e, k, { configurable: true, get: f }), cells = Array.from(el.querySelectorAll('.fg-item')), btn = el.querySelector('.wts-strip-all'), shut = (c) => c.classList.contains('wts-pane-off'), stand = () => cells.filter((c) => c.classList.contains('is-key') && !shut(c)).length;
      // a cell: name 30, field what is left (at least 54), unit and gaps 46; the button 94 with its words, 54 without
      def(btn, 'offsetWidth', () => (/values/.test(btn.textContent) ? 94 : 54)); def(el, 'clientWidth', () => room); cells.forEach((c) => { const w = () => (shut(c) ? 0 : (room - btn.offsetWidth) / Math.max(1, stand())), l = c.querySelector('label'), i = c.querySelector('input'); def(c, 'offsetWidth', w); def(c, 'clientWidth', w); def(c, 'scrollWidth', w); def(i, 'offsetWidth', () => Math.max(54, w() - 76)); def(l, 'scrollWidth', () => 30); def(l, 'clientWidth', () => Math.max(0, Math.min(30, w() - 46 - i.offsetWidth))); });
      S.layout(); assert.strictEqual(stand(), 3); assert.strictEqual(btn.textContent, 'All 4 values ▾'); room = 460; S.layout(); assert.strictEqual(stand(), 3, 'the room of the button is enough'); assert.strictEqual(btn.textContent, 'All 4 ▾'); assert.strictEqual(btn.getAttribute('aria-label'), 'All 4 values');
      room = 340; S.layout(); assert.strictEqual(stand(), 2, 'one cell goes, none is cut'); assert.ok(shut(app.$('fl_qo').closest('.fg-item')), 'the last one'); room = 150; S.layout(); assert.strictEqual(stand(), 1, 'one always stands'); room = 800; S.layout(); assert.strictEqual(stand(), 3); assert.ok(!btn.hasAttribute('aria-label')); app.click(btn); assert.strictEqual(cells.filter((c) => !shut(c)).length, 4, 'all values');
      // PRiSM: the chosen period in a narrow cell; the option keeps its whole text for reports and the open list
      prism(app); app.win.PRiSM_state.activePeriod = 1; app.win.PRiSM_renderStrip(); app.flush(100); const sel = app.$('prism_strip_period'), o = () => sel.options[sel.selectedIndex]; assert.strictEqual(o().textContent, '#2 build-up'); assert.strictEqual(o().getAttribute('data-short'), '#2 BU'); let wide = 60;
      const f2 = sel.closest('.fg-item'), P = app.win.PRiSM_renderStrip(); def(f2, 'offsetWidth', () => wide + 16); def(sel, 'offsetWidth', () => wide); app.win.WTS_ui.layout(); assert.strictEqual(o().getAttribute('label'), '#2 BU'); wide = 400; app.win.WTS_ui.layout(); assert.ok(!o().hasAttribute('label'), 'the whole word with room'); assert.strictEqual(o().textContent, '#2 build-up'); void P;
    },
  },
  {
    name: 'IB12 the solid picture: no label lies under the buttons the page lays over it, nor under the line that names what stands outside; without boxes the page tells it nothing new',
    wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const B = require('./_simview-cad-box.js'), hits = (f, k) => f.px0 < k.x + k.w && f.px1 > k.x && f.py0 < k.y + k.h && f.py1 > k.y, keep = [{ x: 680, y: 176, w: 130, h: 36 }], s = await B.start(app, 'R01', { insets: app.toWin({ keep }) }, { size: [828, 243] }); s.run(30); const p = s.h.peek(), box = (f) => ({ px0: f.x0 !== undefined ? f.x0 : f.x, px1: f.x1 !== undefined ? f.x1 : f.x + f.w, py0: f.y0 !== undefined ? f.y0 : f.y, py1: f.y1 !== undefined ? f.y1 : f.y + f.h });
      const seen = Array.from(p.flags).filter((f) => !f.off && Number.isFinite(box(f).px0)); assert.ok(seen.length >= 4, seen.length + ' labels'); seen.forEach((f) => assert.ok(!hits(box(f), keep[0]), f.tag + ' under the buttons')); assert.ok(Array.from(p.keep).some((k) => k.x0 === 676 && k.y1 === 216), 'the box with 4 px around it'); s.h.dispose && s.h.dispose();
      const V = app.win.WTS_simView, src = fs.readFileSync(path.join(__dirname, '..', '49-calc-simview.js'), 'utf8'); assert.ok(V && /if \(i\.keep && i\.keep\.length\) p\.insets\.keep = i\.keep/.test(src));
    },
  },
  {
    name: 'IB13 the opened results of PRiSM on a phone held sideways: the sheet is no higher than the room between the box it sits in, or the bar that stays, and the lower edge of the window; it follows when the page moves',
    wp: WP, opts: { viewport: { width: 844, height: 390 } },
    run(app, assert) {
      prism(app); const g = app.$('pgBody'), wrap = app.$('prism_railwrap'), box = wrap.parentNode, rect = (t, b) => () => ({ left: 0, right: 844, width: 844, x: 0, top: t(), y: t(), bottom: b(), height: b() - t() }), HEAD = 37; let at = 150; assert.ok(app.$('prism_rail').classList.contains('prism-rail--sheet'));
      g.style.overflowY = 'auto'; g.style.paddingTop = '10px'; Object.defineProperty(g, 'clientHeight', { configurable: true, get: () => 346 }); app.findAll('#pgBody .wts-top, #pgBody .wts-bar').forEach((e) => Object.defineProperty(e, 'offsetHeight', { configurable: true, get: () => 54 })); g.getBoundingClientRect = rect(() => 44, () => 390); box.getBoundingClientRect = rect(() => at, () => at + 900);
      const list = () => app.$('prism_rail_body'), lay = () => { const h = parseFloat(list().style.maxHeight) || 200; list().getBoundingClientRect = rect(() => 390 - h, () => 390); wrap.getBoundingClientRect = rect(() => 390 - h - HEAD, () => 390); return h; };
      app.click('prism_rail_sheetbar'); lay(); app.fire('window', 'resize'); app.flush(50); assert.strictEqual(list().style.display, 'flex'); const h0 = lay(); assert.ok(at + HEAD + h0 <= 390 && h0 >= 180, 'ends in the window: ' + h0);
      at = -500; app.fire(g, 'scroll'); const h1 = lay(); assert.ok(h1 > h0 && 390 - h1 - HEAD >= 98, 'below the bar that stays: ' + h1); at = 150; app.fire(g, 'scroll'); assert.strictEqual(lay(), h0, 'back up');
    },
  },
];
