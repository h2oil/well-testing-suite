// 49-calc-help-dock.js — the help panel beside the page (release 6.3, docs/UI-PLAN.md 3.13). Loads before 49-calc-help.js, merges into WTS_help.
//
//   WTS_help.resolve() → {route, key, field, lit}   what belongs to what is open now: the topmost dialog, drawer or menu; the field used last;
//                                                   the open tab; the module; the page
//   WTS_help.dock = {open(key, {section, focus}), close(), isOpen(), topic(), toggle(), secs(key)}
//
// Keys: 'route', 'route:topic' (or the part of an old guide), 'start:units', 'task:daily' … The page names them with data-help="<topic>" on its
// root, tabs, panes and dialogs. Pages that have none yet are answered by the tables WHERE and OVER below; they shrink as modules get their own.
// A guide without topics is shown whole: the part that belongs to the tab first, then the guide. The element is <aside id="help_dock"> beside
// .main, so outside the page body: no report, autosave or snapshot sees it. Under 760 px it is a sheet from the bottom. No timers.
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, H = G.WTS_help = G.WTS_help || {};
  var HAS = !!(D && D.body && typeof D.addEventListener === 'function' && typeof D.querySelector === 'function');
  function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
  function q(s, r) { return (r || D).querySelector(s); }
  function vis(e) { return !!(e && e.isConnected !== false && e.getClientRects && e.getClientRects().length && !e.closest('.wts-pane-off')); }      // a closed tab of a module keeps its width
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function arr(v) { return Array.isArray(v) ? v : v == null || v === '' ? [] : [v]; }
  function low(s) { return String(s || '').toLowerCase(); }
  function C() { return H.load(); }
  function route() { return H.norm(H.current ? H.current() : ''); }

  // ── where the user is ────────────────────────────────────────────────
  // Dialogs, drawers, open menus: [selector, key]; the first one that can be seen counts. '' = the page behind it.
  var OVER = [['#wts_explain_dlg', ''], ['#wtsPal', 'start:search'], ['#wtsSet', 'start:settings'], ['.wts-rt-ov', 'start:reports'], ['#wos_viewer', 'wellos~full screen'], ['.wts-take-ov', 'start:screen'],
    ['#pgUnitsPanel', 'start:units'], ['#pgExportPanel', 'start:reports'], ['#wts_quick_report_host .wts-p', 'start:reports'], ['.wts-file-p', 'start:saving'], ['#wts_well_menu', 'start:wells'],
    ['#prism_tools_drawer', 'prism:tools'], ['#wtsl_cush_dlg', 'wts:toolbar'], ['#wtsl_drawer', 'wts:alarms'], ['.cj-dlg-ov', 'cheminj']];
  var SOLID = '#wts_explain_dlg,#wtsPal,#wtsSet,.wts-rt-ov,#wos_viewer,#prism_tools_drawer,.wts-take-ov,.cj-dlg-ov,[role=dialog][aria-modal=true]';      // these lie over the page: the panel lies over them
  // Heading of the box (or name of the tab) used last → part of the old guide.
  var BYNAME = {
    wellperf: [[/worst-case/i, 'wcd'], [/path plan/i, 'plan'], [/lift-curve|pvt table/i, 'tables'], [/lift screening/i, 'screen'], [/^studies/i, 'studies'], [/vlp tuning/i, 'tune'], [/production tests/i, 'match'], [/fluid properties|pvt corr/i, 'pvt'],
      [/lab/i, 'labmatch'], [/drop-out|emulsion/i, 'rv'], [/^inflow/i, 'inflow'], [/gas-lift (valve|design)/i, 'gldesign'], [/gas-lift perf/i, 'gaslift'], [/^esp|pump/i, 'esp'], [/^temperature$/i, 'temp'], [/flow-regime|correlations/i, 'corr'],
      [/liquid loading/i, 'loading'], [/^choke$/i, 'choke'], [/sensitivity/i, 'study'], [/surface and solve|bean schedule/i, 'design']],
    welldyn: [[/^lift/i, 'lift'], [/^cases|export/i, 'record']],
    modbus: [[/^devices/i, 'devices'], [/^tags/i, 'tags'], [/writes/i, 'writes'], [/^import/i, 'io'], [/setup guide|simulator|register map|web|modbus rtu|ios app|hardware|troubleshooting/i, 'setup']],
    schematic: [[/^checks|checklist/i, 'checks']],
    wts: [[/^rig-up/i, 'rigup'], [/./, 'inputs']]
  };
  // Parts found by what the last press was in: [selector, part, 'open' = it only has to be on the screen].
  var WHERE = {
    schematic: [['#wsb_vt_tally[aria-selected=true]', 'tally', 'open'], ['#wsb_vt_sheet[aria-selected=true]', 'sheet', 'open'], ['#wsb_vt_assemblies[aria-selected=true]', 'assemblies', 'open'], ['.wsb-cmdin,.wsb-cmdx,#wsb_cmd_pv,#wsb_help', 'typing'], ['#wsb_rail,#wsb_railb', 'library'], ['#wsb_vm', 'views']],
    wts: [['#wtsl_tb [data-act=rigmenu]', 'rigup'], ['#wtsl_tb [data-act=alarms],#wtsl_tb [data-act=esd],#wtsl_alarm', 'alarms'], ['#wtsl_tb', 'toolbar'], ['#wtsl_hud', 'hud'], ['#wtsl_card', 'cards'], ['#wtsl_rigup', 'rigup'], ['#wtsl_stage,#wtsl_trends', 'views']],
    bottomsup: [['#circ_root', 'circ']],
    modbus: [['#mbc_tpl', 'template'], ['#mbc_guide', 'setup']],
    welldyn: [['#wd_tab_lift', 'lift'], ['#wd_liftcard', 'lift']]
  };
  var CARD3 = [[/DS-101/, 'desander'], [/T-202/, 'surge2'], [/CK-102/, 'ck2'], [/FT-201|LP flare/i, 'lp']];      // equipment card of the simulator
  // Step of the page → part. Only parts that are the step; a part on one card of a step (PVT correlations, more inflow models) comes with that card (BYNAME).
  var STEP = { wellperf: ['', '', '', '', 'gaslift', 'design', 'match', ''] };
  // Lines of a quick start by a word in them, where the guide has no part of its own.
  var LINE = { wellos: [['#wos_spcard,[data-view=spread].on', 'Spread'], ['#wos_orfcard', 'orifice card'], ['#wos_head', 'Set the speed'], ['#wos_stage', 'the view'], ['#wos_kpis,#wos_chips', 'Read the tiles']] };

  function html(h) { var d = D.createElement('div'); d.innerHTML = h; return d; }
  function has(r, id) { var g = C().guides[r]; if (r === 'start') return arr(C().start).some(function (x) { return x.id === H.startId(id); }); return !!g && (g.topics ? !!H.topicOfKey(g, id) : arr(g.parts).some(function (p) { return p && p.id === id; })); }
  function full(r, id) { id = String(id); return id.indexOf(':') > 0 ? id : r + ':' + id; }
  function good(key) { var k = key.split(':'); return has(H.norm(k[0]), k[1]); }
  function boxOf(e) { var b = e.closest('.card,.rbox,.wtsl-card,details'); return b ? txt(q('.card-title,.rbox-title,summary', b)) : ''; }
  var last = null;                                   // the place in the page used last (a field, a button, a tab)
  function resolve() {
    var r = route(), root = $('pgBody'), out = { route: r, key: r === 'home' ? 'start:dashboard' : r, field: null, lit: null, over: null, at: '' }, i, a, e, k;
    if (!HAS) return out;
    out.at = root ? [].filter.call(root.querySelectorAll('[role=tab][aria-selected=true],[aria-current=step]'), vis).map(function (x) { return x.id || txt(x); }).join('|') : '';
    var dl = [].filter.call(D.querySelectorAll('[role=dialog][data-help],dialog[data-help],.wts-p[data-help]'), vis).pop();
    if (dl) { out.over = dl; k = full(r, dl.getAttribute('data-help')); if (good(k)) { out.key = k; if (last && last.id && dl.contains(last) && /^(INPUT|SELECT|TEXTAREA)$/.test(last.tagName)) out.field = last.id; return out; } }
    for (i = 0; i < OVER.length; i++) {
      e = [].filter.call(D.querySelectorAll(OVER[i][0]), vis)[0]; if (!e) continue;
      out.over = e; a = OVER[i][1].split('~'); if (a[0]) out.key = a[0]; if (a[1]) out.lit = a[1];
      if (a[0]) return out; break;
    }
    var L = last && vis(last) && root && root.contains(last) ? last : null;
    if (L && /^(INPUT|SELECT|TEXTAREA)$/.test(L.tagName) && L.id) out.field = L.id;
    var mod = root && q('[data-help]', root), c = L && L.closest('[data-help]');
    if (c && c !== mod && good(k = full(r, c.getAttribute('data-help')))) { out.key = k; return out; }
    var tabs = root ? [].filter.call(root.querySelectorAll('[role=tab][aria-selected=true]'), vis) : [], t = tabs.filter(function (x) { return x.getAttribute('data-help'); }).pop();
    if (t && good(k = full(r, t.getAttribute('data-help')))) { out.key = k; return out; }
    if (mod && good(k = full(r, mod.getAttribute('data-help')))) { out.key = k; return out; }
    k = old(r, L, tabs); if (k && has(r, k)) out.key = r + ':' + k;
    if (r !== 'home') out.lit = line(r, L, tabs);
    return out;
  }
  function old(r, L, tabs) {                          // pages without data-help
    if (r === 'prism') {
      var m = G.PRiSM && G.PRiSM.mode, s = 0; try { s = G.PRiSM_currentStep ? G.PRiSM_currentStep() : 0; } catch (x) { s = 0; }
      return m === 'dfit' ? ['dfit', 'dfit', 'dfit-closure', 'dfit-closure', 'dfit-aca', 'dfit-report'][s] || 'dfit' : s ? 'step-' + s : '';
    }
    var W = WHERE[r] || [], N = BYNAME[r] || [], i, n = L ? L.closest('[role=tab],#wp_trtabs button,#wpb_tabs button') : null;
    for (i = 0; i < W.length; i++) if (W[i][2] === 'open' ? vis(q(W[i][0])) : L && L.closest(W[i][0])) {
      if (W[i][1] === 'cards') { var c = txt($('wtsl_card')), h = CARD3.filter(function (x) { return x[0].test(c.slice(0, 60)); })[0]; return h ? h[1] : 'cards'; }
      return W[i][1];
    }
    if (n && n.closest('#wpb_tabs')) return 'studies';
    if (L && !L.closest('#wp_steps')) { n = n ? txt(n) : boxOf(L); for (i = 0; n && i < N.length; i++) if (N[i][0].test(n)) return N[i][1]; }
    if (STEP[r] && (!L || L.closest('#wp_steps'))) { var st = q('#wp_steps [aria-current=step]'); if (st) return STEP[r][+st.getAttribute('data-step')] || ''; }
    return '';
  }
  function line(r, L, tabs) {                         // the words that mark a line of the quick start: a view, the open tab, the box used last
    var i, a = LINE[r] || []; if (L) for (i = 0; i < a.length; i++) if (L.closest(a[i][0])) return a[i][1];
    if (!L && r === 'wellos') { i = q('#wos_head [data-act=view].on'); if (i) return i.getAttribute('data-view') === 'spread' ? 'Spread' : 'Set the speed'; }
    var n = L ? boxOf(L) : ''; if (!n && tabs.length) n = txt(tabs[tabs.length - 1]); return n || null;
  }

  // ── what the panel shows ─────────────────────────────────────────────
  var TITLES = { about: 'What it does', std: 'Standards', more: 'More on this page' };
  function sec(id, h, t) { return { id: id, t: t || TITLES[id] || (H.TSEC.filter(function (x) { return x[0] === id; })[0] || [0, id])[1], h: h }; }
  function noMarks(s) { return String(s || '').replace(/(\*\*|\]\]|[a-z:]) [①-⑨](?=[ ,.;:]|$)/g, function (m, a) { return a; }); }      // the numbers of the pictures: there is no picture in the panel
  // opts for the texts of an old guide: the numbers stay where they name a step or a tab of the module
  function guideSecs(r, g, p, o) {
    var out = [], shots = arr(g.shots).some(function (s) { return arr(s.callouts).length; }), cl = shots && !/^(wellperf|integrity|testlog)$/.test(r) ? noMarks : function (s) { return s; };
    function steps(l, first) { l = arr(l).map(function (s) { return typeof s === 'string' ? s : s.t; }); if (first && /^(Select|Open) \*\*[^*]+\*\* in \*\*[^*]+\*\*(, then \*\*[^*]+\*\*)?( [①-⑨])?\.$/.test(l[0] || '')) l = l.slice(1); return l.length ? '<ol class="help-steps">' + l.map(function (s) { return '<li>' + H.md(cl(s), o) + '</li>'; }).join('') + '</ol>' : ''; }
    function rows(l, f) { l = arr(l); return l.length ? H.rows(l.map(function (x) { return f(x, o); }), o) : ''; }
    function ex(e) { return e && (e.title || arr(e.setup).length) ? (e.title ? '<p><b>' + H.md(e.title, o) + '</b></p>' : '') + H.ul(e.setup, o) + (arr(e.result).length ? '<p>Result:</p>' + H.ul(e.result, o) : '') : ''; }
    function tips(x) { return H.ul(arr(x.tips).concat(arr(x.pitfalls)).map(cl), o); }
    function mark(x) { return rows(x.outputs, H.outRow) + rows(arr(x.verdicts).map(function (v) { return { mark: v.mark, text: v.text, match: '' }; }), H.markRow); }
    function add(id, a, b) { var h = (a || '') + (a && b ? '<p class="hd-all">The whole page</p>' : '') + (b || ''); if (h) out.push(sec(id, h)); }
    p = p || {};
    add('quick', steps(p.steps), steps(g.steps, 1));
    if (p.what) out.push(sec('this', H.paras(p.what.map(cl), o) + H.ul(p.when, o), 'This part'));
    add('fields', rows(p.inputs, H.fieldRow), rows(g.inputs, H.fieldRow));
    add('marks', p.outputs || p.verdicts ? mark(p) : '', mark(g));
    add('problems', tips(p), tips(g)); if (out.length && out[out.length - 1].id === 'problems') out[out.length - 1].t = 'Tips';
    add('example', ex(p.example), ex(g.example));
    add('about', '', H.paras(arr(g.what).map(cl), o) + H.ul(g.when, o) + (g.units === 'field' ? '<p class="help-note">' + H.md(g.notice || 'This module works in oilfield units. The Metric setting does not convert its values.', o) + '</p>' : ''));
    add('std', '', H.refsHTML(arr(p.refs).concat(arr(g.refs)), o));
    var rest = arr(g.parts).filter(function (x) { return x && x.id && x !== p; });
    if (rest.length) out.push(sec('more', '<ul class="hd-more">' + rest.map(function (x) { return '<li>' + H.linkHTML(r + '#' + x.id, H.md(x.title || x.id, o), o) + '</li>'; }).join('') + '</ul>'));
    return out;
  }
  function card(key) {                                // {key, route, id, title, secs, up:[key, label], rel, ex} or null
    var c = C(), k = String(key || '').split(':'), r = H.norm(k[0]), id = k[1] || '', o = { units: 'current', dock: true, images: false }, g, t, p;
    if (r === 'start') {
      var l = arr(c.start); if (!l.length) return null; id = H.startId(id || 'quick'); t = l.filter(function (x) { return x.id === id; })[0]; if (!t) { t = l.filter(function (x) { return x.id === 'quick'; })[0] || l[0]; id = t.id; }
      return { key: 'start:' + id, route: 'start', id: id, title: t.title, up: ['landing', 'All help'], rel: t.quick ? H.relHTML(t.related, o) : '',
        secs: t.quick ? H.topicSecs(t, { shots: t.shots, topics: [] }, o) : [sec('quick', H.renderBlocks(t.body, o, [], 'start'), t.title)] };
    }
    var kind = H.KINDS[r]; if (kind) { if (!id) return null; t = H.byList(kind, o, id); if (!t) return null; var m = /<h3>([\s\S]*?)<\/h3>/.exec(t); return { key: r + ':' + id, route: r, id: id, title: r === 'glossary' ? (c.glossary[id] || {}).term || id : txt(html(m ? m[1] : id)), up: ['landing', 'All help'], rel: '', secs: [sec('quick', t.replace(/<h3>[\s\S]*?<\/h3>/, ''), 'This entry')] }; }
    g = c.guides[r]; if (!g) return r === 'home' ? card('start:dashboard') : null;
    o.field = g.units === 'field';
    if (g.topics) {
      t = H.topicOfKey(g, id) || g.topics[0];
      return { key: g.topics.length > 1 ? r + ':' + t.id : r, route: r, id: t.id, title: g.topics.length > 1 ? t.title : H.titleOf(r), up: t !== g.topics[0] ? [r + ':' + g.topics[0].id, H.titleOf(r)] : ['start:quick', 'First steps'], ex: t.example,
        secs: H.topicSecs(t, g, o, r).concat(t === g.topics[0] && g.topics.length > 1 ? [sec('more', '<ul class="hd-more">' + g.topics.slice(1).map(function (x) { return '<li>' + H.linkHTML(r + '#' + x.id, H.md(x.title, o), o) + '</li>'; }).join('') + '</ul>')] : []), rel: H.relHTML(arr(t.related).concat(t === g.topics[0] ? arr(g.related) : []), o) };
    }
    p = arr(g.parts).filter(function (x) { return x && x.id === id; })[0];
    return { key: p ? r + ':' + id : r, route: r, id: p ? id : '', title: p ? H.plain(p.title || id) : H.titleOf(r), up: p ? [r, H.titleOf(r)] : ['start:quick', 'First steps'], secs: guideSecs(r, g, p, o), rel: H.relHTML(g.related, o) };
  }

  // ── the panel ────────────────────────────────────────────────────────
  var CSS = '@media (min-width:760px){.help-dock{flex-basis:clamp(320px,calc(100vw - 700px),400px)}}.main.is-helped .cols-2,.main.is-helped .wtsl-rig-list{grid-template-columns:minmax(0,1fr)}' +      // a page column under 760 px beside the panel: one column of boxes, so nothing is squeezed or cut
    '.help-dock{color:var(--text)}.help-dock-h{flex:0 0 46px;display:flex;align-items:center;gap:6px;padding:0 10px 0 14px;border-bottom:1px solid var(--border)}.help-dock-h h2{flex:1 1 0;min-width:0;margin:0;font-size:15px;line-height:1.2;outline-offset:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.help-dock-n{flex:0 0 auto;display:flex;gap:4px;padding:6px 10px;border-bottom:1px solid var(--border);overflow-x:auto;scrollbar-width:none}.help-dock-n::-webkit-scrollbar{display:none}.help-dock-n button{flex:0 0 auto;height:26px;padding:0 9px;border:1px solid transparent;border-radius:6px;background:none;color:var(--text2);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}.help-dock-n [aria-current]{border-color:var(--accent);color:var(--text)}' +
    '.help-dock-f{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:5px 10px;border-top:1px solid var(--border)}.help-dock-f .wts-b{height:28px;font-size:12px}.help-dock-f [data-dock=up]{margin-right:auto;min-width:0;justify-content:flex-start}.help-dock-f [data-dock=up] span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.help-dock-f [data-dock=page],.help-dock-f [data-dock=print]{flex:0 0 auto}' +
    '.help-dock .help-dock-b{position:relative;font-size:13px;line-height:1.5;padding-bottom:12px;scroll-behavior:auto}.help-dock .help-dock-f{padding-bottom:calc(5px + var(--wts-ib,0px))}.help-dock [hidden]{display:none}' +
    '.help-dock h3{margin:16px 0 6px;font-size:13px;color:var(--accent)}.help-dock section:first-of-type>h3{margin-top:0}.help-dock h4{margin:10px 0 4px;font-size:13px}.help-dock p{margin:0 0 8px}.help-dock ol,.help-dock ul{margin:0 0 8px;padding-left:20px}.help-dock li{margin:0 0 5px}.help-dock dl{margin:0 0 8px}.help-dock dt{font-weight:600;margin-top:7px}.help-dock dt small{font-weight:400;color:var(--text2);font-size:12px}.help-dock dd{margin:0;color:var(--text2)}' +
    '.help-dock .help-a,.help-dock .help-fb{background:none;border:0;padding:0;font:inherit;text-align:left;cursor:pointer}.help-dock .help-a{color:var(--accent);text-decoration:underline}.help-dock .help-fb{font-weight:600;color:var(--text);border-bottom:1px dotted var(--text2)}.help-dock .help-tbl{overflow-x:auto;margin:0 0 8px}.help-dock .help-tbl table{border-collapse:collapse;width:100%;font-size:12px}.help-dock .help-tbl th,.help-dock .help-tbl td{border:1px solid var(--border);padding:4px 6px;text-align:left;vertical-align:top}' +
    '.help-dock .is-lit{background:var(--bg4);outline:1px solid var(--accent);border-radius:6px;padding:4px 6px;margin-left:-6px;margin-right:-6px}.help-dock ol .is-lit{margin-left:0}.help-dock .help-v{font-weight:700}.help-dock .help-v-ok{color:var(--green)}.help-dock .help-v-warn{color:var(--yellow)}.help-dock .help-v-bad{color:var(--red)}.help-dock .help-note,.hd-all{color:var(--text2);font-size:12px}.hd-all{border-top:1px solid var(--border);margin-top:10px!important;padding-top:8px}.help-dock .help-nw{white-space:nowrap}.help-dock .hd-more{list-style:none;padding:0}.help-dock mark{background:#f0b42966;color:inherit}.help-dock .help-co{display:inline-block;min-width:15px;padding:0 1px;border:1px solid currentColor;border-radius:50%;font-size:10.5px;line-height:14px;text-align:center}' +
    '.help-dock-w{flex:0 0 auto;max-height:104px;overflow:auto;padding:7px 14px;border-bottom:1px solid var(--border);background:var(--bg3);font-size:12.5px;line-height:1.45}.help-dock-s{flex:0 0 auto;padding:8px 10px;border-bottom:1px solid var(--border)}.help-dock-s input{width:100%;box-sizing:border-box;height:32px;padding:0 10px;background:var(--bg0);color:var(--text);border:1px solid var(--border);border-radius:6px;font:inherit;font-size:13px}.help-dock-r{max-height:46vh;overflow:auto}.help-dock-r button{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--border);color:var(--text);font:inherit;font-size:12.5px;padding:7px 4px;cursor:pointer}.help-dock-r small{color:var(--text2)}' +
    '.help-dock-g{display:none}.help-dock.is-sheet .help-dock-g{display:block;flex:0 0 30px;border:0;border-bottom:1px solid var(--border);background:none;color:var(--text2);font:inherit;font-size:12px;cursor:pointer}' +
    '.help-dock.is-over{position:fixed;top:0;right:0;bottom:0;width:clamp(320px,calc(100vw - 480px),400px);z-index:100001}.help-dock.is-over.is-left{right:auto;left:max(0px,calc(100vw - 1000px));border-right:1px solid var(--border)}.help-dock.is-over.is-sheet{width:auto;left:0;right:0;top:auto;height:62%;border-left:0;border-right:0;border-top:2px solid var(--accent);border-radius:14px 14px 0 0;padding-top:0}.help-dock.is-over.is-sheet.is-full{height:calc(100% - 48px)}' +
    '#help_dock_dlg{border:0;padding:0;margin:0;background:none;max-width:none;max-height:none;width:100%;height:100%;inset:0;overflow:hidden}#help_dock_dlg::backdrop{background:none}' +
    '@media (hover:hover){.help-dock-n button:hover,.help-dock-r button:hover{background:var(--bg4)}}@media (pointer:coarse){.help-dock-n button{height:36px;padding:0 11px}.help-dock-f .wts-b,.help-dock-h .wts-b{height:36px}.help-dock-s input{height:38px;font-size:16px}.help-dock .help-a,.help-dock .help-fb{padding:3px 0}.help-dock-r button{padding:10px 4px}.help-dock.is-sheet .help-dock-g{flex-basis:36px}}';
  var box = null, on = false, cur = null, pin = null, opener = null, sheet = false, fullH = false, res = [];
  function el(s) { return box && q('[data-r=' + s + ']', box); }
  function make() {
    if (box) return box;
    box = D.createElement('aside'); box.id = 'help_dock'; box.className = 'help-dock rp-skip'; box.hidden = true;
    [['data-rp-nosnap', ''], ['data-no-persist', ''], ['role', 'complementary'], ['aria-label', 'Help']].forEach(function (a) { box.setAttribute(a[0], a[1]); });
    box.innerHTML = '<style>' + CSS + '</style><button type="button" class="help-dock-g" data-dock="full" aria-expanded="false">Full height</button>' +
      '<div class="help-dock-h"><h2 id="help_dock_t" tabindex="-1"></h2><button type="button" class="wts-b" data-dock="search" aria-expanded="false">Search</button><button type="button" class="wts-b wts-b--ic" data-dock="close" aria-label="Close help" title="Close help"><span aria-hidden="true">×</span></button></div>' +
      '<div class="help-dock-s" data-r="s" hidden><input type="search" data-r="q" aria-label="Search the help" placeholder="Search the help" autocomplete="off" spellcheck="false"><div class="help-dock-r" data-r="l" role="group" aria-label="Search results"></div></div>' +
      '<div class="help-dock-n" data-r="n" role="group" aria-label="Sections"></div><div class="help-dock-w" data-r="w" hidden></div><div class="help-dock-b" data-r="b" tabindex="0" role="region" aria-labelledby="help_dock_t"></div>' +
      '<div class="help-dock-f"><button type="button" class="wts-b" data-dock="up"></button><button type="button" class="wts-b" data-dock="page">Open as a page</button><button type="button" class="wts-b" data-dock="print">Print</button></div>';
    box.addEventListener('click', click);
    box.addEventListener('keydown', function (e) {      // keys of the running model (Space, E, S …) do not leave the panel
      if (e.key === 'Escape') { e.preventDefault(); var s = el('s'); if (!s.hidden && s.contains(D.activeElement)) { find(false); q('[data-dock=search]', box).focus(); } else close(); }
      else if (e.target === el('q') && e.key === 'Enter') { var b = q('button', el('l')); if (b) { e.preventDefault(); b.click(); } }
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    });
    box.addEventListener('input', function (e) { e.stopPropagation(); if (e.target === el('q')) results(); });
    box.addEventListener('change', function (e) { e.stopPropagation(); });
    var m = q('.main'); if (m && m.parentNode) m.parentNode.insertBefore(box, m.nextSibling); else D.body.appendChild(box);
    return box;
  }
  function show(c, top) {
    cur = c; var b = el('b'), n = el('n');
    q('#help_dock_t', box).textContent = c.title;
    b.innerHTML = (c.route !== 'start' && !H.KINDS[c.route] && c.route !== route() ? '<p><button type="button" class="help-a" data-help-open="' + H.esc(c.route) + '">Open this page →</button></p>' : '') +
      c.secs.map(function (s) { return '<section data-sec="' + s.id + '"><h3>' + H.esc(s.t) + '</h3>' + s.h + '</section>'; }).join('') + (c.rel || '');
    n.innerHTML = c.secs.length > 1 ? c.secs.map(function (s, i) { return '<button type="button" data-dock="sec" data-v="' + s.id + '"' + (i ? '' : ' aria-current="true"') + '>' + H.esc(s.t) + '</button>'; }).join('') : ''; n.hidden = c.secs.length < 2;
    var u = q('[data-dock=up]', box); u.innerHTML = '<span>← ' + H.esc(c.up[1]) + '</span>'; u.title = c.up[1]; u.setAttribute('data-v', c.up[0]);
    exBtn(); if (top !== false) b.scrollTop = 0;
  }
  function exBtn() {
    var x = box && cur && q('[data-help-ex]', box); if (!x) return; var mine = cur.route === route(), k = mine && kept()[place0()]; x.disabled = !mine; x.textContent = k ? 'Put my values back' : 'Load this example';
    var p = q('.hd-ex', box); if (!p) { p = D.createElement('p'); p.className = 'hd-ex help-note'; x.parentNode.parentNode.insertBefore(p, x.parentNode.nextSibling); }
    p.textContent = !mine ? '' : !k ? 'Your own values are kept and come back when you leave the page.' : asLoaded(k) ? 'The example stands in the fields of this page. Your own values come back with this button, or when you leave the page. Until then Save and reports take the example.' :
      'You changed the example, so it stays. The values you had before are still kept: this button brings them back.';
  }
  function light(o) {                                 // the line of the field, the line of the view
    [].forEach.call(box.querySelectorAll('.is-lit'), function (x) { x.classList.remove('is-lit'); });
    var b = el('b'), w = el('w'), f = null, id = o && o.field, li = null; w.hidden = true; w.innerHTML = '';
    if (id) { f = q('[data-help-f="' + id + '"]', b) || q('[data-help-f="' + id.replace(/_?\d+$/, function (m) { return m.replace(/\d+/, '1'); }) + '"]', b); if (f) { f.classList.add('is-lit'); if (q('dd', f) && (f.offsetTop < b.scrollTop || f.offsetTop + f.offsetHeight > b.scrollTop + b.clientHeight)) { w.innerHTML = '<b>' + H.esc(txt(q('.help-fb', f) || q('dt', f))) + '</b><br>' + q('dd', f).innerHTML; w.hidden = false; } } }
    if (o && o.lit && !f) { var t = low(o.lit).replace(/^[①-⑨]\s*/, ''); li = t.length > 2 ? [].filter.call(b.querySelectorAll('[data-sec=quick] li'), function (x) { return low(x.textContent).indexOf(t) !== -1; })[0] : null; if (li) { li.classList.add('is-lit'); if (li.offsetTop + li.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = Math.max(0, li.offsetTop - 40); } }
  }
  function jump(id) { var b = el('b'), s = q('[data-sec="' + id + '"]', b); if (!s) return; b.scrollTop = s.offsetTop - 8; spy(id); }
  function spy(id) { [].forEach.call(el('n').children, function (x) { if (x.getAttribute('data-v') === id) { x.setAttribute('aria-current', 'true'); var n = el('n'); if (x.offsetLeft < n.scrollLeft || x.offsetLeft + x.offsetWidth > n.scrollLeft + n.clientWidth) n.scrollLeft = x.offsetLeft - 20; } else x.removeAttribute('aria-current'); }); }

  // where it stands: beside the page; under 760 px a sheet; over a dialog on top of it (a modal <dialog>: as a second one)
  function place(over) {
    var w = G.innerWidth || 1280, fs = D.fullscreenElement, lies = !!fs || !!(over && over.matches && over.matches(SOLID)), m = on && (fs ? !fs.contains(box) || !!$('help_dock_dlg') : lies && over.localName === 'dialog'), dl = $('help_dock_dlg'), g = $('pgBody');
    sheet = w < 760 || lies && !fs && w < 1000;      /* no room beside a drawer or a dialog: from the bottom, so that what the text names stays in sight */ box.classList.toggle('is-sheet', sheet); box.classList.toggle('is-full', sheet && fullH); box.classList.toggle('is-over', lies); box.classList.toggle('is-left', lies && !!over && over.id === 'prism_tools_drawer');      // the drawer stands at the right: the panel beside it
    var fb = q('[data-dock=full]', box); fb.setAttribute('aria-expanded', sheet && fullH ? 'true' : 'false'); fb.textContent = fullH ? 'Half height' : 'Full height';
    if (m && !dl) { dl = D.createElement('dialog'); dl.id = 'help_dock_dlg'; dl.className = 'rp-skip'; dl.setAttribute('aria-label', 'Help'); dl.setAttribute('data-rp-nosnap', ''); D.body.appendChild(dl); dl.appendChild(box); try { dl.showModal(); } catch (x) { dl.setAttribute('open', ''); } dl.addEventListener('cancel', function (e) { e.preventDefault(); close(); }); dl.addEventListener('click', function (e) { if (e.target === dl) close(); }); }
    else if (!m && dl) home(dl);
    var mn = q('.main'); if (mn) mn.classList.toggle('is-helped', on && !sheet && !lies && w - Math.max(320, Math.min(400, w - 700)) < 760);
    if (G.WTS_sidebar && G.WTS_sidebar.hold) { var h = on && !sheet && w < 1600 && !lies; if (h !== held) { held = h; G.WTS_sidebar.hold(h); } }
    if (g && g.style) { var p = on && sheet && !lies ? box.offsetHeight + 'px' : ''; g.style.paddingBottom = p; g.style.scrollPaddingBottom = p; }
  }
  var held = false;
  function home(dl) { var m = q('.main'), n = m && m.nextSibling; if (m && m.parentNode) m.parentNode.insertBefore(box, n === box ? box.nextSibling : n); else D.body.appendChild(box); try { dl.close(); } catch (x) { /* not modal */ } dl.remove(); }
  function sync() { var b = $('pgHelpBtn'); if (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); b.setAttribute('aria-controls', 'help_dock'); } }
  function fit() { if (G.WTS_ui && G.WTS_ui.refit) G.WTS_ui.refit(); else if (G.dispatchEvent && G.Event) G.dispatchEvent(new G.Event('resize')); }

  function open(key, o) {
    if (!HAS) return false; o = o || {}; var r = o.auto || resolve(), want = key || r.key, c = card(want); if (!c && !key) c = card(want.split(':')[0]); if (!c) return false;
    make(); var was = on; pin = key && c.key !== (card(r.key) || {}).key ? r : null; on = true;
    if (!was) { opener = D.activeElement && D.activeElement !== D.body && !box.contains(D.activeElement) ? D.activeElement : last || $('pgHelpBtn'); fullH = false; }
    box.hidden = false; place(r.over); show(c); if (!pin) light(r); sync(); if (H.pref) H.pref('wtspref_help_last', H.KINDS[c.route] ? '' : c.route);
    if (o.section && !H.topicOfKey(C().guides[c.route], o.section)) jump({ inputs: 'fields', results: 'marks', steps: 'quick', tips: 'problems', what: 'about', when: 'about', refs: 'std' }[o.section] || o.section);
    if (o.field) light({ field: o.field });
    if (o.focus !== false) q('#help_dock_t', box).focus({ preventScroll: true });
    if (!was) fit();
    return true;
  }
  function close(quiet) {
    if (!on) return false; on = false; var dl = $('help_dock_dlg'), inside = box.contains(D.activeElement); place(null); if (dl) home(dl); box.hidden = true; box.classList.remove('is-over'); find(false); sync(); fit(); cur = null;
    if (!quiet && inside) { var b = opener && vis(opener) ? opener : last && vis(last) ? last : $('pgHelpBtn'); if (b && b.focus) b.focus({ preventScroll: true }); }
    opener = null; return true;
  }
  function toggle() {                                 // ? and F1
    if (!HAS || route() === 'help') return false;
    var now = card(resolve().key); if (on && !pin && (!now || !cur || now.key === cur.key)) return close();      // something else is open by now (a dialog opened by a key): its help first, the next F1 closes
    if (on) { pin = null; var r = resolve(), c = card(r.key); if (c) { place(r.over); show(c); light(r); } return true; }
    return open();
  }
  // A topic the user opened himself (a link, a search result, one level up) stays until he goes to another step, tab or field of the page. A menu of the header does not count.
  function moved(r) { return r.over !== pin.over ? !r.over : r.key !== pin.key || r.at !== pin.at || !!r.field && r.field !== pin.field; }
  var due = 0;
  function follow() {                                 // after a press, a focus or a change of the page: once, in the next frame
    if (!on || due) return; due = 1;
    (G.requestAnimationFrame || function (f) { f(); })(function () {
      due = 0; if (!on) return; var r = resolve(); place(r.over); if (pin && !moved(r)) return; pin = null;
      var c = card(r.key); if (c && (!cur || c.key !== cur.key)) show(c); if (c) { light(r); exBtn(); } else close();
    });
  }
  function find(s) { if (!box) return; var h = el('s'); h.hidden = !s; q('[data-dock=search]', box).setAttribute('aria-expanded', s ? 'true' : 'false'); if (s) { el('q').value = ''; results(); el('q').focus(); } }
  function results() {
    var v = el('q').value, l = el('l'); res = v.trim() ? H.search(v).slice(0, 12) : [];
    l.innerHTML = res.length ? res.map(function (r, i) { return '<button type="button" data-dock="hit" data-v="' + i + '">' + H.results(r) + '</button>'; }).join('') : v.trim() ? '<p class="help-note">No help topic matches.</p>' : '';
  }
  function go(key, section) {                         // a link, a search result, one level up
    var k = key.split(':'); if (key === 'landing' || !card(key)) { close(true); H.openPage(k[0], { section: k[1] || section }); return; }
    open(key, { section: section });
  }

  // ── the example ──────────────────────────────────────────────────────
  // What the example replaced is kept per well and page, on the device: {"<well>|<route>": {calc, had, l: [{id, v, b, c}], n: {id: value}}}.
  //   v, b, sys   the shown value and the exact one behind it (WTS_units.entryNow), in the unit system of then; c the value in field units; n the example, in field units
  //   had         the page had a result in the Quick Report before the example. Without one none is left behind
  // The page or the well is left with the example untouched → the values of before go back first ('wts:page-leave', 'pagehide'), so autosave, Quick Report and
  // the parked well never hold it. An example that was changed is the user's own work: it stays, and the button still has the values of before.
  // A record that is still there when a page opens (the app was stopped) is put back then.
  var KEEP = 'wtspref_help_ex', mem = null, here = '', busy = false, was = null, drop = '';
  function kept() { if (!mem) { try { mem = JSON.parse(H.pref(KEEP) || '{}') || {}; } catch (x) { mem = {}; } } return mem; }
  function keep(k, r) { var m = kept(); if (r) m[k] = r; else delete m[k]; if (H.pref) H.pref(KEEP, JSON.stringify(m)); }
  function wells() { return G.WTS_wells || {}; }
  function place0() { var w = ''; try { w = wells().active ? wells().active() : ''; } catch (x) { w = ''; } return (w || '') + '|' + route(); }
  function sys() { var U = G.WTS_units; return U && U.getSystem ? U.getSystem() : ''; }
  function val(e) { return e.type === 'checkbox' ? e.checked : e.value; }
  function canon(fn) { var U = G.WTS_units; return U && U.runCanonical ? U.runCanonical(fn) : fn(); }
  function nowOf(ids) { return canon(function () { var o = {}; ids.forEach(function (id) { var e = $(id); if (e) o[id] = val(e); }); return o; }); }
  function asLoaded(r) { var ids = Object.keys(r.n), o = nowOf(ids); return ids.every(function (id) { return o[id] === r.n[id]; }); }
  function fire(e, both) { e.dispatchEvent(new G.Event('input', { bubbles: true })); if (both) e.dispatchEvent(new G.Event('change', { bubbles: true })); }
  function calc(n) { if (!n) return; var b = [].filter.call(D.querySelectorAll('#pgBody button[onclick]'), function (y) { return y.getAttribute('onclick').indexOf(n + '(') === 0; })[0]; if (b) b.click(); else if (typeof G[n] === 'function') G[n](); }      // the page's own button: it also takes the mark of an old result away
  function snaps() { try { return JSON.parse(G.localStorage.getItem('wts_report_snapshots') || '{}') || {}; } catch (x) { return {}; } }
  function unsnap(r) {                                // the Quick Report had no result of this page
    var s = snaps(); if (!s[r] || !G.WTS_lsSet) return; delete s[r]; G.WTS_lsSet('wts_report_snapshots', JSON.stringify(s));
    D.dispatchEvent(new G.CustomEvent('wts:project-changed', { detail: { source: 'help', keys: ['wts_report_snapshots'] } }));
  }
  function putBack(k, r) {                            // the values of before, exact in both unit systems
    var U = G.WTS_units; busy = true;
    try {
      r.l.forEach(function (v) {
        var e = $(v.id); if (!e) return; if (e.type === 'checkbox') { e.checked = v.v; fire(e, true); return; }
        if (r.sys === sys()) { if (v.b && U && U.entryBack) { U.entryBack(e, true, v.b); return; } e.value = v.v; }
        else if (v.c === '' || !(U && U.applyCanonical) || U.applyCanonical(e, +v.c) === null) e.value = v.c;
        fire(e, true);
      });
    } finally { busy = false; }
    keep(k, null);
  }
  function leave(e) {                                 // with the page of the example still standing
    var k = place0(), r = kept()[k], S = G.WTS_state; if (!r || busy || !asLoaded(r)) return false;
    putBack(k, r);
    if (r.had || e === true) calc(r.calc);
    if (r.had) { if (G.WTS_snapshotNow) G.WTS_snapshotNow(); }
    else { unsnap(route()); drop = k; if (was && was.k === k && S) was.n.forEach(function (n) { if (n in was.s) S[n] = was.s[n]; else delete S[n]; }); }
    was = null; return true;
  }
  function opened() {                                 // a page stands: another one, or the same drawn again
    var k = place0(), d = drop, r; drop = ''; if (d && d.split('|')[0] === k.split('|')[0]) unsnap(d.split('|')[1]);
    if (k === here) return; here = k; r = kept()[k]; if (r && !mine[k]) leave(true);
  }
  var mine = {};                                      // loaded in this visit
  function example() {
    var U = G.WTS_units, x = cur && cur.ex, k = place0(), r = kept()[k], l, S = G.WTS_state || {}, say = G.WTS_ui && G.WTS_ui.say ? G.WTS_ui.say : function () {};
    if (cur.route !== route()) return;
    if (r) { putBack(k, r); calc(r.calc); exBtn(); say('Your values are back'); return; }
    l = Object.keys(x.set).map(function (id) { var e = $(id); return e ? { id: id, v: val(e), b: e.localName === 'input' && e.type !== 'checkbox' && U && U.entryNow ? U.entryNow(e) : null } : null; }).filter(Boolean); if (!l.length) return;
    var c = nowOf(l.map(function (v) { return v.id; })); l.forEach(function (v) { v.c = c[v.id]; });
    was = { k: k, s: {} }; Object.keys(S).forEach(function (n) { was.s[n] = S[n]; }); mine[k] = 1; r = { sys: sys(), calc: x.calc || '', had: !!snaps()[cur.route], l: l, n: {} }; busy = true;
    try { l.forEach(function (v) { var e = $(v.id), n = x.set[v.id]; if (e.type === 'checkbox') { e.checked = !!n; fire(e, true); return; } if (e.localName !== 'input' || !(U && U.applyCanonical && typeof n === 'number' && U.applyCanonical(e, n) !== null)) e.value = String(n); fire(e, true); }); }
    finally { busy = false; }
    r.n = nowOf(l.map(function (v) { return v.id; })); keep(k, r); calc(x.calc); was.n = Object.keys(S).filter(function (n) { return S[n] !== was.s[n] && n !== 'units'; }); exBtn(); say('The example is loaded');
  }

  function click(e) {
    var t = e.target; if (!t || !t.closest) return; var b = t.closest('button'); if (!b || !box.contains(b)) return; e.stopPropagation();
    var a = b.getAttribute('data-dock'), v = b.getAttribute('data-v'), r;
    if (a === 'close') close(); else if (a === 'search') find(el('s').hidden); else if (a === 'sec') jump(v); else if (a === 'up') go(v);
    else if (a === 'full') { fullH = !fullH; place(resolve().over); }
    else if (a === 'page') { r = { s: cur.route, id: cur.key.indexOf(':') < 0 ? '' : cur.id }; close(true); H.openPage(r.s, { section: r.id }); }
    else if (a === 'print') { if (H.print) H.print('card:' + cur.key, { images: false }); }
    else if (a === 'hit') { r = res[+v]; find(false); if (r.kind === 'guide') { var s = String(r.sec || '').replace(/^([^-]+)-?/, '$1-').split('-'), g = C().guides[r.route], pt = arr(g.topics || g.parts).filter(function (x) { return x && (r.sec === x.id || String(r.sec).indexOf(x.id + '-') === 0); })[0]; go(r.route + (pt ? ':' + pt.id : ''), pt ? String(r.sec).slice(pt.id.length + 1) : s[0]); } else go({ scenario: 'fs' }[r.kind] ? 'fs:' + r.id : r.kind + ':' + r.id); }
    else if (b.hasAttribute('data-help-go')) { var h = b.getAttribute('data-help-go'), z = b.getAttribute('data-help-sec'); go(h + (z ? ':' + z : ''), z); }
    else if (b.hasAttribute('data-help-open')) { if (G.WTS_nav) G.WTS_nav(b.getAttribute('data-help-open')); }
    else if (b.hasAttribute('data-help-ex')) example();
    else if (b.hasAttribute('data-help-field')) { var f = $(b.getAttribute('data-help-field')); if (f && G.WTS_panes) { if (sheet && fullH) { fullH = false; place(resolve().over); } G.WTS_panes.reveal(f, { ring: true }); last = f; if (pin) pin = resolve(); light({ field: f.id }); } else if (!f && G.WTS_ui && G.WTS_ui.say) G.WTS_ui.say('This field is not on the page now'); }
  }

  H.resolve = resolve;
  H.dock = { open: open, close: close, isOpen: function () { return on; }, topic: function () { return cur ? cur.key : null; }, toggle: toggle, secs: function (k) { var c = card(k); return c ? c.secs : null; }, card: card };
  if (!HAS) return;
  D.addEventListener('focusin', function (e) { var b = $('pgBody'), t = e.target, u = t && t.closest && t.closest('.wts-ue'); if (u && u.__wtsFor) t = u.__wtsFor; if (b && t && b.contains(t)) { last = t; follow(); } });      // the box with the units belongs to its field
  D.addEventListener('click', function (e) { var b = $('pgBody'), t = e.target; if (on && t && t.closest && t.closest('#wts_dec_comma')) again(); if (b && t && t.closest && b.contains(t)) last = t.closest('.wts-u') && t.closest('.wts-u').previousElementSibling || t.closest('input,select,textarea,button,[role=tab],summary,label,canvas,.card,.rbox') || t; follow(); });
  ['wts:pane-changed', 'fullscreenchange'].forEach(function (t) { D.addEventListener(t, follow); });
  if (G.addEventListener) ['prism:step-changed', 'prism:tab-open'].forEach(function (t) { G.addEventListener(t, follow); });      // a page also changes its step by itself: ▶ Analyse goes to the fit
  D.addEventListener('h2oil:pagechange', function (e) { last = null; opened(); if (route() !== 'prism' && $('prism_tools_drawer') && G.PRiSM_closeTools) G.PRiSM_closeTools(); if (!on) return; if (((e && e.detail && e.detail.page) || route()) === 'help') close(true); else { pin = null; find(false); follow(); } });
  function again() { if (on && cur) { var c = card(cur.key), t = el('b').scrollTop; if (c) { show(c, false); el('b').scrollTop = t; if (!pin) light(resolve()); } } }
  D.addEventListener('wts:unit-system-changed', again);
  D.addEventListener('wts:page-leave', leave);
  D.addEventListener('wts:well-changed', function (e) { var l = e && e.detail && e.detail.list, m = kept(); if (Array.isArray(l) && l.length) Object.keys(m).forEach(function (k) { if (!l.some(function (w) { return w.id === k.split('|')[0]; })) keep(k, null); }); });      // a number of a deleted well is used again
  ['wts:project-new', 'wts:project-loaded'].forEach(function (t) { D.addEventListener(t, function (e) { if (!(e && e.detail && e.detail.source === 'well') && Object.keys(kept()).length) { mem = {}; if (H.pref) H.pref(KEEP, '{}'); } }); });      // another project: other values
  if (G.addEventListener) G.addEventListener('pagehide', function () { if (leave() && G.WTS_pageAutosave) G.WTS_pageAutosave.flush(); });
  if (G.addEventListener) G.addEventListener('resize', function () { if (on && !box.classList.contains('is-over')) place(null); });
})();

// === SELF-TEST ===
(function () {
  var H = ((typeof window !== 'undefined') ? window : globalThis).WTS_help;
  if (!H || !H.dock || typeof H.resolve !== 'function') throw new Error('[49-calc-help-dock] self-test: API missing');
})();
