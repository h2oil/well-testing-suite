// Flowline frame with the final kit: heights, report rows, pictures. node t31.js d,l,a,t,T,p,s,z [metric] [tabs]
const L = require('./lib.js'); const F = L.fs.readFileSync(__dirname + '/frame-flow.js', 'utf8'); const MET = process.argv[3] === 'metric';
const rowsOf = `(m => { const o = []; ['inputs','results'].forEach(k => m[k].forEach(s => s.items.forEach(i => { if (i.type === 'chart') o.push(k + '|' + s.title + '|chart'); else o.push(k + '|' + (k === 'results' ? s.title : '') + '|' + JSON.stringify(i)); }))); return o; })`;
L.run(async (b, base) => {
  for (const z of (process.argv[2] || 'd,l,a,t,T,p,s,z').split(',')) {
    const q = L.SIZES[z], N = q.width + 'x' + q.height + (MET ? '-metric' : ''), s = await L.session(b, base, z), p = s.page; await L.P.navTo(s, 'flowline'); await p.waitForTimeout(400); if (MET) await p.evaluate(() => WTS_units.setSystem('metric'));
    const model = () => p.evaluate(f => (0, eval)(f)(collectPageReport(document.getElementById('pgBody'))), rowsOf); const M0 = await model();
    await L.apply(p); await p.evaluate(src => (0, eval)(src), F); await p.waitForTimeout(500);
    for (const id of (process.argv[4] || 'well,flare,fluid').split(',')) {
      await p.evaluate(i => { __P.open(i); document.getElementById('pgBody').scrollTop = 0; }, id); await p.waitForTimeout(200);
      const r = await p.evaluate(() => { const g = document.getElementById('pgBody'), b = document.querySelector('.wts-bar'), t = document.querySelector('.wts-top'), T = b.querySelector('.wts-tabs'); return { scr: +(g.scrollHeight / g.clientHeight).toFixed(2), need: g.scrollHeight, have: g.clientHeight, x: g.scrollWidth - g.clientWidth, room: g.style.getPropertyValue('--wts-room'), stick: g.style.getPropertyValue('--wts-stick'), loose: g.classList.contains('wts-loose'), two: b.classList.contains('is-two'), more: [...b.querySelectorAll('.is-in-more')].map(e => e.textContent.trim().slice(0, 12)), tabs: T.clientWidth + '/' + T.scrollWidth, strip: document.querySelector('.wts-strip').offsetHeight, ans: document.querySelector('.wts-ans').offsetHeight, cut: [...document.querySelectorAll('.wts-strip .fg-item')].filter(f => f.offsetHeight > 4 && [...f.querySelectorAll('input,label')].some(e => e.scrollWidth > e.clientWidth + 1)).map(f => f.querySelector('label').getAttribute('data-short')), tight: document.querySelector('.wts-strip').classList.contains('is-tight') }; });
      const M = await model(), a = new Set(M0), d = M.filter(x => !a.has(x)), a2 = new Set(M), miss = M0.filter(x => !a2.has(x)); console.log(N, id, JSON.stringify(r), 'report', M0.length, M.length, 'new', d.length, 'missing', miss.length, d.slice(0, 1).join('').slice(0, 160));
      await p.screenshot({ path: L.OUT + 'kit-flowline-' + id + '-' + N + '.png' });
    }
    console.log('   errors', JSON.stringify(s.errors.slice(0, 3))); await s.close();
  }
}, 280000);
