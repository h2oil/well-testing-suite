// prism-build/tests/historian-page66.test.js — the Historian page in one bar and four panes (release 6.6, docs/UI-PLAN.md 5.4).
//   HP1  tabs, panes, one switch of ranges; every card of 6.4 is there with its heading; the report is read from every tab alike
//   HP2  the tags panel: groups by where a tag comes from, search, first choice WHP · gas rate · tank pressure, values without the list written anew
//   HP3  PDF ▾: the samples on show and the backups; a message is said on the tab that is open
//   HP4  a value that waits for its button stays, is named, and is said when the page is left
//   HP5  a zoomed window is none of the ranges; a wrong custom range is refused at its fields
'use strict';
const OPTS = { exact: true, viewport: { width: 1440, height: 900 }, clientWidth: 900 };
const T0 = Date.UTC(2026, 10, 2, 9, 0, 0);
const settle = async (app, n) => { for (let i = 0; i < (n || 40); i++) { app.flush(50); await Promise.resolve(); await new Promise((r) => setImmediate(r)); } };
async function open(app, rows) {
  const H = app.win.WTS_historian;
  app.win.Date.now = () => T0;
  if (rows) { H.record(rows); await H.flush(); }
  app.hook.nav('historian'); await settle(app);
  return H;
}
const row = (tag, v, unit, device, k) => ({ tag, v, unit, device: device || 'modbus-1', t: T0 - 60000 * (k || 1), q: 'good' });
const WELL = [row('AAA', 1, 'bbl'), row('CALC_GAS_RATE', 1150, 'Mscf/d'), row('STP', 145, 'psig'), row('WHP', 848, 'psig'), row('WHT', 142, 'degF'), row('whp', 3000, 'psig', 'form'), row('DEMO.WHP', 900, 'psig', 'demo')];
const txt = (app, s) => String((app.find(s) || {}).textContent || '').replace(/\s+/g, ' ').trim();
module.exports = [
  {
    name: 'HP1 one bar, four panes; every card keeps its heading and the report is the same from every tab', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      await open(app, WELL);
      const tabs = app.findAll('#hist_bar [role="tab"]').map((b) => b.getAttribute('data-wts-tab'));
      assert.deepStrictEqual(tabs, ['trend', 'table', 'restore', 'storage']);
      const titles = app.findAll('#hist_root .card-title, #hist_root .rbox-title').map((e) => e.textContent.trim());
      ['Historian status', 'Trend', 'Data table', 'Export and restore', 'Storage and retention', 'Historian summary', 'Tag logging status'].forEach((t) => assert.ok(titles.includes(t), t));
      const model = () => JSON.stringify(app.win.WTS_report && app.win.WTS_report.page ? app.win.WTS_report.page() : app.win.WTS_reportModel.page()).replace(/"(generated|at|date|savedAt)":"[^"]*"/g, '');
      const m0 = model(); assert.ok(/Export format/.test(m0) && /Tag logging status/.test(m0) && /Max raw rows/.test(m0));
      for (const t of ['table', 'restore', 'storage']) { app.click('wts_t_historian_' + t); assert.strictEqual(app.find('#hist_root').getAttribute('data-help'), t); assert.ok(app.find('#hist_root [data-wts-pane="trend"]').classList.contains('wts-pane-off')); assert.strictEqual(model(), m0, t); }
      assert.strictEqual(new Set(app.findAll('#hist_root [id]').map((e) => e.id)).size, app.findAll('#hist_root [id]').length, 'no id twice');
    },
  },
  {
    name: 'HP2 tags panel: first choice, groups, search, values written without a new list', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const H = await open(app, WELL), V = H._internal.V;
      assert.deepStrictEqual(Array.from(V.tags), ['WHP', 'CALC_GAS_RATE', 'STP'], 'WHP, gas rate, tank pressure; not the simulator’s whp');
      assert.match(txt(app, '#hist_tags_btn'), /^Tags 3 of 7/);
      const heads = app.findAll('#hist_tagpick [data-grp]').map((b) => b.getAttribute('data-grp') + ' ' + b.getAttribute('aria-expanded'));
      assert.deepStrictEqual(heads, ['modbus-1 true', 'Calculated true', 'Form data and simulator false', 'Demo data false']);
      app.click(app.find('#hist_tagpick [data-grp="Demo data"]'));
      assert.strictEqual(app.find('#hist_tagpick [data-grp="Demo data"]').getAttribute('aria-expanded'), 'true');
      const chip = app.find('#hist_tagpick [data-tag="WHP"]'); assert.match(chip.textContent, /848/);
      H.record({ tag: 'WHP', device: 'modbus-1', unit: 'psig', t: T0, v: 851, q: 'good' }); await H.flush(); await settle(app);
      assert.strictEqual(app.find('#hist_tagpick [data-tag="WHP"]'), chip, 'the same button: a press and the focus stay'); assert.match(chip.textContent, /851/);
      const f = app.find('#hist_root [data-h="find"]'); f.value = 'wh'; f.dispatchEvent(new app.win.Event('input', { bubbles: true }));
      assert.deepStrictEqual(app.findAll('#hist_tagpick [data-tag]').map((b) => b.getAttribute('data-tag')), ['WHP', 'WHT', 'whp', 'DEMO.WHP']);
      app.click(app.find('#hist_legend [data-off="STP"]')); await settle(app);
      assert.deepStrictEqual(Array.from(V.tags), ['WHP', 'CALC_GAS_RATE'], 'taken off at the chart');
    },
  },
  {
    name: 'HP3 PDF ▾ holds the samples on show and the backups; the message comes where one is', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      await open(app, WELL);
      const rows = () => app.win.WTS_header.rows('historian', 'export'), n0 = app.downloads.length;
      assert.match(rows()[0].head, /3 tags, last 1 h/);
      rows().find((r) => r.label === 'CSV, one row per sample').run(); await settle(app);
      assert.strictEqual(app.downloads.length, n0 + 1); assert.match(app.downloads[n0].filename, /\.csv$/);
      assert.match(txt(app, '.wts-msg'), /Exported 3 rows/, 'said on the trend');
      rows().find((r) => /^Other range/.test(r.label)).run();
      assert.strictEqual(app.find('#hist_bar [aria-selected="true"]').getAttribute('data-wts-tab'), 'restore');
      assert.match(txt(app, '#hist_io_res'), /Exported 3 rows/);
    },
  },
  {
    name: 'HP4 a typed limit waits for its button: it stays, is named, and is said when the page is left', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const H = await open(app, WELL), d = app.find('#hist_root [data-h="days"]');
      d.value = '60'; d.dispatchEvent(new app.win.Event('input', { bubbles: true }));
      await app.win.calcHistorian(); await settle(app);
      assert.strictEqual(d.value, '60', 'a refresh does not write over it'); assert.match(txt(app, '#hist_wait'), /Apply retention/);
      assert.match(String(app.win.WTS_ui.settle(true)), /Not set: Keep data for 60/);
      app.click('hist_ret_btn'); await settle(app);
      assert.strictEqual(H.getRetention().days, 60); assert.strictEqual(txt(app, '#hist_wait'), ''); assert.strictEqual(app.win.WTS_ui.settle(true), null);
    },
  },
  {
    name: 'HP5 a zoomed window is none of the ranges; a wrong custom range is refused at its fields', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const H = await open(app, WELL), V = H._internal.V, on = () => app.findAll('#hist_bar .wts-seg [aria-checked="true"]').map((b) => b.getAttribute('data-v'));
      assert.deepStrictEqual(on(), ['1h']);
      H._internal.zoomAt(100, 0.5); assert.strictEqual(V.live, true); assert.deepStrictEqual(on(), []);
      assert.strictEqual(app.find('#hist_bar .wts-seg button').tabIndex, 0, 'the switch stays in reach of Tab');
      app.click(app.find('#hist_bar .wts-seg [data-v="custom"]'));
      const f = app.find('#hist_root [data-h="from"]'), t = app.find('#hist_root [data-h="to"]');
      assert.ok(f.value && t.value, 'the window on show stands in the fields');
      const from = V.from; t.value = f.value; app.click('hist_custom_apply');
      assert.match(txt(app, '#hist_custom_msg'), /To” after “From/); assert.strictEqual(V.from, from);
    },
  },
];
