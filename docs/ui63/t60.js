// PRiSM: every registered panel (also those whose when() is false), and the parts of each tab body with their height; per mode
const L = require('./lib.js');
L.run(async (b, base) => { const s = await L.session(b, base, 'd'), p = s.page; await L.P.navTo(s, 'prism'); await p.waitForTimeout(800);
  console.log(await p.evaluate(() => { const R = window.PRiSM_tabPanels, out = []; let n = 0; for (const t of Object.keys(R)) R[t].forEach(x => { n++; out.push(t + ' ' + x.id + ' | ' + (x.title || '') + ' | order ' + x.order + (x.modes ? ' | modes ' + x.modes.join(',') : '') + (x.when ? ' | when' : '') + (x.collapsed ? ' | collapsed' : '')); }); return n + ' panels\n' + out.join('\n'); }));
  await p.evaluate(() => { const d = document.getElementById('prism_data_demo'); if (d) d.click(); }); await p.waitForTimeout(900);
  const parts = () => p.evaluate(async () => { const out = []; for (let n = 1; n <= 7; n++) { try { PRiSM.setTab(n); } catch (e) { out.push('tab ' + n + ' ERR ' + e.message); continue; } await new Promise(r => setTimeout(r, 200)); const h = document.getElementById('prism_tab_' + n); if (!h) continue; const vis = e => e.getClientRects().length;
      const kids = []; (function walk(e, d) { [...e.children].forEach(c => { if (!vis(c)) { if (c.id) kids.push(' '.repeat(d) + '(' + c.id + ' off)'); return; } kids.push(' '.repeat(d) + (c.id || c.tagName.toLowerCase() + '.' + String(c.className).split(' ')[0]) + ' ' + Math.round(c.getBoundingClientRect().width) + 'x' + Math.round(c.getBoundingClientRect().height)); if (d < 2 && c.children.length < 30) walk(c, d + 1); }); })(h, 0);
      const pn = document.getElementById('prism_tab_' + n + '_panels'); out.push('== tab ' + n + ' body ' + Math.round(h.getBoundingClientRect().height) + '\n' + kids.join('\n') + '\n-- panels: ' + (pn ? [...pn.children].map(c => c.getAttribute('data-panel-id') + ' ' + Math.round(c.getBoundingClientRect().height)).join(', ') : '-')); } return out.join('\n'); });
  console.log(await parts());
  console.log(JSON.stringify(s.errors.slice(0, 3)));
}, 120000);
