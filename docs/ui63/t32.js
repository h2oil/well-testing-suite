// structure of the steady results of the simulator
const L = require('./lib.js');
L.run(async (b, base) => { const s = await L.session(b, base, 'd', { seed: { h2viz3d_prefs: { mode: '2d', speed: 10 } } }), p = s.page; await L.P.navTo(s, 'wts'); await p.waitForTimeout(1200);
  console.log(await p.evaluate(() => { const d = (e, n) => n < 0 ? '' : [...e.children].map(c => '  '.repeat(3 - n) + c.tagName + (c.id ? '#' + c.id : '') + (c.className ? '.' + String(c.className).replace(/ /g, '.') : '') + (c.getAttribute('style') ? ' {' + c.getAttribute('style').slice(0, 60) + '}' : '') + ' "' + (c.querySelector('.rbox-title') || {}).textContent + '"\n' + d(c, n - 1)).join(''); return d(document.getElementById('wts_res'), 2).slice(0, 5000); }));
  console.log(await p.evaluate(() => [...document.getElementById('pgBody').children].map(c => c.tagName + '#' + c.id + '.' + c.className + ' ' + c.offsetHeight + ' ' + (c.querySelector('.card-title') || {}).textContent).join('\n')));
});
