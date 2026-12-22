// prism-build/tests/_schem-l2.js — lane L2 (catalogue) fixture of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md sections 5
// and 14 L2). Plain data, written by hand from the plan and the lane brief; no value here was copied from the catalogue's output.
// Lengths in ft, diameters in in; a depth authored in metres is written as <metres> / 0.3048.
'use strict';
const M = (m) => m / 0.3048;
module.exports = Object.freeze({
  VERSION: 'schem-l2-1',
  // the plain family word names the most common entry of its family (lane brief; 'valve' decided: the tubing-retrievable valve)
  FAMILY: { packer: 'packer', nipple: 'nipple', sleeve: 'sleeve', valve: 'sssv', mandrel: 'spm', screen: 'screen', pump: 'espump', gauge: 'gauge',
    plug: 'plug', shoe: 'shoe', tubing: 'tubing', casing: 'casing', liner: 'liner', pup: 'pup', hanger: 'thanger', anchor: 'anchor', seal: 'seal',
    latch: 'latch', guns: 'tcp', gun: 'tcp', jar: 'jar', tree: 'tree', wellhead: 'whhouse', tester: 'tester', bit: 'bit', mill: 'mill', coil: 'ct' },
  // short forms the wave-0 tests read (schem-cmd CM6, schem-lib LB1 / LB2): exact synonyms of these keys
  SHORT: [['pkr', 'packer'], ['sssv', 'sssv'], ['scssv', 'sssv'], ['ssd', 'sleeve'], ['weg', 'guide'], ['gl mandrel', 'spm'], ['pup', 'pup'], ['x-over', 'xover'],
    ['XO', 'xover'], ['x/o', 'xover'], ['tbg', 'tubing'], ['csg', 'casing'], ['GL-mandrel', 'spm'], ['sidepocket mandrel', 'spm'], ['subsurface valve (tubing-retrievable)', 'sssv']],
  // phrases that must never be a whole name or synonym: words of the typed grammar, and the two phrases schem-cmd CM12 pins as unknown
  NOT_EXACT: ['bridge plug', 'cement plug', 'cement top', 'pbtd', 'top', 'bottom', 'control line', 'line', 'cable', 'mark', 'formation', 'perfs', 'perforations', 'td',
    'open hole', 'pressure gauge', 'top sub', 'fish', 'retainer', 'sand'],
  // first letters no name may start a word with (schem-cmd CM6 pins them as unknown items)
  NO_WORD_START: ['pap', 'wag', 'shoo'],
  // the abbreviations of the entries in the wave-0 wells: the initials the wave-0 codes were built from (schem-engine EN13)
  ABBR_W0: { tubing: 'T', sssv: 'SVTR', packer: 'PP', nipple: 'LN', guide: 'WEG', casing: 'C', shoe: 'FS' },
  // the wave-0 entries keep their names and placeholder lengths (the page tests read them: SP14 shows 6 ft = 1.8288 m for the packer)
  W0: { tubing: ['Tubing', null], pup: ['Pup joint', 10], xover: ['Crossover', 2], packer: ['Production packer', 6], sssv: ['Subsurface valve (tubing-retrievable)', 6],
    nipple: ['Landing nipple', 2], sleeve: ['Sliding sleeve', 4], spm: ['Side-pocket mandrel', 8], guide: ['Wireline entry guide', 2], casing: ['Casing', null],
    liner: ['Liner', null], shoe: ['Float shoe', 2] },
  // plan section 14 L2: the well-testing category in depth (catalogue keys)
  TESTING: ['tester', 'circval', 'revval', 'testpkr', 'ohtestpkr', 'safetyjt', 'jar', 'slipjt', 'carrier', 'sampler', 'dc', 'tcp', 'firinghead', 'gunrel', 'shock', 'debris',
    'portedsub', 'rasub', 'retval', 'lubval', 'sstt', 'fluted', 'flowhead'],
  // plan section 14 L2: the thirteen string templates (natural flow … surface read-out)
  TEMPLATES13: ['natflow', 'gasperm', 'gaslift', 'esp', 'rodpump', 'screens', 'twozone', 'dual', 'injector', 'velocity', 'tcp', 'ohtest', 'sro'],
  // line kinds and the entries a line of that kind ends at
  LINE_ENDS: { sssv: 'hyd', wrsv: 'hyd', asv: 'hyd', icv: 'hyd', gauge: 'elec', flowmeter: 'elec', espmotor: 'elec', fogauge: 'fibre', cim: 'chem' },
  // natural flow fitted by hand, Imperial, a string from 0 ft with 31 ft joints and its bottom at 8,000 ft:
  // hanger 1 + pup 10, tubing down to 500, valve 6 (top 500), stretched run, sleeve 4, 1 joint 31, packer 6, 1 joint 31, nipple 2, 1 joint 31, no-go 2, guide 2.
  // From the bottom: guide 7998, no-go 7996, joint 7965, nipple 7963, joint 7932, packer 7926, joint 7895, sleeve 7891; the stretched run 506 → 7891 = 7385.
  NATFLOW_FT: { bottom: 8000, jt: 31,
    rows: [['thanger', 1], ['pup', 10], ['tubing', 489], ['sssv', 6], ['tubing', 7385], ['sleeve', 4], ['tubing', 31], ['packer', 6], ['tubing', 31], ['nipple', 2],
      ['tubing', 31], ['nogo', 2], ['guide', 2]],
    tops: { sssv: 500, sleeve: 7891, packer: 7926, nipple: 7963, nogo: 7996, guide: 7998 } },
  // the same in Metric with 9.5 m joints and the bottom at 2,400 m: the valve top on 150 m, the joints 9.5 m each
  NATFLOW_M: { bottom: M(2400), jt: M(9.5), sssvTop: M(150), joint: M(9.5) },
  // the layout defaults: imperial on round feet, metric on round metres (layout key → [input key, ft, m]); land4 keeps the wave-0 layout
  LAYOUT_DEFAULTS: { land4: { imperial: { cond_ft: 320, surf_ft: 2000, prod_ft: 8000, ltop_ft: 7700, lshoe_ft: 10200 }, metric_m: { cond_ft: 100, surf_ft: 600, prod_ft: 2450, ltop_ft: 2350, lshoe_ft: 3100 } } },
  LAND4_W0: [[20, 19.124, 0, 320, 26, 0], [13.375, 12.415, 0, 2000, 17.5, 0], [9.625, 8.681, 0, 8000, 12.25, 5500], [7, 6.184, 7700, 10200, 8.5, 7700]],
  // the samples: keys, units, kinds of string, hand-picked facts
  SAMPLES: {
    a1: { title: 'Example well A-1', units: 'ft' }, b2: { title: 'Example well B-2', units: 'm' },
    c3: { title: 'Example well C-3', units: 'm', tools: { sssv: M(250), permpkr: M(3450), nipple: M(3400), nogo: M(3470) }, perfs: [[M(3500), M(3540)]], tubingBot: M(3480) },
    d4: { title: 'Example well D-4', units: 'm', tools: { sssv: M(300), gauge: M(3050), packer: M(3100), retpkr: M(3300) }, perfs: [[M(3200), M(3240)], [M(3420), M(3470)]], survey: true },
    e5: { title: 'Example well E-5', units: 'ft', kinds: ['long', 'short'], dualPacker: 8900, shortBot: 8902 },
    f6: { title: 'Example well F-6', units: 'm', tools: { espump: M(1500), checkv: M(1480) } },
    g7: { title: 'Example well G-7', units: 'ft', mandrels: [2200, 3700, 5000, 6100, 7000, 7800, 8500], packer: 8800 },
    h8: { title: 'Example well H-8', units: 'ft', kinds: ['work'], packer: 11200, guns: [11300, 11360], offshore: true, conductorOd: 30 },
    // the velocity string of plan section 19.12: tool tops of the Tubing and of the string inside it; the bores entered as example values
    i9: { title: 'Example well I-9', units: 'ft', kinds: ['tubing', 'tubing'], inside: { host: 'Tubing', top: 400, bot: 9080, od: 1.9, id: 1.61, wt: 2.9 }, tubingBot: 9120, tools: { sssv: 300, packer: 9000, nipple: 9060 }, bore: 2.75, boreRows: ['thanger', 'sssv', 'packer', 'nipple'], pupId: 2.992, perfs: [[9200, 9260]], pbtd: 9500 }
  },
  METRIC_SAMPLES: ['b2', 'c3', 'd4', 'f6']
});
