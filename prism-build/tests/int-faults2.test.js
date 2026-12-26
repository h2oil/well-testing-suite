// Fault-fix release on 6.2.1: the seams between its two parts (PRiSM, well pages) and the parts of 6.2.1 and 6.2 they stand on.
//   IG1  PRiSM: a default typed with its unit counts as entered on Enter; typed and taken back (Esc, or left while the box is open) it stays a default;
//        the same number typed again still confirms it; a rate typed with its unit goes into the rate table, another unit is refused and changes nothing
//   IG2  PRiSM: all five header buttons through the page header: without data, with data, in DFIT without and with a result
//   IG3  Test Data Sheet: the choke events, the site pressure and the cumulatives of 6.2 together: no barrel goes missing without a word, the site pressure moves none
//   IG4  Well Dynamics: a toolbar box typed with its unit, taken back, set, and looked at in the other unit system
//   IG5  Well Performance: p̄r and a station typed with their units; a paste in Metric; an azimuth typed and taken back
//   IG6  Build-up Surveillance: a gauge workbook reads the same with the decimal comma on and in Metric
//   IG7  the live pages of this release carry no "out of date" mark after an edit
//   IG8  Well Performance and Well Dynamics say so when the k and S they take belong to a PRiSM fit that is out of date
'use strict';

const WP = 'INTF';
const KPA = 6.89476;                                                       // kPa per psi of the units layer; 1 bar = 100 kPa
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const plain = (x) => JSON.parse(JSON.stringify(x));
const box = (app) => app.find('.wts-ue');
const boxIn = (app) => app.find('.wts-ue input');
const near = (assert, a, b, m, rel) => assert.ok(Math.abs(a - b) <= (rel || 1e-9) * Math.max(1e-9, Math.abs(b)), (m || '') + ': ' + a + ' against ' + b);
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(600); };
const at = (app, key) => { app.hook.nav(key); app.flush(300); };
const example = (app, k) => { at(app, 'wellperf'); app.click(app.find('[data-act="example"][data-ex="' + k + '"]')); app.flush(100); };
// keys over a selected value, as a browser sends them: beforeinput, and only when it is not stopped the character and 'input'
function typeOver(app, el, text) {
  const W = app.win; let first = true; el.focus();
  for (const ch of String(text)) {
    const t = boxIn(app) || el, sel = W.getSelection;
    if (first && t === el) W.getSelection = () => ({ toString: () => String(el.value) });
    const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch;
    t.dispatchEvent(ev); W.getSelection = sel;
    if (!ev.defaultPrevented) { t.value = (first && t === el ? '' : String(t.value)) + ch; t.dispatchEvent(new W.InputEvent('input', { bubbles: true })); }
    first = false;
  }
}
const leave = (app, el) => { el.dispatchEvent(new app.win.Event('focusout', { bubbles: true })); app.flush(300); };
// 36 h at 1,450 STB/d, then 72 h shut in: k 85 md, S 6 (line source, field units)
const K = 85, H = 42, M = 162.6 * 1450 * 1.28 * 0.9 / (K * H);
const dp = (t) => (t <= 0 ? 0 : M * (Math.log10(K * t / (0.19 * 0.9 * 1.4e-5 * 0.354 * 0.354)) - 3.2275 + 0.8686 * 6));
function record() {
  const o = ['Time (h),Pressure (psia)', '0,4350']; let T = [];
  for (let t = 0.01; t < 36; t *= 1.12) T.push(t);
  T.push(36); for (let d = 0.005; d < 72; d *= 1.08) T.push(36 + d);
  T.forEach((t) => o.push(t.toPrecision(12) + ',' + (4350 - dp(t) + (t > 36 ? dp(t - 36) : 0)).toFixed(4)));
  return o.join('\n');
}
function load(app) { app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', record()); app.click('prism_data_parse'); app.flush(800); }
const HEAD = [['pdf', 'exportPagePDF'], ['png', 'exportPagePNG'], ['csv', 'exportPageCSV'], ['json', 'exportPageJSON'], ['copy', 'copyPageResults']];

module.exports = [
  {
    name: 'IG1 PRiSM: a default typed with its unit is entered on Enter and stays a default when it is taken back; a rate typed with its unit goes into the rate table, a length is refused',
    wp: WP, opts: { console: 'capture' },
    run(app, assert) {
      const W = app.win; load(app);
      const src = (k) => W.PRiSM_getWell().provenance[k], val = (k) => W.PRiSM_getWell()[k], el = (k) => app.el('prism_well_' + k);
      const h0 = val('h'); assert.strictEqual(src('h'), 'default');
      ['50 m', h0 + ' m', '7 b'].forEach((t) => {
        typeOver(app, el('h'), t); assert.ok(box(app), t); leave(app, el('h'));                    // the box takes the focus: the field is left
        assert.strictEqual(src('h'), 'default', t + ': the box is open');
        app.key(boxIn(app), 'Escape'); app.flush(300); leave(app, el('h'));
        assert.deepStrictEqual([src('h'), val('h'), el('h').value], ['default', h0, String(h0)], t + ': taken back');
      });
      typeOver(app, el('h'), '12.8016 m'); app.key(boxIn(app), 'Enter'); app.flush(300);
      assert.strictEqual(src('h'), 'user'); near(assert, val('h'), 42, '12.8016 m', 1e-6);
      const rw = val('rw'); assert.strictEqual(src('rw'), 'default'); typeOver(app, el('rw'), String(rw)); leave(app, el('rw'));
      assert.deepStrictEqual([src('rw'), val('rw')], ['user', rw], 'the default typed again');
      // the rate table: the digits before the unit and a value taken back send nothing; Enter sends the change once
      const seen = [], cell = (i, k) => app.findAll('input[data-mrate-i="' + i + '"]').filter((e) => e.getAttribute('data-mrate-k') === k)[0];
      W.addEventListener('prism:period-changed', (e) => { if (e.detail && e.detail.source === 'rates') seen.push(e.detail.period); });
      app.click('prism_mrate_add'); app.input(cell(0, 'q'), '1450'); app.click('prism_mrate_add'); app.input(cell(1, 't'), '36'); app.flush(300);
      const n = seen.length, k0 = W.PRiSM_state.semilog.k; assert.strictEqual(W.PRiSM_state.semilog.method, 'horner');
      typeOver(app, cell(0, 'q'), '9 m'); assert.ok(box(app)); app.key(boxIn(app), 'Escape'); app.flush(300);
      assert.deepStrictEqual([seen.length, cell(0, 'q').value, W.PRiSM_state.semilog.k], [n, '1450', k0], 'taken back');
      typeOver(app, cell(0, 'q'), '9 m'); app.key(boxIn(app), 'Enter'); assert.ok(box(app), 'a length is no rate: refused'); assert.strictEqual(seen.length, n);
      app.key(boxIn(app), 'Escape'); app.flush(300);
      // 6.4: the head of the table says what is entered (oil here), so a rate is taken with its unit: 461.07 m3/d = 2,900 STB/d
      typeOver(app, cell(0, 'q'), '461.0697 m3/d'); app.key(boxIn(app), 'Enter'); app.flush(300); near(assert, parseFloat(cell(0, 'q').value), 2900, '461.07 m3/d', 1e-4);
      const n2 = seen.length; assert.strictEqual(n2, n + 1, 'said once'); app.input(cell(0, 'q'), '2900'); app.flush(300);
      near(assert, W.PRiSM_state.semilog.k, 2 * k0, 'twice the rate, twice the permeability', 1e-9); assert.strictEqual(seen.length, n2 + 1, 'said once');
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'IG2 PRiSM: the five header buttons give the analysis; without data, and in DFIT without a result, they say so and write nothing',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win; app.openPRiSM(); app.gotoTab(1); app.flush(200); app.click('prism_data_clear'); app.flush(200);
      let doc = null, clip = null; W.__reportOverride = (t, h) => { doc = [t, h]; };
      try { W.navigator.clipboard = { writeText: (x) => { clip = x; return Promise.resolve(); } }; } catch (e) { /* read only */ }
      const st = () => txt(app.el('prism_status'));
      const press = async (fn) => { doc = null; clip = null; app.el('prism_status').textContent = ''; const n = app.downloads.length; W[fn](); await app.flushAsync(400); return app.downloads.slice(n); };
      for (const [k, fn] of HEAD) { const d = await press(fn); assert.ok(/No data loaded/.test(st()), k + ': ' + st()); assert.ok(!d.length && !doc && !clip, k); }
      load(app); W.PRiSM_setWell({ q: 1450, B: 1.28, mu: 0.9, h: H, phi: 0.19, ct: 1.4e-5, rw: 0.354, pi: 4350 }, { source: 'user' }); app.flush(300);
      for (const [k, fn] of HEAD) {
        const d = await press(fn); assert.ok(!/No data|Nothing|failed/.test(st()), k + ': ' + st());
        if (k === 'pdf') assert.match(doc[0], /^Well Test Analysis/); else if (k === 'copy') { if (clip) assert.match(clip, /^Well Test Analysis/); } else if (k !== 'png') { assert.strictEqual(d.length, 1, k); assert.ok(/prism/i.test(d[0].filename || d[0].name || ''), k); }
      }
      W.PRiSM.setMode('dfit'); app.flush(300);
      for (const [k, fn] of HEAD) { if (k === 'png') continue; const d = await press(fn); assert.match(st(), /^Nothing to export yet: load a record for this mode and press ▶ Analyse first\.$/, k); assert.ok(!d.length && !doc && !clip, k); }
      W.PRiSM_dfit_ui.loadDemo('reference'); app.flush(300); W.PRiSM_dfit_ui.runFast('test'); app.flush(300);
      for (const [k, fn] of HEAD) {
        const d = await press(fn); assert.ok(!/No data|Nothing|failed/.test(st()), 'dfit ' + k + ': ' + st());
        if (k === 'pdf') { assert.match(doc[0], /^DFIT interpretation/); assert.match(txt({ textContent: doc[1].replace(/<[^>]+>/g, ' ') }), /Closure 7,003 psia/); }
        if (k === 'csv' || k === 'json') assert.strictEqual(d.length, 1, 'dfit ' + k);
      }
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'IG3 Test Data Sheet: meter readings with a choke change: 600 bbl in one period; after the split 100 + 400, and the 100 bbl metered over the change are named; the site pressure moves none',
    wp: WP,
    run(app, assert) {
      // meter readings every 2 h, only pressures between them; choke 16 to 24 at 4 h. Oil 100 bbl per 2 h, then 200
      const m = [1000, null, 1100, null, 1200, null, 1400, null, 1600], rows = m.map((v, i) => Object.assign({ t: i, choke_64: i < 4 ? 16 : 24, whp_psig: 900 - i }, v == null ? {} : { oil: { mode: 'meter', m1_bbl: v } }));
      app.storage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows })); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: { tl_oilmode: 'meter', tl_gasmode: 'none', tl_watmode: 'none' } }));
      at(app, 'testlog'); const S = () => plain(app.win.WTS_state.testlog.periods), sum = () => S().reduce((a, p) => a + (p.cum.oil_stb || 0), 0), one = sum();
      near(assert, one, 600, 'one period: all the meter moved'); assert.strictEqual(S().length, 1); assert.match(txt(app.el('tl_res')), /P1 holds 2 choke sizes \(16, 24 \/64 in\)/);
      app.click(app.el('tl_ck_split')); app.flush(50);
      const two = S(); assert.deepStrictEqual(two.map((p) => [p.id, p.t0]), [['P1', 0], ['P2', 4]]); assert.ok(!/choke sizes/.test(txt(app.el('tl_res'))));
      assert.deepStrictEqual(two.map((p) => Math.round(p.cum.oil_stb * 1e6) / 1e6), [100, 400]);
      assert.match(txt(app.el('tl_ftable')), /Oil metered between row 3 \(P1\) and the start of P2 \(row 5\), 100\.0 STB in 2\.00 h, is in no period's cumulative/, 'the barrels over the change are named');
      assert.ok(app.win.WTS_baseConditions.patm.set(12.1).ok); app.win.calcTestLog(); app.flush(50); assert.deepStrictEqual(S().map((p) => p.cum.oil_stb), two.map((p) => p.cum.oil_stb), 'no cumulative follows the site pressure');
      app.click(app.el('tl_ck_undo')); app.flush(50); assert.strictEqual(sum(), one); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG4 Well Dynamics: a separator typed as 60 bar is 870.2 psig on Set; taken back, the box holds the run value; Metric and back keep both',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); at(app, 'welldyn'); const P = () => app.win.WTS_welldyn_page.sim(), el = () => app.el('wd_psep'), psig = () => app.win.WTS_units.readInput('wd_psep');
      const p0 = P().state.psep_psig; near(assert, psig(), p0, 'as it opens');
      typeOver(app, el(), '60 b'); assert.ok(box(app)); app.click(app.el('wd_step')); app.key(boxIn(app), 'Escape'); app.flush(50); near(assert, psig(), p0, 'taken back'); assert.strictEqual(P().state.psep_psig, p0);
      typeOver(app, el(), '60 bar'); app.key(boxIn(app), 'Enter'); app.flush(50); near(assert, psig(), 6000 / KPA, '60 bar in the box'); near(assert, P().state.psep_psig, 6000 / KPA, '6.5: Enter sets it, no Set button', 1e-6);
      app.click(app.el('wd_step')); near(assert, P().state.psep_psig, 6000 / KPA, 'set', 1e-6);
      metric(app, true); near(assert, Number(el().value), 6000, 'kPa', 1e-4); near(assert, psig(), 6000 / KPA, 'Metric', 1e-9); app.click(app.el('wd_psep_go')); app.click(app.el('wd_step')); near(assert, P().state.psep_psig, 6000 / KPA, 'set again', 1e-9);
      metric(app, false); near(assert, psig(), 6000 / KPA, 'back', 1e-9);
      // a bean typed in the events card
      app.input(app.el('wd_ev_t'), '5'); app.el('wd_ev_type').value = 'bean'; assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG5 Well Performance: p̄r typed as 200 bar and a station typed in metres; a survey pasted in Metric with the decimal comma; an azimuth taken back stays empty',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); const W = app.win, S = () => W.WTS_wellperf_page.state(), sv = () => plain(S().M.well.survey), cell = (r, c) => app.findAll('#wp_root input[data-t="survey"][data-c="' + c + '"]')[r];
      const paste = (t) => { app.el('wp_pastet_survey').value = t; app.click(app.find('[data-act="pasteok"][data-t="survey"]')); app.flush(100); return txt(app.el('wp_pastemsg_survey')); };
      typeOver(app, app.el('wp_pr'), '200 bar'); app.key(boxIn(app), 'Enter'); app.flush(100); near(assert, S().M.res.pr, 20000 / KPA, 'p̄r');
      assert.match(paste('0\t0\n2000\t0\n10000\t30'), /^✓ 3 station/); assert.deepStrictEqual(sv(), [[0, 0, 0], [2000, 0, 0], [10000, 30, 0]]);
      const az = () => cell(2, 2); assert.strictEqual(az().value, '', 'not given'); typeOver(app, az(), '9 x'); assert.ok(box(app)); app.key(boxIn(app), 'Escape'); app.flush(100);
      assert.strictEqual(az().value, ''); assert.match(txt(app.el('wp_tblw_survey')), /azimuth\) is not given/); assert.deepStrictEqual(sv()[2], [10000, 30, 0]);
      typeOver(app, cell(1, 0), '609.6 m'); assert.ok(box(app)); app.key(boxIn(app), 'Enter'); app.flush(100); near(assert, sv()[1][0], 2000, '609.6 m', 1e-6);
      assert.strictEqual(az().value, '', 'the filled-in azimuth is still not a given one');
      metric(app, true); W.WTS_a11y.decimalComma(true); app.flush(300);
      const t = paste('0\t0\n609,6\t0\n3048\t30,5'); assert.match(t, /^✓ 3 station/, t); const s = sv(); near(assert, s[1][0], 2000, 'm', 1e-6); near(assert, s[2][0], 10000, 'm', 1e-6); assert.strictEqual(s[2][1], 30.5);
      W.WTS_a11y.decimalComma(false); metric(app, false); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG6 Build-up Surveillance: a gauge workbook with Date and Time columns gives the same record with 1,5 on and in Metric',
    wp: WP, opts: { blob: 'binary' },
    async run(app, assert) {
      const c = (v, k, r) => (typeof v === 'number' ? `<c r="${k}${r}"><v>${v}</v></c>` : `<c r="${k}${r}" t="inlineStr"><is><t>${v}</t></is></c>`);
      const rows = [['Date', 'Time', 'Pressure (psig)']]; for (let i = 0; i < 60; i++) rows.push([46023 + Math.floor(i / 24), (i % 24) / 24, 2500.125 + i]);
      const sheet = '<worksheet><sheetData>' + rows.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => c(v, 'ABC'[j], i + 1)).join('') + '</row>').join('') + '</sheetData></worksheet>';
      const E = [{ name: 'xl/workbook.xml', data: '<workbook><sheets><sheet name="Gauge" sheetId="1" r:id="rId1"/></sheets></workbook>' }, { name: 'xl/_rels/workbook.xml.rels', data: '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>' }, { name: 'xl/worksheets/sheet1.xml', data: sheet }];
      at(app, 'buildup'); const b = Uint8Array.from(app.win.WTS_zip.write(app.toWin(E), app.toWin({})));
      const read = async () => {
        Object.defineProperty(app.el('bu_g_file'), 'files', { value: [{ name: 'gauge.xlsx', arrayBuffer: () => Promise.resolve(b.buffer) }], configurable: true });
        app.select('bu_src', 'file'); app.select('bu_g_tz', 'utc'); app.click('bu_g_load'); for (let i = 0; i < 30; i++) await app.flushAsync(1);
        const r = app.win.WTS_buildup.page.mem().record; assert.ok(r, txt(app.el('bu_g_status'))); return [r.n, r.origin_ms, Array.from(r.p), Array.from(r.t)];
      };
      const a = await read(); assert.strictEqual(a[0], 60); near(assert, a[2][0], 2514.821, 'psia of 2,500.125 psig', 1e-6); assert.strictEqual(new Date(a[1]).toISOString().slice(0, 16), '2026-01-01T00:00');
      app.win.WTS_a11y.decimalComma(true); app.flush(300); assert.deepStrictEqual(await read(), a, '1,5 on');
      metric(app, true); assert.deepStrictEqual(await read(), a, 'Metric and 1,5'); app.win.WTS_a11y.decimalComma(false); metric(app, false); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG7 the pages of this release calculate by themselves: an edit leaves no "out of date" mark, and the result on the page follows',
    wp: WP,
    run(app, assert) {
      [['gasdeliv', 'gd_pr', '2000', '#gd_res'], ['oilipr', 'oi_pr', '2500', '#oi_res'], ['gaslift', 'gl_glr', '900', '#gl_res']].forEach(([r, id, v, res]) => {
        at(app, r); const t0 = txt(app.find(res)); app.input(id, v); app.flush(600);
        assert.strictEqual(app.findAll('#pgBody .wts-stale').length, 0, r); assert.notStrictEqual(txt(app.find(res)), t0, r + ' follows');
      });
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG8 k and S of a PRiSM fit whose rates changed since: the import into Well Performance and Well Dynamics says so; of a fit that holds, nothing is added',
    wp: WP,
    run(app, assert) {
      const W = app.win; load(app); W.PRiSM_setWell({ q: 1450, B: 1.28, mu: 0.9, h: H, phi: 0.19, ct: 1.4e-5, rw: 0.354, pi: 4350 }, { source: 'user' }); app.flush(300);
      W.PRiSM_state.model = 'homogeneous'; W.PRiSM_setLastFit(app.toWin({ modelKey: 'homogeneous', kind: 'pressure', source: 'regression', converged: true, r2: 0.9999, params: { Cd: 100, S: 6 }, phys: { k: 85, S: 6, C: 0.01, kh: 85 * H } })); app.flush(300);
      const take = () => {
        example(app, 'oil'); const again = app.find('[data-act="example"][data-ex="oil"]'); if (/again/.test(txt(again))) { app.click(again); app.flush(100); }      // 6.5: over changed inputs an example asks first; without it nothing would differ and no box opens
        W.WTS_takeFrom.menu('wellperf').find((r) => r.id === 'wellperf_prism').run(); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(100); const a = txt(app.el('wp_prismmsg')), k = Number(app.el('wp_ip_k').value);
        at(app, 'welldyn'); W.WTS_welldyn_page.importPrism(); app.flush(50); return [a, W.WTS_welldyn_page.state().note, k, Number(app.el('wd_k').value)];
      };
      const a = take(); assert.match(a[0], /^✓ Imported/); assert.match(a[1], /^Imported \d+ reservoir/); assert.ok(!/out of date/.test(a[0] + a[1])); assert.deepStrictEqual(a.slice(2), [85, 85]);
      W.PRiSM_setWell({ q: 2900 }, { source: 'user' }); app.flush(300); assert.ok(W.PRiSM_getLastFit().stale);
      const b = take(), t = /k and S are of a fit that is out of date in PRiSM\. q changed since this fit: re-run the fit\./; assert.match(b[0], t); assert.match(b[1], t); assert.deepStrictEqual(b.slice(2), [85, 85], 'the values themselves are as before');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'IG9 the deliverability panel says what an empty flow efficiency means: it calculates with 1.0, not with the straight line, and the result names it',
    wp: WP,
    run(app, assert) {
      const W = app.win; load(app); W.PRiSM_setWell({ q: 1450, B: 1.28, mu: 0.9, h: H, phi: 0.19, ct: 1.4e-5, rw: 0.354, pi: 4350 }, { source: 'user' }); app.flush(300);
      const r = W.PRiSM_oilDeliverability({ pr: 4350, pb: 2000, points: [{ q: 1450, pwf: 3600 }] });
      assert.strictEqual(r.ok, true, r.reason); assert.strictEqual(r.input.fe, 1); assert.strictEqual(r.feSource, 'default 1.0');
      const host = W.document.createElement('div'); W.PRiSM_renderDeliverabilityPanel(host); const h = String(host.innerHTML);
      assert.match(h, /id="prism_dl_fe"[^>]*placeholder="1\.0 if left empty"/); assert.ok(!/from straight line/.test(h)); assert.strictEqual(app.errors.length, 0);
    },
  },
];
