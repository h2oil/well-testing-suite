/* ═══════════════════════════════════════
 * 49-calc-simview-ratings.js — Pressure ratings: picture 'ratings' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: every part in the colour of its pressure rating, the share in use now and in the worst case, and what protects the weak side.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'ratings', kind: '3d', label: 'Pressure ratings', ready: false, needs: ['webgl2'],
  desc: 'What every part is built for, how much of it is in use, and what protects the weak side',
  icon: '<path d="M3 16h18" stroke="#123a63" stroke-width="5"/><path d="M21 16h20" stroke="#2f78b7" stroke-width="5"/><path d="M41 16h16" stroke="#8dbfe3" stroke-width="5"/><path d="M57 16h12" stroke="#cfe3f1" stroke-width="5"/><path d="M21 10v12M41 10v12M57 10v12" stroke="#14191d"/><path d="M6 28h60v4H6zM6 36h60v4H6z" fill="#e0e4e7"/><path d="M6 28h20v4H6z" fill="#123a63"/><path d="M6 36h9v4H6z" fill="#2f78b7"/><path d="M36 26v8M61 34v8" stroke="#c0222b" stroke-width="2.4"/>',
  mount: function () { return Promise.reject(new Error('Pressure ratings is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('ratings') : V._q.filter(function (q) { return q.id === 'ratings'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-ratings] self-test FAILED: not registered'); else console.log('[49-calc-simview-ratings] self-test passed');
})();
