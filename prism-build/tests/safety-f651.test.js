// Release 6.5.1: results that were unsafe without a word (found while the pages got their new form).
//   SF1 Flare Simulation: a height of 0 (burner or pit at ground level) is worked out as 0, not as 30 m; own calculation of the distances at grade
//   SF2 PRV / Relief Sizing: a steam or liquid valve that needs more than the largest standard orifice says so, on the page and in the printed report, as gas did
//   SF3 PRV: a back pressure at or above the relieving pressure is refused for every valve type; the steam equation refuses a back pressure above critical flow
//   SF4 Pipe Service Life: the import from the simulator gives the flare line the pressure behind the gas valve, not that of the separator
'use strict';
const WP = 'WPF651';
const text = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.hook.nav(r); app.flush(1500); };
const put = (app, o) => Object.keys(o).forEach((id) => { const e = app.$(id); if (e.tagName === 'SELECT') app.change(id, o[id]); else { app.input(id, o[id]); app.change(id, o[id]); } });
const tab = (app, id) => { app.click(app.$(id)); app.flush(800); };
// point source of radiation: distance at grade from the stack base, downwind [m], null when the level is not reached there
function grade(qMMscfd, H, I) {
  const W = qMMscfd * 1e6 / 24 * 1000 * 0.98 * 0.29307107, L = 0.00326 * Math.pow(W, 0.478), Uj = qMMscfd * 1e6 * 0.02832 / 86400 * (298.15 / 288.15) / (Math.PI * 0.25 / 4), t = Math.atan2(5, Uj), cx = L / 2 * Math.sin(t), cy = H + L / 2 * Math.cos(t), D = Math.sqrt(0.2 * W / 1000 / (4 * Math.PI * I));
  return D > cy ? cx + Math.sqrt(D * D - cy * cy) : null;
}
module.exports = [
  {
    name: 'SF1 Flare Simulation: height 0 is a burner at ground level, not 30 m; the distances at grade agree with an own calculation', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'flare'); const row = (lev) => { const r = app.findAll('#pgBody tr').find((x) => text(x.children[0]).indexOf(lev + ' BTU') === 0); return r ? Array.from(r.children).map(text) : null; };
      [[10, 0], [25, 0], [25, 30], [10, 1]].forEach(([q, H]) => {
        put(app, { fl_flow: String(q), fl_H: String(H / 0.3048) });      // 6.6: the field shows the unit of the header, ft; stored in m app.win.calcFlare(); app.flush(800);
        [[500, 1.58], [1500, 4.73], [3000, 9.46]].forEach(([lev, I]) => { const c = row(lev), d = grade(q, H, I); assert.ok(c, lev + ' row'); if (d === null) assert.match(c[5], /not reached/, q + ' MMscfd, ' + H + ' m, ' + lev); else assert.ok(Math.abs(parseFloat(c[5]) - d) < 0.15, q + ' MMscfd, ' + H + ' m, ' + lev + ': ' + c[5] + ' against ' + d.toFixed(2)); });
      });
      assert.ok(!/NaN|Infinity/.test(text(app.$('pgBody')))); put(app, { fl_H: '' }); app.win.calcFlare(); app.flush(800); assert.ok(!row(500) || !/\d/.test(row(500)[5]), 'an empty height gives no distance'); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'SF2 PRV: steam and liquid say when the largest standard orifice is too small, on the page and in the printed report; the values of the page as it opens stay', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, said = /exceeds largest standard T orifice/; go(app, 'prv'); const pr = (k) => { let h = ''; W.__reportOverride = (t, c) => { h = String(c); }; try { W.prvExportPDF(k); } finally { delete W.__reportOverride; } return h; };
      W.calcPRVgas(); app.flush(500); assert.match(text(app.$('pg_res')), /2\.5464 in².*Orifice ?L \(2\.853 in²\)/); put(app, { pg_w: '3000000' }); W.calcPRVgas(); assert.match(text(app.$('pg_res')), said);
      tab(app, 'prvt2'); W.calcPRVsteam(); app.flush(300); assert.match(text(app.$('ps_res')), /0\.3527 in².*Orifice ?G \(0\.503 in²\)/); assert.ok(!said.test(text(app.$('ps_res')))); put(app, { ps_ps: '100', ps_pb: '0', ps_w: '1000000' }); W.calcPRVsteam(); assert.match(text(app.$('ps_res')), /159\.7062 in²/); assert.match(text(app.$('ps_res')), said);
      tab(app, 'prvt3'); W.calcPRVliquid(); app.flush(300); assert.ok(!said.test(text(app.$('pl_res')))); put(app, { pl_ps: '100', pl_pb: '0', pl_q: '100000' }); W.calcPRVliquid(); assert.match(text(app.$('pl_res')), said);
      ['gas', 'steam', 'liquid'].forEach((k) => { const h = pr(k); assert.match(h, /Selected API 526 Orifice/, k); assert.match(h, said, 'printed report, ' + k); });
    },
  },
  {
    name: 'SF3 PRV: a back pressure at or above the relieving pressure is refused for every valve type; steam above critical flow is refused with the way out; balanced bellows keeps its factor', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'prv'); const refuse = /must be less than relieving pressure/;
      ['conv', 'balanced', 'pilot'].forEach((v) => { put(app, { pg_ps: '500', pg_pb: '600', pg_w: '10000', pg_vtype: v }); W.calcPRVgas(); assert.match(text(app.$('pg_res')), refuse, 'gas, ' + v); });
      put(app, { pg_vtype: 'balanced', pg_pb: '200' }); W.calcPRVgas(); assert.match(text(app.$('pg_res')), /Selected API 526 Orifice/);
      tab(app, 'prvt2'); ['conv', 'balanced', 'pilot'].forEach((v) => { put(app, { ps_ps: '500', ps_pb: '600', ps_w: '10000', ps_vtype: v }); W.calcPRVsteam(); assert.match(text(app.$('ps_res')), refuse, 'steam, ' + v); });
      // saturated: 0.577 of 564.7 psia = 326.1 psia = 311.4 psig
      put(app, { ps_vtype: 'conv', ps_pb: '310' }); W.calcPRVsteam(); assert.match(text(app.$('ps_res')), /Selected API 526 Orifice/); put(app, { ps_pb: '313' }); W.calcPRVsteam(); const t = text(app.$('ps_res')); assert.match(t, /above the critical flow pressure \(325\.8 psia\)/);      // 6.6: 0.577 of 564.7 assert.match(t, /molecular weight 18\.02 and k = 1\.135/); assert.ok(!/Selected API 526 Orifice/.test(t));
      put(app, { ps_vtype: 'balanced' }); W.calcPRVsteam(); assert.match(text(app.$('ps_res')), /Kb \(estimated\) ?0\.\d+/); put(app, { ps_vtype: 'pilot', ps_type: 'sup', ps_t: '600', ps_pb: '300' }); W.calcPRVsteam(); assert.match(text(app.$('ps_res')), /k = 1\.3\b/);
    },
  },
  {
    name: 'SF4 Pipe Service Life: import from the simulator, the flare line has the pressure behind the gas valve and the gas velocity of the simulator', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'wts'); const L = W.WTS_lastCalc, F = L.flow.flareLine; assert.ok(F.Pin_psig > 5 && F.Pin_psig < 40 && L.segs[4].P0 === 150, F.Pin_psig + ' behind the valve, ' + L.segs[4].P0 + ' before it');
      go(app, 'pipelife'); app.click('wts_pl_import'); app.flush(500); W.WTS_units.runCanonical(() => { assert.ok(Math.abs(parseFloat(app.$('wts_pl_seg5_pseg').value) - F.Pin_psig) < 0.06); assert.strictEqual(parseFloat(app.$('wts_pl_seg4_pseg').value), Math.round(L.segs[3].P0)); });
      const S = W.WTS_pipelife_lastReport.segments; assert.rel(S[5].mixture_velocity_fps, F.velIn, 0.02);
    },
  },
];
