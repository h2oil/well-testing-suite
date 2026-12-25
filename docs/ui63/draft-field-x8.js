// PRiSM: fit made with h 42 ft, then h 84 typed (one click in the plan's strip, any step). Rail, report: what stands beside what? And the k that a new Analyse gives.
const L = require('../proto/lib.js');
L.run(async (b, base) => {
  const s = await L.session(b, base, 'd', {}), p = s.page; await L.P.navTo(s, 'prism'); await p.waitForTimeout(1000);
  await (await p.$('#prism_data_file')).setInputFiles(process.env.UI63_GAUGE_CSV); await p.waitForTimeout(1500);
  await p.evaluate(() => PRiSM_setWell({ pi: 4350, h: 42, phi: 0.19, rw: 0.354, B: 1.28, mu: 0.9, ct: 1.4e-5 }, { source: 'user' })); await p.waitForTimeout(500);
  await p.evaluate(() => PRiSM_gotoStep(2)); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('prism_fp_sel_1').click()); await p.waitForTimeout(500);
  const go = async () => { const n = await p.evaluate(() => (PRiSM_getLastFit() || {}).ts || (PRiSM_getLastFit() || {}).when || 0); await p.evaluate(() => document.getElementById('prism_analyse_btn').click()); await p.waitForTimeout(9000); };
  const rail = () => p.evaluate(() => { const i = PRiSM_railInfo(), f = i.fit && i.fit.phys, q = i.semilog; return { line: q && { k: q.k.toFixed(1), S: q.S.toFixed(2) }, model: f && { k: f.k.toFixed(1), kh: (f.kh || 0).toFixed ? (f.kh || 0).toFixed(0) : f.kh, S: f.S.toFixed(2) }, checks: (i.warnings || []).map(w => w.text) }; });
  await go(); console.log('fit with h 42:', JSON.stringify(await rail()));
  await p.evaluate(() => PRiSM_setWell({ h: 84 }, { source: 'user' })); await p.waitForTimeout(1200); console.log('h 84 typed, no Analyse:', JSON.stringify(await rail()));
  console.log('Analyse button looks', await p.evaluate(() => { const e = document.getElementById('prism_analyse_btn'); return e.textContent + ' ' + e.className; }), '| header chip', await p.evaluate(() => (document.querySelector('.v5-stale-chip,[class*=stale]') || {}).textContent || 'none'));
  await p.evaluate(() => PRiSM_gotoStep(5)); await p.waitForTimeout(1500);
  const t = await p.evaluate(() => document.getElementById('prism_tab_7').innerText); console.log('REPORT lines:', (t.match(/[^\n]*(Permeability|thickness|Thickness|Skin S)[^\n]*/g) || []).slice(0, 8).join('\n   '), '\n mentions of change:', (t.match(/[^.\n]*(stale|out of date|changed|re-?run|older)[^.\n]*/gi) || []).slice(0, 5));
  await go(); console.log('Analyse again with h 84:', JSON.stringify(await rail()));
  await s.close();
}, 170000);
