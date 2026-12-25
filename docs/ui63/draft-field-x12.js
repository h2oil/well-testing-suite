// Well Performance: every cell the plan puts in the strip, in each of the seven examples: does a change of it move any answer? (a cell that is shown and does nothing is a value believed set)
const L = require('../proto/lib.js');
L.run(async (b, base) => {
  const s = await L.session(b, base, 'd', {}), p = s.page; await L.P.navTo(s, 'wellperf'); await p.waitForTimeout(1000);
  const F = ['wp_pr', 'wp_wc', 'wp_gor', 'wp_cgr', 'wp_wgr', 'wp_bean', 'wp_thp', 'wp_psep', 'wp_tht', 'wp_gl_qinj', 'wp_esp_freq'];
  const tiles = () => p.evaluate(() => [...document.querySelectorAll('#wp_kpis .kpi')].map(k => k.querySelector('.kpi-l').textContent + '=' + k.querySelector('.kpi-v').textContent).join('|'));
  const set = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(900); };
  for (const ex of ['oil', 'gas', 'hz', 'ml', 'inj', 'esp', 'gl']) {
    await p.evaluate(e => { window.confirm = () => true; document.querySelector('[data-act=example][data-ex=' + e + ']').click(); }, ex); await p.waitForTimeout(2600);
    const base0 = await tiles(), out = [];
    for (const f of F) { const st = await p.evaluate(id => { const e = document.getElementById(id); if (!e) return null; const it = e.closest('.fg-item'); return { v: e.value, on: it ? !it.classList.contains('wp-off') && ![...function* () { let x = it.parentElement; while (x) { yield x; x = x.parentElement; } }()].some(x => x.classList && x.classList.contains('wp-off')) : true, ph: e.placeholder }; }, f); if (!st || !st.on) continue; const v = parseFloat(st.v), nv = isFinite(v) ? (v === 0 ? 5 : v * 0.85) : (f === 'wp_thp' ? 200 : 50); await set(f, String(+nv.toFixed(3))); const t = await tiles(); const a = base0.split('|'), c = t.split('|'); const ch = c.filter((x, i) => x !== a[i]).map(x => x.split('=')[0]); out.push(f + ' ' + st.v + '→' + (+nv.toFixed(3)) + ': ' + (ch.length ? ch.join(', ') : 'NOTHING CHANGES')); await set(f, st.v); }
    console.log('\n## ' + ex + ' ' + base0.slice(0, 90) + '\n  ' + out.join('\n  '));
  }
  await s.close();
}, 230000);
