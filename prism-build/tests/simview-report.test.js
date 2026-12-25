// The picture in a report (contract 1.6): the page export takes the picture on show, once, at the moment of the export, headed "Process view"; the
// Quick Report takes none; the picture that is not selected stays out. Stand-ins that use the report canvas of the door.
'use strict';
const { stand, classic3d } = require('./_simview-stand.js');
const WP = 'SIMVIEW', eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m);
const charts = (app) => { const m = app.win.collectPageReport(app.el('pgBody'), { charts: true }), out = []; m.inputs.concat(m.results).forEach((q) => q.items.forEach((i) => { if (i.type === 'chart') out.push([q.title, i.w + 'x' + i.h, i.src]); })); return out; };
module.exports = [
  {
    name: 'SVR1 one picture, headed "Process view", drawn at the moment of the export; the other one, the hidden drawing and the closed page give none', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const V = app.win.WTS_simView; let n = 0; const withCar = (el, o, h) => { const x = h(el), car = V.carrier(x.root, () => 'data:image/png;base64,' + el.id + '-' + (++n) + '-' + Math.round(o.getState().t)), end = x.dispose; x.snapshot = car.snapshot; x.dispose = () => { car.end(); end(); }; return app.win.Promise.resolve(x); };
      const A = stand(app, 'fa', '2d', { mount: withCar }); stand(app, 'ga', '3d', { mount: withCar }); app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d', speed: 60, picTest: true, pic2d: 'fa', pic3d: 'ga' })); app.click(app.find('.nav-btn[data-p="wts"]')); await app.flushAsync(1500);
      const t = app.find('.wtsl-card .card-title'); assert.strictEqual(t.textContent, 'Process view'); assert.ok(/clip-path/.test(t.getAttribute('style')) && !/display/.test(t.getAttribute('style')));
      const own = () => charts(app).filter((c) => /wtsl_/.test(c[2])), D = app.win.WTS_live._internals.ctl()._debug; let c = own(); eq(assert, c.map((x) => x.slice(0, 2)), [['Process view', '2400x1500']]); assert.ok(/wtsl_sheet-1-/.test(c[0][2]), c[0][2]); const t1 = +c[0][2].split('-').pop(); assert.strictEqual(t1, Math.round(D.state().t));
      await app.flushAsync(3000); const t2 = +own()[0][2].split('-').pop(); assert.ok(t2 > t1, 'the state of the call'); assert.ok(!charts(app).some((x) => x[0] === 'Process view' && !/wtsl_/.test(x[2])), 'nothing else under this title');
      const sn = app.win.WTS_live && app.el('wts_viz').hasAttribute('data-rp-nosnap'); assert.ok(sn, 'no picture in the Quick Report'); const h = A.last(); app.hook.nav('home'); app.flush(3000); assert.strictEqual(h.snapshot(), null, 'gone at the end'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  }
];
