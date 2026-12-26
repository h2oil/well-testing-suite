// Fault fixes on release 6.2, lane W — W7 Casing & Integrity: a closed limit envelope, app buttons on tabs ④ / ⑤, readable sketch labels.
'use strict';
const F = require('./_v5x-52-shapes');
const WP = 'F62W';
const open = (app) => {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  app.hook.nav('integrity'); app.flush(300);
};
module.exports = [
  {
    name: 'F62W-16 the von Mises envelope is one closed line through every point of the engine; its tips reach 2Y√A/(√3(k+1))',
    wp: WP,
    run(app, assert) {
      const W = app.win, N = W.WTS_wp_integrity; open(app);
      const P = N.pipeFor(W.WTS_wp_model.read(), 1), T = N.triaxial(P.rating, app.toWin([]), app.toWin({})), L = W.WTS_integrity_page._envLoop(T, P.rating), R = P.rating;
      // every engine point satisfies the loop equation, and the loop satisfies the engine's own stress function
      const k = (R.od_in ** 2 + R.id_in ** 2) / (R.od_in ** 2 - R.id_in ** 2), A = k * k + k + 1, Y = T.limit_psi;
      let nn = 0; for (let i = 0; i < L.x.length; i += 7) { const v = N.vme(L.x[i] / R.As_in2, L.y[i], 0, R.od_in, R.id_in).vme; assert.ok(Math.abs(v / Y - 1) < 1e-9, 'vme on the loop ' + v); nn++; }
      assert.ok(nn > 40); assert.ok(Math.abs(Math.max(...Array.from(L.x)) / R.As_in2 - 2 * Y * Math.sqrt(A) / (Math.sqrt(3) * (k + 1))) < 1e-6);
      assert.ok(T.envelope.yBurst[0] === null && T.envelope.yBurst[180] === null, 'the halves of the engine end before the tips (the gap)');
      // drawn: 361 points, back to the start
      const log = app.el('ig_tri_cv')._log.filter((e) => e.op === 'moveTo' || e.op === 'lineTo' || e.op === 'beginPath' || e.op === 'closePath'), paths = [];
      log.forEach((e) => { if (e.op === 'beginPath') paths.push([]); else if (paths.length) paths[paths.length - 1].push(e); });
      const c = paths.filter((p) => p.length > 300); assert.strictEqual(c.length, 1, paths.map((p) => p.length).join());
      const pt = c[0].filter((e) => e.args.length), a = pt[0].args, b = pt[pt.length - 1].args; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6);
      for (let i = 1; i < pt.length; i++) assert.ok(Math.hypot(pt[i].args[0] - pt[i - 1].args[0], pt[i].args[1] - pt[i - 1].args[1]) < 12, 'no gap at ' + i);
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62W-17 every button of tabs ④ and ⑤ is an app button; the sketch marks carry a number and the texts stand under it',
    wp: WP,
    run(app, assert) {
      open(app); app.click('ig_tab_4'); app.click('ig_tab_5');
      const B = app.findAll('#ig_pn_4 button, #ig_pn_5 button'); assert.ok(B.length >= 4);
      B.filter((b) => !b.matches('.wts-fold-b,.wts-pane-off *')).forEach((b) => assert.ok(b.classList.contains('btn') && /btn-(primary|secondary)/.test(b.className), b.textContent + ': ' + b.className));
      const sch = app.el('ig_sch'), svg = sch.innerHTML.slice(0, sch.innerHTML.indexOf('</svg>')), tx = (svg.match(/<text[^>]*>[^<]*<\/text>/g) || []).map((t) => t.replace(/<[^>]+>/g, ''));
      assert.ok(!tx.some((t) => / SF /.test(t) || t.length > 45), JSON.stringify(tx)); assert.ok(tx.includes('1') && tx.includes('2'));
      const li = app.findAll('#ig_sch .info-bar div').map((d) => d.textContent); assert.ok(li.length >= 2 && /^1 .* ft MD: .* SF \d/.test(li[0]), JSON.stringify(li));
    },
  },
  {
    name: 'F62R-25 the numbers of the sketch stand clear of the string and of the packer, also at the crowded bottom of the hole',
    wp: WP,
    run(app, assert) {
      open(app); const h = app.el('ig_sch').innerHTML, num = [], tick = [], box = [];
      h.replace(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="10" font-weight="700">(\d)<\/text>/g, (m, x, y, n) => { num.push([+x, +y, n]); return m; });
      h.replace(/<g aria-label="(\d)"><line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g, (m, n, x1, y1, x2) => { tick.push([n, Math.min(+x1, +x2), Math.max(+x1, +x2)]); return m; });
      h.replace(/<rect x="([\d.]+)" y="([\d.]+)" width="8" height="8"/g, (m, x, y) => { box.push([+x, +y]); return m; });
      assert.ok(num.length >= 2 && tick.length === num.length && box.length === 2, JSON.stringify([num, tick, box]));
      num.forEach(([x, y, n]) => { const t = tick.find((q) => q[0] === n); assert.ok(x > t[2] || x + 8 < t[1], n + ' at ' + x + ' beside the marker ' + t); box.forEach(([bx, by]) => assert.ok(x > bx + 8 || x + 8 < bx || y < by || y - 8 > by + 8, n + ' over the packer')); });
    },
  },
];
