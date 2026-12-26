// ════════════════════════════════════════════════════════════════════
// WTS — 49-calc-batch-ui.js  (Round 9 module: no page in window.WTS_calcRegistry, no route, no sidebar row)
// Release 5.5, lane 5.5/L3 — the "Batch run from a case file" card on the Wells page (docs/V5X-PLAN.md §5.5-6; engine WTS_calcApi,
// 49-calc-api.js; format docs/CASE-FORMAT.md). Mounted through the 5.5 Wave-0 hook window.WTS_wellsPageExt (29-multiwell renderPage),
// order 20, in its own <div data-mw-ext="batch"> at the end of #mw_root (data-no-persist: nothing of the card is autosaved).
//
//   ① open a .json case file or paste it; Validate lists the parse errors by case id with the frozen codes
//   ② Run — a Job (WTS_calcApi.job, one case per step) driven by PRiSM_autoInterp.drive, with a progress line and Cancel
//   ③ results: an .rbox summary and a table (id, engine, ok, expect, up to 6 output columns), downloads .json / .csv / .xlsx workbook
//      (the workbook button only when the 5.1 writer WTS_xlsx is loaded), a "Format" view generated from WTS_calcApi.ENGINES and an
//      example case file. Nothing is stored: results stay in memory; WTS_state.batch = {n, ok, failed, hash16, ts}; one journal entry
//      kind 'batch' per finished run through WTS_audit.append({kind:'batch', …}, {journal:'project'}) (5.5/L2 adds the kind; until then
//      the journal refuses it and the card says "recorded in the card only").
// The idle card's controls sit in .rp-skip, so the Wells page report is unchanged until a run has results.
// PUBLIC window.WTS_batchUi = {render(el), state(), validate(text), run(text?, o?) → Promise, download(kind)}
// No timers of its own (the Job runner is PRiSM_autoInterp.drive), no polling, no function wrapping.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0';
    var ST = { text: '', name: '', parsed: null, results: null, running: false, cancel: false, journal: null, el: null };

    function _api() { var A = G.WTS_calcApi; return (A && !A.NOT_BUILT && typeof A.parse === 'function') ? A : null; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _q(sel) { return ST.el && ST.el.querySelector ? ST.el.querySelector(sel) : null; }
    function _fmtNum(v) {
        if (typeof v !== 'number' || !isFinite(v)) return v == null ? '—' : String(v);
        var a = Math.abs(v), s = a !== 0 && (a >= 1e7 || a < 1e-4) ? v.toExponential(4) : String(Number(v.toPrecision(7)));
        var F = G.WTS_numFormat;
        if (F && typeof F.decimalComma === 'function') { try { if (F.decimalComma()) s = s.replace('.', ','); } catch (e) { /* optional */ } }
        return s;
    }
    function _wbAvailable() { var X = G.WTS_xlsx; return !!(X && !X.NOT_BUILT && typeof X.build === 'function'); }

    function _html() {
        var A = _api();
        // 6.6: a tab of its own on Well Comparison: the file at the left, what came out at the right
        return '<div class="card" id="bt_card"><div class="card-title wts-vh">Batch run from a case file</div><div class="wts-io" style="--wts-in:360px">' +
            '<div class="rp-skip wts-in" id="bt_in">' +
            '<div style="font-size:12.5px;line-height:1.4;color:var(--text2);margin-bottom:8px">Runs the cases of a .json case file through the listed calculations without changing any page, ' +
            'checks them against the expected values in the file and offers the results as files. Nothing is stored.</div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><button type="button" class="wts-b" id="bt_pick">Choose a case file…</button><span id="bt_name" style="flex:1 1 120px;min-width:0;font-size:12.5px;overflow-wrap:anywhere">' + _esc(ST.name || 'No file yet (.json)') + '</span><input type="file" id="bt_file" accept=".json,application/json" aria-label="Case file (.json)" hidden></div>' +
            '<div class="fg-item" style="margin-top:8px"><label for="bt_text">or paste the case file</label><textarea id="bt_text" rows="7" spellcheck="false" style="font-family:monospace;font-size:12px;width:100%;box-sizing:border-box;background:var(--bg0);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:6px 8px" placeholder="{&quot;format&quot;: &quot;wts-cases&quot;, &quot;v&quot;: 1, &quot;cases&quot;: [ … ]}"></textarea></div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' +
            '<button type="button" class="wts-b" id="bt_run">Run</button>' +
            '<button type="button" class="wts-b" id="bt_validate">Validate</button>' +
            '<button type="button" class="wts-b" id="bt_cancel"' + (ST.running ? '' : ' hidden style="display:none"') + '>Cancel</button>' +   // .btn sets display, so [hidden] alone does not hide it (5.5 integration)
            '<button type="button" class="wts-b" id="bt_example">Example case file</button></div>' +
            '<div id="bt_prog" role="status" aria-live="polite" style="font-size:12.5px;color:var(--text2)"></div>' +
            '<div id="bt_msg" style="font-size:12.5px"></div>' +
            '</div>' +
            '<div class="wts-out"><div id="bt_res"></div><div class="rp-skip" id="bt_none" style="font-size:12.5px;color:var(--text2);padding:4px 0">The results stand here after Run.</div>' +
            '<details id="bt_fmt" class="rp-skip"><summary style="min-height:24px;line-height:24px;cursor:pointer;font-size:12.5px">Format of a case file</summary><pre id="bt_fmt_txt" style="white-space:pre-wrap;font-size:11px;margin:4px 0 0;max-height:max(220px,calc(var(--wts-room,600px) - 110px));overflow:auto">' +
            _esc(A ? A.formatDoc() : 'The calculation API is not loaded in this build.') + '</pre></details>' +
            '</div></div></div>';
    }

    function _msg(html) { var m = _q('#bt_msg'); if (m) m.innerHTML = html; }
    function _prog(t) { var p = _q('#bt_prog'); if (p) p.textContent = t; }
    function _main(on) { var b = _q('#bt_run'); if (b) b.classList.toggle('wts-b--main', !!on); }      // orange while a case file waits for its run
    function _src() { var t = _q('#bt_text'); return t ? String(t.value || '') : ST.text; }

    function validate(text) {
        var A = _api();
        if (!A) { _msg('<div class="val-error">The calculation API is not loaded in this build.</div>'); return null; }
        var s = text != null ? String(text) : _src();
        ST.text = s;
        var p = A.parse(s);
        ST.parsed = p;
        if (!p.ok) {
            _msg('<div class="val-error"><strong>The case file has errors:</strong><ul>' + p.errors.slice(0, 50).map(function (e) {
                return '<li>' + (e.id ? 'Case ' + _esc(e.id) + ': ' : '') + _esc(e.msg) + ' (' + _esc(e.code) + ')</li>'; }).join('') + '</ul></div>');
        } else {
            var by = {};
            p.cases.forEach(function (c) { by[c.engine] = (by[c.engine] || 0) + 1; });
            _msg('<div style="color:var(--green)">✓ ' + p.cases.length + ' case(s) read: ' + _esc(Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(', ')) + '.</div>' +
                p.warnings.map(function (w) { return '<div style="color:var(--yellow)">⚠ ' + _esc(w.msg) + '</div>'; }).join(''));
        }
        return p;
    }

    function _journal(r) {
        var AU = G.WTS_audit;
        if (!AU || typeof AU.append !== 'function') return { ok: false, code: 'NO_JOURNAL' };
        var s = r.summary || {}, h = (r.hashes && r.hashes.outputs) || '';
        var text = ('Batch run' + (r.source && r.source.name ? ' "' + String(r.source.name).slice(0, 60) + '"' : '') + ': ' + s.n + ' case(s), ' + s.ok + ' ran, ' + s.failed + ' failed' +
            (s.expectPass + s.expectFail ? ', expected values ' + s.expectPass + ' met / ' + s.expectFail + ' missed' : '') + (h ? '; outputs ' + h.slice(0, 8) : '')).slice(0, 200);
        var res;
        try { res = AU.append({ kind: 'batch', route: 'wells', text: text }, { journal: 'project' }); } catch (e) { res = { ok: false, code: 'ERROR' }; }
        return res && res.ok ? { ok: true, entry: res.entry || null } : { ok: false, code: (res && res.code) || 'REFUSED' };
    }

    function _render(r) {
        var box = _q('#bt_res');
        if (!box) return;
        var no = _q('#bt_none'); if (no) no.hidden = !!r;
        if (!r) { box.innerHTML = ''; return; }
        var A = _api(), s = r.summary || {};
        // Key results per case (5.5 review fix): the case's own first outputs as "name = value unit", field units from WTS_calcApi.ENGINES[e].outUnits
        function keyResults(c) {
            var E = A && A.ENGINES[c.engine];
            if (!E || !c.ok || !c.output) return '';
            var out = [];
            E.outputs.slice(0, 3).forEach(function (p, i) {
                var v = c.output; p.split('.').forEach(function (seg) { v = (v && typeof v === 'object') ? v[seg] : undefined; });
                if (v === undefined) return;
                var u = (E.outUnits && E.outUnits[i]) || (/cost$/.test(p) && c.output && c.output.currency ? String(c.output.currency) : '');
                out.push(p + ' = ' + _fmtNum(v) + (u ? ' ' + u : ''));
            });
            return out.join('; ');
        }
        var h = '<div class="rbox" id="bt_sum"><div class="rbox-title">Batch run results</div>' + (r.source && r.source.name ? '<div class="rp-skip" id="bt_of" style="font-size:12.5px;color:var(--text2);overflow-wrap:anywhere">From ' + _esc(r.source.name) + '</div>' : '') +
            '<div class="rrow"><span class="rl">Cases</span><span class="rv">' + s.n + (r.cancelled ? ' of ' + r.planned + ' (cancelled)' : '') + '</span></div>' +
            '<div class="rrow"><span class="rl">Ran</span><span class="rv">' + s.ok + '</span></div>' +
            '<div class="rrow"><span class="rl">Failed (errors listed per case)</span><span class="rv">' + s.failed + '</span></div>' +
            '<div class="rrow"><span class="rl">Expected values met / missed</span><span class="rv">' + s.expectPass + ' / ' + s.expectFail + '</span></div>' +
            '<div class="rrow"><span class="rl">Outputs hash (6 significant figures)</span><span class="rv">' + _esc(((r.hashes && r.hashes.outputs) || '—').slice(0, 16)) + '</span></div>';
        h += (s.failed || s.expectFail) ? '<div style="color:var(--yellow)">⚠ ' + (s.failed ? s.failed + ' case(s) did not run' : '') + (s.failed && s.expectFail ? '; ' : '') + (s.expectFail ? s.expectFail + ' case(s) missed an expected value' : '') + '.</div>'
            : '<div style="color:var(--green)">✓ Every case ran' + (s.expectPass ? ' and met its expected values' : '') + '.</div>';
        h += '<div class="table-wrap" style="overflow:auto;max-height:max(200px,calc(var(--wts-room,600px) - 300px))"><table class="dtable" id="bt_table" data-no-stack><thead><tr><th>Case</th><th>Calculation</th><th>Ran</th><th>Expected</th><th>Key results (field units)</th></tr></thead><tbody>';
        (r.cases || []).forEach(function (c) {
            var ex = c.expect ? (c.expect.pass ? '✓ met' : '✗ ' + c.expect.fails.map(function (f) { return f.path; }).join(', ')) : '—';
            h += '<tr><td>' + _esc(c.id) + '</td><td>' + _esc(c.engine) + '</td><td>' + (c.ok ? '✓' : '✗ ' + _esc((c.errors || []).slice(0, 3).map(function (e) { return e.code + (e.path ? ' ' + e.path : ''); }).join('; '))) + '</td><td>' + _esc(ex) + '</td><td>' + _esc(keyResults(c)) + '</td></tr>';
        });
        h += '</tbody></table></div>' +
            '<div class="rp-skip" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' +
            '<button type="button" class="wts-b" id="bt_dl_json">Results .json</button>' +
            '<button type="button" class="wts-b" id="bt_dl_csv">Results .csv</button>' +
            (_wbAvailable() ? '<button type="button" class="wts-b" id="bt_dl_xlsx">Results .xlsx workbook</button>' : '') + '</div>' +
            '<div style="margin-top:8px;font-size:12px;color:var(--text2)"><b>Notes</b> Numbers in field units, as the engines return them. ' +
            'The hashes are a change detector at 6 significant figures; expected values are checked within each case tol. ' +
            (ST.journal && ST.journal.ok ? 'Recorded in the project journal.' : 'Recorded in the card only (the journal did not take a batch entry).') + '</div></div>';
        box.innerHTML = h;
    }

    function _file(n) { ST.name = n; var e = _q('#bt_name'); if (e) e.textContent = n || 'No file yet (.json)'; }
    function _save(name, data, mime) {
        try {
            var blob = new G.Blob([data], { type: mime });
            if (typeof saveBlobWithDialog === 'function') { saveBlobWithDialog(blob, name); return true; }   // eslint-disable-line no-undef
            var d = G.document, a = d.createElement('a');
            a.href = G.URL.createObjectURL(blob); a.download = name; a.click();
            return true;
        } catch (e) { _prog('The download is not available in this browser.'); return false; }
    }
    function download(kind) {
        var A = _api(), r = ST.results;
        if (A && kind === 'example') return _save('example-cases.json', JSON.stringify(A.example(), null, 1), 'application/json');   // needs no results (5.5 integration: gui-sweep F002)
        if (!A || !r) return false;
        var base = 'batch-results-' + String(r.at || '').slice(0, 10);
        if (kind === 'json') return _save(base + '.json', A.toJson(r), 'application/json');
        if (kind === 'csv') return _save(base + '.csv', A.toCsv(r), 'text/csv');
        if (kind === 'xlsx') { var b = A.toWorkbook(r); return b ? _save(base + '.xlsx', b, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') : false; }
        if (kind === 'example') return _save('example-cases.json', JSON.stringify(A.example(), null, 1), 'application/json');
        return false;
    }

    function _done(r) {
        ST.running = false;
        ST.results = r;
        ST.journal = r.cancelled ? { ok: false, code: 'CANCELLED' } : _journal(r);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.batch = { n: r.summary.n, ok: r.summary.ok, failed: r.summary.failed, hash16: r.hashes && r.hashes.outputs ? r.hashes.outputs.slice(0, 16) : null, ts: Date.now() };
        var c = _q('#bt_cancel'); if (c) { c.hidden = true; c.style.display = 'none'; }
        var b = _q('#bt_run'); if (b) b.disabled = false;
        _main(false); _prog(r.cancelled ? 'Cancelled after ' + r.summary.n + ' of ' + r.planned + ' case(s).' : 'Done: ' + r.summary.n + ' case(s).');
        _render(r);
        return r;
    }
    function run(text, o) {
        o = o || {};
        var A = _api();
        if (!A || ST.running) return Promise.resolve(null);
        var p = validate(text);
        if (!p || !p.ok) return Promise.resolve(null);
        ST.running = true; ST.cancel = false;
        var c = _q('#bt_cancel'); if (c) { c.hidden = false; c.style.display = ''; }
        var b = _q('#bt_run'); if (b) b.disabled = true;
        var job = A.job(p.cases, { source: { name: ST.name || 'pasted case file', text: ST.text } });
        _prog('Running 0 of ' + p.cases.length + ' case(s)…');
        var D = G.PRiSM_autoInterp && typeof G.PRiSM_autoInterp.drive === 'function' ? G.PRiSM_autoInterp.drive : null;
        if (!D || o.sync) {
            while (!job.done) { if (ST.cancel) job.cancel(); job.step(); }
            return Promise.resolve(_done(job.result()));
        }
        return D(job, { shouldCancel: function () { return ST.cancel; }, onProgress: function (pr, label) { _prog('Running: ' + label); } })
            .then(function (r) { return _done(r); }, function (e) { if (e && e.code === 'CANCELLED') return _done(job.result()); ST.running = false; _prog('The run stopped: ' + (e && e.message ? e.message : 'error')); return null; });
    }
    function cancel() { if (ST.running) ST.cancel = true; return ST.running; }

    function render(el) {
        if (!el || !el.querySelector) return { ok: false, errors: ['no element'], warnings: [] };
        ST.el = el;
        el.innerHTML = _html();
        if (ST.results) _render(ST.results);
        var t = _q('#bt_text'); if (t && ST.text) t.value = ST.text;
        el.addEventListener('input', function (e) { if (e.target.id !== 'bt_text' || ST.running) return; if (ST.name && (!/, changed$/.test(ST.name) || !e.target.value)) _file(e.target.value ? ST.name + ', changed' : ''); _main(true); if (_q('#bt_table')) _prog('The case file has changed. The results are those of the last run.'); });
        el.addEventListener('click', function (e) {
            var x = e.target && e.target.closest ? e.target.closest('button') : null;
            if (!x || !el.contains(x)) return;
            if (x.id === 'bt_pick') { var fi = _q('#bt_file'); if (fi) fi.click(); }
            else if (x.id === 'bt_validate') validate();
            else if (x.id === 'bt_run') run();
            else if (x.id === 'bt_cancel') cancel();
            else if (x.id === 'bt_example') download('example');
            else if (x.id === 'bt_dl_json') download('json');
            else if (x.id === 'bt_dl_csv') download('csv');
            else if (x.id === 'bt_dl_xlsx') download('xlsx');
        });
        var f = _q('#bt_file');
        if (f) f.addEventListener('change', function () {
            var file = f.files && f.files[0];
            if (!file || typeof file.text !== 'function') return;
            _file(String(file.name || '').slice(0, 120));
            f.value = '';      // the same file can be chosen again, its name stands beside the button and over the results
            _prog('');
            file.text().then(function (s) { var tx = _q('#bt_text'); if (tx) tx.value = s; _main(true); validate(s); });
        });
        return { ok: true, errors: [], warnings: [] };
    }

    var ns = G.WTS_batchUi && !G.WTS_batchUi.NOT_BUILT ? G.WTS_batchUi : {};
    ns.VERSION = VERSION; ns.render = render; ns.validate = validate; ns.run = run; ns.cancel = cancel; ns.download = download;
    ns.state = function () { return ST; };
    delete ns.NOT_BUILT;
    G.WTS_batchUi = ns;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_batchUi'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    G.WTS_wellsPageExt = Array.isArray(G.WTS_wellsPageExt) ? G.WTS_wellsPageExt : [];
    if (!G.WTS_wellsPageExt.some(function (x) { return x && x.id === 'batch'; })) G.WTS_wellsPageExt.push({ id: 'batch', order: 20, render: render });
})();
