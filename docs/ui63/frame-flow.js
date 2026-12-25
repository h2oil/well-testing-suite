// trial frame: Flowline Pressure Drop with the final kit (bar, strip, answers, three tabs, inputs left / results right). Runs in the page.
(function () {
  const $ = i => document.getElementById(i), mk = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const root = $('fl_root'), fg = i => $(i).closest('.fg-item'), cards = [...root.querySelectorAll(':scope>.card')], res = $('fl_res');
  root.querySelectorAll('.fg-item [data-wts-unit-cat]').forEach(e => { const u = mk('button', 'wts-u'); u.type = 'button'; u.tabIndex = -1; u.textContent = WTS_units.label(e.getAttribute('data-wts-unit-cat')); u.title = 'Type or pick another unit'; e.after(u); });
  const top = mk('div', 'wts-top'), bar = mk('div', 'wts-bar', '<span class="wts-sp"></span><span class="wts-m" data-more><button type="button" class="wts-b" id="kTake">Take from ▾</button><div class="wts-p"></div></span><span class="wts-m" data-more><button type="button" class="wts-b" id="kSend">Send to ▾</button><div class="wts-p"></div></span><span class="wts-m"><button type="button" class="wts-b wts-more" id="kMore">More ▾</button><div class="wts-p"></div></span>');
  const strip = mk('div', 'card wts-strip', '<div class="card-title wts-vh">Stream &amp; Conditions</div>'); strip.setAttribute('data-help', 'strip');
  [['fl_pwh', 'WHP', 25], ['fl_qg', 'Gas', 0.5], ['fl_qo', 'Oil', 50], ['fl_qw', 'Water', 50], ['fl_t0', 'T choke', 5], ['fl_psep', 'Sep P', 5], ['fl_t1', 'Arrival T', 5]].forEach(x => { const f = fg(x[0]); f.querySelector('label').setAttribute('data-short', x[1]); $(x[0]).setAttribute('data-inc', x[2]); strip.appendChild(f); });
  const ans = mk('div', 'wts-ans rp-skip'); top.append(bar, strip, ans);
  const body = mk('div', 'wts-body wts-io'), inn = mk('div', 'wts-in'); body.style.setProperty('--wts-in', '430px'); res.classList.add('wts-out'); res.setAttribute('aria-live', 'off');
  const P = { 0: 'fluid', 1: 'fluid', 2: 'well', 3: 'flare', 4: 'flare' }; cards.forEach((c, i) => { c.setAttribute('data-wts-pane', P[i]); inn.appendChild(c); });
  cards[0].querySelector('.btn-row').remove(); cards[1].style.setProperty('--wts-uw', '78px'); [cards[0], cards[1], cards[3]].forEach(c => c.querySelectorAll('.fg').forEach(f => f.classList.add('wts-line')));
  [cards[2], cards[4]].forEach(c => { c.querySelectorAll('tbody tr').forEach(r => { if (![...r.querySelectorAll('input')].some(i => i.value !== '')) r.classList.add('wts-row-off'); }); c.querySelectorAll('input').forEach(i => { i.style.minWidth = '0'; i.style.height = matchMedia('(pointer:coarse)').matches ? '34px' : '26px'; i.style.padding = '2px 6px'; if (i.type === 'text') i.style.width = '100%'; }); });
  root.innerHTML = ''; body.append(inn, res); root.append(top, body);
  const map = [['Line Summary', 'well'], ['Gas PCV', 'flare'], ['Inlet Conditions', 'fluid'], ['Segments: Choke', 'well'], ['Segments: PCV', 'flare'], ['Pressure vs', 'well flare']];
  const val = t => { const r = [...res.querySelectorAll('.rrow')].find(x => x.firstChild.textContent.startsWith(t)); return r ? r.lastChild.textContent : '—'; };
  const paint = () => {
    const bx = [...res.querySelectorAll('.rbox')]; bx.forEach(b => { const t = b.querySelector('.rbox-title').textContent, m = map.find(x => t.startsWith(x[0])); b.setAttribute('data-wts-pane', m ? m[1] : 'well'); });
    const sg = bx.find(b => /^Segments: C/.test(b.querySelector('.rbox-title').textContent)); const ero = sg ? Math.max(...[...sg.querySelectorAll('tbody tr')].map(r => +r.cells[13].textContent || 0)) : 0;
    const nW = res.querySelectorAll('[style*="--yellow"]').length, nB = res.querySelectorAll('[style*="--red"]').length;
    WTS_ui.answers(ans, [{ label: 'P after choke', value: val('Required pressure'), open: 'well' }, { label: 'Choke', value: val('Choke flow'), st: 'ok', open: 'well' }, { label: 'Line pressure drop', value: val('Pressure drop, choke'), open: 'well' }, { label: 'Highest erosional ratio', value: WTS_ui.num(ero.toFixed(2)), st: ero > 1 ? 'bad' : 'ok', open: 'well' }, { label: 'Flare header P', value: val('Pressure at the PCV outlet'), open: 'flare' }, { label: 'Checks', value: nB ? nB + ' not right' : nW ? nW + ' to look at' : 'all right', st: nB ? 'bad' : nW ? 'warn' : 'ok', open: 'well' }], id => __P.open(id));
    if (window.__P) { __P.refresh(); __P.mark('well', ero > 1 ? 'bad' : nW ? 'warn' : 'ok'); }
  };
  window.__fit = () => { ['fl_chart', 'fl_chart2'].forEach(i => { const c = $(i); if (!c) return; const w = Math.round(c.parentElement.clientWidth - 18), h = 230; if (w > 100) { c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = w; c.height = h; } }); };
  new MutationObserver(paint).observe(res, { childList: true });
  window.__P = WTS_panes(root, { key: 'flowline', host: bar, label: 'Flowline views', tabs: [{ id: 'well', label: 'Well line', help: 'well' }, { id: 'flare', label: 'Flare line', help: 'flare' }, { id: 'fluid', label: 'Fluid and heat', help: 'fluid' }] });
  paint(); window.__strip = WTS_ui.strip(strip, { keys: ['fl_pwh', 'fl_qg', 'fl_psep'] });
  WTS_ui.menu($('kTake'), $('kTake').nextSibling, { rows: () => [{ head: 'Copies values into this page. You see them first.' }, { label: 'Well Test Simulator', hint: 'steady, 21:36' }, { label: 'Test Data Sheet', hint: 'period BU2' }, { label: 'Line Heat Loss', hint: 'two temperatures' }, { label: 'Hydrate Management', why: 'no result yet' }] });
  WTS_ui.menu($('kSend'), $('kSend').nextSibling, { rows: () => [{ label: 'Line Heat Loss', hint: 'rates, pressure' }, { label: 'Hydrate Management', hint: 'pressures, temperatures' }] });
  WTS_ui.menu($('kMore'), $('kMore').nextSibling, { rows: () => [{ label: 'All columns of the segment tables', checked: false, stay: true }] });
  WTS_ui.layout(); window.calcFlowline(); __fit(); window.calcFlowline();
})();
