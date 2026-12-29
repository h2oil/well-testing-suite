// Help topics of lane T2 of 6.6, read by _help63-keys.js: states, fields and worked examples of wellkill, integrity, bottomsup, complfluids, casing, chem.
// The worked examples also do the quick starts as they are written, and check every number the texts give for "one value changed".
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') { if (e.checked !== !!o[id]) app.check(e, !!o[id]); return; } if (String(e.value) === String(o[id])) return; if (/select/i.test(e.tagName)) app.select(e, String(o[id])); else { app.input(e, String(o[id])); app.change(e, String(o[id])); } }); app.flush(400); };
const folds = (app) => { app.findAll('#pgBody .wts-fold-b, #pgBody .pgk-say button').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); };
// a line of the results: a row, or a line of a table; the first one whose name begins so
const row = (app, box, l) => { const r = app.findAll('#' + box + ' .rrow').filter((e) => T(e.querySelector('.rl')).indexOf(l) === 0)[0]; if (r) return T(r.querySelector('.rv')); const t = app.findAll('#' + box + ' tr').filter((e) => e.cells.length && T(e.cells[0]).indexOf(l) === 0)[0]; return t ? Array.from(t.cells).slice(1).map(T).join(' | ') : 'no line ' + l; };
const is = (app, box, l, v) => { const g = row(app, box, l); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
// values changed, read, and back to what stood there
const one = (app, o, ...reads) => { const was = {}; Object.keys(o).forEach((id) => { const e = app.el(id); was[id] = e.type === 'checkbox' ? e.checked : e.value; }); put(app, o); reads.forEach(([box, l, v]) => is(app, box, l, v)); put(app, was); };
const tile = (app, l, v, st) => { const e = app.findAll('#pgBody .wts-ans > *').filter((x) => T(x).indexOf(l) === 0)[0], t = T(e); if (!e || t.indexOf(v) < 0 || (st && !new RegExp(st).test(e.className + ' ' + (e.getAttribute('data-st') || '') + ' ' + e.innerHTML))) throw new Error('the answer is ' + t + ' ' + (e && e.className) + ', the help says ' + l + ' ' + v + ' ' + (st || '')); };
const tab = (app, r, t) => { const F = app.win.WTS_pageKit.get(r); if (F && F.panes && F.panes.id() !== t) F.tab(t); app.flush(40); };
const at = (r, all, t, o, id, after) => (app) => { put(app, Object.assign({}, all, o)); if (t) tab(app, r, t); if (after) after(app); if (id) { app.click(id); app.flush(30); } };
const take = (app, r, id) => { const m = Array.from(app.win.WTS_takeFrom.menu(r)).filter((x) => x.id === id)[0]; if (!m || m.why) throw new Error('Take from: ' + id + ' ' + (m && m.why)); m.run(); app.flush(400); };
const menu = ['Take from \u25be', 'Send to \u25be', 'More \u25be', 'Undo', 'Nodal Analysis', 'Well Schematic'];

// ── Well Kill & Bullhead ──
const K = { wk_pres: 5400, wk_kwo: '', wk_spm: 40, wk_tvd: 10000, wk_ob: 200, wk_wf: 1.9, wk_fg: 15, wk_ann: 8.6, wk_stvd: '', wk_sfg: '', wk_tub: 'tubing-2.875-6.5', wk_cas: 'casing-7-29', wk_pmd: 9800, wk_ptvd: 9620, wk_tmd: 10150, wk_bmd: 10250, wk_pbtd: 10400, wk_tpmd: '', wk_to: 'top', wk_od: 10, wk_pump: 0.1, wk_mu: 2, wk_rough: 0.0018, wk_rheo: 'newtonian' };
const KG = { wk_gdir: 's2b', wk_gp: 1500, wk_gtvd: 10000, wk_glen: 2000, wk_gmix: 1000, wk_ghl: 40, wk_grho: 8.6, wk_gsg: 0.65, wk_gt: 150, wk_gz: 0.9 };
const KD = { wk_dk_on: true, wk_dk_path: 'annulus', wk_dk_d2: '', wk_dk_d1: '', wk_dk_md: '', wk_dk_tvd: '', wk_dk_pres: '', wk_dk_pexit: 0, wk_dk_ppg: 9.6, wk_dk_inj: 'pipe', wk_dk_injd: 4.276, wk_dk_curve: '200 5000\n400 4500\n600 3500\n800 2500', wk_dk_hhp: '', wk_dk_gppg: '', wk_dk_ggpm: '' };
const k = (t, o, id) => [t, at('wellkill', K, t, o, id)], kd = (o) => ['dynamic', (app) => { tab(app, 'wellkill', 'dynamic'); put(app, Object.assign({}, K, KD, o)); }], kg = (o) => ['gradient', (app) => { tab(app, 'wellkill', 'gradient'); put(app, Object.assign({}, KG, o)); }];
// the drawing of an example well, taken as the quick start says; clearing it brings the lists back
const drawn = (app) => { const W = app.win; W.WTS_schem.store.write(app.toWin(JSON.parse(JSON.stringify(W.WTS_schem_lib.SAMPLES.a1.build())))); tab(app, 'wellkill', 'sheet'); put(app, K); take(app, 'wellkill', 'wellkill_schematic'); };
const undrawn = (app) => { ['wk_take_no', 'wk_src_clear'].forEach((id) => { if (app.el(id)) { app.click(id); app.flush(100); } }); };
const RK = 'wk_res', RD = 'wk_dkres', RG = 'wk_gres';
const wellkill = {
  topics: ['sheet', 'strip', 'pump', 'dynamic', 'gradient', 'brines'],
  states: [k('sheet', {}, 'wk_tvd'), k('sheet', { wk_kwo: 10 }, 'wk_tvd'), k('sheet', { wk_kwo: 10.5, wk_ann: 10.5 }, 'wk_tvd'), k('sheet', { wk_kwo: 20, wk_tpmd: 9950 }, 'wk_tvd'), k('sheet', { wk_fg: 10.7 }, 'wk_tvd'), k('sheet', { wk_wf: 0.5, wk_fg: 10.8, wk_ann: 12 }, 'wk_tvd'), k('sheet', { wk_stvd: 7000, wk_sfg: 14 }, 'wk_tvd'), ['strip', at('wellkill', K, 'sheet', {}, 'wk_pres')],
    k('pump', {}, 'wk_rheo'), k('pump', { wk_spm: 80, wk_tvd: 9800 }, 'wk_rheo'), k('pump', { wk_rheo: 'fluid' }, 'wk_rh_fluid'), ['dynamic', at('wellkill', K, 'dynamic', { wk_dk_on: false }, 'wk_dk_on')], kd({}), kd({ wk_dk_injd: '' }), kd({ wk_dk_ppg: '' }), kd({ wk_dk_ppg: 8.4 }), kd({ wk_dk_path: 'pipe', wk_dk_curve: '' }), kd({ wk_dk_ppg: 11, wk_dk_gppg: '9 9.5 10', wk_dk_ggpm: '300 600 900' }), kd({ wk_dk_gppg: '9,5' }), kd({ wk_dk_gppg: '30', wk_dk_ggpm: '300' }), kd({ wk_dk_tvd: 12000, wk_dk_ppg: 14.9 }),
    ['dynamic', (app) => { tab(app, 'wellkill', 'dynamic'); take(app, 'wellkill', 'wellkill_wcd'); }], kg({}), kg({ wk_gdir: 'b2s', wk_gp: 3500 }), k('brines', {}), k('brines', { wk_kwo: 20 }),
    ['sheet', drawn], ['sheet', (app) => { undrawn(app); drawn(app); app.click('wk_take_yes'); app.flush(200); }, 'looked at'], ['sheet', (app) => { undrawn(app); put(app, K); app.click('wk_tvd'); }]],
  fields: { sheet: /^wk_(tvd|ob|wf|fg|ann|stvd|sfg|tub|cas|pmd|ptvd|tmd|bmd|pbtd|tpmd|to|od|pump|mu|rough)$/, strip: /^wk_(pres|kwo|spm)$/, pump: /^wk_(to|od|pump|mu|rough|rheo|rh_fluid)$/, dynamic: /^wk_dk_/, gradient: /^wk_g/, brines: /^$/ },
  menus: menu.concat('Copy the pump schedule'), after: folds, old: ['page', 'wellkill'], reset: undrawn,
  flows: {
    sheet(app, say) {
      drawn(app); say('The drawing leaves this open'); app.click('wk_take_yes'); app.flush(200); is(app, RK, 'Source', 'Well schematic'); const pale = () => !!app.el("wk_tub").closest(".pgk-dim"); if (!pale()) throw new Error('the lists are not pale: ' + app.el('wk_tub').closest('.fg-item').className); undrawn(app); if (pale()) throw new Error('the lists are still grey');
      at('wellkill', K, 'sheet', {})(app); is(app, RK, 'Kill fluid used', '10.80 ppg'); is(app, RK, 'Total to pump', '76.7 bbl'); is(app, RK, 'Pump strokes', '767'); is(app, RK, 'Max surface pressure at start', '6,812'); one(app, { wk_tvd: 9800 }, [RK, 'Kill fluid used', '11.00 ppg']); one(app, { wk_ob: 300 }, [RK, 'Kill fluid used', '11.00 ppg']);
      one(app, { wk_tub: 'tubing-3.5-9.3' }, [RK, 'Total to pump', '108 bbl']); one(app, { wk_to: 'pbtd' }, [RK, 'Total to pump', '86.9 bbl']); one(app, { wk_pump: 0.05 }, [RK, 'Pump strokes', '1,534']); one(app, { wk_kwo: 10 }, [RK, 'Surface pressure needed at end', '200']);
      put(app, { wk_pres: 6500 }); is(app, RK, 'Kill fluid used', '12.90 ppg'); is(app, RK, 'Total to pump', '76.7 bbl'); is(app, RK, 'Max surface pressure at end', '1,092 psi'); put(app, K);
      one(app, { wk_stvd: 7000 }, [RK, 'Governing limit', 'no line']); one(app, { wk_stvd: 7000, wk_sfg: 14 }, [RK, 'Governing limit', 'casing shoe']);
    },
    strip(app, say) { at('wellkill', K, 'sheet', { wk_kwo: 10 })(app); tile(app, 'Kill fluid', '10.00 ppg', 'bad'); is(app, RK, 'Overbalance at top', '-200 psi'); put(app, { wk_kwo: 10.5 }); tile(app, 'Kill fluid', '10.50 ppg', 'warn'); is(app, RK, 'Overbalance at top', '60 psi'); put(app, K); one(app, { wk_pres: 5600 }, [RK, 'Kill fluid used', '11.20 ppg']); one(app, { wk_spm: 80 }, [RK, 'Pump pressure to keep', '4,350 psi']); is(app, RK, 'Pump pressure to keep', '1,144 psi'); },
    pump(app, say) {
      at('wellkill', K, 'pump', {})(app); one(app, { wk_mu: 20 }, [RK, 'Friction pressure at', '1,648 psi']); one(app, { wk_rough: 0.006 }, [RK, 'Friction pressure at', '1,440 psi']); put(app, { wk_pres: 6500 }); is(app, RK, 'Pump pressure to keep', '1,346 psi'); say('exceeds the static maximum surface pressure'); put(app, { wk_spm: 20 }); is(app, RK, 'Pump pressure to keep', '361 psi'); say('stays below the static maximum surface pressure'); put(app, { wk_spm: '' }); is(app, RK, 'Friction pressure at', 'no line'); put(app, K);
    },
    dynamic(app, say) {
      tab(app, 'wellkill', 'dynamic'); put(app, Object.assign({}, K, KD)); is(app, RD, 'Static kill density', '10.38 ppg'); is(app, RD, 'Minimum kill rate', '548.4 gpm'); is(app, RD, 'Pump pressure at the kill rate', '1,000 psi'); is(app, RD, 'Hydraulic power', '320 hp'); is(app, RD, 'Pump curve maximum', '3,758 psi'); say('The pump delivers the kill rate');
      one(app, { wk_dk_injd: '' }, [RD, 'Pump pressure at the kill rate', '10,723 psi']); one(app, { wk_dk_pexit: 300 }, [RD, 'Minimum kill rate', '268 gpm']); one(app, { wk_dk_md: 11000 }, [RD, 'Minimum kill rate', '521.2 gpm']); put(app, { wk_dk_on: false });
    },
    gradient(app, say) { tab(app, 'wellkill', 'gradient'); put(app, KG); is(app, RG, 'Bottomhole pressure', '4,900.5 psig'); one(app, { wk_glen: 4000 }, [RG, 'Bottomhole pressure', '4,079 psig']); one(app, { wk_gz: 0.8 }, [RG, 'Bottomhole pressure', '4,912.3 psig']); one(app, { wk_glen: 9500 }, [RG, 'Bottomhole pressure', 'no line']); one(app, { wk_gdir: 'b2s', wk_gp: 3000 }, [RG, 'Bottomhole pressure', 'no line']); },
    brines(app, say) { at('wellkill', K, 'brines', { wk_pres: 6500 })(app); say('Clear brines that reach 12.90 ppg: K formate, CaBr2'); is(app, 'wk_brbox', 'Potassium formate', '13.10'); is(app, 'wk_brbox', 'Sodium bromide', '12.50 | 1.50 | 1,498 | no'); is(app, 'wk_brbox', 'Calcium chloride', '11.60 | 1.39 | 1,390 | no'); put(app, K); }
  }
};

// ── Bottoms Up Time ──
const CB = { circ_mode: 'forward', circ_end: 'closed', circ_fluid: 'newtonian', circ_q: 84, circ_vp: 90, circ_rho: 10, circ_mu: 1.5, circ_back: 0, circ_s1_md: 10000, circ_s1_id: 2.992, circ_s1_od: 3.5, circ_s1_rough: 0.0018, circ_h1_md: 10000, circ_h1_id: 6.276, circ_h1_rough: 0.0018, circ_tvdsrc: 'linear', circ_tvd: 10000, circ_surf: 0, circ_tools: 0, circ_frac: '', circ_pore: '', circ_tfrac: '', circ_kc: 0.45 };
const c = (t, o, id) => [t, (app) => { tab(app, 'bottomsup', t); put(app, Object.assign({}, CB, o)); if (id) app.click(id); app.flush(30); }], RC = 'circ_res', RT = 'circ_sres';
const inside = (app, x) => { const W = app.win; W.WTS_schem.store.write(app.toWin(JSON.parse(JSON.stringify(W.WTS_schem_lib.SAMPLES[x].build())))); take(app, 'bottomsup', 'bottomsup_schematic'); };
const bottomsup = {
  topics: ['quick', 'circ', 'trip'],
  states: [['quick', (app) => { tab(app, 'bottomsup', 'quick'); app.click('bu_q'); }], c('circ', {}, 'circ_q'), c('circ', { circ_frac: 15, circ_fluid: 'pvyp' }, 'circ_q'), c('circ', { circ_frac: 10.02, circ_tvdsrc: 'model', circ_q: 300, circ_fluid: 'pvyp' }, 'circ_q'), c('circ', { circ_tvdsrc: 'schem' }, 'circ_q'),
    c('trip', {}, 'circ_vp'), c('trip', { circ_pore: 9.9, circ_tfrac: 12, circ_fluid: 'pvyp' }, 'circ_vp'), c('trip', { circ_pore: 9.97, circ_tfrac: 10.03 }, 'circ_vp'), ['circ', (app) => { tab(app, 'bottomsup', 'circ'); inside(app, 'i9'); app.click('circ_q'); }], ['circ', (app) => { put(app, { circ_flow: 'in' }); app.click('circ_q'); }], ['trip', (app) => { tab(app, 'bottomsup', 'trip'); app.click('circ_vp'); }]],
  fields: { quick: /^bu_/, circ: /^circ_(on|mode|q|fluid|rho|mu|pv|yp|back|surf|tools|frac|tvd|tvdsrc|flow|[sh]\d_\w+)$/, trip: /^circ_(on|end|vp|fluid|rho|mu|pv|yp|back|pore|tfrac|kc|tvd|tvdsrc|flow|[sh]\d_\w+)$/ },
  menus: menu.concat('Bottoms-up'), after: folds, old: ['time', 'page', 'circ'],
  flows: {
    quick(app, say) { tab(app, 'bottomsup', 'quick'); put(app, { bu_q: 5000, bu_vol: 25 }); one(app, { bu_q: 2500 }, ['bu_res', 'Bottoms Up Time', '14.4 minutes']); put(app, { bu_q: 2400, bu_vol: 58 }); is(app, 'bu_res', 'Bottoms Up Time', '34.8 minutes'); say('0:34:48'); tile(app, 'Quick time', '34.8 min'); put(app, { bu_q: 5000, bu_vol: 25 }); },
    circ(app, say) {
      tab(app, 'bottomsup', 'circ'); put(app, CB); is(app, RC, 'Pump pressure', '122.5 psi'); is(app, RC, 'Bottoms-up, forward', '131.8 min'); one(app, { circ_mode: 'reverse' }, [RC, 'Bottom-hole pressure', '5,303.2 psi']); is(app, RC, 'Bottom-hole pressure', '5,219.3 psi'); one(app, { circ_s1_id: 2.441 }, [RC, '\u0394p string', '284']);
      put(app, { circ_q: 168 }); is(app, RC, 'Pump pressure', '447.1 psi'); is(app, RC, 'ECD at', '10.13 ppg'); is(app, RC, 'Bottoms-up, forward', '65.9 min'); put(app, CB); const o = app.el('circ_s1_tub'); app.select(o, 'tubing-2.875-6.5'); app.flush(60); if (app.el('circ_s1_id').value !== '2.441' || app.el('circ_s1_od').value !== '2.875') throw new Error('a pipe of the list fills in its sizes'); app.select(o, ''); put(app, CB);
      app.click('circ_usevol'); app.flush(60); if (app.el('bu_vol').value !== '86.96') throw new Error('the volume goes into Quick time'); one(app, { circ_h1_md: 9000 }, [RC, 'Pump pressure', 'no line']);
    },
    trip(app, say) { tab(app, 'bottomsup', 'trip'); put(app, CB); is(app, RT, 'Annulus \u0394p', '21.7 psi'); is(app, RT, 'Maximum trip speed', 'no line'); put(app, { circ_vp: 180, circ_pore: 9.9 }); is(app, RT, 'Annulus \u0394p', '76.4 psi'); is(app, RT, 'Swab EMW', '9.853 ppg'); say('is below the pore-pressure EMW'); is(app, RT, 'Maximum trip speed, swab', '145.8 ft/min'); if (app.findAll('#circ_sres tbody tr').length !== 12) throw new Error('twelve speeds'); put(app, CB); one(app, { circ_kc: 0.3 }, [RT, 'Annulus \u0394p', '15.7 psi']); one(app, { circ_tfrac: 15 }, [RT, 'Maximum trip speed, surge', '']); }
  }
};

// ── Cement & Brines ──
const CM = { cmf_dh: 8.5, cmf_od: 7, cmf_cid: 6.276, cmf_shoe: 10000, cmf_toc: 8000, cmf_track: 80, cmf_ex: 20, cmf_rho: 15.8, cmf_sgc: 3.14, cmf_sack: 94, cmf_a: '8', cmf_ra: 14.2, cmf_va: 100, cmf_b: '5', cmf_rb: 11.6, cmf_vb: 100, cmf_tgt: 13, cmf_vt: 300, cmf_rh_r600: 56, cmf_rh_r300: 34, cmf_rh_r200: 26, cmf_rh_r100: 17, cmf_rh_r6: 4, cmf_rh_r3: 3 };
const f = (t, o, id, after) => [t, at('complfluids', CM, t, o, id, after)], RA = 'cmf_cres', RB = 'cmf_bres', RH = 'cmf_rh_res', press = (app, ...ids) => ids.forEach((id) => { app.click(id); app.flush(60); });
const complfluids = {
  topics: ['cement', 'brine', 'rheo'],
  states: [f('cement', {}, 'cmf_dh'), f('cement', { cmf_rho: 13 }, 'cmf_dh'), f('cement', { cmf_rho: 17.5 }, 'cmf_dh'), f('brine', {}, 'cmf_ra'), f('brine', { cmf_ra: 15 }, 'cmf_ra'), f('brine', { cmf_b: '4', cmf_rb: 10 }, 'cmf_ra'), f('brine', { cmf_a: '5', cmf_ra: 10, cmf_rb: 9, cmf_tgt: '' }, 'cmf_ra'), f('rheo', {}, 'cmf_rh_r600'), f('rheo', { cmf_rh_r3: '' }, 'cmf_rh_r600'), f('rheo', { cmf_rh_r600: 80 }, 'cmf_rh_r600'), f('rheo', { cmf_rh_r300: 40 }, 'cmf_rh_r600'),
    f('rheo', {}, 'cmf_rh_r600', (app) => { put(app, { cmf_rh_name: '' }); press(app, 'cmf_rh_save'); }), f('rheo', {}, 'cmf_rh_r600', (app) => press(app, 'cmf_rh_load'))],
  fields: { cement: /^cmf_(dh|od|cid|shoe|toc|track|ex|rho|sgc|sack)$/, brine: /^cmf_(a|ra|va|b|rb|vb|tgt|vt)$/, rheo: /^cmf_rh_/ }, menus: menu, after: folds, old: ['page', 'complfluids'],
  flows: {
    cement(app, say) { at('complfluids', CM, 'cement', {})(app); is(app, RA, 'Total slurry', '57.3 bbl'); one(app, { cmf_dh: 9 }, [RA, 'Total slurry', '77.7 bbl']); one(app, { cmf_sack: 110 }, [RA, 'Total slurry', '57.3 bbl'], [RA, 'Cement', '240']); put(app, { cmf_ex: 50 }); is(app, RA, 'Total slurry', '70.8 bbl'); is(app, RA, 'Cement', '347 sacks'); is(app, RA, 'Displacement', '379.6 bbl'); put(app, CM); one(app, { cmf_rho: 13 }, [RA, 'Water-to', '89.7 %']); },
    brine(app, say) { at('complfluids', CM, 'brine', { cmf_tgt: 12 })(app); is(app, RB, 'Brine A for target', '46.2 bbl'); is(app, RB, 'Brine B for target', '253.8 bbl'); one(app, { cmf_va: 200 }, [RB, 'Brine A for target', '46.2 bbl']); one(app, { cmf_tgt: 15 }, [RB, 'Brine A for target', 'no line']); one(app, { cmf_vt: '' }, [RB, 'Brine A for target', 'no line']); put(app, CM); },
    rheo(app, say) {
      at('complfluids', CM, 'rheo', {})(app); is(app, RH, 'Bingham plastic viscosity PV', '22 cp'); is(app, RH, 'Bingham yield point YP', '12 dial'); is(app, RH, 'Power law, pipe: n', '0.719'); is(app, RH, 'Power law, annulus: n', '0.494'); const rss = ['Newtonian', 'Bingham plastic', 'Power law (', 'Herschel-Bulkley ('].map((l) => parseFloat(app.findAll('#cmf_rh_res tbody tr').filter((r) => T(r.cells[0]).indexOf(l) === 0).map((r) => T(r.cells[1]))[0])); if (rss.indexOf(Math.min(...rss)) !== 3 || rss.indexOf(Math.max(...rss)) !== 1) throw new Error('best and worst fit: ' + rss);
      one(app, { cmf_rh_ppg: 12, cmf_rh_t: 200 }, [RH, 'Power law, pipe: n', '0.719']); put(app, { cmf_rh_name: 'Help mud', cmf_rh_model: 'powerLaw' }); press(app, 'cmf_rh_save'); say('Saved "Help mud"'); press(app, 'cmf_rh_save'); say('Updated "Help mud"'); app.hook.nav('bottomsup'); app.flush(200); if (!Array.from(app.el('circ_fluid').options).some((x) => /Help mud/.test(x.textContent))) throw new Error('Bottoms Up offers the fluid');
      app.hook.nav('wellkill'); app.flush(200); tab(app, 'wellkill', 'pump'); put(app, K); const x = Array.from(app.el('wk_rh_fluid').options).filter((z) => /Help mud/.test(z.textContent))[0]; put(app, { wk_rheo: 'fluid', wk_rh_fluid: x.value }); is(app, RK, 'Friction pressure at', '1,514 psi'); put(app, { wk_rheo: 'newtonian' });
      app.hook.nav('complfluids'); app.flush(200); tab(app, 'complfluids', 'rheo'); const l = app.el('cmf_rh_list'); app.select(l, Array.from(l.options).filter((z) => /Help mud/.test(z.textContent))[0].value); press(app, 'cmf_rh_load'); say('Loaded "Help mud"'); press(app, 'cmf_rh_del'); say('Deleted "Help mud"');
    }
  }
};

// ── Casing & Tubing Size, Chemical & Dosage ──
const G = { ct_cas: 0, ct_tub: 0, ct_cl: 10000, ct_tl: 9800 }, H = { ch_q: 12000, cl_a: 29.3, cl_b: 0, cl_n: 0.1, cl_d: 1 };
const casing = { topics: ['casing'], states: [['casing', at('casing', G, null, {})], ['casing', at('casing', G, null, { ct_cas: 14 })]], fields: { casing: /^ct_/ }, menus: menu.concat('Integrity'), after: folds, old: ['page'],
  flows: { page(app, say) { put(app, { ct_cas: 14, ct_tub: 2, ct_cl: 10000, ct_tl: 9800 }); ['0.005788', '56.72', '0.02912', '285.37'].forEach(say); one(app, { ct_tl: 11000 }, ['ct_res', 'Total Annular Volume', '291.2']); one(app, { ct_cas: 0, ct_tub: 8 }, ['ct_res', 'Total Annular Volume', 'no line']); put(app, G); } } };
const rates = (app) => app.findAll('#ch_edit tbody tr').map((r) => T(r.cells[2])).join(' ');
const chem = { topics: ['chem'], states: [['chem', at('chem', H, null, {})]], fields: { chem: /^c[hl]_/ }, menus: menu.concat('Chemical Injection'), after: folds, old: ['page', 'rate', 'chloride'],
  flows: { page(app, say) {
    put(app, H); if (rates(app) !== '1.32 13.25 39.75') throw new Error(rates(app)); say('103,868.5'); one(app, { cl_n: 0.01 }, ['cl_res', 'Chlorides', '10,386.9']); one(app, { cl_b: 30 }, ['cl_res', 'Chlorides', 'no line']); put(app, { ch_q: 6000, cl_d: 10 }); if (rates(app) !== '0.66 6.62 19.87') throw new Error(rates(app)); say('10,386.9');
    put(app, H); put(app, { ch_prod: 'Biocide', ch_ppm: 5 }); app.click(app.findAll('#ch_card button').filter((b) => T(b) === '+ Add')[0]); app.flush(30); if (rates(app) !== '1.32 13.25 39.75 6.62') throw new Error(rates(app)); app.click(app.findAll('#ch_edit button').pop()); app.flush(30); if (rates(app) !== '1.32 13.25 39.75') throw new Error(rates(app)); put(app, { ch_prod: 'Antifoam', ch_ppm: 1 });
  } } };

// ── Integrity: the oil well of Nodal Analysis, as the examples say ──
const IB = { ig_r_0_grade: 'L80', ig_r_1_grade: 'L80', ig_r_0_coll: 11170, ig_r_1_coll: 5410, ig_r_1_burst: '', ig_pk_md: 7900, ig_pk_bore: 3.25, ig_pk_type: 'free', ig_pk_so: '', ig_fl_bk: 0.465 }, IL = { ig_ld_ptest: 2500, ig_ld_pinj: 5000, ig_ld_sithp: '', ig_ld_evac: '', ig_df_burst: 1.1 };
const go = (app, n) => { app.click('ig_tab_' + n); app.flush(60); }, act = (app, a, i) => { const b = app.findAll('#pgBody [data-act="' + a + '"]')[i || 0]; if (!b) throw new Error('no button ' + a); app.click(b); app.flush(60); };
// the oil example, once per run: another module may have left its own well in the model
const oil = (app) => { if (!app.t2oil) { app.t2oil = true; app.hook.nav('wellperf'); app.flush(200); const b = app.find('[data-ex="oil"]'); app.click(b); app.flush(100); if (/Press again/.test(b.textContent)) app.click(b); app.flush(400); app.hook.nav('integrity'); app.flush(200); } };
const rated = (app, o) => { oil(app); go(app, 1); put(app, Object.assign({}, IB, o)); }, loads = (app, o) => { go(app, 2); put(app, Object.assign({}, IL, o)); };
const none = (app, a) => { for (let i = 0; i < 30 && app.findAll('#pgBody [data-act="' + a + '"]').length; i++) act(app, a, 0); };
const steps = (app, o) => { go(app, 4); none(app, 'tsf-del'); act(app, 'tsf-defaults'); act(app, 'tsf-add'); put(app, Object.assign({ ig_tsf_s1_thp_psig: 3000, ig_tsf_s2_id: 'flow', ig_tsf_s2_kind: 'flow', ig_tsf_s2_thp_psig: 300, ig_tsf_s2_q: 1000 }, o)); };
const chain = (app, o, v) => { go(app, 5); none(app, 'apb-del'); act(app, 'apb-add'); put(app, Object.assign({ ig_apb_on_A: true, ig_apb_fl_A: 'water', ig_apb_gas_A: '', ig_apb_bal_A: 'thin', ig_apb_open_A: false, ig_apb_V_A: '', ig_apb_v_0: 41 }, o)); };
const coil = (app, o) => { go(app, 4); if (app.findAll('[data-act="wct-open"]').length) act(app, 'wct-open'); put(app, Object.assign({ ig_ct_grade: 'CT90', ig_ct_use: 'job', ig_ct_end: 'closed', ig_ct_s0_od: 1.5, ig_ct_s0_wall: 0.125, ig_ct_top: 0, ig_ct_bot: 7900, ig_ct_host: 2.205, ig_ct_inppg: 8.4, ig_ct_outppg: 8.4, ig_ct_pin: 2000, ig_ct_whp: 500, ig_ct_coll: 11000, ig_ct_f1: '', ig_ct_f2: '', ig_ct_st: '' }, o)); };
const i = (id, bring) => [id, bring], RI = 'ig_res';
const integrity = {
  topics: ['pipe', 'loads', 'plot', 'string', 'annulus', 'summary'],
  states: [i('pipe', (app) => go(app, 1)), i('string', (app) => go(app, 4)), i('annulus', (app) => go(app, 5)), i('pipe', (app) => { oil(app); go(app, 1); }), i('plot', (app) => go(app, 3)), i('string', (app) => { go(app, 4); act(app, 'tsf-defaults'); }), i('annulus', (app) => go(app, 5)), i('pipe', (app) => rated(app, {})),
    i('loads', (app) => loads(app, { ig_ld_ptest: 6600 })), i('loads', (app) => { rated(app, { ig_r_1_coll: '' }); loads(app, {}); }), i('summary', (app) => go(app, 6)), i('plot', (app) => { rated(app, {}); loads(app, { ig_ld_pinj: 9500 }); go(app, 3); }), i('summary', (app) => go(app, 6)), i('summary', (app) => { loads(app, {}); go(app, 6); }), i('plot', (app) => go(app, 3)),
    i('string', (app) => steps(app, {})), i('string', (app) => { steps(app, { ig_tsf_s2_kind: 'stim', ig_tsf_s2_thp_psig: 6500 }); app.findAll('#ig_pn_4 .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(40); }), i('string', (app) => put(app, { ig_tsf_s2_kind: 'flow', ig_tsf_s2_q: '' })), i('string', (app) => { act(app, 'wct-open'); }), i('string', (app) => coil(app, {})), i('string', (app) => coil(app, { ig_ct_coll: '' })), i('string', (app) => coil(app, { ig_ct_end: 'open' })), i('string', (app) => coil(app, { ig_ct_yp: 80000 })), i('string', (app) => coil(app, { ig_ct_yp: 90000, ig_ct_pin: 30000 })), i('string', (app) => coil(app, { ig_ct_s0_od: 2.375 })), i('string', (app) => coil(app, { ig_ct_whp: 9000 })), i('summary', (app) => go(app, 6)),
    i('annulus', (app) => chain(app, {})), i('annulus', (app) => chain(app, { ig_apb_v_0: 120 })), i('annulus', (app) => chain(app, { ig_apb_fl_A: 'oil' })), i('annulus', (app) => chain(app, { ig_apb_open_A: true })), i('annulus', (app) => { chain(app, {}); put(app, { ig_apb_on_B: true, ig_apb_v_0: 88 }); }), i('annulus', (app) => { put(app, { ig_apb_on_B: false, ig_apb_k_0: 'step' }); })],
  fields: { pipe: /^ig_(r|pk|fl)_/, loads: /^ig_(use|ld|df)_/, plot: /^ig_plotStr$/, string: /^ig_(tsf|ct)_/, annulus: /^ig_apb_/, summary: /^$/ },
  menus: menu.concat('Casing & Tubing', 'Cement & Brines', 'Test Data Sheet', 'PDF', 'Bleed to', 'Operating step'), after: null, old: ['page', 'integrity', 'packer', 'fluids', 'factors', 'conductivity'],
  flows: {
    pipe(app, say) { rated(app, {}); is(app, RI, '1 tubing', 'L80 / 80,000 | 10,567'); is(app, RI, '2 casing', 'L80 / 80,000 | 7,240'); one(app, { ig_r_1_grade: 'K55' }, [RI, '2 casing', 'K55 / 55,000 | 4,978']); },
    loads(app, say) { rated(app, {}); loads(app, {}); is(app, RI, 'Injection (below the packer)', '\u2713 triaxial (von Mises) at 8,100 ft MD, SF 1.692 vs DF 1.25'); is(app, RI, 'Full evacuation', '\u2713 collapse at 8,100 ft MD, SF 1.427 vs DF 1'); one(app, { ig_ld_ptest: 5000 }, [RI, 'Annulus pressure test', '\u2713']); one(app, { ig_ld_ptest: 6600 }, [RI, 'Annulus pressure test', '\u2717']); one(app, { ig_ld_pinj: 8000 }, [RI, 'Injection (below the packer)', '\u2717']); tile(app, 'Governing', 'Injection'); one(app, { ig_ld_ptest: '' }, [RI, 'Annulus pressure test', 'no line']); put(app, { ig_df_burst: '' }); if (app.el('ig_df_burst').value !== '1.1') throw new Error('the default comes back'); },
    plot(app, say) { rated(app, {}); loads(app, {}); go(app, 3); put(app, { ig_plotStr: '1' }); is(app, RI, 'Highest utilisation', '0.739 at 8,100 ft MD'); put(app, { ig_plotStr: '0' }); is(app, RI, 'Highest utilisation', '0.524 at 7,900 ft MD'); put(app, { ig_plotStr: '1' }); },
    string(app, say) {
      rated(app, {}); steps(app, {}); say('43.38 in (step test)'); say('39.2 in (step flow)'); is(app, RI, 'Seal length needed', '8.88 ft'); go(app, 1); put(app, { ig_pk_bore: 4 }); say('78.37 in (step test)'); put(app, { ig_pk_bore: 3.25, ig_pk_type: 'anchored' }); say('19,531'); put(app, { ig_pk_type: 'free' }); go(app, 4);
      const o = Array.from(app.el('ig_tsf_annstep').options).map((x) => x.value).join(); if (o !== 'set,test,flow') throw new Error('the list of steps is ' + o); put(app, { ig_tsf_annstep: 'flow' }); const loss = () => parseFloat(row(app, RI, 'Heat loss')); const a = loss(); put(app, { ig_tsf_k_ann_A: 0.1 }); if (!(loss() < a / 2)) throw new Error('heat loss ' + a + ' to ' + loss()); put(app, { ig_tsf_k_ann_A: 0.36 });
      coil(app, {}); say('Every check is within its design factor'); act(app, 'wct-del');
    },
    annulus(app, say) { rated(app, {}); steps(app, {}); chain(app, { ig_apb_v_0: 20 }); tile(app, 'Annulus A', '1,901 psig'); put(app, { ig_apb_v_0: 41 }); tile(app, 'Annulus A', '3,480 psig'); is(app, RI, 'Allowable', '6,581.8 psi'); const t = (o, v) => { put(app, o); tile(app, 'Annulus A', v); }; t({ ig_apb_gas_A: 5 }, '20 psig'); t({ ig_apb_gas_A: '', ig_apb_bal_A: 'off' }, '4,287 psig'); t({ ig_apb_bal_A: 'thin', ig_apb_V_A: 100 }, '3,480 psig'); put(app, { ig_apb_V_A: '', ig_apb_k_0: 'step' }); put(app, { ig_apb_sv_0: 'flow' }); tile(app, 'Annulus A', 'psig'); },
    summary(app, say) { rated(app, {}); loads(app, {}); go(app, 6); const r = app.findAll('#ig_res .rbox').filter((b) => /^Integrity summary/.test(T(b)))[0].querySelectorAll('tbody tr'); if (r.length !== 8 || !/^Injection \u2014 casing below the packer/.test(T(r[0])) || !/1\.692/.test(T(r[0]))) throw new Error('first line: ' + T(r[0]) + ', ' + r.length); say('every load case is within its design factors'); }
  }
};
module.exports = { wellkill, integrity, bottomsup, complfluids, casing, chem };
