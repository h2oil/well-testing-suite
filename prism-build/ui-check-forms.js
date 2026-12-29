// prism-build/ui-check-forms.js — the parts --layout, --keys, --tasks, --access and --app of ui-check.js (docs/UI-PLAN.md 8.2 to 8.4).
// Limits and what is known of pages that wait for their new form: tests/_ui63-limits.js. Each part returns 0 or 1.
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./pw-session');
const TABS = require('./ui-check-tabs.js');

module.exports = function (T) {                         // T: arg, flag, SEED, doStep, routesOf of ui-check.js
  const { arg, flag, SEED, doStep, routesOf } = T;
  const LIM = require('./tests/_ui63-limits.js'), CASES = require('./tests/_ui63-cases.js');
  const only = arg('--route') ? arg('--route').split(',') : null, shots = arg('--shots');
  const page = () => fs.readFileSync(arg('--new', path.join(P.ROOT, P.PAGE)), 'utf8');
  const sizeOf = (t) => t.split('x').map(Number);
  const say = (s) => console.log(s);
  // the tabs a page draws itself: each one opened and handed to visit(name); how many were opened is told at the end, too few is a fault
  let OWN = {};
  const own = async (J, p, r, visit, still) => { const o = await TABS.walk([p], r, (ms) => p.waitForTimeout(still ? 260 : Math.min(ms, 150)), visit);      // still: wait until buttons that change their colour or go out of sight in 0.15 s have done it
    OWN[r] = Math.max(OWN[r] || 0, o.n); o.bad.forEach((t) => J.fail(r, 'tabs', Object.values(p.viewportSize()).join('x'), t)); };

  // opens the page once per kind of pointer; a route is filled once and then looked at in every size
  async function open(browser, base, o) {
    const s = await P.freshSession(browser, { base, viewport: { width: o.w, height: o.h }, phone: !!o.touch, seed: Object.fromEntries(Object.entries(Object.assign({}, SEED, { wts_unit_system: o.sys || 'imperial' }, o.seed || {})).filter((x) => x[1] !== null)), contextOptions: o.ctx });      // null = no choice stored
    s.page.setDefaultTimeout(20000); return s;
  }
  async function fill(s, r) {
    const C = CASES[r] || {}; await P.navTo(s, r);
    if (!(C.skip || []).includes('calc')) { await s.page.evaluate(doStep, { step: 'calc' }); await s.page.waitForTimeout(150); }
    for (const x of C.own || []) { await s.page.evaluate(doStep, { step: null, js: x[1] }); await s.page.waitForTimeout(Math.min(C.wait || 400, 1500)); }
    if (r === 'prism') { await s.page.waitForFunction(() => document.querySelector('#prism_analyse_progress.is-done, #prism_analyse_progress[style*="none"]') !== null, null, { timeout: 8000 }).catch(() => {}); await s.page.evaluate(() => { const x = document.getElementById('prism_analyse_close'); if (x) x.click(); }); }      // its progress box stays open over the page until it is closed
  }
  const tabsOf = (p) => p.evaluate(() => (window.WTS_panes ? window.WTS_panes.list().map((l) => ({ key: l.key, ids: l.ids, now: l.id, sub: l.sub })) : []));

  // ── what is known: a page that waits for its new form may have as many findings of a kind as today, never more ──
  function Judge(part) {
    const bad = [], seen = {}, known = (LIM.known || {})[part] || {};
    return {
      add(route, kind, where, what) { const k = route + '|' + kind; (seen[k] = seen[k] || {}); (seen[k][what] = seen[k][what] || []).push(where); },
      fail(route, kind, where, what) { bad.push({ route, kind, where, what }); },
      end(name) {
        const out = {};
        Object.keys(seen).forEach((k) => {
          const [route, kind] = k.split('|'), list = Object.keys(seen[k]), lim = ((known[route] || known['*'] || {})[kind]) || 0;
          (out[route] = out[route] || {})[kind] = list.length;
          if (list.length > lim) list.slice(0, flag('--verbose') ? 200 : 6).forEach((w) => bad.push({ route, kind, where: seen[k][w][0] + (seen[k][w].length > 1 ? ' and ' + (seen[k][w].length - 1) + ' more' : ''), what: w + (lim ? '   (' + list.length + ', known ' + lim + ')' : '') }));
        });
        if (arg('--out')) fs.writeFileSync(arg('--out'), JSON.stringify({ found: out, bad }, null, 1));
        const by = {}; bad.forEach((b) => { (by[b.route] = by[b.route] || []).push(b); });
        Object.keys(by).forEach((r) => { say('FAIL ' + r + ' (' + by[r].length + ')'); by[r].slice(0, flag('--verbose') ? 400 : 8).forEach((b) => say('     ' + b.kind + ' · ' + b.where + ' · ' + b.what)); });
        say('[note] ' + TABS.sum(OWN)); OWN = {};
        say(bad.length ? '[FAIL] ' + name + ': ' + bad.length + ' findings on ' + Object.keys(by).length + ' pages' : '[ok] ' + name);
        return bad.length ? 1 : 0;
      },
    };
  }

  // ── in the page: everything of 8.2 for the form the page has now ──
  // a tab is taken by the limit of its page unless it has a line of its own (_ui63-limits.js)
  function measure(o) {
    const g = document.getElementById('pgBody'), m = document.querySelector('.main'), out = [], W = innerWidth, H = innerHeight, touch = o.touch;
    const add = (k, t) => out.push([k, t]), name = (e) => (e.id || (e.getAttribute('aria-label') || '').slice(0, 30) || (e.closest('.fg-item') && e.closest('.fg-item').querySelector('label') || {}).textContent || e.textContent.trim().slice(0, 30) || e.className || e.tagName).toString().slice(0, 44).trim();
    const vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 1 && q.height > 1 && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) && !e.closest('.wts-pane-off,[data-pane-off],[hidden]'); };
    const floats = (e) => { for (let x = e; x && x !== m; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return true; return false; };
    const slides = (e) => { for (let x = e.parentElement; x && x !== g && x !== m; x = x.parentElement) { const s = getComputedStyle(x).overflowX; if (/auto|scroll|hidden|clip/.test(s)) return x; } return null; };
    const over = g.scrollWidth - g.clientWidth; if (over > 1) { const far = [...g.querySelectorAll('*')].filter((e) => vis(e) && !slides(e) && e.getBoundingClientRect().right > g.getBoundingClientRect().left + g.clientWidth + 1).slice(-1)[0]; add('sideways', 'the page is ' + over + ' px too wide' + (far ? ' (' + name(far) + ')' : '')); }
    if (document.documentElement.scrollWidth > W + 1) add('sideways', 'the window is ' + (document.documentElement.scrollWidth - W) + ' px too narrow for the app');
    const ph = document.querySelector('.page-header'); if (ph.scrollWidth > ph.clientWidth + 1) add('sideways', 'the header is ' + (ph.scrollWidth - ph.clientWidth) + ' px too wide');
    const isCtl = 'button,input:not([type=hidden]):not([type=file]),select,textarea,a[href],[role=tab]', ctl = [...m.querySelectorAll(isCtl)].filter(vis), box = (e) => e.getBoundingClientRect();
    // outside their card, one over the other
    ctl.forEach((e) => { const c = e.closest('.card,.rbox,.page-header') || g; if (!g.contains(e) && !c.matches('.page-header')) return; if (slides(e)) return; const q = box(e), b = box(c); if (q.right > b.right + 1 || q.left < b.left - 1) add('outside', name(e) + ' stands ' + Math.round(Math.max(q.right - b.right, b.left - q.left)) + ' px outside its card'); });
    const flat = ctl.filter((e) => !e.closest('.wts-p,.wts-msg,.pg-rest,.pg-rest2,canvas') && !e.matches('.wts-u,.wts-tabs-n,.dc-fav') && !(e.matches('a') && getComputedStyle(e).display === 'inline') && !slides(e) && !floats(e)); const R = flat.map(box);
    for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) { const a = R[i], b = R[j]; if (b.top >= a.bottom - 2 || a.top >= b.bottom - 2 || b.left >= a.right - 2 || a.left >= b.right - 2) continue; if (flat[i].contains(flat[j]) || flat[j].contains(flat[i]) || g.contains(flat[i]) !== g.contains(flat[j])) continue;      // what is scrolled out of the page lies under the header, not on it
      add('overlap', name(flat[i]) + ' and ' + name(flat[j]) + ' lie over each other'); }
    // a block of an open view that begins right of its box (columns that run on in a box of fixed height): no wheel and no finger reaches it
    [...g.querySelectorAll('.rbox,.card,canvas,table')].filter(vis).forEach((e) => { for (let x = e.parentElement; x && x !== g; x = x.parentElement) { const s = getComputedStyle(x).overflowX; if (/auto|scroll/.test(s)) break; if (/hidden|clip/.test(s) && box(e).left >= box(x).right - 2) { add('reach', name(e) + ' stands ' + Math.round(box(e).left - box(x).right) + ' px right of its box'); break; } } });
    // text that is cut
    const tip = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (x.title) return true; return false; }, shows = (e) => tip(e) && !e.closest('button,a,label,canvas');      // the kit shows it in the reminder line
    [...m.querySelectorAll('h2,h3,p,span,b,td,th,label,button,div')].forEach((e) => { if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return; const s = getComputedStyle(e); if (!/hidden|clip/.test(s.overflowX) || !vis(e) || e.closest('.wts-vh,.wts-pane-off') || e.offsetWidth < 4) return; if (e.scrollWidth <= e.clientWidth + 1) return; e.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); if (e.id === 'pgSub' || (e.id === 'pgTitle' && e.classList.contains('is-short'))) return; if (!tip(e) && !(touch && shows(e))) add('cut', '"' + e.textContent.trim().slice(0, 40) + '" is cut and has no tooltip'); else if (touch && !shows(e)) add('cut-touch', '"' + e.textContent.trim().slice(0, 40) + '" is cut, a press does not show it'); });
    if (!o.help && W >= 1280 && (document.getElementById('wts_well_select') || { offsetWidth: 0 }).offsetWidth <= 130) {      // a well with a long name takes the room of the title: its short form is wanted then
      const h = document.getElementById('pgTitle'); if (h.scrollWidth > h.clientWidth + 1 || h.classList.contains('is-short')) add('title', 'the title is cut'); }
    // a number that does not fit its field
    const cv = measure.cv || (measure.cv = document.createElement('canvas').getContext('2d'));
    [...g.querySelectorAll('input[type=number],input[type=text]')].filter(vis).forEach((e) => { const s = getComputedStyle(e); cv.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; const v = window.WTS_units.displayValue ? window.WTS_units.displayValue(e) || e.value : e.value; if (!v || !/^[-+\d.,eE]+$/.test(v)) return; const need = cv.measureText(v).width, arrows = !touch && e.type === 'number' && s.appearance !== 'textfield' ? 15 : 0, have = e.offsetWidth - arrows - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n + parseFloat(s[k]), 0); if (need > have + 1) add('number', name(e) + ' ' + v + ' does not fit (' + Math.round(have) + ' px)'); });
    // a list of a rebuilt module whose chosen text holds a number: "SCH 4" for SCH 40 would be read as another size
    [...g.querySelectorAll('[data-wts-pane] select,.wts-strip select')].filter(vis).forEach((e) => { const t = e.selectedIndex >= 0 ? e.options[e.selectedIndex].text.trim() : ''; if (!/\d/.test(t) || t.length > 12) return; const s = getComputedStyle(e); cv.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; const have = e.offsetWidth - 20 - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n + parseFloat(s[k]), 0); if (cv.measureText(t).width > have + 1) add('list', name(e) + ' ' + t + ' does not fit (' + Math.round(have) + ' px)'); });
    // names and values of the curves of a chart, and a reading under a set value: a tooltip is no cure
    // the closed line of a fold keeps inside its box: what does not fit is cut with dots, it never runs over the next fold
    [...g.querySelectorAll('.wts-fold-b[aria-expanded=false]')].filter(vis).forEach((b) => { const v = b.querySelector('.wts-fold-v'); if (!v || !v.textContent.trim()) return; const r = v.getBoundingClientRect(), q = b.getBoundingClientRect(), hid = getComputedStyle(v).overflowY !== 'visible'; if (r.bottom > q.bottom + 1 || r.top < q.top - 1 || (!hid && v.scrollHeight > b.clientHeight + 1)) add('fold', 'the text of the closed fold "' + b.textContent.trim().slice(0, 40) + '" runs out of its box'); });
    [...g.querySelectorAll('.wtsl-cht .l>span,.wts-now')].filter(vis).forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) add('legend', '"' + e.textContent.trim().slice(0, 60) + '" is cut'); });
    [...g.querySelectorAll('.wts-strip .fg-item')].filter(vis).forEach((c) => { const i = c.querySelector('input[data-wts-unit-cat]'); if (i && window.WTS_units.label(i.getAttribute('data-wts-unit-cat')) && !c.querySelector('.wts-u,.wts-u0') && !c.hasAttribute('data-say')) add('unit', name(i) + ' shows no unit'); });
    // a short name of the strip that is squeezed, also one of no width at all (the look at cut texts passes over those)
    [...g.querySelectorAll('.wts-strip .fg-item')].filter(vis).forEach((c) => { const l = c.querySelector('label'); if (l && l.scrollWidth > l.clientWidth + 1) add('strip', 'the name ' + (l.getAttribute('data-short') || name(l)) + ' is cut'); });
    // a page in the frame of WTS_pageKit (6.6), with tabs or without, one calculator or several cards: nothing got lost, no old button in sight, the names of the
    // fields are whole, and on a wide page every result stands beside its fields
    const F = window.WTS_pageKit && window.WTS_pageKit.get(); if (F) {
      if (F.lost.length) add('frame', 'fields that its table does not name: ' + F.lost.join(' '));
      [...g.querySelectorAll('button[onclick]')].filter((e) => /^\s*(window\.)?calc[A-Z]/.test(e.getAttribute('onclick')) && vis(e) && F.live && F.live.some((x) => e.getAttribute('onclick').indexOf(x[0] + '(') >= 0)).forEach((e) => add('frame', 'the old button ' + name(e) + ' is in sight'));
      [...g.querySelectorAll('.wts-line>.fg-item>label')].filter(vis).forEach((l) => { if (l.scrollHeight > l.clientHeight + 3) add('frame', 'the name ' + (l.getAttribute('data-short') || l.textContent.trim()).slice(0, 40) + ' needs more than two lines'); });
      if (W >= 1280 && !o.help) F.sides().filter((x) => vis(x)).forEach((x) => { const a = x.querySelector('.wts-in'), b = x.querySelector('.wts-out'); if (a && b && b.offsetHeight > 4 && a.offsetHeight > 4 && box(b).top >= box(a).bottom - 2) add('frame', 'the result stands under its fields: ' + (x.closest('.card') || x).textContent.trim().slice(0, 30)); });
    }
    // lists of tabs
    [...m.querySelectorAll('[role=tablist]')].filter(vis).forEach((l) => { if (!l.getAttribute('aria-label') && !l.getAttribute('aria-labelledby')) add('tablist', 'a list of tabs has no name: ' + l.textContent.trim().slice(0, 40)); if (l.classList.contains('wts-tabs')) { if (l.scrollWidth > l.clientWidth + 1 && H > 520 && [...l.parentElement.children].some((x) => x !== l && vis(x) && Math.abs(box(x).top - box(l).top) < 8)) add('tablist', 'the tabs do not fit beside the tools'); [...l.querySelectorAll('.wts-tab')].forEach((t) => { if (!t.getAttribute('data-help')) add('tab-help', 'tab "' + t.textContent.trim() + '" has no help'); }); } });
    // menus a page makes as a fold: opened, they stand on the page
    [...g.querySelectorAll('details')].filter((d) => vis(d) && !d.open).forEach((d) => { const p = [...d.children].find((c) => c.localName !== 'summary' && getComputedStyle(c).position === 'absolute'); if (!p) return; d.open = true; d.dispatchEvent(new Event('toggle')); const q = box(p), b = box(g); if (q.width && (q.left < b.left - 1 || q.right > b.right + 1)) add('outside', 'the menu ' + d.querySelector('summary').textContent.trim() + ' opens ' + Math.round(Math.max(b.left - q.left, q.right - b.right)) + ' px outside the page'); d.open = false; });
    // sizes of controls and letters
    ctl.forEach((e) => { if (e.matches('input[type=checkbox],input[type=radio],input[type=range]')) { const l = e.closest('label') || (e.id && document.querySelector('label[for="' + e.id + '"]')); if (l && box(l).height >= (touch ? 24 : 16)) return; } if (e.matches('a[href]') && getComputedStyle(e).display === 'inline') return; const q = box(e), unit = e.matches('.wts-u,.wts-now'), least = touch && !unit ? 36 : 24; if (q.height < least - 0.6 || (q.width < Math.min(least, 24) - 0.6)) add('small', name(e) + ' ' + Math.round(q.width) + ' x ' + Math.round(q.height)); });
    [...g.querySelectorAll('.rbox *')].forEach((e) => { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) || !vis(e) || e.closest('svg,sub,sup')) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 11 && f > 0) add('letters', '"' + e.textContent.trim().slice(0, 30) + '" ' + f + ' px'); });
    // pictures drawn for another shape of box
    [...g.querySelectorAll('canvas')].filter(vis).forEach((c) => { if (!c.width || !c.height || (c.width === 300 && c.height === 150)) return; const k = (c.clientWidth / c.width) / (c.clientHeight / c.height); if (Math.abs(k - 1) > 0.02) add('stretched', name(c) + ' is stretched by ' + Math.round(Math.abs(k - 1) * 100) + ' %'); });
    return { found: out, slides: !!(F && F.slides), screens: +(g.scrollHeight / Math.max(1, g.clientHeight)).toFixed(2), w: m.getAttribute('data-w'), h: m.getAttribute('data-h') };
  }

  // a message of the app: there is one, its text can be read and its Undo pressed, wherever the page shows it (3.18)
  async function message(p) {
    await p.evaluate(() => window.WTS_ui.done('The example was loaded. Undo brings back what was here before.', { undo: () => {} })); await p.waitForTimeout(40);
    const bad = await p.evaluate(() => {
      const kit = [...document.querySelectorAll('.wts-msg')], line = document.querySelector('#pgBody .wts-status:not(.wts-pane-off) .wsb-msg'), own = line && line.getClientRects().length && line.textContent.trim() ? line : null, out = [], b = kit[0] || own; if (kit.length + !!own !== 1) return [kit.length + !!own + ' messages at once'];
      const free = (e) => { const q = e.getBoundingClientRect(), at = (x) => document.elementFromPoint(x, q.top + q.height / 2); return q.width > 4 && q.height > 8 && [q.left + 3, q.left + q.width / 2, q.right - 3].every((x) => { const t = at(x); return t && (t === e || e.contains(t)); }); };
      const t = b.querySelector('span,.wsb-msg-b'), u = [...b.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Undo')[0]; if (!free(t)) out.push('the message is covered'); if (kit[0] && t.scrollWidth > t.clientWidth + 1) out.push('the message is cut'); if (!u || !free(u)) out.push('Undo cannot be pressed'); return out;
    });
    await p.evaluate(() => window.WTS_ui.done(null)); return bad;
  }
  const presses = (p) => (q) => p.evaluate((s) => { const b = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length)[0]; if (b) b.click(); return !!b; }, q);
  const trip = async (p, press) => { await p.evaluate(() => window.WTS_panes.open('wts', 'live')); await press('#wtsl_tb [data-act=esd]'); await p.waitForTimeout(80); await press('[data-act=confirm-yes]'); await p.waitForTimeout(500); };
  // the simulator with an upset on and the well shut in: its bar stays one line at 1,280 px with the menu shown, and the button says Reset ESD
  async function tripBar(p) {
    const press = presses(p), upset = async () => { await press('#wtsl_tb [data-act=scen]'); await p.waitForTimeout(80); await press('#wtsl_tb [data-act=fault]'); await p.keyboard.press('Escape'); await p.waitForTimeout(80); }, out = [];
    await p.evaluate(() => window.WTS_panes.open('wts', 'live')); await upset(); await trip(p, press);
    for (const t of ['live', 'setup']) { await p.evaluate((x) => window.WTS_panes.open('wts', x), t); await p.waitForTimeout(100); const m = await p.evaluate(() => { const b = document.getElementById('wtsl_tb'), w = (a) => b.querySelector('[data-act=' + a + ']').textContent.trim(); return [Math.round(b.getBoundingClientRect().height), w('esd'), w('scen')]; }); if (m[0] > 50) out.push(t + ': the bar takes ' + m[0] + ' px'); if (m[1] !== 'Reset ESD' || !/1/.test(m[2])) out.push(t + ': "' + m[1] + '", "' + m[2] + '"'); }
    await p.evaluate(() => window.WTS_panes.open('wts', 'live')); await press('#wtsl_tb [data-act=esd]'); await p.waitForTimeout(300); await upset(); return out;      // as it was: no upset, the well open
  }
  // the simulator with an alarm: the heads of the equipment card and of the alarm list begin below the alarm line
  async function alarmLine(p) {
    const press = presses(p), out = []; await trip(p, press);
    const heads = (box) => p.evaluate((q) => { const l = document.getElementById('wtsl_al'), c = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length)[0]; if (!l || !l.getClientRects().length) return ['no alarm line']; if (!c) return ['no ' + q]; const b = l.getBoundingClientRect(), top = c.getBoundingClientRect().top; return [...c.querySelectorAll('button')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().top < top + 60).filter((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t && (t === e || e.contains(t))) || r.top < b.bottom - 1 && r.bottom > b.top + 1; }).map((e) => (e.getAttribute('aria-label') || e.textContent.trim()) + ' lies under the alarm line'); }, box);
    if (await press('[data-act=alarms]')) { await p.waitForTimeout(150); out.push(...await heads('.wtsl-drawer')); await press('[data-act=alarms]'); await p.waitForTimeout(80); }
    await p.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-act', 'focus'); b.setAttribute('data-v', 'separator'); b.style.cssText = 'position:absolute;width:1px;height:1px'; document.getElementById('wts_live').appendChild(b); b.click(); b.remove(); }); await p.waitForTimeout(150); out.push(...await heads('.wtsl-icard'));
    await press('[data-act=card-close]'); await press('#wtsl_tb [data-act=esd]'); await p.waitForTimeout(300); return out;      // as it was: no card, the well open
  }

  const FORMS = [      // [size, touch, forms]; menu: '0' shown, '1' hidden, null = as it starts
    ['1440x900', 0, ['menu', 'hidden', 'help']], ['1280x720', 0, ['menu', 'hidden', 'help']], ['1366x768', 0, ['menu', 'hidden']], ['1366x633', 0, ['menu', 'hidden']], ['1024x768', 0, ['start']], ['1920x1080', 0, ['start']], ['960x540', 0, ['start']], ['640x360', 0, ['start']],
    ['820x1180', 1, ['hidden', 'menu']], ['1180x820', 1, ['hidden', 'menu']], ['390x844', 1, ['start']], ['844x390', 1, ['start', 'help']], ['320x568', 1, ['start']],
  ];
  async function layout() {
    const J = Judge('layout'), pw = P.loadPlaywright(), srv = await P.startServer({ pageHtml: page() }), b = await P.launch(pw), want = arg('--size') ? arg('--size').split(',') : null, systems = arg('--sys', 'imperial,metric').split(','), t0 = Date.now(), screens = {}, slid = {}; let looks = 0, help = false, n = 0;
    try {
      for (const touch of [0, 1]) for (const sys of systems) {
        const list = FORMS.filter((f) => f[1] === touch && (!want || want.includes(f[0]))); if (!list.length) continue;
        let s = await open(b, srv.base, { w: sizeOf(list[0][0])[0], h: sizeOf(list[0][0])[1], touch, sys }); const routes = (await routesOf(s.page)).concat(await s.page.evaluate(() => ['account', 'admin'].filter((r) => window.WTS_calcRegistry && window.WTS_calcRegistry[r]))).filter((r) => !only || only.includes(r)); n = routes.length;
        help = await s.page.evaluate(() => !!(window.WTS_help && window.WTS_help.dock));
        for (const r of routes) {
          const p = s.page, e0 = s.errors.length; await fill(s, r);
          for (const [size, , forms] of list) for (const form of forms) {
            if (form === 'help' && !help) continue; const [w, h] = sizeOf(size);
            await p.setViewportSize({ width: w, height: h }); await p.evaluate((f) => { document.activeElement && document.activeElement.blur(); const S = window.WTS_sidebar; if (f === 'start') { localStorage.removeItem('wts_ui_nav_hidden'); const off = innerWidth < 1000 || innerHeight <= 480; document.body.classList.toggle('nav-off', off && innerWidth > 768); document.body.classList.remove('nav-pop'); window.WTS_ui.refit(); } else if (f === 'hidden') S.hide(); else S.show(); if (f === 'help') window.WTS_help.openCurrent(); }, form); await p.waitForTimeout(/^(wts|wellos|prism|historian|wellperf|buildup)$/.test(r) ? 180 : 70);
            if (/^(wts|wellos)$/.test(r)) await p.waitForFunction(() => [...document.querySelectorAll('#pgBody canvas')].every((c) => c.clientWidth < 100 || Math.abs((c.clientWidth / c.width) / (c.clientHeight / c.height) - 1) < 0.02), null, { timeout: 4000 }).catch(() => {});      // the solid picture is built in slices and follows the window when it stands
            const all = await tabsOf(p), top = all.filter((l) => !l.sub), tabs = top.length ? top : all, seen = {}, jobs = tabs.length ? [].concat(...tabs.map((l) => l.ids.map((id) => [l.key, id]))) : [null];
            const look = async (tab) => {
              const j = tab ? [0, tab.replace(/[^A-Za-z0-9/ ]/g, '').replace(/ +/g, ' ').trim()] : null, where = size + (form === 'start' ? '' : ', ' + form) + ', ' + sys + (tab ? ', ' + tab : ''), M = await p.evaluate('(' + 'function(o){return measure(o);' + measure.toString() + '}' + ')(' + JSON.stringify({ touch, help: form === 'help' }) + ')'); looks++;
              M.found.forEach(([k, t]) => J.add(r, k, where, t)); if (M.slides && form === 'menu') (slid[r] = slid[r] || {})[size + (tab ? ' ' + tab : '')] = 1;
              const key = r + (j ? '/' + j[1] : ''); (screens[key] = screens[key] || {})[size + (form === 'hidden' ? ' hidden' : form === 'help' ? ' help' : '')] = Math.max(M.screens, (screens[key][size + (form === 'hidden' ? ' hidden' : form === 'help' ? ' help' : '')] || 0));
              const lim = form === 'menu' && !/^folds open/.test(tab || '') && ((tab && LIM.screens[r + '/*']) || LIM.screens[key] || LIM.screens[r]); if (lim && lim[size] && M.screens > lim[size] + 0.1) J.fail(r, 'screens', where, M.screens + ' screens, the limit is ' + lim[size]);
              if (shots && sys === 'imperial') await p.screenshot({ path: path.join(shots, 'lay-' + r + (j ? '-' + j[1].replace(/[/ ]+/g, '_').slice(-40) : '') + '-' + size + '-' + form + '.png') });
            };
            for (const j of jobs) { if (j) { await p.evaluate(([k, id]) => window.WTS_panes.open(k, id), j); await p.waitForTimeout(60); } await look(j && String(j[1]));
              // the small tabs that come with this tab (PRiSM: the views of a step)
              if (j && tabs === top) for (const l of (await tabsOf(p)).filter((x) => x.sub && !seen[x.key])) { seen[l.key] = 1; for (const id of l.ids) if (id !== l.now) { await p.evaluate(([k, i]) => window.WTS_panes.open(k, i), [l.key, id]); await p.waitForTimeout(60); await look(j[1] + '/' + id); } await p.evaluate(([k, i]) => window.WTS_panes.open(k, i), [l.key, l.now]); } }
            await own(J, p, r, look);
            (await message(p)).forEach((t) => J.fail(r, 'message', size + ', ' + form + ', ' + sys, t));
            if (r === 'wts' && size === '844x390' && form === 'start') (await alarmLine(p)).forEach((t) => J.fail(r, 'alarm line', size + ', ' + sys, t));
            if (r === 'wts' && size === '1280x720' && form === 'menu') (await tripBar(p)).forEach((t) => J.fail(r, 'bar after a trip', size + ', ' + sys, t));
            if (form === 'help') await p.evaluate(() => window.WTS_help.dock.close());
          }
          if (s.errors.length > e0) J.fail(r, 'page error', sys, s.errors.slice(e0).map((x) => x.message).join(' | ').slice(0, 200));
        }
        await s.close(); say('[ui-check] layout, ' + (touch ? 'touch' : 'mouse') + ', ' + sys + ': ' + routes.length + ' pages, ' + looks + ' looks so far, ' + Math.round((Date.now() - t0) / 1000) + ' s');
      }
    } finally { await b.close(); await srv.close(); }
    if (arg('--screens')) fs.writeFileSync(arg('--screens'), JSON.stringify(screens, null, 1));
    Object.keys(slid).forEach((r) => say('[note] ' + r + ': the results slide in their own column at ' + Object.keys(slid[r]).join(', ')));
    if (!help) say('[note] help open: not looked at (this page has no help panel)');
    return J.end('layout: ' + n + ' pages, ' + looks + ' looks');
  }

  // ── keys ──
  // in the page: every field the search box lists is picked once; it must get the focus and be in sight
  function goFields() {
    const S = window.WTS_shell, out = [], g = document.getElementById('pgBody'); S.openPalette(''); const L = [...S.search('')].concat([]), seen = {}; let n = 0; L.length = 0;
    [...g.querySelectorAll('input,select,textarea')].forEach((e) => { const w = (e.closest('.fg-item') && e.closest('.fg-item').querySelector('label') || {}).textContent; if (w) S.search(w.replace(/\(.*/, '').trim().split(/\s+/).slice(0, 3).join(' ')).forEach((x) => { if (x.kind === 'field' && !seen[x.id]) { seen[x.id] = 1; L.push(x); } }); });
    S.closePalette(true); const more = (window.WTS_calcRegistry || {})[(document.querySelector('.nav-btn.active') || { dataset: {} }).dataset.p]; if (more && more.find) more.find().forEach((x) => L.push(Object.assign({}, x, { id: 'field:' + x.id })));
    L.forEach((x) => { n++; const id = x.id.slice(6); document.activeElement && document.activeElement.blur(); x.run(); const a = document.activeElement, q = a.getBoundingClientRect(), ok = a !== document.body && g.contains(a) && (!/^[a-z]/i.test(id) || a.id === id) && q.height > 0 && q.bottom > 0 && q.top < innerHeight && a.classList.contains('wts-ring'); a.classList && a.classList.remove('wts-ring'); if (!ok) out.push(x.label + ' (' + id + ') does not get the focus'); });
    return { n, bad: out };
  }
  async function keys() {
    const J = Judge('keys'), pw = P.loadPlaywright(), srv = await P.startServer({ pageHtml: page() }), b = await P.launch(pw), sizes = arg('--size', '1440x900,820x1180,390x844').split(','), t0 = Date.now(); let presses = 0, n = 0, fields = 0;
    try {
      for (const size of sizes) {
        const [w, h] = sizeOf(size), s = await open(b, srv.base, { w, h, touch: 0, seed: { wts_ui_nav_hidden: w < 1000 ? '1' : '0' } }), p = s.page, routes = (await routesOf(p)).filter((r) => !only || only.includes(r)); n = routes.length;
        await p.evaluate(() => {
          window.__walk = { log: [], on: false };
          // looked at when the next key comes: by then the browser has brought the focused control into sight. The explanation of the control before (its
          // tooltip goes a moment after the focus) does not count as a cover
          window.__walk.look = () => { const K = window.__walk, e = document.activeElement; if (!K.on || !e || e === document.body || e === K.last) return; K.last = e; const q = e.getBoundingClientRect(), x = Math.min(innerWidth - 1, Math.max(0, q.left + q.width / 2)), y = q.top + Math.min(q.height / 2, 300), t = document.elementsFromPoint(x, y).filter((z) => !z.closest('#wts-tooltip-layer'))[0], lab = e.closest('label'); K.log.push([K.id(e), !!e.closest('.wts-pane-off'), !!(t && (t === e || e.contains(t) || t.contains(e) || (lab && lab.contains(t)) || (t.classList && t.classList.contains('wts-u')))), t ? (t.id || t.className || t.tagName).toString().slice(0, 40) : 'nothing']); };
          document.addEventListener('keydown', () => window.__walk.look(), true);
          let c = 0; window.__walk.id = (e) => e.__k || (e.__k = ++c + ' ' + (e.id || (e.getAttribute('aria-label') || e.textContent || e.className || e.tagName).toString().trim().slice(0, 30)));
        });
        for (const r of routes) {
          await fill(s, r); if (r === 'wts') await p.evaluate(() => { const q = document.querySelector('#wtsl_play,[data-act=play]'); if (q && /pause|❚❚/i.test(q.getAttribute('aria-label') || q.textContent)) q.click(); });
          const walk = async (tab) => { const at0 = size + (tab ? ', ' + tab : ''), all = await p.evaluate(() => { const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true })) && !e.closest('.wts-pane-off,[data-pane-off],[inert]'); const rad = {}; return [...g.querySelectorAll('button,input,select,textarea,a[href],[tabindex],summary')].filter((e) => vis(e) && !e.disabled && e.tabIndex >= 0 && e.type !== 'hidden' && !(e.type === 'radio' && e.name && !e.checked && ((rad[e.name] = (rad[e.name] === undefined ? !!g.querySelector('input[type=radio][name="' + e.name + '"]:checked') : rad[e.name])) || false))).map(window.__walk.id); });
          for (const back of size === '820x1180' || tab ? [0] : [0, 1]) {
            await p.evaluate((bk) => { const K = window.__walk, g = document.getElementById('pgBody'); K.on = false; document.querySelectorAll('.wts-ue').forEach((x) => x.remove()); if (bk) { let z = document.getElementById('__end'); if (!z) { z = document.createElement('button'); z.id = '__end'; z.textContent = 'end'; document.body.appendChild(z); } z.focus(); } else { const t = document.getElementById('pgHelpBtn'); if (t && t.getClientRects().length) t.focus(); else g.focus(); } K.log = []; K.last = null; K.on = true; }, back);
            const lim = all.length + (back ? 30 : 60); let done = false;
            for (let i = 0; i < lim && !done; i += 20) { for (let k = 0; k < 20; k++) { await p.keyboard.press(back ? 'Shift+Tab' : 'Tab'); presses++; } done = await p.evaluate((ids) => { window.__walk.look(); const a = new Set(window.__walk.log.map((x) => x[0])); return ids.every((x) => a.has(x)); }, all); }
            await p.waitForTimeout(10); const log = await p.evaluate(() => { const K = window.__walk; K.on = false; const z = document.getElementById('__end'); if (z) z.remove(); return K.log; });
            const got = new Set(log.map((x) => x[0])), dir = back ? 'back' : 'forward', cut = (x) => x.replace(/^\d+ /, '');
            all.filter((x) => !got.has(x)).forEach((x) => J.add(r, 'not reached', at0 + ' ' + dir, cut(x)));
            log.filter((x) => x[1]).forEach((x) => J.add(r, 'closed tab', at0 + ' ' + dir, cut(x[0]))); log.filter((x) => !x[2]).forEach((x) => J.add(r, 'covered', at0 + ' ' + dir, cut(x[0]) + ' lies under ' + x[3]));
            if (!back && !tab && size === '1440x900') { const g1 = await p.evaluate(() => { const e = document.querySelector('#pgBody input:not([type=hidden]):not(:disabled),#pgBody select'); return e && window.__walk.id(e); }), i = log.findIndex((x) => x[0] === g1); if (g1 && all.includes(g1) && i >= LIM.firstField + (await p.evaluate(() => document.querySelector('.main').classList.contains('has-hub') + 2 * !!document.querySelector('#pgBody .wts-bar')))) J.add(r, 'far first field', size, i + 1 + ' presses from ? to ' + cut(g1)); }
          } };
          await walk('');
          if (size !== '820x1180') await own(J, p, r, async (tab) => { if (tab !== 'folds open' || size === '1440x900') await walk(tab); }, true);      // each tab once forward, on the wide and on the narrow page
          if (size === '1440x900') { const F = await p.evaluate(goFields); fields += F.n; F.bad.forEach((t) => J.add(r, 'search', size, t)); }
        }
        // menus of the header, left menu, help: on one page in this size
        const F = (where, ok, what) => { if (!ok) J.fail('(header)', where, size, what); }; await P.navTo(s, 'aga3'); await p.keyboard.press('Escape');
        const at = () => p.evaluate(() => { const e = document.activeElement; return { id: e.id || (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30), exp: e.getAttribute('aria-expanded'), panel: !!e.closest('.wts-p,.pg-rest,.pg-rest2,[role=menu],[role=dialog],#wts_well_menu') }; });
        const btns = await p.evaluate(() => [...document.querySelectorAll('.page-header [aria-haspopup]')].filter((e) => e.getClientRects().length).map((e, i) => { e.setAttribute('data-ck', i); return [i, e.getAttribute('aria-label') || e.textContent.trim(), e.getAttribute('aria-haspopup')]; }));
        for (const [i, nm, kind] of btns) { await p.focus('[data-ck="' + i + '"]'); await p.keyboard.press('ArrowDown'); const a = await at(); F('menu', a.panel, nm + ': ↓ does not open it and go to the first entry (' + a.id + ')'); if (kind === 'menu') { await p.keyboard.press('ArrowDown'); const c = await at(); F('menu', c.panel && c.id !== a.id, nm + ': ↓ does not move'); await p.keyboard.press('ArrowUp'); F('menu', (await at()).id === a.id, nm + ': ↑ does not move back'); } await p.keyboard.press('Escape'); const c = await p.evaluate((k) => { const e = document.querySelector('[data-ck="' + k + '"]'); return [document.activeElement === e, e.getAttribute('aria-expanded')]; }, i); F('menu', c[0] && c[1] !== 'true', nm + ': Esc does not close it and give the focus back'); }
        if (w > 768) {
          await p.evaluate(() => window.WTS_sidebar.show()); await p.focus('#navHideBtn'); await p.keyboard.press('Enter'); F('left menu', (await at()).id === 'navOpenBtn' && await p.evaluate(() => document.body.classList.contains('nav-off')), 'hide by key: the menu goes and ☰ has the focus');
          await p.keyboard.press('Enter'); await p.waitForTimeout(30); F('left menu', (await at()).id === 'sb_search', 'opened over the page: the focus stands in its search field'); await p.keyboard.press('Escape'); F('left menu', (await at()).id === 'navOpenBtn' && await p.evaluate(() => !document.body.classList.contains('nav-pop')), 'Esc closes it');
          await p.keyboard.press('Enter'); let out = false; for (let k = 0; k < 90 && !out; k++) { await p.keyboard.press('Tab'); out = await p.evaluate(() => !document.getElementById('sidebar').contains(document.activeElement)); } F('left menu', out && await p.evaluate(() => !document.body.classList.contains('nav-pop')), 'Tab out of it closes it');
          await p.evaluate(() => window.WTS_sidebar.pop(true, true)); await p.click('#sidebar .nav-btn[data-p=clientinfo]', { force: true }).catch(() => p.evaluate(() => window.WTS_nav('clientinfo'))); await p.waitForTimeout(80); F('left menu', await p.evaluate(() => !document.body.classList.contains('nav-pop') && document.activeElement.id === 'pgBody'), 'a page picked: the menu goes and the page has the focus');
          await p.evaluate(() => window.WTS_sidebar.pop(true, true)); await p.click('#navHideBtn'); F('left menu', await p.evaluate(() => !document.body.classList.contains('nav-off')), 'Keep open docks it'); if (w < 1000) await p.evaluate(() => window.WTS_sidebar.hide());
        }
        if (await p.evaluate(() => !!(window.WTS_help && window.WTS_help.dock))) { await P.navTo(s, 'aga3'); await p.focus('#a_Ps'); await p.keyboard.press('F1'); await p.waitForTimeout(150); F('help', await p.evaluate(() => window.WTS_help.dock.isOpen() && document.getElementById('help_dock').contains(document.activeElement)), 'F1 opens it and goes there'); await p.keyboard.press('F1'); await p.waitForTimeout(60); F('help', await p.evaluate(() => !window.WTS_help.dock.isOpen() && document.activeElement.id === 'a_Ps'), 'F1 again closes it and gives the focus back'); await p.keyboard.press('F1'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); F('help', await p.evaluate(() => !window.WTS_help.dock.isOpen()), 'Esc closes it'); }
        await s.close(); say('[ui-check] keys ' + size + ': ' + routes.length + ' pages, ' + presses + ' presses so far, ' + Math.round((Date.now() - t0) / 1000) + ' s');
      }
      await leave(b, srv.base, J, t0);
    } finally { await b.close(); await srv.close(); }
    return J.end('keys: ' + n + ' pages, ' + presses + ' presses of Tab, ' + fields + ' fields picked in the search box');
  }
  // type a value and press a link to another page at once: what is saved is what was on the screen (3.11)
  async function leave(b, base, J, t0) {
    let k = 0; for (const sys of ['imperial', 'metric']) {
      const s = await open(b, base, { w: 1440, h: 900, sys }), p = s.page;
      for (const r of (await routesOf(p)).filter((x) => !only || only.includes(x))) {
        for (let nth = 0; nth < 6; nth++) { await P.navTo(s, r, { settle: 120 }); const f = await p.evaluate((nr) => { const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length && !e.closest('.wts-pane-off'), l = [...g.querySelectorAll('button')].filter((x) => vis(x) && !x.disabled && x.getAttribute('aria-hidden') !== 'true' && (/\bnav\(|WTS_nav/.test(x.getAttribute('onclick') || '') || /→\s*$/.test(x.textContent) || x.hasAttribute('data-go') || x.hasAttribute('data-nav') || /→|\b(Open|Send|Go to|Use in|See)\b/.test(x.textContent)))[nr], i = [...g.querySelectorAll('.fg-item input[type=number][data-wts-unit-cat]')].filter((x) => vis(x) && x.id && !x.disabled && !x.readOnly && parseFloat(x.value) > 0)[0]; if (!l || !i) return null; l.setAttribute('data-ck-go', '1'); return { id: i.id, v: window.WTS_units.displayValue(i), link: l.textContent.trim().slice(0, 30) }; }, nth); if (!f) break;
        const v = String(+(parseFloat(f.v) * 1.01).toPrecision(4)); await p.click('#' + f.id); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await p.click('[data-ck-go]'); await p.waitForTimeout(120);
        const o = await p.evaluate(([r2, id]) => { if (document.querySelector('#sidebar .nav-btn.active[data-p="' + r2 + '"]')) return null; const s2 = JSON.parse(localStorage.getItem('wts_page_' + r2) || 'null'); window.WTS_nav(r2); const e = document.getElementById(id); return { saved: s2 && s2.f && s2.f[id], shown: e && window.WTS_units.displayValue(e) }; }, [r, f.id]); if (!o) continue; k++;
        if (o.shown == null || Math.abs(parseFloat(o.shown) / parseFloat(v) - 1) > 1e-3) J.fail(r, 'left at once', sys, f.id + ' ' + v + ' came back as ' + o.shown + ' after "' + f.link + '"'); if (flag('--verbose')) say('   ' + r + ' ' + sys + ' "' + f.link + '" ' + f.id + ' ' + v + ' = ' + o.shown); }
      }
      await s.close();
    }
    say('[ui-check] typed and left at once: ' + k + ' times, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }

  // ── tasks: clicks on the way to a thing (LIM.tasks) ──
  async function tasks() {
    const J = Judge('tasks'), pw = P.loadPlaywright(), srv = await P.startServer({ pageHtml: page() }), b = await P.launch(pw); let n = 0;
    try {
      for (const t of LIM.tasks) {
        if (only && !only.includes(t.route)) continue; const [w, h] = sizeOf(t.size || '1440x900'), s = await open(b, srv.base, { w, h, touch: t.touch, seed: t.seed }), p = s.page; await fill(s, t.route); await p.evaluate(() => { window.__out = []; const ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__out.push(this.download); return; } return ck.call(this); }; window.open = () => { window.__out.push('window'); return { document: { open() {}, write() {}, close() {} }, focus() {}, print() {}, close() {}, addEventListener() {}, location: {} }; }; try { Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true }); } catch (e) { /* not there */ } });
        let clicks = 0, stop = null; for (const a of t.do) { try { if (a.click) { await p.locator(a.click).filter({ visible: true }).first().click({ timeout: 3000 }); clicks++; } else if (a.pick) { await p.selectOption(a.pick[0], a.pick[1]); clicks++; } else if (a.type) await p.keyboard.type(a.type); else if (a.key) await p.keyboard.press(a.key); await p.waitForTimeout(a.wait || 60); } catch (e) { stop = JSON.stringify(a) + ': ' + e.message.split('\n')[0]; break; } }
        const ok = !stop && await p.evaluate(t.check); n++; if (stop || !ok) J.fail(t.route, t.name, t.size || '1440x900', stop || 'the task did not do it'); if (clicks > t.clicks) J.fail(t.route, t.name, t.size || '1440x900', clicks + ' clicks, the limit is ' + t.clicks); if (flag('--verbose')) say('   ' + t.name + ': ' + clicks + ' of ' + t.clicks); await s.close();
      }
    } finally { await b.close(); await srv.close(); }
    return J.end('tasks: ' + n);
  }

  // ── access: names, contrast, what is spoken while a test runs, the printed page ──
  function names() {
    const out = [], vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.wts-pane-off,[data-pane-off],[hidden]'), add = (k, t) => out.push([k, t]);
    const nameOf = (e) => { const by = e.getAttribute('aria-labelledby'); let t = by ? by.split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || '').join(' ') : e.getAttribute('aria-label') || ''; if (!t && e.labels && e.labels.length) t = [...e.labels].map((l) => l.textContent).join(' '); if (!t && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) t = e.textContent; if (!t) t = e.title || e.getAttribute('placeholder') || (e.querySelector('img') || {}).alt || ''; return t.trim(); };
    [...document.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href],[role=tab]')].filter(vis).forEach((e) => { const t = nameOf(e); if (!/[A-Za-z0-9%]/.test(t)) add('name', (e.id || e.className || e.tagName) + ' has no name with letters ("' + t.slice(0, 12) + '")'); });
    document.querySelectorAll('[role=tabpanel]').forEach((e) => { if (vis(e) && !e.getAttribute('aria-labelledby') && !e.getAttribute('aria-label')) add('name', 'a box of panes has no name'); });
    const rgb = (s) => { const m = (s.match(/[\d.]+/g) || []).map(Number); return m.length < 3 ? [0, 0, 0, 0] : [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }, mix = (a, u) => [0, 1, 2].map((i) => a[i] * a[3] + u[i] * (1 - a[3])).concat(1);
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const ground = (e) => { const st = []; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c[3] > 0) st.push(c); if (c[3] === 1) break; } let u = [13, 17, 23, 1]; for (let i = st.length - 1; i >= 0; i--) u = mix(st[i], u); return u; };
    [...document.querySelectorAll('.main *, .sidebar *')].forEach((e) => { if (![...e.childNodes].some((n) => n.nodeType === 3 && /[A-Za-z0-9]/.test(n.nodeValue)) || !vis(e) || e.closest('svg,option,[aria-disabled=true],:disabled,.wts-dis')) return; const s = getComputedStyle(e); if (parseFloat(s.fontSize) === 0) return; let op = 1; for (let x = e; x; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity); const g = ground(e); if (!g || op < 0.05) return; const c = rgb(s.color); c[3] *= op; const f = mix(c, g), a = lum(f), b2 = lum(g), k = (Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && parseInt(s.fontWeight) >= 700); if (k < (big ? 3 : 4.5) - 0.02) add('contrast', '"' + e.textContent.trim().replace(/\d\d:\d\d(:\d\d)?/g, '…').slice(0, 30) + '" ' + k.toFixed(2) + ' to 1'); });
    return out;
  }
  async function access() {
    const J = Judge('access'), pw = P.loadPlaywright(), srv = await P.startServer({ pageHtml: page() }), b = await P.launch(pw); let n = 0, spoken = null;
    try {
      for (const [w, h, touch] of [[1440, 900, 0], [390, 844, 1]]) {
        const s = await open(b, srv.base, { w, h, touch }), p = s.page;
        for (const r of (await routesOf(p)).filter((x) => !only || only.includes(x))) {
          await fill(s, r); n++; const see = async (tab) => { (await p.evaluate(names)).forEach(([k, t]) => J.add(r, k, w + 'x' + h + (tab ? ', ' + tab : ''), t)); if (tab) n++; }; await see(''); await own(J, p, r, see, true);
          if (!touch) {      // paper: dark letters on white, the title and the inputs in sight, no buttons of the app
            await p.emulateMedia({ media: 'print' }); const o = await p.evaluate(() => { const g = document.getElementById('pgBody'), h2 = document.getElementById('pgTitle'), q = document.querySelector('.page-actions'), vis = (e) => e.getClientRects().length > 0; const strip = [...g.querySelectorAll('.wts-strip input,.wts-strip select')].filter((e) => !vis(e) && !e.closest('[data-na]') /* a value the open case does not have */).map((e) => e.id); return { title: vis(h2) && h2.textContent.length > 2, tools: !!q && vis(q), menu: vis(document.getElementById('sidebar')), strip, unit: [...g.querySelectorAll('label.has-u .wts-lu')].filter((e) => !vis(e) && vis(e.parentNode)).length }; }); await p.emulateMedia({ media: 'screen' });
            if (!o.title) J.fail(r, 'print', 'A4', 'the title is not there'); if (o.tools || o.menu) J.fail(r, 'print', 'A4', 'buttons of the app are printed'); if (o.strip.length) J.fail(r, 'print', 'A4', 'not printed: ' + o.strip.join(' ')); if (o.unit) J.fail(r, 'print', 'A4', o.unit + ' labels without their unit');
          }
        }
        if (!touch && (!only || only.includes('wts'))) {      // nothing is written into a speaking line while the test runs for 30 s, but for a trip
          await P.navTo(s, 'wts'); await p.waitForTimeout(500); spoken = await p.evaluate(() => new Promise((done) => { const L = [...document.querySelectorAll('[aria-live]:not([aria-live=off]),[role=status],[role=alert],[role=log]')].filter((e) => e.getClientRects().length || e.classList.contains('wts-vh')), hit = {}, M = new MutationObserver((l) => l.forEach((m) => { const e = m.target.nodeType === 1 ? m.target : m.target.parentElement, a = e && e.closest('[aria-live],[role=status],[role=alert],[role=log]'); if (a && a.getAttribute('aria-live') !== 'off') { const k = a.id || a.className || a.tagName; hit[k] = (hit[k] || 0) + 1; } })); L.forEach((e) => M.observe(e, { childList: true, subtree: true, characterData: true })); const S = window.WTS_live && window.WTS_live.getSim && window.WTS_live.getSim(); if (S && S.start) try { S.start(); } catch (x) { /* runs already */ } setTimeout(() => { M.disconnect(); done(hit); }, 30000); }));
          Object.keys(spoken).forEach((k) => { if (spoken[k] > 3) J.add('wts', 'spoken', '30 s', k + ' was written ' + (LIM.spokenExact ? spoken[k] + ' times' : 'again and again') + ' while the test ran'); });
        }
        await s.close();
      }
    } finally { await b.close(); await srv.close(); }
    if (spoken) say('[note] the running test wrote into speaking lines: ' + (Object.keys(spoken).map((k) => k + ' ' + spoken[k]).join(', ') || 'none'));
    return J.end('access: ' + n + ' looks');
  }

  // ── the page of the iPhone app, its insets as numbers ──
  async function app() {
    const J = Judge('app'), pw = P.loadPlaywright(), b = await P.launch(pw), src = fs.readFileSync(path.join(P.ROOT, 'ios-app', 'www', 'index.html'), 'utf8'), L = P.loadPlaywright ? path.join(P.ROOT, 'ios-app', 'www') : ''; let n = 0;
    const DEV = [['phone', 390, 844, { top: 47, bottom: 34, left: 0, right: 0 }], ['phone sideways', 844, 390, { top: 0, bottom: 21, left: 47, right: 47 }], ['tablet', 820, 1180, { top: 24, bottom: 20, left: 0, right: 0 }], ['tablet sideways', 1180, 820, { top: 24, bottom: 20, left: 0, right: 0 }], ['small phone', 320, 568, { top: 20, bottom: 0, left: 0, right: 0 }]];
    try {
      for (const [dev, w, h, ins] of DEV) {
        let html = src.replace(/<html([^>]*)>/, (m, a) => '<html' + a.replace(/ class="[^"]*"/, '') + ' class="ios-app">'); Object.keys(ins).forEach((k) => { html = html.split('env(safe-area-inset-' + k + ')').join(ins[k] + 'px'); });
        const srv = await P.startServer({ root: L, pageHtml: html });
        try {
          const s = await open(b, srv.base, { w, h, touch: 1, seed: { wts_ui_nav_hidden: null } }), p = s.page;
          for (const r of (await routesOf(p)).filter((x) => !only || only.includes(x))) {
            await fill(s, r); n++; const more = [''].concat(r === 'aga3' ? ['#pgMoreBtn', '#pgUnitsBtn', '#pgExportBtn', '#wts_well_menu_btn'] : []);
            for (const m of more) {
              if (m) { if (!await p.evaluate((q) => { const e = document.querySelector(q); return !!(e && e.getClientRects().length); }, m)) continue; await p.click(m); await p.waitForTimeout(80); }
              const look = async (tab) => { const o = await p.evaluate((I) => { const W = innerWidth, H = innerHeight, g = document.getElementById('pgBody'), out = [], top = g.getBoundingClientRect().top, vis = (e) => { const q = e.getBoundingClientRect(); if (g.contains(e) && (q.top + q.height / 2 < top || (e.checkVisibility && !e.checkVisibility({ contentVisibilityAuto: true })))) return false; return q.width > 1 && q.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.wts-pane-off,[data-pane-off],[hidden]') && q.top < H && q.left < W && q.bottom > 0 && q.right > 0; }, nm = (e) => (e.id || e.getAttribute('aria-label') || e.textContent.trim() || e.className).toString().slice(0, 30);
                const slides = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (x !== g && /auto|scroll/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 1) return true; return false; };
                const ctl = [...document.querySelectorAll('button,input,select,textarea,a[href]')].filter((e) => vis(e) && !/^(hidden|file)$/.test(e.type) && (!e.closest('#sidebar') || document.body.classList.contains('nav-pop')));
                ctl.forEach((e) => { const q = e.getBoundingClientRect(); if (slides(e)) return; if (q.top < I.top - 0.5 || q.left < I.left - 0.5 || q.right > W - I.right + 0.5) out.push(['inset', nm(e) + ' stands inside an inset (' + [q.left, q.top, q.right].map(Math.round) + ')']); });
                ctl.forEach((e) => { if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/^(checkbox|radio|range|button|submit)$/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push(['letters', nm(e) + ' has ' + getComputedStyle(e).fontSize + ' letters: the phone zooms']); });
                if (g.scrollWidth > g.clientWidth + 1) out.push(['sideways', 'the page is ' + (g.scrollWidth - g.clientWidth) + ' px too wide']);
                const sc = g.scrollTop; g.scrollTop = 1e6; const b2 = [...g.querySelectorAll('.card,.rbox')].filter((e) => e.offsetHeight > 4 && !e.closest('.wts-pane-off,[data-pane-off]') && !e.parentElement.closest('.card,.rbox')).map((e) => { const o = e.closest('.wts-out.is-slide'); return Math.min(e.getBoundingClientRect().bottom, o ? o.getBoundingClientRect().bottom : Infinity); }), last = b2.length ? Math.max(...b2) : 0; g.scrollTop = sc; if (g.scrollHeight > g.clientHeight + 2 && last > H - I.bottom + 0.5) out.push(['home bar', 'the last box ends ' + Math.round(last - H + I.bottom) + ' px under the home bar']);
                return out; }, ins);
              o.forEach(([k, t]) => J.add(r, k, dev + (m || tab ? ', ' + (m || tab) : ''), t)); if (tab) n++; if (shots && !tab && (m || /^(home|aga3|wts|flowline)$/.test(r))) await p.screenshot({ path: path.join(shots, 'app-' + r + m.replace('#', '-') + '-' + dev.replace(' ', '-') + '.png') });
              }; await look(''); if (m) await p.keyboard.press('Escape'); else await own(J, p, r, look);
            }
          }
          if (s.errors.length) J.fail('(app)', 'page error', dev, s.errors.map((x) => x.message).join(' | ').slice(0, 300)); await s.close();
        } finally { await srv.close(); }
      }
    } finally { await b.close(); }
    return J.end('app: ' + n + ' looks at the page of the iPhone app, insets as numbers');
  }
  return { layout, keys, tasks, access, app };
};
