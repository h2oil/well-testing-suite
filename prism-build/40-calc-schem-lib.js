// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: catalogue (schem-lib)
// docs/WELL-SCHEMATIC-PLAN.md section 5 (release 6.0, Wave 0 slice: 12 entries). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   What can be put into a schematic: the categories, the catalogue entries with their names and synonyms, one casing
//   layout, one string template, two sample wells and the rock types. Everything is our own list, wording and numbers.
//   A data module: no page in window.WTS_calcRegistry, no DOM, no storage, no timers. Other namespaces (WTS_tubulars,
//   WTS_schem, WTS_schem_fmt) are read at call time only.
//
// RULE (plan D7) — no dimension from memory
//   Pipe OD / weight / ID / drift come only from WTS_tubulars (pipeSpec). A catalogue entry carries NO OD, ID, rating,
//   torque or connection data. len_ft of a tool is a PLACEHOLDER for the drawing (the row gets lenNom:true and shows "≈").
//   The depths, joint lengths and hole sizes of the layout, the template and the samples are neutral example input.
//
// PUBLIC API (window.WTS_schem_lib)
//   CATS                      [{key, name}] — the 23 categories (most are empty at wave 0)
//   ENTRIES                   {<key>: E}; a row's `kind` is an entry key
//     E = {key, cat, name, syn:[lower-case words and phrases], sym:<symbol key>, pipe?:true, role?, len_ft?:<placeholder>,
//          roles:['tubing'|'casing'], fields:[extra row fields shown in the row panel], opts?:{defaults}, endOfLine?:<line kind>}
//   entry(key)                E | null
//   byCat(cat)                [E] in catalogue order
//   find(text)                [{key, score, how}] — the best tier only: 'exact' (a name or synonym), else 'prefix' (the text starts a
//                             name, a synonym or, for one word, a word of one), else 'fuzzy' (5 letters or more, edit distance 1)
//   search(text)              [E] whose name, synonyms or category contain every word of the text (the library rail); '' = all
//   pipeSpec(od_in, wt_ppf, type)   {od_in, id_in, wt_ppf, drift_in, key} | null from WTS_tubulars (OD within 0.002 in);
//                             type 'tubing' | 'casing' | 'liner' | 'drillpipe'. Without a weight: the row when the size has one
//                             weight, else the OD only (id_in, wt_ppf, drift_in, key null) — a weight is never picked
//   sizes(type)               [{od_in, name:'9-5/8"', weights:[…]}]
//   LAYOUTS, TEMPLATES        casing programmes / string templates (applied by WTS_schem.op.applyLayout / applyTemplate)
//   SAMPLES                   {<key>: {key, name, units, build()}}; build() → a model, or null without WTS_schem / WTS_tubulars
//   ROCKS                     [{key, name, pat}] — rock types and the pattern key the drawing uses
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

    var CATS = [
        { key: 'tree', name: 'Wellhead and tree' }, { key: 'tubulars', name: 'Tubulars' }, { key: 'packers', name: 'Packers and anchors' },
        { key: 'seals', name: 'Seals' }, { key: 'nipples', name: 'Nipples and plugs' }, { key: 'valves', name: 'Subsurface valves' },
        { key: 'flow', name: 'Flow control' }, { key: 'gaslift', name: 'Gas lift' }, { key: 'lift', name: 'Artificial lift' },
        { key: 'monitor', name: 'Monitoring' }, { key: 'lines', name: 'Lines and cables' }, { key: 'sand', name: 'Sand control and lower completion' },
        { key: 'casing', name: 'Casing and conductor' }, { key: 'liner', name: 'Liner and tie-back' }, { key: 'casingacc', name: 'Casing accessories' },
        { key: 'cement', name: 'Cement and plugs' }, { key: 'openhole', name: 'Open hole' }, { key: 'testing', name: 'Well testing' },
        { key: 'perf', name: 'Perforating' }, { key: 'drilling', name: 'Drilling' }, { key: 'intervention', name: 'Intervention' },
        { key: 'fishing', name: 'Fishing' }, { key: 'running', name: 'Running tools' }
    ];

    // The wave-0 slice. len_ft = a placeholder length in ft for the drawing only (plan D7).
    var PIPE_FIELDS = ['wt_ppf', 'grade', 'conn', 'jt_ft', 'count'];
    var ENTRIES = {
        tubing: { key: 'tubing', cat: 'tubulars', name: 'Tubing', sym: 'pipe', pipe: true, role: 'tubing', roles: ['tubing'], fields: PIPE_FIELDS,
                  syn: ['tubing', 'tbg', 'tubing joint', 'tubing joints', 'tubing string', 'production tubing'] },
        pup: { key: 'pup', cat: 'tubulars', name: 'Pup joint', sym: 'pup', len_ft: 10, roles: ['tubing', 'casing'], fields: ['wt_ppf', 'grade', 'conn'],
               syn: ['pup', 'pup joint', 'pup jt', 'short joint', 'spacer pup'] },
        xover: { key: 'xover', cat: 'tubulars', name: 'Crossover', sym: 'xover', len_ft: 2, roles: ['tubing', 'casing'], fields: ['topEnd', 'botEnd'],
                 syn: ['xover', 'x-over', 'xo', 'x/o', 'crossover', 'cross-over', 'crossover sub'] },
        packer: { key: 'packer', cat: 'packers', name: 'Production packer', sym: 'packer', len_ft: 6, roles: ['tubing'],
                  fields: ['rating_psi', 'sealBore_in', 'material'],
                  syn: ['packer', 'pkr', 'production packer', 'prod packer', 'permanent packer'] },
        sssv: { key: 'sssv', cat: 'valves', name: 'Subsurface valve (tubing-retrievable)', sym: 'sssv', len_ft: 6, roles: ['tubing'],
                fields: ['rating_psi', 'equip', 'state'], opts: { state: 'open' }, endOfLine: 'hyd',
                syn: ['sssv', 'scssv', 'trsv', 'trsssv', 'tr-sssv', 'dhsv', 'subsurface valve', 'sub-surface valve', 'tubing retrievable valve',
                      'tubing-retrievable subsurface valve', 'subsurface safety valve', 'safety valve', 'downhole valve', 'flapper valve'] },
        nipple: { key: 'nipple', cat: 'nipples', name: 'Landing nipple', sym: 'nipple', len_ft: 2, roles: ['tubing'], fields: ['sealBore_in', 'rating_psi'],
                  syn: ['nipple', 'ln', 'landing nipple', 'profile nipple', 'seating nipple'] },
        sleeve: { key: 'sleeve', cat: 'flow', name: 'Sliding sleeve', sym: 'sleeve', len_ft: 4, roles: ['tubing'], fields: ['state', 'sealBore_in'],
                  opts: { state: 'closed' },
                  syn: ['sleeve', 'ssd', 'sliding sleeve', 'sliding side door', 'circulating sleeve'] },
        spm: { key: 'spm', cat: 'gaslift', name: 'Side-pocket mandrel', sym: 'spm', len_ft: 8, roles: ['tubing'], fields: ['equip', 'state'],
               syn: ['spm', 'glm', 'side pocket mandrel', 'side-pocket mandrel', 'sidepocket mandrel', 'gl mandrel', 'gas lift mandrel', 'gas-lift mandrel',
                     'mandrel'] },
        guide: { key: 'guide', cat: 'tubulars', name: 'Wireline entry guide', sym: 'guide', len_ft: 2, roles: ['tubing'], fields: [],
                 syn: ['guide', 'weg', 'wleg', 'wireline entry guide', 'wireline re-entry guide', 'entry guide', 're-entry guide', 'mule shoe', 'muleshoe'] },
        casing: { key: 'casing', cat: 'casing', name: 'Casing', sym: 'pipe', pipe: true, role: 'casing', roles: ['casing'], fields: PIPE_FIELDS,
                  syn: ['casing', 'csg', 'casing joint', 'casing joints', 'casing string'] },
        liner: { key: 'liner', cat: 'liner', name: 'Liner', sym: 'pipe', pipe: true, role: 'casing', roles: ['casing'], fields: PIPE_FIELDS,
                 syn: ['liner', 'lnr', 'liner joint', 'liner joints', 'liner string', 'production liner'] },
        shoe: { key: 'shoe', cat: 'casingacc', name: 'Float shoe', sym: 'shoe', len_ft: 2, roles: ['casing'], fields: [],
                syn: ['shoe', 'fs', 'float shoe', 'casing shoe', 'guide shoe'] }
    };
    var ORDER = ['tubing', 'pup', 'xover', 'packer', 'sssv', 'nipple', 'sleeve', 'spm', 'guide', 'casing', 'liner', 'shoe'];

    // ── names ──────────────────────────────────────────────────────────────────────────────────────────────
    function _norm(s) {
        return String(s == null ? '' : s).toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[-_\/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    var _idx = null, _idxN = -1;
    function _index() {
        var n = Object.keys(ENTRIES).length;
        if (_idx && _idxN === n) return _idx;
        _idx = []; _idxN = n;
        _keys().forEach(function (k) {
            var e = ENTRIES[k], seen = {};
            [e.name].concat(e.syn || []).forEach(function (t) {
                var n = _norm(t);
                if (!n || seen[n]) return;
                seen[n] = 1;
                _idx.push({ key: k, n: n, s: n.replace(/ /g, ''), words: n.split(' ') });
            });
        });
        return _idx;
    }
    function _keys() { return ORDER.filter(function (k) { return _own(ENTRIES, k); }).concat(Object.keys(ENTRIES).filter(function (k) { return ORDER.indexOf(k) === -1; })); }
    // edit distance ≤ 1 (one substitution, insertion or deletion)
    function _near1(a, b) {
        var la = a.length, lb = b.length;
        if (a === b) return true;
        if (Math.abs(la - lb) > 1) return false;
        var i = 0, j = 0, edits = 0;
        while (i < la && j < lb) {
            if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
            if (++edits > 1) return false;
            if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
        }
        return edits + (la - i) + (lb - j) <= 1;
    }
    function find(text) {
        var q = _norm(text), qs = q.replace(/ /g, ''), idx = _index(), best = {}, how = null;
        if (!q) return [];
        function put(k, score) { if (!(k in best) || score > best[k]) best[k] = score; }
        idx.forEach(function (e) { if (e.n === q || e.s === qs) put(e.key, 1); });
        if (Object.keys(best).length) how = 'exact';
        if (!how && q.length >= 2) {
            var oneWord = q.indexOf(' ') === -1;
            idx.forEach(function (e) {
                if (e.n.indexOf(q) === 0) put(e.key, q.length / e.n.length);
                else if (e.s.indexOf(qs) === 0) put(e.key, qs.length / e.s.length);
                else if (oneWord) e.words.forEach(function (w) { if (w.indexOf(q) === 0) put(e.key, 0.9 * q.length / e.n.length); });
            });
            if (Object.keys(best).length) how = 'prefix';
        }
        if (!how && qs.length >= 5) {
            idx.forEach(function (e) { if (_near1(q, e.n) || _near1(qs, e.s)) put(e.key, 0.5); });
            if (Object.keys(best).length) how = 'fuzzy';
        }
        if (!how) return [];
        var order = _keys();
        return Object.keys(best).map(function (k) { return { key: k, score: best[k], how: how }; })
            .sort(function (a, b) { return (b.score - a.score) || (order.indexOf(a.key) - order.indexOf(b.key)); });
    }
    function entry(key) { return (typeof key === 'string' && _own(ENTRIES, key)) ? ENTRIES[key] : null; }
    function byCat(cat) { return _keys().map(function (k) { return ENTRIES[k]; }).filter(function (e) { return e.cat === cat; }); }
    function _catName(key) { for (var i = 0; i < CATS.length; i++) if (CATS[i].key === key) return CATS[i].name; return ''; }
    function search(text) {
        var words = _norm(text).split(' ').filter(Boolean);
        return _keys().map(function (k) { return ENTRIES[k]; }).filter(function (e) {
            if (!words.length) return true;
            var hay = _norm([e.name, e.key, _catName(e.cat)].concat(e.syn || []).join(' '));
            return words.every(function (w) { return hay.indexOf(w) !== -1; });
        });
    }

    // ── pipe sizes: WTS_tubulars only ──────────────────────────────────────────────────────────────────────
    var TYPES = { tubing: 1, casing: 1, liner: 1, drillpipe: 1 };
    function _rows(type) {
        var T = G.WTS_tubulars, t = type == null ? 'tubing' : String(type);
        if (!T || typeof T.list !== 'function' || !_own(TYPES, t)) return null;
        return T.list(t);
    }
    function pipeSpec(od_in, wt_ppf, type) {
        var rows = _rows(type);
        if (!rows || !_fin(od_in)) return null;
        var same = rows.filter(function (r) { return Math.abs(r.od - od_in) <= 0.002; });
        if (!same.length) return null;
        var row = null;
        if (_fin(wt_ppf)) {
            same.forEach(function (r) { if (!row || Math.abs(r.wt - wt_ppf) < Math.abs(row.wt - wt_ppf)) row = r; });
            if (Math.abs(row.wt - wt_ppf) > 0.06) return null;
        } else if (same.length === 1) row = same[0];
        if (!row) return { od_in: same[0].od, id_in: null, wt_ppf: null, drift_in: null, key: null };
        return { od_in: row.od, id_in: row.id, wt_ppf: row.wt, drift_in: _fin(row.drift) ? row.drift : null, key: row.key };
    }
    function _sizeName(od) {
        var F = G.WTS_schem_fmt;
        return (F && typeof F.sizeName === 'function') ? F.sizeName(od) : String(od) + '"';
    }
    function sizes(type) {
        var rows = _rows(type), out = [];
        if (!rows) return out;
        rows.forEach(function (r) {
            var last = out.length ? out[out.length - 1] : null;
            if (last && Math.abs(last.od_in - r.od) <= 0.002) last.weights.push(r.wt);
            else out.push({ od_in: r.od, name: _sizeName(r.od), weights: [r.wt] });
        });
        return out;
    }

    // ── one casing layout, one string template (example input, feet) ───────────────────────────────────────
    var LAYOUTS = {
        land4: { key: 'land4', name: 'Four-string land well (example)',
            strings: [
                { kind: 'conductor', name: 'Conductor', type: 'casing', od_in: 20, wt_ppf: 94, grade: 'K55', jt_ft: 40, top_ft: 0, shoe_ft: 320, hole_in: 26, toc_ft: 0 },
                { kind: 'surface', name: 'Surface casing', type: 'casing', od_in: 13.375, wt_ppf: 68, grade: 'K55', jt_ft: 40, top_ft: 0, shoe_ft: 2000, hole_in: 17.5, toc_ft: 0 },
                { kind: 'production', name: 'Production casing', type: 'casing', od_in: 9.625, wt_ppf: 47, grade: 'L80', jt_ft: 40, top_ft: 0, shoe_ft: 8000, hole_in: 12.25, toc_ft: 5500 },
                { kind: 'liner', name: 'Liner', type: 'liner', od_in: 7, wt_ppf: 29, grade: 'L80', jt_ft: 40, top_ft: 7700, shoe_ft: 10200, hole_in: 8.5, toc_ft: 7700 }
            ],
            openHole: null }
    };
    // from 'top': the item's TOP is at_ft below the string top; from 'bottom': the item's BOTTOM is at_ft above the string bottom
    var TEMPLATES = {
        natflow: { key: 'natflow', name: 'Natural-flow tubing string', role: 'tubing',
            items: [
                { key: 'sssv', from: 'top', at_ft: 300 },
                { key: 'sleeve', from: 'bottom', at_ft: 150 },
                { key: 'packer', from: 'bottom', at_ft: 90 },
                { key: 'nipple', from: 'bottom', at_ft: 30 },
                { key: 'guide', from: 'bottom', at_ft: 0 }
            ] }
    };

    // ── two sample wells, built by code through the engine's own operations ────────────────────────────────
    function _build(spec) {
        var S = G.WTS_schem, T = G.WTS_tubulars;
        if (!S || !S.op || typeof S.blank !== 'function' || !T) return null;
        var u = spec.units === 'm' ? function (x) { return x == null ? null : x / 0.3048; } : function (x) { return x == null ? null : x; };
        var M = S.blank({ doc: { title: spec.name }, ref: { datum: 'RKB', elev_ft: u(spec.elev) } }), ok = true, sel = [];
        function run(r) { if (!ok) return; if (!r || !r.ok) { ok = false; return; } M = r.M; sel = r.sel || []; }
        function pipe(c) {
            var p = pipeSpec(c.od, c.wt, c.type);
            if (!p || p.id_in == null) { ok = false; return null; }
            return { kind: c.type, od_in: p.od_in, id_in: p.id_in, wt_ppf: p.wt_ppf, grade: c.grade || '', conn: '', jt_ft: u(c.jt) };
        }
        spec.casing.forEach(function (c) {
            var p = pipe(c); if (!ok) return;
            run(S.op.addString(M, { role: 'casing', kind: c.kind, name: c.name, top_ft: u(c.top || 0), pipe: p, hole_in: c.hole, toc_ft: u(c.toc) }));
            var sid = sel[0];
            run(S.op.setBottom(M, sid, u(c.shoe)));
            if (c.float && ok) run(S.op.placeAt(M, sid, { kind: 'shoe' }, u(c.shoe) - ENTRIES.shoe.len_ft, { mode: 'fit' }));
        });
        if (spec.openHole && ok) run(S.op.setOpenHole(M, { dia_in: spec.openHole.dia, td_ft: u(spec.openHole.td) }));
        var t = spec.tubing, tp = ok ? pipe(t) : null, tsid = null, valve = null;
        if (ok) { run(S.op.addString(M, { role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: tp })); tsid = sel[0]; }
        if (ok) run(S.op.setBottom(M, tsid, u(t.bottom)));
        t.items.forEach(function (it) {
            if (!ok) return;
            var md = it.at === 'end' ? u(t.bottom) - ENTRIES[it.key].len_ft : u(it.at);
            run(S.op.placeAt(M, tsid, { kind: it.key }, md, { mode: 'fit' }));
            if (it.key === 'sssv') valve = sel[0];
        });
        (spec.perfs || []).forEach(function (p) { if (ok) run(S.op.addPerf(M, { top_ft: u(p[0]), bot_ft: u(p[1]), status: 'open', name: p[2] })); });
        (spec.plugs || []).forEach(function (p) { if (ok) run(S.op.addPlug(M, { kind: p[0], top_ft: u(p[1]), name: p[2] })); });
        (spec.forms || []).forEach(function (f) { if (ok) run(S.op.addForm(M, { name: f[0], top_ft: u(f[1]), rock: f[2] })); });
        (spec.marks || []).forEach(function (m) { if (ok) run(S.op.addMark(M, { name: m[0], md_ft: u(m[1]) })); });
        if (ok && valve) run(S.op.addLine(M, { kind: 'hyd', name: 'Control line', sid: tsid, toRow: valve, side: 'L', clamp: 'cross', ch: 1 }));
        return ok ? M : null;
    }
    var SPEC_A = { name: 'Example well A-1', units: 'ft', elev: 85,
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 40, shoe: 320, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 40, shoe: 2000, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 40, shoe: 8000, hole: 12.25, toc: 5500, float: true },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 40, top: 7700, shoe: 10180, hole: 8.5, toc: 7700, float: true }
        ],
        openHole: { dia: 6, td: 10400 },
        tubing: { type: 'tubing', od: 3.5, wt: 9.3, grade: 'L80', jt: 31, bottom: 7600,
            items: [{ key: 'sssv', at: 310 }, { key: 'sleeve', at: 7440 }, { key: 'packer', at: 7510 }, { key: 'nipple', at: 7570 }, { key: 'guide', at: 'end' }] },
        perfs: [[9850, 9910, 'Zone 1']], plugs: [['pbtd', 10150, 'PBTD']],
        forms: [['Cap shale', 9400, 'shale'], ['Example sand', 9820, 'sand']], marks: [['Liner top', 7700]] };
    var SPEC_B = { name: 'Example well B-2', units: 'm', elev: 9,
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 12, shoe: 60, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 12, shoe: 600, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 12, shoe: 2700, hole: 12.25, toc: 1800 },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 12, top: 2600, shoe: 3300, hole: 8.5, toc: 2600, float: true }
        ],
        tubing: { type: 'tubing', od: 2.875, wt: 6.5, grade: 'L80', jt: 9.5, bottom: 2560,
            items: [{ key: 'sssv', at: 60 }, { key: 'sleeve', at: 2480 }, { key: 'packer', at: 2500 }, { key: 'nipple', at: 2530 }, { key: 'guide', at: 'end' }] },
        perfs: [[3150, 3180, 'Zone 1']], plugs: [['pbtd', 3270, 'PBTD']],
        forms: [['Cap shale', 3050, 'shale'], ['Example sand', 3140, 'sand']], marks: [['Liner top', 2600]] };
    var SAMPLES = {
        a1: { key: 'a1', name: SPEC_A.name, units: 'ft', build: function () { return _build(SPEC_A); } },
        b2: { key: 'b2', name: SPEC_B.name, units: 'm', build: function () { return _build(SPEC_B); } }
    };

    var ROCKS = [
        { key: 'sand', name: 'Sandstone', pat: 'dots' }, { key: 'shale', name: 'Shale', pat: 'dashes' }, { key: 'lime', name: 'Limestone', pat: 'bricks' },
        { key: 'dolo', name: 'Dolomite', pat: 'rhombs' }, { key: 'salt', name: 'Salt', pat: 'crosses' }, { key: 'coal', name: 'Coal', pat: 'solid' }
    ];

    var NS = G.WTS_schem_lib = G.WTS_schem_lib || {};
    NS.CATS = CATS; NS.ENTRIES = ENTRIES; NS.LAYOUTS = LAYOUTS; NS.TEMPLATES = TEMPLATES; NS.SAMPLES = SAMPLES; NS.ROCKS = ROCKS;
    NS.find = find; NS.entry = entry; NS.byCat = byCat; NS.search = search; NS.pipeSpec = pipeSpec; NS.sizes = sizes;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var L = G.WTS_schem_lib, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    eq(Object.keys(L.ENTRIES).length, 12, 'entries');
    eq((L.find('pkr')[0] || {}).key, 'packer', 'find pkr');
    eq((L.find('packet')[0] || {}).how, 'fuzzy', 'find packet');
    eq(L.find('tub').length >= 2, true, 'tub is ambiguous');
    eq(L.entry('nope'), null, 'unknown entry');
    Object.keys(L.ENTRIES).forEach(function (k) {
        var e = L.ENTRIES[k];
        ['od_in', 'id_in', 'rating_psi', 'wt_ppf'].forEach(function (f) { if (f in e) fails.push(k + ' carries ' + f + ' (plan D7)'); });
        (e.syn || []).forEach(function (s) { if (s !== s.toLowerCase()) fails.push(k + ' synonym not lower case: ' + s); });
    });
    if (fails.length && typeof console !== 'undefined') console.error('[schem-lib self-test] FAILED:\n  ' + fails.join('\n  '));
})();
