// Release 6.6: what a person can do to a number field on every page of the new frame (WTS_pageKit). Found while the help was written: a height of 0 worked out
// as 30 m, a back pressure that moved nothing, a separator pressure that was used although its field was empty.
//   EN1 an emptied field is never worked out in silence: the value before comes back with a reason, or the page says what is missing, or its hint says what
//       empty stands for, or empty and 0 are the same thing. A typed 0 is worked out as 0 or refused, never taken as the value the page began with.
//       A field that moves nothing on the page is pale with its reason or stands in QUIET with the reason why.
//   EN2 what stands in a field after an entry is what is saved, also when the page itself has corrected the entry (6.6: the choice of the flow on Circulate was put
//       back by the page, the choice that was refused was saved and came back with the next visit).
// Every page that has the frame is looked at, so a page that gets it later is in the test at once.
'use strict';
const F = require('./_ui63-frame');
// a changed entry moves nothing in the state the page opens with: why
const QUIET = {
  aircomp: { ac_p: 'counts from 150 psig on, the type changes above 350' },
  aga3: { a_ps_t: 'the duration in the box for PRiSM' }, gascalc: { gv_sg: 'its name says it: for a calculated Z' }, pipesz: { pp_p: 'moves the pressure class in steps' },
  proving: { pv_u_pl: 'its name says it: with CPL' }, cheminj: { cj_api: 'for H2S in oil', cj_h2scus: 'its name says it: for scavenger lines' }, lineheat: { lh_s3_wall: 'an insulated pipe: too little to see' },
  sepqc: { '*': /^sq_(ua_|mpu)/, why: 'uncertainties without a rate to belong to' },
  pipelife: { '*': /^wts_pl_seg(0_|\d_(fail|dt)$)/, why: 'the first row is a flexible hose; failure wall and design T count from a limit on' },
};
// empty has a meaning of its own there
const BLANK = {
  proving: /^pv_(iv|tp|pp|tm|pm)\d+$/, sepqc: /^sq_b/, flareghg: /^fe_/, wellkill: /^wk_(spm|glen|gmix)$/, complfluids: /^cmf_(tgt|rh_r)/, lineheat: /_dpc$/, flowline: /_w[4-6]_|_f[3-6]_/, esdhi: /_mawp$/,
};
// a page that opens empty (6.8): the values it is looked at with, those of its worked example
const more = (app, r, o) => { const g = app.win.WTS_help.load().guides[r], v = Object.assign({}, g.topics[0].example.set, o); Object.keys(v).forEach((id) => { const e = app.$(id); if (/select/i.test(e.tagName)) app.select(e, String(v[id])); else { app.input(e, String(v[id])); app.change(e, String(v[id])); } }); app.flush(1300); };
const START = { leakrate: (app) => more(app, 'leakrate', { lr_psrc: 2400, lr_pl_p: 480 }), welldepth: (app) => more(app, 'welldepth', { wdp_md_5: 10100 }) };
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
function look(app, route) {
  const W = app.win, K = W.WTS_pageKit.get(route), body = app.$('pgBody'), out = [], seen = {}; let n = 0; if (!K) return null;
  const vis = (e) => { for (let x = e; x && x !== body; x = x.parentElement) { if (x.hidden || x.classList.contains('wts-pane-off') || (x.style && x.style.display === 'none')) return false; } return true; };
  const res = () => { const b = body.cloneNode(true); b.querySelectorAll('.wts-ue,.wts-msg,.wts-tabs,script,style').forEach((x) => x.remove()); return text(b); }, shown = (id) => W.WTS_units.displayValue(app.$(id));
  const press = () => { if (K.live) return; Array.from(body.querySelectorAll('button')).filter((b) => vis(b) && /^\W*(calculate|calc|size|check|compute|estimate|convert|solve|update)\b/i.test(b.textContent)).slice(0, 6).forEach((b) => app.click(b)); };
  const enter = (id, v) => { const e = app.$(id); if (!e) return; F.type(app, e, v); e.dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(30); press(); app.flush(1300); kept(id); };
  const kept = (id) => {
    const e = app.$(id); if (!e || e.closest('[data-no-persist],[data-acct-skip]')) return; let r = null; try { r = JSON.parse(app.storage.getItem('wts_page_' + route) || 'null'); } catch (x) { r = null; }
    const v = r && r.f ? r.f[id] : undefined, now = W.WTS_units.runCanonical(() => e.value); if (v === undefined || String(v) === String(now) || Math.abs(parseFloat(v) - parseFloat(now)) <= 1e-9 * Math.max(1, Math.abs(parseFloat(now)))) return;
    out.push(id + ' shows ' + JSON.stringify(now) + ' and ' + JSON.stringify(v) + ' is saved');
  };
  const tabs = Array.from(body.querySelectorAll('[role=tab]')).filter((t) => t.id && vis(t)).map((t) => t.id); press(); app.flush(1300);
  (tabs.length ? tabs : [null]).forEach((t) => {
    if (t && app.$(t)) { app.click(app.$(t)); app.flush(600); }
    Array.from(body.querySelectorAll('input[type=number][id]')).filter((e) => vis(e) && !e.disabled && !e.readOnly && !seen[e.id]).map((e) => e.id).forEach((id) => {
      seen[id] = 1; const e = app.$(id), was = shown(id), num = parseFloat(was), base = res(), pale = !!e.closest('.pgk-dim,.pgk-pale'), q = QUIET[route] || {}, quiet = q[id] || (q['*'] && q['*'].test(id)), hint = e.placeholder || e.title; n++;
      const same = (v) => { enter(id, v); const s = shown(id); return { stays: v === '' ? s === '' : parseFloat(s) === parseFloat(v), same: res() === base }; };
      const a = num ? same(String(+(num * 1.2).toPrecision(4))) : null, dead = a && a.stays && a.same;
      if (dead && !pale && !quiet && !hint) out.push(id + ' (' + was + ') moves nothing and is not pale');
      if (num && !pale && !(dead && quiet)) { const z = same('0'); if (z.stays && z.same && !dead) out.push(id + ' 0 is taken as ' + was); const m = same(''); if (m.stays && m.same && !hint && !(BLANK[route] && BLANK[route].test(id))) out.push(id + ' empty is taken as ' + was); }
      enter(id, was);
    });
    // lists: the next choice and back
    Array.from(body.querySelectorAll('select[id]')).filter((e) => vis(e) && !e.disabled && !seen[e.id]).map((e) => e.id).forEach((id) => {
      seen[id] = 1; const e = app.$(id), was = e.value, o = Array.from(e.options).filter((x) => !x.disabled && x.value !== was)[0]; if (!o) return;
      [o.value, was].forEach((v) => { const x = app.$(id); if (!x) return; x.dispatchEvent(new W.Event('focusin', { bubbles: true })); app.select(id, v); app.flush(400); kept(id); });
    });
  });
  return { n, out };
}
const GROUPS = [['aga3', 'orifice', 'proving', 'turbmeter', 'oilgas', 'solgor'], ['sepqc', 'gascalc', 'tank', 'flowline', 'pipesz'], ['pipelife', 'hydrate'], ['cheminj', 'lineheat'], ['choke', 'chokeflow', 'chokeperf', 'chokecnv', 'esdhi', 'esdlo', 'liquidline', 'h2sroe'],
  ['flare', 'prv', 'noise', 'gascloud', 'dispersion', 'flareghg', 'flamearr', 'heater', 'sep', 'sephand', 'seprate'], ['wellkill', 'casing', 'bottomsup', 'complfluids', 'chem'], ['fluid', 'gaspvt', 'scale', 'vessel', 'pumpsz', 'arc', 'aircomp', 'gensz', 'cablesz', 'vdrop', 'elec', 'units', 'analogsig'], ['leakrate', 'welldepth']];
module.exports = GROUPS.map((g, i) => ({
  name: 'EN1.' + (i + 1) + ' no number field is worked out in silence when it is emptied or set to 0, and none moves nothing without a word: ' + g.join(', '), wp: 'WPV66E',
  run(app, assert) {
    app.flush(5); const bad = []; let fields = 0, pages = 0;
    g.forEach((r) => { app.hook.nav(r); app.flush(1500); if (START[r]) START[r](app); const o = look(app, r); if (!o) return; pages++; fields += o.n; o.out.forEach((x) => bad.push(r + ': ' + x)); });
    assert.deepStrictEqual(bad, []); if (pages) assert.ok(fields >= pages * 3, fields + ' fields'); assert.strictEqual(app.errors.length, 0);
  },
}));
