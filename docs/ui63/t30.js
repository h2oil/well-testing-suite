// first look: header at all sizes with the final reference files
const L = require('./lib.js');
L.run(async (b, base) => {
  for (const z of (process.argv[2] || 'd,l,a,n,t,p').split(',')) {
    const s = await L.session(b, base, z), p = s.page; await L.P.navTo(s, process.argv[3] || 'choke'); await p.waitForTimeout(300); await L.apply(p); await p.waitForTimeout(400);
    console.log(z, JSON.stringify(await p.evaluate(() => { const m = document.querySelector('.main'), h = document.querySelector('.page-header'), t = document.getElementById('pgTitle'), a = document.querySelector('.page-actions'), g = document.getElementById('pgBody'); return { w: m.getAttribute('data-w'), h: m.getAttribute('data-h'), head: h.offsetHeight, over: h.scrollWidth - h.clientWidth, actions: a.offsetWidth, title: t.clientWidth + '/' + t.scrollWidth, off: document.body.classList.contains('nav-off'), page: g.scrollHeight + '/' + g.clientHeight, x: g.scrollWidth - g.clientWidth }; })), 'errors', JSON.stringify(s.errors.slice(0, 2)));
    await p.screenshot({ path: L.OUT + 'proto/t30-' + z + '.png' }); await s.close();
  }
});
