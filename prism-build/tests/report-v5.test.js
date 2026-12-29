// Release 5.0 lane L7 — Reports 2.0 through the host patch v5-report-host-patch.js (docs/V5-PLAN.md §3.7, §4.7, §11.2, §11.3; fixture
// _v5-l7-shapes.js). Every test loads the app with hostPatches:['v5-report'] (the integrator applies it with --apply at Wave 3).
//
//   RV1  L7-SNAP-ID: with the patch applied and no new data, the ten page models and the all / daily / final Quick Report bodies keep the
//        Wave-0 pins of report-snapshots.test.js (byte-identical report bodies)
//   RV2  RT_TYPES gains the eight SECTION_TYPES (fixture labels, fixture order); final gains periods, uncert, objectives, samples, quality,
//        signoff in that order; daily gains periods; user templates accept the new types
//   RV3  the new sections on L1 / L2 / L3 fixture-shaped engines: flow-period table with ±U95, budget table, objectives vs achieved,
//        samples, data quality; Metric converts the period rates; the decimal comma formats them; nothing throws on a Wave-0 stub
//   RV4  fingerprint R-FP: L7-FP-UNITS (Imperial = Metric), L7-FP-COMMA (1,5 on = off), L7-FP-EDIT (one digit → other fingerprint);
//        the context is restored; fingerprint() (crypto.subtle) = fingerprintSync() = SHA-256 of canon(model) (independent node hash)
//   RV5  snapshot context (crosscut-48-03): Imperial capture stored as in 4.8 (no ctx), Metric / 1,5 capture carries ctx; a foreign
//        snapshot is marked in the job report; capture on leave (crosscut-48-09) and the opened-but-not-captured list
//   RV6  CSV Number / Unit rule (metering-r05, units-48-05, crosscut-48-05, welltest-48-08, dfit_buildup-19) and quoted host CSV (metering-r04)
//   RV7  job-level model: parts in the same order as the HTML parts of all / daily / final; L7-DOCX end to end on the final template with
//        L1-shaped periods (one table per period table, footer fingerprint = the job fingerprint)
//   RV8  one PDF path: page and job PDFs (popup and the iOS __reportOverride path) carry the fingerprint and, with document settings, the
//        header; page size Letter; a 'report' journal entry
//   RV9  Check report (paste / .docx) says unchanged / changed since export; sign-off records the fingerprint and fills the signoff section
//   RV10 L7-XLSX, retargeted in 5.1 under OD51-1 (fixture _v5x-51-shapes.js SUPERSEDES['L7-XLSX']): the result tables come from WTS_xlsx (the
//        spreadsheet library is not called) with the same sheets and cells; budgets measured (final model, .docx, fingerprint)
'use strict';

const crypto = require('crypto');
const L1 = require('./_v5-l1-shapes.js');
const L7 = require('./_v5-l7-shapes.js');
const SNAP = require('./report-snapshots.test.js');

const WP = 'V5L7';
const OPTS = { hostPatches: ['v5-report'] };
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

// L1 PERIOD-shaped periods (L1-NET-1 net oil 1,117.2 STB/d), a finding, a sample; L2 BUDGET; L3 PLAN objectives.
function installMocks(W, app) {
  const periods = [
    { id: 'C1', kind: 'cleanup', t0: 0, t1: 6, rows: [0, 1, 2], rates: { oil_stbd: 800.4, gas_mscfd: 610.2, water_bwpd: 120 }, gor_scf_stb: 762.4, cum: { oil_stb: 180.1, gas_mscf: 140.3, water_bbl: 31 }, stable: false, u95: null, sepAtSample: null },
    { id: 'F1', kind: 'flow', t0: 6, t1: 18, rows: [3, 4, 5, 6], rates: { oil_stbd: 1117.2, gas_mscfd: 850, water_bwpd: 12.5 }, gor_scf_stb: 760.8, cum: { oil_stb: 558.6, gas_mscf: 425, water_bbl: 6.25 }, stable: true,
      u95: { oil_pct: 1.8, gas_pct: 2.6, gor_pct: 3.2, basis: 'perturb' }, sepAtSample: { sep_psig: 150, sep_F: 95, gor_scf_stb: 760.8, stable: true } },
    { id: 'B1', kind: 'shutin', t0: 18, t1: 42, rows: [7, 8], rates: { oil_stbd: null, gas_mscfd: null, water_bwpd: null }, gor_scf_stb: null, cum: { oil_stb: 0, gas_mscf: 0, water_bbl: 0 }, stable: null, u95: null, sepAtSample: null },
  ];
  W.WTS_testlog = app.toWin({ VERSION: 'mock' });
  W.WTS_testlog.periods = () => app.toWin(periods);
  W.WTS_testlog.validate = () => app.toWin([{ code: 'TIME_GAP', severity: 'warn', rows: [4, 5], text: '2.5 h between readings 4 and 5', provisional: false },
    { code: 'CHOKE_RATE', severity: 'info', rows: [6], text: 'rate 9 % above the choke estimate', provisional: true }]);
  W.WTS_testlog.reportModel = () => app.toWin({ head: ['Time', 'Choke', 'WHP'], units: ['h', '1/64 in', 'psig'], rows: [['6.0', '32', '1450'], ['18.0', '32', '1440']] });
  W.WTS_testlog.samples = () => app.toWin([{ id: 'S-01', kind: 'oil', t: 17.5, sepAtSample: { sep_psig: 150, sep_F: 95, gor_scf_stb: 760.8, stable: true } }]);
  W.WTS_state = W.WTS_state || {};
  W.WTS_state.uncert = app.toWin({ oil: { ok: true, U95_pct: 1.8, k: 2, basis: 'liquid-meter', verified: false, label: 'screening estimate — input uncertainties are your judgement',
    rows: [{ name: 'Meter factor', u_pct: 0.5, S: 1, contrib: 0.25, share: 0.077 }, { name: 'BS&W', u_pct: 1.7, S: -1, contrib: 2.89, share: 0.892 }, { name: 'CTL', u_pct: 0.3, S: 1, contrib: 0.09, share: 0.028 }] } });
  W.PRiSM_state = W.PRiSM_state || app.toWin({});
  W.PRiSM_state.design = app.toWin({ plan: { ok: true, objectives: [{ kind: 'radial', t_h: 9, met: true, P10_h: 8, P50_h: 12, P90_h: 20, method: 'forward', verified: false },
    { kind: 'rinv', t_h: 30, met: false, P10_h: 18, P50_h: 30, P90_h: 48, method: 'forward', verified: false }] } });
  return periods;
}
const td = (v) => '<td class="">' + v + '</td>';
const parts = (html) => (html.match(/<div class="rp-part[^"]*"><span>\d+<\/span>([^<]*)<\/div>/g) || []).map((x) => x.replace(/<[^>]+>\d*<\/span>|<[^>]+>/g, '').replace(/&amp;/g, '&'));

module.exports = [
  {
    name: 'RV1 L7-SNAP-ID: with the patch and no new data, the ten page models and the three Quick Report bodies keep their Wave-0 pins',
    wp: WP, opts: OPTS,
    run(app, assert) {
      assert.deepStrictEqual(app.hostPatches, ['v5-report']);
      assert.ok(app.win.WTS_report && typeof app.win.WTS_report.fingerprint === 'function', 'patch applied');
      SNAP[0].run(app, assert);
      SNAP[1].run(app, assert);
      const snaps = JSON.parse(app.win.localStorage.getItem('wts_report_snapshots') || '{}');
      Object.keys(snaps).forEach((k) => assert.ok(Buffer.byteLength(JSON.stringify(snaps[k])) <= 60 * 1024, 'snapshot ≤ 60 kB per page (plan §4.7 gate): ' + k));
      assert.ok(Object.keys(snaps).length >= 10, 'ten snapshots measured');
    },
  },
  {
    name: 'RV2 RT_TYPES gains the eight fixture section types in order; final / daily gain their sections in the frozen order',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const T = app.win.WTS_reportTemplates, keys = Object.keys(T.types), want = Object.keys(L7.SECTION_TYPES);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(keys.slice(-want.length))), want, 'new types appended in the fixture order');
      want.forEach((k) => assert.strictEqual(T.types[k], L7.SECTION_TYPES[k].label.replace('Prepared / checked / approved', 'Prepared / checked / approved'), 'label ' + k));
      const fin = T.get('final').sections.map((s) => s.type), dly = T.get('daily').sections.map((s) => s.type);
      const newIn = (list) => list.filter((t) => want.indexOf(t) !== -1);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(newIn(fin))), ['periods', 'uncert', 'objectives', 'samples', 'quality', 'signoff'], 'final gains six, in the fixture order');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(newIn(dly))), ['readings', 'periods'].reverse(), 'daily gains periods and, since 6.6, the readings (s2)');
      const id = T.save(app.toWin({ id: 'u_v5', name: 'v5', title: 'v5', sections: want.map((t) => ({ type: t })) }));
      assert.strictEqual(id, 'u_v5');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(T.get('u_v5').sections.map((s) => s.type))), want, 'user template keeps every new type');
    },
  },
  {
    name: 'RV3 new sections on L1 / L2 / L3 fixture-shaped data: periods ±U95, budget, objectives, samples, quality; Metric; decimal comma; stubs',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      // Wave-0 stubs (lane branch) or the built engines with no data (integrated build, 5.0) → nothing, no throw
      ['readings', 'periods', 'uncert', 'objectives', 'samples', 'quality', 'signoff', 'prismExtra'].forEach((t) => assert.deepStrictEqual(Array.from(W.WTS_report.sections(app.toWin({ type: t }))), [], t + ' empty on a stub / with no data'));
      installMocks(W, app);
      const fin = W.WTS_reportParts.job({ template: 'final' });
      assert.ok(fin, 'final report has content from the new sections alone');
      const P = parts(fin.html);
      ['Flow periods and stabilised rates', 'Rate uncertainty', 'Objectives and results', 'Samples', 'Data quality'].forEach((t) => assert.ok(P.indexOf(t) !== -1, 'part ' + t + ' in ' + P.join(' | ')));
      assert.ok(P.indexOf('Flow periods and stabilised rates') < P.indexOf('Rate uncertainty') && P.indexOf('Rate uncertainty') < P.indexOf('Objectives and results'), 'template order');
      const h = fin.html;
      assert.ok(h.includes(td('1,117.2')) && h.includes(td('850')) && h.includes(td('±1.8 %')) && h.includes(td('±2.6 %')), 'F1 rates and ±U95 (L1-NET-1 1,117.2 STB/d)');
      assert.ok(/Oil \(STB\/d\)|Oil \(BPD\)/.test(h), 'imperial rate unit');
      assert.ok(h.includes('Meter factor') && h.includes('89.2 %') && h.includes('provisional'), 'budget share 0.892 → 89.2 %, provisional label');
      assert.ok(h.includes('Radial flow') && h.includes('P50 12 h (P10–P90 8–20 h)') && h.includes('longest shut-in 24 h'), 'objectives vs achieved');
      // radial: 24 ≥ P90 20 → met (P90); rinv: 24 < P50 30, ≥ P10 18 → partly (P10)
      assert.ok(h.includes('met (P90)') && h.includes('partly (P10)'), 'statuses from the longest shut-in 24 h');
      assert.ok(h.includes('S-01') && h.includes(td('150')) && h.includes('TIME_GAP: 2.5 h between readings 4 and 5') && h.includes('CHOKE_RATE') && h.includes('(provisional)'), 'samples + findings');
      const dly = W.WTS_reportParts.job({ template: 'daily' });
      assert.ok(dly && parts(dly.html).indexOf('Flow periods') !== -1, 'daily: periods');
      // Metric: 1,117.2 STB/d = 177.62 m³/d (0.158987 m³/bbl)
      W.WTS_units.setSystem('metric'); app.flush(20);
      const hm = W.WTS_reportParts.job({ template: 'final' }).html;
      const m3 = 1117.2 * 0.158987294928;
      assert.ok(/Oil \(m³\/d\)/.test(hm), 'metric unit label');
      assert.ok(hm.includes(td(m3.toFixed(2))), 'metric rate ' + m3.toFixed(2));
      W.WTS_units.setSystem('imperial'); app.flush(20);
      W.WTS_a11y.decimalComma(true); app.flush(20);
      const hc = W.WTS_reportParts.job({ template: 'final' }).html;
      assert.ok(/<td class="">1[ .\u202f\u00a0]?117,2<\/td>/.test(hc), 'decimal comma: ' + (hc.match(/<td class="">1.?117.2<\/td>/) || ['none'])[0]);
      W.WTS_a11y.decimalComma(false); app.flush(20);
    },
  },
  {
    name: 'RV4 fingerprint R-FP: L7-FP-UNITS, L7-FP-COMMA, L7-FP-EDIT; context restored; subtle = sync = independent SHA-256 of canon',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_report;
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50);
      const imp = await R.fingerprint();
      assert.strictEqual(imp.algo, 'sha256');
      const canon = R.canon(R.canonicalModel());
      assert.strictEqual(imp.full, sha(canon), 'crypto.subtle digest = node SHA-256 of canon(model)');
      assert.strictEqual(R.sha256(canon), imp.full, 'synchronous SHA-256 = crypto.subtle');
      assert.deepStrictEqual(Object.assign({}, R.fingerprintSync()), Object.assign({}, imp), 'fingerprintSync = fingerprint');
      assert.strictEqual(R.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'SHA-256("") (FIPS 180-4)');
      assert.strictEqual(R.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'SHA-256("abc")');
      const long = 'x'.repeat(1000) + 'é漢';
      assert.strictEqual(R.sha256(long), sha(long), 'multi-block UTF-8');
      const shownImp = W.collectPageReport(app.el('pgBody'), { charts: false });
      // L7-FP-UNITS
      W.WTS_units.setSystem('metric'); app.flush(50);
      const shownMet = W.collectPageReport(app.el('pgBody'), { charts: false });
      assert.notStrictEqual(JSON.stringify(shownMet.results), JSON.stringify(shownImp.results), 'the as-shown models differ (Metric text)');
      const met = await R.fingerprint();
      assert.strictEqual(met.hex16, imp.hex16, 'L7-FP-UNITS: same fingerprint in Metric');
      assert.strictEqual(W.WTS_units.getSystem(), 'metric', 'Metric restored');
      const after = W.collectPageReport(app.el('pgBody'), { charts: false });
      assert.strictEqual(JSON.stringify(after.results), JSON.stringify(shownMet.results), 'Metric model restored');
      W.WTS_units.setSystem('imperial'); app.flush(50);
      // L7-FP-COMMA
      W.WTS_a11y.decimalComma(true); app.flush(50);
      const dc = await R.fingerprint();
      assert.strictEqual(dc.hex16, imp.hex16, 'L7-FP-COMMA: same fingerprint with 1,5');
      assert.strictEqual(W.WTS_a11y.decimalComma(), true, 'decimal comma restored');
      W.WTS_a11y.decimalComma(false); app.flush(50);
      // L7-FP-EDIT: one changed digit in the model → another fingerprint
      const m = JSON.parse(JSON.stringify(R.canonicalModel()));
      let hit = false;
      m.results.forEach((s) => s.items.forEach((it) => { if (!hit && it.type === 'kv' && /^\d/.test(it.value)) { it.value = it.value.replace(/\d(?=\D*$)/, (d) => String((+d + 9) % 10)); hit = true; } }));
      assert.ok(hit, 'a numeric result edited');
      const ed = await R.fingerprint(app.toWin(m));
      assert.notStrictEqual(ed.hex16, imp.hex16, 'L7-FP-EDIT: one digit → different fingerprint');
      assert.strictEqual(R.check(imp.hex16).state, 'unchanged');
      // the date is not covered: the same model at another time → same fingerprint
      const m2 = R.canonicalModel(); m2.date = 'another day';
      assert.strictEqual((await R.fingerprint(m2)).hex16, imp.hex16, 'date excluded');
      // no crypto.subtle → hash16 fallback, labelled (both paths agree)
      const keep = W.crypto;
      try {
        W.crypto = app.toWin({});
        const f = await R.fingerprint(), s = R.fingerprintSync();
        assert.ok(f.algo === 'hash16' && s.algo === 'hash16' && f.hex16 === s.hex16 && /^[0-9a-f]{16}$/.test(f.hex16), 'hash16 fallback');
      } finally { W.crypto = keep; }
    },
  },
  {
    name: 'RV5 snapshot ctx: Imperial as in 4.8, Metric / 1,5 tagged and marked in the job report; capture on leave; opened-not-captured list',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      const snaps = () => JSON.parse(W.localStorage.getItem('wts_report_snapshots') || '{}');
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50); W.WTS_snapshotNow();
      assert.ok(snaps().aga3 && !('ctx' in snaps().aga3), 'Imperial / point capture stored exactly as before (no ctx)');
      app.hook.nav('choke'); app.flush(200);
      W.WTS_units.setSystem('metric'); app.flush(50);
      W.calcChoke(); app.flush(50); W.WTS_snapshotNow();
      assert.deepStrictEqual(snaps().choke.ctx, { units: 'metric', decimalComma: false }, 'Metric capture carries ctx');
      W.WTS_units.setSystem('imperial'); app.flush(50);
      app.hook.nav('home'); app.flush(50);
      const h = W.WTS_reportParts.job({ template: 'all' }).html;
      assert.ok(/Captured in Metric units: the values of this page are shown as captured/.test(h), 'foreign snapshot marked');
      assert.strictEqual((h.match(/Captured in /g) || []).length, 1, 'only the foreign one is marked');
      const jm = W.WTS_report.jobModel({ template: 'all' });
      assert.ok(jm.sections.some((s) => s.page === 'choke' && s.ctx && s.ctx.units === 'metric') && jm.sections.some((s) => s.page === 'aga3' && !s.ctx), 'job model carries ctx per page');
      // capture on leave: an edit then a navigation within the 900 ms debounce
      app.hook.nav('flareghg'); app.flush(200);                 // a live page (a Calculate-button page marks an edited result stale)
      const inp = app.el('pgBody').querySelector('input[type=number]');
      inp.value = String(Number(inp.value || 1) + 1);
      inp.dispatchEvent(new W.Event('input', { bubbles: true }));
      app.flush(100);                                     // < 900 ms
      assert.ok(!snaps().flareghg, 'not captured yet');
      app.hook.nav('home'); app.flush(10);
      assert.ok(snaps().flareghg && snaps().flareghg.results.length, 'captured on leave');
      // opened but never captured
      app.hook.nav('flare'); app.flush(100); app.hook.nav('home'); app.flush(10);
      assert.ok(Array.from(W.WTS_report.viewedNotCaptured()).indexOf('flare') !== -1, 'flare listed as opened, not captured');
      W.WTS_reportTemplates.openPicker(); app.flush(10);
      assert.ok(/Opened this session but not captured/.test(app.el('wts_rt_box').innerHTML), 'the picker lists it');
      W.WTS_reportTemplates.closePicker();
    },
  },
  {
    name: 'RV6 CSV Number / Unit rule on the audit examples; host CSV cells quoted (metering-r04)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      const csv = (items) => W.WTS_resultsToCSV(app.toWin({ title: 'T', subtitle: '', exported: 'x', unitSystem: 'metric', client: [], inputs: [], results: [{ title: 'R', items }] }));
      const row = (text, label) => { const lines = text.trim().split('\r\n'); const l = lines.find((x) => x.indexOf(',' + label + ',') !== -1 || x.indexOf(',"' + label + '",') !== -1); return l; };
      const cases = [
        ['Upstream', '1400.9 psig (9659 kPa(g))', '1400.9', 'psig'],               // metering-r05 companion
        ['Pressure drop', '684 psi (684 kPa) (9,9%)', '684', 'psi'],
        ['Bean area', '0.196 in2 (126,7 mm²)', '0.196', 'in2'],
        ['Velocity inlet / tip', '103 m/s / 205,6 m/s', '', ''],                    // welltest-48-08 composite
        ['Ppc / Tpc', '4620.4 kPa(a) / 202,8 K', '', ''],
        ['Gas mass', '780 kg/hr / 1390 kg/hr / 5049 kg/hr', '', ''],
        ['Range', '0,06886 kPa / 0,1377 kPa [Q1]', '', ''],                          // dfit_buildup-19 tag + composite
        ['Latest skin', '7.55 [B11·A2, B11·K1]', '7.55', ''],
        ['Glycol rate', '120 L/hr (31.88 gal/hr)', '120', 'L/hr'],                  // units-48-05 free text after the unit
        ['Outlet T', '15 °C (+ margin: -1.9 °C)', '15', '°C'],
        ['Gas Rate (Sm³/h)', '4,840', '4840', 'Sm³/h'],                             // crosscut-48-05 unit from the label
        ['Gas Rate (SCF/hr)', '170,966', '170966', 'SCF/hr'],
        ['Gas Rate (MMSCF/D)', '4.103', '4.103', 'MMSCF/D'],
        ['Gas Rate (MSCF/D)', '4,103.2', '4103.2', 'MSCF/D'],
        ['Duration', '3 – 5 minutes', '', ''],                                       // 4.7 crosscut-04 unchanged
        ['Clock', '12:30', '', ''],                                                  // text stays text (the separator is kept)
        ['Elapsed', '00:12:30', '', ''],
        ['Stage', '2nd stage', '', ''],
        ['Separator', '3-phase', '', ''],
        ['Gas Rate 2 (SCF/hr)', '170,966 (4,841 Sm³/h)', '170966', 'SCF/hr'],          // companion right after the number; unit from the label
        ['Ratio', '12.5%', '12.5', '%'],
      ];
      const text = csv(cases.map(([l, v]) => ({ type: 'value', label: l, value: v })));
      cases.forEach(([l, v, n, u]) => {
        const line = row(text, l);
        assert.ok(line, 'row ' + l);
        const cells = []; line.replace(/("(?:[^"]|"")*"|[^,]*)(,|$)/g, (m, c) => { cells.push(c.replace(/^"|"$/g, '').replace(/""/g, '"')); return ''; });
        assert.strictEqual(cells[5], n, l + ' Number (' + line + ')');
        assert.strictEqual(cells[6], u, l + ' Unit (' + line + ')');
      });
      // host exportCSV (AGA-3 page "Export CSV"): a value with a comma stays one cell
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50);
      const before = app.downloads.length;
      const btn = [...app.el('pgBody').querySelectorAll('button')].find((b) => /csv/i.test(b.textContent) && /exportAGA3CSV|exportCSV|aga3/i.test(b.getAttribute('onclick') || ''));
      if (btn) { btn.click(); app.flush(50); }
      const dl = app.downloads.slice(before).find((d) => /aga3_results\.csv/.test(d.name || d.filename || ''));
      assert.ok(dl, 'AGA-3 CSV downloaded');
      const body = String(dl.text || dl.content || dl.data || '');
      body.split('\n').filter(Boolean).forEach((ln) => {
        const n = ln.replace(/"(?:[^"]|"")*"/g, 'Q').split(',').length;
        assert.strictEqual(n, 3, 'three fields per row: ' + ln.slice(0, 100));
      });
    },
  },
  {
    name: 'RV7 job model parts = HTML parts (all / daily / final); L7-DOCX end to end on the final template with L1-shaped periods',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      ['aga3', 'oilgas', 'flareghg', 'gasdeliv'].forEach((r) => { app.hook.nav(r); app.flush(200); if (r === 'aga3') W.calcAGA3(); if (r === 'oilgas') W.calcOilGas(); app.flush(50); W.WTS_snapshotNow(); });
      app.hook.nav('home'); app.flush(20);
      installMocks(W, app);
      ['all', 'daily', 'final'].forEach((t) => {
        const html = W.WTS_reportParts.job({ template: t }).html, jm = W.WTS_report.jobModel({ template: t });
        const mp = []; jm.sections.forEach((s) => { if (mp[mp.length - 1] !== s.part) mp.push(s.part); });
        assert.strictEqual(JSON.stringify(mp), JSON.stringify(parts(html)), t + ': model parts = HTML parts');
      });
      const jm = W.WTS_report.jobModel({ template: 'final', canonical: true });
      const fp = W.WTS_report.fingerprintSync(jm);
      const bytes = W.WTS_docx.build(jm, app.toWin({ date: '2026-12-05T00:00:00Z', fingerprint: { hex16: fp.hex16, algo: fp.algo }, doc: { docNo: 'WT-1', rev: 'A' } }));
      const b = Buffer.from(bytes);
      const findPart = (name) => { let p = 0; while (p + 30 <= b.length && b.readUInt32LE(p) === 0x04034b50) { const size = b.readUInt32LE(p + 18), nl = b.readUInt16LE(p + 26), xl = b.readUInt16LE(p + 28); const nm = b.slice(p + 30, p + 30 + nl).toString(); const d = b.slice(p + 30 + nl + xl, p + 30 + nl + xl + size); if (nm === name) return d.toString('utf8'); p += 30 + nl + xl + size; } return null; };
      const doc = findPart('word/document.xml'), ft = findPart('word/footer1.xml');
      assert.ok(doc && ft, 'parts present');
      const runs = (items) => { let n = 0, prev = ''; items.forEach((i) => { if (i.type === 'table') n++; if (i.type === 'kv' && prev !== 'kv') n++; prev = i.type; }); return n; };
      const tablesInModel = jm.sections.reduce((n, s) => n + runs(s.items), 0) + (jm.client.length ? 1 : 0);
      assert.strictEqual((doc.match(/<w:tbl>/g) || []).length, tablesInModel + (doc.match(/Continued: columns? \d/g) || []).length, 'one w:tbl per model table (+ kv blocks + client), one more for each part of a table that is wider than the page (6.5)');
      assert.ok(doc.includes('1,117.2') && doc.includes('Flow periods and stabilised rates'), 'period table in the .docx');
      assert.ok(ft.includes('Fingerprint ' + fp.hex16), 'footer fingerprint = the job fingerprint');
      // run-snapshot fields (WELL-DESIGN-PLAN §4 hook) ride along outside the fingerprint
      const rf = W.WTS_report.runFields(jm);
      assert.ok(rf && /^v?\d+\.\d/.test(rf.app.ver) && rf.unitSystem === 'imperial' && rf.decimalComma === false && Array.isArray(rf.methods) && rf.fingerprint === fp.hex16, 'run fields ' + JSON.stringify(rf).slice(0, 160));
      const jm2 = JSON.parse(JSON.stringify(jm)); jm2.run.at = 'later'; jm2.run.app.ver = '9.9';
      assert.strictEqual(W.WTS_report.fingerprintSync(app.toWin(jm2)).hex16, fp.hex16, 'run fields are outside the fingerprint');
      // the fingerprint ignores the sign-off section and the capture times
      W.WTS_audit.append(app.toWin({ kind: 'signoff', sign: { role: 'checked', initials: 'CK', fingerprint: fp.hex16 } }));
      assert.strictEqual(W.WTS_report.fingerprintSync(W.WTS_report.jobModel({ template: 'final', canonical: true })).hex16, fp.hex16, 'sign-off does not change the job fingerprint');
    },
  },
  {
    name: 'RV8 one PDF path: page / job PDF (popup and iOS override) carry the fingerprint, header with settings; Letter; journal entry',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50);
      W.exportPagePDF(); app.flush(10);
      const html = app.opened[app.opened.length - 1].html();
      const fp = W.WTS_report.fingerprintSync();
      assert.ok(html.includes('Fingerprint ' + fp.hex16) && html.includes('id="wts-report-fp"'), 'page PDF fingerprint');
      assert.ok(html.includes('size: A4;'), 'A4 by default');
      assert.ok(!/Document WT|class="rp-sec" style="display:flex;gap:14px/.test(html), 'no document header without settings');
      const J = W.WTS_audit.list();
      assert.ok(J.length === 1 && J[0].kind === 'report' && J[0].route === 'aga3' && J[0].text.indexOf(fp.hex16) !== -1, 'journal: report entry with the fingerprint');
      // settings → header + Letter; iOS path: __reportOverride gets the same body
      W.localStorage.setItem('wts_report_job', JSON.stringify({ docNo: 'WT-2026-007', rev: 'C' }));
      W.localStorage.setItem('wtspref_report_doc', JSON.stringify({ company: 'Operator Energy Ltd', pageSize: 'Letter' }));
      let got = null;
      W.__reportOverride = (t, body) => { got = { t, body, doc: W.buildReportHTML(t, body) }; };
      W.exportPagePDF(); app.flush(10);
      assert.ok(got && got.body.includes('Fingerprint ' + fp.hex16) && got.body.includes('Document WT-2026-007 · Revision C') && got.body.includes('Operator Energy Ltd'), 'iOS override body: header + fingerprint');
      assert.ok(got.doc.includes('size: letter;'), 'Letter page size in the iOS document');
      // job report through the iOS path
      W.WTS_snapshotNow(); app.hook.nav('home'); app.flush(10);
      got = null;
      assert.strictEqual(W.WTS_exportJobReport({ template: 'all' }), true, 'synchronous true');
      const jfp = W.WTS_report.fingerprintSync(W.WTS_report.jobModel({ template: 'all', canonical: true }));
      assert.ok(got && got.body.includes('Fingerprint ' + jfp.hex16) && got.body.includes('template'), 'job PDF fingerprint');
      W.__reportOverride = undefined;
    },
  },
  {
    name: 'RV9 Check report: unchanged / changed since export (paste and .docx); sign-off stores the fingerprint and fills the signoff section',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_report;
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50);
      const fp = R.fingerprintSync().hex16;
      assert.strictEqual(R.check('Fingerprint ' + fp).state, 'unchanged', 'pasted footer text');
      assert.strictEqual(R.check('nothing here').state, 'none');
      W.exportPagePDF(); app.flush(10);
      const d = W.document.getElementById('a_hw') || app.el('pgBody').querySelector('input[type=number]');
      d.value = String(Number(d.value) * 1.1); d.dispatchEvent(new W.Event('input', { bubbles: true })); W.calcAGA3(); app.flush(50);
      const c = R.check(fp);
      assert.strictEqual(c.state, 'changed', c.msg);
      assert.ok(/Changed since export/.test(c.msg) && c.journal && c.journal.kind === 'report', 'the journal knows the export');
      // .docx: the footer fingerprint is read from the file
      const bytes = W.WTS_docx.build(R.canonicalModel(), app.toWin({ date: '2026-12-05T00:00:00Z', fingerprint: R.fingerprintSync() }));
      const file = new W.File([Buffer.from(bytes).toString('latin1')], 'r.docx');
      file.arrayBuffer = async () => Uint8Array.from(bytes).buffer;
      const r = await R.checkFile(file);
      assert.strictEqual(r.state, 'unchanged', r.msg);
      // sign-off
      const s = R.sign(app.toWin({ role: 'prepared', initials: 'JQ', note: 'ok' }));
      assert.ok(s.ok && s.entry.sign.fingerprint === R.fingerprintSync().hex16, 'sign-off stores the current fingerprint');
      assert.strictEqual(R.sign(app.toWin({ role: 'x', initials: 'JQ' })).code, 'BAD_SIGNOFF');
      app.hook.nav('home'); app.flush(10);
      const fin = W.WTS_reportParts.job({ template: 'final' });
      assert.ok(fin && fin.html.includes('Prepared / checked / approved') && fin.html.includes(td('JQ')), 'signoff section in the final report');
      // the dialog opens from the picker and paints every tab
      R.openDialog('check'); app.flush(5);
      assert.ok(/Check report/.test(app.el('wts_v5r_box').innerHTML) && /edit detection/i.test(app.el('wts_v5r_box').innerHTML));
      ['doc', 'sign', 'journal'].forEach((t) => { app.el('wts_v5r_box').querySelector('[data-k="' + t + '"]').click(); app.flush(2); });
      assert.ok(/Journal unchanged since it was written/.test(app.el('wts_v5r_box').innerHTML), 'journal tab');
      R.closeDialog();
      assert.ok(!W.document.getElementById('wts_v5r_ov'), 'closed');
    },
  },
  {
    name: 'RV10 L7-XLSX (superseded under OD51-1): result tables from WTS_xlsx, the library not called; budgets: final model, .docx, fingerprint',
    wp: WP, opts: { hostPatches: ['v5-report', 'v51-xlsx'], blob: 'binary' },
    async run(app, assert) {
      const W = app.win;
      const S51 = require('./_v5x-51-shapes.js');
      assert.ok(S51.SUPERSEDES && /WTS_xlsx/.test(S51.SUPERSEDES['L7-XLSX']), 'the 5.1 fixture supersedes L7-XLSX (OD51-1)');
      installMocks(W, app);
      let calls = 0;
      W.PRiSM_loadXLSX = () => { calls++; return W.Promise.reject(new W.Error('the library must not be used')); };
      const r = await W.WTS_report.exportXLSX(app.toWin({ template: 'final' }));
      assert.strictEqual(calls, 0, 'the spreadsheet library is not called');
      assert.ok(r && r.ok && r.writer === 'WTS_xlsx' && r.sheets.indexOf('Info') !== -1 && r.sheets.some((n) => /Flow periods/.test(n)), 'sheets ' + (r && r.sheets && r.sheets.join(',')));
      const rd = await W.WTS_xlsx.read(r.bytes);
      const per = rd.sheets[r.sheets.find((n) => /Flow periods/.test(n))];
      assert.deepStrictEqual(JSON.parse(JSON.stringify(per[2].slice(0, 5))), ['F1', 'flow', '6', '18', '1,117.2'], 'period row');
      assert.ok(rd.sheets.Info.some((row) => row[0] === 'Fingerprint' && /^[0-9a-f]{16}$/.test(row[1])), 'Info sheet with the fingerprint');
      assert.ok(W.WTS_audit.list().some((e) => /^\.xlsx exported, fingerprint [0-9a-f]{16}$/.test(e.text)), 'journal line kept');
      // budgets (vm harness; the plan's are for Chromium)
      // best of 5 per step: scheduler / GC noise on a shared runner only adds time, so the minimum is the cost (budgets unchanged)
      const best = (fn) => { let out, ms = Infinity; for (let k = 0; k < 5; k++) { const t0 = Date.now(); const r = fn(); ms = Math.min(ms, Date.now() - t0); if (k === 0) out = r; } return { out, ms }; };
      const bm = best(() => W.WTS_report.jobModel({ template: 'final', canonical: true })), jm = bm.out, tModel = bm.ms;
      const tDocx = best(() => W.WTS_docx.build(jm, app.toWin({ date: '2026-12-05T00:00:00Z' }))).ms;
      const tFp = best(() => W.WTS_report.fingerprintSync(jm)).ms;
      console.log('[report-v5] final model ' + tModel + ' ms, .docx ' + tDocx + ' ms, fingerprint ' + tFp + ' ms');
      assert.ok(tModel < 1500 && tDocx < 3000 && tFp < 1000, 'within 5× the plan budgets in the vm harness');
    },
  },
  {
    name: 'RV11 PRiSM report: CSV dt_hr / q unit / t_hr (prism-10); PDF fingerprint + journal; straight-line warnings carried (prism-15 re-check)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      app.openPRiSM();
      app.seedSample();
      W.PRiSM_setWell(app.toWin({ pi: 4200, testType: 'drawdown', q: 850, Bo: 1.25, mu_o: 1.1, ct: 1.2e-5, h: 35, phi: 0.18, rw: 0.354, fluidType: 'oil' }), app.toWin({ source: 'sample' }));
      const fit = { modelKey: 'homogeneous', kind: 'pressure', source: 'regression', params: { Cd: 80, S: 2.5 }, phys: { k: 45.0, kh: 1575, C: 8.48e-4, Cd: 80, S: 2.5 },
        r2: 0.99999, rmse: 0.31, aic: -120.4, iterations: 7, converged: true, scales: { A: 104.78, B: 39854 }, pRef: 4200, pRefSource: 'pi' };
      W.PRiSM_state.model = 'homogeneous'; W.PRiSM_state.params = app.toWin(fit.params); W.PRiSM_setLastFit(app.toWin(fit));
      const SL = { ok: true, method: 'mdh', methodLabel: 'MDH (drawdown semilog)', m: 120.7, kh: 1575, k: 45.0, p1hr: 3340.9, S: 2.5,
        window: { t0: 10, t1: 120 }, line: { kind: 'mdh', m: -120.7, b: 3340.9, t0: 10, t1: 120 }, warnings: ['Straight line before the end of storage — check the window'] };
      W.PRiSM_state.semilog = app.toWin(SL);
      const r = W.PRiSM_buildReportCSV();
      assert.strictEqual(r.text.split('\n')[0], 'dt_hr,p_psia,q_stb_d,dp_psi,dp_deriv_psi,model_dp_psi,model_dp_deriv_psi,residual_psi,t_hr');
      const last = r.rows[r.rows.length - 1];
      assert.strictEqual(last.length, 9);
      const a = W.PRiSM_getAnalysisData(W.PRiSM_dataset);
      assert.ok(Number.isFinite(last[8]) && Math.abs(last[8] - a.tAbs[a.tAbs.length - 1]) < 1e-9, 't_hr = the test time of the sample (' + last[8] + ')');
      // gas: Mscf/d
      W.PRiSM_setWell(app.toWin({ fluidType: 'gas' }), app.toWin({ source: 'user' }));
      assert.ok(/,q_mscf_d,/.test(W.PRiSM_buildReportCSV().text.split('\n')[0]), 'gas rate unit');
      W.PRiSM_setWell(app.toWin({ fluidType: 'oil' }), app.toWin({ source: 'user' }));
      W.PRiSM_state.semilog = app.toWin(SL);                // a well change may clear the line; set it again
      // PDF: fingerprint line + journal; the straight-line warning is in the PDF and in the job model
      const before = app.opened.length;
      W.PRiSM_exportReport();
      const html = app.opened.length > before ? app.opened[app.opened.length - 1].html() : '';
      const fp = W.WTS_report.fingerprintSync(W.PRiSM_reportFingerprintModel());
      assert.ok(html.includes('Fingerprint ' + fp.hex16), 'PRiSM PDF fingerprint');
      assert.ok(html.includes('Straight line before the end of storage'), 'straight-line warning in the PRiSM PDF');
      const J = W.WTS_audit.list().filter((e) => e.route === 'prism');
      assert.ok(J.length >= 1 && J[J.length - 1].text.indexOf(fp.hex16) !== -1, 'journal entry');
      const jm = W.WTS_report.jobModel({ template: 'final' });
      const ps = jm.sections.filter((x) => x.type === 'prism')[0];
      assert.ok(ps && ps.items.some((i) => i.type === 'note' && /Straight line before the end of storage/.test(i.text)), 'warning in the job model PRiSM section');
      assert.ok(ps.items.some((i) => i.type === 'kv' && /^Permeability k$/.test(i.label) && /^45 md$/.test(i.value)), 'k row in the job model: ' + JSON.stringify(ps.items.slice(0, 3)));
      // field units only: the PRiSM fingerprint does not move with the display system
      W.WTS_units.setSystem('metric'); app.flush(20);
      assert.strictEqual(W.WTS_report.fingerprintSync(W.PRiSM_reportFingerprintModel()).hex16, fp.hex16, 'PRiSM fingerprint independent of Metric');
      W.WTS_units.setSystem('imperial'); app.flush(20);
    },
  },
  {
    name: 'RV12 Quick Report layer (30): sign-off block from the journal (nothing without sign-offs); the iOS PDF override path when the job report fails',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, Q = W.WTS_quickReport;
      const base = Q.preview();
      assert.ok(base.indexOf('Prepared / checked / approved') === -1 && Q.availableModules().indexOf('signoff') === -1, 'no block without sign-offs');
      W.WTS_audit.append(app.toWin({ kind: 'signoff', sign: { role: 'approved', initials: 'AP', fingerprint: '00112233aabbccdd' } }));
      const h = Q.preview();
      assert.ok(h.indexOf('Prepared / checked / approved') !== -1 && h.indexOf('>AP<') !== -1 && h.indexOf('00112233aabbccdd') !== -1, 'sign-off block');
      assert.ok(Q.availableModules().indexOf('signoff') !== -1);
      // the host job report throws → legacy layer; on iOS it goes to the PDF override (one path), never a print window
      const keep = W.WTS_exportJobReport;
      let got = null; const opened = app.opened.length;
      W.WTS_exportJobReport = () => { throw new Error('boom'); };
      W.__reportOverride = (t, body) => { got = { t, body }; };
      try {
        const r = Q.generate();
        assert.ok(r && r.method === 'override' && got && /Prepared \/ checked \/ approved/.test(got.body) && !/qr-controls/.test(got.body), 'override received the body');
        assert.strictEqual(app.opened.length, opened, 'no print window on the override path');
      } finally { W.WTS_exportJobReport = keep; W.__reportOverride = undefined; }
    },
  },
  {
    name: 'RV13 canonical re-collection over the ten RS1 pages (+ chokecnv, outside the unit re-run list → as shown + ctx): fingerprint equal in every context, page restored; job fingerprint invariant',
    wp: WP, opts: OPTS, timeoutMs: 240000,
    async run(app, assert) {
      const W = app.win, R = W.WTS_report;
      const PAGES = { aga3: 'calcAGA3', oilgas: 'calcOilGas', choke: 'calcChoke', gascalc: 'calcGasVel', seprate: 'calcSepRate',
        flareghg: null, esdhi: '#wts_esdhi_calc', hydrate: null, gasdeliv: null, oilipr: null, chokecnv: null };
      const shown = () => JSON.stringify(W.collectPageReport(app.el('pgBody'), { charts: false }).results);
      const ctxs = [['metric', false], ['imperial', true], ['metric', true]];
      const set = (u, dc) => { W.WTS_units.setSystem(u); app.flush(30); W.WTS_a11y.decimalComma(dc); app.flush(30); };
      for (const r of Object.keys(PAGES)) {
        app.hook.nav(r); app.flush(200);
        if (PAGES[r] && PAGES[r][0] === '#') { app.click(PAGES[r].slice(1)); app.flush(50); }
        else if (PAGES[r] && typeof W[PAGES[r]] === 'function') { W[PAGES[r]](); app.flush(50); }
        const base = R.fingerprintSync();
        const asIs = r === 'chokecnv';   // a host page outside the unit re-run list (and not a Round-5 page): taken as shown + ctx
        for (const [u, dc] of ctxs) {
          set(u, dc);
          const before = shown();
          const f = R.fingerprintSync();
          if (asIs) assert.notStrictEqual(f.hex16, base.hex16, r + ' ' + u + (dc ? ' 1,5' : '') + ': taken as shown, tagged with its context');
          else assert.strictEqual(f.hex16, base.hex16, r + ' ' + u + (dc ? ' 1,5' : '') + ': same fingerprint as Imperial');
          app.flush(30);
          assert.strictEqual(shown(), before, r + ' ' + u + (dc ? ' 1,5' : '') + ': the shown page is restored');
          assert.strictEqual(W.WTS_units.getSystem(), u); assert.strictEqual(W.WTS_a11y.decimalComma(), dc);
          set('imperial', false);
        }
        W.WTS_snapshotNow();
      }
      // job fingerprint with the L1 / L2 / L3 shaped sections, rates and the ten snapshots: invariant over the display context
      installMocks(W, app);
      app.hook.nav('home'); app.flush(30);
      const job = () => R.fingerprintSync(R.jobModel({ template: 'final', canonical: true })).hex16;
      const j0 = job();
      for (const [u, dc] of ctxs) { set(u, dc); assert.strictEqual(job(), j0, 'job fingerprint ' + u + (dc ? ' 1,5' : '')); set('imperial', false); }
      // the active page captured in Metric is re-collected canonically: same job fingerprint as its Imperial capture
      app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); app.flush(50);
      set('metric', false); W.WTS_snapshotNow();
      assert.ok(JSON.parse(W.localStorage.getItem('wts_report_snapshots')).aga3.ctx, 'aga3 captured in Metric');
      assert.strictEqual(job(), j0, 'job fingerprint unchanged with the active page captured in Metric');
      set('imperial', false);
    },
  },
];
