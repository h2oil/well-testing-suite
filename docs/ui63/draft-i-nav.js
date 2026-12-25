// (10) Metric, real mouse and keys, page as it is today (no kit): change a field, then press a button of the page that leads to another page. What is saved?
const L = require('./lib.js');
L.run(async (b, base) => {
  const go = async (route, id, val, btn, wait, o) => {
    o = o || {}; const s = await L.session(b, base, 'd', { seed: { h2viz3d_prefs: { mode: '2d', speed: 1 } } }), p = s.page; await L.P.navTo(s, route); await p.waitForTimeout(700);
    if (o.pre) { await p.evaluate(o.pre); await p.waitForTimeout(1500); }
    await p.evaluate(() => WTS_units.setSystem('metric')); await p.waitForTimeout(700);
    const rec = () => p.evaluate(r => JSON.parse(localStorage.getItem('wts_page_' + r) || '{}').f || {}, route);
    if (o.mid) { await p.evaluate(o.mid); await p.waitForTimeout(500); } await p.evaluate(() => WTS_pageAutosave.flush()); const a = await rec();
    await p.locator('#' + id).scrollIntoViewIfNeeded(); await p.click('#' + id, { clickCount: 3 }); await p.keyboard.type(val, { delay: 40 });
    const shown = await p.evaluate(id => WTS_units.displayValue(document.getElementById(id)), id);
    const bb = await p.locator(btn).first().boundingBox(); if (!bb) { console.log(route, 'no button ' + btn); await s.close(); return; }
    await p.locator(btn).first().scrollIntoViewIfNeeded(); const bx = await p.locator(btn).first().boundingBox();
    await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(wait); await p.mouse.up(); await p.waitForTimeout(900);
    const r2 = await rec(), now = await p.evaluate(() => document.getElementById('pgTitle').textContent);
    const diff = Object.keys(a).filter(k => a[k] !== r2[k]); console.log(route, '→', now, '| typed', shown, '| press', wait, 'ms | saved', id, JSON.stringify(r2[id]), 'before', JSON.stringify(a[id]), '| fields changed in the record:', diff.length, JSON.stringify(diff.slice(0, 6).map(k => k + ' ' + a[k] + '→' + r2[k])));
    await L.P.navTo(s, route); await p.waitForTimeout(900); console.log('     back on the page it shows', await p.evaluate(id => { const e = document.getElementById(id); return e ? WTS_units.displayValue(e) + ' = ' + WTS_units.runCanonical(() => e.value) : 'gone'; }, id), 'errors', JSON.stringify(s.errors.slice(0, 2)));
    await s.close();
  };
  await go('wellperf', 'wp_pr', '25000', '[data-act="welldyn"]', 60, { pre: () => document.querySelector('[data-act=example][data-ex=oil]').click(), mid: () => document.querySelector('#wp_steps [data-step="2"]').click() }).catch(e => console.log('wellperf', String(e.message).slice(0, 200)));
  await go('hydrate', process.argv[2], '9000', '#wts_hydrate_gocj', 90).catch(e => console.log('hydrate', String(e.message).slice(0, 80)));
  await go('welldyn', 'wd_psep', '3000', '[data-act="wellperf"],[data-act="gowp"]', 90).catch(e => console.log('welldyn', String(e.message).slice(0, 80)));
}, 200000);
