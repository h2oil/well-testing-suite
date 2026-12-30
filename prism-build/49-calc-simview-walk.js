/* ═══════════════════════════════════════
 * 49-calc-simview-walk.js — Walk the line: picture 'walk' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: at eye height from the wellhead to the flare, stop by stop, with the readings on the item itself, names and a quiz.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'walk', kind: '3d', label: 'Walk the line', ready: false, needs: ['webgl2'],
  desc: 'At eye height from the wellhead to the flare, with the readings on the spot and a quiz',
  icon: '<path d="M0 0h72v25H0z" fill="#cfdce8"/><path d="M0 25h72v20H0z" fill="#dcdcd2"/><path d="M4 31c0-22 34-15 34-15v17S6 40 4 31z" fill="#d3d8db" stroke="#20262b"/><path d="M52 33V7h12v29z" fill="#c3c9cd" stroke="#20262b"/><path d="M38 21h14" stroke="#cf9f2f" stroke-width="3"/><path d="M22 45c6-8 20-9 40-8" fill="none" stroke="#1b5fa6" stroke-width="4"/>',
  mount: function () { return Promise.reject(new Error('Walk the line is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('walk') : V._q.filter(function (q) { return q.id === 'walk'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-walk] self-test FAILED: not registered'); else console.log('[49-calc-simview-walk] self-test passed');
})();
