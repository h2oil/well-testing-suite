// prism-build/49-calc-audit.js — release 5.0 lane L7 (Reports 2.0): the project journal WTS_audit (docs/V5-PLAN.md §3.7, §4.7;
// fixture tests/_v5-l7-shapes.js JOURNAL_FIELDS / SIGNOFF_FIELDS / L7-J-CHAIN).
//
// Data module (Round 9, no page). One append-only, chain-hashed journal on 'wts_audit_journal' (a wts_* key, so it travels in project
// files): entries {seq, at, kind, route, text, prev, hash} and, for kind 'signoff', sign {role, initials, fingerprint, note}.
// The chain follows the Build-up recipe (49-calc-buildup-store / -review): hash = hash16(prev + canon(entry without hash)) with every
// numeric leaf serialised exactly, so canon sorts the keys but rounds nothing; the first entry links to GENESIS. Limits ≤ 500 entries and
// ≤ 200 kB: the oldest entries fold into one summary {n, fromSeq, toSeq, from, to, counts, chainHash} that keeps their chain hash, so
// verify() still checks every kept entry against it.
//
// This is EDIT DETECTION only: anybody who can edit the project file can rebuild a consistent chain. It is never a tamper-proof record
// or an electronic-record / electronic-signature feature, and no wording here or in the page may say so.
// Privacy (owner decision O7): sign-off initials (≤ 8 characters) + role + time only; no names are asked for or stored by this module.
//
// API (all synchronous; results {ok, errors[], warnings[]}; nothing throws on user data):
//   WTS_audit.KINDS                    'save' | 'open' | 'report' | 'signoff' | 'import' | 'note' (5.0) + 'well' | 'batch' | 'estimate'
//                                      (5.5 lane L2, docs/V5X-PLAN.md C55-3: well-registry actions, Batch runs, recorded cost estimates);
//                                      any other kind is refused
//   WTS_audit.append(entry, opts?)     {ok, entry, journal} | {ok:false, code:'UNKNOWN_KIND'|'BAD_SIGNOFF'|'BAD_JOURNAL'|'STORAGE', errors}
//                                      opts.journal 'job' (default) | 'project' (5.5): both name the ONE job-level journal
//                                      'wts_audit_journal' (W0-C3 / R55-C1: the key is in 29-multiwell JOB_KEYS, so it is never parked
//                                      with a well; no second key is created); any other value → BAD_JOURNAL, nothing stored
//   WTS_audit.list(opts?)              entries (copies, oldest first; folded ones are in summary()); opts.kind (a kind or a list of kinds)
//                                      filters, opts.journal as in append ([] for an unknown journal)
//   WTS_audit.summary()                fold summary or null
//   WTS_audit.verify()                 {ok, brokenAt (seq of the first entry that does not verify) | null, n, folded, chainHash}
//   WTS_audit.chainHash()              hash of the last entry (or of the fold summary, or GENESIS)
//   WTS_audit.signoffs()               latest sign-off per role {prepared|checked|approved: {role, initials, at, fingerprint, note, seq}}
//   WTS_audit.viewHTML()               escaped table of the journal for the report dialog
// PRiSM_autoInterp.canon / hash16 are read at call time (53 loads before Round 9; a local fallback keeps the smoke stub working).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var KEY = 'wts_audit_journal';
    var GENESIS = '0000000000000000';
    var MAX_N = 500, MAX_BYTES = 200 * 1024, KEEP_MIN = 20;
    var KINDS = ['save', 'open', 'report', 'signoff', 'import', 'note', 'well', 'batch', 'estimate'];   // 5.5 L2 appends the last three
    var JOURNALS = { job: KEY, project: KEY };   // 5.5 W0-C3: one job-level journal for both names
    var ROLES = ['prepared', 'checked', 'approved'];

    function _own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function _ls() { try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; } }
    function _str(v, n) { return (typeof v === 'string' ? v : (v == null ? '' : String(v))).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n); }
    function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function _res(ok, extra) { var r = { ok: !!ok, errors: [], warnings: [] }; if (extra) for (var k in extra) if (_own(extra, k)) r[k] = extra[k]; return r; }

    function _sortedJSON(v) {
        if (Array.isArray(v)) return '[' + v.map(_sortedJSON).join(',') + ']';
        if (v !== null && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + _sortedJSON(v[k]); }).join(',') + '}';
        return JSON.stringify(v === undefined ? null : v);
    }
    function _canon(o) {
        var A = G.PRiSM_autoInterp;
        if (A && typeof A.canon === 'function') return A.canon(o, 'inputs');
        return _sortedJSON(o);
    }
    function _hash(s) {
        var A = G.PRiSM_autoInterp;
        if (A && typeof A.hash16 === 'function') return A.hash16(s);
        // FNV-1a fallback (same construction as 53's hash16; only used when 53 is missing)
        var h1 = 0x811c9dc5, h2 = 0x050c5d1f, str = String(s == null ? '' : s);
        for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 16777619) >>> 0; }
        return ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + h2.toString(16)).slice(-8);
    }
    function _exactLeaves(v) {
        if (typeof v === 'number') return 'n:' + String(v);
        if (Array.isArray(v)) return v.map(_exactLeaves);
        if (v !== null && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = _exactLeaves(v[k]); }); return o; }
        return v;
    }
    function entryHash(prev, e) {
        var c = {}, k;
        for (k in e) if (_own(e, k) && k !== 'hash') c[k] = e[k];
        return _hash(String(prev || '') + _canon(_exactLeaves(c)));
    }

    function _load() {
        var ls = _ls(), raw = null, o = null;
        try { raw = ls ? ls.getItem(KEY) : null; } catch (e) { raw = null; }
        if (raw == null || raw === '') return { log: { v: 1, entries: [], summary: null }, state: 'missing' };
        try { o = JSON.parse(raw); } catch (e) { o = null; }
        if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.entries)) return { log: { v: 1, entries: [], summary: null }, state: 'unreadable', raw: String(raw) };
        if (!_own(o, 'summary')) o.summary = null;
        return { log: o, state: 'ok' };
    }
    // Writes go through the host's quota-safe WTS_lsSet only (it evicts old report snapshots first and warns once when the device is
    // full); without it (smoke stub) nothing is stored and append() answers STORAGE.
    function _write(key, txt) {
        try { return typeof G.WTS_lsSet === 'function' ? !!G.WTS_lsSet(key, txt) : false; } catch (e) { return false; }
    }
    function _bytes(s) { var n = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c < 0xdc00) ? 2 : 3; } return n; }
    function _fold(a, keep) {
        var nFold = a.entries.length - keep;
        if (nFold <= 0) return a;
        var folded = a.entries.slice(0, nFold), s = a.summary || { n: 0, counts: {} }, counts = {}, k;
        for (k in (s.counts || {})) if (_own(s.counts, k)) counts[k] = s.counts[k];
        folded.forEach(function (e) { counts[e.kind] = (counts[e.kind] || 0) + 1; });
        a.summary = { n: (s.n || 0) + folded.length, fromSeq: s.fromSeq || folded[0].seq, toSeq: folded[folded.length - 1].seq,
            from: s.from || folded[0].at, to: folded[folded.length - 1].at, counts: counts, chainHash: folded[folded.length - 1].hash };
        a.entries = a.entries.slice(nFold);
        return a;
    }
    function _route(r) { r = (r == null) ? null : String(r); return (r && /^[a-z][a-z0-9_]{0,31}$/.test(r)) ? r : null; }
    function _iso(v) { var s = _str(v, 40); return /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(s) ? s : new Date().toISOString(); }

    // 5.5: opts.journal → the key ('job' default, 'project'); null for any other value
    function _journalKey(opts) {
        var j = (opts && typeof opts === 'object' && opts.journal != null) ? opts.journal : 'job';
        return (typeof j === 'string' && _own(JOURNALS, j)) ? JOURNALS[j] : null;
    }
    function append(entry, opts) {
        entry = (entry && typeof entry === 'object') ? entry : {};
        if (!_journalKey(opts)) return _res(false, { code: 'BAD_JOURNAL', errors: ["unknown journal (use 'job' or 'project')"] });
        var kind = String(entry.kind || '');
        if (KINDS.indexOf(kind) === -1) return _res(false, { code: 'UNKNOWN_KIND', errors: ['unknown journal kind: ' + _str(kind, 20)] });
        var sign = null;
        if (kind === 'signoff') {
            var s = (entry.sign && typeof entry.sign === 'object') ? entry.sign : entry;
            var role = String(s.role || ''), ini = _str(s.initials, 8);
            if (ROLES.indexOf(role) === -1 || !ini) return _res(false, { code: 'BAD_SIGNOFF', errors: ['a sign-off needs a role (prepared / checked / approved) and initials (≤ 8 characters)'] });
            sign = { role: role, initials: ini, fingerprint: _str(s.fingerprint, 64), note: _str(s.note, 200) };
        }
        var L = _load(), a = L.log, warnings = [];
        if (L.state === 'unreadable') {
            // keep the unreadable text aside, then start a new chain that records the loss
            var aside = KEY + '_corrupt_' + Date.now();
            if (!_write(aside, L.raw)) return _res(false, { code: 'STORAGE', errors: ['the journal could not be read and could not be kept aside'] });
            a = { v: 1, entries: [], summary: null, lost: { at: new Date().toISOString(), key: aside, chars: L.raw.length } };
            warnings.push({ code: 'JOURNAL_RESTARTED', msg: 'the previous journal text could not be read; it was kept under ' + aside });
        }
        var last = a.entries.length ? a.entries[a.entries.length - 1] : null;
        var prev = last ? last.hash : ((a.summary && a.summary.chainHash) || GENESIS);
        var seq = last ? (last.seq + 1) : ((a.summary && a.summary.toSeq) ? a.summary.toSeq + 1 : 1);
        var e = { seq: seq, at: _iso(entry.at), kind: kind, route: _route(entry.route), text: _str(entry.text, 200), prev: prev };
        if (sign) e.sign = sign;
        e.hash = entryHash(prev, e);
        a.entries.push(e);
        if (a.entries.length > MAX_N) _fold(a, MAX_N);
        var txt = JSON.stringify(a);
        while (_bytes(txt) > MAX_BYTES && a.entries.length > KEEP_MIN) { _fold(a, Math.max(KEEP_MIN, Math.floor(a.entries.length * 0.75))); txt = JSON.stringify(a); }
        if (!_write(KEY, txt)) return _res(false, { code: 'STORAGE', errors: ['device storage is full: the journal entry was not stored'] });
        try { if (typeof document !== 'undefined' && document.dispatchEvent && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('wts:audit-appended', { detail: { seq: e.seq, kind: kind } })); } catch (x) { /* ignore */ }
        var r = _res(true, { entry: JSON.parse(JSON.stringify(e)), journal: (opts && opts.journal === 'project') ? 'project' : 'job' }); r.warnings = warnings;
        return r;
    }
    function _verifyLog(a) {
        var prev = (a.summary && a.summary.chainHash) || GENESIS;
        for (var i = 0; i < a.entries.length; i++) {
            var e = a.entries[i];
            if (!e || typeof e !== 'object' || e.prev !== prev || entryHash(prev, e) !== e.hash) {
                return { ok: false, brokenAt: (e && typeof e.seq === 'number') ? e.seq : i + 1, n: a.entries.length, folded: a.summary ? a.summary.n : 0, chainHash: null };
            }
            prev = e.hash;
        }
        return { ok: true, brokenAt: null, n: a.entries.length, folded: a.summary ? a.summary.n : 0, chainHash: prev };
    }
    function verify() {
        var L = _load();
        if (L.state === 'unreadable') return { ok: false, brokenAt: null, n: 0, folded: 0, chainHash: null, unreadable: true };
        var v = _verifyLog(L.log);
        if (L.state === 'missing') v.empty = true;
        return v;
    }
    function chainHash() {
        var a = _load().log;
        if (a.entries.length) return a.entries[a.entries.length - 1].hash || GENESIS;
        return (a.summary && a.summary.chainHash) || GENESIS;
    }
    function list(opts) {
        if (!_journalKey(opts)) return [];
        var L = JSON.parse(JSON.stringify(_load().log.entries)), k = (opts && typeof opts === 'object') ? opts.kind : null;
        if (k == null) return L;
        var want = Array.isArray(k) ? k.map(String) : [String(k)];
        return L.filter(function (e) { return e && want.indexOf(e.kind) !== -1; });
    }
    function summary() { var s = _load().log.summary; return s ? JSON.parse(JSON.stringify(s)) : null; }
    function signoffs() {
        var out = {};
        _load().log.entries.forEach(function (e) {
            if (e && e.kind === 'signoff' && e.sign && ROLES.indexOf(e.sign.role) !== -1) {
                out[e.sign.role] = { role: e.sign.role, initials: e.sign.initials, at: e.at, fingerprint: e.sign.fingerprint || '', note: e.sign.note || '', seq: e.seq };
            }
        });
        return out;
    }
    function viewHTML() {
        var L = _load(), a = L.log, v = (L.state === 'unreadable') ? { ok: false, unreadable: true } : _verifyLog(a);
        var h = '<div class="wts-aj-state">' + (L.state === 'missing' ? 'No journal entries yet.' :
            v.unreadable ? '&#9888; The journal could not be read.' :
            v.ok ? '&#10003; Journal unchanged since it was written (' + a.entries.length + ' entr' + (a.entries.length === 1 ? 'y' : 'ies') + (a.summary ? ', ' + a.summary.n + ' older folded' : '') + ').'
                 : '&#9888; Journal changed after it was written: entry ' + _esc(v.brokenAt) + ' does not match its chain.') +
            ' <span class="muted">Edit detection only — anyone who can edit the project file can rebuild a consistent journal.</span></div>';
        if (!a.entries.length) return h;
        h += '<table class="wts-aj"><thead><tr><th>#</th><th>Time (UTC)</th><th>Kind</th><th>Page</th><th>Entry</th></tr></thead><tbody>' +
            a.entries.slice(-100).reverse().map(function (e) {
                var t = e.text || '';
                if (e.sign) t = e.sign.role + ' — ' + e.sign.initials + (e.sign.fingerprint ? ' — fingerprint ' + e.sign.fingerprint : '') + (e.sign.note ? ' — ' + e.sign.note : '') + (t ? ' — ' + t : '');
                return '<tr><td>' + _esc(e.seq) + '</td><td>' + _esc(String(e.at || '').replace('T', ' ').slice(0, 19)) + '</td><td>' + _esc(e.kind) + '</td><td>' + _esc(e.route || '') + '</td><td>' + _esc(t) + '</td></tr>';
            }).join('') + '</tbody></table>';
        return h;
    }

    G.WTS_audit = {
        VERSION: '1.1.0', KEY: KEY, JOURNALS: { job: KEY, project: KEY }, GENESIS: GENESIS, KINDS: KINDS.slice(), ROLES: ROLES.slice(), LIMITS: { entries: MAX_N, bytes: MAX_BYTES },
        append: append, list: list, summary: summary, verify: verify, chainHash: chainHash, signoffs: signoffs, viewHTML: viewHTML, entryHash: entryHash
    };
    if (Array.isArray(G.__V5_STUBS)) { var i = G.__V5_STUBS.indexOf('WTS_audit'); if (i !== -1) G.__V5_STUBS.splice(i, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var A = G.WTS_audit;
    if (!A || typeof A.entryHash !== 'function') return;
    var e = { seq: 1, at: '2026-01-01T00:00:00.000Z', kind: 'note', route: null, text: 'x', prev: A.GENESIS };
    var h = A.entryHash(e.prev, e);
    e.text = 'y';
    if (A.entryHash(e.prev, e) === h || h.length !== 16) { if (typeof console !== 'undefined') console.warn('[WTS_audit] self-test failed'); }
})();
