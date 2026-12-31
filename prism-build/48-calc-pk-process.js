// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_processForms — the form of the pages Separation & Process and Flare & Relief (release 6.6, docs/UI-PLAN.md 5.5
// and 5.6). The pages draw themselves in the host; the last line of their render function calls WTS_processForms.<route>(body), which hands the page to
// WTS_pageKit.mount(). Nothing here calculates: what stands on the screen in another form than in the report comes from what the calculation left behind.
//
//   <route>(body)                      sephand, seprate, sep, flare, prv, flamearr, heater; dispersion(root) and flareghg(root) for the two plug-in pages
//   errors(resId, [[id, text], …])     the error list of a page: the field is red, its line leads to it, in the order of the fields on the page
//   twin(row, html) · off(el) · put    a result line that reads otherwise on the screen (unit of the header): the old line stays for the report, closed
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, P = {};
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function each(l, f) { [].forEach.call(l || [], f); }
    function words(e) { return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    function metric() { var u = G.WTS_units; return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function num(x, dp) { return G.WTS_numFormat && G.WTS_numFormat.fmt ? G.WTS_numFormat.fmt(x, dp) : fmt(x, dp); }      // fmt: the number format of the host
    // a stored Field value in the unit of the header, as the results of the host write it
    function u(v, cat, dp, dpM) { return _uFmt(v, cat, dp, null, dpM); }
    function off(e) { if (!e) return; e.classList.add('wts-pane-off'); e.setAttribute('inert', ''); e.setAttribute('aria-hidden', 'true'); }
    // a box that the report prints and the screen shows in another form: closed for good, on no tab
    function shut(b) { if (!b) return; b.removeAttribute('data-wts-pane'); off(b); }
    function box(res, title) { var r = null; each(res.querySelectorAll('.rbox'), function (b) { var t = b.querySelector('.rbox-title'); if (!r && t && words(t).toLowerCase().indexOf(title.toLowerCase()) === 0) r = b; }); return r; }
    function rowOf(b, label) { var r = null; each(b ? b.querySelectorAll('.rrow:not(.rp-skip)') : [], function (y) { if (!r && words(y.querySelector('.rl')).toLowerCase().indexOf(label.toLowerCase()) === 0) r = y; }); return r; }
    function twin(row, html, label) {
        if (!row) return null; var t = row.nextElementSibling, v = row.querySelector('.rv'); if (!t || !t.classList.contains('pk-twin')) { t = mk('div', 'rrow rp-skip pk-twin'); t.setAttribute('data-rp-nosnap', ''); row.parentNode.insertBefore(t, row.nextSibling); }
        t.innerHTML = '<span class="rl">' + (label || row.querySelector('.rl').innerHTML) + '</span><span class="rv' + (String(html).length <= 22 ? ' pgk-n' : '') + '">' + html + '</span>'; if (v && v.style.color) t.lastChild.style.color = v.style.color; off(row); return t;
    }
    // where the number of a tile stands (tile.at): the line on the screen, that is the twin of a report line
    function seen(res, title, label) { return function () { var b = $(res) && box($(res), title), y = b && rowOf(b, label), t = y && y.nextElementSibling; return t && t.classList.contains('pk-twin') ? t : y || b; }; }
    // an additional box of the screen inside the results, kept while they stand
    function put(res, id, title, html, before) { var b = $(id); if (b && res.contains(b)) { b.lastChild.innerHTML = html; return b; } b = mk('div', 'rbox rp-skip', '<div class="rbox-title">' + title + '</div><div></div>'); b.id = id; b.setAttribute('data-rp-nosnap', ''); b.setAttribute('data-no-persist', ''); b.lastChild.innerHTML = html; res.insertBefore(b, before || null); return b; }
    function errors(resId, list) {
        var r = $(resId); if (!r) return; var all = D.querySelectorAll('#pgBody input,#pgBody select'), at = function (id) { var k = -1; each(all, function (e, i) { if (e.id === id) k = i; }); return k; };
        clear(r); var seen = {}, L = list.map(function (x) { return { id: x[0], t: x[1], k: at(x[0]) }; }).filter(function (x) { if (x.id && seen[x.id]) return false; seen[x.id] = 1; return true; }).sort(function (a, b) { return a.k - b.k; });
        L.forEach(function (x) { var e = $(x.id); if (e) e.classList.add('input-err'); });
        r.innerHTML = '<div class="val-error"><strong>' + (L.length === 1 ? 'One entry is not right:' : 'Please correct:') + '</strong><ul>' + L.map(function (x) { return '<li>' + x.t + '</li>'; }).join('') + '</ul></div>';
    }
    function clear() { each(D.querySelectorAll('#pgBody .input-err'), function (e) { e.classList.remove('input-err'); }); }
    function kitStored(id) { var v = '', e = $(id); if (e && G.WTS_units) G.WTS_units.runCanonical(function () { v = e.value; }); return v; }
    function kit() { return G.WTS_pageKit || null; }
    function st(r) { var s = G.WTS_state && G.WTS_state[r]; return s && s.ok ? s : null; }
    function css(id, text) { if (!D || !D.head || $(id)) return; var s = D.createElement('style'); s.id = id; s.textContent = text; D.head.appendChild(s); }
    // the words of a closed fold, where the plain list of its values is too long for the line
    function foldText(F, id, fn) { F.folds.forEach(function (f) { if (!f.api || (f.o.ids || []).indexOf(id) < 0) return; var v = f.el.querySelector('.wts-fold-v'); f.api.sum = function () { v.textContent = fn(); }; f.api.sum(); }); }
    // rows of a result box as a fold in it; they stay in the report
    function foldRows(b, title, key, rows, says) {
        rows = rows.filter(Boolean); if (!rows.length) return; var s = mk('section', 'wts-fold', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v">' + (says || '') + '</span></button><div class="wts-fold-p"></div>');
        rows[0].parentNode.insertBefore(s, rows[0]); rows.forEach(function (r) { s.lastChild.appendChild(r); }); G.WTS_ui.fold(s, { key: key, sum: function () { return says || ''; } });
    }
    // fields that belong together on one line, names over them
    function side(ids, more) { ids.forEach(function (i) { var g = $(i).closest('.fg'); g.classList.add('pk-side'); if (more) g.classList.add(more); each(g.querySelectorAll('.fg-item>span:not(.wts-u):not(.wts-u0)'), function (n) { n.classList.add('wts-vh'); }); }); }
    // A field that stores metres shows 30 m as 98.4252 ft. Where the stored number is a short one (nobody typed the long one), three figures stand there; the exact
    // value stays behind it (the memo of the units layer) until somebody types. What was typed in the shown unit keeps every figure.
    function figures(t) { return String(t).replace(/e.*$/i, '').replace(/^[-+0.]+/, '').replace('.', '').length; }
    function tidy(e) {
        var U0 = G.WTS_units, n = U0 && U0.entryNow ? U0.entryNow(e) : null, m = n && n.memo, v = m ? parseFloat(n.v) : NaN; if (!m || m.sys !== 'imperial' || String(m.shown) !== n.v || !isFinite(v) || figures(n.v) < 5 || figures(m.orig) > 4) return;
        var a = Math.abs(v), t = String(a >= 100 ? Math.round(v) : Number(v.toPrecision(3))); if (t === n.v || D.activeElement === e) return; U0.typeInto(e, t); m.shown = t; e.__wts_memo = m;
    }
    function tidyAll() { each(D.querySelectorAll('#pgBody :is(#pgk_flare,#pgk_sephand,#pgk_flamearr,#pgk_heater) input[data-wts-unit-cat*="@"]'), tidy); }
    if (D && D.addEventListener) D.addEventListener('wts:unit-system-changed', tidyAll);
    var F2C = function (f) { return f == null || f === '' || !isFinite(+f) ? null : (+f - 32) / 1.8; };

    // ── rates and conditions several of these pages take ─────────────
    function oilgas() { var s = st('oilgas'); return s ? Object.assign({}, kit().saved('oilgas'), { oil: s.oil_stbd, gasM: s.gas_mscfd, gas: s.gas_mscfd == null ? null : s.gas_mscfd / 1000 }) : null; }
    var OG = { label: 'Oil & Gas Rate', why: 'No rate worked out there yet', get: oilgas };
    function from(o, more) { return Object.assign({}, o, more); }

    // ── Separator Handling ───────────────────────────────────────────
    // calcSepHandling leaves window._shKeep: { r, inp, twoPh, liq, checks, reasons, warnings, hints, nVessel, nOut, sens, limits, cv }
    var MS = 0.3048;
    function vel(ms, dp) { return u(ms / MS, 'velocity', dp == null ? 1 : dp, 2); }
    function velN(ms) { var v = metric() ? ms : ms / MS; return num(v, metric() || v < 10 ? 2 : 1); }      // two decimals where a limit of 9.84 ft/s is judged
    function inFt(text) { return metric() ? text : String(text).replace(/(\d[\d,.]*) m\/s/g, function (m, x) { var k = G._shKeep && G._shKeep.ms && G._shKeep.ms[x], v = k != null ? k : parseFloat(x.replace(/,/g, '')); v /= MS; return num(v, v < 10 ? 2 : 1) + ' ft/s'; }); }
    function big(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    // water cut of the simulator; water alone counts as 99.9 %: these pages need some oil in the liquid
    function WC(g) { return g.oil + g.water > 0 ? Math.min(99.9, 100 * g.water / (g.oil + g.water)) : null; }
    function sephandAfter(F) {
        var K = G._shKeep, R = $('sh_res'); if (!R) return; var w = F.root; w.classList.toggle('is-2ph', !!($('sh_service') && $('sh_service').value === '2'));
        var q = $('sh_qo'), l = q && q.closest('.fg-item').querySelector('label'); if (l) l.setAttribute('data-short', $('sh_qbasis').value === 'blpd' ? 'Liquid' : 'Oil');
        var bad = !K || !!R.querySelector('.val-error'), pic = $('sh_diag') && $('sh_diag').closest('.card'); if (pic) pic.hidden = bad; if (bad || !R.firstElementChild) return;      // no picture of a vessel that was not worked out
        shut(box(R, 'Verdict')); shut(box(R, 'Recommendations')); shut(box(R, 'Outlet Velocity')); shut(box(R, 'Sensitivity'));
        // the vessel: each ✗ once, its cure under it
        each(F.say.vessel ? F.say.vessel.querySelectorAll('.pgk-l') : [], function (x) {
            var s = x.__src || (x.__src = x.innerHTML), t = x.__txt || (x.__txt = words(x)), i = -1; K.reasons.forEach(function (y, k) { if (i < 0 && k < K.nVessel && t.indexOf(y) >= 0) i = k; });
            x.innerHTML = inFt(s) + (i >= 0 && K.hints[i] ? '<div class="sh-cure">' + esc(big(K.hints[i].replace(/^[^:]*:\s*/, ''))) + '</div>' : '');
        });
        if (F.say.outlets) { var said = [K.lcvOver, K.zSay].filter(Boolean); F.say.outlets.hidden = !said.length; each(F.say.outlets.querySelectorAll('.pgk-l'), function (x) { var y = said.some(function (s) { return words(x).indexOf(s) >= 0; }); x.hidden = !y; x.classList.toggle('sh-lcv', y); }); }      // the table says the same, line by line; only the drop of the liquid valves and a missing Z (6.6) are not in it
        var cap = box(R, 'Vessel Capacity'); cap.classList.add('pk-tall'); if (!metric()) {
            twin(rowOf(cap, 'Allowable gas velocity'), vel(K.r.v_allow_ms, 2)); twin(rowOf(cap, 'Actual gas velocity'), vel(K.r.v_gas_actual_ms, 2) + (K.r.gasOK ? ' ✓' : ' ✗'));
            var slug = box(R, 'Slug Capacity'); twin(rowOf(cap, 'Liquid holdup volume'), u(K.r.V_liq_m3 * 6.2898, 'volume', 1, 2)); twin(rowOf(slug, 'Slug volume'), u(K.r.slug_bbl, 'volume', 1, 2));
            twin(rowOf(cap, 'Gas density'), u(K.r.rho_gas_pcf, 'density', 3)); twin(rowOf(cap, 'Liquid density'), u(K.r.rho_liq_pcf, 'density', 1));
        }
        foldRows(cap, 'Two provisional checks', 'sephand_prov', [rowOf(cap, 'Allowable, length'), rowOf(cap, 'Droplet settling')], K.r.eng.settling.ok ? 'droplets settle' : '⚠ carry-over likely');
        var nm = { 'Gas PCV (downstream)': 'Gas PCV', 'Gas line (downstream)': 'Gas line, after the PCV', 'Gas orifice fitting (@ P_sep)': 'Orifice fitting, separator pressure' }, over = K.reasons.slice(K.nVessel), uv = metric() ? 'm/s' : 'ft/s', nx = 0;
        var rows = K.checks.map(function (c) {
            var n = nm[c.label] || c.label; if (c.skipped) return '<tr><td>' + n + '</td><td colspan="4" class="sh-no">not fitted</td></tr>';
            var warn = c.passUser && c.vEros && !c.passEros, h = c.passUser ? '' : K.hints[K.nVessel + nx++];
            return '<tr class="' + (c.passUser ? warn ? 'is-warn' : '' : 'is-bad') + (h ? ' has-cr' : '') + '"><td>' + n + '</td><td>' + (c.qty > 1 ? c.qty + ' × ' : '') + _shIn(c.d_in) + '</td><td class="sh-v">' + (c.choked ? 'choked' : velN(c.v_ms)) + (c.passUser ? ' ✓' : ' ✗') + '</td><td>' + velN(c.vLim) + '</td><td class="sh-e">' + (c.vEros == null ? '–' : velN(c.vEros) + (c.passEros ? ' ✓' : ' ⚠')) + '</td></tr>' +
                (h ? '<tr class="sh-cr"><td colspan="5">' + esc(big(inFt(h.replace(/^[^:]*:\s*/, '')))) + '</td></tr>' : '');
        }).join('');
        var o = put(R, 'sh_out_s', 'Outlet velocities', '<table class="dtable sh-tb" data-no-stack><tr><th>Outlet</th><th>Size</th><th>Velocity (' + uv + ')</th><th>Your limit</th><th>API RP 14E</th></tr>' + rows + '</table>' + (K.inp.zMode === 'manual' ? '<div class="sh-note">Your Z counts in the vessel. ' + (K.r.Z_dsOwn ? 'Behind the PCV the page works with its own Z, ' : 'The page has no Z of its own for this gas: behind the PCV it takes yours too, ') + num(K.r.Z_ds, 3) + '.</div>' : ''), box(R, 'Required Cv')); o.classList.add('pgk-wide'); o.style.setProperty('--pgk-o', 0); o.setAttribute('data-wts-pane', 'outlets');
        var s3 = K.inp.service >= 3, mark = function (b) { return b ? ' ✓' : ' ✗'; }, ret = function (v, ok) { return (isFinite(v) ? _retMin(v, ok) : '–') + mark(ok); };
        var S = put(R, 'sh_sens_s', 'Rates 20 % up and down', '<table class="dtable sh-tb" data-no-stack><tr><th>Case</th><th>Gas velocity (' + uv + ')</th><th>Allowed</th><th>' + K.liq + ' retention (min)</th>' + (s3 ? '<th>Water retention (min)</th>' : '') + '<th>Vessel</th></tr>' + [{ lbl: 'As entered', r: K.r }].concat(K.sens).map(function (x) {
            var y = x.r, ok = y.gasOK && y.oilRetOK && y.watRetOK && !K.roomFail, hh = ok && y.eng.hhGas && !y.eng.hhGas.ok; return '<tr class="' + (ok ? '' : 'is-bad') + '"><td>' + x.lbl + '</td><td class="' + (y.gasOK ? '' : 'sh-x') + '">' + velN(y.v_gas_actual_ms) + mark(y.gasOK) + '</td><td>' + velN(y.v_allow_ms) + '</td><td class="' + (y.oilRetOK ? '' : 'sh-x') + '">' + ret(y.retOil_min, y.oilRetOK) + '</td>' + (s3 ? '<td class="' + (y.watRetOK ? '' : 'sh-x') + '">' + ret(y.retWat_min, y.watRetOK) + '</td>' : '') + '<td class="sh-v"' + (hh ? ' title="The gas is too fast once the liquid stands at the high-high level"' : '') + '>' + (ok ? hh ? 'PASS ⚠' : 'PASS' : 'FAIL') + '</td></tr>'; }).join('') + '</table><div class="sh-note">Retention targets: ' + K.liq.toLowerCase() + ' ' + K.r.retTargets.oil + ' min' + (s3 ? ', water ' + K.r.retTargets.water + ' min' : '') + '. This table judges the vessel at the normal level, not the outlets. ⚠: the gas is too fast at the high-high level.</div>'); S.classList.add('pgk-wide'); S.setAttribute('data-wts-pane', 'sens');
        if (F.panes) F.panes.refresh(); tidyAll();
    }
    function sephandAnswers() {
        var K = G._shKeep, R = $('sh_res'), dash = function (l) { return { label: l, value: '—' }; }; if (!K || !R || !R.querySelector('.rrow')) return ['Verdict', 'Gas velocity', 'Oil retention', 'Water retention', 'Slug volume', 'Outlets'].map(dash);
        var r = K.r, n = K.reasons.length, w = K.warnings.length, on = K.checks.filter(function (c) { return !c.skipped; }), bad = on.filter(function (c) { return !c.passUser; }).length, er = on.filter(function (c) { return c.passUser && c.vEros && !c.passEros; }).length;
        var t = function (v, ok, g) { return isFinite(v) ? _retMin(v, ok) + ' / ' + g + ' min' : 'no flow'; };
        return [{ label: 'Verdict', value: n ? 'FAIL, ' + n + ' ✗' : w ? 'PASS, ' + w + ' ⚠' : 'PASS', title: n ? n + (n > 1 ? ' checks fail' : ' check fails') + (w ? ', ' + w + (w > 1 ? ' warnings' : ' warning') : '') : w ? 'All checks pass, ' + w + (w > 1 ? ' warnings' : ' warning') : 'All checks pass', st: n ? 'bad' : w ? 'warn' : 'ok', at: K.nVessel || K.warnings.length > K.nOut ? '.pgk-say:not(.wts-pane-off) .pgk-l' : !n && (K.lcvOver || K.zSay) && !er ? '.sh-lcv' : n || w ? '#sh_out_s' : seen('sh_res', 'Vessel Capacity', 'Governing'), open: K.nVessel || (!n && w && !K.nOut) ? 'vessel' : n || w ? 'outlets' : 'vessel' },
            { label: 'Gas velocity', value: velN(r.v_gas_actual_ms) + ' / ' + vel(r.v_allow_ms), st: r.gasOK ? K.hhOver ? 'warn' : 'ok' : 'bad', open: 'vessel', at: seen('sh_res', 'Vessel Capacity', 'Actual gas velocity'), title: 'Gas velocity in the vessel at the normal level, of the allowed Souders-Brown velocity' + (K.hhOver ? '; at the high-high level it is too fast' : '') },
            { label: K.liq + ' retention', value: t(r.retOil_min, r.oilRetOK, r.retTargets.oil), st: r.oilRetOK ? 'ok' : 'bad', open: 'vessel', at: seen('sh_res', 'Vessel Capacity', K.liq + ' retention') }]
            .concat(K.inp.service >= 3 ? [{ label: 'Water retention', value: t(r.retWat_min, r.watRetOK, r.retTargets.water), st: r.watRetOK ? 'ok' : 'bad', open: 'vessel', at: seen('sh_res', 'Vessel Capacity', 'Water retention') }] : [])
            .concat([{ label: 'Slug volume', value: u(r.slug_bbl, 'volume', 1, 2).replace('bbls', 'bbl'), st: K.roomFail ? 'bad' : K.hhOver || K.roomWarn ? 'warn' : null, open: 'vessel', at: seen('sh_res', 'Slug Capacity', 'Slug volume'), title: 'Room from the normal to the high-high level' + (isFinite(r.slug_min) ? '; full after ' + num(r.slug_min, 1) + ' min at this liquid rate' : '') },
                { label: 'Outlets', value: bad ? bad + ' of ' + on.length + ' too fast' : er ? er + ' over API RP 14E' : K.lcvOver ? 'valve drop too high' : K.zSay ? 'speeds may be higher' : on.length + ' within limits', st: bad ? 'bad' : er || K.lcvOver || K.zSay ? 'warn' : 'ok', open: 'outlets', at: !bad && !er && (K.lcvOver || K.zSay) ? '.sh-lcv' : '#sh_out_s' }]);
    }
    P.sephand = function (body) {
        if (!kit()) return; css('wts_pk_process_css', CSS); var V = function (n) { return [n, 0, Infinity, '', { above: true }]; }, size = function (n) { return [n + ' size', 0, Infinity, 'in', { blank: true }]; };      // 0 or empty = not fitted
        var F = kit().mount('sephand', body, {
            live: [['calcSepHandling', 'sh_res']], width: '356px',
            tabs: [{ id: 'vessel', label: 'Vessel', title: 'Gas velocity, retention and slug volume' }, { id: 'outlets', label: 'Outlets and valves', title: 'Velocities in valves, lines and meters; required Cv' }, { id: 'sens', label: '± 20 %', title: 'The vessel with 20 % more and less gas and liquid' }],
            onTab: function (t, f) { var was = f.root.getAttribute('data-tab'); f.root.setAttribute('data-tab', t); if (was && (was === 'sens') !== (t === 'sens')) f.after(); },      // another width for the results: the picture is fitted once more
            strip: { title: 'Rates and conditions', keys: ['sh_qg', 'sh_qo', 'sh_p'], cells: [['sh_qg', 'Gas', 0.5], ['sh_qo', 'Oil', 100], ['sh_bsw', 'BS&W', 1], ['sh_p', 'Sep P', 10], ['sh_pd', 'After PCV', 10], ['sh_t', 'Sep T', 5]] },
            answers: sephandAnswers, after: sephandAfter,
            left: [{ tab: 'vessel', head: 'Vessel', cols: 2, ids: ['sh_service', 'sh_orient', 'sh_id', 'sh_len', 'sh_internals', 'sh_mist'] }, { tab: 'vessel', ids: ['sh_nll', 'sh_hhll', 'sh_oilfrac'] }, { tab: 'vessel', head: 'Fluids', cols: 2, ids: ['sh_qbasis', 'sh_gsg', 'sh_api'] }, { tab: 'vessel', ids: ['sh_foam', 'sh_emul'] }, { tab: 'vessel', fold: 'Z-factor', key: 'z', ids: ['sh_zmode', 'sh_zman'] },
                { tab: 'outlets', head: 'Gas outlet', ids: ['sh_gqty', 'sh_gpcv', 'sh_gline', 'sh_gdan'] }, { tab: 'outlets', head: 'Oil outlet', ids: ['sh_oqty', 'sh_olcv', 'sh_oline', 'sh_oturb'] }, { tab: 'outlets', head: 'Water outlet', ids: ['sh_wqty', 'sh_wlcv', 'sh_wline', 'sh_wturb'] },
                { tab: 'outlets', head: 'Basis of the required Cv', cols: 2, ids: ['sh_dplcv', 'sh_travel'] }, { tab: 'outlets', fold: 'Velocity limits', key: 'lim', ids: ['sh_vlimg', 'sh_vliml', 'sh_vlimt', 'sh_vlimd'] }],
            short: { sh_len: 'Length, seam to seam', sh_nll: 'Normal level', sh_hhll: 'High-high', sh_oilfrac: 'Oil section', sh_mist: 'Mist eliminator', sh_internals: 'Internals', sh_qbasis: 'Liquid rate is', sh_foam: 'Foaming', sh_emul: 'Emulsion',
                sh_gqty: 'Lines', sh_oqty: 'Lines', sh_wqty: 'Lines', sh_gpcv: 'PCV', sh_olcv: 'LCV', sh_wlcv: 'LCV', sh_gline: 'Line', sh_oline: 'Line', sh_wline: 'Line', sh_gdan: 'Orifice', sh_oturb: 'Turbine', sh_wturb: 'Turbine' },
            units: { sh_t: ['temperature', 'degC'], sh_vlimg: ['velocity', 'm/s'], sh_vliml: ['velocity', 'm/s'], sh_vlimt: ['velocity', 'm/s'], sh_vlimd: ['velocity', 'm/s'] },
            rules: { sh_id: V('Separator ID'), sh_len: V('Seam-to-seam length'), sh_nll: ['Normal liquid level', 0, 100, '%', { above: true }], sh_hhll: ['High-high level', 0, 100, '%', { above: true }], sh_oilfrac: ['Oil section', 0, 100, '%', { above: true }], sh_t: ['Temperature', -273.15, Infinity, '', { above: true }], sh_zman: V('Manual Z'),
                sh_qo: ['Liquid rate', 0, Infinity], sh_qg: ['Gas rate', 0, Infinity], sh_gsg: V('Gas SG'), sh_api: V('Oil API'), sh_bsw: ['BS&W', 0, 100, '%'], sh_travel: ['Target valve travel', 0, 100, '%', { above: true }], sh_dplcv: V('LCV ΔP design'), sh_vlimg: V('Gas line and PCV limit'), sh_vliml: V('Liquid line and LCV limit'), sh_vlimt: V('Turbine bore limit'), sh_vlimd: V('Orifice fitting limit'),
                sh_p: ['Separator pressure', -_siteAtm(14.7), Infinity, 'psig', { above: true }], sh_pd: ['Pressure after the PCV', 0, Infinity, 'psig'],
                sh_gpcv: size('Gas PCV'), sh_gline: size('Gas line'), sh_gdan: size('Orifice fitting'), sh_olcv: size('Oil LCV'), sh_oline: size('Oil line'), sh_oturb: size('Oil turbine'), sh_wlcv: size('Water LCV'), sh_wline: size('Water line'), sh_wturb: size('Water turbine') },
            gate: [{ ids: ['sh_zman'], on: function () { return $('sh_zmode').value === 'manual'; }, why: 'Counts only with the manual Z' }, { ids: ['sh_wqty', 'sh_wlcv', 'sh_wline', 'sh_wturb', 'sh_oilfrac'], on: function () { return $('sh_service').value !== '2'; }, why: 'Counts only with a water outlet (3-phase)' }],
            right: { vessel: ['Vessel Capacity', 'Slug Capacity'], outlets: [{ box: 'Required Cv', wide: true }], sens: [] }, chartMin: 180, chartMax: 340,
            bar: { take: {
                oilgas: from(OG, { hint: 'rates, gravities, pressure', map: { sh_qbasis: function () { return 'bopd'; }, sh_qo: 'oil', sh_qg: 'gas', sh_bsw: 'og_bsw', sh_p: 'og_sp', sh_gsg: 'og_gg', sh_api: 'og_api' } }),
                seprate: { label: 'Separator Rating', hint: 'vessel, conditions, rates', why: 'Nothing entered there yet', get: function () { var f = kit().saved('seprate'); return f.sr_id == null ? null : f; },
                    map: { sh_orient: 'sr_orient', sh_id: 'sr_id', sh_len: 'sr_len', sh_nll: 'sr_nll', sh_mist: 'sr_mist', sh_p: 'sr_p', sh_t: function (g) { return F2C(g.sr_t); }, sh_qbasis: function () { return 'bopd'; }, sh_qo: 'sr_qo', sh_qg: 'sr_qg', sh_bsw: 'sr_bsw', sh_gsg: 'sr_gsg', sh_api: 'sr_api', sh_foam: 'sr_foam', sh_zmode: function (g) { return g.sr_z ? 'manual' : 'auto'; }, sh_zman: function (g) { return g.sr_z || kitStored('sh_zman'); } } },
                sheet: { sh_qbasis: function () { return 'bopd'; }, sh_qo: 'oil', sh_qg: 'gas', sh_bsw: function (g) { return g.oil != null && g.water != null && g.oil + g.water > 0 ? 100 * g.water / (g.oil + g.water) : null; }, sh_p: 'psep', sh_t: function (g) { return F2C(g.tsep); } },
                sim: { sh_qbasis: function (g) { return g.oil > 0 ? 'bopd' : 'blpd'; }, sh_qo: function (g) { return g.oil > 0 ? g.oil : g.water; }, sh_qg: 'gas', sh_bsw: WC, sh_p: 'psep', sh_t: function (g) { return F2C(g.tarr); }, sh_id: 'sepID', sh_len: 'sepL', sh_gsg: 'sg', sh_api: 'api' } } }
        });
        if (!F) return; side(['sh_nll', 'sh_foam']); $('sh_nll').title = $('sh_hhll').title = 'Slug capacity is the room from the normal level to the high-high level'; $('sh_oilfrac').title = 'Share of the length in front of the weir';
        ['sh_gqty', 'sh_oqty', 'sh_wqty'].forEach(function (i) { side([i], 'sh-four'); $(i).options[1].label = '2'; $(i).title = 'Number of parallel lines; two share the flow 50/50'; });
        foldText(F, 'sh_vlimg', function () { return ['sh_vlimg', 'sh_vliml', 'sh_vlimt', 'sh_vlimd'].map(function (i) { var x = parseFloat(kitStored(i)); return isFinite(x) ? num(metric() ? x : x / MS, 1) : '–'; }).join(' · ') + (metric() ? ' m/s' : ' ft/s'); });
        F.out.classList.add('pk-grid'); $('sh_diag').style.maxWidth = 'none'; $('sh_service').options[2].label = '4-Phase (as 3-phase)'; $('sh_ktbl').closest('.card').classList.add('sh-meth'); F.panes.refresh();
    };

    // ── Flare Simulation ─────────────────────────────────────────────
    // calcFlare leaves window._flKeep (the case as it was worked out); api: the drawings of the page (view, pick, zoom, reset, draw, hasImage)
    var FT = 0.3048;
    function dist(m, dp) { return m == null ? 'not reached' : u(m / FT, 'length', dp == null ? 0 : dp, 1); }
    function mws(kW) { return metric() ? num(kW / 1000, 1) + ' MW' : num(kW * 3412.14 / 1e6, kW * 3412.14 >= 1e9 ? 0 : 1) + ' MMBtu/hr'; }
    function btu(t) { var m = !t.custom && /^(\d+) BTU/.exec(t.lbl); return num(m ? +m[1] : t.lev / 0.003154, 0); }      // the limits of the standard by their name (3,000, not 2,999), an own level as it was typed (the factor of its field)
    function level(t) { return metric() ? num(t.lev, 2) : btu(t); }
    function flareAfter(F) {
        var K = G._flKeep, R = $('fl_res'); if (!R || !R.firstElementChild || R.querySelector('.val-error') || !K) return;
        each(R.children, function (c) { if (c.classList.contains('card')) shut(c); });
        var why = metric() ? function (t) { return btu(t) + ' Btu/hr/ft²'; } : function (t) { return num(t.lev, 2) + ' kW/m²'; }, L = K.allThresh.slice().sort(function (a, b) { return b.lev - a.lev; });
        var a = put(R, 'fl_rad_s', 'Radiation: how far each level reaches', '<table class="dtable fl-tb" data-no-stack><tr><th>Level (' + (metric() ? 'kW/m²' : 'Btu/hr/ft²') + ')</th><th>At grade, as drawn</th><th>Flame centre</th><th>At grade, at most</th></tr>' + L.map(function (t) {
            var n = String(t.lbl).split('—'); return '<tr data-lev="' + (t.custom ? '' : t.lev) + '"><td><i style="background:' + esc(t.col) + '"></i><b>' + level(t) + '</b><small class="fl-say">' + why(t) + ' · ' + esc((t.custom ? t.lbl : n[1] || t.lbl).trim()) + '</small></td><td class="' + (t.gradeDist == null ? 'fl-no' : 'fl-d') + '">' + dist(t.gradeDist) + '</td><td>' + dist(t.dist) + '</td><td class="' + (t.most == null ? 'fl-no' : 'fl-d') + '">' + dist(t.most) + '</td></tr>'; }).join('') + '</table>' +
            '<div class="sh-note">At grade: from the stack base, downwind. ' + G.flareSays.lean(K) + ' Pictures and rings: the flame as drawn, ' + dist(K.L_m) + ' long, its centre ' + dist(K.flameCY) + ' above grade, ' + dist(K.flameCX) + ' downwind. Heat release ' + mws(K.Q_kW) + '.</div>');
        a.setAttribute('data-wts-pane', 'rad');
        var q = [50, 100, 200, 500], b = put(R, 'fl_noi_s', 'Noise: how far each level reaches', '<table class="dtable fl-tb" data-no-stack><tr><th>Level</th><th>From the flare</th></tr>' + K.noiseThresh.map(function (t) {
            return '<tr data-spl="' + t.spl + '"><td><i style="background:' + t.col + '"></i><b>' + t.spl + ' dBA</b><small class="fl-say">' + esc((t.lbl.split('—')[1] || '').trim()) + '</small></td><td class="fl-d">' + dist(t.dist) + '</td></tr>'; }).join('') + '<tr class="fl-amb"><td><i></i><b>' + num(K.ambN, 0) + ' dBA</b><small class="fl-say">Your background noise: beyond this it covers the flare</small></td><td class="fl-d">' + (K.ambDist <= 0 ? 'never above it' : (K.ambDist >= 9999 ? 'over ' : '') + dist(K.ambDist)) + '</td></tr></table>' +
            '<table class="dtable fl-tb fl-spl" data-no-stack><tr><th>Distance</th>' + q.map(function (m) { return '<th>' + dist(m) + '</th>'; }).join('') + '</tr><tr><td>dBA</td>' + q.map(function (m) { return '<td>' + num(K.splAtDist(m), 1) + '</td>'; }).join('') + '</tr></table>' +
            '<div class="sh-note">Exit Mach ' + num(K.Ma, 3) + '. Sound power ' + num(K.PWL, 1) + ' dB, ' + num(K.Wacoustic, 1) + ' W acoustic. Usual limits: 115 dBA at any moment, 90 dBA over 8 h (OSHA), 85 dBA action level, 75 dBA at a residential boundary.' + (G.flareSays.loud(K) ? ' ' + G.flareSays.loud(K) : '') + (G.WTS_calcRegistry && G.WTS_calcRegistry.noise ? ' <button type="button" class="fl-tonoise" onclick="WTS_nav(\'noise\')">Add other sources: Noise and Pipe Vibration</button>' : '') + '</div>');
        b.setAttribute('data-wts-pane', 'noise'); if (F.panes) F.panes.refresh(); tidyAll();
    }
    function flareAnswers() {
        var K = G._flKeep, R = $('fl_res'), ok = K && R && R.firstElementChild && !R.querySelector('.val-error'), t = ok ? K.allThresh.filter(function (x) { return !x.custom && x.lev === 1.58; })[0] : null, n = ok ? K.noiseThresh.filter(function (x) { return x.spl === 85; })[0] : null, d = '—';
        return [{ label: 'Heat release', value: ok ? mws(K.Q_kW) : d, open: 'rad', at: '#fl_rad_s .sh-note' }, { label: 'Flame', value: ok ? dist(K.L_m) + ', ' + num(K.tiltDeg, 0) + '°' : d, open: 'rad', at: '#fl_rad_s .sh-note', title: 'Length of the flame, and the lean it is drawn with' },
            { label: metric() ? '1.58 kW/m² at grade' : '500 Btu at grade', value: t ? (t.most == null ? '' : 'up to ') + dist(t.most) : d, open: 'rad', at: '#fl_rad_s tr[data-lev="1.58"]', title: 'The farthest from the stack base that 500 Btu/hr/ft² (1.58 kW/m²) can reach, with the flame laid over by the wind. Beyond it people may stay in normal clothing' },
            { label: '85 dBA out to', value: n ? dist(n.dist) : d, open: 'noise', at: '#fl_noi_s tr[data-spl="85"]', title: 'Distance from the flare at which the noise falls to the action level of 85 dBA' }, { label: 'Exit Mach', value: ok ? num(K.Ma, 3) : d, st: ok && K.choked ? 'warn' : null, open: 'noise', at: '#fl_noi_s .sh-note', title: 'Velocity at the tip over the speed of sound of the gas' }];
    }
    P.flare = function (body, api) {
        if (!kit()) return null; css('wts_pk_process_css', CSS); var site = $('fl_bgcard'), imp = body.querySelector('input[type=file]'), lab = imp && imp.closest('label'), stage = $('fl_stage'), ov = [];
        if (site) { if (lab) { var r0 = mk('div', 'fl-site-r rp-skip'); r0.appendChild(lab); site.insertBefore(r0, $('fl_bgfields')); } site.remove(); }
        var S = function (n) { return [n, 0, Infinity, '', { above: true }]; }, seg = null, F = kit().mount('flare', body, {
            live: [['calcFlare', 'fl_res']], width: '300px', chartMin: 260, chartMax: 1200,
            tabs: [{ id: 'rad', label: 'Radiation', title: 'Radiation zones and distances' }, { id: 'noise', label: 'Noise', title: 'Noise contours and distances' }], onTab: function () { if (seg) seg.set(api.view(F ? F.panes.id() : 'rad')); },
            answers: flareAnswers, after: flareAfter,
            // a field that an old project left empty is worked out with its start value: say so
            checks: function () { var K = G._flKeep; return (K && K.choked ? [{ st: 'warn', tab: 'rad', text: G.flareSays.choke(K) }] : []).concat([['fl_W', 'Wind speed', 5, 'windSpeed', 1], ['fl_Ta', 'Air temperature', 25, 'temperature', 0], ['fl_ambN', 'Background noise', 60, '', 0]].filter(function (x) { return String(kitStored(x[0])).trim() === ''; }).map(function (x) {
                return { st: 'warn', tab: x[0] === 'fl_ambN' ? 'noise' : 'rad', text: x[1] + ' is empty: worked out with ' + (x[3] === 'windSpeed' ? u(x[2] / 0.44704, x[3], 1, 1) : x[3] ? u(x[2] * 1.8 + 32, x[3], 0, 0) : x[2] + ' dBA') }; })); },
            left: [{ tab: 'rad noise', head: 'Gas', cols: 2, ids: ['fl_flow', 'fl_nhv', 'fl_mw', 'fl_eff'] }, { tab: 'rad noise', head: 'Stack tip', ids: ['fl_H', 'fl_D', 'fl_V'] }, { tab: 'rad noise', head: 'Wind and air', ids: ['fl_W', 'fl_Wd', 'fl_Ta'] },
                { tab: 'rad', head: 'Radiation', box: true, ids: ['fl_F', 'fl_tau'] }, { tab: 'noise', head: 'Noise', box: true, ids: ['fl_eta', 'fl_ambN'] }, { tab: 'rad', card: 'Custom Threshold', line: false }],
            short: { fl_nhv: 'Net heating value', fl_mw: 'Molecular weight', fl_eff: 'Combustion efficiency', fl_H: 'Height', fl_D: 'Diameter', fl_V: 'Exit vel.', fl_F: 'Fraction radiated F', fl_tau: 'Transmissivity τ', fl_W: 'Speed', fl_Wd: 'From', fl_Ta: 'Air', fl_eta: 'Adjustment', fl_ambN: 'Background' }, hide: ['Noise Parameters'],
            units: { fl_flow: ['gasRate', 'MMSCFD'], fl_nhv: ['heatingValue', 'BTU/SCF'], fl_H: ['length', 'm'], fl_D: ['lengthSmall', 'm'], fl_V: ['velocity', 'm/s'], fl_W: ['windSpeed', 'm/s'], fl_Ta: ['temperature', 'degC'], fl_cl: ['radiation', 'kW/m2'] },
            rules: { fl_cl: S('Level'), fl_flow: S('Gas flow rate'), fl_nhv: S('Net heating value'), fl_mw: S('Molecular weight'), fl_eff: ['Combustion efficiency', 0, 100, '%', { above: true }], fl_H: ['Stack tip height', 0, Infinity], fl_D: S('Tip diameter'), fl_F: ['Fraction radiated', 0, 1, '', { above: true }], fl_tau: ['Transmissivity', 0, 1, '', { above: true }],
                fl_W: ['Wind speed', 0, Infinity], fl_Ta: ['Air temperature', -273.15, Infinity, '', { above: true }], fl_Wd: ['Wind direction', 0, 360, '°', { blank: true }], fl_eta: ['Noise adjustment', -Infinity, Infinity, 'dB', { blank: true }], fl_ambN: ['Background noise', 0, Infinity, 'dBA'] },
            bar: { tools: [{ id: 'fl_site', label: 'Site drawing…', title: 'A picture of the site under the side and plan views', more: true, run: function (f, b) { panel(site && site.classList.contains('is-shut')); } }],
                take: { oilgas: from(OG, { hint: 'gas rate', map: { fl_flow: 'gas' } }),
                    flareghg: { label: 'Flare Emissions', hint: 'rate, heating value, weight', why: 'No result there yet', get: function () { var s = G.WTS_state && G.WTS_state.flareghg, r = s && G._feGas; return r && r.ts === s.ts ? r : null; }, map: { fl_flow: 'rate', fl_nhv: 'lhv', fl_mw: 'mw' } },
                    dispersion: { label: 'SO2 / H2S Dispersion', hint: 'tip height, wind, air', why: 'Nothing entered there yet', get: function () { var f = kit().saved('dispersion'); return f.ds_hs == null ? null : f; }, map: { fl_H: function (g) { return +g.ds_hs * FT; }, fl_W: function (g) { return +g.ds_u10 * 0.44704; }, fl_Ta: function (g) { return F2C(g.ds_ta); } } },
                    sheet: { fl_flow: 'gas' }, sim: { fl_flow: 'gas' } },
                more: function () { var no = G._flKeep ? null : 'No result yet'; return [{ label: 'Copy the distances', why: no, run: function () { kit().copyTable($(F.panes.id() === 'noise' ? 'fl_noi_s' : 'fl_rad_s').querySelector('table'), 'The distances are on the clipboard'); } }, { label: 'Distances as a CSV file', hint: 'radiation and noise, metres', why: no, run: function () { G.flareExportCSV(); } },
                    { label: 'Reset the view', run: api.reset }]; } }
        });
        if (!F) return null; var o0 = mk('div', 'rp-skip'); o0.appendChild($('fl_tabs')); off(o0); F.root.insertBefore(o0, F.root.firstChild);      // the saved page keeps its tab lists by their order: 3D or 2D is the first one
        side(['fl_H', 'fl_W', 'fl_F', 'fl_eta']); (function () {      // a level of your own: two lines like all the others, the button behind its name
            var d = $('fl_cl').closest('div[data-no-stale]'), b = d.querySelector('button[onclick]'); d.className = 'fg wts-line fl-add'; d.removeAttribute('style'); each(d.querySelectorAll('.fg-item'), function (x) { x.removeAttribute('style'); }); b.removeAttribute('style'); b.className = 'wts-b'; b.title = 'Add this level to the table and the pictures'; $('fl_cl').title = 'Counts after + Add'; $('fl_clbl').closest('.fg-item').appendChild(b);
        })(); each(['fl_F', 'fl_tau'], function (i) { $(i).closest('.fg-item').classList.add('fl-nou'); });
        $('fl_res').removeAttribute('style'); $('fl_cl').closest('.fg-item').querySelector('label').setAttribute('data-short', 'Level'); $('fl_V').title = 'Worked out from the gas rate and the tip area; never above the speed of sound at the exit'; $('fl_V').removeAttribute('style'); $('fl_V').closest('.fg-item').classList.add('is-calc'); $('fl_Wd').title = 'Where the wind comes from: 0 = N, 90 = E, 180 = S, 270 = W'; $('fl_eta').title = 'Steam-assisted: +5 to +10. Enclosed: −15 to −25'; $('fl_Ta').title = 'Air temperature';
        ['fl_flow', 'fl_nhv'].forEach(function (i) {      // stored in the Field unit itself: its factor follows the gas basis of the header like that of every other field
            var c = $(i).getAttribute('data-wts-unit-cat'), C = G.WTS_units.CATEGORIES, d = c && /@/.test(c) && C[c]; if (d) Object.defineProperty(d.imperial, 'factor', { configurable: true, get: function () { return d.field.factor; } });
        });
        // the drawing beside the table; both stand under the tool row
        var sd = mk('div', 'fl-side'); F.out.appendChild(stage); each([F.say.rad, F.say.noise, $('fl_res')], function (x) { sd.appendChild(x); }); F.out.appendChild(sd);
        each(stage.querySelectorAll('.fl-viewhead'), off); each(stage.querySelectorAll('.flare-canvas-wrap'), function (w, i) {
            w.removeAttribute('style'); var c = w.querySelector('canvas'), t = mk('div', 'fl-zoom rp-skip'); t.setAttribute('data-rp-nosnap', '');
            [['+', 'Closer', 1.25], ['−', 'Further away', 0.8], ['⟲', 'Reset the view', 0]].forEach(function (z) { var b = mk('button', 'wts-b', z[0]); b.type = 'button'; b.title = z[1]; b.setAttribute('aria-label', z[1]); b.addEventListener('click', function () { if (z[2]) api.zoom(z[2], i === 1); else api.reset(); }); t.appendChild(b); }); w.parentNode.appendChild(t);
            c.setAttribute('role', 'img'); c.setAttribute('aria-label', i ? 'Noise contours' : 'Radiation zones'); c.addEventListener('pointerdown', function () { c.__armed = true; }); c.addEventListener('pointerleave', function () { c.__armed = false; });
        });
        off($('fl_hint')); off($('fl_hint2'));
        var tips = [stage.children[0], stage.children[1]].map(function (v) { var d = mk('div', 'fl-how rp-skip'), z = v.querySelector('.fl-zoom'); v.appendChild(d); d.appendChild(mk('span')); d.appendChild(z); return d.firstChild; });
        function how() { var m = '', z = ' After a press in the picture the wheel zooms.', p2 = api.view('noise'); tips[0].textContent = (api.view('rad') === '3d' ? 'Drag to turn.' : 'Drag to move.') + z + ' Rings: the flame as drawn; for people see “at most”.' + m; tips[1].textContent = (p2 === '3d' ? 'Drag to turn.' : p2 === 'plan' ? 'Point for the dBA; a click pins it, a double click clears the pins. Drag to move.' : 'Drag to move.') + (p2 === 'plan' ? '' : z) + m; }
        var bar = F.root.querySelector('.wts-bar'); seg = G.WTS_ui.seg(bar, { label: 'View', short: true, items: [{ id: '3d', label: '3D' }, { id: 'side', label: 'Side' }, { id: 'plan', label: 'Plan' }], value: api.view('rad'), onPick: function (v) { api.pick(v); } }); how(); D.addEventListener('wts:unit-system-changed', function f() { if (F.root.isConnected === false) D.removeEventListener('wts:unit-system-changed', f); else how(); }); bar.insertBefore(seg.el, $('fl_site'));
        // the picture of the site: a panel under its button. While there is a picture its fields belong to the page (report, project), else they are not there.
        function panel(on) { if (!site) return; site.classList.toggle('is-shut', !on); site.style.top = bar.offsetTop + bar.offsetHeight + 5 + 'px'; if (on) { site.classList.remove('wts-pane-off'); site.removeAttribute('inert'); site.removeAttribute('aria-hidden'); site.style.display = 'block'; } else { site.style.display = api.hasImage() ? 'block' : 'none'; if (api.hasImage()) off(site); } $('fl_site').setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { if (G.WTS_units.unitButtons) G.WTS_units.unitButtons(site); var i = site.querySelector('.fl-pick,input,button'); if (i) i.focus({ preventScroll: true }); } }
        if (site) {
            site.classList.add('fl-sitebox', 'is-shut'); site.setAttribute('data-help', 'drawing'); bar.parentNode.insertBefore(site, bar.nextSibling); $('fl_bgfields').className = 'fg wts-line'; $('fl_bgfields').style.display = api.hasImage() ? '' : 'none'; kit().units({ fl_bgW: ['length', 'm'], fl_bgH: ['length', 'm'], fl_bgOX: ['length', 'm'], fl_bgOY: ['length', 'm'] });
            if (lab) { lab.className = 'wts-b fl-pick'; lab.childNodes[0].textContent = 'Choose a picture…'; lab.tabIndex = 0; lab.setAttribute('role', 'button'); lab.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); imp.click(); } }); }
            each(site.querySelectorAll(':scope>button'), function (b) { b.classList.remove('btn', 'btn-secondary', 'btn-export'); b.classList.add('wts-b'); b.removeAttribute('style'); if (/Apply/.test(b.textContent)) b.remove(); else { b.style.display = api.hasImage() ? '' : 'none'; b.id = 'fl_bgdel'; } });
            var x = mk('button', 'wts-b rp-skip', 'Close'); x.type = 'button'; x.addEventListener('click', function () { panel(false); $('fl_site').focus(); }); site.appendChild(x);
            site.addEventListener('change', function (e) { if (e.target !== imp) { e.stopPropagation(); G.updateFlareBgCfg(); } }); site.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); panel(false); $('fl_site').focus(); } });
            if (api.hasImage()) { site.style.display = 'block'; off(site); }
        }
        var c1 = $('fl_canvas'), c2 = $('fl_canvas2'), paint = function () { var a = c1.closest('.wts-pane-off') ? c2 : c1, b = a === c1 ? c2 : c1; b.style.height = a.style.height; api.draw(); };
        kit().chart(c1, paint); kit().chart(c2, paint); F.panes.refresh();
        return { sync: function () { if (seg) seg.set(api.view(F.panes.id())); how(); }, image: function (on) { $('fl_bgfields').style.display = on ? '' : 'none'; var b = $('fl_bgdel'); if (b) b.style.display = on ? '' : 'none'; if (on) panel(true); else panel(false); } };
    };

    // ── PRV / Relief Sizing ──────────────────────────────────────────
    // Four calculators, each in a pane of the page (its data-pane stays: the report puts the name of the pane before each heading). A pane counts for the report
    // while it is open, or when something was entered in it: what stands in a pane that was only looked at goes when it is left.
    P.prv = function (body, show) {
        if (!kit() || !G.WTS_panes) return null; css('wts_pk_process_css', CSS);
        var T = { gas: ['Gas / vapour', 'pg', 'calcPRVgas'], steam: ['Steam', 'ps', 'calcPRVsteam'], liquid: ['Liquid', 'pl', 'calcPRVliquid'], inlet: ['Inlet line', 'pi', 'calcPRVinlet'] }, F = {}, used = {}, panes = null, S = function (n) { return [n, 0, Infinity, '', { above: true }]; }, Z = function (n) { return [n, 0, Infinity, '']; }, busy = false;
        var host = $('prv_body'), root = mk('div', 'pk-prv'), top = mk('div', 'wts-top', G.WTS_gascompUi && G.WTS_perfkit ? G.WTS_perfkit.bar({ id: 'pgk_prv', take: true }) : '<div class="wts-bar"><span class="wts-sp"></span></div>'), old = mk('div', 'rp-skip'); old.appendChild($('prv_tabs')); off(old); root.id = 'pgk_prv'; root.setAttribute('data-help', 'prv'); root.appendChild(top); root.appendChild(host); root.appendChild(old); body.appendChild(root); host.classList.add('wts-body');
        panes = G.WTS_panes(root, { key: 'prv', host: top.firstChild, panel: host, label: 'Kind of relief', start: 'gas', tabs: Object.keys(T).map(function (k) { return { id: k, label: T[k][0], help: k }; }), onOpen: function (id) { if (busy) return; var b = $({ gas: 'prvt1', steam: 'prvt2', liquid: 'prvt3', inlet: 'prvt4' }[id]); if (b.classList.contains('active')) show(id); else b.click(); } });      // the button of the page keeps the tab for the saved page
        if ($('pgk_prv_take')) { var kd = $('pgk_prv_kind'); if (kd) kd.remove(); G.WTS_perfkit.menus('pgk_prv', { take: function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('prv') : []; } }); }      // 6.8: the composition of the well
        var ready = false; D.addEventListener('h2oil:pagechange', function once() { D.removeEventListener('h2oil:pagechange', once); if (root.isConnected === false) return; ready = true; Object.keys(T).forEach(function (k) { var r = $(T[k][1] + '_res'); if (F[k] && r && !r.firstElementChild && (k === panes.id() || used[k])) run(k); }); });
        root.addEventListener('change', function (e) { if (e.isTrusted || (e.detail && e.detail.user)) mark(e.target); }); root.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[onclick^=calcPRV]'); if (b) mark(b); });
        function mark(e) { var p = e.closest('[data-pane]'); if (p) used[p.getAttribute('data-wts-pane')] = true; }
        function own(k) { return used[k] || [].some.call(host.querySelectorAll('[data-wts-pane=' + k + '] :is(input,select)[id]'), function (e) { return e.localName === 'select' ? !(e.options[e.selectedIndex] || {}).defaultSelected && e.selectedIndex > 0 : e.type === 'number' && Math.abs(kitStored(e.id) - e.defaultValue) > 1e-6 * Math.abs(e.defaultValue); }); }
        function run(k) { var K0 = kit(), was = K0.first; K0.first = function () { return true; }; try { F[k].run(); } finally { K0.first = was; } }      // a tab that is opened works its result out and writes nothing
        var RULES = {
            gas: { pg_ps: S('Set pressure'), pg_pb: Z('Back pressure'), pg_t: ['Relieving temperature', -459.67, Infinity, '', { above: true }], pg_mw: S('Molecular weight'), pg_k: ['Specific heat ratio k', 1.001, Infinity, ''], pg_z: S('Z-factor'), pg_w: S('Mass flow') },
            steam: { ps_ps: S('Set pressure'), ps_pb: Z('Back pressure'), ps_w: S('Mass flow'), ps_t: ['Superheat temperature', -459.67, Infinity, '', { blank: true }] },
            liquid: { pl_ps: S('Set pressure'), pl_pb: Z('Back pressure'), pl_q: S('Flow rate'), pl_sg: S('Specific gravity'), pl_mu: S('Viscosity') },
            inlet: { pi_ps: S('Set pressure'), pi_id: S('Pipe ID'), pi_len: S('Pipe length'), pi_f: S('Friction factor'), pi_el: ['Number of elbows', 0, Infinity, '', { blank: true }], pi_gv: ['Number of gate valves', 0, Infinity, '', { blank: true }], pi_w: S('Flow with the valve wide open'), pi_rho: S('Gas density') } };
        var LEFT = { gas: [{ card: 'Process Conditions', cols: 2 }, { card: 'Gas / Vapour Properties', cols: 2 }, { card: 'Relief Load', cols: 2 }], steam: [{ card: 'Steam Conditions', cols: 2 }], liquid: [{ card: 'Liquid Conditions', cols: 2 }, { card: 'Valve Configuration', cols: 2 }], inlet: [{ card: 'Inlet Line Pressure Drop Check', cols: 2 }] };
        var SHORT = { pg_t: 'Relieving temperature', pg_k: 'Heat ratio k (Cp/Cv)', pg_z: 'Z-factor', pg_w: 'Mass flow to relieve', pg_rd: 'Rupture disk upstream', ps_rd: 'Rupture disk upstream', ps_t: 'Superheat temperature', ps_w: 'Mass flow to relieve', pl_q: 'Flow rate', pl_sg: 'Specific gravity', pl_mu: 'Viscosity, flowing', pl_cert: 'ASME certified', pl_rd: 'Rupture disk upstream', pi_f: 'Friction factor f (Darcy)', pi_el: '90° elbows', pi_gv: 'Gate valves', pi_rd: 'Rupture disk in the line', pi_rho: 'Gas density at inlet', pi_w: 'Flow, valve wide open' };
        function head(k) {
            if (k === 'inlet') { var i = G._prvInlet; if (!i) return null; var pc = i.dP_psi / i.Ps * 100, ok = i.dP_psi <= 0.03 * i.Ps; return { st: ok ? 'ok' : 'bad', big: num(pc, 2) + ' %', text: 'of the set pressure, limit 3 %' + (ok ? '' : ': risk of valve chatter'), now: (ok ? '' : '✗ ') + num(pc, 2) + ' % of 3 %' }; }
            var r = (G._prvBy || {})[k]; if (!r) return null; var A = r.A_in2 != null ? r.A_in2 : r.A_prelim, L = API526_ORIFICES[API526_ORIFICES.length - 1], over = A > L.area_in2, a = function (x) { return metric() ? num(x * 645.16, 0) + ' mm²' : num(x, 3) + ' in²'; };
            return over ? { st: 'bad', big: '> T', text: 'required ' + a(A) + ', the largest standard orifice has ' + a(L.area_in2), id: 'T', now: '> T, ' + a(A) } : { st: '', big: r.orifice.id, text: a(r.orifice.area_in2) + ', required ' + a(A), id: r.orifice.id, now: r.orifice.id + ' (' + a(r.orifice.area_in2) + ')' };
        }
        // The fields of a tab that was not opened yet are not drawn. For the search box each has a place holder in its tab: going there opens the tab, then the field.
        var UNSEEN = { steam: 'ps_ps:Set pressure|ps_op:Overpressure|ps_pb:Back pressure|ps_type:Steam type|ps_t:Superheat temperature|ps_w:Mass flow to relieve|ps_vtype:Valve type|ps_rd:Rupture disk upstream', liquid: 'pl_ps:Set pressure|pl_op:Overpressure|pl_pb:Back pressure|pl_q:Flow rate|pl_sg:Specific gravity|pl_mu:Viscosity, flowing|pl_vtype:Valve type|pl_cert:ASME certified|pl_rd:Rupture disk upstream',
            inlet: 'pi_ps:Set pressure|pi_id:Pipe ID|pi_len:Pipe length|pi_f:Friction factor|pi_el:90° elbows|pi_gv:Gate valves|pi_rd:Rupture disk in the line|pi_w:Flow, valve wide open|pi_rho:Gas density at inlet', gas: 'pg_ps:Set pressure|pg_op:Overpressure|pg_pb:Back pressure|pg_t:Relieving temperature|pg_mw:Molecular weight|pg_k:Heat ratio k (Cp/Cv)|pg_z:Z-factor|pg_w:Mass flow to relieve|pg_vtype:Valve type|pg_rd:Rupture disk upstream' };
        Object.keys(UNSEEN).forEach(function (k) { UNSEEN[k].split('|').forEach(function (x) {
            var i = x.indexOf(':'), id = x.slice(0, i), e = mk('span', 'wts-vh rp-skip pk-unseen'); e.setAttribute('data-wts-pane', k); e.setAttribute('aria-hidden', 'true'); e.setAttribute('data-rp-nosnap', ''); e.setAttribute('data-find', x.slice(i + 1) + ' · ' + T[k][0]); e.focus = function () { var g = $(id); if (g) G.WTS_panes.reveal(g, { focus: true, ring: true }); }; old.parentNode.appendChild(e); }); });
        function after(k) { return function (f) {
            var R = f.res[0], b = R.querySelector('.rbox'), h = b && !R.querySelector(':scope>.val-error') ? head(k) : null, t = f.root.querySelector('.pk-api tbody') || f.root.querySelector('.pk-api table');
            if (b) { each(b.querySelectorAll('.val-error'), function (x) { x.className = 'pk-over'; }); each(b.querySelectorAll('hr'), function (x) { x.style.margin = '4px 0'; }); each(b.querySelectorAll('.rv'), function (x) { x.style.fontSize = ''; }); var o = b.querySelector('.pk-big'); if (!o) { o = mk('div', 'pk-big rp-skip'); b.insertBefore(o, b.querySelector('.rbox-title').nextSibling); } o.className = 'pk-big rp-skip' + (h && h.st ? ' is-' + h.st : ''); o.innerHTML = h ? '<b>' + esc(h.big) + '</b><span>' + esc(h.text) + '</span>' : ''; }
            each(t ? t.querySelectorAll('tr') : [], function (r) { var on = !!(h && h.id && r.cells[0] && r.cells[0].tagName === 'TD' && words(r.cells[0]) === h.id && h.st !== 'bad'); r.classList.toggle('is-on', on); });
        }; }
        // 6.6 (p9): the inlet line of the valve that was sized on the gas tab: its set pressure, what its orifice passes, and the gas at relieving conditions (ρ = P·M / (R·Z·T))
        function fromGas(p) {
            var r = mk('div', 'btn-row rp-skip', '<button type="button" class="wts-b" id="pi_fromgas">Take from the gas tab</button>'), b = r.firstChild, first = p.querySelector('.wts-line'); if (!first) return; first.parentNode.insertBefore(r, first); r.style.margin = '0 0 6px';
            b.addEventListener('click', function () {
                var g = (G._prvBy || {}).gas, U = G.WTS_ui, w = g && g.A_in2 > 0 && g.orifice.area_in2 >= g.A_in2 ? g.W * g.orifice.area_in2 / g.A_in2 : 0, no = !g ? 'The gas tab has no result yet. Size the valve there first' : !(w > 0) ? 'The gas tab has no orifice that is large enough' : ''; if (!U) return; if (no) { U.refuse(b, no); return; }
                U.take({ title: 'From the gas tab, orifice ' + g.orifice.id, from: 'the gas tab', rows: [kit().row('pi_ps', g.Ps), kit().row('pi_w', Math.ceil(w)), kit().row('pi_rho', Number((g.P1 * g.M / (10.7316 * g.Z * g.T)).toPrecision(4)))] });
            });
        }
        function dress(k, p) {
            each(root.querySelectorAll('.pk-unseen[data-wts-pane="' + k + '"]'), function (x) { x.remove(); }); p.classList.remove('cols-2'); p.setAttribute('data-wts-pane', k); p.setAttribute('data-help', k); var res = T[k][1] + '_res';
            var rc = p.querySelector('#' + res).closest('.card'), info = rc.querySelector('.info-bar'), tb = rc.querySelector('table'); if (info) info.classList.add('pk-info'); if (tb) tb.classList.add('pk-kt');
            [info, tb].forEach(function (x) { if (x) p.appendChild(x); });      // both are folds in the new form; the table goes back under its heading, before the result
            F[k] = kit().mount('prv', p, { live: [[T[k][2], res]], width: '356px', left: LEFT[k], short: SHORT, rules: RULES[k], help: k, after: after(k), now: function () { var h = head(k); return h ? [k === 'inlet' ? 'Inlet line' : 'Orifice', h.now] : null; }, fold: [['Method', '.pk-info']].concat(tb && k === 'inlet' ? [['Loss factors K', '.pk-kt']] : []),
                gate: k === 'steam' ? [{ ids: ['ps_t'], on: function () { return $('ps_type').value === 'sup'; }, why: 'Counts only for superheated steam' }] : [] });
            if (G.WTS_rpOrder) delete G.WTS_rpOrder.prv;      // every field stays in its card, so the report needs no table of moved fields
            if (k === 'inlet') fromGas(p);
            if (!F[k]) return; F[k].say = (function (o, e) { o[k] = e; return o; })({}, F[k].say['']);      // the tab stands around the frame here: its check lines go by the name of the tab
            F[k].out.classList.add('pk-grid'); if (tb && k === 'inlet') { F[k].out.insertBefore(tb.closest('.wts-fold'), F[k].res[0]); F[k].folds.forEach(function (x) { if (x.el.contains(tb)) x.api.open(true, true); }); } each([$(T[k][1] + '_vtype')], function (x) { if (x && /spring/.test(x.options[0].textContent)) x.options[0].label = 'Conventional (spring)'; }); each(F[k].out.querySelectorAll('.card'), function (c) { if (/API 526/.test(words(c.querySelector('.card-title')))) c.classList.add('pk-api'); });
        }
        return {
            // the tabs that were calculated before (each has a record of its own): drawn and worked out again when the page opens
            kept: function () { return Object.keys(T).filter(function (k) { try { used[k] = used[k] || !!G.localStorage.getItem('wts_prv_' + k); } catch (e) { } return used[k]; }); },
            leave: function (k, to) { if (k !== to && F[k] && !own(k)) { var r = $(T[k][1] + '_res'); if (r) r.innerHTML = ''; } },
            shown: function (k, fresh) {
                var p = [].filter.call(host.children, function (x) { return !x.hasAttribute('data-pane-off'); })[0]; if (p && (fresh || !F[k])) dress(k, p); busy = true; try { if (panes.id() !== k) panes.open(k); panes.refresh(); } finally { busy = false; }
                if (F[k] && ready && !$(T[k][1] + '_res').firstElementChild) run(k);
            } };
    };

    function above(n) { return [n, 0, Infinity, '', { above: true }]; }
    function atLeast0(n) { return [n, 0, Infinity, '']; }
    function has(F, sel) { var r = F.res[0]; return r && r.firstElementChild && !r.querySelector(':scope>.val-error') ? r.querySelector(sel || '.rbox') : null; }

    // ── Separator Rating ─────────────────────────────────────────────
    P.seprate = function (body) {
        if (!kit()) return; css('wts_pk_process_css', CSS);
        var F = kit().mount('seprate', body, {
            live: [['calcSepRate', 'sr_res']], width: '356px',
            left: [{ head: 'Vessel', cols: 2, ids: ['sr_orient', 'sr_id', 'sr_len', 'sr_nll', 'sr_mist'] }, { head: 'Conditions and rates', cols: 2, ids: ['sr_p', 'sr_t', 'sr_qg', 'sr_qo', 'sr_bsw'] }, { head: 'Fluids', cols: 2, ids: ['sr_gsg', 'sr_api', 'sr_foam'] }, { fold: 'Z-factor', key: 'z', ids: ['sr_z'], mark: ['sr_z'] }],
            short: { sr_len: 'Length, seam to seam', sr_nll: 'Normal level', sr_mist: 'Mist eliminator', sr_foam: 'Foaming', sr_p: 'Operating pressure', sr_api: 'Oil API gravity' },
            rules: { sr_id: above('Separator ID'), sr_len: above('Seam-to-seam length'), sr_nll: ['Normal liquid level', 0, 100, '%', { above: true }], sr_p: ['Operating pressure', -_siteAtm(14.7), Infinity, 'psig', { above: true }], sr_t: ['Temperature', -459.67, Infinity, '', { above: true }], sr_qo: atLeast0('Oil rate'), sr_qg: atLeast0('Gas rate'), sr_api: above('API gravity'), sr_gsg: above('Gas SG'), sr_z: ['Z-factor', 0.2, 2, '', { blank: true }], sr_bsw: ['BS&W', 0, 100, '%'] },
            checks: function () { var e = st('seprate'); if (!e) return []; var no = !isFinite(e.retOil_min), t = _retMin(e.retOil_min, e.oilRetOK), up = !e.room || e.room.level * e.retTargets.oil / e.retOil_min * 100 <= _sepMaxLevel(e.room);      // 6.6: more level is advice only while a vertical vessel has the height for it
                return [{ st: e.oilRetOK ? 'ok' : 'bad', text: no ? 'No liquid flow: nothing to retain' : 'Retention ' + t + ' min' + (e.oilRetOK ? ', target ' + e.retTargets.oil + ' min' : ' of the ' + e.retTargets.oil + ' min needed: a longer or wider vessel' + (up ? ', a higher level or less liquid' : ' or less liquid')) },
                    { st: e.gasOK ? 'ok' : 'bad', text: 'Gas velocity ' + u(e.V_gas, 'velocity', 2, 3) + (e.gasOK ? ', allowed ' : ' is over the allowed ') + u(e.V_allow, 'velocity', 2, 3) }].concat(e.warnings.map(function (w) { return { st: 'warn', text: w }; })); },
            now: function () { var e = st('seprate'); return e ? ['Verdict', e.room && !e.room.fits ? 'FAIL: no room above the liquid' : e.gasOK && e.oilRetOK ? 'PASS' : 'FAIL: ' + (!e.oilRetOK ? 'retention ' + _retMin(e.retOil_min, false) + ' of ' + e.retTargets.oil + ' min' : 'gas too fast')] : null; },
            after: function (F) { var b = has(F), e = st('seprate'); if (!b || !e) return; foldRows(b, 'Two provisional checks', 'seprate_prov', [rowOf(b, 'Allowable, length'), rowOf(b, 'Droplet settling')], e.settling.ok ? 'droplets settle' : '⚠ carry-over likely'); },
            bar: { take: { oilgas: from(OG, { hint: 'rates, gravities, pressure', map: { sr_qo: 'oil', sr_qg: 'gas', sr_bsw: 'og_bsw', sr_p: 'og_sp', sr_t: 'og_gt', sr_api: 'og_api', sr_gsg: 'og_gg' } }),
                sephand: { label: 'Separator Handling', hint: 'vessel, conditions, rates', why: 'Nothing entered there yet', get: function () { var f = kit().saved('sephand'); return f.sh_id == null ? null : f; }, map: { sr_orient: 'sh_orient', sr_id: 'sh_id', sr_len: 'sh_len', sr_nll: 'sh_nll', sr_mist: 'sh_mist', sr_p: 'sh_p', sr_t: function (g) { return g.sh_t === '' || g.sh_t == null ? null : +g.sh_t * 1.8 + 32; },
                    sr_qo: function (g) { return g.sh_qbasis === 'blpd' ? +g.sh_qo * (1 - +g.sh_bsw / 100) : g.sh_qo; }, sr_qg: 'sh_qg', sr_bsw: 'sh_bsw', sr_api: 'sh_api', sr_gsg: 'sh_gsg', sr_foam: 'sh_foam' } },
                sheet: { sr_qo: 'oil', sr_qg: 'gas', sr_bsw: function (g) { return g.oil != null && g.water != null && g.oil + g.water > 0 ? 100 * g.water / (g.oil + g.water) : null; }, sr_p: 'psep', sr_t: 'tsep' },
                sim: { sr_qo: function (g) { return g.oil > 0 || !(g.water > 0) ? g.oil : g.water * 0.001 / 0.999; }, sr_qg: 'gas', sr_bsw: WC, sr_p: 'psep', sr_t: 'tarr', sr_id: 'sepID', sr_len: 'sepL', sr_gsg: 'sg', sr_api: 'api' } } }
        }); if (!F) return; F.out.classList.add('pk-grid'); $('sr_mist').options[0].label = 'No (knock-out)'; $('sr_z').setAttribute('aria-label', 'Z-factor'); foldText(F, 'sr_z', function () { var e = st('seprate'), t = $('sr_z').value; return String(t).trim() !== '' ? t + ' entered' : e ? num(e.Z, 3) + ' calculated' : 'calculated'; });
    };

    // ── Separator Retention ──────────────────────────────────────────
    P.sep = function (body) {
        if (!kit()) return; css('wts_pk_process_css', CSS);
        var F = kit().mount('sep', body, { live: [['calcSepRetention', 'sp_res']], width: '356px', left: [{ cols: 2, ids: ['sp_cap', 'sp_lvl', 'sp_basis', 'sp_q'] }], short: { sp_cap: 'Separator capacity', sp_lvl: 'Fluid level', sp_basis: 'The level is a', sp_q: 'Flow rate' }, now: 'Retention Time',
            rules: { sp_cap: above('Separator capacity'), sp_lvl: ['Fluid level', 0, 100, '%'], sp_q: above('Flow rate') } }); if (F) { F.out.classList.add('pk-grid'); $('sp_basis').options[0].label = '% of the volume'; $('sp_basis').options[1].label = '% of the height (horizontal)'; }
    };

    // ── Flame Arrestor ───────────────────────────────────────────────
    P.flamearr = function (body) {
        if (!kit()) return; css('wts_pk_process_css', CSS);
        var title = function (F) { var b = has(F); return b ? words(b.querySelector('.rbox-title')).replace(/^Recommended:\s*/, '') : ''; }, F = kit().mount('flamearr', body, {
            live: [['calcFlameArr', 'fa_res']], width: '356px', bar: G.WTS_gascompUi ? { take: {} } : null, left: [{ head: 'Gas', cols: 2, ids: ['fa_q', 'fa_mw', 'fa_p', 'fa_t'] }, { head: 'Arrestor', cols: 2, ids: ['fa_type', 'fa_elem', 'fa_dp', 'fa_k'] }],
            short: { fa_q: 'Gas flow', fa_mw: 'Molecular weight', fa_dp: 'Pressure drop allowed', fa_type: 'Place', fa_elem: 'Element', fa_k: 'Own loss factor K', fa_p: 'Operating pressure' }, units: { fa_t: ['temperature', 'degC'] },
            rules: { fa_q: above('Gas flow'), fa_mw: above('Molecular weight'), fa_t: ['Temperature', -273, Infinity, ''], fa_p: ['Operating pressure', -14.6, Infinity, ''], fa_dp: above('Allowable pressure drop'), fa_k: ['Loss factor K', 0, Infinity, '', { blank: true }] },
            checks: function (F) { var t = title(F); return t && /^None fit/.test(t) ? [{ st: 'bad', text: 'No size up to 12 in keeps the pressure drop within the limit: two in parallel, a larger limit or an element with a lower K' }] : []; },
            now: function (F) { var t = title(F); return t ? ['Size', t] : null; }, fold: [['How K is found, and limits', 'Notes']],
            after: function (F) { tidyAll(); var b = has(F); each(b ? b.querySelectorAll('table tr') : [], function (r) { var c = r.cells[3]; if (c && c.tagName === 'TD') { r.classList.toggle('pk-fail', words(c) !== 'OK'); r.classList.toggle('is-on', title(F).indexOf(words(r.cells[0]) + ' ') === 0); } }); }
        }); if (F) { each($('fa_elem').options, function (o) { var m = /^(.*?)\s*\((K [\d.]+)\)$/.exec(o.text); if (m) o.label = m[1].replace(' / expanded metal', '').replace(' plate stack', ' plate') + ', ' + m[2]; }); $('fa_elem').options[4].label = 'Own K, below'; F.out.classList.add('pk-grid'); $('fa_k').placeholder = 'by element'; }
    };

    // ── Indirect Heater ──────────────────────────────────────────────
    P.heater = function (body) {
        if (!kit()) return; css('wts_pk_process_css', CSS); var degF = function (f) { return u(f, 'temperature', 0, 1); }, gasOn = function () { var q = parseFloat(kitStored('ih_qg')); return q > 0 || String(kitStored('ih_pdn')).trim() !== ''; };
        var F = kit().mount('heater', body, {
            live: [['calcHeater', 'ih_res']], width: '356px', left: [{ head: 'Liquid', cols: 2, ids: ['ih_q', 'ih_wc', 'ih_api', 'ih_ti', 'ih_to'] }, { head: 'Gas in the coil', cols: 2, ids: ['ih_qg', 'ih_gsg', 'ih_p', 'ih_pdn'] }, { head: 'Heater', cols: 2, ids: ['ih_eff', 'ih_burn'] }],
            short: { ih_q: 'Liquid rate, oil + water', ih_ti: 'Inlet temperature', ih_to: 'Outlet temperature', ih_eff: 'Efficiency', ih_pdn: 'Pressure after the choke', ih_wc: 'Water cut', ih_p: 'Coil pressure' }, units: { ih_ti: ['temperature', 'degC'], ih_to: ['temperature', 'degC'] },
            bar: { take: { sim: { ih_q: function (g) { return g.oil + g.water; }, ih_wc: 'wc', ih_api: 'api', ih_ti: function (g) { return F2C(Math.round(g.segs[2].Tout * 10) / 10); }, ih_to: function (g) { return F2C(g.tout); }, ih_qg: 'gas', ih_gsg: 'sg', ih_p: function (g) { return Math.round(g.segs[2].Pout * 10) / 10; }, ih_eff: function (g) { return g.eff * 100; } } } },
            rules: { ih_q: atLeast0('Liquid rate'), ih_api: above('API gravity'), ih_wc: ['Water cut', 0, 100, '%'], ih_eff: ['Heater efficiency', 0, 100, '%', { above: true }], ih_qg: atLeast0('Gas rate'), ih_ti: ['Inlet temperature', -273.15, Infinity, '', { above: true }], ih_to: ['Outlet temperature', -273.15, Infinity, '', { above: true }], ih_gsg: ['Gas SG', 0.55, 1.5], ih_p: above('Coil pressure'), ih_pdn: ['Pressure after the choke', 0, Infinity, '', { blank: true }] },
            gate: [{ ids: ['ih_gsg', 'ih_p'], on: gasOn, why: 'Counts only with gas in the coil' }], now: function (F) { var v = F.val('Fired Duty'); return v ? ['Fired duty', v] : null; },
            after: function (F) {
                tidyAll(); var b = has(F), S = G.WTS_state && G.WTS_state.heater, j = S && S.jt; if (!b) return; var M = S && S.said || {}, upF = function (f) { return degF(Math.ceil(f - 1e-6)); }; each(F.root.querySelectorAll('.pgk-l'), function (x) { var s = x.__src || (x.__src = x.innerHTML); x.innerHTML = metric() ? s : s.replace(/[\d.,-]+ °C/g, function (m) { var y = M[m]; return !y ? m : y.up ? upF(y.F) : u(y.F, 'temperature', 1, 1); }); });
                if (metric() || !j || !j.ok) return;
                twin(rowOf(b, 'Hydrate temperature after'), num(j.tHydF, 0) + ' / ' + degF(j.targetF), 'Hydrate temperature after the choke / with ' + num(j.targetF - j.tHydF, 0) + ' °F margin'); twin(rowOf(b, 'Minimum outlet temperature'), upF(j.tOutMinF)); if (j.mix) twin(rowOf(b, 'Minimum outlet with'), degF(j.mix.tOutMinF));
            }
        });
        if (!F) return; F.out.classList.add('pk-grid'); $('ih_pdn').placeholder = 'not used'; $('ih_pdn').title = 'Pressure after the choke downstream of the heater. Empty: no check against hydrates after that choke'; each($('ih_pdn').closest('.fg-item').querySelectorAll('span:not(.wts-u):not(.wts-u0)'), function (n) { n.classList.add('wts-vh'); });
    };

    // ── SO2 / H2S Dispersion (plug-in page: root, its own change listener) ──
    P.dispersion = function (root) {
        if (!kit() || !root) return; css('wts_pk_process_css', CSS);
        var S = function () { var x = G.WTS_state && G.WTS_state.dispersion; return x && x.result && x.result.ok ? x : null; }, len = function (f) { return u(f, 'length', 0, 0); }, sig = function (v) { return v == null ? '—' : num(v, v >= 10 ? 1 : v >= 0.1 ? 2 : 4); }, L = function (i) { return num(parseFloat(kitStored(i)), 2); };
        var gasTile = function (g, n) { var x = S(); if (!x) return [{ label: n + ' maximum', value: '—' }, { label: n + ' limits', value: '—' }]; var r = x.result, p = r.peak[g], v = r.verdict[g], E = r.exceed[g], to = function (e, w) { return w + (e.toEdge ? ' beyond ' : ' to ') + len(e.to_ft); }, bad = { idlh: 'bad', stel: 'warn', twa: 'warn', notAssessed: 'warn', ok: 'ok' }[v] || null; if (!p) return [{ label: n + ' maximum', value: 'no release' }];
            return [p.atStart ? { label: n + ' at ' + len(p.x / FT) + ', higher nearer', value: sig(p.ppm) + ' ppm', at: seen('ds_res', 'Ground-Level Maximum', n), title: 'The calculation starts at this distance. Nearer to the source the concentration is higher' } : { label: n + (r.maxFound ? ' max at ' : ' maximum') + (r.maxFound ? '' + len(p.x / FT) : ''), value: r.maxFound ? sig(p.ppm) + ' ppm' : 'not found', st: r.maxFound ? null : 'warn', at: seen('ds_res', 'Ground-Level Maximum', n), title: r.maxFound ? 'Highest concentration at ground level, and where' : 'The highest concentration lies beyond the end of the calculated range' }, { label: n + (E.idlh.reached || E.stel.reached || E.twa.reached ? ' over a limit' : ' limits'), st: bad, at: '.ds-lim', value: v === 'idlh' ? to(E.idlh, 'IDLH') : v === 'stel' ? to(E.stel, 'STEL') : v === 'twa' ? to(E.twa, 'TWA') : v === 'ok' ? 'below the TWA' + (p.atStart ? ' from ' + len(p.x / FT) + ' on' : '') : 'not judged', title: v === 'notAssessed' ? 'Not judged: ' + (x.notAssessedWhy || 'the plume model does not hold here') : 'The highest limit that is passed at ground level, and how far downwind' }]; };
        var H2 = function (vent) { return function () { var s = G.WTS_state && G.WTS_state.h2sroe, b = s && s.so2, a = s && s.roe; return vent ? (a && a.ok && isFinite(+a.h2s_lbd) ? { so2: 0, h2s: +a.h2s_lbd / 24 } : null) : b && b.ok ? { so2: +b.so2_lbhr, h2s: +b.h2s_lbhr || 0 } : null; }; };
        var F = kit().mount('dispersion', root, {
            res: ['ds_res'], width: '356px', chartMin: 170, chartMax: 420,
            left: [{ head: 'Release', cols: 2, ids: ['ds_src', 'ds_so2', 'ds_h2s', 'ds_heat', 'ds_frad', 'ds_hs'] }, { head: 'Weather', cols: 2, ids: ['ds_u10', 'ds_cls', 'ds_ta'] }, { fold: 'Limits, ppm', key: 'limits', cols: 2, ids: ['ds_lhi', 'ds_lhs', 'ds_lht', 'ds_lsi', 'ds_lss', 'ds_lst'] }],
            short: { ds_src: 'Source', ds_so2: 'SO2 released', ds_h2s: 'H2S released, unburned', ds_heat: 'Heat release, total', ds_frad: 'Radiated share of it', ds_hs: 'Tip height above grade', ds_u10: 'Wind speed at 10 m', ds_ta: 'Air temperature' },
            rules: { ds_so2: ['SO2 release rate', 0, 1e6], ds_h2s: ['H2S release rate', 0, 1e6], ds_heat: ['Flare heat release', 0, 1e5, '', { above: true }], ds_frad: ['Radiant heat fraction', 0, 100, '%'], ds_hs: ['Release height', 0, 1000], ds_u10: ['Wind speed at 10 m', 1, 100], ds_ta: ['Air temperature', -60, 140],
                ds_lhi: ['H2S IDLH', 0, 1e5, 'ppm', { above: true, blank: true }], ds_lhs: ['H2S STEL', 0, 1e5, 'ppm', { above: true, blank: true }], ds_lht: ['H2S TWA', 0, 1e5, 'ppm', { above: true, blank: true }], ds_lsi: ['SO2 IDLH', 0, 1e5, 'ppm', { above: true, blank: true }], ds_lss: ['SO2 STEL', 0, 1e5, 'ppm', { above: true, blank: true }], ds_lst: ['SO2 TWA', 0, 1e5, 'ppm', { above: true, blank: true }] },
            gate: [{ ids: ['ds_heat', 'ds_frad'], on: function () { return $('ds_src').value === 'flare'; }, why: 'A cold vent has no heat: counts only for a flare' }],
            right: { '*': ['Ground-Level Maximum', 'Plume Rise', { box: 'Concentration vs', wide: true }] },
            answers: function () { var x = S(); return gasTile('so2', 'SO2').concat(gasTile('h2s', 'H2S'), [{ label: 'Plume height', at: seen('ds_res', 'Plume Rise', 'Effective'), value: x ? len(x.hEff_ft) : '—', title: 'Height of the plume above grade after its final rise' }]); },
            after: function (F) {
                var R = $('ds_res'), c = box(R, 'Concentration vs'); foldText(F, 'ds_lhi', function () { return 'H2S ' + [L('ds_lhi'), L('ds_lhs'), L('ds_lht')].join(' / ') + ' · SO2 ' + [L('ds_lsi'), L('ds_lss'), L('ds_lst')].join(' / '); });
                var x = box(R, 'Screening Only'), g = box(R, 'Ground-Level Maximum'), D0 = S(); if (x) shut(x);
                if (g && D0 && !g.querySelector('.ds-lim')) {      // the limits side by side, one line per gas; the long table stays for the report
                    var old = g.querySelector('.pgk-scroll'), E = function (e, i, k) { var t = e.notAssessed ? 'not judged' : !e.reached ? (e.beyond_ft ? 'not beyond ' + len(e.beyond_ft) : 'not reached') : (e.fromEdge ? 'from the source' : len(e.from_ft)) + ' to ' + (e.toEdge ? 'beyond ' : '') + len(e.to_ft); return '<td class="' + (e.reached ? 'ds-' + k : e.notAssessed ? 'ds-stel' : '') + '"><small>' + L(i) + ' ppm</small>' + t + '</td>'; }, r = D0.result, row = function (n, q, i) { return r.peak[q] ? '<tr><td><b>' + n + '</b></td>' + E(r.exceed[q].idlh, i[0], 'idlh') + E(r.exceed[q].stel, i[1], 'stel') + E(r.exceed[q].twa, i[2], 'stel') + '</tr>' : ''; };
                    var t2 = mk('div', 'ds-lim rp-skip', '<table class="dtable" data-no-stack><tr><th></th><th>IDLH</th><th>STEL</th><th>TWA</th></tr>' + row('H2S', 'h2s', ['ds_lhi', 'ds_lhs', 'ds_lht']) + row('SO2', 'so2', ['ds_lsi', 'ds_lss', 'ds_lst']) + '</table>'); t2.setAttribute('data-rp-nosnap', ''); if (old) { old.parentNode.insertBefore(t2, old); off(old); }
                }
                if (!c || c.querySelector('.pk-tf')) return; var t = c.querySelector('.pgk-scroll'); if (!t) return;
                var s = mk('section', 'wts-fold pk-tf', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Table by distance</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'); t.parentNode.insertBefore(s, t); s.lastChild.appendChild(t); c.classList.add('ds-c'); G.WTS_ui.fold(s, { key: 'dispersion_table' });
            },
            bar: { take: {
                flareghg: { label: 'Flare Emissions', hint: 'SO2, unburned H2S, heat', why: 'No result there yet', get: function () { var s = G.WTS_state && G.WTS_state.flareghg, h = s ? +s.hrs : NaN; if (!s || !(h > 0) || !isFinite(+s.so2_t)) return null; return { src: 'flare', so2: +s.so2_t * 1000 / 0.45359237 / h, h2s: isFinite(+s.h2sUnburned_kg) ? +s.h2sUnburned_kg / 0.45359237 / h : 0, heat: +s.E_MMBtu > 0 ? +s.E_MMBtu / h * 0.90 : null }; }, map: { ds_src: 'src', ds_so2: 'so2', ds_h2s: 'h2s', ds_heat: 'heat' } },
                h2sroe: { label: 'H2S Safety, flaring', hint: 'SO2 and unburned H2S', why: 'No result on its flaring card yet', get: H2(false), map: { ds_src: function () { return 'flare'; }, ds_so2: 'so2', ds_h2s: 'h2s' } },
                h2svent: { label: 'H2S Safety, escape', hint: 'H2S of a cold vent', why: 'No result on its radius card yet', get: H2(true), map: { ds_src: function () { return 'vent'; }, ds_so2: 'so2', ds_h2s: 'h2s' } },
                flare: { label: 'Flare Simulation', hint: 'heat, tip height, wind, air', why: 'Nothing entered there yet', get: function () { var f = kit().saved('flare'), v = function (i) { var x = parseFloat(f[i]); return isFinite(x) ? x : null; }, q = v('fl_flow') * v('fl_nhv') * v('fl_eff') / 2400, h = v('fl_H'), w = v('fl_W'), t = v('fl_Ta'); return h == null ? null : { heat: q > 0 ? q : null, hs: h / FT, u: w == null ? null : w / 0.44704, ta: t == null ? null : t * 1.8 + 32 }; }, map: { ds_heat: 'heat', ds_hs: 'hs', ds_u10: 'u', ds_ta: 'ta' } } } }
        });
        if (F && F.ans) each(F.ans.children, function (b) { b.tabIndex = -1; });      // a short cut for the mouse and the finger: their lines stand right below, and by keyboard they would be five stops on the way to the first field
    };

    // ── Flare Emissions (plug-in page) ───────────────────────────────
    P.flareghg = function (root) {
        if (!kit() || !root) return; css('wts_pk_process_css', CSS);
        var comp = [].map.call(root.querySelectorAll('.card'), function (c) { return c; }).filter(function (c) { return /^Gas Composition/.test(words(c.querySelector('.card-title'))); })[0], ids = [].map.call(comp.querySelectorAll('input'), function (e) { return e.id; }), sum = function () { return ids.reduce(function (a, i) { var v = parseFloat(kitStored(i)); return i === 'fe_c7n' || !isFinite(v) ? a : a + v; }, 0); };
        var short = { fe_qg: 'Gas to flare', fe_hrs: 'Duration', fe_ce: 'Combustion efficiency', fe_ox1: 'All carbon to CO2 (factor 1)', fe_gwp: 'GWP basis', fe_tb: 'Base temperature', fe_pbase: 'Base pressure', fe_c7n: 'C7+ C no.', fe_qo: 'Liquid to burner', fe_api: 'Liquid gravity', fe_wc: 'Carbon, by mass' }, rules = { fe_qg: ['Gas to flare', 0, 500], fe_hrs: ['Flaring duration', 0, 8760, 'hr', { above: true }], fe_ce: ['Combustion efficiency', 50, 100, '%'], fe_tb: ['Base temperature', 32, 77], fe_pbase: ['Base pressure', 14.0, 15.1], fe_c7n: ['C7+ carbon number', 7, 30], fe_qo: ['Liquid to burner', 0, 1e5, '', { blank: true }], fe_api: ['Liquid gravity', 5, 90, '°API'], fe_wc: ['Carbon content', 80, 90, '%'] };
        ids.forEach(function (i) { if (i === 'fe_c7n') return; var l = root.querySelector('label[for="' + i + '"]'), t = words(l).replace(/\s*\(%\)$/, ''); var m = /\b(C\d\+?|CO2|N2|H2S|H2)$/.exec(t); short[i] = m ? m[1] : FORMULA[t.toLowerCase()] || t; rules[i] = [t, 0, 100, '%', { blank: true }]; });
        var rate = function (g) { return function () { var s = G.WTS_state && G.WTS_state.flareghg, h = s ? +s.hrs : 0; return h > 0 ? g(s, h) : null; }; };
        var F = kit().mount('flareghg', root, {
            res: ['fe_res'], width: '372px', left: [{ head: 'Flared gas', cols: 2, ids: ['fe_qg', 'fe_hrs', 'fe_ce'] }, { head: 'Gas composition, mol %', ids: ids }, { head: 'Oil or condensate to the burner', cols: 2, ids: ['fe_qo', 'fe_api', 'fe_wc'] }, { fold: 'Basis', key: 'basis', ids: ['fe_gwp', 'fe_ox1', 'fe_tb', 'fe_pbase'] }],
            short: short, rules: rules, gate: [{ ids: ['fe_api', 'fe_wc'], on: function () { return parseFloat(kitStored('fe_qo')) > 0; }, why: 'Counts only with liquid to the burner' }], now: 'Total CO2e', hide: ['Gas Composition'],
            right: { '*': ['Emissions for', 'Flared Gas'] },
            after: function (F) { var h = F.root.querySelector('.fe-sum'), t = sum(), off1 = Math.abs(t - 100) > 0.5; if (h) { h.textContent = 'total ' + num(t, 2) + (off1 ? ', taken as 100' : ''); h.classList.toggle('is-off', off1); } },
            bar: { take: { oilgas: from(OG, { hint: 'gas rate', map: { fe_qg: 'gas' } }), sheet: { fe_qg: 'gas' }, sim: { fe_qg: 'gas' }, flare: { label: 'Flare Simulation', hint: 'gas rate, efficiency', why: 'Nothing entered there yet', get: function () { var f = kit().saved('flare'); return f.fl_flow == null ? null : f; }, map: { fe_qg: 'fl_flow', fe_ce: 'fl_eff' } } },
                send: [{ to: 'dispersion', label: 'SO2 / H2S Dispersion', hint: 'SO2, unburned H2S, heat', why: function () { return rate(function () { return true; })() ? null : 'No result yet'; }, map: { ds_src: function () { return 'flare'; }, ds_so2: rate(function (s, h) { return +s.so2_t * 1000 / 0.45359237 / h; }), ds_h2s: rate(function (s, h) { return +s.h2sUnburned_kg / 0.45359237 / h; }), ds_heat: rate(function (s, h) { return +s.E_MMBtu > 0 ? +s.E_MMBtu / h * 0.90 : null; }) } }] }
        });
        if (!F) return; side(['fe_c1']); var g = $('fe_c1').closest('.fg'), hd = g.previousElementSibling; g.classList.add('fe-comp'); if (hd && hd.classList.contains('fg-head')) hd.insertAdjacentHTML('beforeend', ' <span class="fe-sum rp-skip"></span>');
        $('fe_ox1').closest('.fg-item').classList.add('fe-tick'); $('fe_c7n').title = 'Average carbon number of the C7+ fraction';
        foldText(F, 'fe_gwp', function () { return words($('fe_gwp').options[$('fe_gwp').selectedIndex]).replace(/^IPCC\s*/, '').split(' ')[0] + ' · ' + u(parseFloat(kitStored('fe_tb')), 'temperature', 1) + ' · ' + u(parseFloat(kitStored('fe_pbase')), 'pressureA', 3) + ($('fe_ox1').checked ? ' · factor 1' : ''); });
    };
    var FORMULA = { 'i-butane': 'iC4', 'n-butane': 'nC4', 'i-pentane': 'iC5', 'n-pentane': 'nC5' };

    // two columns where they fit; whole lines for wide tables and closed boxes; the tall box at the left, the others fill the column beside it
    var CSS = '.pk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(max(290px,34%),1fr));grid-auto-flow:row dense;align-items:start;align-content:start}.pk-grid>.pgk-res{display:contents}.pk-grid>.pgk-say,.pk-grid .wts-pane-off,.pk-grid .pgk-wide,.pk-grid .val-error,.pk-grid .pgk-wait{grid-column:1/-1}.pk-grid>.pgk-say{margin:0 4px 6px}.pgk .pk-grid>.pgk-res>*,.pgk .pk-grid>.card{margin:0 4px 8px}.pk-grid .pk-tall,.pk-grid>.pk-api{grid-row:span 2}.pk-grid>.pgk-res>*{order:var(--pgk-o,90)}.pk-grid>.pgk-res>.wts-pane-off{order:99}.pk-grid>.card{order:95}' +
        '#pgk_sephand[data-tab=sens] .wts-in{flex:0 0 100%}#pgk_sephand .wts-out>.sh-meth{grid-column:1/-1;columns:2 340px;column-gap:24px}#pgk_sephand .sh-meth>.card-title{column-span:all}#pgk_sephand .sh-meth>:is(table,p){break-inside:avoid}.sh-cure{color:var(--blue);font-size:12px;padding:0 0 2px 14px}' +
        // fields side by side: name and unit over the field
        '.pgk .pk-side.fg.wts-line,.main[data-w=s] .pgk .pk-side.fg.wts-line{grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:4px 6px;margin-top:4px}.pgk .sh-four.pk-side.fg.wts-line,.main[data-w=s] .pgk .sh-four.pk-side.fg.wts-line{grid-template-columns:56px repeat(3,minmax(0,1fr))}.pgk .pk-side.wts-line>.fg-item{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:16px auto;gap:1px 2px;min-height:0}.pgk .pk-side.wts-line>.fg-item>label{white-space:nowrap;display:block;-webkit-line-clamp:none}.pgk .pk-side.wts-line>.fg-item>:is(input,select){grid-column:1/-1;grid-row:2}.pgk .pk-side.wts-line>.fg-item>:is(.wts-u,.wts-u0){grid-column:2;grid-row:1;align-self:center}' +
        '.sh-tb{max-width:none}.pgk .sh-tb td{font-variant-numeric:tabular-nums;padding:2.5px 8px}.sh-tb .sh-v{font-weight:600}.sh-tb tr.is-bad>.sh-v,.sh-tb .sh-x{color:var(--red)}.sh-tb tr:not(.is-bad)>.sh-v{color:var(--green)}.sh-tb tr.is-warn>.sh-e{color:var(--yellow)}.sh-tb .sh-no{color:var(--text2)}.sh-tb .sh-cr>td{padding-top:0;color:var(--blue);font-size:12px}.sh-tb tr.has-cr>td{border-bottom:0}.fl-tonoise{border:0;background:none;padding:0;min-height:24px;color:var(--blue);font:inherit;text-align:left;text-decoration:underline;cursor:pointer}.sh-note{margin-top:6px;font-size:12px;line-height:1.4;color:var(--text2)}' +
        // relief valve: the letter big over its rows
        '.pk-big{display:flex;align-items:baseline;gap:10px;margin:2px 0 6px;font-size:13px;line-height:1.35}.pk-big>b{font-size:24px;line-height:28px;color:var(--accent);font-variant-numeric:tabular-nums;white-space:nowrap}.pk-big.is-ok>b{color:var(--green)}.pk-big.is-bad,.pk-big.is-bad>b,.pk-over{color:var(--red)}.pk-over{font-size:12.5px;margin-top:4px}.pk-big:empty{display:none}.pgk .pk-api .dtable td{padding:2px 8px}.pk-api tr.is-on>td{background:rgba(240,136,62,.16)}.pgk .pk-grid.wts-out>.wts-fold{order:97;margin:0 4px 8px}.pgk .wts-fold-p>.info-bar{margin:0;padding:0;border:0;background:none;color:var(--text2);font-size:12px}#pgk_prv .wts-in .info-bar{margin:0 0 6px;padding:0;border:0;background:none;color:var(--text2);font-size:12px}#pgk_prv .wts-in .card-title{font-size:12px;margin-bottom:4px}' +
        '@media (pointer:coarse){.pgk .sh-four.pk-side.fg.wts-line{grid-template-columns:48px repeat(3,minmax(0,1fr))}.pgk .sh-four .fg-item>label{font-size:10.5px}#pgk_sephand[data-tab=vessel] .wts-out.is-slide{max-height:none!important;overflow:visible}.main:not([data-w=s]) #pgk_flare .pk-side.fg.wts-line{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:360px){.main[data-w=s] .pgk .sh-four.pk-side.fg.wts-line,.main[data-w=s] #pgk_flare .pk-side.fg.wts-line{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
        '.pgk .fe-comp.pk-side.fg.wts-line,.main[data-w=s] .pgk .fe-comp.pk-side.fg.wts-line{grid-template-columns:repeat(4,minmax(0,1fr))}.pgk .fe-comp .wts-u0{display:none}.fe-sum{font-weight:500;color:var(--text2);margin-left:6px}.fe-sum.is-off{color:var(--yellow)}.pgk .fe-tick>input{width:18px!important;height:18px!important;margin:0!important;justify-self:start}.pgk .ds-c{display:flex;flex-direction:column}.pgk .ds-c>.chart-wrap{order:1}.pgk .ds-c>.wts-fold{order:2;margin:4px 0 0}.pgk .ds-lim td{vertical-align:top;padding:3px 6px;font-size:12px}.pgk .ds-lim th{padding:3px 6px}.ds-lim small{display:block;font-size:11px;color:var(--text2)}.ds-lim .ds-idlh{color:var(--red);font-weight:600}.ds-lim .ds-stel{color:var(--yellow);font-weight:600}.pk-fail>td{background:rgba(248,81,73,.09)}.pgk tr.is-on>td{background:rgba(240,136,62,.16)}.pgk .wts-out .card>.info-bar{margin:0 0 6px!important;padding:0;border:0;background:none;color:var(--text2);font-size:12px}' +
        // flare: drawing in the middle, table at the right
        '#pgk_flare .wts-out{display:flex;flex-wrap:wrap;align-items:flex-start;gap:0 10px}#pgk_flare #fl_stage{flex:999 1 340px!important;min-width:0}#pgk_flare .fl-side{flex:1 1 300px;min-width:0}.main[data-w=xl] #pgk_flare .fl-side{flex-basis:330px}#pgk_flare .flare-canvas-wrap{height:auto;width:100%;box-sizing:border-box;margin:0 0 8px}#pgk_flare .flare-canvas-wrap canvas{height:auto}#pgk_flare .info-bar:empty{display:none}#pgk_flare .fg.wts-line{--wts-fw:80px;--wts-uw:62px}#pgk_flare .is-calc>input{border-style:dashed;background:none;color:var(--text2)}.fl-nou>.wts-u0{visibility:hidden}.fl-how{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;font-size:11.5px;line-height:15px;min-height:30px;color:var(--text2);margin:-3px 0 0}#pgk_flare .fl-add>.fg-item:last-child{grid-template-columns:auto minmax(0,1fr) auto}#pgk_flare .fl-add>.fg-item:last-child>.wts-b{grid-column:3;grid-row:1;width:auto}#pgk_flare .fl-add .wts-b{height:28px;min-height:0;padding:0 9px;font-size:12px;white-space:nowrap}@media (pointer:coarse){#pgk_flare .fl-add .wts-b{height:36px}}.main[data-w=s] #pgk_flare .flare-canvas-wrap canvas{min-height:300px}.fl-amb i{border:1px solid var(--text2)}#pgk_flare .fl-side .pgk-res{display:block;margin:0}#pgk_flare .fl-side .pgk-res>.rbox{margin:0 0 8px}' +
        '.fl-zoom{display:flex;gap:4px;flex:none}.fl-zoom>.wts-b{width:30px;height:26px;padding:0;min-height:0;font-size:15px;line-height:1;justify-content:center}@media (pointer:coarse){.fl-zoom>.wts-b{width:38px;height:38px}}' +
        '.pgk .fl-tb{max-width:none}#fl_rad_s .fl-tb{table-layout:fixed}#fl_rad_s .fl-tb th:nth-child(n+2){width:21%}#fl_rad_s .fl-tb th:nth-child(3){width:19%}#fl_rad_s .fl-tb .fl-no{white-space:normal}.pgk .fl-tb td{vertical-align:top;padding:4px 4px;font-variant-numeric:tabular-nums}.pgk .fl-tb th{padding:3px 6px}.fl-tb i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}.fl-tb small{color:var(--text2);font-size:11px;margin-left:6px;white-space:nowrap}.fl-tb small.fl-say{display:block;margin-left:15px;line-height:1.3;white-space:normal}.fl-tb .fl-d{font-weight:700;font-size:13px;color:var(--text)}.fl-tb .fl-no{color:var(--text2);white-space:nowrap}.pgk .fl-spl{margin-top:8px}' +
        '#pgk_flare #fl_custom_rows{margin:0 0 6px!important}#pgk_flare #fl_custom_rows button{min-width:28px;min-height:26px}#pgk_flare .wts-top{position:sticky}.main[data-w=s] #pgk_flare .card.fl-sitebox{position:static;width:auto;max-width:none;margin:6px 0 0;box-shadow:none}.card.fl-sitebox{position:absolute;right:0;top:44px;z-index:33;width:300px;max-width:calc(100% - 8px);box-sizing:border-box;margin:0;padding:10px 12px;border:1px solid var(--accent);box-shadow:0 12px 32px rgba(0,0,0,.5)}.fl-sitebox .fg.wts-line{--wts-fw:92px!important}.fl-sitebox .fl-site-r{margin:0 0 8px}.fl-sitebox>.wts-b{margin:8px 6px 0 0}.fl-pick{display:inline-flex;align-items:center;cursor:pointer}@media (pointer:coarse){#pgk_flare #fl_custom_rows button{min-width:36px;min-height:36px}}';

    P.errors = errors; P.clear = clear; P.twin = twin; P.off = off; P.put = put;
    G.WTS_processForms = P;
})();
