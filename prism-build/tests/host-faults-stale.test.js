// Fault-fix release, lane H: old results beside new inputs (H3, H6, H7), Dual Choke colours (H8).
// 6.1.1 (Chromium sweep of the unchanged page): no input of AGA-3 (19), Dual Choke (13), Flare (16) or Choke Flow Rates (10) marked its result; the quick
// conversions on Fluid Properties and Electrical marked the wrong box and never their own; the Chemical & Dosage rate table kept the old rates.
// The exports left marked results out without a word. PRV and Fluid Properties lost the result of a tab when another one was opened.
//   HS1  every input of every page with a Calculate button marks its own result (or changes it live); the exceptions are listed by name
//   HS2  exports of a page with an out-of-date result: PDF, CSV, JSON, copied text, workbook model and Word say in words what is left out; after Calculate nothing of it
//   HS3  Quick Report: the last calculation stays with its own inputs and says that the inputs were changed; the summary line too; Calculate clears it
//   HS4  AGA-3 / Dual Choke own CSV and print buttons say it as well
//   HS5  Flare: exit velocity and both drawings follow the typing, the tables are marked; an own radiation level updates the table, or stays marked
//   HS6  Flare: wheel and finger scroll the page; Ctrl + wheel, a drag and two fingers act on the drawing
//   HS7  PRV and Fluid Properties: inputs and results of the other tabs stay; the report holds every tab that was calculated, with its name
//   HS8  PRV print report of a tab prints that tab's own result; the record of a tab survives a quick switch and a reload
//   HS9  Dual Choke: "Critical?" is neutral, the API gravity field changes no result, says so and marks nothing
//   HS10 Quick Report on every Calculate page: after an edit the last calculation stays with its inputs, a table of limits is no key result
//   HS11 an edit right after Calculate: the calculation is in the report       HS12 Generator Sizing: a motor more or less marks the result
//   HS13 the 1,5 button keeps the results of all tabs     HS14 Choke Flow Rates follows the Std selector     HS15 print reports: 6 digits
//   HS16 Flare: the headings name the view that is drawn; drag and zoom in Plan view draw the Plan view
'use strict';

const WP = 'V62FH';
const NOT = /^(home|help|clientinfo|wells|privacy|releasenotes|account|admin|gaevents|wts|prism|dca|pta|units|chokecnv|esdhi|esdlo|hydrate|liquidline|pipelife)$/;   // no Calculate button, or live
// 6.6: a page in the frame of WTS_pageKit calculates by itself and marks nothing (ui-pagekit PK2, PK10). What is tested here is the page as it draws itself: the marks
// of a page with a Calculate button, which is what stands there without that file and on pages that wait for their frame.
const go = (app, r) => { if (app.win.WTS_pageKit) app.win.WTS_pageKit.mount = () => null; app.win.WTS_processForms = undefined; app.hook.nav(r); app.flush(300); };
const calcAll = (app) => app.findAll('#pgBody button[onclick]').filter((b) => /^(window\.)?(calc[A-Z]\w*\(\)|sgToAPI|apiToSG|kwToHP|hpToKW)/.test(b.getAttribute('onclick'))).forEach((b) => { app.click(b, { allowErrors: true }); });
const BOX = '[id$="_res"], [id$="_res2"], #cf_gres, #cf_ores, #ch_tbl';
const text = (m) => JSON.stringify(m);
const OUT = /inputs were changed after the last calculation/;
const shell = (app) => { const w = app.win; let html = null; w.__reportOverride = (t, h) => { html = h; }; w.exportPagePDF(); w.__reportOverride = undefined; return html; };

module.exports = [
  {
    name: 'HS1 sweep: every input of every host page with a Calculate button marks its own result as out of date',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      const W = app.win, routes = Array.from(new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')))).filter((r) => !NOT.test(r) && !(W.WTS_calcRegistry || {})[r]);
      assert.ok(routes.length >= 25, routes.length + ' host pages: ' + routes.join(' '));
      // the ids that change no result of their page
      const FREE = /^(c_API|a_ps_t|og_ps_t|og_ps_ph|ch_prod|ch_ppm|fl_cl|fl_clbl|fl_bg\w+|fl_V|circ_\w+)$/;
      const bad = [], free = [], seen = {}; let n = 0;
      routes.forEach((r) => {
        go(app, r); calcAll(app); app.flush(200);
        const ctls = app.findAll('#pgBody input, #pgBody select').filter((c) => !/^(file|button|hidden)$/.test(c.type) && !c.readOnly && !c.disabled);
        const res = () => app.findAll('#pgBody ' + BOX.split(', ').join(', #pgBody ')).filter((e) => e.textContent.trim());
        ctls.forEach((c, k) => {
          if (!c.isConnected) return;
          const before = res().map((e) => e.textContent), box = c.type === 'checkbox' || c.type === 'radio', was = box ? c.checked : c.value;
          if (box) c.checked = !was; else if (c.localName === 'select') { if (c.options.length < 2) return; c.selectedIndex = (c.selectedIndex + 1) % c.options.length; } else c.value = c.type === 'number' ? String((parseFloat(was) || 1) * 1.1) : was + '1';
          c.dispatchEvent(new W.Event('input', { bubbles: true })); c.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(20);
          const boxes = res(), marked = boxes.filter((e) => e.classList.contains('wts-stale') || e.querySelector('.wts-stale')).map((e) => e.id), live = boxes.some((e, i) => e.textContent !== before[i]);
          n++;
          const id = c.id || '#' + k;
          if (FREE.test(id)) { free.push(id); if (marked.length) bad.push(r + ' ' + id + ' marks ' + marked + ' though it changes no result'); }
          else if (!marked.length && !live) bad.push(r + ' ' + id + ' marks nothing');
          else if (r === 'chokeflow') { const own = /^cf_(op|ocs|gor)$/.test(id) ? 'cf_ores' : 'cf_gres'; if (String(marked) !== own) bad.push(r + ' ' + id + ' marks ' + marked + ', not ' + own); seen[r] = 1; }
          else if (marked.length) { const p = id.replace(/_.*/, ''); marked.forEach((m) => { if (m.replace(/_.*/, '') !== p && /_/.test(id) && !(r === 'gensz' || r === 'elec')) bad.push(r + ' ' + id + ' marks ' + m); }); seen[r] = 1; }
          if (box) c.checked = was; else c.value = was; c.dispatchEvent(new W.Event('input', { bubbles: true })); c.dispatchEvent(new W.Event('change', { bubbles: true }));
          calcAll(app); app.flush(20);
          const left = res().filter((e) => e.classList.contains('wts-stale') || e.querySelector('.wts-stale')).map((e) => e.id);
          if (left.length) bad.push(r + ' ' + id + ': still marked after Calculate: ' + left);
        });
        // opened again with its saved inputs, a page marks nothing (the restore writes into the fields)
        app.win.WTS_pageAutosave.flush(); go(app, 'home'); go(app, r); if (app.find('#pgBody .wts-stale')) bad.push(r + ' opens with a marked result');
      });
      assert.deepStrictEqual(bad, [], bad.length + ' of ' + n);
      ['aga3', 'choke', 'flare', 'chokeflow', 'casing', 'bottomsup', 'chem', 'fluid', 'elec', 'prv', 'tank'].forEach((r) => assert.ok(seen[r], r + ' marks its result'));
      assert.ok(n > 230 && free.length >= 6, n + ' inputs, free: ' + free.join(' '));
      // the quick conversions mark their own box, and only that
      go(app, 'fluid'); calcAll(app); app.input('fp_sg', '0.9');
      assert.ok(app.find('#fp_res2 .wts-stale'), 'SG ↔ API'); assert.ok(!app.find('#fp_res .wts-stale'), 'not the API correction');
    },
  },
  {
    name: 'HS2 page exports say in words that a result is left out because its inputs were changed; after Calculate the word is gone and the result is back',
    wp: WP,
    async run(app, assert) {
      const w = app.win; app.flush(5);
      for (const [r, id, val, name] of [['aga3', 'a_dP', '55', /Not in this export: [^.]*\./], ['choke', 'c_P1', '1400', /Not in this export: Choke Results, Flow Estimate\./], ['chokeflow', 'cf_whp', '900', /Not in this export/], ['casing', 'ct_cl', '7000', /Not in this export/], ['bottomsup', 'bu_q', '4000', /Not in this export/], ['chem', 'ch_q', '9000', /Not in this export: Chemical Injection Rate\./]]) {
        go(app, r); calcAll(app); app.flush(100);
        const fresh = shell(app); assert.ok(!OUT.test(fresh), r + ': nothing to say while the result is current');
        app.input(id, val); app.flush(50);
        const d = w.WTS_pageResults(), says = d.results.filter((s) => s.items.some((i) => i.type === 'note' && OUT.test(i.text)));
        assert.strictEqual(says.length, 1, r + ': one note in the data'); assert.match(says[0].items[0].text, name, r);
        assert.ok(OUT.test(shell(app)), r + ' PDF'); assert.ok(OUT.test(w.WTS_resultsToCSV(d)), r + ' CSV');
        const m = w.WTS_reportModel.page({ charts: false }); assert.ok(OUT.test(text(m.results)), r + ' workbook model'); assert.ok(OUT.test(w.WTS_resultsText(m)), r + ' copied text');
        assert.ok(d.inputs.some((s) => s.items.some((i) => String(i.value).replace(/,/g, '') === val)), r + ': the new input is in the export');
        calcAll(app); app.flush(100); assert.ok(!OUT.test(shell(app)), r + ' after Calculate');
      }
      // a page template that prints only one block keeps the word (the block is the one that is left out)
      go(app, 'choke'); calcAll(app); const T = w.WTS_reportTpl, pt = T.pageTemplate; T.pageTemplate = () => ({ id: 'x', blocks: { include: ['Choke Results'] } });
      const one = shell(app); assert.ok(/Choke Results/.test(one) && !/Flow Estimate/.test(one) && !OUT.test(one), 'one block'); app.input('c_P1', '1450'); app.flush(50);
      const two = shell(app); assert.ok(OUT.test(two) && !/Flow Estimate<\/h2>/.test(two), 'the word stays'); T.pageTemplate = pt;
      // the workbook itself
      go(app, 'choke'); calcAll(app); app.input('c_P1', '1400'); app.flush(50);
      const X = w.WTS_xlsx, wb = await X.exportPage({ model: w.WTS_reportModel.page({ charts: false }), route: 'choke' });
      assert.ok(wb && wb.ok, 'workbook written'); assert.ok(OUT.test(Buffer.from(wb.bytes).toString('utf8')), 'the note is in the workbook');
      const D = w.WTS_docx; if (D && typeof D.build === 'function') { const b = D.build(w.WTS_reportModel.page({ charts: false }), {}); assert.ok(OUT.test(Buffer.from(b.bytes || b).toString('utf8')), 'and in the Word file'); }
    },
  },
  {
    name: 'HS3 Quick Report: the captured page keeps the last calculation with its own inputs and says that they were changed, in the page and in the summary; Calculate clears it',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); go(app, 'choke'); app.input('c_P1', '1500'); calcAll(app); w.WTS_snapshotNow();
      const job = () => { let h = null; w.__reportOverride = (t, x) => { h = x; }; w.WTS_exportJobReport({ template: 'all' }); w.__reportOverride = undefined; return h; };
      const p2 = /Intermediate Pressure \(P2\)<\/span><b[^>]*>([\d,.]+) psig/, a = job(), r1 = p2.exec(a); assert.ok(r1, 'P2 in the report'); assert.ok(!/were changed after this calculation|inputs changed since/.test(a));
      app.input('c_P1', '1200'); app.flush(2000);
      const b = job(); assert.strictEqual(p2.exec(b)[1], r1[1], 'the last calculation'); assert.ok(/>1500</.test(b) && !/>1200</.test(b), 'with its own inputs');
      assert.ok(/The inputs on this page were changed after this calculation/.test(b), 'said on the page part'); assert.ok(/\(inputs changed since\)/.test(b), 'said in the summary');
      const jm = w.WTS_reportModel.job({ template: 'all' }); assert.ok(/were changed after this calculation/.test(text(jm)) && /inputs changed since/.test(text(jm)), 'and in the workbook / Word model of the job');
      app.input('c_P1', '1100'); app.flush(2000); assert.strictEqual((job().match(/were changed after this calculation/g) || []).length, 1, 'once only');
      calcAll(app); app.flush(2000); const c = job(); assert.ok(!/were changed after this calculation|inputs changed since/.test(c)); assert.notStrictEqual(p2.exec(c)[1], r1[1]); assert.ok(/>1100</.test(c));
      // the Rates table of the daily report holds the last calculated rate, and says it as well
      const daily = () => { let h = null; w.__reportOverride = (t, x) => { h = x; }; w.WTS_exportJobReport({ template: 'daily' }); w.__reportOverride = undefined; return h; };
      go(app, 'aga3'); calcAll(app); w.WTS_snapshotNow(); assert.ok(/>AGA-3 Gas Metering</.test(daily()));
      app.input('a_dP', '55'); app.flush(2000); assert.ok(/>AGA-3 Gas Metering \(inputs changed since\)</.test(daily())); calcAll(app); app.flush(2000); assert.ok(/>AGA-3 Gas Metering</.test(daily()));
    },
  },
  {
    name: 'HS4 the pages\' own buttons (AGA-3, Dual Choke: CSV and print) export the last calculation with its own inputs and say when the fields have moved on',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5);
      [['aga3', 'a_dP', '55', 'agaExportCSV', 'agaExportPDF'], ['choke', 'c_P1', '1400', 'chokeExportCSV', 'chokeExportPDF']].forEach(([r, id, val, csv, pdf]) => {
        go(app, r); calcAll(app);
        const run = () => { let h = ''; w.__reportOverride = (t, x) => { h = x; }; w[pdf](); w.__reportOverride = undefined; const n = app.downloads.length; w[csv](); const d = app.downloads[n]; return [h, JSON.stringify(d) + String(d && (d.text || (d.blob && d.blob._bytes && Buffer.from(d.blob._bytes).toString('utf8'))) || '')]; };
        run().forEach((x) => assert.ok(!/were changed on|inputs on the page were changed/.test(x), r + ' current'));
        app.input(id, val); const [h, c] = run();
        assert.ok(/The inputs on the page were changed after this calculation/.test(h), r + ' print'); assert.ok(/The inputs on the page were changed after this calculation/.test(c), r + ' CSV: ' + c.slice(0, 200));
      });
    },
  },
  {
    name: 'HS5 Flare in one state: exit velocity and both drawings follow the typing, the tables wait marked for Calculate; an own radiation level updates the table at once',
    wp: WP,
    run(app, assert) {
      app.flush(5); app.win.WTS_processForms = undefined; app.hook.nav('flare'); app.flush(150);      // as the page draws itself (its form of 6.6: process66 PF2); the first calculation comes after 120 ms; the 3D view would fill the drawing log
      const w = app.win, q = (s) => app.find(s), noise = () => app.canvasTexts('fl_canvas2').slice(-60).join('|'), heat = () => app.canvasTexts('fl_canvas').slice(-25).join('|');
      assert.ok(q('#fl_res .rrow'), 'calculated on opening'); assert.ok(!q('#fl_res .wts-stale'));
      q('#fl_t2').click(); app.flush(100);
      // Uj = Q·(T/288.15)/A: 10 MMSCFD at 25 °C through 0.5 m = 1e7·0.02832/86400·(298.15/288.15)/(π/4·0.25) = 17.27 m/s; 20 MMSCFD = 34.54
      const uj = (mm) => mm * 1e6 * 0.02832 / 86400 * (298.15 / 288.15) / (Math.PI / 4 * 0.25);
      assert.strictEqual(q('#fl_V').value, uj(10).toFixed(2));
      const n0 = noise(), h0 = heat();
      app.input('fl_flow', '20'); app.flush(100);
      assert.strictEqual(q('#fl_V').value, uj(20).toFixed(2), 'exit velocity'); assert.notStrictEqual(noise(), n0, 'noise drawing'); assert.notStrictEqual(heat(), h0, 'radiation drawing');
      assert.strictEqual(app.findAll('#fl_res > .card').length, 2); assert.ok(app.findAll('#fl_res > .card').every((c) => c.classList.contains('wts-stale') && c.classList.contains('rp-skip')), 'both tables marked');
      assert.ok(/Not in this export: API 521 Radiation Analysis Results, Flare Noise Analysis\./.test(text(w.WTS_pageResults().results)));
      const rows = () => app.findAll('#fl_res table')[0].querySelectorAll('tr').length, r0 = rows();
      app.input('fl_cl', '3.3', { allowErrors: true }); app.input('fl_clbl', 'Own'); w.addFlareThreshold(); app.flush(50);
      assert.strictEqual(rows(), r0, 'while out of date the table waits'); assert.ok(q('#fl_res .wts-stale'));
      w.calcFlare(); assert.ok(!q('#fl_res .wts-stale')); assert.strictEqual(rows(), r0 + 1, 'Calculate brings the own level in');
      app.input('fl_cl', '4.4'); assert.ok(!q('#fl_res .wts-stale'), 'typing the next level marks nothing'); w.addFlareThreshold(); assert.strictEqual(rows(), r0 + 2, 'added to a current table: there at once');
      w.removeFlareThreshold(0); assert.strictEqual(rows(), r0 + 1, 'and taken out at once');
      app.input('fl_flow', ''); app.flush(50); assert.strictEqual(q('#fl_V').value, '', 'no velocity without a rate');
      assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'HS6 Flare drawings: the wheel and an up / down finger scroll the page; Ctrl + wheel, a drag and two fingers act on the drawing; a tap pins one marker',
    wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'flare'); app.flush(500);
      const W = app.win; app.find('#fl_t2').click(); app.flush(50);
      ['fl_canvas', 'fl_canvas2'].forEach((id) => {
        const c = app.el(id), wheel = (o) => { const e = new W.WheelEvent('wheel', Object.assign({ bubbles: true, cancelable: true, deltaY: 100 }, o)); c.dispatchEvent(e); return e.defaultPrevented; };
        const touch = (t, pts, ch) => { const e = new W.Event(t, { bubbles: true, cancelable: true }); e.touches = pts.map(([x, y]) => ({ clientX: x, clientY: y })); e.changedTouches = (ch || pts).map(([x, y]) => ({ clientX: x, clientY: y })); c.dispatchEvent(e); return e.defaultPrevented; };
        assert.strictEqual(wheel(), false, id + ' wheel: the page scrolls'); assert.strictEqual(wheel({ ctrlKey: true }), true, id + ' Ctrl + wheel zooms');
        c.dispatchEvent(new W.MouseEvent('mousedown', { bubbles: true, clientX: 50, clientY: 50 })); assert.strictEqual(wheel(), true, id + ' while dragging'); c.dispatchEvent(new W.MouseEvent('mouseup', { bubbles: true })); assert.strictEqual(wheel(), false);
        assert.strictEqual(touch('touchstart', [[100, 100]]), false, id + ' one finger down'); assert.strictEqual(touch('touchmove', [[101, 130]]), false, id + ' up / down: left to the page'); assert.strictEqual(touch('touchmove', [[160, 140]]), false, 'it stays with the page'); touch('touchend', [], [[160, 140]]);
        touch('touchstart', [[100, 100]]); assert.strictEqual(touch('touchmove', [[130, 104]]), true, id + ' sideways: the drawing'); touch('touchend', [], [[130, 104]]);
        assert.strictEqual(touch('touchstart', [[100, 100], [200, 100]]), true, id + ' two fingers'); assert.strictEqual(touch('touchmove', [[90, 100], [220, 100]]), true); touch('touchend', [], [[90, 100]]);
      });
    },
  },
  {
    name: 'HS7 PRV and Fluid Properties keep the inputs and results of the other tabs; the report holds every calculated tab under its name, a tab only looked at is left out',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); go(app, 'prv');
      const only = w.WTS_pageResults(), t1 = only.inputs.map((s) => s.title); assert.ok(t1.length >= 3 && !t1.some((t) => / — /.test(t)), 'one tab: titles as before: ' + t1);
      app.input('pg_ps', '300'); w.calcPRVgas(); const gas = app.el('pg_res').textContent;
      app.click('prvt3'); app.flush(10); w.calcPRVliquid(); const liq = app.el('pl_res').textContent;
      app.click('prvt2'); app.flush(10);
      assert.strictEqual(app.el('pg_res').textContent, gas); assert.strictEqual(String(app.el('pg_ps').value), '300');
      const d = w.WTS_pageResults(), all = d.inputs.concat(d.results).map((s) => s.title);
      assert.ok(all.some((t) => /^Gas \/ Vapor — /.test(t)) && all.some((t) => /^Liquid — /.test(t)) && all.some((t) => /^Steam — /.test(t)), 'two calculated tabs and the open one: ' + all.join(' | ')); assert.ok(!all.some((t) => /^Inlet/.test(t)));
      app.click('prvt1'); app.flush(10); const e = w.WTS_pageResults(), a2 = e.inputs.concat(e.results).map((s) => s.title);
      assert.ok(!a2.some((t) => /^Steam/.test(t)), 'Steam was opened, not calculated: ' + a2.join(' | '));
      assert.strictEqual(app.el('pg_res').textContent, gas); assert.strictEqual(app.el('pl_res').textContent, liq);
      app.input('pg_ps', '320'); assert.ok(app.find('#pg_res .wts-stale')); assert.ok(!app.find('#pl_res .wts-stale'), 'only its own tab');
      app.click('prvt3'); app.flush(10); assert.ok(app.find('#pg_res .wts-stale'), 'the mark stays when the tab is closed'); assert.ok(/Not in this export/.test(text(w.WTS_pageResults().results)));
      w.WTS_snapshotNow(); assert.ok(/Liquid — /.test(text(w.WTS_reportModel.stored('prv'))), 'Quick Report too');
      go(app, 'fluid'); app.click(app.find('[onclick="calcAPIcorr()"]')); const api = app.el('fp_res').textContent;
      app.click('flt2'); app.click(app.find('[onclick="calcBubblePoint()"]')); app.click('flt3'); app.click(app.find('[onclick="calcShrinkage()"]'));
      app.click('flt1'); assert.strictEqual(app.el('fp_res').textContent, api);
      const f = w.WTS_pageResults().results.map((s) => s.title); ['API Gravity — Corrected to 60°F', 'Bubble Point — Bubble Point Results', 'Shrinkage Factor — Shrinkage Results'].forEach((t) => assert.ok(f.indexOf(t) !== -1, t + ' in ' + f.join(' | ')));
      // a unit switch converts and recalculates the closed tabs as well
      w.WTS_units.setSystem('metric'); app.flush(500); assert.ok(/kPa\(a\)/.test(app.el('bp_res').textContent)); assert.ok(/°C/.test(app.el('bp_st').parentNode.textContent)); w.WTS_units.setSystem('imperial'); app.flush(500);
      assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'HS8 PRV "Print Report" of a tab prints its own result; an edit just before a tab switch is kept; after a reload every tab has its inputs',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); go(app, 'prv');
      const print = (t) => { let h = ''; w.__reportOverride = (a, x) => { h = x; }; w.prvExportPDF(t); w.__reportOverride = undefined; return h; };
      w.calcPRVgas(); app.click('prvt2'); w.calcPRVsteam(); const g = print('gas'), s = print('steam');
      assert.ok(/Molecular Weight/.test(g) && !/undefined|NaN/.test(g), 'gas'); assert.ok(!/undefined|NaN/.test(s) && s !== g, 'steam');
      app.input('ps_ps', '610'); app.click('prvt3');          // within the 300 ms of the autosave
      app.flush(1000); assert.strictEqual(JSON.parse(app.storage.getItem('wts_prv_steam')).ps_ps, '610', 'the record of the tab that was left');
      app.input('pl_q', '777'); app.flush(1000); app.click('prvt1'); app.input('pg_ps', '333'); app.flush(1000); w.WTS_pageAutosave.flush();
      const b = app.reload(); b.flush(5); go(b, 'prv'); assert.strictEqual(String(b.el('pg_ps').value), '333'); b.click('prvt2'); assert.strictEqual(String(b.el('ps_ps').value), '610'); b.click('prvt3'); assert.strictEqual(String(b.el('pl_q').value), '777');
    },
  },
  {
    name: 'HS9 Dual Choke: "Choke 1 / 2 Critical?" carry no alarm colour, on screen and in the report; the API gravity field says that no result depends on it',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); go(app, 'choke');
      calcAll(app);
      const row = (t) => app.findAll('#c_res .rrow').find((r) => r.querySelector('.rl').textContent === t).querySelector('.rv');
      ['Choke 1 Critical?', 'Choke 2 Critical?'].forEach((t) => { assert.strictEqual(row(t).style.color || '', '', t); assert.ok(/YES|No/.test(row(t).textContent)); });
      const it = w.WTS_reportModel.page({ charts: false }).results.reduce((a, s) => a.concat(s.items), []).filter((i) => /Critical\?/.test(i.label || '')); assert.strictEqual(it.length, 2); assert.ok(it.every((i) => !i.sem));
      const res = app.el('c_res').textContent; assert.ok(/no result on this page depends on it/.test(app.el('c_API').parentNode.textContent));
      app.input('c_API', '20'); assert.ok(!app.find('#c_res .wts-stale')); calcAll(app); assert.strictEqual(app.el('c_res').textContent, res);
      app.select('c_ft', 'multi'); calcAll(app); const r2 = app.el('c_res').textContent; app.input('c_API', '45'); calcAll(app); assert.strictEqual(app.el('c_res').textContent, r2, 'multiphase neither');
    },
  },
  {
    name: 'HS10 Quick Report, every page with a Calculate button: after an edit the last calculation is still there with its own inputs, and the summary has its value and the words; one calculator edited, the other current: no words on the current value',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); const bad = [];
      const key = (r) => { let h = null; w.__reportOverride = (t, x) => { h = x; }; w.WTS_exportJobReport({ template: 'all' }); w.__reportOverride = undefined; return h; };
      const rows = () => { const m = w.WTS_reportModel.job({ template: 'all' }); return JSON.stringify(m); };
      const L = [['vdrop', 'vd_i'], ['seprate', null], ['sephand', null], ['sep', null], ['heater', null], ['pumpsz', null], ['prv', null], ['gensz', 'gs_nm'], ['pipesz', 'pp_ql'], ['aga3', 'a_dP'], ['tank', null], ['casing', 'ct_cl'], ['turbmeter', null]];
      for (const [r, id] of L) {
        go(app, r); calcAll(app); app.flush(1000);
        const snap = () => JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}')[r], a = snap(); if (!a) { bad.push(r + ': nothing captured'); continue; }
        const sum = () => { const h = key(r), t = String(a.title).replace(/&/g, '&amp;'), k = h.indexOf('>' + t + '<'); return h.slice(k, k + 600).replace(/<[^>]*>/g, '|').replace(/\|+/g, '|').split('|').slice(1, 4).join(' ~ '); };
        const s0 = sum(); let n = 0;
        const el = id ? app.el(id) : app.findAll('#pgBody .fg-item input[type="number"]').filter((e) => !e.readOnly && !e.disabled && String(e.value) !== '')[0];
        app.input(el.id, String(+el.value * 1.1 + 1), { allowErrors: true }); app.flush(1500);
        const old = app.findAll('#pgBody .wts-stale').length, b = snap(), s1 = sum();
        const vals = (x) => x.results.filter((q) => !q.stale).map((q) => q.items.length).join(); if (!old) { bad.push(r + ': nothing marked by ' + el.id); continue; }
        const all = !b.results.some((q) => q.stale && !q.kept);
        if (all && (vals(a) !== vals(b) || JSON.stringify(a.inputs) !== JSON.stringify(b.inputs))) bad.push(r + ': the calculation or its inputs changed');
        if (all && s1 !== s0.replace(/$/, '') && s1.indexOf(s0) === -1 && s1.replace(' (inputs changed since)', '') !== s0) bad.push(r + ': summary ' + s0 + ' → ' + s1);
        if (all && !/inputs changed since/.test(s1)) bad.push(r + ': no words: ' + s1);
        n++;
      }
      assert.deepStrictEqual(bad, []);
      go(app, 'vdrop'); calcAll(app); app.flush(1000); app.input('vd_i', '77'); app.flush(1500); assert.ok(/Voltage Drop: [\d.]+ V[^<]*\(inputs changed since\)/.test(rows()), 'the voltage drop itself'); assert.ok(!/Motor \/ Power: 5%/.test(key()), 'no limit table as the key result');
      // gas edited, oil current
      go(app, 'chokeflow'); calcAll(app); app.flush(1000); app.input('cf_whp', '900'); app.flush(1500);
      const m = JSON.parse(app.storage.getItem('wts_report_snapshots')).chokeflow; const gas = app.findAll('#cf_gres .wts-stale').length, oil = app.findAll('#cf_ores .wts-stale').length;
      if (gas && !oil) { assert.ok(!m.results.some((x) => x.stale && x.none)); assert.ok(/Gilbert Equation/.test(key())); assert.ok(!/Gilbert Equation: [^<]*\(inputs changed since\)/.test(key()), 'the oil result is current'); }
      else assert.ok(gas && oil, 'both share the input');
    },
  },
  {
    name: 'HS11 an input edited right after Calculate: the calculation is captured before the mark, with its own inputs; a result that was never captured puts the page in the report with the words',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.flush(5); go(app, 'choke'); calcAll(app); app.flush(1000); go(app, 'aga3'); calcAll(app); app.flush(1);          // no time but the next turn of the event loop
      app.input('a_dP', '55'); app.flush(1500);
      const s = JSON.parse(app.storage.getItem('wts_report_snapshots')); assert.ok(s.choke && s.aga3, 'both pages'); assert.ok(s.aga3.results.some((x) => x.kept)); const t = text(s.aga3); assert.ok(/170,9\d\d/.test(t), 'the rate at 50 inH2O'); assert.ok(/"value":"50"/.test(t) && !/"value":"55"/.test(t), 'with 50');
      const b = app.reload(); b.flush(5); b.storage.removeItem('wts_report_snapshots'); b.document.dispatchEvent(new b.win.CustomEvent('wts:project-loaded')); b.hook.nav('home'); b.flush(20); go(b, 'casing'); b.win.calcCasing(); b.input('ct_cl', '7000'); b.flush(1500);
      const c = JSON.parse(b.storage.getItem('wts_report_snapshots') || '{}').casing; assert.ok(c, 'the page is there'); assert.ok(/Not in this export/.test(text(c)), 'with the words'); let h = null; b.win.__reportOverride = (x, y) => { h = y; }; b.win.WTS_exportJobReport({ template: 'all' }); assert.ok(/Out of date: inputs changed, press Calculate/.test(h));
      b.win.calcCasing(); b.input('ct_cl', '7100'); b.flush(1500); assert.ok(/7,?100/.test(text(JSON.parse(b.storage.getItem('wts_report_snapshots')).casing.inputs)), 'the words go with the inputs on screen');
    },
  },
  {
    name: 'HS12 Generator Sizing: + Add Motor and × mark the result; 110 kW with two, 120 kW with three motors, 90 kW without the first',
    wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'gensz'); const run = () => /Running Load([\d.,]+) kW/.exec(app.el('gs_res').textContent.replace(/\s+/g, ' ').replace('Running Load ', 'Running Load'))[1], old = () => app.findAll('#gs_res .wts-stale').length;
      assert.strictEqual(old(), 0); calcAll(app); assert.strictEqual(run(), '110'); assert.strictEqual(old(), 0);
      app.win.addGenMotor(); assert.ok(old() > 0, 'added'); assert.match(shell(app), OUT); calcAll(app); assert.strictEqual(run(), '120'); assert.strictEqual(old(), 0);
      app.findAll('#gs_motors button')[0].click(); assert.ok(old() > 0, 'removed'); calcAll(app); assert.strictEqual(run(), '90');
    },
  },
  {
    name: 'HS13 the 1,5 button: every tab of PRV and Fluid Properties that was calculated keeps its result, the open tab stays open, a tab without a result stays without; MCF & Shrinkage too',
    wp: WP,
    run(app, assert) {
      app.flush(5); const A = app.win.WTS_a11y, open = () => app.find('#pgBody .tab-btn.active').id, full = (id) => !!(app.el(id) && app.el(id).textContent.trim().length > 40);
      go(app, 'prv'); ['prvt1', 'prvt2', 'prvt3', 'prvt4'].forEach((t) => { app.click(t); app.flush(20); }); app.win.calcPRVgas(); app.win.calcPRVsteam(); app.win.calcPRVinlet(); app.click('prvt2'); app.input('ps_ps', '615'); app.win.calcPRVsteam(); app.flush(20);
      A.decimalComma(true); app.flush(50); assert.strictEqual(open(), 'prvt2'); assert.deepStrictEqual(['pg_res', 'ps_res', 'pi_res'].map(full), [true, true, true]); assert.ok(!full('pl_res'), 'never calculated'); assert.strictEqual(String(app.el('ps_ps').value), '615'); assert.ok(/\d,\d/.test(app.el('pg_res').textContent), 'in the new format');
      go(app, 'fluid'); ['flt1', 'flt2', 'flt3'].forEach((t) => { app.click(t); app.flush(20); }); app.win.calcAPIcorr(); app.win.calcBubblePoint(); app.win.calcShrinkage(); app.flush(20); A.decimalComma(false); app.flush(50);
      assert.strictEqual(open(), 'flt3'); assert.deepStrictEqual(['fp_res', 'bp_res', 'sf_res'].map(full), [true, true, true]);
      go(app, 'mcfshr'); app.win.calcMCFShr(); app.flush(1000); A.decimalComma(true); app.flush(50); assert.ok(full('ms_res'), 'MCF & Shrinkage'); A.decimalComma(false); app.flush(20); assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'HS14 Choke Flow Rates: a choice in the Std selector brings the gas rate to the new base at once (the reviewer read 16,044.5 and 16,094.9 MSCF/D)',
    wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'chokeflow'); app.win.calcChokeGas(); const t = () => app.el('cf_gres').textContent; assert.ok(/16,044\.5/.test(t()), t().slice(0, 200)); app.win.WTS_baseConditions.set('60F_14.65'); app.flush(20);
      assert.ok(/16,094\.9/.test(t()), t().slice(0, 200)); assert.ok(/14\.65/.test(t()), 'the note names it');
    },
  },
  {
    name: 'HS15 the pages\' own print reports: a value entered with a unit is printed with 6 digits, a typed one as typed; the rates are the same',
    wp: WP,
    run(app, assert) {
      const w = app.win, U = w.WTS_units; app.flush(5); const print = (f) => { let h = ''; w.__reportOverride = (t, x) => { h = x; }; w[f](); w.__reportOverride = undefined; return h.replace(/<[^>]*>/g, ' ').replace(/ +/g, ' '); };
      const put = (id, t) => { U.openEntry(app.el(id), t); app.key(app.find('.wts-ue input'), 'Enter'); };
      go(app, 'choke'); put('c_P1', '150 bar'); calcAll(app); let p = print('chokeExportPDF'); assert.ok(/Upstream Pressure 2175\.57 psig/.test(p), p.slice(0, 200)); assert.ok(!/\d\.\d{8,}/.test(p));
      go(app, 'aga3'); put('a_pD', '102.26 mm'); put('a_Ps', '35 bar'); put('a_dP', '125 mbar'); calcAll(app); p = print('agaExportPDF'); assert.ok(/Pipe ID 4\.02598 in/.test(p) && /Static Pressure 507\.632 psig/.test(p) && /Diff Pressure 50\.23\d+ inH2O/.test(p), p.slice(0, 400)); assert.ok(!/\d\.\d{8,}/.test(p));
      app.input('a_Ps', '500.25'); calcAll(app); assert.ok(/Static Pressure 500\.25 psig/.test(print('agaExportPDF')));
    },
  },
  {
    name: 'HS16 Flare: both headings say 3D View on opening; in Plan View a drag, Ctrl + wheel and a pinch draw the Plan view again, not the elevation',
    wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'flare'); const W = app.win, lab = (id) => app.el(id).textContent; assert.deepStrictEqual([lab('fl_heat_lbl'), lab('fl_noise_lbl')], ['Thermal Radiation — 3D View', 'Noise Contour — 3D View']);
      app.click('fl_t2'); app.flush(50); const c = app.el('fl_canvas'), said = (f) => { const n = app.canvasTexts('fl_canvas').length; f(); app.flush(30); return app.canvasTexts('fl_canvas').slice(n).join('|'); };
      const drag = () => { c.dispatchEvent(new W.MouseEvent('mousedown', { bubbles: true, clientX: 50, clientY: 50 })); c.dispatchEvent(new W.MouseEvent('mousemove', { bubbles: true, clientX: 50, clientY: 50 })); c.dispatchEvent(new W.MouseEvent('mouseup', { bubbles: true })); };
      const elev = said(drag), plan = said(() => app.click('fl_hp')); assert.ok(elev.length > 20 && plan.length > 20 && elev !== plan, 'two views'); assert.strictEqual(lab('fl_heat_lbl'), 'Thermal Radiation — Plan View');
      const same = (a, m) => assert.strictEqual(a.replace(/[\d.,-]+/g, '#').split('|').slice(-3).join('|'), plan.replace(/[\d.,-]+/g, '#').split('|').slice(-3).join('|'), m);
      assert.strictEqual(said(drag), plan, 'drag'); same(said(() => { c.dispatchEvent(new W.WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: 100 })); }), 'wheel');
      const touch = (t, pts) => { const e = new W.Event(t, { bubbles: true, cancelable: true }); e.touches = pts.map(([x, y]) => ({ clientX: x, clientY: y })); e.changedTouches = e.touches; c.dispatchEvent(e); };
      same(said(() => { touch('touchstart', [[100, 100], [200, 100]]); touch('touchmove', [[90, 100], [220, 100]]); touch('touchend', []); }), 'pinch');
    },
  },
];
