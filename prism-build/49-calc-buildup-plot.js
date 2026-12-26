// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 — Build-up Surveillance: PLOTS (window.WTS_buildup.plot)
// helper module: does not add a page to window.WTS_calcRegistry
//
// Plan: docs/BUILDUP-SURVEILLANCE-PLAN.md §3.11, §6.3 (WP6), D20.
//
//   loglog(canvas, {series:[{dt, y, kind:'dp'|'deriv'|'model', color, dash, mask, label}],
//                   band:{dt0, dt1}|null, markersNeg:[{dt, y}], xLabel, yLabel, title})
//       page-local log-log renderer (the host drawLineChart is linear only): decade grid,
//       points for data, lines for model curves, the IARF band shaded, negative-derivative
//       markers drawn as crosses at their absolute value (never logged as negative).
//   overlay(canvas, tests[, opts])  rate-normalised Δp/q and Δp′/q of every test
//       tests = [{id, dt:[], dpq:[], derivq:[], color?}]   (opts: xLabel, yLabel)
//   trend(canvas, spec)  time-axis chart: spec = {datasets:[{label, color, data:[{x,y}], dash, points,
//       width}], thresholds:[{label, y, color, dash}], xLabel, yLabel, yInt, xMin, xMax}. Round steps on both
//       axes (0, 20, 40 days; whole numbers with yInt), decimals from the step.
//
// 6.5: the legend stands in a row above the plot, never over the curves. A canvas may carry __buView {w, h, s}: its size
// on the screen and the density of the screen, so letters keep their size and nothing is stretched; without it the
// canvas is drawn 1 : 1 at its own width and height.
//
// Series arrive already converted to display units (the page uses WTS_units.convertCategory);
// labels arrive in display units too. Every renderer sets role="img" and an aria-label summary.
// Colours follow the host chart palette. Canvas only; no timers, no listeners.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var B = G.WTS_buildup = G.WTS_buildup || {};
    var P = B.plot = B.plot || {};

    var BG = '#0d1117', GRID = '#21262d', TICK = '#8b949e', AXIS = '#8b949e';
    // distinct hues first (blue, orange, green, purple, red, yellow, cyan, pink), lighter variants after; beyond 8 series
    // the overlay also switches to open markers, so no two tests look alike
    var PALETTE = ['#58a6ff', '#f0883e', '#3fb950', '#d2a8ff', '#ff7b72', '#e3b341', '#39c5cf', '#f778ba', '#a5d6ff', '#ffa657', '#56d364', '#bc8cff'];
    var OPEN_FROM = 8;

    // The size to draw in: that of the screen, scaled to the pixels of the canvas.
    function _view(cv, c) {
        var v = cv && cv.__buView, o = v && v.w > 0 && v.h > 0 ? { w: v.w, h: v.h, s: v.s || 1 } : { w: cv.width || 720, h: cv.height || 300, s: 1 };
        if (c && typeof c.setTransform === 'function') c.setTransform(o.s, 0, 0, o.s, 0, 0);
        return o;
    }
    // The legend in one row above the plot (more rows only where the width is not enough). entries [{label, color, dash,
    // kind: 'line'|'point'|'deriv'|'open'|'bar'}]. c = null only counts. → height in px
    function _legendRow(c, entries, x0, y0, maxW, draw) {
        var list = (entries || []).filter(function (e) { return e && e.label; });
        if (!list.length) return 0;
        if (c) c.font = '11px sans-serif';
        var x = x0, y = y0, rows = 1;
        list.forEach(function (e, i) {
            var s = String(e.label), m = 0;
            try { m = (c && typeof c.measureText === 'function' && c.measureText(s)) ? c.measureText(s).width : 0; } catch (q) { m = 0; }
            var w = 18 + (m || s.length * 6) + 14;
            if (x > x0 && x + w - 14 > x0 + maxW) { x = x0; y += 15; rows++; }
            if (draw && c) {
                var col = e.color || PALETTE[i % PALETTE.length];
                c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2;
                if (typeof c.setLineDash === 'function') c.setLineDash(e.dash || []);
                if (e.kind === 'point' || e.kind === 'open') { c.beginPath(); c.arc(x + 6, y, 3, 0, Math.PI * 2); if (e.kind === 'open') { c.lineWidth = 1.5; c.stroke(); } else c.fill(); }
                else if (e.kind === 'deriv') { c.beginPath(); c.moveTo(x + 6, y - 3.2); c.lineTo(x + 9, y + 2.4); c.lineTo(x + 3, y + 2.4); c.closePath(); c.fill(); }
                else if (e.kind === 'bar') { c.beginPath(); c.moveTo(x + 6, y - 5); c.lineTo(x + 6, y + 5); c.moveTo(x + 2, y - 5); c.lineTo(x + 10, y - 5); c.moveTo(x + 2, y + 5); c.lineTo(x + 10, y + 5); c.stroke(); }
                else { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 13, y); c.stroke(); }
                if (typeof c.setLineDash === 'function') c.setLineDash([]);
                c.fillStyle = AXIS; c.textAlign = 'left'; c.fillText(s, x + 18, y + 4);
            }
            x += w;
        });
        return rows * 15;
    }
    // Round steps: 1, 2, 2.5 or 5 times a power of ten, about n of them; whole: never a step under 1. → {v: [values], dec}
    function _ticks(lo, hi, n, whole) {
        var span = hi - lo;
        if (!(span > 0) || !_fin(span)) return { v: [lo], dec: 0 };
        var raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10 + 1e-9)), m = raw / p;
        var st = (m <= 1.0001 ? 1 : m <= 2.0001 ? 2 : m <= 2.5001 ? 2.5 : m <= 5.0001 ? 5 : 10) * p;
        if (whole && st < 1) st = 1; else if (whole && st === 2.5) st = 5;
        var dec = 0; while (dec < 8 && Math.abs(st * Math.pow(10, dec) - Math.round(st * Math.pow(10, dec))) > 1e-6) dec++;
        var out = [], k0 = Math.ceil(lo / st - 1e-9), k1 = Math.floor(hi / st + 1e-9);
        for (var k = k0; k <= k1 && out.length < 60; k++) out.push(k === 0 ? 0 : k * st);
        return { v: out, dec: dec };
    }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _ctx(cv) { try { return cv && typeof cv.getContext === 'function' ? cv.getContext('2d') : null; } catch (e) { return null; } }
    function _num(v, d) {
        if (!_fin(v)) return '—';
        try { return (typeof G.WTS_fmtNum === 'function') ? G.WTS_fmtNum(v, 0, d) : Number(v).toLocaleString(undefined, { maximumFractionDigits: d }); }
        catch (e) { return Number(v).toFixed(d); }
    }
    function _aria(cv, text) {
        if (!cv || typeof cv.setAttribute !== 'function') return;
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', String(text).slice(0, 400));
    }
    function _decTick(v) {
        var e = Math.round(Math.log(v) / Math.LN10);
        if (Math.abs(e) <= 3) return _num(Math.pow(10, e), Math.max(0, -e));
        return '1e' + e;
    }
    function _bounds(vals) {
        var lo = Infinity, hi = -Infinity;
        for (var i = 0; i < vals.length; i++) { var v = vals[i]; if (_fin(v) && v > 0) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        if (!(lo < Infinity)) return null;
        var a = Math.floor(Math.log(lo) / Math.LN10), b = Math.ceil(Math.log(hi) / Math.LN10);
        if (b <= a) b = a + 1;
        return { lo: a, hi: b };
    }

    // ── log-log ──
    function loglog(cv, o) {
        o = o || {};
        var series = Array.isArray(o.series) ? o.series : [];
        var xs = [], ys = [], npts = 0;
        series.forEach(function (s) {
            var dt = s.dt || [], y = s.y || [];
            for (var i = 0; i < dt.length; i++) {
                if (s.mask && s.mask[i] === false) continue;
                if (_fin(dt[i]) && dt[i] > 0 && _fin(y[i]) && y[i] > 0) { xs.push(dt[i]); ys.push(y[i]); if (s.kind !== 'model') npts++; }
            }
        });
        (o.markersNeg || []).forEach(function (m) { if (m && _fin(m.dt) && m.dt > 0 && _fin(m.y) && Math.abs(m.y) > 0) { xs.push(m.dt); ys.push(Math.abs(m.y)); } });
        var label = 'Log-log chart of ' + (o.yLabel || 'pressure change and derivative') + ' against ' + (o.xLabel || 'shut-in time') + ': ' + npts + ' points';
        var c = _ctx(cv);
        if (!c) { _aria(cv, label); return { ok: false, points: npts }; }
        var view = _view(cv, c), W = view.w, H = view.h;
        var leg = series.map(function (s, si) {
            return s.label ? { label: String(s.label), color: s.color || PALETTE[si % PALETTE.length], dash: s.dash,
                kind: s.kind === 'model' ? 'line' : (s.open ? 'open' : (s.kind === 'deriv' ? 'deriv' : 'point')) } : null;
        });
        if (o.band && _fin(o.band.dt0) && o.bandLabel) leg.push({ label: String(o.bandLabel), color: 'rgba(63,185,80,0.55)', kind: 'line' });
        var pad = { t: 14 + _legendRow(c, leg, 52, 12, W - 66), r: 14, b: 38, l: 52 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        c.fillStyle = BG; c.fillRect(0, 0, W, H);
        var bx = _bounds(xs), by = _bounds(ys);
        if (!bx || !by) {
            c.fillStyle = TICK; c.font = '12px sans-serif'; c.textAlign = 'center';
            c.fillText('No data to plot', W / 2, H / 2);
            _aria(cv, label);
            return { ok: false, points: 0 };
        }
        var lx = function (v) { return pad.l + (Math.log(v) / Math.LN10 - bx.lo) / (bx.hi - bx.lo) * pw; };
        var ly = function (v) { return pad.t + ph - (Math.log(v) / Math.LN10 - by.lo) / (by.hi - by.lo) * ph; };
        // band
        if (o.band && _fin(o.band.dt0) && _fin(o.band.dt1) && o.band.dt1 > o.band.dt0 && o.band.dt0 > 0) {
            var x0 = Math.max(pad.l, lx(o.band.dt0)), x1 = Math.min(pad.l + pw, lx(o.band.dt1));
            if (x1 > x0) { c.fillStyle = 'rgba(63,185,80,0.12)'; c.fillRect(x0, pad.t, x1 - x0, ph); }
        }
        // grid
        c.strokeStyle = GRID; c.lineWidth = 1; c.font = '11px sans-serif'; c.fillStyle = TICK;
        var d, v, k;
        for (d = bx.lo; d <= bx.hi; d++) {
            v = Math.pow(10, d);
            c.beginPath(); c.moveTo(lx(v), pad.t); c.lineTo(lx(v), pad.t + ph); c.stroke();
            c.textAlign = 'center'; c.fillText(_decTick(v), lx(v), H - pad.b + 14);
            if (d < bx.hi) for (k = 2; k < 10; k++) { var xm = lx(k * v); c.strokeStyle = 'rgba(33,38,45,0.6)'; c.beginPath(); c.moveTo(xm, pad.t); c.lineTo(xm, pad.t + ph); c.stroke(); c.strokeStyle = GRID; }
        }
        for (d = by.lo; d <= by.hi; d++) {
            v = Math.pow(10, d);
            c.beginPath(); c.moveTo(pad.l, ly(v)); c.lineTo(pad.l + pw, ly(v)); c.stroke();
            c.textAlign = 'right'; c.fillText(_decTick(v), pad.l - 6, ly(v) + 4);
        }
        c.fillStyle = AXIS; c.font = '12px sans-serif'; c.textAlign = 'center';
        if (o.xLabel) c.fillText(o.xLabel, pad.l + pw / 2, H - 7);
        if (o.yLabel) { c.save(); c.translate(12, pad.t + ph / 2); c.rotate(-Math.PI / 2); c.fillText(o.yLabel, 0, 0); c.restore(); }
        // series
        series.forEach(function (s, si) {
            var col = s.color || PALETTE[si % PALETTE.length], dt = s.dt || [], y = s.y || [];
            if (s.kind === 'model') {
                c.strokeStyle = col; c.lineWidth = 2;
                if (typeof c.setLineDash === 'function') c.setLineDash(s.dash || []);
                c.beginPath();
                var started = false;
                for (var i = 0; i < dt.length; i++) {
                    if (!(_fin(dt[i]) && dt[i] > 0 && _fin(y[i]) && y[i] > 0)) { started = false; continue; }
                    if (!started) { c.moveTo(lx(dt[i]), ly(y[i])); started = true; } else c.lineTo(lx(dt[i]), ly(y[i]));
                }
                c.stroke();
                if (typeof c.setLineDash === 'function') c.setLineDash([]);
            } else {
                c.fillStyle = col; c.strokeStyle = col;
                for (var j = 0; j < dt.length; j++) {
                    if (s.mask && s.mask[j] === false) continue;
                    if (!(_fin(dt[j]) && dt[j] > 0 && _fin(y[j]) && y[j] > 0)) continue;
                    var px = lx(dt[j]), py = ly(y[j]);
                    c.beginPath();
                    if (s.kind === 'deriv') { c.moveTo(px, py - 3.2); c.lineTo(px + 3, py + 2.4); c.lineTo(px - 3, py + 2.4); c.closePath(); }
                    else c.arc(px, py, 2.6, 0, Math.PI * 2);
                    if (s.open) { c.lineWidth = 1.2; c.stroke(); } else c.fill();
                }
            }
        });
        // negative-derivative markers (crosses at |y|)
        c.strokeStyle = '#ff7b72'; c.lineWidth = 1.5;
        (o.markersNeg || []).forEach(function (m) {
            if (!(m && _fin(m.dt) && m.dt > 0 && _fin(m.y) && Math.abs(m.y) > 0)) return;
            var px = lx(m.dt), py = ly(Math.abs(m.y));
            c.beginPath(); c.moveTo(px - 3, py - 3); c.lineTo(px + 3, py + 3); c.moveTo(px + 3, py - 3); c.lineTo(px - 3, py + 3); c.stroke();
        });
        _legendRow(c, leg, pad.l, 12, W - 66, true);
        var xr = 'over ' + (o.xLabel || 'time') + ' ' + _decTick(Math.pow(10, bx.lo)) + ' to ' + _decTick(Math.pow(10, bx.hi));
        _aria(cv, label + ', ' + xr + (o.band && _fin(o.band.dt0) ? ', IARF window shaded' : '') + '.');
        return { ok: true, points: npts };
    }

    // ── rate-normalised overlay ──
    function overlay(cv, tests, opts) {
        opts = opts || {};
        var series = [];
        (Array.isArray(tests) ? tests : []).forEach(function (t, i) {
            var col = t.color || PALETTE[i % PALETTE.length], open = i >= OPEN_FROM;   // beyond 8 tests: open markers too
            series.push({ dt: t.dt || [], y: t.dpq || [], kind: 'dp', color: col, open: open, label: String(t.id || ('Test ' + (i + 1))) });
            series.push({ dt: t.dt || [], y: t.derivq || [], kind: 'deriv', color: col, open: open });
        });
        var r = loglog(cv, { series: series, xLabel: opts.xLabel, yLabel: opts.yLabel || 'rate-normalised pressure change' });
        if (cv && typeof cv.setAttribute === 'function') {
            var n = (Array.isArray(tests) ? tests.length : 0);
            cv.setAttribute('aria-label', ('Rate-normalised overlay of ' + n + ' tests (the same derivative plateau means the same kh): ' + (r.points || 0) + ' points.').slice(0, 400));
        }
        return r;
    }

    // ── time-axis charts ──
    function _minMax(a) {
        var lo = Infinity, hi = -Infinity;
        for (var i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
        return lo <= hi ? [lo, hi] : null;
    }
    // spec.datasets[].hollow: points drawn as open circles (for example excluded tests), no line;
    // spec.bars [{x, lo, hi}] (+ barsLabel, barsColor): vertical range bars with caps, with a legend entry.
    function trend(cv, spec) {
        spec = spec || {};
        var ds = [], hollow = [], bars = [], xs = [], ys = [], n = 0;
        (spec.datasets || []).forEach(function (d) {
            var data = (d.data || []).filter(function (p) { return p && _fin(p.x) && _fin(p.y); });
            n += data.length;
            if (!data.length) return;
            (d.hollow ? hollow : ds).push({ label: d.label || '', color: d.color || (d.hollow ? AXIS : PALETTE[ds.length % PALETTE.length]), data: data, dash: d.dash, points: d.points, width: d.width });
            data.forEach(function (p) { xs.push(p.x); ys.push(p.y); });
        });
        (spec.bars || []).forEach(function (b) { if (b && _fin(b.x) && _fin(b.lo) && _fin(b.hi)) { bars.push({ x: b.x, lo: Math.min(b.lo, b.hi), hi: Math.max(b.lo, b.hi) }); xs.push(b.x); ys.push(b.lo, b.hi); } });
        var th = (spec.thresholds || []).filter(function (t) { return t && _fin(t.y); });
        var xr = _minMax(xs), c = _ctx(cv), any = !!xr;
        th.forEach(function (t) { ys.push(t.y); });
        var yr = _minMax(ys);
        // our own summary (the page's placeholder label is not one): series names and point counts
        var parts = (spec.datasets || []).filter(function (d) { return d && d.label; }).map(function (d) {
            return d.label + ' ' + (d.data || []).filter(function (p) { return p && _fin(p.x) && _fin(p.y); }).length;
        });
        if (bars.length) parts.push((spec.barsLabel || 'Range') + ' ' + bars.length);
        _aria(cv, 'Chart of ' + (spec.yLabel || 'value') + ' against ' + (spec.xLabel || 'days') + ': ' + n + ' points' + (parts.length ? ' (' + parts.join(', ') + ')' : '') + '.');
        if (!c) return { ok: false, points: n };
        var view = _view(cv, c), W = view.w, H = view.h;
        c.fillStyle = BG; c.fillRect(0, 0, W, H);
        if (!any || !yr) {
            c.fillStyle = TICK; c.font = '12px sans-serif'; c.textAlign = 'center';
            c.fillText('No data to plot', W / 2, H / 2);
            return { ok: false, points: n };
        }
        var leg = ds.map(function (d) { return { label: d.label, color: d.color, dash: d.dash, kind: (d.width != null && d.width < 0.5) || d.points === 'only' ? 'point' : 'line' }; })
            .concat(hollow.map(function (d) { return { label: d.label, color: d.color, kind: 'open' }; }))
            .concat(bars.length ? [{ label: spec.barsLabel || 'Range', color: spec.barsColor || '#79c0ff', kind: 'bar' }] : [])
            .concat(th.map(function (t) { return { label: t.label || '', color: t.color || AXIS, dash: t.dash || [6, 4] }; }));
        var x0 = _fin(spec.xMin) ? spec.xMin : xr[0], x1 = _fin(spec.xMax) ? spec.xMax : xr[1], y0 = yr[0], y1 = yr[1];
        if (x0 === x1) { x0 -= 0.5; x1 += 0.5; }
        if (y0 === y1) { var dy = Math.max(1e-6, Math.abs(y0) * 0.001, spec.yInt ? 1 : 0.5); y0 -= dy; y1 += dy; }
        var xp = (x1 - x0) * 0.03, yp = (y1 - y0) * 0.07, d0 = xr[0], d1 = xr[1];
        x0 -= xp; x1 += xp; y0 -= yp; y1 += yp;
        var padT = 14 + _legendRow(c, leg, 60, 12, W - 74), ph = H - padT - 38;
        var ty = _ticks(y0, y1, Math.max(2, Math.min(7, ph / 34)), !!spec.yInt), tw = 0;
        c.font = '11px sans-serif';
        ty.v.forEach(function (v) { var m = 0, q = _num(v, ty.dec); try { m = typeof c.measureText === 'function' ? c.measureText(q).width : 0; } catch (e) { m = 0; } tw = Math.max(tw, m || q.length * 6); });
        var pad = { t: padT, r: 14, b: 38, l: Math.max(44, Math.round(tw) + 30) }, pw = W - pad.l - pad.r;
        var fx = function (v) { return pad.l + (v - x0) / (x1 - x0) * pw; }, fy = function (v) { return pad.t + ph - (v - y0) / (y1 - y0) * ph; };
        var tx = _ticks(x0, x1, Math.max(2, Math.min(9, pw / 70)), false);
        c.strokeStyle = GRID; c.lineWidth = 1; c.fillStyle = TICK;
        c.textAlign = 'right';
        ty.v.forEach(function (v) { var y = fy(v); c.beginPath(); c.moveTo(pad.l, y); c.lineTo(pad.l + pw, y); c.stroke(); c.fillText(_num(v, ty.dec), pad.l - 6, y + 4); });
        c.textAlign = 'center';
        tx.v.forEach(function (v) { var x = fx(v); c.beginPath(); c.moveTo(x, pad.t); c.lineTo(x, pad.t + ph); c.stroke(); c.fillText(_num(v, tx.dec), x, pad.t + ph + 14); });
        c.fillStyle = AXIS; c.font = '12px sans-serif';
        if (spec.xLabel) c.fillText(spec.xLabel, pad.l + pw / 2, H - 7);
        if (spec.yLabel) { c.save(); c.translate(12, pad.t + ph / 2); c.rotate(-Math.PI / 2); c.fillText(spec.yLabel, 0, 0); c.restore(); }
        var dashed = function (d) { if (typeof c.setLineDash === 'function') c.setLineDash(d || []); };
        th.forEach(function (t) { c.strokeStyle = t.color || AXIS; c.lineWidth = 1.5; dashed(t.dash || [6, 4]); c.beginPath(); c.moveTo(fx(d0), fy(t.y)); c.lineTo(fx(d1), fy(t.y)); c.stroke(); });
        ds.forEach(function (d) {
            c.strokeStyle = d.color; c.fillStyle = d.color; c.lineWidth = d.width || 2; dashed(d.dash);
            c.beginPath();
            d.data.forEach(function (p, i) { if (i) c.lineTo(fx(p.x), fy(p.y)); else c.moveTo(fx(p.x), fy(p.y)); });
            c.stroke(); dashed(null);
            if (d.points !== false) d.data.forEach(function (p) { c.beginPath(); c.arc(fx(p.x), fy(p.y), 3, 0, Math.PI * 2); c.fill(); });
        });
        dashed(null);
        if (bars.length) {
            c.strokeStyle = spec.barsColor || '#79c0ff'; c.lineWidth = 1.5;
            bars.forEach(function (b) {
                var x = fx(b.x), a0 = fy(b.lo), a1 = fy(b.hi);
                c.beginPath(); c.moveTo(x, a0); c.lineTo(x, a1); c.moveTo(x - 4, a0); c.lineTo(x + 4, a0); c.moveTo(x - 4, a1); c.lineTo(x + 4, a1); c.stroke();
            });
        }
        hollow.forEach(function (d) { c.strokeStyle = d.color; c.lineWidth = 1.5; d.data.forEach(function (p) { c.beginPath(); c.arc(fx(p.x), fy(p.y), 4, 0, Math.PI * 2); c.stroke(); }); });
        _legendRow(c, leg, pad.l, 12, W - 74, true);
        return { ok: true, points: n };
    }

    P.loglog = loglog;
    P.overlay = overlay;
    P.trend = trend;
    P.ticks = _ticks;
    P.PALETTE = PALETTE.slice();
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var P = G.WTS_buildup && G.WTS_buildup.plot;
    if (!P || typeof P.loglog !== 'function') return;
    var r = P.loglog(null, { series: [{ dt: [0.01, 0.1, 1], y: [1, 10, 20], kind: 'dp' }] });
    if (!r || r.points !== 3) { if (typeof console !== 'undefined') console.error('[buildup-plot self-test] FAILED: point count'); }
})();
