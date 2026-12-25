// rotation of the phone, Tools panel by keyboard and by touch outside, popped menu and Tab, sticky block and Shift+Tab
const A = require('./A.js');
A.run(async c => {
  { // 1 rotation: start upright, turn sideways
    const s = await c.open({ size: { width: 390, height: 844 }, touch: true, route: 'flowline' }), p = s.page; await A.shell(s); await A.kit(s); await A.flow(s); await p.waitForTimeout(300);
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500);
    const st = () => p.evaluate(() => ({ off: document.body.className, sidebar: getComputedStyle(document.getElementById('sidebar')).display, sw: document.getElementById('sidebar').offsetWidth, main: document.querySelector('.main').clientWidth, w: document.querySelector('.main').getAttribute('data-w') }));
    console.log('1 started upright, turned sideways', JSON.stringify(await st())); await A.shot(s, 'rot-1-upright-then-sideways'); await s.close();
    const s2 = await c.open({ size: { width: 844, height: 390 }, touch: true, route: 'flowline' }); await A.shell(s2); await A.kit(s2); await A.flow(s2); await s2.page.waitForTimeout(300);
    console.log('  started sideways          ', JSON.stringify(await s2.page.evaluate(() => ({ sidebar: getComputedStyle(document.getElementById('sidebar')).display, main: document.querySelector('.main').clientWidth })))); await s2.close();
  }
  for (const z of [[820, 1180], [390, 844]]) { // 2 Tools panel: open by key, then Tab; outside press
    const s = await c.open({ size: { width: z[0], height: z[1] }, route: 'choke' }), p = s.page; await A.shell(s); await p.waitForTimeout(300);
    await p.focus('#pgMoreBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    const a = () => p.evaluate(() => { const e = document.activeElement; return { open: document.querySelector('.page-header').classList.contains('ph-more'), focus: (e.id || e.className || e.tagName) + ' "' + (e.textContent || e.value || '').trim().slice(0, 24) + '"', inPanel: !!e.closest('.pg-rest,.pg-rest2') }; });
    console.log('2 Tools', z.join('x'), 'after Enter', JSON.stringify(await a())); await p.keyboard.press('Tab'); console.log('   after Tab  ', JSON.stringify(await a()));
    await p.mouse.click(z[0] / 2, z[1] - 40); await p.waitForTimeout(150); console.log('   press on the page below the panel ->', JSON.stringify(await a())); await A.shot(s, 'tools-' + z[0]); await s.close();
  }
  { // 3 popped menu: Tab leaves it, the menu stays over the page
    const s = await c.open({ size: { width: 1280, height: 720 }, route: 'aga3' }), p = s.page; await A.shell(s); await p.evaluate(() => __menu.hide()); await p.waitForTimeout(200);
    await p.focus('#navOpenBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    let hid = 0, seq = []; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const r = await p.evaluate(() => { const e = document.activeElement, q = e.getBoundingClientRect(), sb = document.getElementById('sidebar'); const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { id: e.id || e.className.slice(0, 20), inMenu: sb.contains(e), pop: document.body.classList.contains('nav-pop'), covered: !sb.contains(e) && !!t && sb.contains(t) }; }); seq.push(r); }
    const first = seq.findIndex(x => !x.inMenu); console.log('3 menu over the page: leaves the menu after', first + 1, 'Tab presses; menu still open:', seq[first].pop, '; fields hidden under the menu while focused:', seq.filter(x => x.covered).map(x => x.id).join(', '));
    const k = seq.findIndex(x => x.covered); if (k >= 0) { await p.evaluate(id => { const e = document.getElementById(id); if (e) e.focus(); }, seq[k].id); await A.shot(s, 'menu-over-focus'); } await s.close();
  }
  for (const z of [[1280, 720], [820, 1180], [960, 540]]) { // 4 Shift+Tab under the sticky block
    const s = await c.open({ size: { width: z[0], height: z[1] }, route: 'flowline' }), p = s.page; await A.shell(s); await A.kit(s); await A.flow(s); await p.waitForTimeout(400);
    await p.evaluate(() => { __P.open('fluid'); }); await p.waitForTimeout(200);
    const last = await p.evaluate(() => { const g = document.getElementById('pgBody'); const f = [...g.querySelectorAll('.wts-in input,.wts-in select')].filter(e => e.offsetParent && !e.closest('.wts-pane-off') && !e.disabled); g.scrollTop = g.scrollHeight; f[f.length - 1].focus({ preventScroll: true }); return [f.length, f[f.length - 1].id]; });
    let bad = [], n = 0; for (let i = 0; i < last[0] + 4; i++) { await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(20); const r = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('.wts-in')) return null; const q = e.getBoundingClientRect(), t = document.querySelector('.wts-top').getBoundingClientRect(); return { id: e.id, top: Math.round(q.top), bottom: Math.round(q.bottom), stick: Math.round(t.bottom) }; }); if (r) { n++; if (r.top < r.stick - 1) { bad.push(r.id + ' ' + r.top + '-' + r.bottom + ' under ' + r.stick); if (bad.length === 1) await A.shot(s, 'sticky-focus-' + z[0]); } } }
    console.log('4 Shift+Tab', z.join('x'), 'fields', n, 'hidden or partly hidden under the fixed block:', bad.length, bad.slice(0, 4).join(' | ')); await s.close();
  }
}, 290000);
