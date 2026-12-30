/* ═══════════════════════════════════════
 * 49-calc-simview-cams.js — Four cameras: picture 'cams' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: four pictures side by side, each with its numbers and their curves of the last hour.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'cams', kind: '3d', label: 'Four cameras', ready: false, needs: ['webgl2'],
  desc: 'Tree and choke, heater and separator, tanks and flare at once, each with its numbers and the last hour',
  icon: '<path d="M4 4h30v17H4zM38 4h30v17H38zM4 24h30v17H4zM38 24h30v17H38z" fill="#fff" stroke="#8c959c"/><path d="M9 18V9h3v9M16 18h7" stroke="#20262b" stroke-width="1.6" fill="none"/><rect x="42" y="9" width="14" height="7" rx="3.5" fill="#d3d8db" stroke="#20262b"/><path d="M9 38V29h6v9zM17 38v-6h8v6z" fill="#d3d8db" stroke="#20262b"/><path d="M47 38V29" stroke="#20262b" stroke-width="2"/><path d="M47 29c-3-3 0-4 1-6 1 3 2 4-1 6z" fill="#f2b457"/><path d="M27 8l5 3-3 4 3 3M59 8l6 2-4 4 5 3M27 28l5 2-4 4 4 4M59 30l6 1-5 3 5 4" fill="none" stroke="#1b5fa6"/>',
  mount: function () { return Promise.reject(new Error('Four cameras is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('cams') : V._q.filter(function (q) { return q.id === 'cams'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-cams] self-test FAILED: not registered'); else console.log('[49-calc-simview-cams] self-test passed');
})();
