// behaviour of the strip that sends all values together, on the running simulator. node t35.js [metric]
const L = require('./lib.js'); const F = L.fs.readFileSync(__dirname + '/frame-wts.js', 'utf8');
L.run(async (b, base) => {
  const s = await L.session(b, base, 'd', { seed: { h2viz3d_prefs: { mode: '2d', speed: 10, labels: 'equip' } } }), p = s.page; await L.P.navTo(s, 'wts'); await p.waitForTimeout(900); await L.apply(p);
  if (process.argv[2] === 'metric') { await p.evaluate(() => WTS_units.setSystem('metric')); await p.waitForTimeout(400); }
  await p.evaluate(src => (0, eval)(src), F); await p.waitForTimeout(600);
  await p.evaluate(() => { const g = document.querySelector('.wts-strip [data-k=gor]'), w = document.querySelector('.wts-strip [data-k=wc]'); w.setAttribute('data-dp', '1'); if (WTS_units.getSystem() === 'metric') { g.setAttribute('data-wts-unit-cat', 'gor'); g.value = '1781'; } });
  const st = () => p.evaluate(() => { const q = (n, r) => [...document.querySelectorAll('.wts-strip ' + n)].map(c => c.querySelector('label').getAttribute('data-short') + ' ' + WTS_units.displayValue(c.querySelector('input'))).join(' | '); const bx = document.querySelector('.wts-setbox>div'); return { waiting: q('.fg-item.is-pending'), set: q('.fg-item.is-set'), box: bx.hidden ? '' : bx.textContent, focus: document.activeElement.id || document.activeElement.className, sent: __sent, changes: window.__chg, say: [...document.querySelectorAll('.wts-strip [data-say]')].map(e => e.getAttribute('data-say')) }; });
  await p.evaluate(() => { window.__chg = 0; document.getElementById('pgBody').addEventListener('change', e => { if (e.target.closest('.wts-strip')) window.__chg++; }); const o = window.WTS_live && WTS_live.sim ? 0 : 0; });
  const ev0 = await p.evaluate(() => { const L = window.WTS_live, sim = L && (L.getSim ? L.getSim() : L.sim); return { keys: L ? Object.keys(L).slice(0, 30) : null }; });
  const events = () => p.evaluate(() => { const h = WTS_live.getSim().getState(), E = h.alarmLog || []; return { keys: E.length ? undefined : Object.keys(h).join(' '), last: E.slice(-6).map(e => (e.msg || e.text || e.m || JSON.stringify(e)) + (e.tag ? ' [' + e.tag + ']' : '')) }; });
  const type = async (id, v) => { await p.click('#' + id); await p.keyboard.press('Control+a'); await p.keyboard.type(v); };
  await type('wts_Pwh', '2400'); console.log('typed WHP', JSON.stringify(await st()));
  await p.keyboard.press('Tab'); console.log('Tab', JSON.stringify(await st()));
  await type('wts_Qg', '12'); await p.keyboard.press('Tab'); await type('wts_Qo', '1400'); await p.keyboard.press('Tab'); console.log('gas, oil', JSON.stringify(await st()));
  await p.screenshot({ path: L.OUT + 'kit-strip-waiting' + (process.argv[2] ? '-metric' : '') + '.png', clip: { x: 250, y: 0, width: 1190, height: 260 } });
  await type('wts_bean', '36'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); console.log('bean, Enter', JSON.stringify(await st())); await p.waitForTimeout(700); console.log('events', JSON.stringify(await events()), await p.evaluate(() => { const c = document.getElementById('wts_bean').closest('.fg-item'); return c.className + ' | ' + c.parentNode.className; }));
  await p.screenshot({ path: L.OUT + 'kit-strip-set' + (process.argv[2] ? '-metric' : '') + '.png', clip: { x: 250, y: 0, width: 1190, height: 260 } });
  await p.click('.wts-cell .wts-u'); await p.waitForTimeout(80); await p.screenshot({ path: L.OUT + 'kit-strip-bean' + (process.argv[2] ? '-metric' : '') + '.png', clip: { x: 250, y: 0, width: 1190, height: 260 } }); const n0 = await p.evaluate(() => WTS_live.getSim().getState().alarmLog.length); await type('wts_beanFix', '40'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); console.log('standby bean', JSON.stringify(await st()), 'open', await p.evaluate(() => !!document.querySelector('.wts-cell.is-open')), 'new lines', await p.evaluate(n => WTS_live.getSim().getState().alarmLog.length - n, n0));
  await type('wts_Psep', '300'); await p.keyboard.press('Escape'); console.log('Esc', JSON.stringify(await st()));
  await p.click('#wts_Pwh'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); console.log('two arrows', JSON.stringify(await st()));
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); console.log('back by arrows', JSON.stringify(await st()));
  await p.click('.wts-strip [data-k=gor]'); await p.keyboard.press('Control+a'); await p.keyboard.type('5000'); await p.keyboard.press('Tab'); console.log('GOR 5000', JSON.stringify(await st()));
  await p.click('.wts-setbox button'); await p.waitForTimeout(100); console.log('button', JSON.stringify(await st()));
  await type('wts_Thtr', '170'); console.log('committed while open:', JSON.stringify(await p.evaluate(() => WTS_ui.committed(document.getElementById('wts_Thtr'))))); const left = await p.evaluate(() => WTS_ui.settle(true)); await p.waitForTimeout(100); console.log('leave the page', JSON.stringify(await st()), '| sentence for the next page:', left);
  console.log('errors', JSON.stringify(s.errors.slice(0, 4))); await s.close();
}, 170000);
