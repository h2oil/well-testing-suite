// Release 5.4 lane 5.4/L2 — the additive WTS_wp_view contracts (docs/V5X-PLAN.md section 5.4 §2 item 4, §3.5): the 2-D handle kind 'pointXY',
// spec.equalScale and the schematic's o.targets; a chart / schematic that uses none of them draws exactly as before.
//
//   VX1 pointXY: a pointer drag emits onHandle(key, {x, y}, 'move') with both coordinates from the pointer (min / max / step per axis) and an
//       'end' with the last {x, y}; the knob is drawn at (h.x, h.value)
//   VX2 pointXY keyboard: [ picks the handle, the arrow keys move y (step.y), Shift + arrow keys move x (step.x); Enter commits {x, y}
//   VX3 equalScale: px per unit of x = px per unit of y after the first draw, a wheel zoom and a pan (also on an inverted depth axis), and the
//       data still fit; without equalScale the two scales differ for the same data
//   VX4 identity: a chart without pointXY / equalScale records exactly the canvas operations of the Wave-0 wp-view for the same spec, drag and
//       key strokes; the schematic SVG without o.targets (and with o.targets: []) is byte-equal to the Wave-0 one (SHA-256 pins PIN.* recorded
//       by running this scenario on the v54/w0 file — CI checks out one commit, so the old file itself is not available there); with o.targets
//       the targets are drawn in both panels
'use strict';

const path = require('path');
const crypto = require('crypto');

const WP = 'V54L2';
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
// recorded on v54/w0 (49-calc-wp-view.js before 5.4) with the VX4 scenario below
const PIN = { ops: '8ed6d22e245c58fe1ddea31efc4a2f504616c9686db870c3bd8a01b96d6d1405', vals: 'b931dbabe78790e4b457296b9e41483753f862d73b2609b95b6c14418148b444', svg: 'ab6804e7848b49f16930f352bfd32dd553dd0c1835574fc0bb64ac403d1a03ce' };
const near = (a, got, want, tol, m) => a.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);

function mkCanvas(app, id) {
  const d = app.win.document, cv = d.createElement('canvas'); cv.id = id; d.body.appendChild(cv); return cv;
}
function pe(app, cv, type, x, y, extra) {
  const A = cv._wpAxes, r = cv.getBoundingClientRect(), sx = (r.width || A.w) / A.w, sy = (r.height || A.h) / A.h;
  cv.dispatchEvent(new app.win.PointerEvent(type, Object.assign({ bubbles: true, clientX: r.left + x * sx, clientY: r.top + y * sy, pointerId: 3 }, extra || {})));
}
const key = (app, cv, k, shift) => cv.dispatchEvent(new app.win.KeyboardEvent('keydown', { key: k, shiftKey: !!shift, bubbles: true, cancelable: true }));
const XY_SPEC = (log) => ({ key: 'vx', w: 640, aspect: 0.7, x: { label: 'E' }, y: { label: 'N' },
  series: [{ key: 's', label: 'path', color: '#f80', pts: [[0, 0], [1000, 2000]] }],
  handles: [{ key: 't', kind: 'pointXY', x: 500, value: 1000, label: 'T1', min: { x: -5000, y: -5000 }, max: { x: 5000, y: 5000 }, step: { x: 10, y: 5 } }],
  onHandle: (k, v, ph) => log.push([k, v, ph]) });

module.exports = [
  {
    name: 'VX1 pointXY: a pointer drag emits onHandle(key, {x, y}, move) from the pointer, snapped per axis, then end with the last {x, y}',
    wp: WP,
    run(app, assert) {
      const V = app.win.WTS_wp_view, cv = mkCanvas(app, 'vx1'), log = [];
      V.chart(cv, XY_SPEC(log));
      const A = cv._wpAxes, h0 = cv._wp.handleHits[0];
      assert.ok(h0, 'the pointXY knob is a hit target');
      near(assert, h0.x, A.toX(500), 0.01, 'knob x = toX(h.x)'); near(assert, h0.y, A.toY(1000), 0.01, 'knob y = toY(h.value)');
      pe(app, cv, 'pointerdown', h0.x, h0.y);
      pe(app, cv, 'pointermove', h0.x + 40, h0.y - 30);
      pe(app, cv, 'pointerup', h0.x + 40, h0.y - 30);
      const mv = log.filter((l) => l[2] === 'move'), en = log.filter((l) => l[2] === 'end');
      assert.ok(mv.length >= 1 && en.length === 1, 'move then end: ' + JSON.stringify(log));
      const v = mv[mv.length - 1][1];
      assert.ok(v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number', 'onHandle carries {x, y}');
      near(assert, v.x, Math.round(A.fromX(h0.x + 40) / 10) * 10, 1e-9, 'x from the pointer, step 10');
      near(assert, v.y, Math.round(A.fromY(h0.y - 30) / 5) * 5, 1e-9, 'y from the pointer, step 5');
      assert.ok(v.x > 500 && v.y > 1000, 'moved right and up');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(en[0][1])), JSON.parse(JSON.stringify(v)), 'end carries the last {x, y}');
      assert.strictEqual(cv._wp.spec.handles[0].x, v.x); assert.strictEqual(cv._wp.spec.handles[0].value, v.y);
    },
  },
  {
    name: 'VX2 pointXY keyboard: arrows move y by step.y, Shift + arrows move x by step.x (Up / Right larger), Enter commits {x, y}',
    wp: WP,
    run(app, assert) {
      const V = app.win.WTS_wp_view, cv = mkCanvas(app, 'vx2'), log = [];
      V.chart(cv, XY_SPEC(log));
      key(app, cv, ']');
      key(app, cv, 'ArrowUp'); key(app, cv, 'ArrowUp'); key(app, cv, 'ArrowDown', true); key(app, cv, 'ArrowRight', true); key(app, cv, 'ArrowRight', true); key(app, cv, 'ArrowLeft');
      key(app, cv, 'Enter');
      const vals = log.map((l) => [l[1].x, l[1].y, l[2]]);
      assert.deepStrictEqual(vals, [[500, 1005, 'move'], [500, 1010, 'move'], [490, 1010, 'move'], [500, 1010, 'move'], [510, 1010, 'move'], [510, 1005, 'move'], [510, 1005, 'end']], JSON.stringify(vals));
      // on an inverted y axis (depth down) ArrowDown moves the knob down the screen = a larger value
      const cv2 = mkCanvas(app, 'vx2b'), l2 = [], sp = XY_SPEC(l2); sp.key = 'vx2b'; sp.y = { label: 'TVD', invert: true };
      V.chart(cv2, sp); key(app, cv2, ']'); key(app, cv2, 'ArrowDown');
      assert.deepStrictEqual([l2[0][1].x, l2[0][1].y], [500, 1005], 'inverted axis: ArrowDown = +step');
    },
  },
  {
    name: 'VX3 equalScale: px per unit equal on x and y after the first draw, a wheel zoom and a pan (also inverted); the data fit; off → scales differ',
    wp: WP,
    run(app, assert) {
      const V = app.win.WTS_wp_view, mk = (id, eq, inv) => { const cv = mkCanvas(app, id); V.chart(cv, { key: id, w: 640, aspect: 0.8, equalScale: eq, x: { label: 'E' }, y: { label: 'N', invert: !!inv }, series: [{ key: 's', label: 'p', pts: [[0, 0], [300, 3000]] }] }); return cv; };
      const ppu = (cv) => { const A = cv._wpAxes; return [A.plot.w / Math.abs(A.xr[1] - A.xr[0]), A.plot.h / Math.abs(A.yr[1] - A.yr[0])]; };
      const off = mk('vx3a', false), on = mk('vx3b', true), inv = mk('vx3c', true, true);
      const a = ppu(off); assert.ok(Math.abs(a[0] / a[1] - 1) > 0.5, 'without equalScale the scales differ: ' + a);
      [on, inv].forEach((cv) => {
        let s = ppu(cv); near(assert, s[0] / s[1], 1, 1e-9, cv.id + ' first draw');
        const A = cv._wpAxes; assert.ok(A.xr[0] <= 0 && A.xr[1] >= 300 && Math.min(A.yr[0], A.yr[1]) <= 0 && Math.max(A.yr[0], A.yr[1]) >= 3000, 'data fit');
        cv.dispatchEvent(new app.win.WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -100, clientX: A.plot.x + 50, clientY: A.plot.y + 40 }));
        s = ppu(cv); near(assert, s[0] / s[1], 1, 1e-9, cv.id + ' after a wheel zoom');
        assert.ok(cv._wp.view, 'zoomed');
        pe(app, cv, 'pointerdown', A.plot.x + 100, A.plot.y + 100); pe(app, cv, 'pointermove', A.plot.x + 160, A.plot.y + 70); pe(app, cv, 'pointerup', A.plot.x + 160, A.plot.y + 70);
        s = ppu(cv); near(assert, s[0] / s[1], 1, 1e-9, cv.id + ' after a pan');
      });
    },
  },
  {
    name: 'VX4 identity: no pointXY / equalScale → the same canvas operations as the Wave-0 wp-view; schematic without o.targets byte-equal; with targets drawn in both panels',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const run = (over) => {
        const a = ctx.loadApp({ fromSources: true, sourceOverrides: over, silentBuild: true });
        try {
          const V = a.win.WTS_wp_view, d = a.win.document, cv = d.createElement('canvas'); cv.id = 'vx4'; d.body.appendChild(cv);
          const vals = [];
          V.chart(cv, { key: 'id', w: 640, aspect: 0.6, x: { label: 'q' }, y: { label: 'p', invert: false },
            series: [{ key: 'a', label: 'IPR', color: '#3fb950', pts: [[0, 3000], [800, 1500], [1500, 0]] }, { key: 'b', label: 'VLP', color: '#f0883e', pts: [[0, 900], [1500, 2100]] }],
            markers: [{ x: 700, y: 1600, kind: 'filled', label: 'op' }], handles: [{ key: 'pr', kind: 'point', x: 0, value: 3000, label: 'p̄r', min: 1000, max: 6000, step: 10 }, { key: 'thp', kind: 'railY', value: 300, min: 0, max: 2000, label: 'THP' }],
            onHandle: (k, v, ph) => vals.push([k, v, ph]) });
          const hh = cv._wp.handleHits[0];
          pe(a, cv, 'pointerdown', hh.x, hh.y); pe(a, cv, 'pointermove', hh.x, hh.y + 25); pe(a, cv, 'pointerup', hh.x, hh.y + 25);
          key(a, cv, ']'); key(a, cv, 'ArrowUp'); key(a, cv, 'ArrowUp', true); key(a, cv, 'Enter');
          const S = { trajectory: [{ md: 0, tvd: 0, dep: 0, n: 0, e: 0, inc: 0, azi: 0 }, { md: 2000, tvd: 2000, dep: 0, n: 0, e: 0, inc: 0, azi: 45 }, { md: 6000, tvd: 5600, dep: 1200, n: 850, e: 850, inc: 30, azi: 45 }],
            strings: [{ topMd: 0, botMd: 6000, od: 7, id: 6.2, kind: 'casing' }], restrictions: [], perfs: { topMd: 5800, botMd: 5900, midMd: 5850 }, gauges: [], profile: [] };
          const o = (t) => Object.assign({ prop: 'none', width: 640, height: 600, labels: {} }, t === undefined ? {} : { targets: t });
          return { ops: sha(JSON.stringify(cv._log)), nOps: cv._log.length, vals: JSON.stringify(vals), svg0: sha(V.schematic(S, o()).svg), svgE: sha(V.schematic(S, o([])).svg.replace(/wpSchClip\d+/g, 'wpSchClip1')),
            svgT: V.schematic(S, o([{ n: 900, e: 900, tvd: 5700, r: 50, label: 'T1', hit: true }])).svg };
        } finally { if (a.dispose) a.dispose(); }
      };
      const cur = run({});
      if (process.env.V54_RECORD) console.log('[VX4 record]', JSON.stringify({ ops: cur.ops, vals: sha(cur.vals), svg: cur.svg0, nOps: cur.nOps, v: cur.vals }));
      assert.ok(cur.nOps > 100 && JSON.parse(cur.vals).length >= 3, 'the chart drew and emitted');
      assert.strictEqual(cur.ops, PIN.ops, 'canvas operations unchanged (Wave-0 pin)');
      assert.strictEqual(sha(cur.vals), PIN.vals, 'handle values unchanged (Wave-0 pin)');
      assert.strictEqual(cur.svg0, PIN.svg, 'schematic without o.targets byte-equal (Wave-0 pin)');
      assert.strictEqual(cur.svgE, PIN.svg, 'schematic with o.targets [] byte-equal');
      assert.strictEqual((cur.svgT.match(/class="wp-target"/g) || []).length, 2, 'a target in the section and in the plan view (none before 5.4)');
      assert.ok(/>T1</.test(cur.svgT), 'target label');
    },
  },
];
