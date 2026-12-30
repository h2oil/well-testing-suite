/* ═══════════════════════════════════════
 * 49-calc-simview-inside.js — See inside: picture 'inside' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: the spread cut open: vessels with oil, water and gas, the heater bath with its coil, pipes of glass, the choke cut through the bean.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'inside', kind: '3d', label: 'See inside', ready: false, needs: ['webgl2'],
  desc: 'Vessels, heater and pipes open: levels, coil, what runs in the pipes, the choke cut through its bean',
  icon: '<path d="M8 30a7 9 0 0 1 7-9h34a7 9 0 0 1 0 18H15a7 9 0 0 1-7-9z" fill="#fff" stroke="#20262b"/><path d="M8.3 32a7 7 0 0 0 6.7 7h26V28H9z" fill="#6d4a2e"/><path d="M10 35.5a6 4 0 0 0 5 3.5h26v-3.5z" fill="#3f8460"/><path d="M41 24v15" stroke="#20262b" stroke-width="1.6"/><path d="M41 34h14a7 7 0 0 1-6 5h-8z" fill="#6d4a2e"/><path d="M47 21v-7h18" fill="none" stroke="#cf9f2f" stroke-width="3"/><path d="M8 8h20l5 4h7l5-4" fill="none" stroke="#20262b"/><path d="M8 18h20l5-4h6" fill="none" stroke="#20262b"/>',
  mount: function () { return Promise.reject(new Error('See inside is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('inside') : V._q.filter(function (q) { return q.id === 'inside'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-inside] self-test FAILED: not registered'); else console.log('[49-calc-simview-inside] self-test passed');
})();
