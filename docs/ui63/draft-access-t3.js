// the iPhone app page: control font size (page zoom), safe areas, heights
const A = require('./A.js');
const INS = { up: { top: 47, bottom: 34, left: 0, right: 0 }, side: { top: 0, bottom: 21, left: 47, right: 47 }, pad: { top: 24, bottom: 20, left: 0, right: 0 } };
A.run(async c => {
  for (const [k, z, ins] of [['iphone-up', [390, 844], INS.up], ['iphone-side', [844, 390], INS.side], ['ipad-up', [820, 1180], INS.pad], ['ipad-side', [1180, 820], INS.pad]]) {
    const s = await c.open({ size: { width: z[0], height: z[1] }, touch: true, route: 'flowline', ios: ins }), p = s.page;
    console.log(k, 'class', await p.evaluate(() => document.documentElement.className));
    await A.shell(s); await A.kit(s); await A.flow(s); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const vis = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }; const px = e => parseFloat(getComputedStyle(e).fontSize);
      if (!document.querySelector('.page-header').classList.contains('ph-more') && getComputedStyle(document.getElementById('pgMoreBtn')).display !== 'none') document.getElementById('pgMoreBtn').click();
      const small = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=hidden]),select,textarea')].filter(vis).filter(e => px(e) < 16).map(e => (e.id || e.className) + ' ' + px(e)); document.getElementById('pgMoreBtn').click();
      const H = e => { e = document.querySelector(e); return e ? Math.round(e.getBoundingClientRect().height) : null; }, h = document.querySelector('.page-header').getBoundingClientRect(), g = document.getElementById('pgBody'), cs = getComputedStyle(g);
      const btn = [...document.querySelectorAll('.page-header button,.wts-top button,.wts-bar button,.wts-strip button')].filter(vis).map(b => [b.id || b.className.replace(/wts-b |wts-/g, '').slice(0, 18) || b.textContent.slice(0, 8), Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]);
      return { small, header: [Math.round(h.top), Math.round(h.height)], firstBtnTop: Math.round(document.getElementById('pgMoreBtn').getBoundingClientRect().top || (document.querySelector('#wts_well_select').getBoundingClientRect().top)), bodyPadBottom: cs.paddingBottom, mainPad: getComputedStyle(document.querySelector('.main')).padding, strip: H('.wts-strip'), top: H('.wts-top'), bar: H('.wts-bar'), below36: btn.filter(b => b[2] < 36), n: btn.length };
    });
    console.log('  ', JSON.stringify(r)); await A.shot(s, 'ios-' + k);
    const end = await p.evaluate(() => { const g = document.getElementById('pgBody'); g.scrollTop = 1e6; const last = [...g.querySelectorAll('.wts-io>*,.rbox,.card')].filter(e => e.getBoundingClientRect().height > 2 && !e.closest('.wts-pane-off')).map(e => e.getBoundingClientRect().bottom); return { lastBottom: Math.round(Math.max(...last)), window: innerHeight }; }); console.log('   scrolled to the end: last box ends at', JSON.stringify(end), 'home bar needs', ins.bottom, 'px');
    if (z[0] > 768) { await p.evaluate(() => { __menu.hide(); }); await p.waitForTimeout(200); await A.shot(s, 'ios-' + k + '-hidden'); console.log('   menu hidden: header', JSON.stringify(await p.evaluate(() => { const o = document.getElementById('navOpenBtn').getBoundingClientRect(), m = document.querySelector('.page-header').getBoundingClientRect(); return { menuButton: [Math.round(o.left), Math.round(o.top), Math.round(o.width), Math.round(o.height)], header: Math.round(m.height) }; })), 'status bar', ins.top, 'notch', ins.left); await p.evaluate(() => { __menu.pop(true); }); await p.waitForTimeout(150); await A.shot(s, 'ios-' + k + '-pop'); console.log('   popped menu', JSON.stringify(await p.evaluate(() => { const b = document.getElementById('sidebar').getBoundingClientRect(), n = document.querySelector('#sidebar .nav-btn.active').getBoundingClientRect(), h = document.getElementById('navHideBtn').getBoundingClientRect(); return { width: Math.round(b.width), rowWidth: Math.round(n.width), keepOpen: [Math.round(h.left), Math.round(h.top), Math.round(h.width), Math.round(h.height)] }; }))); }
    await s.close();
  }
}, 290000);
