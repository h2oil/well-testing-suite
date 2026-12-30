// The Well Test Simulator for tests/help-topics.test.js: every tab, menu, dialog, row of Set-up and equipment card with its topic, and the worked examples done on the page.
'use strict';
const K = require('./_wts-frame.js');
const DEF = { Pwh: 3000, Twh: 180, Qg: 10, Qo: 1000, Qw: 200, bean: 32, beanFix: 24, ckLeg: 'adj', Thtr: 150, Psep: 150, bypass: '0', Psurge: 25, sepByDest: 'surge', bean2: 48, nps4: '6', lpNps: '3', lpLen: 150 };
const FULL = { heater: true, separator: true, surge: true, gauge: true, pump: true, flare: true, desander: false, surge2: false, heaterChoke: false };
const el = (app, id) => app.el('wts_' + id), L = (app) => app.win.WTS_live, sim = (app) => L(app).getSim(), dbg = (app) => L(app)._internals.ctl()._debug;
const tab = (app, id) => { app.el('wts_live').__frame.panes.open(id); app.flush(300); };
const put = (app, o) => { Object.keys(o).forEach((k) => { const e = el(app, k); if (String(e.value) === String(o[k])) return; e.value = String(o[k]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(500); };
// steady flow at the opening values, on hold: the test looks at the page when it wants to, not when the clock says so
const CTL = new WeakMap();      // the line-up of the valves on the first opening: a new start keeps what the test has turned
function base(app, rig, o) {
  if (!sim(app)) app.flush(300);
  if (!CTL.has(app)) CTL.set(app, JSON.stringify(sim(app).getControls())); else sim(app).setControls(app.toWin(JSON.parse(CTL.get(app))));
  dbg(app).closeCushion(); dbg(app).closeCard(); app.win.WTS_ui.closeMenus(); const d = app.el('wtsl_drawer'); if (d && !d.hidden) app.click(d.querySelector('[data-act="drawer-close"]'));
  const s = sim(app); s.pause(); Object.keys(s.getState().faults || {}).forEach((k) => s.setFault(k, false)); put(app, DEF); s.setRigup(Object.assign({}, FULL, rig)); app.flush(400); if (o) put(app, o);
  s.reset('steady'); s.pause(); tab(app, 'live'); app.flush(300);
}
const run = (app, secs, stop) => { const s = sim(app), t0 = s.getState().t; for (let t = 0; t < secs; t += 5) { s.advance(5); if (stop && stop(s.getState())) break; } app.flush(1200); return (s.getState().t - t0) / 60; };
const has = (id) => (st) => st.alarms.some((a) => a.id === id), near = (a, b, tol, m) => { if (!(Math.abs(a - b) <= tol)) throw new Error(m + ': ' + a + ', the help says ' + b); };
const card = (app, id) => { tab(app, 'live'); dbg(app).openCard(id); app.flush(1300); };
const inCard = (app, text) => { const b = Array.from(app.el('wtsl_card').querySelectorAll('button')).filter((x) => K.text(x) === text)[0]; if (!b) throw new Error('no button ' + text); app.click(b); app.flush(300); };
const results = (app) => { tab(app, 'live'); tab(app, 'results'); };
const type = (app, k, v) => { const e = /^(gor|wc)$/.test(k) ? app.el('wts_strip').querySelector('input[data-k="' + k + '"]') : el(app, k); e.focus(); e.value = String(v); app.fire(e, 'input'); app.fire(e, 'change'); app.flush(30); return e; };
const enter = (app, e) => { app.key(e, 'Enter'); app.flush(500); };
const at = (id, rig, o) => (app) => { base(app, rig, o); tab(app, 'setup'); app.click(el(app, id)); app.flush(50); };
const see = (id, rig) => (app) => { base(app, rig); card(app, id); app.click(app.el('wtsl_card').querySelector('.wtsl-kv')); app.flush(50); };
const menu = (k) => (app) => { base(app); K.open(app, k); };

module.exports = {
  topics: ['live', 'views', 'inside', 'train', 'lineup', 'ratings', 'cams', 'walk', 'strip', 'upsets', 'setup', 'rigup', 'choke', 'ck2', 'heater', 'desander', 'separator', 'surge', 'surge2', 'gauge', 'lp', 'results', 'trends'],
  elsewhere: ['inside', 'train', 'lineup', 'ratings', 'cams', 'walk'],      // 6.7: the six views need graphics: help-views.test.js opens them with a stand-in and looks for the same things
  states: [['live', (app) => { base(app); app.click('wts_t_wts_live'); app.flush(50); }], ['views', (app) => { base(app); app.click(app.findAll('#wts_live button').find((b) => /^View: /.test(b.getAttribute('aria-label') || ''))); app.flush(50); }], ['live', menu('start')], ['live', menu('view')], ['live', (app) => { base(app); sim(app).setFault('oilDumpStuckClosed', true); run(app, 900, (s) => s.esd.tripped); app.click('wts_t_wts_live'); app.flush(50); }], ['live', see('wellhead')], ['live', see('esd')], ['live', (app) => { base(app); app.click(app.find('#wts_live .wtsl-line [data-act="alarms"], #wts_live [data-act="alarms"]')); app.flush(300); }],
    ['live', (app) => { base(app); dbg(app).openCushion(); app.click('wtsl_cush_V'); app.flush(50); }],
    ['strip', (app) => { base(app); app.click('wts_Pwh'); app.flush(50); }], ['strip', (app) => { base(app); app.click(app.find('#wts_bean_cell .wts-u')); app.flush(50); app.click('wts_beanFix'); app.flush(50); }],
    ['upsets', menu('upsets')], ['upsets', (app) => { menu('upsets')(app); app.click(K.row(app, 'upsets', 'upsets-out')); app.flush(50); }],
    ['setup', (app) => { base(app); app.click('wts_t_wts_setup'); app.flush(300); }], ['setup', at('SGg')], ['rigup', menu('rig')], ['rigup', (app) => { base(app); tab(app, 'setup'); app.click(app.find('#wtsl_rigup .wtsl-rig-intro')); app.flush(50); }],
    ['choke', at('Cd')], ['choke', see('choke')], ['ck2', at('bean2', { heaterChoke: true })], ['ck2', see('heaterChoke', { heaterChoke: true })], ['heater', at('htrEff')], ['heater', see('heater')],
    ['desander', at('dsAcc', { desander: true })], ['desander', see('desander', { desander: true })], ['separator', at('sepL')], ['separator', at('sepByDest', { separator: false })], ['separator', see('separator')],
    ['surge', at('surgeCap')], ['surge', see('surge')], ['surge2', at('surge2Cap', { surge2: true })], ['surge2', see('surge2', { surge2: true })], ['gauge', at('gtCap')], ['gauge', see('gauge')], ['gauge', see('pump')], ['lp', at('lpLen')], ['lp', see('lp')], ['lp', see('flare')],
    ['results', (app) => { base(app); app.click('wts_t_wts_results'); app.flush(300); }], ['results', (app) => { base(app); results(app); app.el('wts_live').__frame.sub.open('boxes'); app.flush(100); }], ['results', (app) => { base(app); results(app); app.el('wts_live').__frame.sub.open('dvl'); app.flush(1200); }], ['trends', (app) => { base(app); app.click('wts_t_wts_trends'); app.flush(1200); }], ['live', (app) => base(app), 'read']],
  fields: { live: /^wtsl_cush_/, strip: /^wts_(Pwh|Twh|Q[gow]|bean|beanFix|Thtr|Psep)$/, setup: /^wts_((nps|sch|len)\d|SGg|API|Cfac|eps|lineLaw|ckLaw|sandPptb|sandGas|sandD50|SITHP)$/, choke: /^wts_(ckLeg|Cd)$/, ck2: /^wts_(bean2|ck2Pos)$/, heater: /^wts_(htrEff|bypass)$/,
    desander: /^wts_ds/, separator: /^wts_sep/, surge: /^wts_(Psurge|surgeCap)$/, surge2: /^wts_surge2Cap$/, gauge: /^wts_gtCap$/, lp: /^wts_lp/ },
  reset: (app) => { if (app.el('wts_live')) { app.flush(300); base(app); } },      // before every example: the opening values and valves
  said: '.wts-p', menus: ['Put in service'], after: (app) => app.flush(4000),      // the autosave is through
  old: ['reference', 'layout', 'inputs', 'rigup', 'toolbar', 'hud', 'cards', 'desander', 'surge2', 'lp', 'ck2', 'alarms', 'reports', 'views'],      // the parts of release 6.2
  flows: {
    live(app, say) { base(app); app.click(app.find('#wtsl_tb [data-act="esd"]')); app.flush(50); app.click(app.find('#wts_live [data-act="confirm-yes"]')); app.flush(100); say('ESD CLOSED (manual)'); near(run(app, 60, (s) => s.esd.travel <= 0) * 60, 5, 5, 'seconds to shut'); run(app, 295); near(sim(app).getState().nodes.wellhead.P, 3300, 15, 'WHP after 5 min');
      app.click(app.find('#wtsl_tb [data-act="esd"]')); near(run(app, 60, (s) => s.esd.travel >= 1) * 60, 15, 5, 'seconds to open'); say('No active alarms'); },
    strip(app, say) { base(app); type(app, 'Pwh', 2400); type(app, 'Qg', 18); type(app, 'gor', 6923); type(app, 'wc', 26); const e = type(app, 'bean', 48); say('Set 5 values'); near(+el(app, 'Qo').value, 2600, 0, 'oil'); near(+el(app, 'Qw').value, 914, 0, 'water'); enter(app, e); results(app); say('27.46 MMSCFD'); say('110 % Heater→Sep'); },
    upsets(app, say) { base(app); run(app, 600); K.open(app, 'upsets'); app.click(K.row(app, 'upsets', 'fault', 'oilDumpStuckClosed')); say('Upsets 1'); near(run(app, 900, has('LSH_SEP')), 3, 0.5, 'minutes to LAH-102'); near(run(app, 300, (s) => s.esd.tripped), 0.5, 0.35, 'minutes from LAH-102 to the trip'); say('LSHH-102 separator level high-high 52.');
      if (sim(app).resetESD().ok) throw new Error('the reset was not refused'); sim(app).setFault('oilDumpStuckClosed', false); run(app, 300); if (!sim(app).resetESD().ok) throw new Error('the reset is still refused'); },
    setup(app, say) { base(app); tab(app, 'setup'); say('59.354%'); put(app, { nps4: '4' }); results(app); tab(app, 'setup'); say('129121%'); },
    rigup(app, say) { base(app); K.open(app, 'rig'); app.click(K.row(app, 'rig', 'rig', 'surge')); app.flush(400); say('Out of rig-up → T-301'); say('solution gas flashes and vents at T-301'); },
    choke(app, say) { base(app); results(app); say('15.14 MMSCFD'); type(app, 'beanFix', 28); app.click(app.find('#wts_bean_cell [data-leg="fixed"]')); app.flush(500); if (el(app, 'ckLeg').value !== 'fixed') throw new Error('leg'); results(app); say('11.59 MMSCFD'); },
    ck2(app, say) { base(app, { heaterChoke: true }); results(app); say('850 psig'); say('Critical, 0.287'); put(app, { bean2: 26 }); results(app); say('2,727 psig'); say('passes 9.16 of 10'); },
    heater(app, say) { base(app); put(app, { Twh: 60 }); results(app); say('-56 °F, Choke'); say(/-18(\.\d)? ?°F/); say('4.356 MMBtu/hr'); },
    desander(app, say) { base(app, { desander: true }); sim(app).setFault('sandFlowback', true); near(run(app, 5 * 3600, has('DES_LAH')) / 60, 3.5, 0.1, 'hours to LAH-103'); card(app, 'desander'); say('80% · 531 lb'); sim(app).dumpDesander(); near(run(app, 3600, (s) => s.desander.dump.phase === 'idle'), 17, 1, 'minutes of a dump'); },
    separator(app, say) { base(app); results(app); say('54 % Heater→Sep'); put(app, { Psep: 200 }); results(app); say('48 % Heater→Sep'); run(app, 60); const p = sim(app).getState().sep; near(p.psh, 220, 0.5, 'PAH-101'); near(p.pshh, 240, 0.5, 'PSHH-101'); },
    surge(app, say) { base(app, null, { Psurge: 2 }); near(run(app, 3600, has('XFER_LOW_DP')), 6, 1, 'minutes to the warning'); say('open but ΔP only'); },
    surge2(app, say) { base(app, { surge2: true }); card(app, 'surge2'); inCard(app, 'Both'); run(app, 3600); say('Share of dumps48%'); const e = L(app)._internals.rec().ev.filter((x) => /T-201 auto-divert/.test(x.msg))[0]; near(e.t / 60, 52, 1, 'minutes to the change of T-201'); inCard(app, 'T-201'); base(app); },
    gauge(app, say) { base(app); run(app, 3 * 3600); const b = L(app)._internals.rec().ev.filter((x) => /^Batch/.test(x.msg)); const n = (x, i) => +x.msg.match(/([\d.]+) STB/g)[i].replace(' STB', ''); near(b[0].t / 60, 75, 1.5, 'batch 1'); near(b[1].t / 60, 175, 1.5, 'batch 2'); near(n(b[0], 0), 49, 1, 'oil of batch 1'); near(n(b[1], 0), 74, 1, 'oil of batch 2'); near(n(b[1], 1), 1070, 15, 'rate of batch 2'); card(app, 'gauge'); say('2 batches'); },
    lp(app, say) { base(app); put(app, { lpNps: '2', lpLen: 1500, Qo: 6000, Qg: 20, bean: 64 }); results(app); say('inlet 25 psig at the design rate reaches the back-pressure alarm 12.5 psig'); },
    trends(app, say) { base(app); const h4 = () => { for (let i = 0; i < 24; i++) { sim(app).advance(600); app.flush(1100); } }; h4(); put(app, { bean: 24 }); h4(); sim(app).tripESD(); app.flush(300); tab(app, 'trends'); say(/(03:59|04:0\d):\d\d[^/]{0,40}24\/64/); say(/08:0\d:\d\d/); }
  }
};
