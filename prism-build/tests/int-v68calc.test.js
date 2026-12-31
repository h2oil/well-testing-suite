// Release 6.8, the four groups together: one physical question gets one answer, or a difference with a reason, wherever the app answers it.
//   VC1 mass of a gas rate, H2S and heating value in every standard base · VC2 LFL · VC3 one hole on five pages · VC4 sour gas in the noise of a valve · VC5 leak of a rich gas: the truth lies in the range, no ✓ above the limit
//   VC6 hydrate temperature on three pages, the yellow line on the pages with the gravity curve · VC7 gas flare against oil burner at equal heat, noise at a distance · VC8 a point behind the gas cloud is not free of H2S
//   VC9 TVD and volumes · VC10 fittings and the bare pipe against a hand calculation and Pipe Sizing
'use strict';
const WP = 'V68C', SWEET = { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 }, SOUR = { c1: 55, c2: 6, c3: 3, nc4: 1, co2: 5, h2s: 30 }, RICH = { c1: 65, c2: 13, c3: 10, ic4: 2, nc4: 3.5, ic5: 1, nc5: 1, c6: 1, c7: 2, n2: 1.5 };
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(), go = (app, r) => { app.hook.nav(r); app.flush(400); const F = app.win.WTS_pageKit.get(r); if (F) F.after(); return F; };
const put = (app, id, v) => { const e = app.el(id), W = app.win; if (e.tagName === 'SELECT' || W.WTS_units.applyCanonical(e, +v) === null) e.value = String(v); e.dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(200); };
const t = (name, run, o) => Object.assign({ name, wp: WP, run }, o);
const cloud = (W, o) => W.WTS_gascloud_compute(Object.assign({ src: 'flare', q: 10, d: 19.7, h: 100, dir: 'up', t: 60, gas: 'comp', x: SWEET, set: 'low', u: 11, cls: 'D', ta: 68 }, o));

module.exports = [
  t('VC1 mass, H2S and heat of one gas rate are the same on Gas PVT, the gas cloud, the noise page and H2S Safety, in every standard base', (app, assert) => {
    const W = app.win, B = W.WTS_baseConditions; app.flush(5);
    for (const o of B.OPTIONS.map((x) => x.key)) for (const x of [SWEET, SOUR]) {
      B.set(o); app.flush(20); const b = B.resolve(60, 14.696), g = W.WTS_gascomp.compute({ x }), hand = 10e6 / 24 / (10.7316 * (b.Tb_F + 459.67) / b.Pb_psia) * g.M, c = cloud(W, { x, vm: B.molarVolume(b) });
      assert.rel(W.WTS_gascomp.convert({ q: 10, unit: 'MMscf/d', M: g.M }).lbh, hand, 1e-5, o); assert.rel(c.m_lbhr, hand, 1e-5, o); assert.rel(W.WTS_noise.valve({ kind: 'valve', q: 10, sg: g.G, p1: 500, p2: 90, t1: 95, vd: 3, id: 3.826, wt: 0.337 }).m * 3600 / 0.45359237, hand, 1e-5, o);
      assert.rel(W.WTS_h2s_roe(10, x.h2s * 1e4).h2s_lbd / 24, c.h2s_lbhr, 1e-4, 'H2S, ' + o); assert.rel(W.WTS_h2s_so2(10, x.h2s * 1e4, 98).h2s_lbhr, 0.02 * c.h2s_lbhr, 1e-4);
    }
  }),
  t('VC1b Flare Simulation with the composition: moles times the heat of a mole, also when the standard volume is at 0 °C', (app, assert) => {
    const W = app.win, B = W.WTS_baseConditions; app.flush(5); W.WTS_gascomp.set({ x: SWEET }); const g = W.WTS_gascomp.compute({ x: SWEET });
    ['calc', '0C_101.325', '60F_14.73'].forEach((o) => {
      B.set(o); app.flush(50); const vm = B.molarVolume(B.resolve(60, 14.696)), F = go(app, 'flare'); put(app, 'fl_flow', 10); put(app, 'fl_eff', 100); const m = W.WTS_takeFrom.menu('flare').find((x) => x.label === 'Gas composition'); assert.ok(m && !m.why, o); m.run(); app.flush(100); app.click(app.findAll('.wts-take-f button').pop()); app.flush(400);
      assert.rel(W._flKeep.Q_BTU_hr, 10e6 / vm / 24 * g.lhv * 379.48, 1e-3, o);
    });
  }),
  t('VC2 one LFL: composition page and gas cloud, with inert gas, H2S and a heavy C7+', (app, assert) => {
    const W = app.win; for (const x of [SWEET, SOUR, RICH, { c1: 60, c2: 5, c7: 5, co2: 30 }, { c1: 40, n2: 58, h2s: 2 }]) for (const m7 of [null, 150]) { const g = W.WTS_gascomp.compute({ x, m7, sg7: m7 ? 0.8 : null }), l = W.WTS_gascloud_lfl({ x, m7, set: 'low' }); assert.rel(l.lfl, g.lfl, 1e-9); assert.rel(l.M, g.M, 1e-9); }
  }),
  t('VC3 one hole passes one rate: gas cloud (leak), choke, restriction orifice, the relief valve formula', (app, assert) => {
    const W = app.win, A = Math.PI / 16, cd = 0.85, T = 95 + 459.67;
    for (const x of [SWEET, SOUR]) for (const p of [100, 1000, 3000]) {
      const c = cloud(W, { src: 'leak', p, hole: 0.5, cd, h: 3.3, dir: 'level', t: 95, x }), sg = c.sg, k = c.k, mm = c.m_lbhr / c.M * 379.48 * 24 / 1e6;
      assert.rel(W.WTS_chokeperf_gasRate({ s64: 32, cd, p1a: p + 14.696, p2a: 14.696, tR: T, sg, k, z: c.Z, Tb_R: 519.67, Pb: 14.696 }) / 1000, mm, 1e-3, 'choke ' + p); assert.rel(W.WTS_ro_flow(32, p + 14.696, sg, T, cd, c.Z), mm, 5e-3, 'orifice ' + p);
      assert.rel(520 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1))) * cd * A * (p + 14.696) * Math.sqrt(c.M / (T * c.Z)), c.m_lbhr, 2e-3, 'API 520 ' + p);
    }
  }),
  t('VC4 noise of a valve knows the gravity only: with 30 % H2S or a rich gas the level moves by less than 1 dB, well inside the margin of 5 dB', (app, assert) => {
    const W = app.win, st = W.WTS_gaspvt_state, is = W.WTS_gaspvt_isenthalpic;
    for (const x of [SOUR, RICH]) for (const p1 of [500, 1000]) {
      const g = W.WTS_gascomp.compute({ x }), v = g.viaGravity, L = () => W.WTS_noise.valve({ kind: 'valve', q: 10, sg: g.G, p1, p2: 90, t1: 95, vd: 3, id: 3.826, wt: 0.337 }).L1, a = L(); let b;
      try { W.WTS_gaspvt_state = (s, p, f) => { const r = W.WTS_gascomp.compute({ x, p, t: f }); return r.ok && r.z != null ? { z: r.z, rho: r.rho, k: r.k0, c: r.c } : null; }; W.WTS_gaspvt_isenthalpic = (o) => is(Object.assign({}, o, { co2: v.co2, h2s: v.h2s, n2: v.n2 })); b = L(); } finally { W.WTS_gaspvt_state = st; W.WTS_gaspvt_isenthalpic = is; }
      assert.near(a, b, 1, p1 + ' psig');
    }
  }),
  t('VC5 Leak Rate works from the gravity: a leak worked forward with the composition of the gas stays inside the range, and a rich gas above the limit gets no ✓', (app, assert) => {
    const W = app.win, V = 75.24, A = 14.696, K = 519.67 / 14.696, C = W.WTS_gascomp;
    const test = (x, p0, T, q) => {
      const g = C.compute({ x }), v = g.viaGravity, N = (p) => V * p / C.compute({ x, p, t: T }).z / (T + 459.67) * K, rows = [];
      for (let m = 0; m <= 60; m += 10) { let lo = p0 + A, hi = lo + 1500, w = N(lo) + q * m; for (let i = 0; i < 50; i++) { const c = (lo + hi) / 2; if (N(c) < w) lo = c; else hi = c; } rows.push({ t: m, p: lo - A }); }
      const r = W.WTS_leakrate_compute(app.toWin({ mode: 'press', fill: 'gas', leak: 'gas', what: 'sssv', psrc: 9000, T, dT: 0, res: 0.1, uV: 0, sg: g.G, co2: v.co2, h2s: v.h2s, n2: v.n2, rows, vol: { mode: 'typed', V }, lim: { key: 'us_sssv' }, patm: A })); assert.ok(r.ok, JSON.stringify(r.errors)); return r;
    };
    [[SWEET, 485], [SWEET, 985], [SOUR, 485], [SOUR, 985], [SOUR, 1985], [RICH, 485], [RICH, 985], [RICH, 1985]].forEach(([x, p]) => { const r = test(x, p, 80, 14); assert.ok(r.atMost >= 0.995 * 14, p + ': at most ' + r.atMost); assert.ok(Math.abs(r.q - 14) <= 1.02 * r.U, p + ': ' + r.q + ' ± ' + r.U); });
    // k for the point where the leak slows down: the shares of CO2, H2S and N2 in the unit of that engine. A volume that filled up to 60 % of the high side is no pass, whatever the gas
    [[0.7, 0, 0, 0], [0.7, 2, 0, 1.5], [0.862, 5, 30, 0]].forEach(([sg, co2, h2s, n2]) => { const f = W.WTS_leakrate_compute(app.toWin({ mode: 'press', fill: 'gas', leak: 'gas', what: 'sssv', psrc: 875, T: 80, dT: 0, res: 0.1, uV: 0, sg, co2, h2s, n2, rows: [0, 5, 10, 15, 20].map((m, i) => ({ t: m, p: 500 + i * 8 })), vol: { mode: 'typed', V }, lim: { key: 'us_sssv' }, patm: A })); assert.near(f.rc, 0.55, 0.012, 'critical ratio'); assert.ok(f.warnings.some((w) => w.code === 'W-4')); assert.strictEqual(f.verdict.st, 'warn'); });
    const r = test(RICH, 985, 80, 17); assert.ok(r.q < 14, 'reads low: ' + r.q); assert.notStrictEqual(r.verdict.st, 'ok', 'a leak of 17 against a limit of 15: ' + r.verdict.text); assert.ok(r.parts.Z > 3);
  }),
  t('VC6 one hydrate temperature on Gas PVT, Hydrate Management and Chemical Injection; every page with the gravity curve says when the gas forms hydrates warmer, and when H2S stands on one of the new pages', (app, assert) => {
    const W = app.win, H = W.WTS_hydcomp; app.flush(5); W.WTS_gascomp.set({ x: SOUR, name: 'Sour' }); const y = W.WTS_gascomp.compute({ x: SOUR }).y, T = H.thyd({ y, p_psia: 1014.696 }).t_F, a = H.allowance(y); assert.strictEqual(a, 7);
    go(app, 'hydrate'); put(app, 'hy_src', 'comp'); put(app, 'hy_dn_P_0', 1000); assert.near(W.WTS_state.hydrate.nodes[0].T_hyd_no_inhibitor_F, T + 7, 1e-6); go(app, 'cheminj'); put(app, 'cj_thsrc', 'comp'); assert.near(W.WTS_state.cheminj.result.spread.nodes.find((n) => n.key === 'ck').thyd, T + 7, 0.01);
    assert.match(txt(app.el('cj_res')), /Gas gravity on this page is 0\.650, of the gas composition 0\.862\. The cooling behind the choke is worked out with the one of this page/); assert.match(txt(app.el('cj_res')), /H2S on this page is 0\.00 mol %, in the gas composition 30\.00 mol %/);
    // the gas itself taken from the analysis: 30 % H2S is let in with this source (it was refused as above 100,000 ppm), the choke gets colder and the dose larger
    const dose = () => W.WTS_state.cheminj.lines && W.WTS_state.cheminj.lines[0].gal_d, before = dose(); app.click(app.$('pgk_cheminj_take') || app.findAll('#pgBody .wts-bar button').find((b) => /^Take from/.test(txt(b)))); W.WTS_takeFrom.menu('cheminj').find((m) => m.label === 'Gas composition').run(); app.flush(100); app.click(app.findAll('.wts-take-f button').pop()); app.flush(500);
    assert.strictEqual(+W.WTS_units.runCanonical(() => app.el('cj_h2s').value), 300000); assert.ok(W.WTS_state.cheminj.ok, JSON.stringify(W.WTS_state.cheminj.errors)); assert.ok(dose() > 1.15 * before, before + ' → ' + dose()); assert.ok(!/Gas gravity on this page is/.test(txt(app.el('cj_res')))); put(app, 'cj_thsrc', 'tm'); assert.strictEqual(W.WTS_state.cheminj.ok, false, 'the gravity curve keeps its limit'); put(app, 'cj_h2s', 0); W.WTS_pageAutosave.flush();
    ['lineheat', 'flowline', 'wts'].forEach((r) => { go(app, r); assert.match(txt(app.el('pgBody')), /From the composition hydrates form at [\d.]+ °F at \d[\d,]* psig, [\d.]+ °F warmer than the curve in use/, r); }); go(app, 'heater'); put(app, 'ih_qg', 10); app.click(app.findAll('#pgBody button').find((b) => /calcHeater/.test(b.getAttribute('onclick') || ''))); app.flush(200); assert.match(txt(app.el('pgBody')), /From the composition hydrates form at/);
    // no analysis: H2S typed on another page of the well
    const say = () => W.WTS_gascompUi.gravityNote([1000], 0.7); W.WTS_gascomp.clear(); app.flush(50); ['gascloud', 'leakrate', 'flareghg', 'h2sroe'].forEach((r) => { go(app, r); W.WTS_pageAutosave.flush(); }); assert.strictEqual(say(), '', 'the examples these pages open with say nothing');
    [['gascloud', 'gc_h2s', 20, 'Flammable Gas Cloud'], ['leakrate', 'lr_h2s', 21, 'Leak Rate'], ['flareghg', 'fe_h2s', 22, 'Flare Emissions'], ['h2sroe', 'hs_ppm', 230000, 'H2S Safety']].forEach(([r, id, v, n]) => { go(app, r); put(app, id, v); W.WTS_pageAutosave.flush(); assert.match(say(), new RegExp('^H2S is 2\\d\\.00 mol % on ' + n + '\\.')); });
  }, { timeout: 60000 }),
  t('VC7 at equal heat and equal fraction radiated the oil burner is never on the short side of the gas flare laid flat; the noise of the flare is the same on both pages', (app, assert) => {
    const W = app.win, F = 0.2, one = (q) => W.WTS_burner_compute({ q, api: 35, qg: 0, nhv: 1000, h: 20, deck: 0, boom: 200, F, tau: 1, ang: 45, n: 1, ws: 0, levels: [1.58, 4.73] }), heat = 10e6 * 1000 * 0.98 / 24, r = one(5000 * heat / one(5000).Q_BTU_hr); assert.rel(r.Q_BTU_hr, heat, 1e-9);
    go(app, 'flare'); [['fl_flow', 10], ['fl_nhv', 1000], ['fl_eff', 98], ['fl_F', F], ['fl_tau', 1], ['fl_H', 20]].forEach((x) => put(app, x[0], x[1])); const K = W._flKeep; assert.rel(K.Q_BTU_hr, heat, 1e-3); assert.rel(K.L_m, r.L_m, 1e-3, 'one curve for the length');
    [1.58, 4.73].forEach((l, i) => { const D = Math.sqrt(r.P_kW / 4 / Math.PI / l), flat = K.L_m / 2 + Math.sqrt(D * D - 400), x = r.rows[i].toward.x; assert.ok(x >= flat, l + ': ' + x + ' against ' + flat); }); assert.rel(r.rows[0].toward.x, 40.22, 0.05, 'and close to it far away');
    [50, 100, 500].forEach((d) => assert.near(W.WTS_noise.point(K.PWL, d), K.splAtDist(d), 1e-9));
  }),
  t('VC8 gas cloud: a point behind the calculated cloud is called less than 10 % LFL, never free of gas; with H2S the line is yellow, and its ppm cover what Dispersion finds there', (app, assert) => {
    const W = app.win, F = go(app, 'gascloud'), line = () => txt(app.el('gc_b_reach')).match(/([✓⚠✗]) At 1,000 ft and 6 ft height: ([^✓⚠✗]*)/); put(app, 'gc_x', 1000); F.after(); let m = line(); assert.strictEqual(m[1], '✓'); assert.match(m[2], /^less than 10 % LFL in all nine weathers\./); assert.ok(!/H2S can be there/.test(m[2]));
    Object.keys(SWEET).forEach((k) => put(app, 'gc_' + k, SOUR[k] || 0)); F.after(); m = line(); assert.strictEqual(m[1], '⚠'); const ppm = +/Up to ([\d,]+) ppm of H2S can be there/.exec(m[2])[1].replace(',', ''); assert.ok(!app.findAll('.wts-a').find((e) => /^At grade/.test(txt(e))).classList.contains('is-ok'), 'no green tile about the ground with 30 % H2S'); assert.ok(!/no gas arrives/.test(txt(app.el('gc_res'))));
    // the same release on Dispersion, the ground under the middle of the plume at that distance
    const lb = W.WTS_state.gascloud.h2s_lbhr, x = 304.8, H = 30.48, s = W.WTS_dispersion_sigma('D', x), u = 11 * 0.44704 * Math.pow(H / 10, W.WTS_dispersion_windExp.D), there = lb * 453.59237 / 3600 * Math.exp(-H * H / 2 / s.sz / s.sz) / (Math.PI * u * s.sy * s.sz) * 1000 * 24.45 / 34.081; assert.near(there, 20.2, 0.3); assert.ok(ppm > there, ppm + ' covers ' + there);
  }),
  t('VC9 one true vertical depth on Well Depths, the wellbore engine, the schematic and Nodal Analysis; one volume from Leak Rate and the tubing tables', (app, assert) => {
    const W = app.win, J = (o) => app.toWin(o), sv = [[0, 0, 0], [2000, 0, 0], [4000, 45, 30], [7000, 45, 30], [9000, 88, 60], [11000, 95, 60]], mc = W.WTS_wellbore.surveyMC(J(sv)), P = W.WTS_welldepth.survey(J(sv.map((r, i) => ({ md: r[0], inc: r[1], azi: r[2], n: i + 1 }))));
    const s = W.WTS_schem.op.setSurvey(W.WTS_schem_lib.SAMPLES.a1.build(), J({ rows: sv, source: 'pasted' })); assert.ok(s.ok); const path = W.WTS_schem_take.path(s.M); W.WTS_wp_model.write(J({ survey: sv, strings: [{ kind: 'casing', topMd: 0, botMd: 11000, od: 7, id: 6.276 }, { kind: 'tubing', topMd: 0, botMd: 9000, od: 2.875, id: 2.441 }] })); const B = W.WTS_wp_well.build(W.WTS_wp_model.read().well); assert.ok(B.ok, JSON.stringify(B.errors));
    for (const m of [1500, 3000, 5500, 8000, 9900]) { const v = mc.at(m).tvd; assert.near(W.WTS_welldepth.at(P, m).tvd, v, 1e-6); assert.near(path.tvdAt(m), v, 0.01, 'schematic ' + m); assert.near(B.tvdAt(m), v, 1e-6, 'nodal ' + m); }
    const T = W.WTS_tubulars, V = W.WTS_leak.volume(J({ mode: 'sizes', rows: [{ kind: 'in', id: 2.441, top: 0, bot: 9000 }] })).V, a = W.WTS_leak.volume(J({ mode: 'sizes', rows: [{ kind: 'ann', id: 6.276, od: 2.875, top: 0, bot: 9000 }] })).V; assert.rel(V / 5.614583, 2.441 * 2.441 * T.BBL_PER_FT_PER_IN2 * 9000, 1e-9); assert.rel(a / 5.614583, T.annularCapacity(6.276, 2.875) * 9000, 1e-6); assert.rel(T.BBL_PER_FT_PER_IN2, 1 / 1029.4, 1e-4);
  }),
  t('VC10 fittings of a gas line are K times the velocity head; the bare pipe loses what Pipe Sizing says', (app, assert) => {
    const W = app.win, C = (o) => W.WTS_flowline_compute(app.toWin(Object.assign({ qo: 0, qw: 0, qg: 0, api: 35, sgg: 0.7, sgw: 1, pwh: 3000, t0: 80, t1: 80, psep: 490, rough: 0.00177, payne: true, accel: false, v66: true, flare: [] }, o))), A = Math.PI * Math.pow(2.9 / 12, 2) / 4;
    const s = C({ qg: 5, well: [{ name: 'a', len: 500, id: 2.9, dz: 0, fit: { el90l: 4, gate: 2 } }] }).well.segments[0], g = W.WTS_gaspvt_state(0.7, 506, 80, 0, 0, 0), v = 5e6 / 86400 * 14.696 / 519.67 * 539.67 * g.z / 506 / A; assert.rel(s.dpFit, s.KF * g.rho * v * v / (2 * 32.174 * 144), 0.02);
    const bare = C({ qg: 5, well: [{ name: 'a', len: 500, id: 2.9, dz: 0 }] }).well.dp; go(app, 'pipesz'); put(app, 'pp_fluid', 'gas'); [['pp_p', 500], ['pp_l', 500], ['pp_qg', 5], ['pp_sg', 0.7], ['pp_t', 80]].forEach((x) => put(app, x[0], x[1])); W.calcPipeSz(); const row = app.findAll('#pp_res tr').find((r) => /^3"/.test(txt(r))); assert.ok(row); assert.rel(parseFloat(txt(row.children[row.children.length - 1])), bare, 0.06);
  }),
  t('VC11 the heat capacity of a sour gas in Nodal Analysis is worked out, not the fixed 0.55 (mol % in, fractions to the gas engine)', (app, assert) => {
    const W = app.win, J = (o) => app.toWin(o), F = W.WTS_wp_fluid.build(J({ type: 'gas', sgg: 0.75, wgr: 0, cgr: 0, api: 45, yCO2: 5, yH2S: 10, yN2: 2 }), J({ T_F: 200 })), h = W.WTS_wp_well.heatFlow(F, 5000, J({ T: 150, p: 1000 }));
    assert.ok(h.ok, JSON.stringify(h.errors)); assert.strictEqual(h.cpParts.gasSource, 'gaspvt_state'); const g = W.WTS_gaspvt_state(F.sgg, 1000, 150, 0.05, 0.1, 0.02); assert.rel(h.cpParts.gas, g.cpReal / 4.1868 / g.M, 0.02);
  })
];
