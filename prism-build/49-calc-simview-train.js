/* ═══════════════════════════════════════
 * 49-calc-simview-train.js — Process train: picture 'train' behind the 2D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: every item in one row in the order of flow, and under it on the same places pressure, temperature, speed and gas share.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'train', kind: '2d', label: 'Process train', ready: false, needs: [],
  desc: 'Every item in one row, with pressure and temperature under it from the well to the flare',
  icon: '<path d="M5 19h62" stroke="#8b959d"/><path d="M7 19v-7h3v7zM17 19v-5h6v5zM29 19v-6h11v6zM46 19V9h7v10zM60 19V4h3v15z" fill="#d3d8db" stroke="#20262b"/><path d="M5 26h14v10h20l6 3h8" fill="none" stroke="#8a3f74" stroke-width="2"/><path d="M39 36h20l4 4" fill="none" stroke="#cf9f2f" stroke-width="2"/><path d="M5 42h62" stroke="#c9ced2"/>',
  mount: function () { return Promise.reject(new Error('Process train is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('train') : V._q.filter(function (q) { return q.id === 'train'; })[0];
  if (!d || d.kind !== '2d' || !d.desc || !d.icon) console.error('[49-calc-simview-train] self-test FAILED: not registered'); else console.log('[49-calc-simview-train] self-test passed');
})();
