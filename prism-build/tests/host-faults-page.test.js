// Fault-fix release, lane H: scroll position, header exports of a page, Pipe Sizing velocities, unit letters in labels, typed units in Unit Conversions.
//   HP1  another page opens at its top (6.1.1: 1,500 px down when the last page was there); the same page drawn again keeps its place, also when a page scrolls itself
//   HP2  PDF, PNG, CSV, JSON and Copy results call window.WTS_pageExport[route][kind] when it is there, else the export of the page as before
//   HP3  Pipe Sizing: ft/s in Imperial, m/s in Metric (guide, erosional velocity, band, table, report); same pipe recommended; switching units redraws them
//   HP4  labels in capitals keep the letters of µm and mPa·s; the text of the label (report, CSV) is the same as before
//   HP5  Unit Conversions: "150 bar", "42/64 in", "35 API", "10 ppg", "150 barg" typed in From set the number and the From unit, of any quantity of the page
'use strict';

const WP = 'V62FH';
const go = (app, r) => { app.hook.nav(r); app.flush(300); };
const rv = (app, box, label) => { const r = app.findAll('#' + box + ' .rrow').find((x) => x.querySelector('.rl').textContent.indexOf(label) === 0); return r ? r.querySelector('.rv').textContent : null; };

module.exports = [
  {
    name: 'HP1 another page opens at its top; the same page drawn again (1,5 button, project, unit system) stays where it was, unless it scrolled itself',
    wp: WP,
    run(app, assert) {
      app.flush(5); const w = app.win, b = app.el('pgBody'); let top = 0, kids = null;
      // a scroller that behaves like a browser's: emptied, it is at the top
      Object.defineProperty(b, 'scrollTop', { configurable: true, get: () => (b.firstChild ? top : (top = 0)), set: (v) => { top = b.firstChild ? Math.max(0, v) : 0; } });
      go(app, 'casing'); b.scrollTop = 1500; go(app, 'tank'); assert.strictEqual(b.scrollTop, 0, 'Casing at 1500 → Tank at the top');
      b.scrollTop = 640; w.WTS_rerender(); app.flush(50); assert.strictEqual(b.scrollTop, 640, 'drawn again: same place');
      w.WTS_a11y.decimalComma(true); app.flush(50); assert.strictEqual(b.scrollTop, 640, '1,5'); w.WTS_a11y.decimalComma(false); app.flush(50); assert.strictEqual(b.scrollTop, 640);
      w.WTS_units.setSystem('metric'); app.flush(500); assert.strictEqual(b.scrollTop, 640, 'Metric'); w.WTS_units.setSystem('imperial'); app.flush(500);
      go(app, 'casing'); assert.strictEqual(b.scrollTop, 0); go(app, 'tank'); assert.strictEqual(b.scrollTop, 0, 'back again: the top');
      // a page that goes to a part of itself while it draws
      w.WTS_calcRegistry.zzscroll = { key: 'zzscroll', title: 'Scroll', sub: '', group: 'Fluids & Utilities', icon: '&#9733;', render: (x) => { x.innerHTML = '<div id="zz1">a</div><div id="zz2">b</div>'; x.scrollTop = 333; } };
      go(app, 'zzscroll'); assert.strictEqual(b.scrollTop, 333, 'first time'); b.scrollTop = 900; w.WTS_rerender(); assert.strictEqual(b.scrollTop, 333, 'and again: its own place wins');
      delete w.WTS_calcRegistry.zzscroll; void kids;
    },
  },
  {
    name: 'HP2 header exports: a page with its own (stand-in) exports gets the call for each kind it brings; the others, and every other page, are made as before',
    wp: WP,
    async run(app, assert) {
      app.flush(5); const w = app.win, calls = []; go(app, 'tank'); app.click(app.find('#pgBody button[onclick^="calc"]'));
      w.WTS_pageExport = { tank: { pdf: () => { calls.push('pdf'); return 'P'; }, csv: () => { calls.push('csv'); return 'C'; }, copy: async () => { calls.push('copy'); return true; }, json: 'not a function' }, constructor: { pdf: () => calls.push('wrong') } };
      let shown = 0; w.__reportOverride = () => { shown++; };
      const btn = (f) => app.find('#exportBtns [onclick="' + f + '()"], [onclick="' + f + '()"]');
      app.click(btn('exportPagePDF')); app.click(btn('exportPageCSV')); app.click(btn('copyPageResults')); await app.flushAsync(50);
      assert.deepStrictEqual(calls, ['pdf', 'csv', 'copy']); assert.strictEqual(shown, 0, 'the generic PDF is not made as well');
      const n = app.downloads.length; app.click(btn('exportPageJSON')); await app.flushAsync(50); assert.strictEqual(app.downloads.length, n + 1, 'JSON: no function there, so as before');
      go(app, 'vessel'); app.click(app.find('#pgBody button[onclick^="calc"]')); app.click(btn('exportPagePDF')); app.click(btn('exportPageCSV')); await app.flushAsync(50);
      assert.strictEqual(shown, 1, 'another page: generic PDF'); assert.strictEqual(app.downloads.length, n + 2); assert.strictEqual(calls.length, 3);
      w.WTS_pageExport = undefined; app.click(btn('exportPagePDF')); assert.strictEqual(shown, 2, 'nothing registered'); w.__reportOverride = undefined;
    },
  },
  {
    name: 'HP3 Pipe Sizing velocities: ft/s in Imperial, m/s in Metric, in the guide, the results, the table and the export; the choice of pipe does not change',
    wp: WP,
    run(app, assert) {
      app.flush(5); const w = app.win; go(app, 'pipesz');
      const guide = () => app.el('pp_guide').textContent.replace(/\s+/g, ' ').trim(), run = () => { app.click(app.find('[onclick="calcPipeSz()"]')); return app.el('pp_res').textContent; };
      assert.match(guide(), /Min \(ft\/s\)\s?Max \(ft\/s\) Liquid\s?2\.6\s?8\.2 Gas\s?33\s?min\(66, Ve\)/, guide());
      // 5,000 BPD at 500 psig in 3" SCH 80 (2.900 in; 6.6: the bore of the schedule the page names): 5000·0.158987/86400 m³/s over π/4·0.07366² m² = 2.159 m/s = 7.08 ft/s
      const imp = run(), cell = () => app.findAll('#pp_res tr').map((t) => Array.from(t.children, (c) => c.textContent)).find((r) => r[0] === '3"'), v = 5000 * 0.158987 / 86400 / (Math.PI / 4 * 0.07366 ** 2);
      assert.strictEqual(cell()[1], (v / 0.3048).toFixed(2)); assert.ok(/Velocity \(ft\/s\)/.test(imp) && !/m\/s/.test(imp.replace(/ft\/s/g, '')), 'no m/s left');
      const title = app.find('#pp_res .rbox-title').textContent, ok = app.findAll('#pp_res tr').map((t) => t.children[2] && t.children[2].textContent);
      assert.ok(/ft\/s/.test(JSON.stringify(w.WTS_pageResults().results)));
      w.WTS_units.setSystem('metric'); app.flush(500);
      assert.match(guide(), /Min \(m\/s\)\s?Max \(m\/s\) Liquid\s?0\.8\s?2\.5 Gas\s?10\s?min\(20, Ve\)/, guide()); assert.strictEqual(cell()[1], v.toFixed(2)); assert.ok(/Velocity \(m\/s\)/.test(app.el('pp_res').textContent));
      assert.strictEqual(app.find('#pp_res .rbox-title').textContent, title); assert.deepStrictEqual(app.findAll('#pp_res tr').map((t) => t.children[2] && t.children[2].textContent), ok);
      w.WTS_units.setSystem('imperial'); app.flush(500); app.select('pp_fluid', 'gas'); app.input('pp_p', '1000'); app.input('pp_l', '2000'); app.input('pp_sg', '0.7'); run();
      assert.match(rv(app, 'pp_res', 'Erosional Velocity'), /^50\.\d ft\/s \(15\.3\d m\/s\)$/); assert.match(rv(app, 'pp_res', 'Velocity Band Used'), /^32\.8 – 50\.3 ft\/s$/);
      w.WTS_units.setSystem('metric'); app.flush(500); assert.match(rv(app, 'pp_res', 'Erosional Velocity'), /^15\.3\d m\/s \(50\.\d ft\/s\)$/); assert.match(rv(app, 'pp_res', 'Velocity Band Used'), /^10 – 15\.3\d m\/s$/);
    },
  },
  {
    name: 'HP4 capitals: µm on Pipe Sizing and mPa·s / mbar in Metric keep their letters; the label text is the same, back in Imperial nothing is left of it',
    wp: WP,
    run(app, assert) {
      app.flush(5); const w = app.win, U = w.WTS_units; go(app, 'pipesz');
      const lab = (id) => app.el(id).parentNode.querySelector('label'), keep = (id) => { const s = Array.from(lab(id).querySelectorAll('span')).filter((x) => x.style.textTransform === 'none')[0]; return s ? s.textContent : null; };      // 6.3: inside span.wts-lu, the unit that the button takes over
      assert.strictEqual(lab('ev_dp').textContent, 'Sand particle size (µm)'); assert.strictEqual(keep('ev_dp'), 'µm');
      go(app, 'pumpsz'); assert.strictEqual(lab('ps_mu').textContent, 'Viscosity (cp)'); assert.strictEqual(keep('ps_mu'), null);
      U.setSystem('metric'); app.flush(500); assert.strictEqual(lab('ps_mu').textContent, 'Viscosity (mPa·s)'); assert.strictEqual(keep('ps_mu'), 'mPa·s');
      assert.ok(/"Viscosity \(mPa·s\)"/.test(JSON.stringify(w.WTS_pageResults())), 'report label');
      go(app, 'aga3'); assert.strictEqual(keep('a_dP'), 'mbar'); U.setSystem('imperial'); app.flush(500); assert.strictEqual(lab('a_dP').textContent, 'Diff Pressure (inH2O)'); assert.strictEqual(keep('a_dP'), null);
    },
  },
  {
    name: 'HP5 Unit Conversions: a value with its unit typed or pasted in From sets the number and the From unit, also of another quantity; an unknown unit is refused in words',
    wp: WP,
    run(app, assert) {
      app.flush(5); const w = app.win, U = w.WTS_units; go(app, 'units');
      const box = () => app.find('.wts-ue'), said = () => app.find('.wts-ue-r').textContent, tab = () => app.find('#pgBody .tab-btn.active').textContent;
      const enter = (t) => { assert.ok(U.openEntry(app.el('uc_val'), t)); const s = said(); app.key(app.find('.wts-ue input'), 'Enter'); return s; };
      const now = () => [tab(), String(app.el('uc_val').value), app.el('uc_from').value, app.el('uc_to').value];
      let s = enter('150 bar'); assert.deepStrictEqual(now(), ['Pressure', '150', 'bar', 'psi'], s); assert.ok(/150 bar/.test(s) && /opens Pressure/.test(s), s);
      assert.strictEqual(app.el('uc_res').value, '2,175.566066', '150 bar = 15000 / 6.894757293 psi'); assert.ok(!box()); assert.strictEqual(app.document.activeElement, app.el('uc_val'), 'the focus is in the new From field');
      enter('2000 psi'); assert.deepStrictEqual(now(), ['Pressure', '2000', 'psi', 'bar'], 'To takes the unit From had');
      enter('150 barg'); assert.deepStrictEqual(now(), ['Pressure', '150', 'bar', 'psi']); U.openEntry(app.el('uc_val'), '10 psia'); assert.ok(/not told apart here/.test(said()), said()); app.key(app.find('.wts-ue input'), 'Escape'); assert.deepStrictEqual(now(), ['Pressure', '150', 'bar', 'psi'], 'Esc');
      enter('42/64 in'); assert.deepStrictEqual(now().slice(0, 3), ['Length', '0.65625', 'in']); enter('35 API'); assert.deepStrictEqual(now().slice(0, 3), ['Density', '35', 'API']); enter('10 ppg'); assert.deepStrictEqual(now().slice(0, 3), ['Density', '10', 'lb/gal']);
      enter('5 MMscfd'); assert.deepStrictEqual(now().slice(0, 3), ['Gas Flow Rate', '5', 'MMSCF/D']); enter('100 m3/d'); assert.deepStrictEqual(now().slice(0, 3), ['Gas Flow Rate', '100', 'Sm3/d'], 'in the open quantity first');
      enter('300 stb/d'); assert.deepStrictEqual(now().slice(0, 3), ['Liquid Flow Rate', '300', 'BPD']); enter('100 m3/d'); assert.deepStrictEqual(now().slice(0, 3), ['Liquid Flow Rate', '100', 'm3/d']); enter('60 °C'); assert.deepStrictEqual(now(), ['Temperature', '60', 'C', 'F']); assert.strictEqual(app.el('uc_res').value, '140');
      U.openEntry(app.el('uc_val'), '5 furlongs'); assert.ok(/not a unit of this page/.test(said()), said()); app.key(app.find('.wts-ue input'), 'Enter'); assert.ok(box(), 'stays open'); app.key(app.find('.wts-ue input'), 'Escape'); assert.deepStrictEqual(now().slice(0, 2), ['Temperature', '60']);
      // typed key by key in the field
      const e = app.el('uc_val'); e.focus(); for (const ch of '12 k') { const a = app.document.activeElement, ev = new w.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch; a.dispatchEvent(ev); if (!ev.defaultPrevented) { a.value += ch; a.dispatchEvent(new w.InputEvent('input', { bubbles: true })); } }
      assert.ok(box()); app.key(app.find('.wts-ue input'), 'Escape'); assert.strictEqual(String(app.el('uc_val').value), '60');
      // the page keeps it
      enter('750 kPa'); app.flush(500); w.WTS_pageAutosave.flush(); const b = app.reload(); b.flush(5); b.hook.nav('units'); b.flush(300);
      assert.deepStrictEqual([b.find('#pgBody .tab-btn.active').textContent, String(b.el('uc_val').value), b.el('uc_from').value], ['Pressure', '750', 'kPa']);
      assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
];
