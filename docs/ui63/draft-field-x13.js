// a 12-hour separator test at x600: 32/64 for 4 h, 48/64 from 4 h, at 8 h the separator gas valve sticks shut (trip), cleared and reset, then to 12 h. What is left of it in the event list and in the history at the end?
const L = require('../proto/lib.js');
L.run(async (b, base) => {
  const s = await L.session(b, base, 'd', { seed: { h2viz3d_prefs: { mode: '2d', speed: 600, labels: 'equip' } } }), p = s.page; await L.P.navTo(s, 'wts'); await p.waitForTimeout(2000);
  const put = (id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
  const T = () => p.evaluate(() => WTS_live._internals.sim().getState().t / 3600); const wait = async h => { for (let i = 0; i < 400; i++) { if (await T() >= h) return; await p.waitForTimeout(250); } };
  const log = () => p.evaluate(() => { const l = WTS_live._internals.sim().getState().alarmLog; return { n: l.length, first_h: l[0] && (l[0].t / 3600).toFixed(2), last_h: l.length && (l[l.length - 1].t / 3600).toFixed(2), kinds: l.reduce((a, e) => { const k = e.type + ' ' + e.tag; a[k] = (a[k] || 0) + 1; return a; }, {}), trip: l.filter(e => /trip/i.test(e.type + e.msg)).map(e => (e.t / 3600).toFixed(2) + ' ' + e.msg.slice(0, 80)), bean: l.filter(e => /bean \d+→/.test(e.msg)).map(e => (e.t / 3600).toFixed(2) + ' ' + e.msg) }; });
  await wait(4); await put('wts_bean', 48); await put('wts_Pwh', 2400); await put('wts_Qg', 15); await put('wts_Qo', 1500); await put('wts_Qw', 400); await p.waitForTimeout(300); console.log('just after the choke change', JSON.stringify(await log()));
  await wait(8); await p.evaluate(() => WTS_live._internals.sim().setFault('pcvStuckClosed', true)); await p.waitForTimeout(1500); console.log('after the upset', JSON.stringify(await log()));
  await p.evaluate(() => { const S = WTS_live._internals.sim(); S.setFault('pcvStuckClosed', false); }); await p.waitForTimeout(1500); console.log('reset ESD', await p.evaluate(() => { const S = WTS_live._internals.sim(); const r = S.resetESD ? S.resetESD() : 'no fn'; return JSON.stringify([r, S.getState().esd.tripped]); }));
  await wait(12); console.log('at', (await T()).toFixed(2), 'h', JSON.stringify(await log()));
  console.log('history reaches back to', await p.evaluate(() => { const h = WTS_live._internals.sim().getHistory('Psep', 5000); return JSON.stringify([h.t.length, (h.t[0] / 3600).toFixed(2) + ' h', (h.t[h.t.length - 1] / 3600).toFixed(2) + ' h']); }));
  await s.close();
}, 280000);
