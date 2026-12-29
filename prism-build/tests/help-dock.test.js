// The help panel beside the page (release 6.3, docs/UI-PLAN.md 3.13, 6.1, 6.5; 49-calc-help-dock.js, 49-calc-help.js topics).
//
//   HD1  every page opens the panel at a topic or guide of its own; every key of the tables in the file exists
//   HD2  resolve(): dialog, field, tab, module, page, in this order; a key without a topic goes one level up; data-help in the page wins
//   HD3  it follows: page change, tab, field; a topic the user opened himself stays until the page, tab or field changes; Help page closes it
//   HD4  keys and focus: F1, F1, Esc; keys pressed in the panel do not reach the page
//   HD5  the example: loaded through the page, the values of before come back exactly, Field units and Metric
//   HD11-HD13  the values an example replaced: per well and page, put back when the page or the well is left, after a stop, in another unit system; no trace
//   HD14 one level up or a link, then another step, tab or field; ▶ Analyse; the circulation card; steps of Well Performance
//   HD15 F1 over the well menu; a sheet over a drawer or dialog in a window without room; the button one level up keeps its arrow
//   HD16 Dual Choke: what the help says about the other choke is what the page works out
//   HD6  outside of everything that leaves the page: report model, autosave, snapshot, project keys, timers
//   HD7  search and links in the panel; the name of a field shows it on the page
//   HD8  the short rows of a topic; two guides with topics for one route are refused; a topic guide replaces an old one
//   HD9  phone: a sheet, the page can be scrolled past it; narrow page column: one column of boxes
//   HD10 the texts name the new places: no File →, no Std, no 1,5 button, no export row
'use strict';
const WP = 'HELP';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const J = (x) => JSON.parse(JSON.stringify(x));

module.exports = [
  { name: 'HD1 every page opens the panel at a topic or guide of its own, with the quick start first', wp: WP, timeoutMs: 300000, run(app, assert) {
    const H = app.win.WTS_help, D = H.dock, bad = [];
    const routes = Array.from(new Set(app.findAll('#sidebar .nav-btn[data-p]').map((b) => b.getAttribute('data-p')))).filter((r) => !/^(account|admin|help)$/.test(r));
    assert.ok(routes.length >= 69, routes.length + ' pages');
    routes.forEach((r) => {
      app.hook.nav(r); app.flush(20);
      H.openCurrent();
      const k = String(D.topic()), c = D.isOpen() ? D.secs(k) : null;
      if (!D.isOpen() || (r === 'home' ? k !== 'start:dashboard' : k.split(':')[0] !== r)) bad.push(r + ' → ' + k);
      else if (!c.length || c[0].id !== 'quick') bad.push(r + ': no quick start on top (' + c.map((s) => s.id) + ')');
      D.close();
    });
    assert.deepStrictEqual(bad, []);
  } },
  { name: 'HD1b the tables of the panel name parts that exist, and the start topics the header needs exist', wp: WP, run(app, assert) {
    const H = app.win.WTS_help, C = H.load(), fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '..', '49-calc-help-dock.js'), 'utf8');
    const has = (r, id) => { const g = C.guides[r]; return r === 'start' ? C.start.some((s) => s.id === id) : !!g && (g.topics ? !!H.topicOfKey(g, id) : (g.parts || []).some((p) => p.id === id)); };
    const bad = [], grab = (name) => { const a = src.indexOf('var ' + name + ' = '), b = a + src.slice(a).search(/;[ ]*(\/\/[^\n]*)?\n/); return (0, eval)('(' + src.slice(a + ('var ' + name + ' = ').length, b).replace(/\/\/[^\n]*/g, '') + ')'); };
    grab('OVER').forEach((o) => { const k = o[1].split('~')[0].split(':'); if (k[1] && !has(k[0], k[1])) bad.push(o[1]); else if (k[0] && !k[1] && !C.guides[k[0]]) bad.push(o[1]); });
    const N = grab('BYNAME'), W = grab('WHERE');
    Object.keys(N).forEach((r) => N[r].forEach((x) => { if (!has(r, x[1])) bad.push(r + ':' + x[1]); }));
    Object.keys(W).forEach((r) => W[r].forEach((x) => { if (!has(r, x[1])) bad.push(r + ':' + x[1]); }));
    ['step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'tools', 'dfit', 'dfit-closure', 'dfit-aca', 'dfit-report'].forEach((x) => { if (!has('prism', x)) bad.push('prism:' + x); });
    assert.deepStrictEqual(bad, []);
    assert.deepStrictEqual(J(C.start.map((s) => s.id).slice(0, 9)), ['quick', 'screen', 'dashboard', 'units', 'wells', 'saving', 'reports', 'search', 'settings']);
    ['open', 'jobs', 'keyboard', 'trouble'].forEach((x) => assert.ok(has('start', x), x + ' kept'));
    assert.strictEqual(H.startId('first'), 'quick', 'the old name still leads there');
  } },
  { name: 'HD2 resolve(): the tab, the field, data-help of the page and a dialog, each before the next wider one', wp: WP, run(app, assert) {
    const H = app.win.WTS_help, D = app.win.document;
    app.hook.nav('schematic'); app.flush(300);
    assert.strictEqual(H.resolve().key, 'schematic:quick', 'an empty well: the first steps'); app.click('wsb_vt_sheet'); assert.strictEqual(H.resolve().key, 'schematic:sheet');
    app.hook.nav('prism'); app.flush(300);
    app.win.PRiSM_gotoStep(2); assert.strictEqual(H.resolve().key, 'prism:periods');      // 6.4: the views carry the key of their topic
    const m0 = app.win.PRiSM.mode; app.win.PRiSM.mode = 'dfit'; app.win.PRiSM_gotoStep(2); assert.strictEqual(H.resolve().key, 'prism:dfit-isip', 'DFIT ② is not step ② of the pressure test'); app.win.PRiSM_gotoStep(1); assert.strictEqual(H.resolve().key, 'prism:dfit-data'); app.win.PRiSM_gotoStep(3); assert.strictEqual(H.resolve().key, 'prism:dfit-closure'); app.win.PRiSM.mode = m0;
    app.hook.nav('bottomsup'); app.flush(50);
    assert.strictEqual(H.resolve().key, 'bottomsup:quick');      // 6.6: one topic per tab
    const F6 = app.win.WTS_pageKit.get('bottomsup'), f = app.el('circ_on');      // 6.6: tabs of the page name the topics
    app.el('bu_q').closest('.card').setAttribute('data-help', 'nothing-of-that-name'); F6.tab('circ'); app.flush(50);
    app.click(f); const r = H.resolve();
    assert.strictEqual(r.key, 'bottomsup:circ', 'the pane of the field'); assert.strictEqual(r.field, 'circ_on');
    F6.tab('quick'); app.click('bu_q'); assert.strictEqual(H.resolve().key, 'bottomsup:quick', 'a key without a topic: one level up, never an empty panel');
    const dl = D.createElement('div'); dl.setAttribute('role', 'dialog'); dl.setAttribute('data-help', 'start:reports'); D.body.appendChild(dl);
    assert.strictEqual(H.resolve().key, 'start:reports', 'a dialog on top wins'); dl.remove();
    app.click('wtsSetBtn'); app.flush(50); assert.strictEqual(H.resolve().key, 'start:settings');
  } },
  { name: 'HD3 the open panel follows page, tab and field; a topic opened by hand stays until he goes to another tab, field or page', wp: WP, run(app, assert) {
    const H = app.win.WTS_help, D = H.dock, dock = () => app.el('help_dock');
    app.hook.nav('aga3'); H.openCurrent(); assert.strictEqual(D.topic(), 'aga3');
    app.click('a_dP'); app.flush(30);
    const lit = dock().querySelector('.is-lit'); assert.ok(lit && lit.getAttribute('data-help-f') === 'a_dP', 'the line of the field is lit');
    app.hook.nav('schematic'); app.flush(400); assert.strictEqual(D.topic(), 'schematic:quick');
    app.click('wsb_vt_tally'); app.flush(50); assert.strictEqual(D.topic(), 'schematic:tally');
    D.open('start:units'); app.click('wsb_vt_tally'); app.flush(50); assert.strictEqual(D.topic(), 'start:units', 'opened by hand: it stays while he is in the same place');
    H.openCurrent(); assert.strictEqual(D.topic(), 'schematic:tally', '? leads back to what is open'); assert.ok(D.isOpen());
    D.open('start:units'); app.click('wsb_vt_sheet'); app.flush(50); assert.strictEqual(D.topic(), 'schematic:sheet', 'another tab: the help of that tab');
    D.open('start:units'); app.hook.nav('sep'); app.flush(50); assert.strictEqual(D.topic(), 'sep');
    app.hook.nav('help'); app.flush(50); assert.ok(!D.isOpen(), 'the Help page has the text itself');
    assert.strictEqual(D.open(null), true); D.close();
  } },
  { name: 'HD4 F1 opens with the focus on the title, F1 again and Esc close and give it back; keys stay in the panel', wp: WP, run(app, assert) {
    const H = app.win.WTS_help, D = H.dock, doc = app.win.document; let seen = 0;
    app.hook.nav('sep'); app.el('sp_q').focus(); app.key('sp_q', 'F1');
    assert.ok(D.isOpen()); assert.strictEqual(doc.activeElement.id, 'help_dock_t'); assert.strictEqual(app.el('pgHelpBtn').getAttribute('aria-expanded'), 'true');
    doc.addEventListener('keydown', () => { seen++; });
    app.key('help_dock_t', ' '); assert.strictEqual(seen, 0, 'Space does not start or pause a model behind the panel');
    app.key('help_dock_t', 'Escape'); assert.ok(!D.isOpen()); assert.strictEqual(doc.activeElement.id, 'sp_q', 'focus back in the field');
    app.key('sp_q', 'F1'); app.key('sp_q', 'F1'); assert.ok(!D.isOpen(), 'F1 again closes'); assert.strictEqual(app.hook.page(), 'sep');
  } },
  { name: 'HD5 Load this example / Put my values back: the page works it out, the old values come back exactly, in both unit systems', wp: WP, run(app, assert) {
    const W = app.win, D = W.WTS_help.dock, b = () => app.find('#help_dock [data-help-ex]');
    ['imperial', 'metric'].forEach((sys) => {
      W.WTS_units.setSystem(sys); app.hook.nav('home'); app.hook.nav('oilgas'); app.flush(100);
      app.input('og_sp', sys === 'metric' ? '2511.3' : '364.27'); app.change('og_sp'); app.input('og_m1', '1003.777'); app.change('og_m1'); app.flush(50);
      const ids = ['og_int', 'og_m0', 'og_m1', 'og_sp', 'og_dp', 'og_gt', 'og_plate'], was = J(ids.map((i) => app.el(i).value)); app.click(app.find('#pgBody .btn-primary')); const res = txt(app.el('og_res'));
      D.open(null); assert.strictEqual(txt(b()), 'Load this example');
      app.click(b()); app.flush(50);
      assert.ok(Math.abs(W.WTS_state.oilgas.oil_stbd - 97.72) < 0.05 && Math.abs(W.WTS_state.oilgas.gas_mscfd - 3792.55) < 1, sys + ': the printed result, ' + JSON.stringify(W.WTS_state.oilgas));
      assert.strictEqual(txt(b()), 'Put my values back');
      app.click(b()); app.flush(50);
      assert.deepStrictEqual(J(ids.map((i) => app.el(i).value)), was, sys); assert.strictEqual(txt(app.el('og_res')), res, sys + ': and their result'); D.close();
    });
    W.WTS_units.setSystem('imperial');
  } },
  { name: 'HD5b every example that can be loaded gives its printed result through the page', wp: WP, timeoutMs: 120000, run(app, assert) {
    const W = app.win, H = W.WTS_help, C = H.load(), lib = require('./help-content.test.js').lib, out = []; let n = 0;
    Object.keys(C.guides).filter((r) => C.guides[r].topics).forEach((r) => C.guides[r].topics.forEach((t) => {
      if (!t.example || !t.example.set) return; n++;
      app.hook.nav('home'); app.storage.removeItem('wts_page_' + r); app.hook.nav(r); app.flush(100);
      H.dock.open(r + ':' + t.id); app.click(app.find('#help_dock [data-help-ex]')); app.flush(100);      // 6.6: the button opens a tab whose fields are not drawn yet (PRV)
      Object.keys(t.example.set).forEach((id) => { if (!app.el(id)) out.push(r + ': no field ' + id); });
      const k = t.example.check, page = txt(app.el('pgBody'));
      (k.expectText || []).forEach((x) => { if (page.indexOf(x) < 0) out.push(r + ': page does not show ' + x); });
      Object.keys(k.expectState || {}).forEach((p) => { const v = p.split('.').reduce((a, y) => a && a[y], W.WTS_state), e = k.expectState[p]; if (typeof e === 'number' ? Math.abs(v / e - 1) > 0.002 : v !== e) out.push(r + ': ' + p + ' ' + v); });
      if (r === 'aga3' && Math.abs(W.WTS_state.aga3.gas_mscfd - 4122.54) > 0.1) out.push('aga3 ' + W.WTS_state.aga3.gas_mscfd);
      H.dock.close();
    }));
    assert.ok(n >= 9, n + ' examples'); assert.deepStrictEqual(out, []); assert.ok(lib);
  } },
  { name: 'HD6 the panel is outside of reports, autosave, snapshots and project files; no timer stays', wp: WP, run(app, assert) {
    const W = app.win, D = W.WTS_help.dock;
    app.hook.nav('aga3'); app.click(app.find('#pgBody .btn-primary')); app.flush(500);
    const a = J(W.collectPageReport(app.el('pgBody'), { charts: false })), snaps = () => JSON.stringify(JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}'), (k, v) => (k === 'ts' || k === 'at' ? undefined : v)), snap = snaps();
    W.WTS_help.openCurrent(); app.flush(500);
    assert.deepStrictEqual(J(W.collectPageReport(app.el('pgBody'), { charts: false })), a);
    const d = app.el('help_dock'); assert.ok(!app.el('pgBody').contains(d) && d.classList.contains('rp-skip') && d.hasAttribute('data-rp-nosnap') && d.hasAttribute('data-no-persist'));
    app.click(app.find('#help_dock [data-dock=search]')); app.input(app.find('#help_dock [data-r=q]'), 'beta'); app.flush(1500);
    assert.strictEqual(snaps(), snap, 'typing in the panel is no work on the page');
    assert.ok(!Object.keys(app.storage).some((k) => /^(wts_|h2oil_)/.test(k) && /help/.test(k)));
    D.close(); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, JSON.stringify(app.timers()).slice(0, 200));
    assert.strictEqual(app.findAll('#help_dock').length, 1, 'made once');
  } },
  { name: 'HD7 search in the panel, links, one level up, and a field name that shows the field', wp: WP, run(app, assert) {
    const W = app.win, H = W.WTS_help, D = H.dock;
    app.hook.nav('sep'); H.openCurrent(); app.click(app.find('#help_dock [data-dock=search]'));
    app.input(app.find('#help_dock [data-r=q]'), 'collapse rating needed');
    const hits = app.findAll('#help_dock [data-dock=hit]'); assert.ok(/Well Integrity/.test(txt(hits[0])), 'the words of a verdict find its page: ' + txt(hits[0]));
    app.click(hits[0]); assert.strictEqual(D.topic(), 'integrity:pipe'); assert.strictEqual(app.hook.page(), 'sep', 'the page stays');
    assert.ok(app.find('#help_dock [data-help-open=integrity]'), 'and offers to open that page');
    assert.strictEqual(H.search('hide the menu')[0].id, 'screen'); assert.ok(H.search('another unit').slice(0, 2).some((r) => r.id === 'units')); assert.strictEqual(H.search('save file')[0].id, 'saving'); assert.strictEqual(H.search('how do I save')[0].id, 'saving'); assert.ok(H.search('Where can I change the units?').length > 0);
    D.open('wellperf:pvt'); app.click(app.find('#help_dock [data-dock=up]')); assert.strictEqual(D.topic(), 'wellperf:fluid');
    D.open('task:daily'); assert.ok(/daily/i.test(txt(app.el('help_dock_t'))));
    app.hook.nav('aga3'); app.flush(50); app.click(app.find('#help_dock [data-help-field=a_SG]')); assert.ok(app.el('a_SG').classList.contains('wts-ring'), 'the field is ringed');
    const link = app.find('#help_dock [data-help-go=orifice]'); app.click(link); assert.strictEqual(D.topic(), 'orifice');
  } },
  { name: 'HD8 short rows; a guide with topics replaces the old one, a second one is refused', wp: WP, opts: { sourceOverrides: {
    '48-calc-help-zz1.js': "(function(){var G=window;G.WTS_helpContent=G.WTS_helpContent||{factories:[]};G.WTS_helpContent.factories.push({group:'zz0',routes:['zzpage'],build:function(){return {guides:{zzpage:{route:'zzpage',units:'dual',purpose:'Old',what:['Old']}}};}});G.WTS_helpContent.factories.push({group:'t-zz1',routes:['zzpage'],build:function(){return {guides:{zzpage:{route:'zzpage',units:'dual',purpose:'P',topics:[{id:'a',title:'A',alias:['old'],quick:['One **x**','Two','Three'],inputs:['Rating~tk_r~p~100~What.','Plain~~~~T'],outputs:['R~M'],verdicts:['⚠~words~Do'],problems:['Q~A'],limits:'one'}]}}};}});})();\n",
    '48-calc-help-zz2.js': "(function(){var G=window;G.WTS_helpContent.factories.push({group:'t-zz2',routes:['zzpage'],build:function(){return {guides:{zzpage:{topics:[]}}};}});})();\n" } },
  run(app, assert) {
    const H = app.win.WTS_help, C = H.load(), t = J(C.guides.zzpage.topics[0]);
    assert.strictEqual(C.guides.zzpage.purpose, 'P');      // a page of its own: every real page has topics sooner or later
    assert.deepStrictEqual(t.inputs, [{ label: 'Rating', id: 'tk_r', cat: 'pressureG', def: '{{100|pressureG}}', text: 'What.' }, { label: 'Plain', text: 'T' }]);
    assert.deepStrictEqual([t.outputs, t.verdicts, t.problems, t.limits], [[{ label: 'R', text: 'M' }], [{ mark: '⚠', match: 'words', text: 'Do' }], [{ q: 'Q', a: 'A' }], ['one']]);
    assert.ok(H.loadErrors.some((x) => /duplicate guide "zzpage" \(t-zz1, t-zz2\)/.test(x)), H.loadErrors.join('; '));
    assert.strictEqual(H.topicOfKey(C.guides.zzpage, 'old').id, 'a'); assert.strictEqual(H.secId(C.guides.zzpage, 'inputs'), 'fields');
    const h = H.renderGuide('zzpage'); assert.ok(h.indexOf('Quick start') < h.indexOf('Fields') && h.indexOf('Fields') < h.indexOf('Results and marks') && /id="help-zzpage-quick"/.test(h), h.slice(0, 300));
    assert.ok(/100 psig/.test(H.renderBook('card:zzpage', {})) && !/Problems/.test(H.renderBook('card:zzpage', {})), 'the card on paper: quick start, fields, marks');
  } },
  { name: 'HD9 phone: a sheet with a button for the full height, the page scrolls past it; beside the page a narrow column goes to one column', wp: WP, opts: { viewport: { width: 390, height: 844 } }, run(app, assert) {
    const W = app.win, D = W.WTS_help.dock; app.hook.nav('aga3'); W.WTS_help.openCurrent(); const d = app.el('help_dock');
    assert.ok(d.classList.contains('is-sheet')); const b = app.find('#help_dock [data-dock=full]'); assert.strictEqual(b.getAttribute('aria-expanded'), 'false'); app.click(b); assert.ok(d.classList.contains('is-full') && b.getAttribute('aria-expanded') === 'true');
    assert.ok(app.el('pgBody').style.paddingBottom !== '', 'room under the page'); D.close(); assert.strictEqual(app.el('pgBody').style.paddingBottom, '');
    W.innerWidth = 820; W.WTS_help.openCurrent(); assert.ok(!d.classList.contains('is-sheet') && app.find('.main').classList.contains('is-helped')); D.close(); assert.ok(!app.find('.main').classList.contains('is-helped'));
  } },
  { name: 'HD11 two wells: Put my values back never touches the other well, and the first well has its own values again', wp: WP, run(app, assert) {
    const W = app.win, D = W.WTS_help.dock, ids = ['sp_cap', 'sp_lvl', 'sp_q'], vals = () => J(ids.map((i) => app.el(i).value)), set = (l) => { l.forEach((v, i) => { app.input(ids[i], v); app.change(ids[i]); }); app.click(app.find('#pgBody .btn-primary')); app.flush(1500); }, b = () => app.find('#help_dock [data-help-ex]');
    app.hook.nav('sep'); set(['40', '35', '9000']); const a = W.WTS_wells.active();
    const nw = W.WTS_wells.create('Well B'); assert.ok(nw.ok); app.flush(50); set(['100', '20', '1234']);
    W.WTS_wells.switchTo(a); app.flush(50); assert.deepStrictEqual(vals(), ['40', '35', '9000']);
    D.open(null); app.click(b()); app.flush(1500); assert.deepStrictEqual(vals(), ['17.4', '50', '6600']);
    W.WTS_wells.switchTo(nw.id); app.flush(1500);
    assert.deepStrictEqual(vals(), ['100', '20', '1234']); assert.strictEqual(txt(b()), 'Load this example', 'the button belongs to this well');
    app.click(b()); app.flush(100); assert.strictEqual(txt(b()), 'Put my values back'); app.click(b()); app.flush(100); assert.deepStrictEqual(vals(), ['100', '20', '1234']);
    W.WTS_wells.switchTo(a); app.flush(1500); assert.deepStrictEqual(vals(), ['40', '35', '9000'], 'the first well'); assert.strictEqual(txt(b()), 'Load this example');
    const sn = JSON.parse(app.storage.getItem('wts_report_snapshots')).sep; assert.ok(/9,?000/.test(JSON.stringify(sn.inputs)) && !/6,?600/.test(JSON.stringify(sn)), 'and its Quick Report: ' + JSON.stringify(sn.inputs));
    app.click(b()); app.flush(50); app.input('sp_q', '7000'); app.change('sp_q'); W.WTS_wells.switchTo(nw.id); app.flush(50); W.WTS_wells.switchTo(a); app.flush(50);
    assert.deepStrictEqual(vals(), ['17.4', '50', '7000'], 'an example he worked on is his work: it stays'); assert.strictEqual(txt(b()), 'Put my values back'); assert.ok(/You changed the example/.test(txt(app.find('#help_dock .hd-ex'))));
    app.click(b()); app.flush(50); assert.deepStrictEqual(vals(), ['40', '35', '9000']); D.close();
  } },
  { name: 'HD12 the page left with the example on it: the values of before are there again, also after a reload, a stop and in the other unit system', wp: WP, run(app, assert, ctx) {
    const W = app.win, ids = ['sp_cap', 'sp_lvl', 'sp_q'], vals = (x) => J(ids.map((i) => (x || app).el(i).value)), b = (x) => (x || app).find('#help_dock [data-help-ex]');
    app.hook.nav('sep'); ['40', '35', '9000'].forEach((v, i) => { app.input(ids[i], v); app.change(ids[i]); }); app.click(app.find('#pgBody .btn-primary')); app.flush(1500);
    W.WTS_help.openCurrent(); app.click(b()); app.flush(1500); assert.ok(/Until then Save and reports take the example/.test(txt(app.find('#help_dock .hd-ex'))));
    app.hook.nav('seprate'); app.flush(50); app.hook.nav('sep'); app.flush(50); assert.deepStrictEqual(vals(), ['40', '35', '9000']); assert.strictEqual(txt(b()), 'Load this example');
    app.click(b()); app.flush(50); W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(txt(b()), 'Put my values back', 'another unit system: it is still the example');
    app.click(b()); app.flush(50); W.WTS_units.setSystem('imperial'); app.flush(50); assert.deepStrictEqual(ids.map((i) => +(+app.el(i).value).toFixed(6)), [40, 35, 9000]);
    app.click(b()); app.flush(1500);                 // stopped here: nothing was said to the page
    const x = ctx.loadApp ? ctx.loadApp({ storage: app.storage }) : null; if (!x) return; x.hook.nav('sep'); x.flush(100); assert.deepStrictEqual(vals(x).map(Number), [40, 35, 9000], 'after a stop');
  } },
  { name: 'HD13 an example leaves no trace: Quick Report, results and stored page are those of before', wp: WP, run(app, assert) {
    const W = app.win, S = () => W.WTS_state || {}, snaps = () => JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}'); app.hook.nav('home'); app.flush(50);
    const st = J(S().oilgas || null); app.hook.nav('oilgas'); app.flush(1500); const had = !!snaps().oilgas, now = J(S().oilgas || null);
    W.WTS_help.openCurrent(); app.click(app.find('#help_dock [data-help-ex]')); app.flush(1500); assert.ok(snaps().oilgas && S().oilgas, 'the example is captured while it stands');
    app.hook.nav('home'); app.flush(1500); assert.strictEqual(!!snaps().oilgas, had, 'no result of the page in the Quick Report'); assert.deepStrictEqual(J(S().oilgas || null), now); assert.ok(st === null || had !== undefined);
    assert.ok(!Object.keys(JSON.parse(app.storage.getItem('wtspref_help_ex') || '{}')).length);
    W.WTS_help.dock.close(); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
  } },
  { name: 'HD14 after one level up or a link the panel follows the next step, tab or field; steps the page changes itself; the circulation card', wp: WP, run(app, assert) {
    const W = app.win, H = W.WTS_help, D = H.dock, up = () => app.click(app.find('#help_dock [data-dock=up]'));
    app.hook.nav('prism'); app.flush(300); H.openCurrent(); assert.strictEqual(D.topic(), 'prism:load');
    [2, 3, 4, 5].forEach((n) => { W.PRiSM_gotoStep(n); app.flush(50); assert.strictEqual(D.topic(), 'prism:' + ['periods', 'plot', 'fit', 'report'][n - 2], 'a step the page opens itself'); });
    up(); assert.strictEqual(D.topic(), 'prism:load'); app.flush(50); assert.strictEqual(D.topic(), 'prism:load', 'stays while nothing moves'); app.click('prism_step_btn_3'); app.flush(50); assert.strictEqual(D.topic(), 'prism:plot');
    app.hook.nav('wellperf'); app.flush(300); app.click(app.find('#wp_steps [data-step="4"]')); app.flush(100); H.openCurrent(); if (!D.isOpen()) H.openCurrent();
    const at4 = D.topic(); assert.strictEqual(at4, 'wellperf:gaslift'); up(); assert.strictEqual(D.topic(), 'wellperf:fluid'); app.click(app.find('#wp_steps [data-step="6"]')); app.flush(100); assert.strictEqual(D.topic(), 'wellperf:match');
    app.click(app.find('#wp_steps [data-step="1"]')); app.flush(100); assert.strictEqual(D.topic(), 'wellperf:fluid', 'the first tab'); assert.strictEqual(D.secs('wellperf')[0].id, 'quick'); assert.strictEqual(D.secs('wellperf:pvt')[0].id, 'quick');
    app.hook.nav('bottomsup'); app.flush(100); assert.strictEqual(D.topic(), 'bottomsup:quick');
    const F6 = app.win.WTS_pageKit.get('bottomsup'); F6.tab('circ'); app.flush(50);      // 6.6: the card stands on two tabs of the page
    app.click('circ_on'); app.flush(50); assert.strictEqual(D.topic(), 'bottomsup:circ'); app.click('circ_rho'); app.flush(50);
    const lit = app.findAll('#help_dock .is-lit'); assert.ok(lit.length === 1 && lit[0].getAttribute('data-help-f') === 'circ_rho', lit.length + ' lit');
    F6.tab('trip'); app.flush(50); assert.strictEqual(D.topic(), 'bottomsup:trip');
    F6.tab('quick'); app.click('bu_vol'); app.flush(50); assert.strictEqual(D.topic(), 'bottomsup:quick'); app.click(app.find('#help_dock [data-help-go=casing]')); assert.strictEqual(D.topic(), 'casing'); app.flush(50); assert.strictEqual(D.topic(), 'casing');
    app.click('bu_q'); app.flush(50); assert.strictEqual(D.topic(), 'bottomsup:quick', 'a press in a field of the page');
  } },
  { name: 'HD15 F1 over the well menu; from the bottom where no room is beside a drawer or a dialog; the button one level up keeps its arrow', wp: WP, opts: { viewport: { width: 820, height: 1180 } }, run(app, assert) {
    const W = app.win, H = W.WTS_help, D = H.dock, d = () => app.el('help_dock');
    app.hook.nav('aga3'); app.click('wts_well_menu_btn'); app.key('wts_well_menu_btn', 'F1'); assert.strictEqual(D.topic(), 'start:wells'); D.close();
    app.click('wtsSetBtn'); app.flush(50); H.openCurrent(); assert.strictEqual(D.topic(), 'start:settings'); assert.ok(d().classList.contains('is-sheet') && d().classList.contains('is-over'));
    app.click(app.find('#help_dock [data-dock=full]')); assert.ok(d().classList.contains('is-full') && d().classList.contains('is-over'), 'and stays over the dialog at full height'); D.close();
    W.innerWidth = 1440; H.openCurrent(); assert.ok(!d().classList.contains('is-sheet')); D.close();
    const up = app.find('#help_dock [data-dock=up] span'); assert.ok(up && /^← /.test(txt(up)));
  } },
  { name: 'HD16 Dual Choke: the figures of the help are those of the page', wp: WP, run(app, assert) {
    app.hook.nav('choke'); const q = (s) => { app.input('c_s1', String(s)); app.change('c_s1'); app.click(app.find('#pgBody .btn-primary')); const t = txt(app.el('c_res')); return [+/Gas Rate\s*([\d,.]+)/.exec(t)[1].replace(/,/g, ''), /Controlling Choke\s*(Choke \d)/.exec(t)[1]]; };
    const a = q(32)[0]; assert.strictEqual(Math.round((q(40)[0] / a - 1) * 100), 4); assert.strictEqual(Math.round((q(28)[0] / a - 1) * 100), -5); const c = q(22); assert.strictEqual(Math.round((c[0] / a - 1) * 100), -20); assert.strictEqual(c[1], 'Choke 2', 'the smaller one does not control by that');
  } },
  { name: 'HD10 no help text names a button that is gone; Save, units and exports are named where they stand now', wp: WP, run(app, assert) {
    const C = app.win.WTS_help.load(), bad = [], walk = (v, at) => { if (typeof v === 'string') { if (/File →|\bStd\b|[Ee]xport bar\b|[Ee]xport button|\*\*1,5\*\*|header Well menu|⋯ Tools|\bImperial\b/.test(v)) bad.push(at + ': ' + v.slice(0, 90)); } else if (v && typeof v === 'object') Object.keys(v).forEach((k) => { if (!/keywords|check|shots|std|_group/.test(k)) walk(v[k], at + '.' + k); }); };
    walk({ guides: C.guides, start: C.start, tasks: C.tasks, faq: C.faq, glossary: C.glossary, course: C.course, scenarios: C.scenarios }, 'help');
    assert.deepStrictEqual(bad, []);
  } },
];
