// entry units per quantity, and PRiSM fields in the entry box (data-wts-entry) on the tree of the fault release
const L = require('./lib.js');
L.run(async (b, base) => { const s = await L.session(b, base, 'd'), p = s.page; await L.P.navTo(s, 'prism'); await p.waitForTimeout(700);
  console.log(JSON.stringify(await p.evaluate(() => ['pressureA', 'length', 'lengthSmall', 'liquidRate', 'gasRateSmall', 'temperature'].map(c => c + ': ' + WTS_units.entryUnits(c).map(x => x.unit).join(' '))), null, 1));
  console.log(JSON.stringify(await p.evaluate(() => { const T = [['pressureA', '300 bar'], ['pressureA', '300 barg'], ['length', '12.8 m'], ['length', '4 1/4 in'], ['length', '8.5 in'], ['liquidRate', '230 m3/d'], ['gasRateSmall', '2 MMscf/d'], ['gasRateSmall', '56 e3m3/d']]; return T.map(t => { const r = WTS_units.parseEntry(t[0], t[1]); return t.join(' ') + ' → ' + JSON.stringify(r).slice(0, 170); }); }), null, 1));
  // the present well card: what an entry with a unit does there today
  console.log(await p.evaluate(() => { const e = document.getElementById('prism_well_h'); return [e.type, e.getAttribute('data-wts-entry'), e.closest('.fg-item') ? 'fg-item' : 'no fg-item', e.parentElement.className].join(' | '); }));
  await p.evaluate(() => { const e = document.getElementById('prism_well_h'); e.setAttribute('data-wts-entry', 'length|ft'); }); await p.click('#prism_well_h'); await p.keyboard.press('Control+a'); await p.keyboard.type('12.8 m'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  console.log('h after "12.8 m":', await p.evaluate(() => document.getElementById('prism_well_h').value + ' store ' + PRiSM_pvt.h));
  console.log(JSON.stringify(s.errors.slice(0, 3))); }, 90000);
