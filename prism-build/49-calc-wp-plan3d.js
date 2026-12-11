// =============================================================================
// WTS — 49-calc-wp-plan3d.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.4, lane 5.4/L2 — the 3D well path view of the "Well path plan" card (docs/V5X-PLAN.md section 5.4 §3.4, owner decision P-O6: both
// platforms). WTS_wp_plan3d.mount(host, data, o) → {ok, mode:'webgl'|'fallback', dispose(), snapshot()}:
//   data = {ref:{plan:[{md, n, e, z}], survey:[…]}, offsets:[{name, pts:[{md, n, e, z}], sfMin}], targets:[{id, label, n, e, z, r}], ellipses:[]}
//          (world = N, E, −z with z = TVD − Z_d, rule V1; field units, ft);
//   o = {lengthLabel, toDisp(v)} (display units for the scale text only).
// The orthographic 2D fallback is drawn at once (synchronously, on a 2D canvas in host) with orbit (drag), zoom (wheel, + / −) and reset
// (double click, 0 / Home). WebGL only when WTS_3d.isSupported() and WTS_3d.loadThree() (the simulator's pinned three.js loader, 32-wts-3d.js,
// read only) resolves: the WebGL canvas then replaces the fallback with the same orbit, zoom and reset, and mode becomes 'webgl'. A dispose()
// before the loader resolves creates no renderer. Rendering is on input only: one requestAnimationFrame per input burst, none while idle
// (no timers, polling or function wrapping). dispose() cancels a pending frame, removes the listeners and the canvas and frees the renderer,
// its context, the geometries and the materials. canvas.__h2oilSnapshot() → a PNG data URL (reports).
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_plan3d';
    var COL = { plan: '#f0883e', survey: '#8b949e', offset: '#58a6ff', target: '#3fb950', bad: '#f85149', axis: '#6e7681', text: '#c9d1d9', bg: '#0d1117' };
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _pts(a) { return (Array.isArray(a) ? a : []).filter(function (p) { return p && _fin(p.n) && _fin(p.e) && _fin(p.z); }); }
    function _raf(fn) { return (typeof G.requestAnimationFrame === 'function') ? G.requestAnimationFrame(fn) : null; }
    function _caf(id) { if (id != null && typeof G.cancelAnimationFrame === 'function') G.cancelAnimationFrame(id); }

    function mount(host, data, o) {
        o = o || {}; data = data || {};
        if (!host || typeof document === 'undefined' || !document.createElement) return { ok: false, code: 'NO_HOST', errors: ['no host element'], warnings: [] };
        var ref = data.ref || {}, lines = [{ pts: _pts(ref.plan), col: COL.plan, w: 2.5 }, { pts: _pts(ref.survey), col: COL.survey, w: 1.5, dash: true }];
        (data.offsets || []).forEach(function (w) { lines.push({ pts: _pts(w && w.pts), col: (w && _fin(w.sfMin) && w.sfMin < 1) ? COL.bad : COL.offset, w: 1.5, name: w && w.name }); });
        var tgts = (data.targets || []).filter(function (t) { return t && _fin(t.n) && _fin(t.e) && _fin(t.z); });
        // bounds and the orbit centre
        var all = []; lines.forEach(function (l) { all = all.concat(l.pts); }); tgts.forEach(function (t) { all.push(t); });
        if (!all.length) all = [{ n: 0, e: 0, z: 0 }, { n: 0, e: 0, z: 1000 }];
        var lo = { n: Infinity, e: Infinity, z: Infinity }, hi = { n: -Infinity, e: -Infinity, z: -Infinity };
        all.forEach(function (p) { ['n', 'e', 'z'].forEach(function (k) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }); });
        var C = { n: (lo.n + hi.n) / 2, e: (lo.e + hi.e) / 2, z: (lo.z + hi.z) / 2 }, span = Math.max(hi.n - lo.n, hi.e - lo.e, hi.z - lo.z, 100);
        var V0 = { yaw: -0.6, pitch: 0.35, zoom: 1 }, V = { yaw: V0.yaw, pitch: V0.pitch, zoom: V0.zoom };
        var st = { disposed: false, frame: null, mode: 'fallback', drag: null, three: null, listeners: [] };
        var wrap = document.createElement('div'); wrap.className = 'wp-pl3d'; if (wrap.style) { wrap.style.position = 'relative'; wrap.style.width = '100%'; }
        var cv = document.createElement('canvas'); cv.setAttribute('tabindex', '0'); cv.setAttribute('aria-label', '3D well path: drag to orbit, wheel or + / − to zoom, double click or 0 to reset');
        var cw = (host.clientWidth > 200 ? Math.min(host.clientWidth, 1200) : 640), ch = Math.round(cw * 0.62);
        cv.width = cw; cv.height = ch; if (cv.style) { cv.style.width = '100%'; cv.style.maxWidth = cw + 'px'; }
        wrap.appendChild(cv); host.innerHTML = ''; host.appendChild(wrap);

        // ── orthographic projection (fallback) ──
        function proj(p) {
            var dn = p.n - C.n, de = p.e - C.e, dz = p.z - C.z, cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
            var x = de * cy - dn * sy, d = de * sy + dn * cy, s = Math.min(cw, ch) * 0.8 / span * V.zoom;
            return { x: cw / 2 + x * s, y: ch / 2 + (dz * cp + d * sp) * s, d: d * cp - dz * sp };
        }
        function draw2d() {
            var ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
            ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, cw, ch);
            // axes from the centre: N, E and depth
            var a0 = proj({ n: lo.n, e: lo.e, z: lo.z }), axes = [['N', { n: lo.n + span * 0.25, e: lo.e, z: lo.z }], ['E', { n: lo.n, e: lo.e + span * 0.25, z: lo.z }], ['TVD', { n: lo.n, e: lo.e, z: lo.z + span * 0.25 }]];
            ctx.lineWidth = 1; ctx.strokeStyle = COL.axis; ctx.fillStyle = COL.text; ctx.font = '11px sans-serif';
            axes.forEach(function (ax) { var b = proj(ax[1]); ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillText(ax[0], b.x + 3, b.y); });
            lines.forEach(function (l) {
                if (l.pts.length < 2) return;
                ctx.strokeStyle = l.col; ctx.lineWidth = l.w; if (ctx.setLineDash) ctx.setLineDash(l.dash ? [5, 4] : []);
                ctx.beginPath(); l.pts.forEach(function (p, i) { var q = proj(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }); ctx.stroke();
                if (ctx.setLineDash) ctx.setLineDash([]);
                if (l.name) { var e0 = proj(l.pts[l.pts.length - 1]); ctx.fillStyle = l.col; ctx.fillText(String(l.name), e0.x + 4, e0.y); }
            });
            tgts.forEach(function (t) {
                var q = proj(t), r = Math.max(4, (_fin(t.r) ? t.r : 0) * Math.min(cw, ch) * 0.8 / span * V.zoom);
                ctx.strokeStyle = COL.target; ctx.fillStyle = COL.target; ctx.globalAlpha = 0.25; ctx.beginPath(); if (ctx.arc) ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
                ctx.fillText(String(t.label || t.id || ''), q.x + r + 3, q.y);
            });
            var sc = typeof o.toDisp === 'function' ? o.toDisp(span) : span;
            ctx.fillStyle = COL.text; ctx.fillText('box ' + Math.round(sc) + ' ' + (o.lengthLabel || 'ft') + (st.mode === 'webgl' ? '' : ' · 2D view (WebGL not available)'), 8, ch - 8);
        }
        // ── WebGL (three.js through the simulator loader) ──
        function buildThree(THREE) {
            var c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch; if (c2.style) { c2.style.width = '100%'; c2.style.maxWidth = cw + 'px'; }
            var R = new THREE.WebGLRenderer({ canvas: c2, antialias: true, preserveDrawingBuffer: true });
            if (R.setPixelRatio) R.setPixelRatio(Math.min(2, G.devicePixelRatio || 1));
            if (R.setSize) R.setSize(cw, ch, false);
            var scene = new THREE.Scene(), half = span * 0.6, cam = new THREE.OrthographicCamera(-half * cw / ch, half * cw / ch, half, -half, -span * 20, span * 20);
            var geos = [], mats = [];
            var w3 = function (p) { return [p.e - C.e, -(p.z - C.z), -(p.n - C.n)]; };
            lines.forEach(function (l) {
                if (l.pts.length < 2) return;
                var g = new THREE.BufferGeometry(), arr = []; l.pts.forEach(function (p) { arr.push.apply(arr, w3(p)); });
                g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
                var m = l.dash && THREE.LineDashedMaterial ? new THREE.LineDashedMaterial({ color: l.col, dashSize: span / 60, gapSize: span / 80 }) : new THREE.LineBasicMaterial({ color: l.col });
                var ln = new THREE.Line(g, m); if (l.dash && ln.computeLineDistances) ln.computeLineDistances();
                scene.add(ln); geos.push(g); mats.push(m);
            });
            tgts.forEach(function (t) {
                var g = new THREE.SphereGeometry(Math.max(span / 120, _fin(t.r) ? t.r : 0), 16, 12), m = new THREE.MeshBasicMaterial({ color: COL.target, transparent: true, opacity: 0.45 });
                var me = new THREE.Mesh(g, m), q = w3(t); me.position.set(q[0], q[1], q[2]); scene.add(me); geos.push(g); mats.push(m);
            });
            return { R: R, scene: scene, cam: cam, canvas: c2, geos: geos, mats: mats };
        }
        function draw3() {
            var T = st.three; if (!T) return;
            var r = span * 4, cp = Math.cos(V.pitch), x = r * cp * Math.sin(V.yaw), z = r * cp * Math.cos(V.yaw), y = r * Math.sin(V.pitch);
            T.cam.position.set(x, y, z); T.cam.zoom = V.zoom; if (T.cam.updateProjectionMatrix) T.cam.updateProjectionMatrix();
            if (T.cam.lookAt) T.cam.lookAt(0, 0, 0);
            T.R.render(T.scene, T.cam);
        }
        function paint() { if (st.disposed) return; if (st.mode === 'webgl') draw3(); else draw2d(); }
        function request() { if (st.disposed || st.frame != null) return; st.frame = _raf(function () { st.frame = null; paint(); }); if (st.frame == null) paint(); }
        function reset() { V.yaw = V0.yaw; V.pitch = V0.pitch; V.zoom = V0.zoom; request(); }
        function zoomBy(f) { V.zoom = Math.max(0.1, Math.min(50, V.zoom * f)); request(); }
        function on(el, ev, fn, opt) { if (el && el.addEventListener) { el.addEventListener(ev, fn, opt); st.listeners.push([el, ev, fn, opt]); } }
        function bind(el) {
            on(el, 'pointerdown', function (e) { st.drag = { x: e.clientX || 0, y: e.clientY || 0 }; if (el.setPointerCapture && e.pointerId != null) { try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } } });
            on(el, 'pointermove', function (e) { if (!st.drag) return; var dx = (e.clientX || 0) - st.drag.x, dy = (e.clientY || 0) - st.drag.y; st.drag = { x: e.clientX || 0, y: e.clientY || 0 }; V.yaw += dx * 0.01; V.pitch = Math.max(-1.5, Math.min(1.5, V.pitch + dy * 0.01)); request(); });
            on(el, 'pointerup', function () { st.drag = null; });
            on(el, 'pointercancel', function () { st.drag = null; });
            on(el, 'wheel', function (e) { if (e.preventDefault) e.preventDefault(); zoomBy((e.deltaY || 0) > 0 ? 1 / 1.15 : 1.15); }, { passive: false });
            on(el, 'dblclick', reset);
            on(el, 'keydown', function (e) {
                var k = e.key, used = true;
                if (k === '+' || k === '=') zoomBy(1.25); else if (k === '-' || k === '_') zoomBy(0.8); else if (k === '0' || k === 'Home') reset();
                else if (k === 'ArrowLeft' || k === 'ArrowRight') { V.yaw += (k === 'ArrowLeft' ? -0.1 : 0.1); request(); }
                else if (k === 'ArrowUp' || k === 'ArrowDown') { V.pitch = Math.max(-1.5, Math.min(1.5, V.pitch + (k === 'ArrowUp' ? -0.1 : 0.1))); request(); }
                else used = false;
                if (used && e.preventDefault) e.preventDefault();
            });
        }
        function unbind() { st.listeners.forEach(function (l) { try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) { /* ignore */ } }); st.listeners = []; }
        function snapshot() { var c = st.mode === 'webgl' && st.three ? st.three.canvas : cv; try { if (st.mode !== 'webgl') draw2d(); else draw3(); return c.toDataURL ? c.toDataURL('image/png') : null; } catch (e) { return null; } }
        function dispose() {
            if (st.disposed) return;
            st.disposed = true; _caf(st.frame); st.frame = null; unbind();
            var T = st.three; st.three = null;
            if (T) {
                T.geos.forEach(function (g) { if (g && g.dispose) g.dispose(); }); T.mats.forEach(function (m) { if (m && m.dispose) m.dispose(); });
                if (T.R.dispose) T.R.dispose(); if (T.R.forceContextLoss) { try { T.R.forceContextLoss(); } catch (e) { /* ignore */ } }
            }
            if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
            handle.mode = st.mode;
        }
        var handle = { ok: true, mode: 'fallback', dispose: dispose, snapshot: snapshot, redraw: request, ready: null };
        cv.__h2oilSnapshot = snapshot;
        bind(cv);
        draw2d();                                    // the fallback draws at once (the first frame, no rAF)
        var T3 = G.WTS_3d, sup = false;
        try { sup = !!(T3 && typeof T3.isSupported === 'function' && T3.isSupported() && typeof T3.loadThree === 'function'); } catch (e) { sup = false; }
        if (sup) {
            var pr; try { pr = T3.loadThree(); } catch (e) { pr = null; }
            if (pr && typeof pr.then === 'function') {
                handle.ready = pr.then(function (THREE) {
                    if (st.disposed || !THREE || typeof THREE.WebGLRenderer !== 'function') return handle.mode;
                    var T;
                    try { T = buildThree(THREE); } catch (e) { return handle.mode; }
                    st.three = T; st.mode = handle.mode = 'webgl';
                    unbind(); bind(T.canvas);
                    T.canvas.__h2oilSnapshot = snapshot; T.canvas.setAttribute && T.canvas.setAttribute('tabindex', '0');
                    if (cv.parentNode) cv.parentNode.replaceChild(T.canvas, cv);
                    draw3();                         // the first WebGL frame (no rAF)
                    return handle.mode;
                }, function () { return handle.mode; });
            }
        }
        return handle;
    }

    G.WTS_wp_plan3d = { VERSION: '1.0.0', mount: mount };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    if (!(G.WTS_wp_plan3d && typeof G.WTS_wp_plan3d.mount === 'function' && G.WTS_wp_plan3d.mount(null).ok === false) && typeof console !== 'undefined') console.error('[wp-plan3d self-test] failed');
})();
