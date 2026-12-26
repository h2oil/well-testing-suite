// The picture in a report (contract 1.6): the page export takes the picture on show, once, at the moment of the export, headed "Process view"; the
// Quick Report takes none; the picture that is not selected stays out. Stand-ins that use the report canvas of the door.
'use strict';
const { stand, classic3d } = require('./_simview-stand.js'), K = require('./_wts-frame.js');
const WP = 'SIMVIEW', eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m);
const charts = (app) => { const m = app.win.collectPageReport(app.el('pgBody'), { charts: true }), out = []; m.inputs.concat(m.results).forEach((q) => q.items.forEach((i) => { if (i.type === 'chart') out.push([q.title, i.w + 'x' + i.h, i.src]); })); return out; };
module.exports = [
  {
    name: 'SVR1 one picture, headed "Process view", drawn at the moment of the export; the other one, the hidden drawing and the closed page give none', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const V = app.win.WTS_simView; let n = 0; const withCar = (el, o, h) => { const x = h(el), car = V.carrier(x.root, () => 'data:image/png;base64,' + el.id + '-' + (++n) + '-' + Math.round(o.getState().t)), end = x.dispose; x.snapshot = car.snapshot; x.dispose = () => { car.end(); end(); }; return app.win.Promise.resolve(x); };
      const A = stand(app, 'fa', '2d', { mount: withCar }); stand(app, 'ga', '3d', { mount: withCar }); app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d', speed: 60, pic2d: 'fa', pic3d: 'ga' })); app.click(app.find('.nav-btn[data-p="wts"]')); await app.flushAsync(1500);
      const t = app.find('.wtsl-card .card-title'); assert.strictEqual(t.textContent, 'Process view'); assert.ok(/clip-path/.test(t.getAttribute('style')) && !/display/.test(t.getAttribute('style')));
      const own = () => charts(app).filter((c) => /wtsl_/.test(c[2])), D = app.win.WTS_live._internals.ctl()._debug; let c = own(); eq(assert, c.map((x) => x.slice(0, 2)), [['Process view', '2400x1500']]); assert.ok(/wtsl_sheet-1-/.test(c[0][2]), c[0][2]); const t1 = +c[0][2].split('-').pop(); assert.strictEqual(t1, Math.round(D.state().t));
      await app.flushAsync(3000); const t2 = +own()[0][2].split('-').pop(); assert.ok(t2 > t1, 'the state of the call'); assert.ok(!charts(app).some((x) => x[0] === 'Process view' && !/wtsl_/.test(x[2])), 'nothing else under this title');
      const sn = app.win.WTS_live && app.el('wts_viz').hasAttribute('data-rp-nosnap'); assert.ok(sn, 'no picture in the Quick Report'); const h = A.last(); app.hook.nav('home'); app.flush(3000); assert.strictEqual(h.snapshot(), null, 'gone at the end'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVR2 the classic views: the page is printed as in release 6.2.2, the drawing under "Charts" and H-101 with its old words; a new picture is printed under "Process view", with the same inputs, results and tables; back again', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const V = app.win.WTS_simView, A = stand(app, 'fa', '2d', { mount: (el, o, h) => { const x = h(el), car = V.carrier(x.root, () => 'data:image/png;base64,NEW'), end = x.dispose; x.snapshot = car.snapshot; x.dispose = () => { car.end(); end(); }; return app.win.Promise.resolve(x); } });
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d', speed: 1, pic2d: 'classic2d' })); app.click(app.find('.nav-btn[data-p="wts"]')); await app.flushAsync(600); app.win.WTS_live.getSim().pause(); await app.flushAsync(600);
      const model = () => app.win.collectPageReport(app.el('pgBody'), { charts: true }), view = (m) => [].concat(m.inputs, m.results).map((s) => ({ title: s.title, items: s.items.filter((i) => i.type !== 'chart') })).filter((s) => s.items.length), heads = (m) => [].concat(m.inputs, m.results).filter((s) => s.items.some((i) => i.type === 'chart' && /NEW/.test(i.src))).map((s) => s.title), title = () => app.find('.wtsl-card .card-title').textContent;      // the canvas of the test page gives no picture of today's drawing
      const pick = async (id) => { K.open(app, 'view'); app.click(K.row(app, 'view', 'picture', id)); if (K.isOpen(app, 'view')) app.click(K.btn(app, 'view')); await app.flushAsync(600); };
      const m0 = model(), old = view(m0); eq(assert, [title(), heads(m0)], ['', []], 'without a heading the collector prints "Charts"'); const rig = old.find((s) => s.title === 'Rig-up'); assert.ok(rig.items.some((i) => i.label === 'H-101 · Line heater (steam exchanger)'), JSON.stringify(rig));
      const row = app.find('.wtsl-rig-row[data-k="heater"] .rl'); assert.strictEqual(row.title, 'H-101 · Line heater', 'on the screen it is a line heater'); assert.strictEqual(row.querySelector('.wts-vh').textContent, ' (steam exchanger)'); assert.match(Array.from(app.document.querySelectorAll('style')).map((x) => x.textContent).join('\n'), /\.wts-setup-c \.wtsl-rig-row\{position:relative\}/, 'its hidden words stay inside the row (6.3: they lengthened the page area, and a focus far down pushed the header out of sight)');
      await pick('fa'); const m1 = model(); assert.strictEqual(A.handles.length, 1); eq(assert, [title(), heads(m1)], ['Process view', ['Process view']]); assert.strictEqual(JSON.stringify(view(m1)), JSON.stringify(old), 'nothing but the picture and its heading is different');
      await pick('classic2d'); assert.strictEqual(title(), ''); assert.strictEqual(JSON.stringify(view(model())), JSON.stringify(old)); assert.strictEqual(app.consoleErrors().length, 0);
    }
  }
];
