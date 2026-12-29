// 49-calc-help.js — Help page (route help), WTS_help API, search, renderer (docs/HELP-GUIDE-PLAN.md §2; docs/UI-PLAN.md section 6).
// Content: 48-calc-help-<group>.js factories in WTS_helpContent.factories, run by load() (shapes: tests/_help-model.js). A guide with
// `topics` (6.3) replaces the old guide of its route; its short rows are read by topicOf(). Images: WTS_helpManifest.files.
// The panel beside the page is 49-calc-help-dock.js: open() and openCurrent() go there, openPage() shows the Help page.
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : globalThis;
  var H = G.WTS_help = G.WTS_help || {};
  var C = G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
  if (!C.guides) C.guides = {};
  if (!C.factories) C.factories = [];
  var SITE = 'welltest.h2oil.co.uk', EMAIL = 'software@h2oil.co.uk';
  var ROUTE_RE = /^[a-z][a-z0-9_]{1,31}$/;
  var ALIAS = { dca: 'prism', pta: 'prism' }, NOROW = { releasenotes: 'Overview' };
  var LISTS = ['start', 'tasks', 'course', 'scenarios', 'faq'];
  var START = ['quick', 'screen', 'dashboard', 'units', 'wells', 'saving', 'reports', 'search', 'settings'];   // the order of Getting started; other chapters after them
  var SECTIONS = [['what', 'What it does'], ['when', 'When to use it'], ['steps', 'Step by step'], ['inputs', 'Inputs'],
    ['results', 'Results and verdicts'], ['example', 'Worked example'], ['tips', 'Tips and pitfalls'],
    ['refs', 'Standards and references'], ['related', 'Related modules']];
  var FIELD_NOTE = 'PRiSM works in oilfield units (psia, hours, STB/d or Mscf/d, md, ft, cp, 1/psi). ' +
    'The Metric setting does not convert PRiSM inputs or results — enter and read values in these units.';
  var METRIC_LINE = 'In Metric mode the page shows the same values converted; the calculation is the same.';
  var VCLS = { '✓': 'ok', '⚠': 'warn', '✗': 'bad' };
  // Courses: [course key, view kind, title, short label]; an exercise names its course (none = the simulator course).
  var COURSES = [['sim', 'course', 'Well Test Simulator course', 'Simulator course'], ['wellperf', 'wpcourse', 'Well performance course', 'Well performance course']];
  function cDef(k) { return COURSES.filter(c => c[0] === k || c[1] === k)[0] || COURSES[0]; }
  function exList(k) { var c = cDef(k)[0]; return arr(C.course).filter(x => (x.course || 'sim') === c); }
  function exKind(id) { var x = arr(C.course).filter(e => e.id === id)[0]; return cDef(x && x.course || 'sim')[1]; }
  H.COURSES = COURSES; H.exercises = exList; H.exerciseKind = exKind;
  H.SECTIONS = SECTIONS;
  // The parts of a topic, in this order in the panel, on the Help page and on paper; a part without text is left out.
  var TSEC = H.TSEC = [['quick', 'Quick start'], ['fields', 'Fields'], ['marks', 'Results and marks'], ['method', 'Method'], ['limits', 'Limits'], ['example', 'Example'], ['problems', 'Problems']];
  // Short rows: input 'label~id~kind~default~text' (kind = a letter of KINDS_U: the unit of the default), output 'label~text',
  // verdict 'mark~words on the page~what to do', problem 'question~answer'.
  var KINDS_U = H.TOPIC_UNITS = { p: 'pressureG', P: 'pressure', A: 'pressureA', b: 'pressureBase', d: 'pressureSmall60', t: 'temperature', L: 'lengthSmall', l: 'length', q: 'gasRateSmall', Q: 'liquidRate',
    v: 'volume', r: 'volumeReading', '%': 'percent', s: 'sg', a: 'api', g: 'gor', n: 'count', x: 'dimensionless', u: 'viscosity', m: 'timeMin', w: 'liquidRateSmall', D: 'densityLiquid', S: 'tripSpeed', c: 'lengthCm' };
  function topicOf(t) {
    var sp = (l, f) => arr(l).map(x => typeof x === 'string' ? f(x.split('~')) : x);
    t.inputs = sp(t.inputs, a => { var c = KINDS_U[a[2]], o = { label: a[0], id: a[1] }; if (!a[1]) delete o.id; if (c) o.cat = c; if (a[3]) o.def = c && /^[-+]?[.\d]/.test(a[3]) ? '{{' + a[3] + '|' + c + '}}' : a[3]; if (a[4]) o.text = a[4]; return o; });
    t.outputs = sp(t.outputs, a => { return { label: a[0], text: a[1] || '' }; });
    t.verdicts = sp(t.verdicts, a => { return { mark: a[0], match: a[1], text: a[2] || '' }; });
    t.problems = sp(t.problems, a => { return { q: a[0], a: a[1] || '' }; });
    ['quick', 'method', 'limits', 'alias', 'related', 'keywords'].forEach(k => { t[k] = arr(t[k]); });
    return t;
  }
  // The same topic in the form of a part of an old guide: search, the standards index and the checks read this one.
  function topicPart(t) { return { id: t.id, title: t.title, keywords: t.keywords, steps: t.quick, inputs: t.inputs, outputs: t.outputs, verdicts: t.verdicts, what: t.method.concat(t.limits), example: t.example, tips: t.problems.map(p => p.q + ': ' + p.a) }; }
  H.topicPart = topicPart;
  function partsOf(g) { return g ? (g.topics ? g.topics.map(topicPart) : arr(g.parts)) : []; }
  H.loadErrors = H.loadErrors || [];

  function _doc() { return typeof document !== 'undefined' ? document : null; }
  function byId(id) { var d = _doc(); return d && d.getElementById ? d.getElementById(id) : null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function arr(v) { return Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]); }
  function pref(k, v) {
    try {
      if (v === undefined) return G.localStorage ? G.localStorage.getItem(k) : null;
      (G.WTS_lsSet || function(a,b) { G.localStorage.setItem(a, b); })(k, v, {raw:1}); //ls-raw: fallback
    } catch (e) { /* storage blocked */ }
    return null;
  }

  function load(force) {
    if (C._loaded && !force) return C;
    if (force) {
      C.guides = {}; LISTS.forEach(k => { C[k] = []; }); C.glossary = {};
      C.factories.forEach(f => { if (f) f._done = false; });
      H.loadErrors.length = 0;
    }
    LISTS.forEach(k => { if (!Array.isArray(C[k])) C[k] = []; });
    if (!C.glossary || typeof C.glossary !== 'object') C.glossary = {};
    C.factories.forEach((f, i) => {
      if (!f || typeof f.build !== 'function') { H.loadErrors.push('factory ' + i + ' has no build()'); return; }
      if (f._done) return;
      f._done = true;
      var out;
      try { out = f.build() || {}; } catch (e) { H.loadErrors.push((f.group || 'factory ' + i) + ': build() threw: ' + e.message); return; }
      var g = out.guides || {};
      Object.keys(g).forEach(r => {
        if (!g[r] || typeof g[r] !== 'object') { H.loadErrors.push(f.group + ': guide "' + r + '" is not an object'); return; }
        var o = C.guides[r], t = o && o.topics, n = g[r].topics;
        if (o && !t === !n) H.loadErrors.push('duplicate guide "' + r + '" (' + o._group + ', ' + f.group + ')');
        if (o && (t || !n)) return;
        if (n) g[r].topics = n.map(topicOf);
        try { Object.defineProperty(g[r], '_group', { value: f.group, enumerable: false, configurable: true }); } catch (e) { /* frozen */ }
        C.guides[r] = g[r];
      });
      LISTS.forEach(k => { arr(out[k]).forEach(x => {
        x._group = f.group; if (k === 'start' && x.quick) topicOf(x);
        if (k === 'start' && C[k].some(y => y.id === x.id)) H.loadErrors.push('duplicate chapter "' + x.id + '" (' + f.group + ')');
        C[k].push(x);
      }); });
      if (out.start) { var oi = x => START.indexOf(x.id); C.start.sort((a, b) => (oi(a) < 0 ? 99 : oi(a)) - (oi(b) < 0 ? 99 : oi(b))); }
      var gl = out.glossary || {};
      Object.keys(gl).forEach(k => {
        if (C.glossary[k]) H.loadErrors.push('duplicate glossary term "' + k + '"'); else C.glossary[k] = gl[k];
      });
    });
    C._loaded = true;
    _index = null;
    return C;
  }
  function norm(r) { r = String(r || ''); return ALIAS[r] || r; }
  function hasGuide(r) {
    r = norm(r);
    if (C.guides[r]) return true;
    if (C._loaded) return false;
    var open = false, hit = C.factories.some(f => {
      if (!f) return false;
      if (!Array.isArray(f.routes)) { open = true; return false; }
      return f.routes.indexOf(r) !== -1;
    });
    if (!hit && open) { load(); return !!C.guides[r]; }
    return hit;
  }
  function hasStart() { return !!(C.start && C.start.length) || C.factories.some(f => f && f.group === 'start'); }
  function registry(r) { var R = G.WTS_calcRegistry; return R && R[r] ? R[r] : null; }
  function titleOf(r) {
    var g = C.guides[r], e = registry(r);
    if (g && g.title) return g.title;
    if (e && e.title) return e.title;
    var d = _doc(), b = d && d.querySelector ? d.querySelector('#sidebar .nav-btn[data-p="' + r + '"] span:last-child') : null;
    return b ? txt(b) : r;
  }
  function sidebarGroups() {
    var d = _doc(), out = [], seen = {};
    var groups = d && d.querySelectorAll ? Array.from(d.querySelectorAll('#sidebar .nav-group')) : [];
    groups.forEach(g => {
      var l = g.querySelector('.nav-group-label'), routes = [];
      Array.from(g.querySelectorAll('.nav-btn[data-p]')).forEach(b => {
        var r = norm(b.getAttribute('data-p'));
        if (!seen[r]) { seen[r] = 1; routes.push(r); }
      });
      out.push({ label: txt(l), routes: routes });
    });
    Object.keys(NOROW).forEach(r => { var g = out.filter(x => x.label === NOROW[r])[0]; if (g && !seen[r]) { seen[r] = 1; g.routes.push(r); } });
    var rest = Object.keys(C.guides).filter(r => !seen[r]);
    if (rest.length) out.push({ label: 'Other', routes: rest });
    return out;
  }

  function sysNow() { var U = G.WTS_units; return U && U.getSystem ? U.getSystem() : 'imperial'; }
  function dec(s) { var A = G.WTS_a11y; return (A && A.decimalComma && A.decimalComma()) ? String(s).replace(/\./g, ',') : String(s); }
  function numTxt(v, dp, metric) {
    if (!isFinite(v)) return '—';
    if (dp != null) return dec(v.toFixed(dp));
    if (!metric) return dec(String(v));
    var a = Math.abs(v);
    return dec(v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''));
  }
  function fmtU(v, cat, dp, mode) {
    var U = G.WTS_units, K = U && U.CATEGORIES && U.CATEGORIES[cat];
    var imp = numTxt(v, dp, false) + (K && K.imperial.label ? ' ' + K.imperial.label : '');
    if (!K || mode === 'imperial' || (mode !== 'both' && sysNow() !== 'metric')) return imp;
    var m = typeof U.convertCategory === 'function' ? U.convertCategory(v, cat, 'imperial', 'metric') : v;
    var met = numTxt(m, dp, true) + (K.metric.label ? ' ' + K.metric.label : '');
    if (mode === 'both') return imp === met ? imp : imp + ' (' + met + ')';
    return met;
  }
  H.fmtU = fmtU;
  function token(b, o) {
    var p = b.split('|');
    if (p[0] === 'site') return SITE;
    if (p[0] === 'email') return EMAIL;
    var v = parseFloat(p[0]);
    // {{v|cat|dp|imp}}: a field the page leaves in field units (an untagged input such as Surge Tank Pressure) stays imperial
    return esc(fmtU(v, p[1], p[2] != null && p[2] !== '' ? +p[2] : null, o.field || p[3] === 'imp' ? 'imperial' : o.units));
  }
  function lk(go, lab, cur, sec) { return '<button type="button" class="help-a" data-help-go="' + esc(go) + '"' + (sec ? ' data-help-sec="' + esc(sec) + '"' : '') + (cur ? ' aria-current="true"' : '') + '>' + lab + '</button>'; }
  // 'choke', 'task#daily', 'start#units', a topic 'prism:models'
  function linkHTML(target, label, o) {
    var t = String(target).split(/[#:]/), r = t[0], sec = t[1] || '', lab = label;
    if (!lab) {
      var g = C.guides[norm(r)], en = sec && (g ? topicOfKey(g, sec) || arr(g.parts).filter(x => x.id === sec)[0] : arr(C[r === 'task' ? 'tasks' : r]).filter(x => x.id === (r === 'start' ? startId(sec) : sec))[0]);
      lab = r === 'glossary' && sec && C.glossary[sec] ? esc(C.glossary[sec].term || sec) : en ? md(en.title, o) : esc(sec && !g ? sec : LT[r] || titleOf(norm(r)));
    }
    return lk(r, lab, 0, sec);
  }
  function md(s, o, para) {
    o = o || {};
    var t = esc(s);
    t = t.replace(/\{\{([^{}]+)\}\}/g, (_, b) => token(b, o));
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => linkHTML(a, b, o));
    t = t.replace(/[①-⑨]/g, c => { var n = c.charCodeAt(0) - 0x245F; return '<span class="help-co" aria-label="call-out ' + n + '">' + n + '</span>'; });
    return t.split(/\n\s*\n/).join(para ? '</p><p>' : '<br><br>');
  }
  function paras(list, o) { return arr(list).map(p => '<p>' + md(p, o, 1) + '</p>').join(''); }
  function ul(list, o, cls) {
    list = arr(list);
    return list.length ? '<ul' + (cls ? ' class="' + cls + '"' : '') + '>' + list.map(x => li(md(x, o))).join('') + '</ul>' : '';
  }
  function nw(h) { return String(h).split(/(<[^>]*>)/).map(x => x.charAt(0) === '<' ? x : x.replace(/\b([A-Z]{1,5}-\d{2,4}[A-Z]?(?: (?:in|out))?)/g, '<span class="help-nw">$1</span>')).join(''); }
  function table(head, rows, o) {
    return '<div class="help-tbl"><table><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + nw(md(c, o)) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }
  // Blocks: string | {h} | {list, ordered} | {table:{head, rows}} | {details:{summary, body}} | {shot: id}
  // prefix: the course exercise or scenario id. help-shots.js saves those shots as <folder>/<slug(prefix)>-<shot id>-d.webp.
  function shotSlug(x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  H.shotSlug = shotSlug;
  function renderBlocks(blocks, o, shots, folder, prefix) {
    return arr(blocks).map(b => {
      if (typeof b === 'string') return '<p>' + md(b, o, 1) + '</p>';
      if (!b || typeof b !== 'object') return '';
      if (b.h) return '<h4>' + md(b.h, o) + '</h4>';
      if (b.list) return b.ordered ? '<ol>' + arr(b.list).map(x => li(md(x, o))).join('') + '</ol>' : ul(b.list, o);
      if (b.table) return table(arr(b.table.head), arr(b.table.rows), o);
      if (b.details) return '<details class="help-det"><summary>' + md(b.details.summary, o) + '</summary>' + renderBlocks(b.details.body, o, shots, folder, prefix) + '</details>';
      if (b.shot) {
        var s = arr(shots).filter(x => x.id === b.shot)[0];
        if (s && prefix) s = Object.assign({}, s, { id: shotSlug(prefix) + '-' + s.id });
        return s ? shotHTML(folder, s, o) : '';
      }
      return '';
    }).join('');
  }

  function manifest() { var M = G.WTS_helpManifest; return (M && M.files) || {}; }
  function shotHTML(folder, s, o) {
    var M = manifest(), fd = folder + '/' + s.id + '-d.webp', fp = folder + '/' + s.id + '-p.webp';
    var d = M[fd], p = M[fp], cap = md(s.caption, o), alt = esc(s.alt);
    if (o.images === false) return '';
    var fig = '<figure class="help-fig" data-help-shot="' + esc(folder + '/' + s.id) + '">';
    if (!d && !p) return fig + missingBox(alt) + '<figcaption>' + cap + '</figcaption></figure>';
    var base = o.imgBase == null ? 'help/img/' : o.imgBase;
    var src = (f, e) => (o.dataUris && o.dataUris[f]) || (base + f + '?v=' + esc(e.h8 || ''));
    var main = d || p, mf = d ? fd : fp;
    return fig + '<picture>' + (d && p ? '<source media="(max-width: 600px)" srcset="' + src(fp, p) + '" width="' + (+p.w || 0) + '" height="' + (+p.h || 0) + '">' : '') +
      '<img class="help-img" tabindex="0" role="button" src="' + src(mf, main) + '" width="' + (+main.w || 0) + '" height="' + (+main.h || 0) + '" alt="' + alt +
      '" loading="lazy" decoding="async"></picture>' +
      (!p && arr(s.callouts).length ? '<span class="help-enlarge">Select to enlarge</span>' : '') + '<figcaption>' + cap + '</figcaption></figure>';
  }
  function missingBox(alt) { return '<div class="help-shot-missing" role="img" aria-label="' + alt + '"><b>Screenshot:</b> <span>' + alt + '</span></div>'; }

  function vmark(m) { return '<span class="help-v help-v-' + (VCLS[m] || 'ok') + '">' + esc(m) + '</span>'; }
  function guideBody(r, g, o, hl, idp) {
    var h = '', used = {}, folder = r, shots = arr(g.shots);
    var sec = (id, n, body) => {
      if (!body) return '';
      var t = SECTIONS[n][1];
      return '<section class="help-sec" id="' + idp + '-' + id + '"><h' + hl + '>' + (o.print ? '' : (n + 1) + ' ') + esc(t) + '</h' + hl + '>' + body + '</section>';
    };
    if (g.purpose) h += '<p class="help-purpose">' + md(g.purpose, o) + '</p>';
    h += sec('what', 0, paras(g.what, o));
    h += sec('when', 1, ul(g.when, o));
    var st = arr(g.steps);
    if (st.length) {
      var b = '<ol class="help-steps">' + st.map(s => {
        var x = '<li>' + md(typeof s === 'string' ? s : s.t, o);
        if (s && s.shot && !used[s.shot]) {
          var sh = shots.filter(z => z.id === s.shot)[0];
          if (sh) { used[s.shot] = 1; x += shotHTML(folder, sh, o); }
        }
        return x + '</li>';
      }).join('') + '</ol>';
      arr(g.parts).forEach(p => arr(p && p.steps).forEach(z => { if (z && z.shot) used[z.shot] = 1; }));
      if (!g._part) b += shots.filter(z => !used[z.id] && !z.hidden).map(z => shotHTML(folder, z, o)).join('');
      h += sec('steps', 2, b);
    }
    var ins = arr(g.inputs);
    if (ins.length) h += sec('inputs', 3, table(['Input', 'Default', 'What to enter'], ins.map(i => [i.label, i.def || '', i.text || '']), o));
    var res = '';
    if (arr(g.outputs).length) res += table(['Result', 'Meaning'], arr(g.outputs).map(x => [x.label, x.text || '']), o);
    if (arr(g.verdicts).length) res += '<ul class="help-verdicts">' + arr(g.verdicts).map(v => '<li>' + vmark(v.mark) + ' ' + md(v.text, o) + '</li>').join('') + '</ul>';
    h += sec('results', 4, res);
    var ex = g.example;
    if (ex && (ex.title || arr(ex.setup).length)) {
      var eb = (ex.title ? '<p><b>' + md(ex.title, o) + '</b></p>' : '') + ul(ex.setup, o) + (arr(ex.result).length ? '<p>Result:</p>' + ul(ex.result, o) : '');
      if (g.units === 'dual' || !g.units) eb += '<p class="help-note">' + esc(METRIC_LINE) + '</p>';
      h += sec('example', 5, eb);
    }
    var tp = (arr(g.tips).length ? '<p><b>Tips</b></p>' + ul(g.tips, o) : '') + (arr(g.pitfalls).length ? '<p><b>Pitfalls</b></p>' + ul(g.pitfalls, o) : '');
    h += sec('tips', 6, tp);
    var refs = arr(g.refs).map(x => md(x.std, o) + (x.note ? ' — ' + md(x.note, o) : ''));
    h += sec('refs', 7, refs.length ? '<ul>' + refs.map(x => '<li>' + x + '</li>').join('') + '</ul>' : (g.noRefs ? '<p>' + md(g.noRefs, o) + '</p>' : ''));
    var rel = arr(g.related).map(x => linkHTML(x, '', o));
    h += sec('related', 8, rel.length ? '<p class="help-rel">' + rel.join(' · ') + '</p>' : '');
    return h;
  }
  // ── topics (6.3): the sections of one topic as [{id, t, h}]; dock = the panel beside the page (names of fields are buttons there) ──
  function rows(list, o, cls) { return '<dl class="help-f' + (cls ? ' ' + cls : '') + '">' + list.join('') + '</dl>'; }
  function fieldRow(i, o) {
    var lab = md(i.label, o), d = i.def ? ' <small>' + md(i.def, o) + '</small>' : '';
    return '<div' + (i.id ? ' data-help-f="' + esc(i.id) + '"' : '') + '><dt>' + (o.dock && i.id ? '<button type="button" class="help-fb" data-help-field="' + esc(i.id) + '">' + lab + '</button>' : lab) + d + '</dt>' + (i.text ? '<dd>' + md(i.text, o) + '</dd>' : '') + '</div>';
  }
  function markRow(v, o) { return '<div><dt>' + vmark(v.mark) + (v.match ? ' “' + md(String(v.match).trim(), o) + '”' : '') + '</dt><dd>' + md(v.text, o) + '</dd></div>'; }
  function outRow(x, o) { return '<div><dt>' + md(x.label, o) + '</dt>' + (x.text ? '<dd>' + md(x.text, o) + '</dd>' : '') + '</div>'; }
  function refsHTML(l, o) { return arr(l).length ? '<p class="help-note">' + arr(l).map(x => md(x.std, o) + (x.note ? ' (' + md(x.note, o) + ')' : '')).join('; ') + '.</p>' : ''; }
  // n7: why an example of these pages has no button (the others start with an example of the page itself)
  var BY_HAND = { integrity: 'Type it: this example needs the well model of Nodal Analysis.', testlog: 'Type it: this example needs rows of the sheet, not only fields.', wellkill: 'Type it: this example starts from the values of the page.', gensz: 'Type it: this example needs rows in the list of motors.', welldyn: 'Do it by hand: this example needs the well model of Nodal Analysis.', wellos: 'Do it by hand: this example needs live readings.', modbus: 'Do it by hand: this example needs a device.' };
  function topicSecs(t, g, o, route) {
    g = g || {}; var out = [], add = (id, h) => { if (h) out.push({ id: id, t: t.names && t.names[id] || TSEC.filter(x => x[0] === id)[0][1], h: h }); }, ex = t.example;
    add('quick', t.quick.length ? '<ol class="help-steps">' + t.quick.map(x => li(md(x, o))).join('') + '</ol>' + (o.dock ? '' : arr(t.shots).map(z => typeof z === 'object' ? z : arr(g.shots).filter(s => s.id === z)[0]).filter(Boolean).map(s => shotHTML(route || 'start', s, o)).join('')) : '');
    add('fields', t.inputs.length ? rows(t.inputs.map(i => fieldRow(i, o)), o) : '');
    add('marks', (t.outputs.length ? rows(t.outputs.map(x => outRow(x, o)), o) : '') + (t.verdicts.length ? rows(t.verdicts.map(v => markRow(v, o)), o, 'help-verdicts') : ''));
    add('method', t.method.length || (t === arr(g.topics)[0] && arr(g.refs).length) ? paras(t.method, o) + (t === arr(g.topics)[0] ? refsHTML(g.refs, o) : '') : '');
    add('limits', ul(t.limits, o) + (o.dock && g.units === 'field' ? '<p class="help-note">' + md(g.notice || FIELD_NOTE, o) + '</p>' : ''));
    if (ex && (ex.title || arr(ex.setup).length)) {
      add('example', (ex.title ? '<p><b>' + md(ex.title, o) + '</b></p>' : '') + ul(ex.setup, o) + (arr(ex.result).length ? '<p>Result:</p>' + ul(ex.result, o) : '') +
        (o.dock && ex.set && Object.keys(ex.set).length ? '<p><button type="button" class="wts-b" data-help-ex="1">Load this example</button></p>' : o.dock && BY_HAND[route] ? '<p class="help-note">' + esc(BY_HAND[route]) + '</p>' : '') + (g.units === 'dual' ? '<p class="help-note">' + esc(METRIC_LINE) + '</p>' : ''));
    }
    add('problems', t.problems.length ? rows(t.problems.map(p => '<div><dt>' + md(p.q, o) + '</dt><dd>' + md(p.a, o) + '</dd></div>'), o) : '');
    return out;
  }
  function relHTML(l, o) { l = arr(l).map(x => linkHTML(x, '', o)).filter((x, i, a) => a.indexOf(x) === i); return l.length ? '<p class="help-rel">See also: ' + l.join(' · ') + '</p>' : ''; }
  function topicHTML(t, g, o, hl, idp, route) {
    return topicSecs(t, g, o, route).map(s => '<section class="help-sec" id="' + idp + '-' + s.id + '"><h' + hl + '>' + esc(s.t) + '</h' + hl + '>' + s.h + '</section>').join('') + relHTML(t.related, o);
  }
  function topicOfKey(g, id) { return g && g.topics && (g.topics.filter(t => t.id === id)[0] || g.topics.filter(t => t.alias.indexOf(id) !== -1)[0]) || null; }
  H.topicSecs = topicSecs; H.topicOfKey = topicOfKey; H.relHTML = relHTML; H.fieldRow = fieldRow; H.markRow = markRow; H.outRow = outRow; H.refsHTML = refsHTML; H.paras = paras; H.ul = ul; H.rows = rows; H.linkHTML = linkHTML;
  function renderGuide(route, opts) {
    load();
    var r = norm(route), g = C.guides[r];
    var o = Object.assign({ units: 'current' }, opts || {});
    if (!g) return '';
    o.field = g.units === 'field';
    var idp = 'help-' + r, hl = o.headings || 3, title = titleOf(r);
    var h = '<article class="help-guide" data-help-route="' + esc(r) + '"><h' + (hl - 1) + ' class="help-h" id="' + idp + '-top" tabindex="-1">' + esc(title) + '</h' + (hl - 1) + '>';
    if (!o.print) {
      var grp = (sidebarGroups().filter(x => x.routes.indexOf(r) !== -1)[0] || {}).label || '';
      h += '<p class="help-meta">' + (grp ? esc(grp) + ' · ' : '') + (r === 'help' ? '' : '<button type="button" class="help-a" data-help-open="' + esc(r) + '">Open this page →</button>') + '</p>';
    }
    if (o.field) h += '<p class="help-note" role="note">' + md(g.notice || FIELD_NOTE, o) + '</p>';
    if (g.topics) {
      if (g.purpose) h += '<p class="help-purpose">' + md(g.purpose, o) + '</p>';
      g.topics.forEach((t, i) => {
        if (!t.shots && !i) t = Object.assign(t, { shots: arr(g.shots).filter(s => !s.hidden).map(s => s.id) });
        h += '<section class="help-part" id="' + idp + '-' + esc(t.id) + '">' + (g.topics.length > 1 ? '<h' + hl + '>' + md(t.title, o) + '</h' + hl + '>' : '') + topicHTML(t, g, o, g.topics.length > 1 ? hl + 1 : hl, idp + (g.topics.length > 1 ? '-' + esc(t.id) : ''), r) + '</section>';
      });
      h += relHTML(g.related, o);
    } else h += guideBody(r, g, o, hl, idp);
    arr(g.parts).forEach(p => {
      if (!p || !p.id) return;
      h += '<section class="help-part" id="' + idp + '-' + esc(p.id) + '"><h' + hl + '>' + md(p.title || p.id, o) + '</h' + hl + '>' +
        guideBody(r, Object.assign({ units: g.units, shots: g.shots, _part: 1 }, p), o, hl + 1, idp + '-' + esc(p.id)) + '</section>';
    });
    if (g.reviewed) h += '<p class="help-rev">Reviewed for ' + esc(g.reviewed) + '</p>';
    return h + '</article>';
  }

  var SYN = [['burner', 'flare'], ['bean', 'choke'], ['gauge tank', 'tank'], ['cushion', 'clean-up', 'cleanup', 'unload'],
    ['sithp', 'shut-in pressure'], ['bs&w', 'water cut'], ['psv', 'relief', 'safety valve'], ['gor', 'gas-oil ratio', 'gas oil ratio'],
    ['aof', 'absolute open flow'], ['ipr', 'inflow performance'], ['dp', 'differential'], ['h2s', 'sour'], ['mmscfd', 'gas rate'],
    ['esd', 'emergency shutdown', 'shutdown'], ['bottoms up', 'bottoms-up', 'lag time']];
  var PRESS = ['production pressure', 'fwhp', 'fthp', 'flowing pressure', 'tubing pressure', 'line pressure', 'export pressure', 'back pressure'];
  var _index = null;
  function low(s) { return String(s == null ? '' : s).toLowerCase(); }
  function plain(s) {
    return String(s == null ? '' : s).replace(/\{\{([^|}]+)\|[^}]*\}\}/g, '$1').replace(/\[\[[^\]|]*\|([^\]]+)\]\]/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
  }
  function blocksText(b) {
    return arr(b).map(x => {
      if (typeof x === 'string') return x;
      if (!x) return '';
      if (x.h) return x.h;
      if (x.list) return arr(x.list).join(' ');
      if (x.table) return arr(x.table.head).concat([].concat.apply([], arr(x.table.rows))).join(' ');
      if (x.details) return x.details.summary + ' ' + blocksText(x.details.body);
      return '';
    }).join(' ');
  }
  function J(a, k) { return arr(a).map(x => typeof x === 'string' ? x : (x && x[k]) || '').filter(Boolean).join(', ').replace(/([.!?]),/g, '$1'); }
  // Entries: { kind, id, route, sec, title, module, f: [{ w, t, l, sec }] }
  function buildIndex() {
    load();
    var out = [], seen = {};
    var add = (kind, id, title, mod, f, route, sec) => {
      out.push({ kind: kind, id: id, route: route, sec: sec || '', title: title, module: mod, order: out.length,
        f: f.map(a => { var t = plain(String(a[1] == null ? '' : a[1]).replace(/\{\{([^{}]+)\}\}/g, (_, b) => token(b, { units: 'current' }).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '))); return { w: a[0], t: t, l: low(t), sec: a[2] }; }).filter(x => x.t) });
    };
    arr(C.tasks).forEach(t => { add('task', t.id, t.title, 'How do I…', [['task', t.title], ['body', t.purpose + ' ' + J(t.steps, 't') + ' ' + J(t.steps, 'carry')]]); });
    guideGroups().forEach(gr => {
      gr.routes.forEach(r => {
        var g = C.guides[r], t = titleOf(r);
        if (seen[r]) return;
        seen[r] = 1;
        (g.topics && g.topics.length === 1 ? [Object.assign(topicPart(g.topics[0]), { purpose: g.purpose, keywords: arr(g.keywords).concat(g.topics[0].keywords), refs: g.refs })] : [g].concat(partsOf(g))).forEach((x, i) => {
          if (!x || (i && !x.id)) return;
          add('guide', r, i ? t + ' — ' + plain(x.title || x.id) : t, gr.label, [['title', i ? x.title || x.id : t], ['kw', J(x.keywords)],
            ['body', (x.purpose || '') + ' ' + J(x.what), 'what'], ['body', J(x.when), 'when'], ['body', J(x.steps, 't'), 'steps'], ['label', J(x.inputs, 'label'), 'inputs'],
            ['body', J(x.inputs, 'text'), 'inputs'], ['label', J(x.outputs, 'label'), 'results'], ['body', J(x.verdicts, 'text'), 'results'], ['label', J(x.verdicts, 'match'), 'results'], ['std', J(x.refs, 'std'), 'refs'],
            ['body', J(arr(x.tips).concat(arr(x.pitfalls))), 'tips']], r, i ? x.id : '');
        });
      });
    });
    arr(C.start).forEach(s => { var p = s.quick ? topicPart(s) : null; add('start', s.id, s.title, 'Getting started', [['title', s.title], ['kw', J(s.keywords)]].concat(p ? [['body', s.quick.join(' ')], ['label', J(p.inputs, 'label') + ' ' + J(p.outputs, 'label')], ['body', J(p.inputs, 'text') + ' ' + J(p.outputs, 'text') + ' ' + p.what.join(' ') + ' ' + p.tips.join(' ')]] : [['body', blocksText(s.body)]])); });
    var SF = (G.WTS_sim && G.WTS_sim.features) || {};   // the variant shown (afterSim once the feature is in) is the one indexed
    arr(C.scenarios).forEach(s => { add('scenario', s.id, s.id + ' ' + s.title, 'Field scenarios', [['title', s.title], ['kw', J(s.keywords)], ['body', blocksText([].concat(arr(s.intro), arr(s.blocks), arr(s.feature && SF[s.feature] && s.afterSim ? s.afterSim : s.today)))]]); });
    arr(C.course).forEach(x => { add('course', x.id, x.title, cDef(x.course || 'sim')[3], [['title', x.title], ['kw', J(x.keywords)], ['body', [x.goal].concat(arr(x.setup), arr(x.steps), arr(x.observe), arr(x.questions)).join(' ')]]); });
    arr(C.faq).forEach(x => { add('faq', x.id, x.q, 'FAQ', [['title', x.q], ['body', blocksText(x.a)]]); });
    Object.keys(C.glossary || {}).forEach(k => { var e = C.glossary[k] || {}; add('glossary', k, e.term || k, 'Glossary', [['title', e.term || k], ['kw', J(e.variants)], ['body', e.def]]); });
    return out;
  }
  // §2.4 weights: phrase / synonym in full, else words (title pro rata; others 60 % all, 30 % pro rata),
  // +2 with every word; under 5 characters whole words only.
  var W = { task: 8, title: 6, kw: 5, label: 3, std: 3, body: 1 }, STOP = ' the and for how what with from to of in on an is do my i a me we can does where when ', _re = {};
  function has(l, t) {
    if (t.length >= 5) return l.indexOf(t) !== -1;
    var re = _re[t] || (_re[t] = new RegExp('(^|[^a-z0-9])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)'));
    return re.test(l);
  }
  function terms(ql) {
    var t = [ql];
    SYN.forEach(grp => { if (grp.some(s => has(ql, s))) grp.forEach(s => { if (t.indexOf(s) === -1) t.push(s); }); });
    return t;
  }
  // first: the hits of this page stand before all others (n9, the panel beside the page)
  function search(q, first) {
    var ql = low(q).replace(/\s+/g, ' ').trim();
    if (!ql) return [];
    if (!_index) _index = buildIndex();
    var core = ql.split(' ').filter(w => STOP.indexOf(' ' + w + ' ') === -1).join(' ');      // "how do I save" is a question about "save"
    var tm = terms(ql).concat(core && core !== ql ? terms(core) : []), words = ql.split(' ').filter(w => w.length > 1 && STOP.indexOf(' ' + w + ' ') === -1), nw = words.length > 1 ? words.length : 0;
    var press = PRESS.some(s => has(ql, s));
    var hits = [];
    _index.forEach(e => {
      var sc = 0, at = null, best = 0, cls = {}, seen = {}, atT = null, bestT = 0;
      if (low(plain(e.title)) === ql) sc += 10;
      e.f.forEach(f => {
        var w = W[f.w] || 0, n = 0, v;
        if (tm.some(t => has(f.l, t))) v = w + 0.01;
        else {
          if (nw) words.forEach(x => { if (has(f.l, x)) { n++; seen[x] = 1; } });
          v = !n ? 0 : f.w === 'title' || f.w === 'task' ? w * n / nw : w * (n === nw ? 0.6 : 0.3 * n / nw);
        }
        if (v > (cls[f.w] || 0)) cls[f.w] = v;
        if (v > best) { best = v; at = f; }
        if (f.w !== 'kw' && v > bestT) { bestT = v; atT = f; }
      });
      Object.keys(cls).forEach(k => { sc += cls[k]; });
      if (nw && Object.keys(seen).length === nw) sc += 2;
      if (press && ((e.kind === 'scenario' && /^FS-[12]$/.test(e.id)) || (e.kind === 'guide' && e.route === 'wts' && e.sec === 'strip'))) { sc += e.kind === 'scenario' ? 8 : 5; }
      if (sc > 0) hits.push({ e: e, sc: Math.round(sc * 100) / 100, at: atT || at });
    });
    var here = h => first && h.e.route === first ? 1 : 0;
    hits.sort((a, b) => here(b) - here(a) || b.sc - a.sc || a.e.order - b.e.order);
    return hits.slice(0, 20).map(h => {
      var e = h.e, f = h.at || e.f[0] || { t: '' }, s = f.sec || '';
      return { kind: e.kind, id: e.id, route: e.route || null, sec: e.sec && s ? e.sec + '-' + s : s || e.sec || '', title: e.title, module: e.module,
        secName: s ? (SECTIONS.filter(x => x[0] === s)[0] || [0, ''])[1] : '', snippet: snippet(f.t, tm.concat(words)), score: h.sc };
    });
  }
  function snippet(t, tm) {
    var l = low(t), at = -1, mk = [], out = '', pos = 0;
    tm.forEach(x => { var i = l.indexOf(x); if (i !== -1 && (at === -1 || i < at)) at = i; });
    var a = Math.max(0, at - 40), s = t.slice(a, a + 120), sl = low(s);
    tm.forEach(x => { for (var i = sl.indexOf(x); x && i !== -1; i = sl.indexOf(x, i + 1)) mk.push([i, i + x.length]); });
    mk.sort((p, q) => p[0] - q[0]).forEach(m => {
      if (m[1] <= pos) return;
      var b = Math.max(m[0], pos);
      out += esc(s.slice(pos, b)) + '<mark>' + esc(s.slice(b, m[1])) + '</mark>';
      pos = m[1];
    });
    return (a > 0 ? '…' : '') + out + esc(s.slice(pos)) + (a + 120 < t.length ? '…' : '');
  }

  var _cur = 'clientinfo', _pending = null, _from = null, _view = null, _opener = null, _sel = -1, _results = [];
  var CSS = '<style>.help{--hb:1px solid var(--border)}' +
    '.help-bar{position:sticky;top:0;z-index:5;background:var(--bg0);display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:6px 0 10px}' +
    '#help_q{flex:1 1 240px;min-width:0;max-width:420px}.help-links{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font-size:13px}' +
    '.help-a{background:none;border:0;padding:2px 0;color:var(--accent);font:inherit;cursor:pointer;text-decoration:underline;text-align:left}' +
    '.help-cols{display:grid;grid-template-columns:230px minmax(0,1fr);gap:24px;align-items:start}.help-toc>summary{display:none}' +
    '.help-toc ul{list-style:none;margin:0 0 10px;padding:0}.help-tg{font-weight:600;color:var(--text2);font-size:12px;margin:10px 0 4px}' +
    '.help-toc .help-a{text-decoration:none;color:var(--text);font-size:13px}.help-toc [aria-current]{color:var(--accent);font-weight:600}' +
    '.help-main{min-width:0;max-width:880px;line-height:1.55}.help-sec,.help-part{margin:18px 0}.help-meta,.help-rev,.help-note,.help figcaption{color:var(--text2);font-size:13px}' +
    '.help-tbl{overflow-x:auto;margin:8px 0}.help-tbl table{border-collapse:collapse;width:100%;font-size:13px}.help-tbl th,.help-tbl td{border:var(--hb);padding:5px 8px;text-align:left;vertical-align:top}' +
    '.help-fig img{max-width:100%;height:auto;border:var(--hb);border-radius:6px;cursor:zoom-in}.help-enlarge{display:none;font-size:12px}' +
    '.help-co{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#f0b429;color:#111;font-weight:700;font-size:11px;line-height:1}' +
    '.help-shot-missing{border:1px dashed var(--border);padding:10px;border-radius:6px;color:var(--text2);font-size:13px}' +
    '.help-v{font-weight:700}.help-v-ok{color:var(--green)}.help-v-warn{color:var(--yellow)}.help-v-bad{color:var(--red)}' +
    '#help_res{margin:0 0 12px;border:var(--hb);border-radius:6px;max-width:880px}#help_res [role=option]{padding:6px 10px;cursor:pointer;border-bottom:var(--hb)}' +
    '#help_res [aria-selected=true]{background:var(--bg3);outline:2px solid var(--accent)}.help mark{background:#f0b42966;color:inherit}' +
    '.help-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.help-tile{border:var(--hb);border-radius:8px;padding:10px;background:var(--bg1)}' +
    '#help_lb{max-width:96vw;max-height:96vh;padding:12px;border:var(--hb);background:var(--bg1);color:var(--text);overflow:auto}#help_lb img{max-width:100%;height:auto}' +
    '#help_lb::backdrop{background:rgba(0,0,0,.7)}#help_lb_x{float:right;min-width:32px;min-height:32px}' +
    '.help-sec,.help-part,.help-h,.help dt[id],.help [id^=help-]{scroll-margin-top:calc(var(--help-bar-h,84px) + 32px)}#help_pm{width:auto;max-width:100%}' +
    '.help-nw{white-space:nowrap}.help-main ol,.help-main ul{padding-left:1.5em}.help-f{margin:0}.help-f dt{font-weight:600;margin-top:8px}.help-f dt small{font-weight:400;color:var(--text2)}.help-f dd{margin:0;color:var(--text2)}' +
    '@media (max-width:700px){.help-steps{padding-left:1.6em}.help-cols{grid-template-columns:minmax(0,1fr)}.help-toc>summary{display:list-item;font-weight:600}' +
    '.help-bar{position:static;padding:4px 0 6px}.help-sec,.help-part,.help-h,.help dt[id],.help [id^=help-]{scroll-margin-top:8px}}' +
    '@media (max-width:600px){.help-enlarge{display:block}}</style>';
  function shellHTML() {
    var phone = false;
    try { phone = !!(G.matchMedia && G.matchMedia('(max-width: 700px)').matches); } catch (e) { phone = false; }
    load();
    var links = [lk('landing', 'Help home')];
    if (hasStart()) links.push(lk('start', 'Getting started'));
    COURSES.forEach(c => { if (exList(c[1]).length) links.push(lk(c[1], c[3])); });
    if (C.scenarios.length) links.push(lk('scenarios', 'Field scenarios'));
    return '<div id="help_root" class="help rp-skip" data-rp-nosnap data-no-persist>' + CSS +
      '<div class="help-bar" role="search"><input type="search" role="combobox" id="help_q" placeholder="Search help (/)" aria-label="Search help" autocomplete="off" spellcheck="false"' +
      ' data-no-persist aria-controls="help_res" aria-autocomplete="list" aria-expanded="false">' +
      '<span class="help-links">' + links.join(' · ') + '<span id="help_print_slot"></span>' +
      '<button type="button" class="help-a" id="help_back" hidden>← Back to <span id="help_back_t"></span></button></span></div>' +
      '<div id="help_res" role="listbox" aria-label="Search results" hidden></div>' +
      '<div class="help-cols"><details class="help-toc" id="help_toc"' + (phone ? '' : ' open') + '><summary>Contents</summary><nav aria-label="Help contents" id="help_toc_nav"></nav></details>' +
      '<div id="help_main" class="help-main"></div></div>' +
      '<dialog id="help_lb" class="help-lb" aria-label="Screenshot"><button type="button" id="help_lb_x" aria-label="Close">✕</button>' +
      '<img id="help_lb_img" alt=""><p id="help_lb_cap"></p></dialog></div>';
  }
  var TR = COURSES.map(c => [c[1], c[2]]).concat([['scenarios', 'Field scenarios']]).concat([ ['glossary', 'Glossary'], ['faq', 'Troubleshooting and FAQ']]);
  function trAvail(k) { return k === 'glossary' ? Object.keys(C.glossary).length : C[k] ? C[k].length : exList(k).length; }
  function guideGroups() { return sidebarGroups().map(g => { return { label: g.label, routes: g.routes.filter(r => !!C.guides[r]) }; }).filter(g => g.routes.length); }
  function li(x) { return '<li>' + x + '</li>'; }
  function tocHTML(active) {
    var h = hasStart() ? '<ul>' + li(lk('start', 'Getting started', active === 'start')) + (C.tasks.length ? li(lk('tasks', 'How do I…', active === 'tasks')) : '') + '</ul>' : '';
    guideGroups().forEach(g => {
      h += '<div class="help-tg">' + esc(g.label) + '</div><ul>' + g.routes.map(r => li(lk(r, esc(titleOf(r)), active === r))).join('') + '</ul>';
    });
    var tr = TR.filter(t => trAvail(t[0])).map(t => li(lk(t[0], t[1], active === t[0])));
    return h + (tr.length ? '<div class="help-tg">Training and reference</div><ul>' + tr.join('') + '</ul>' : '');
  }
  function landingHTML() {
    var h = '<h2 class="help-h" id="help-landing" tabindex="-1">Help &amp; User Guide</h2><p>How to use each module: what it does, the steps, every input and verdict, ' +
      'a worked example and the standards behind it. Search above, or pick a module.</p>', last = pref('wtspref_help_last');
    if (last && ROUTE_RE.test(last) && C.guides[last]) h += '<p>Continue: ' + lk(last, esc(titleOf(last))) + '</p>';
    if (C.tasks.length) h += '<h3>How do I…</h3><ul>' + C.tasks.map(t => li(lk('task', md(t.title), 0, t.id))).join('') + '</ul>';
    h += '<h3>Modules</h3><div class="help-tiles">' + guideGroups().map(g => {
      return '<div class="help-tile"><b>' + esc(g.label) + '</b><br>' + g.routes.map(r => lk(r, esc(titleOf(r)))).join('<br>') + '</div>';
    }).join('') + '</div>';
    if (!Object.keys(C.guides).length) h += '<p class="help-note">No guides are installed in this build yet.</p>';
    var tr = TR.slice(0, COURSES.length + 1).filter(t => trAvail(t[0])).map(t => lk(t[0], t[1]));
    if (tr.length) h += '<h3>Training</h3><p>' + tr.join(' · ') + '</p>';
    var M = manifest(), keys = Object.keys(M);
    if (keys.length) {
      var MM = G.WTS_helpManifest, mb = Math.round((+(MM && MM.bytes) || keys.reduce((a, k) => a + (+M[k].bytes || 0), 0)) / 104857.6) / 10;
      h += '<p><button type="button" class="btn btn-secondary" id="help_offline">Download screenshots for offline use' + (mb > 0 ? ' (≈ ' + dec(mb) + ' MB)' : '') +
        '</button> <span id="help_off_msg" class="help-note">' + (pref('wtspref_help_offline') === '1' ? 'Downloaded earlier on this device.' : '') + '</span></p>';
    }
    return h;
  }
  function secHTML(id, title, body) { return '<section class="help-sec" id="' + id + '"><h3>' + title + '</h3>' + body + '</section>'; }
  function det(sum, body) { return body ? '<details class="help-det"><summary>' + sum + '</summary>' + body + '</details>' : ''; }
  function sub(t, list, o) { return arr(list).length ? '<h4>' + t + '</h4>' + ul(list, o) : ''; }
  function pb(t, v, o) { return v ? '<p><b>' + t + ':</b> ' + md(v, o) + '</p>' : ''; }
  function exerciseHTML(x, i, o) {
    var tn = x.trainer || {};
    return secHTML('help-course-' + esc(x.id), (i + 1) + ' ' + md(x.title, o), pb('Goal', x.goal, o) + sub('Set-up', x.setup, o) +
      (arr(x.steps).length ? '<h4>Steps</h4><ol>' + arr(x.steps).map(s => li(md(s, o))).join('') + '</ol>' : '') +
      sub('What to observe', x.observe, o) + sub('Questions', x.questions, o) + renderBlocks(x.blocks, o, x.shots, 'course', x.id || ('ex' + (i + 1))) +
      (o.worksheet ? '' : det('Answers', ul(x.answers, o)) + det('For the trainer', x.trainer ? pb('Duration', tn.duration, o) + pb('Fault to inject', tn.fault, o) +
        pb('A good response', tn.good, o) + sub('Common mistakes', tn.mistakes, o) + sub('Debrief questions', tn.debrief, o) : '')));
  }
  var LT = { start: 'Getting started', tasks: 'How do I…', course: COURSES[0][2], wpcourse: COURSES[1][2], scenarios: 'Field scenarios', glossary: 'Glossary', faq: 'Troubleshooting and FAQ' };
  // one entry of a list: [heading, body]
  function startBody(s, o) { return s.quick ? topicHTML(s, { shots: s.shots, topics: [] }, o, 4, 'help-start-' + esc(s.id)) : renderBlocks(s.body, o, s.shots, 'start'); }
  function listView(kind, o, only) {
    o = o || {};
    var h = only ? '' : '<h2 class="help-h" id="help-' + kind + '" tabindex="-1">' + esc(LT[kind]) + '</h2>', F = (G.WTS_sim && G.WTS_sim.features) || {}, mine = l => only ? arr(l).filter(x => x.id === only) : arr(l);
    if (kind === 'start') mine(C.start).forEach(s => { h += secHTML('help-start-' + esc(s.id), md(s.title, o), startBody(s, o)); });
    if (kind === 'tasks') mine(C.tasks).forEach(t => {
      h += secHTML('help-task-' + esc(t.id), md(t.title, o), '<p>' + md(t.purpose, o) + '</p><ol>' + arr(t.steps).map(s => {
        return li((s.route ? linkHTML(s.route, '', o) + ': ' : '') + md(s.t || '', o) + (s.carry ? ' <span class="help-note">Carry: ' + md(s.carry, o) + '</span>' : ''));
      }).join('') + '</ol>');
    });
    if (kind === 'scenarios') mine(C.scenarios).forEach(s => {
      var after = s.feature && F[s.feature] && s.afterSim;
      h += secHTML('help-fs-' + esc(s.id), esc(s.id) + ' ' + md(s.title, o), [s.intro, s.blocks, after ? s.afterSim : s.today].map(b => renderBlocks(b, o, s.shots, 'scenarios', s.id)).join(''));
    });
    if (kind === 'course' || kind === 'wpcourse') exList(kind).forEach((x, i) => { if (!only || x.id === only) h += exerciseHTML(x, i, o); });
    if (kind === 'glossary') h += '<dl>' + Object.keys(C.glossary).sort().filter(k => !only || k === only).map(k => {
      var e = C.glossary[k] || {};
      return '<dt id="help-glossary-' + esc(k) + '"><b>' + esc(e.term || k) + '</b></dt><dd>' + md(e.def || '', o) + '</dd>';
    }).join('') + '</dl>';
    if (kind === 'faq') mine(C.faq).forEach(x => { h += secHTML('help-faq-' + esc(x.id), md(x.q, o), renderBlocks(x.a, o)); });
    return h;
  }
  H.renderList = listView; H.renderExercise = exerciseHTML;
  var KINDS = { start: 'start', tasks: 'tasks', task: 'tasks', course: 'course', wpcourse: 'wpcourse', scenarios: 'scenarios', fs: 'scenarios', glossary: 'glossary', faq: 'faq' };
  var SECP = { tasks: 'task', scenarios: 'fs', wpcourse: 'course' };
  function show(v, noFocus) {
    var main = byId('help_main');
    if (!main) return;
    v = v || { kind: 'landing' };
    if (v.kind === 'guide' && !C.guides[v.route]) v = { kind: 'landing' };
    _view = v;
    var h;
    if (v.kind === 'guide') { h = renderGuide(v.route); pref('wtspref_help_last', v.route); }
    else if (KINDS[v.kind]) h = listView(KINDS[v.kind]);
    else h = landingHTML();
    main.innerHTML = h;
    var nav = byId('help_toc_nav');
    if (nav) nav.innerHTML = tocHTML(v.kind === 'guide' ? v.route : v.kind);
    var k = KINDS[v.kind];
    if (v.sec && v.kind === 'guide') v.sec = secId(C.guides[v.route], v.sec);
    if (v.sec && k === 'start') v.sec = startId(v.sec);
    var target = v.sec ? byId(v.kind === 'guide' ? 'help-' + v.route + '-' + v.sec : 'help-' + (SECP[k] || k) + '-' + v.sec) : null;
    var hd = target ? (target.querySelector('h2,h3,h4,b') || target) : main.querySelector('.help-h');
    if (typeof H.onShow === 'function') { try { H.onShow(v); } catch (e) { /* print menu */ } }
    var bar = byId('help_root') && byId('help_root').querySelector('.help-bar'), root = byId('help_root');
    if (bar && root && root.style && root.style.setProperty && bar.offsetHeight > 0) root.style.setProperty('--help-bar-h', bar.offsetHeight + 'px');
    if (target && target.scrollIntoView) { try { target.scrollIntoView({ block: 'start' }); } catch (e) { /* layout-free */ } }
    if (hd && !noFocus) { if (!hd.hasAttribute('tabindex')) hd.setAttribute('tabindex', '-1'); if (hd.focus) hd.focus(); }
  }
  function goTo(r, sec) {
    if (r === 'landing') return show({ kind: 'landing' });
    if (r === 'course' && sec) r = exKind(sec);
    if (KINDS[r]) return show({ kind: r, sec: sec || '' });
    return show({ kind: 'guide', route: norm(r), sec: sec || '' });
  }
  // a link or a search result still names the section of the old form: the section of the topic that holds it now
  var OLDSEC = { steps: 'quick', when: 'quick', inputs: 'fields', results: 'marks', what: 'method', refs: 'method', tips: 'problems' };
  function secId(g, sec) {
    if (!g || !g.topics || !sec) return sec;
    var t = topicOfKey(g, sec); if (t) return t.id;
    return sec.replace(/(^|-)([a-z]+)$/, (m, a, b) => a + (OLDSEC[b] || b));
  }
  H.secId = secId;
  function startId(id) { var s = arr(C.start); return (s.filter(x => x.id === id)[0] || s.filter(x => arr(x.alias).indexOf(id) !== -1)[0] || {}).id || id; }
  H.show = show; H.goTo = goTo; H.startId = startId;
  function resultRow(r) { return '<b>' + esc(plain(r.title)) + '</b> <small>' + esc(r.module + (r.secName ? ' · ' + r.secName : '')) + '</small><br><small>' + r.snippet + '</small>'; }
  function renderResults() {
    var box = byId('help_res'), q = byId('help_q');
    if (!box) return;
    if (!_results.length) {
      box.innerHTML = q && q.value.trim() ? '<div class="help-note" style="padding:6px 10px">No help topic matches.</div>' : '';
      box.hidden = !(q && q.value.trim());
    } else {
      box.innerHTML = _results.map((r, i) => '<div role="option" id="help_opt_' + i + '" data-i="' + i + '" aria-selected="' + (i === _sel ? 'true' : 'false') + '">' + resultRow(r) + '</div>').join('');
      box.hidden = false;
    }
    if (q) {
      q.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
      if (_sel >= 0 && _results[_sel]) q.setAttribute('aria-activedescendant', 'help_opt_' + _sel); else q.removeAttribute('aria-activedescendant');
    }
  }
  function openResult(i) {
    var r = _results[i];
    if (!r) return;
    var box = byId('help_res'); if (box) box.hidden = true;
    if (r.kind === 'guide') goTo(r.route, r.sec);
    else goTo({ task: 'tasks', scenario: 'scenarios', course: 'course', faq: 'faq', glossary: 'glossary', start: 'start' }[r.kind], r.id);
  }
  function openLightbox(img) {
    var d = byId('help_lb'), im = byId('help_lb_img'), cap = byId('help_lb_cap');
    if (!d || !im) return;
    _opener = img;
    im.setAttribute('src', img.currentSrc || img.getAttribute('src'));
    im.setAttribute('alt', img.getAttribute('alt') || '');
    var fc = img.closest('figure') && img.closest('figure').querySelector('figcaption');
    if (cap) cap.textContent = fc ? txt(fc) : '';
    if (typeof d.showModal === 'function') { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } } else d.setAttribute('open', '');
    var x = byId('help_lb_x'); if (x && x.focus) x.focus();
  }
  function closeLightbox() {
    var d = byId('help_lb');
    if (!d) return;
    if (typeof d.close === 'function' && d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } } else d.removeAttribute('open');
    if (_opener && _opener.focus) _opener.focus();
    _opener = null;
  }
  function offlineDownload(btn) {
    var M = manifest(), keys = Object.keys(M).sort(), msg = byId('help_off_msg'), i = 0, bad = 0;
    if (typeof G.fetch !== 'function') { if (msg) msg.textContent = 'Downloading is not available here.'; return; }
    btn.disabled = true;
    var next = () => {
      if (i >= keys.length) {
        btn.disabled = false;
        if (msg) msg.textContent = bad ? (keys.length - bad) + ' of ' + keys.length + ' screenshots saved; ' + bad + ' could not be loaded.' : 'All ' + keys.length + ' screenshots are saved for offline use.';
        if (!bad) pref('wtspref_help_offline', '1');
        return;
      }
      var k = keys[i++];
      if (msg) msg.textContent = 'Downloading ' + i + ' of ' + keys.length + '…';
      G.fetch('help/img/' + k + '?v=' + (M[k].h8 || '')).then(r => { if (!r.ok) bad++; }, () => { bad++; }).then(next);
    };
    next();
  }
  function wire(root) {
    root.addEventListener('click', e => {
      var t = e.target;
      if (!t || !t.closest) return;
      var go = t.closest('[data-help-go]');
      if (go) { e.preventDefault(); goTo(go.getAttribute('data-help-go'), go.getAttribute('data-help-sec')); return; }
      var op = t.closest('[data-help-open]');
      if (op) { e.preventDefault(); if (G.WTS_nav) G.WTS_nav(op.getAttribute('data-help-open')); return; }
      var opt = t.closest('#help_res [role=option]');
      if (opt) { openResult(+opt.getAttribute('data-i')); return; }
      if (t.closest('#help_back')) { back(); return; }
      if (t.closest('#help_lb_x')) { closeLightbox(); return; }
      if (t.closest('#help_offline')) { offlineDownload(t.closest('#help_offline')); return; }
      var img = t.closest('img.help-img');
      if (img) openLightbox(img);
    });
    root.addEventListener('keydown', e => {
      var t = e.target;
      if (t && t.id === 'help_q') {
        var n = _results.length;
        if (e.key === 'ArrowDown' && n) { e.preventDefault(); _sel = (_sel + 1) % n; renderResults(); }
        else if (e.key === 'ArrowUp' && n) { e.preventDefault(); _sel = (_sel - 1 + n) % n; renderResults(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (n) openResult(_sel >= 0 ? _sel : 0); }
        else if (e.key === 'Escape') { e.preventDefault(); t.value = ''; _results = []; _sel = -1; renderResults(); }
        return;
      }
      if (t && t.classList && t.classList.contains('help-img') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLightbox(t); return; }
      if (e.key === 'Escape' && byId('help_lb') && byId('help_lb').hasAttribute('open')) { e.preventDefault(); closeLightbox(); }
    });
    root.addEventListener('input', e => {
      if (!e.target || e.target.id !== 'help_q') return;
      _results = search(e.target.value); _sel = -1; renderResults();
    });
    var lb = byId('help_lb');
    if (lb) lb.addEventListener('close', () => { if (_opener && _opener.focus) _opener.focus(); _opener = null; });
    root.addEventListener('error', e => {
      var img = e.target;
      if (!img || !img.classList || !img.classList.contains('help-img')) return;
      var fig = img.closest('figure'), pic = img.closest('picture') || img;
      var box = _doc().createElement('div');
      box.innerHTML = missingBox(esc(img.getAttribute('alt') || ''));
      if (pic.parentNode) pic.parentNode.replaceChild(box.firstChild, pic);
      var en = fig && fig.querySelector('.help-enlarge');
      if (en && en.parentNode) en.parentNode.removeChild(en);
      var main = byId('help_main');
      if (main && !byId('help_noimg')) {
        var n = _doc().createElement('p');
        n.id = 'help_noimg'; n.className = 'help-note'; n.setAttribute('role', 'note');
        n.textContent = 'Screenshots are not available in this copy. They load from ' + SITE + ' or the iOS app.';
        main.insertBefore(n, main.firstChild);
      }
    }, true);
  }
  function back() {
    var to = _from;
    _from = null;
    if (!to || !G.WTS_nav) return;
    G.WTS_nav(to);
    var b = byId('pgHelpBtn');
    if (b && b.focus && !b.hasAttribute('hidden')) b.focus();
  }
  function mount(body) {
    if (!body) return;
    load();
    body.innerHTML = shellHTML();
    var root = byId('help_root');
    if (root && root.addEventListener) wire(root);
    var t = _pending;
    _pending = null;
    _from = t && t.from && t.from !== 'help' ? t.from : null;
    var bk = byId('help_back'), bt = byId('help_back_t');
    if (bk) bk.hidden = !_from;
    if (bt && _from) bt.textContent = _from === 'home' ? 'Dashboard' : titleOf(_from);
    if (typeof H.printMenu === 'function') { try { H.printMenu(byId('help_print_slot')); } catch (e) { /* print module */ } }
    if (!t) return show({ kind: 'landing' }, true);
    show(viewFor(t));
  }
  function viewFor(t) { var c = t.ctx || {}; return KINDS[t.route] ? { kind: t.route === 'course' && c.section ? exKind(c.section) : t.route, sec: c.section || '' } : t.route === 'home' ? { kind: hasStart() ? 'start' : 'landing' } : { kind: 'guide', route: t.route, sec: c.section || c.part || '' }; }
  function openPage(route, ctx) {                    // the Help page
    route = norm(route || _cur);
    _pending = { route: route, ctx: ctx || {}, from: _cur !== 'help' ? _cur : _from };
    if (_cur === 'help' && byId('help_root')) { var t = _pending; _pending = null; return show(viewFor(t)); }
    if (typeof G.WTS_nav === 'function') G.WTS_nav('help');
    else { var b = byId('pgBody'); if (b) mount(b); }
  }
  // The panel beside the page; without it (an old page, no document) the Help page.
  function open(route, ctx) {
    var d = H.dock; ctx = ctx || {}; route = norm(route || _cur);
    if (d && _cur !== 'help' && d.open(route + (ctx.section || ctx.part ? ':' + (ctx.section || ctx.part) : ''), ctx)) return;
    openPage(route, ctx);
  }
  function ctxFor(page) {
    if (norm(page) === 'prism') {
      var d = byId('prism_tools_drawer') || byId('prism_main');      // the topic of the open tool or view stands on it (01, 37)
      return { section: (d && d.getAttribute && d.getAttribute('data-help')) || '' };
    }
    if (page === 'wts') { var w = byId('wts_live'), F = w && w.__frame; return { part: (F && F.panes && F.panes.id()) || 'live' }; }      // the topic of the open tab
    if (page === 'schematic' && G.WTS_schem_page) {
      var v = G.WTS_schem_page.view();
      if (/^(tally|sheet|assemblies)$/.test(v)) return { part: v };
    }
    return {};
  }
  function openCurrent() {
    if (_cur === 'help') return;
    if (H.dock && H.dock.toggle()) return;
    if (_cur === 'home' ? !hasStart() : !hasGuide(_cur)) return;
    openPage(_cur, ctxFor(_cur));
  }
  function syncHeader(page) {
    if (page) _cur = String(page);
    var b = byId('pgHelpBtn');
    if (!b) return false;
    var on = _cur !== 'help' && (_cur === 'home' ? hasStart() : hasGuide(_cur));
    if (on) b.removeAttribute('hidden'); else b.setAttribute('hidden', '');
    var t = byId('pgTitle');
    b.setAttribute('aria-label', 'Help: ' + (_cur === 'home' ? 'Getting started' : (t ? txt(t) : titleOf(_cur))));
    return on;
  }
  Object.assign(H, { load: load, open: open, openPage: openPage, openCurrent: openCurrent, mount: mount, norm: norm, plain: plain, byList: listView, KINDS: KINDS, pref: pref, results: resultRow, renderGuide: renderGuide, renderBlocks: renderBlocks, md: md, esc: esc,
    titleOf: titleOf, search: search, terms: terms, syncHeader: syncHeader, hasGuide: hasGuide, sidebarGroups: sidebarGroups,
    current: () => _cur, view: () => _view });

  var d0 = _doc();
  if (d0 && typeof d0.addEventListener === 'function') {
    d0.addEventListener('h2oil:pagechange', e => { syncHeader((e && e.detail && e.detail.page) || _cur); });
    var rerender = () => { _index = null; if (_cur === 'help' && byId('help_root') && byId('help_main')) { _index = null; show(_view, true); } };
    d0.addEventListener('wts:unit-system-changed', rerender);
    d0.addEventListener('click', e => { var t = e.target; if (t && t.closest && t.closest('#wts_dec_comma')) rerender(); });
    d0.addEventListener('click', e => {
      var t = e.target;
      if (t && t.closest && t.closest('#pgHelpBtn')) { e.preventDefault(); openCurrent(); }
    });
    d0.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); openCurrent(); } }, true);      // also over a dialog that keeps its keys to itself
    d0.addEventListener('keydown', e => {
      if (e.key === '/' && _cur === 'help' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var a = d0.activeElement, tag = a && a.tagName ? a.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (a && a.isContentEditable)) return;
        var q = byId('help_q');
        if (q && q.focus) { e.preventDefault(); q.focus(); }
      }
    });
  }

  G.WTS_calcRegistry = G.WTS_calcRegistry || {};
  G.WTS_calcRegistry.help = {
    key: 'help', title: 'Help & User Guide', navTitle: 'Help & Guide',
    sub: 'How to use each module, the training courses and field scenarios',
    group: 'Overview', icon: '?', desc: 'Guides, screenshots, training course and printable user guide',
    badge: 'Help', bc: 'dc-b-green',
    hooks: { store: () => true },   // no wts_page_help
    render: body => { G.WTS_help.mount(body); }
  };
})();

// === SELF-TEST ===
(function () {
  var G = (typeof window !== 'undefined') ? window : globalThis, H = G.WTS_help;
  var fails = [];
  var m = H.md('a <b> & **x** `c` {{site}} ①');
  if (m.indexOf('&lt;b&gt;') === -1 || m.indexOf('<b>x</b>') === -1 || m.indexOf('<code>c</code>') === -1 || m.indexOf('welltest.h2oil.co.uk') === -1 || m.indexOf('help-co') === -1) fails.push('md');
  if (H.fmtU(150, 'nope', null, 'both') !== '150') fails.push('fmtU unknown category');
  if (fails.length) throw new Error('[49-calc-help] self-test: ' + fails.join(', '));
})();
