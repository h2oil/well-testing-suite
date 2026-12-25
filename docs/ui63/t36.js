// the bars of the six heavy modules at every page width. node t36.js
const L = require('./lib.js');
const B = {
  Simulator: { tabs: 'Live|Set-up|Steady results|Trends & log', left: ['b:❚❚', 'seg:Speed:×1|×10|×60|×600:×10', 't:T+00:12:33', 'm:Start', 'm:Rig-up', 'm:Upsets', 'm:View', 'seg:Picture:3D|2D:2D'], right: ['ic:⤢', 'stop:ESD'] },
  Schematic: { tabs: 'Well data|Drawing|Tally|Sheet|Assemblies|Report', left: ['ic:↶', 'ic:↷', 'seg:Drawing:Simple|True:Simple', 'm:View'], right: ['m:Take from', 'm:Send to', 'ic:⤢', 'more:', 'main:Add equipment'] },
  PRiSM: { tabs: '✓① Data|✓② Flow periods|✓③ Diagnose|✓④ Model & fit|⑤ Report', left: ['w:Auto: build-up', 'ic:↶', 'ic:↷'], right: ['more:', 'main:▶ Analyse'] },
  'PRiSM, DFIT': { tabs: '✓① Data|✓② ISIP|✓③ Pre-closure|✓④ After-closure|⑤ Report', left: ['w:DFIT (fracture injection)', 'ic:↶', 'ic:↷'], right: ['m:Send to', 'more:', 'main:▶ Analyse'] },
  'Nodal Analysis': { tabs: '✓① Fluid|✓② Reservoir|✓③ Well|✓④ Lift|⚠⑤ System|✓⑥ Match|⑦ Studies|⑧ Report', left: [], right: ['soft:Solved 0.2 s', 'm:Take from', 'm:Send to', 'more:', 'main:Solve for 1,250 STB/d'] },
  'Well Dynamics': { tabs: 'Live|Set-up|Results', left: ['main:▶', 'm:×60', 'b:Step', 't:4:31:51', 'b:Reset', 'soft:Gas-condensate, 9,950 ft, natural flow ✓'], right: ['m:Take from', 'm:Send to', 'more:', 'b:Shut in'] },
  'Build-up': { tabs: '✓① Data|⚠② Well|✓③ Tests|✓④ Trend|⚠⑤ Review|⑥ Report', left: [], right: ['soft:9 build-ups', 'm:Take from', 'm:Send to', 'more:', 'main:Analyse'] }
};
const W = [1408, 1158, 1084, 998, 896, 846, 788, 588, 364];
L.run(async (b, base) => {
  const s = await L.session(b, base, 'w', {}), p = s.page; await L.P.navTo(s, 'choke'); await L.apply(p);
  console.log(JSON.stringify(await p.evaluate(([B, W]) => {
    const body = document.getElementById('pgBody'), mk = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }, out = {}; body.innerHTML = '';
    Object.keys(B).forEach(name => { const o = B[name], root = mk('div'), top = mk('div', 'wts-top'), bar = mk('div', 'wts-bar'); top.appendChild(bar); root.append(top, mk('div', 'wts-body')); body.innerHTML = ''; body.appendChild(root);
      const put = (x, end) => { const [k, l, i, v] = x.split(':'), ll = x.slice(k.length + 1); let e; if (k === 'seg') { const q = WTS_ui.seg(bar, { label: l, short: l === 'Speed', items: i.split('|').map(z => ({ id: z, label: z })), value: v }); e = q.el; if (l !== 'Speed') e.setAttribute('data-more', ''); return; }
        if (k === 'm') { e = mk('span', 'wts-m', '<button type="button" class="wts-b"></button><div class="wts-p"></div>'); e.firstChild.textContent = ll + ' ▾'; WTS_ui.menu(e.firstChild, e.lastChild, { rows: () => [{ label: 'x' }] }); if (!/Auto|×60/.test(l)) e.setAttribute('data-more', /Take|Send/.test(l) ? 'rare' : ''); }
        else if (k === 'more') { e = mk('span', 'wts-m', '<button type="button" class="wts-b wts-more">More ▾</button><div class="wts-p"></div>'); WTS_ui.menu(e.firstChild, e.lastChild, { rows: () => [{ label: 'x' }] }); }
        else if (k === 'w') { e = mk('select', 'wts-b'); e.style.cssText = 'max-width:170px;padding:0 4px'; e.innerHTML = '<option>' + ll + '</option>'; e.setAttribute('aria-label', 'Test'); }      // the test type stays a native list, at most 170 px
        else if (k === 't') { e = mk('b'); e.style.cssText = 'font-size:13px;font-variant-numeric:tabular-nums'; e.textContent = ll; } else if (k === 'soft') { e = mk('span', 'is-soft'); e.textContent = ll; }
        else { e = mk('button', 'wts-b' + (k === 'ic' ? ' wts-b--ic' : k === 'stop' ? ' wts-b--stop' : k === 'main' ? ' wts-b--main' : '')); e.type = 'button'; e.textContent = ll; if (/^Solve for/.test(ll)) { e.setAttribute('data-brief', 'Solve'); e.title = ll; } if (ll === '▶') e.setAttribute('data-in', ''); if (k === 'ic' || /Reset|Step/.test(ll)) e.setAttribute('data-more', ''); if (k === 'ic') e.setAttribute('aria-label', { '↶': 'Undo', '↷': 'Redo', '⤢': 'Full screen' }[ll]); if (end) e.setAttribute('data-end', ''); } bar.appendChild(e); };
      o.left.forEach(x => put(x)); bar.appendChild(mk('span', 'wts-sp')); o.right.forEach(x => put(x, true));
      const T = WTS_panes(root, { key: 'x' + name, host: bar, remember: false, tabs: o.tabs.split('|').map((t, n) => ({ id: 'a' + n, label: t.replace(/^[✓⚠]/, '') })) }); o.tabs.split('|').forEach((t, n) => { if (/^[✓⚠]/.test(t)) T.mark('a' + n, t[0] === '✓' ? 'ok' : 'warn'); });
      out[name] = W.map(w => { body.style.width = (w + 32) + 'px'; const m = document.querySelector('.main'); WTS_ui.layout(); WTS_ui.bar(bar); const t = bar.querySelector('.wts-tabs'), main = [...bar.children].pop().getBoundingClientRect(), br = bar.getBoundingClientRect(); return w + ': ' + (bar.classList.contains('is-two') ? '2 lines' : '1 line') + (t.scrollWidth > t.clientWidth + 1 ? ', tabs slide ' + t.clientWidth + '/' + t.scrollWidth : '') + (bar.querySelector('.wts-seg-h.is-short') ? ', speed as list' : '') + ([...bar.querySelectorAll('[data-brief]')].some(e => e.textContent === e.getAttribute('data-brief')) ? ', brief button' : '') + ([...bar.querySelectorAll('.is-in-more')].length ? ', in More: ' + [...bar.querySelectorAll('.is-in-more')].map(e => (e.getAttribute('aria-label') || (e.querySelector('button') || e).textContent).replace(/ ?▾/, '')).join(' ') : '') + ' h' + bar.offsetHeight + (main.right > br.right + 1 ? ' OUT' : ''); }); });
    body.style.width = ''; return out;
  }, [B, W]), null, 1)); console.log('errors', JSON.stringify(s.errors.slice(0, 3))); await s.close();
}, 120000);
