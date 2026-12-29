// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: catalogue (schem-lib)
// docs/WELL-SCHEMATIC-PLAN.md section 5 and lane L2 of section 14 (release 6.0, wave 1). Frozen contract: tests/_schem-shapes.js.
//
// PURPOSE
//   What can be put into a schematic: the 23 categories, the catalogue entries (names, abbreviations, synonyms, symbols, the
//   fields of their row panel), casing layouts, string templates, eight sample wells, rock types and the device library of the
//   user's own assemblies and templates. Everything is our own list, wording and numbers. A data module: no page in
//   window.WTS_calcRegistry, no DOM, no timers; storage only inside userLib (device key wtspref_schem_lib, written through
//   WTS_lsSet / WTS_lsRemove). Other namespaces (WTS_tubulars, WTS_schem, WTS_schem_fmt, WTS_wellbore) are read at call time.
//
// RULES
//   D7  No dimension from memory. Pipe OD / weight / ID / drift come only from WTS_tubulars (pipeSpec); an entry carries no
//       OD, ID, rating, torque or connection data; a tool's len_ft is a PLACEHOLDER (a row made from it gets lenNom:true and
//       shows "≈"). A conductor larger than 20" (no table row) carries its OD with a blank ID and weight.
//   D8  Template spacings, layout cement tops and sample depths are illustrative example input; fits() is a screening check
//       on the pipe body OD (coupling ODs are not in our data) and says so.
//   Names: every synonym and every name belongs to exactly one entry, in the matcher's own normal form (lower case, - _ / . ,
//       ( ) read as spaces) and also with the spaces taken out. The plain family word names the most common entry of its
//       family: packer = production packer, nipple = landing nipple, sleeve = sliding sleeve, valve = the tubing-retrievable
//       subsurface valve (decided: in a completion "the valve" is the safety valve), mandrel = side-pocket mandrel,
//       screen = wire-wrapped screen, pump = electric submersible pump, gauge = permanent gauge mandrel, plug = plug in a
//       nipple, shoe = float shoe, hanger = tubing hanger, anchor = tubing anchor, seal = seal assembly, latch = anchor latch,
//       gun / guns = tubing-conveyed guns, jar = hydraulic jar, tree = production tree, wellhead = wellhead housing.
//       Plurals and misspellings are not listed: find folds a plural last word to its singular and takes one letter off.
//       Words the typed grammar keeps for itself are never a whole synonym (bridge plug, cement plug, pbtd, control line,
//       pressure gauge, top sub …), and no name has a word starting pap, wag or shoo (phrases pinned as unknown).
//   Abbreviations: unique, upper case, letters only. The seven entries of the wave-0 wells keep the initials the wave-0 codes
//       were built from (T, SVTR, PP, LN, WEG, C, FS), so a code once shown does not change.
//
// PUBLIC API (window.WTS_schem_lib)
//   CATS                [{key, name}] — the 23 categories of plan section 5
//   ENTRIES             {<key>: E}; a row's kind is an entry key
//     E = {key, cat, name, abbr, syn:[…], sym:<SYMBOL_KEYS key>, roles:['tubing'|'casing'], fields:[FIELDS keys],
//          pipe?:true, role?, table?:'tubing'|'casing'|'liner'|'drillpipe' (the WTS_tubulars list that sizes a pipe run),
//          len_ft?:<placeholder ft>, opts?:{row.opts defaults that are not dimensions}, endOfLine?:'hyd'|'elec'|'fibre'|'chem'
//          (the line kind the tool needs and a line of that kind may end at), end?:'bot'|'top' (the entry ends a string; matches
//          the symbol's symbolInfo.end — 'bot' for a symbol that may end either way — except the two hangers that sit part-way
//          down a string, fluted and mudline, which borrow the hanger symbol and are no end), states?:[words a row's state may
//          take; the first is what a blank state draws],
//          floatEq?:true (float equipment of a casing shoe track), also?:[more categories it is listed under],
//          surface?:'tree'|'flowhead'|'bop'|'subsea' (not a row: it sets M.surface; roles []),
//          line?:'hyd'|'elec'|'fibre'|'chem' (not a row: a line kind of M.lines; roles [])}
//   FIELDS              {<field key>: {label, type:'num'|'int'|'text'|'choice'|'size', cat?, where:'row'|'opts', hint?:[words]}} — the
//                       fields the row panel shows for an entry; where 'opts' = kept in row.opts.<key> (setMethod, setMin_in,
//                       setMax_in, valveType, profile, portSize, gaugeText, stages, power, opMethod, shots, phasing, charge, size_in)
//   entry(key)          E | null           byCat(cat) → [E] (its own entries, then those listing it in also)
//   find(text)          [{key, score, how:'exact'|'prefix'|'fuzzy', size_in?}] — the best tier only: exact (a name or synonym, or
//                       its plural: the last word folded to its singular, words of 4 letters or more), else prefix (the text starts a name or a synonym, or, for one word, a word of one), else fuzzy (5 letters
//                       or more, one letter off the whole name). A marked size (9-5/8, 7", 244.5 mm) is taken out first and comes
//                       back as size_in; a bare number is never a size here
//   search(text, o)     [E] whose name, synonyms, category or abbreviation have a word starting with every word typed, or with
//                       its singular (the library rail; '' = all); size words are taken out (marked sizes, and bare numbers equal to a listed pipe OD); no
//                       match → words of 5 letters or more one letter off. o.detail → {list, size_in, how:'all'|'words'|'fuzzy'|'none'}
//   pipeSpec(od_in, wt_ppf, type)   {od_in, id_in, wt_ppf, drift_in, key} | null from WTS_tubulars (OD within 0.002 in); type
//                       'tubing' | 'casing' | 'liner' | 'drillpipe'. Without a weight: the row when the size has one weight, else the
//                       OD only (id_in, wt_ppf, drift_in, key null) — a weight is never picked
//   sizes(type)         [{od_in, name:'9-5/8"', weights:[…]}]
//   LAYOUTS             {<key>: {key, name, desc, inputs:[{k, label, ft, m}], build(o) → {ok, strings:[spec], openHole, notes} |
//                       {ok:false, error}, strings, openHole}}: casing programmes as functions of a few depths (o.<k> in ft; a depth
//                       not given takes the layout default: round feet, or round metres with o.metric / the Metric display).
//                       spec = {kind, name, type, pipe, od_in, wt_ppf, id_in, drift_in, grade, jt_ft, top_ft, shoe_ft, hole_in, toc_ft,
//                       float}. strings / openHole = the imperial default (the form the wave-0 engine reads)
//   TEMPLATES           {<key>: {key, name, desc, fam, role, kind, pipe, note, lines, needs, pair?, feature?, makes?:'inner', items, plan(M, sid, o), rows(M, sid, o)}}
//                       plan → {ok, rows, lines:[{kind, name, row, side, ch}], notes, top_ft, bottom_ft} | {ok:false, error, needed_ft}:
//                       the rows of the whole string fitted to o.bottom_ft (else the string's bottom): tool lengths never change,
//                       the pipe runs take up the difference. rows → plan().rows or null. Rows carry no ids; pipe runs take the
//                       string's pipe (else the template's pipe kind with blank sizes); tools are placeholders. o = {bottom_ft,
//                       metric, mandrels, zone_ft, mudline_ft, gunTop_ft, gunBot_ft, hang}. items = the wave-0 placement list (tools only,
//                       ft from the top or the bottom at a 10,000 ft reference) kept for the wave-0 op.applyTemplate
//   templateKeys()      the template keys a page offers: a template with .feature only while WTS_schem.FEATURES[feature] === true
//   fits(template, M, o)  o = {sid, od_in, bottom_ft, top_ft, hang, host} (host: the string a velocity string goes inside; a sid that hangs in nothing is that
//                       host) → {ok, code, text, notes:[]} — why a template does not suit a well: string size against the innermost casing
//                       drift (pipe body OD, screening), open hole, a tubing string to hang in, cased hole for guns, the depth;
//                       o = {sid, od_in, od2_in, bottom_ft, mudline_ft}; codes BAD_KIND, TOO_WIDE, NO_OPEN_HOLE, NOT_OPEN, NO_TUBING,
//                       NOT_OFFSHORE (a subsea string on a well not set offshore, no mudline given), TOO_DEEP (bottom below the deepest
//                       shoe / open-hole TD), NOT_CASED, and the plan's own codes (TOO_SHORT, BAD_DEPTH, NO_STRING)
//   SAMPLES             {<key>: {key, name, desc, what: a few words for a list, units:'ft'|'m', build() → M | null, survey?, ctx?() → {tvdAt, incAt} | null}} —
//                       eight wells; build() is null without WTS_schem / WTS_tubulars
//   ROCKS               [{key, name, group, pat, desc}] — rock types, the pattern key the drawing uses and a plain description
//   ROCK_GROUPS, PATTERNS   [{key, name}], [{key, desc}] — the groups and every pattern key with its description
//   userLib             the device library (wtspref_schem_lib): kept assemblies and own templates (≤ 60, each ≤ 20 kB) and the
//                       alias memory for pasted tally names (≤ 200). read() / list(type) / get(id) / save(item, o) / remove(id) /
//                       rename(id, name) / exportText(ids) / importText(text, o) / templateRows(id, M, sid, o) /
//                       alias.get / set / remove / list. Results {ok, …} | {ok:false, error:{code, text}}; codes BAD_KIND TOO_BIG
//                       CONFLICT NO_ROW BAD_FORMAT STORAGE. Reading never writes.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var FT = 0.3048, EPS = 1e-6;

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clip(t) { t = String(t); return t.length > 299 ? t.slice(0, 296) + '\u2026' : t; }
    function _copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
    function _err(code, text) { return { code: code, text: _clip(text) }; }

    // A key is always passed as an argument, never written as a `key:` property with a text literal: the help validator finds the source
    // files of a page by that text (tests/help-content.test.js srcTexts), and some catalogue keys are also page keys (casing, gaslift).
    function _kn(k, name, more) { var o = { key: k, name: name }; if (more) Object.keys(more).forEach(function (f) { o[f] = more[f]; }); return o; }

    var CATS = [
        _kn('tree', 'Wellhead and tree'), _kn('tubulars', 'Tubulars'), _kn('packers', 'Packers and anchors'),
        _kn('seals', 'Seals'), _kn('nipples', 'Nipples and plugs'), _kn('valves', 'Subsurface valves'),
        _kn('flow', 'Flow control'), _kn('gaslift', 'Gas lift'), _kn('lift', 'Artificial lift'),
        _kn('monitor', 'Monitoring'), _kn('lines', 'Lines and cables'), _kn('sand', 'Sand control and lower completion'),
        _kn('casing', 'Casing and conductor'), _kn('liner', 'Liner and tie-back'), _kn('casingacc', 'Casing accessories'),
        _kn('cement', 'Cement and plugs'), _kn('openhole', 'Open hole'), _kn('testing', 'Well testing'),
        _kn('perf', 'Perforating'), _kn('drilling', 'Drilling'), _kn('intervention', 'Intervention'),
        _kn('fishing', 'Fishing'), _kn('running', 'Running tools')
    ];

    // ── the fields of a row panel ──────────────────────────────────────────────────────────────────────────
    // where 'row' = a field of the row itself (plan section 4.1); where 'opts' = kept in row.opts (plain text or number). A label carries no
    // unit: the page adds the unit of `cat` in the display system. hint = suggestions, never a default.
    function _fd(label, type, where, more) { var o = { label: label, type: type, where: where }; if (more) Object.keys(more).forEach(function (f) { o[f] = more[f]; }); return o; }
    var FIELDS = {
        wt_ppf: _fd('Weight', 'num', 'row', { cat: 'linearMass' }),
        grade: _fd('Grade', 'text', 'row'),
        conn: _fd('Connection', 'text', 'row'),
        jt_ft: _fd('Joint length', 'num', 'row', { cat: 'length' }),
        count: _fd('Joints', 'int', 'row'),
        topEnd: _fd('Top connection', 'text', 'row'),
        botEnd: _fd('Bottom connection', 'text', 'row'),
        rating_psi: _fd('Rating', 'num', 'row', { cat: 'pressure' }),
        sealBore_in: _fd('Seal bore', 'num', 'row', { cat: 'lengthSmall' }),
        material: _fd('Material', 'text', 'row', { hint: ['carbon steel', 'low-alloy steel', 'stainless steel', 'nickel alloy', 'titanium', 'composite'] }),
        equip: _fd('Type or model', 'text', 'row'),
        pen: _fd('Feed-throughs', 'text', 'row'),
        state: _fd('State', 'choice', 'row'),
        setMethod: _fd('Setting method', 'text', 'opts', { hint: ['hydraulic', 'mechanical', 'wireline', 'hydrostatic', 'swell', 'inflate'] }),
        setMin_in: _fd('Setting range, smallest bore', 'num', 'opts', { cat: 'lengthSmall' }),
        setMax_in: _fd('Setting range, largest bore', 'num', 'opts', { cat: 'lengthSmall' }),
        valveType: _fd('Valve type', 'text', 'opts', { hint: ['flapper', 'ball', 'sleeve', 'check', 'orifice', 'dummy', 'injection-pressure operated', 'production-pressure operated'] }),
        profile: _fd('Profile', 'text', 'opts', { hint: ['selective', 'top no-go', 'bottom no-go'] }),
        portSize: _fd('Port size', 'text', 'opts'),
        gaugeText: _fd('Slot or mesh size', 'text', 'opts'),
        stages: _fd('Stages', 'text', 'opts'),
        power: _fd('Power', 'text', 'opts'),
        opMethod: _fd('Operating method', 'text', 'opts', { hint: ['annulus pressure', 'tubing pressure', 'rotation', 'reciprocation', 'drop bar', 'time delay', 'electronic', 'hydraulic', 'mechanical'] }),
        shots: _fd('Shot density', 'text', 'opts'),
        phasing: _fd('Phasing (degrees)', 'num', 'opts'),
        charge: _fd('Charge', 'text', 'opts'),
        size_in: _fd('Nominal size', 'size', 'opts', { cat: 'lengthSmall' })
    };
    var F_PIPE = ['wt_ppf', 'grade', 'conn', 'jt_ft', 'count'];
    var F_PKR = ['rating_psi', 'pen', 'setMethod', 'setMin_in', 'setMax_in', 'sealBore_in', 'material'];
    var F_VALVE = ['valveType', 'rating_psi', 'equip', 'material'];
    var F_NIP = ['profile', 'sealBore_in', 'rating_psi', 'material'];
    var F_MAND = ['valveType', 'portSize', 'equip', 'material'];
    var F_SCREEN = ['gaugeText', 'material'];
    var F_PUMP = ['stages', 'power', 'equip'];
    var F_TEST = ['opMethod', 'rating_psi', 'equip'];
    var F_GUN = ['shots', 'phasing', 'charge', 'equip'];
    var F_SEAL = ['sealBore_in', 'rating_psi', 'material'];
    var F_HANG = ['rating_psi', 'pen', 'material'];
    var F_TOOL = ['rating_psi', 'material', 'equip'];
    var F_PLAIN = ['material', 'equip'];

    // ── the entries ────────────────────────────────────────────────────────────────────────────────────────
    // _e(key, category, name, abbreviation, symbol, placeholder length in ft (null for pipe runs, surface items and lines), synonyms, more)
    var ENTRIES = {}, ORDER = [];
    function _e(k, cat, name, abbr, sym, len, syn, x) {
        var o = { key: k, cat: cat, name: name, abbr: abbr, syn: syn, sym: sym, roles: ['tubing'], fields: [] };
        if (len != null) o.len_ft = len;
        if (x) Object.keys(x).forEach(function (f) { o[f] = x[f]; });
        ENTRIES[k] = o; ORDER.push(k);
    }
    var BOTH = ['tubing', 'casing'], CAS = ['casing'], NONE = [];
    var SET = ['set', 'unset'], OC = ['open', 'closed'], CO = ['closed', 'open'];

    // wellhead and tree
    _e('tree', 'tree', 'Production tree', 'XT', 'tree', null, ['tree', 'production tree', 'christmas tree', 'xmas tree', 'wellhead tree'], { roles: NONE, end: 'top', surface: 'tree' });
    _e('sstree', 'tree', 'Subsea tree', 'SXT', 'tree', null, ['subsea tree', 'subsea production tree', 'wet tree'], { roles: NONE, end: 'top', surface: 'subsea' });
    _e('thanger', 'tree', 'Tubing hanger', 'TH', 'hanger_tbg', 1, ['hanger', 'tubing hanger', 'tbg hanger', 'th'], { fields: F_HANG, end: 'top', states: SET });
    _e('changer', 'tree', 'Casing hanger', 'CH', 'hanger_tbg', 2, ['casing hanger', 'csg hanger', 'mandrel hanger'], { roles: CAS, fields: F_HANG, end: 'top', states: SET });
    _e('whhouse', 'tree', 'Wellhead housing', 'WHH', 'wellhead', 3, ['wellhead', 'wellhead housing', 'casing head', 'casing head housing', 'high-pressure housing'], { roles: CAS, fields: F_TOOL });

    // tubulars
    _e('tubing', 'tubulars', 'Tubing', 'T', 'pipe', null, ['tubing', 'tbg', 'tubing joint', 'tubing string', 'production tubing'],
        { pipe: true, role: 'tubing', table: 'tubing', fields: F_PIPE });
    _e('pup', 'tubulars', 'Pup joint', 'PUP', 'pup', 10, ['pup', 'pup joint', 'pup jt', 'short joint', 'spacer pup'], { roles: BOTH, fields: ['wt_ppf', 'grade', 'conn'] });
    _e('xover', 'tubulars', 'Crossover', 'XO', 'xover', 2, ['xover', 'x-over', 'xo', 'x/o', 'crossover', 'cross-over', 'crossover sub', 'swage'], { roles: BOTH, fields: ['topEnd', 'botEnd'] });
    _e('coupling', 'tubulars', 'Coupling', 'CPL', 'coupling', 1, ['coupling', 'tubing coupling', 'casing coupling'], { roles: BOTH, fields: ['conn', 'material'] });
    _e('blast', 'tubulars', 'Blast joint', 'BJ', 'blast', 20, ['blast joint', 'bj'], { fields: F_PLAIN });
    _e('flowcpl', 'tubulars', 'Flow coupling', 'FC', 'flowcpl', 6, ['flow coupling', 'flow coupler'], { fields: F_PLAIN });
    _e('perfpup', 'tubulars', 'Perforated pup joint', 'PPJ', 'perfpup', 6, ['perforated pup joint', 'perforated pup', 'perforated joint', 'perf pup'], { fields: F_PLAIN });
    _e('guide', 'tubulars', 'Wireline entry guide', 'WEG', 'guide', 2, ['guide', 'weg', 'wleg', 'wireline entry guide', 'wireline re-entry guide', 'entry guide', 're-entry guide'],
        { fields: F_PLAIN, end: 'bot' });
    _e('muleshoe', 'tubulars', 'Mule shoe', 'MS', 'guide', 2, ['mule shoe', 'muleshoe', 'mule shoe guide', 'half-mule shoe'], { fields: F_PLAIN, end: 'bot', opts: { style: 'mule' } });
    _e('bullplug', 'tubulars', 'Bull plug', 'BPL', 'bullplug', 1, ['bull plug', 'bullplug', 'bull nose', 'bullnose', 'blanking bull plug'], { fields: F_PLAIN, end: 'bot', also: ['openhole'] });
    _e('tool', 'tubulars', 'Other tool', 'TOOL', 'generic', 4, ['tool', 'other tool', 'custom tool', 'generic tool', 'downhole tool'], { roles: BOTH, fields: F_TOOL });

    // packers and anchors
    _e('packer', 'packers', 'Production packer', 'PP', 'packer', 6, ['packer', 'pkr', 'production packer', 'prod packer'], { fields: F_PKR, states: SET });
    _e('permpkr', 'packers', 'Permanent packer', 'PMP', 'packer', 4, ['permanent packer', 'seal-bore packer', 'wireline-set packer', 'perm packer'], { fields: F_PKR, states: SET });
    _e('retpkr', 'packers', 'Retrievable packer', 'RTP', 'packer_ret', 7, ['retrievable packer', 'retrievable production packer', 'retrievable pkr'], { fields: F_PKR, states: SET });
    _e('dualpkr', 'packers', 'Dual packer', 'DPK', 'packer_dual', 8, ['dual packer', 'dual-bore packer', 'dual string packer', 'dual production packer'], { fields: F_PKR, states: SET });
    _e('swellpkr', 'packers', 'Swell packer', 'SWP', 'packer_swell', 20, ['swell packer', 'swellable packer', 'swelling packer', 'oil-swell packer', 'water-swell packer'],
        { roles: BOTH, fields: F_PKR, states: SET, also: ['openhole'] });
    _e('infpkr', 'packers', 'Inflatable packer', 'IFP', 'packer_inf', 12, ['inflatable packer', 'inflate packer', 'inflatable'], { roles: BOTH, fields: F_PKR, states: SET, also: ['openhole'] });
    _e('anchor', 'packers', 'Tubing anchor', 'TAC', 'anchor', 3, ['anchor', 'tubing anchor', 'tubing anchor catcher', 'anchor catcher', 'tac'], { fields: F_TOOL, states: SET });
    // what holds a string that hangs inside the tubing (plan section 19): the item says whether the space between the two strings is closed
    _e('hangpack', 'packers', 'Hang-off packer (seals in the tubing)', 'HOP', 'packer_ret', 6, ['hang-off packer', 'hang-off pack-off', 'hangoff packer', 'hang-off packer (seals in tubing)'], { fields: F_PKR, states: SET, end: 'top' });
    _e('hangslip', 'packers', 'Hang-off tool (no seal)', 'HOT', 'anchor', 3, ['hang-off tool', 'slip hang-off', 'hangoff tool'], { fields: F_TOOL, states: SET, end: 'top' });

    // seals
    _e('seal', 'seals', 'Seal assembly', 'SA', 'seal', 6, ['seal', 'seal assembly', 'seal unit', 'seal stack', 'stinger'], { fields: F_SEAL });
    _e('locator', 'seals', 'Locator seal assembly', 'LSA', 'seal', 4, ['locator seal assembly', 'locator', 'locator seals', 'no-go locator'], { fields: F_SEAL });
    _e('latch', 'seals', 'Anchor latch', 'AL', 'latch', 2, ['latch', 'anchor latch', 'anchor seal assembly', 'snap latch'], { fields: F_SEAL });
    _e('pbr', 'seals', 'Polished bore receptacle', 'PBR', 'pbr', 15, ['pbr', 'polished bore receptacle', 'polished bore'], { roles: BOTH, fields: F_SEAL });
    _e('sbe', 'seals', 'Seal bore extension', 'SBE', 'pbr', 10, ['sbe', 'seal bore extension', 'millout extension'], { fields: F_SEAL });
    _e('expjoint', 'seals', 'Expansion joint', 'EJ', 'expjoint', 20, ['expansion joint', 'travel joint', 'telescoping joint'], { fields: F_SEAL });
    _e('onoff', 'seals', 'On-off tool', 'OOT', 'onoff', 3, ['on-off tool', 'on-off connector', 'on-off sub'], { fields: F_TOOL });

    // nipples and plugs
    _e('nipple', 'nipples', 'Landing nipple', 'LN', 'nipple', 2, ['nipple', 'ln', 'landing nipple', 'profile nipple', 'selective nipple'], { fields: F_NIP });
    _e('nogo', 'nipples', 'No-go nipple', 'NGN', 'nipple_nogo', 2, ['no-go nipple', 'nogo nipple', 'no-go landing nipple', 'bottom no-go nipple'], { fields: F_NIP });
    _e('seatnip', 'nipples', 'Pump seating nipple', 'SN', 'nipple_nogo', 1.5, ['pump seating nipple', 'seating nipple', 'pump seat', 'sn', 'seat nipple'], { fields: F_NIP });
    _e('plug', 'nipples', 'Nipple plug', 'PLG', 'plug', 2, ['plug', 'nipple plug', 'blanking plug', 'wireline plug', 'plug in a nipple', 'lock plug'], { fields: F_TOOL, states: ['closed'] });
    _e('standing', 'nipples', 'Standing valve', 'SV', 'standing', 2, ['standing valve', 'sv', 'wireline standing valve'], { fields: F_VALVE });
    _e('checkv', 'nipples', 'Check valve', 'CKV', 'checkv', 2, ['check valve', 'flapper check valve', 'non-return valve', 'nrv', 'ball check valve'], { fields: F_VALVE });
    _e('shearout', 'nipples', 'Shear-out sub', 'SOS', 'shearout', 1, ['shear-out sub', 'pump-out sub', 'pump-out plug', 'shear-out ball seat', 'ball seat sub'], { fields: F_TOOL, states: CO });
    _e('rupture', 'nipples', 'Rupture disc sub', 'RDS', 'shearout', 1, ['rupture disc sub', 'rupture disk sub', 'burst disc sub', 'glass disc sub', 'disc sub'], { fields: F_TOOL, states: CO });

    // subsurface valves
    _e('sssv', 'valves', 'Subsurface valve (tubing-retrievable)', 'SVTR', 'sssv', 6,
        ['valve', 'sssv', 'scssv', 'trsv', 'trsssv', 'tr-sssv', 'dhsv', 'subsurface valve', 'sub-surface valve', 'tubing retrievable valve', 'tubing-retrievable subsurface valve',
            'subsurface safety valve', 'safety valve', 'downhole valve', 'flapper valve'], { fields: F_VALVE, endOfLine: 'hyd', states: OC });
    _e('wrsv', 'valves', 'Subsurface valve (wireline-retrievable)', 'SVWR', 'sssv_wr', 6,
        ['wrsv', 'wrsssv', 'wr-sssv', 'wireline retrievable valve', 'wireline-retrievable subsurface valve', 'wireline-retrievable safety valve', 'insert safety valve'],
        { fields: F_VALVE, endOfLine: 'hyd', states: OC });
    _e('asv', 'valves', 'Annular safety valve', 'ASV', 'asv', 8, ['annular safety valve', 'asv', 'annulus safety valve', 'annular valve'],
        { fields: F_VALVE.concat(['pen']), endOfLine: 'hyd', states: ['closed', 'open', 'unset'] });
    _e('injv', 'valves', 'Injection valve', 'ISV', 'injv', 5, ['injection valve', 'injection safety valve', 'subsurface injection valve', 'water injection valve'], { fields: F_VALVE });
    _e('fiv', 'valves', 'Formation isolation valve', 'FIV', 'tester', 8, ['formation isolation valve', 'fiv', 'isolation valve', 'barrier valve', 'ball barrier valve'],
        { roles: BOTH, fields: F_VALVE.concat(['opMethod']), states: CO });

    // flow control
    _e('sleeve', 'flow', 'Sliding sleeve', 'SSD', 'sleeve', 4, ['sleeve', 'ssd', 'sliding sleeve', 'sliding side door', 'circulating sleeve'], { fields: ['profile', 'sealBore_in', 'material'], states: CO });
    _e('icv', 'flow', 'Interval control valve', 'ICV', 'icv', 20, ['interval control valve', 'icv', 'inflow control valve', 'downhole control valve', 'flow control valve'],
        { fields: F_VALVE.concat(['opMethod']), endOfLine: 'hyd', states: CO });
    _e('icd', 'flow', 'Inflow control device', 'ICD', 'icd', 40, ['inflow control device', 'icd', 'inflow device'], { roles: BOTH, fields: ['equip', 'material'] });
    _e('choke', 'flow', 'Downhole choke', 'DHC', 'choke_dh', 2, ['choke', 'downhole choke', 'bottom-hole choke', 'subsurface choke', 'bean'], { fields: ['equip', 'material'] });
    _e('circsub', 'flow', 'Circulating sub', 'CSB', 'circsub', 2, ['circulating sub', 'circulation sub', 'circ sub', 'ball-drop circulating sub', 'ported circulating sub'], { fields: F_TOOL, states: CO });
    _e('cim', 'flow', 'Chemical injection mandrel', 'CIM', 'cim', 8, ['chemical injection mandrel', 'cim', 'injection mandrel', 'chemical mandrel', 'chemical injection sub'],
        { fields: F_MAND, endOfLine: 'chem' });

    // gas lift
    _e('spm', 'gaslift', 'Side-pocket mandrel', 'SPM', 'spm', 8, ['spm', 'glm', 'side pocket mandrel', 'sidepocket mandrel', 'gl mandrel', 'gas lift mandrel', 'mandrel'],
        { fields: F_MAND, states: ['live', 'dummy'] });
    _e('convglm', 'gaslift', 'Conventional gas-lift mandrel', 'CGLM', 'glm', 6, ['conventional gas-lift mandrel', 'conventional mandrel', 'tubing-retrievable gas-lift mandrel', 'outside-mounted gas-lift valve'],
        { fields: F_MAND });

    // artificial lift
    _e('espump', 'lift', 'Electric submersible pump', 'ESP', 'esp_pump', 20, ['pump', 'esp', 'electric submersible pump', 'submersible pump', 'esp pump', 'centrifugal pump'], { fields: F_PUMP });
    _e('espintake', 'lift', 'Pump intake', 'INT', 'esp_intake', 3, ['pump intake', 'esp intake', 'intake'], { fields: ['equip'] });
    _e('espgas', 'lift', 'Gas separator', 'GSEP', 'esp_intake', 4, ['gas separator', 'esp gas separator', 'rotary gas separator', 'gas handler'], { fields: ['equip'] });
    _e('espseal', 'lift', 'Seal section', 'PROT', 'esp_seal', 8, ['seal section', 'protector', 'esp protector', 'esp seal section', 'motor protector', 'equalizer'], { fields: ['equip'] });
    _e('espmotor', 'lift', 'Submersible motor', 'MOT', 'esp_motor', 25, ['submersible motor', 'esp motor', 'pump motor', 'downhole electric motor'], { fields: ['power', 'equip'], endOfLine: 'elec' });
    _e('espsensor', 'lift', 'Pump sensor', 'SEN', 'esp_sensor', 3, ['pump sensor', 'esp sensor', 'motor sensor', 'downhole sensor'], { fields: ['equip'], end: 'bot' });
    _e('ytool', 'lift', 'Y-tool', 'YT', 'ytool', 10, ['y-tool', 'ytool', 'bypass tool', 'y-block', 'esp bypass'], { fields: F_PLAIN });
    _e('rodpump', 'lift', 'Rod pump', 'RP', 'rodpump', 20, ['rod pump', 'sucker rod pump', 'insert pump', 'tubing pump', 'beam pump', 'downhole rod pump'], { fields: F_PUMP });
    _e('rods', 'lift', 'Sucker rods', 'ROD', 'rods', null, ['rods', 'sucker rod', 'rod string', 'pony rods'], { pipe: true, role: 'tubing', fields: F_PIPE });
    _e('pcp', 'lift', 'Progressing cavity pump', 'PCP', 'pcp', 25, ['progressing cavity pump', 'progressive cavity pump', 'pcp', 'screw pump', 'cavity pump'], { fields: F_PUMP });
    _e('jetpump', 'lift', 'Jet pump', 'JP', 'jetpump', 10, ['jet pump', 'hydraulic jet pump'], { fields: F_PUMP });
    _e('plunger', 'lift', 'Plunger', 'PLU', 'plunger', 2, ['plunger', 'plunger lift', 'lift plunger', 'bumper spring'], { fields: F_PLAIN });
    _e('gasanchor', 'lift', 'Gas anchor', 'GA', 'gasanchor', 30, ['gas anchor', 'mud anchor', 'gas anchor joint', 'dip tube'], { fields: F_PLAIN, end: 'bot' });

    // monitoring
    _e('gauge', 'monitor', 'Permanent gauge mandrel', 'PDG', 'gauge', 8, ['gauge', 'permanent gauge', 'gauge mandrel', 'pdg', 'downhole gauge', 'permanent downhole gauge', 'electronic gauge mandrel'],
        { fields: ['equip', 'rating_psi'], endOfLine: 'elec' });
    _e('fogauge', 'monitor', 'Fibre optic gauge mandrel', 'FOG', 'gauge', 8, ['fibre optic gauge', 'fiber optic gauge', 'optical gauge', 'fibre gauge', 'fiber gauge'], { fields: ['equip', 'rating_psi'], endOfLine: 'fibre' });
    _e('flowmeter', 'monitor', 'Downhole flowmeter', 'FM', 'flowmeter', 6, ['flowmeter', 'flow meter', 'downhole flowmeter', 'venturi meter', 'venturi flowmeter'], { fields: ['equip', 'rating_psi'], endOfLine: 'elec' });

    // lines and cables: line kinds of M.lines (not rows; the symbol key is only a library thumbnail)
    _e('ctlline', 'lines', 'Hydraulic control line', 'HCL', 'generic', null, ['hydraulic control line', 'hydraulic line', 'hyd line'], { roles: NONE, line: 'hyd' });
    _e('cable', 'lines', 'Electric cable', 'ELC', 'generic', null, ['electric cable', 'power cable', 'esp cable', 'tec cable', 'instrument cable', 'gauge cable'], { roles: NONE, line: 'elec' });
    _e('fibreline', 'lines', 'Fibre optic line', 'FOL', 'generic', null, ['fibre optic line', 'fiber optic line', 'optical fibre', 'optical fiber', 'fibre line', 'fiber line', 'dts line'],
        { roles: NONE, line: 'fibre' });
    _e('chemline', 'lines', 'Chemical injection line', 'CIL', 'generic', null, ['chemical injection line', 'chemical line', 'injection line', 'capillary line', 'capillary string', 'cap string'],
        { roles: NONE, line: 'chem' });

    // sand control and lower completion
    _e('screen', 'sand', 'Wire-wrapped screen', 'WWS', 'screen', 40, ['screen', 'wire-wrapped screen', 'wire-wrap screen', 'sand screen', 'wrapped screen'], { roles: BOTH, fields: F_SCREEN, also: ['openhole'] });
    _e('meshscreen', 'sand', 'Premium mesh screen', 'PMS', 'screen_mesh', 40, ['mesh screen', 'premium screen', 'premium mesh screen', 'metal mesh screen'], { roles: BOTH, fields: F_SCREEN, also: ['openhole'] });
    _e('prepack', 'sand', 'Prepacked screen', 'PPS', 'screen_mesh', 40, ['prepacked screen', 'prepack screen'], { roles: BOTH, fields: F_SCREEN, also: ['openhole'] });
    _e('slotliner', 'sand', 'Slotted liner', 'SL', 'slotted', null, ['slotted liner', 'slotted pipe', 'slotted joint', 'perforated liner', 'pre-perforated liner'],
        { pipe: true, role: 'casing', table: 'liner', roles: BOTH, fields: F_PIPE.concat(['gaugeText']), also: ['openhole'] });
    _e('gppacker', 'sand', 'Gravel-pack packer', 'GPP', 'packer', 8, ['gravel-pack packer', 'gp packer', 'frac-pack packer'], { roles: BOTH, fields: F_PKR, states: SET });
    _e('sumppacker', 'sand', 'Sump packer', 'SMP', 'packer', 6, ['sump packer', 'bottom sump packer'], { roles: BOTH, fields: F_PKR, states: SET });
    _e('fracsleeve', 'sand', 'Frac sleeve', 'FRS', 'fracsleeve', 3, ['frac sleeve', 'fracturing sleeve', 'ball-drop sleeve', 'frac port', 'stimulation sleeve'], { roles: BOTH, fields: ['opMethod', 'equip'], states: CO });
    _e('toevalve', 'sand', 'Toe sleeve', 'TOE', 'toevalve', 3, ['toe sleeve', 'toe valve', 'toe initiation sleeve', 'pressure-actuated toe sleeve'], { roles: BOTH, fields: ['opMethod', 'equip'], states: CO });

    // casing and conductor
    _e('casing', 'casing', 'Casing', 'C', 'pipe', null, ['casing', 'csg', 'casing joint', 'casing string'], { pipe: true, role: 'casing', table: 'casing', roles: CAS, fields: F_PIPE });
    _e('markerjt', 'casing', 'Marker joint', 'MJ', 'pup', 10, ['marker joint', 'marker pup', 'short casing joint'], { roles: CAS, fields: ['wt_ppf', 'grade', 'conn'] });
    _e('mudline', 'casing', 'Mudline suspension hanger', 'MLH', 'hanger_tbg', 6, ['mudline suspension hanger', 'mudline hanger', 'mudline suspension'], { roles: CAS, fields: F_HANG, states: SET });

    // liner and tie-back
    _e('liner', 'liner', 'Liner', 'L', 'pipe', null, ['liner', 'lnr', 'liner joint', 'liner string', 'production liner'], { pipe: true, role: 'casing', table: 'liner', roles: CAS, fields: F_PIPE });
    _e('linerhanger', 'liner', 'Liner hanger', 'LH', 'hanger_liner', 20, ['liner hanger', 'liner hanger assembly', 'hydraulic liner hanger', 'expandable liner hanger'],
        { roles: CAS, fields: F_PKR, end: 'top', states: SET });
    _e('ltp', 'liner', 'Liner top packer', 'LTP', 'packer', 10, ['liner top packer', 'ltp', 'liner packer', 'liner top isolation packer'], { roles: CAS, fields: F_PKR, states: SET });
    _e('tbr', 'liner', 'Tie-back receptacle', 'TBR', 'pbr', 20, ['tie-back receptacle', 'tieback receptacle', 'tbr'], { roles: CAS, fields: F_SEAL });
    _e('tbstem', 'liner', 'Tie-back seal stem', 'TBS', 'seal', 15, ['tie-back seal stem', 'tieback seal stem', 'tie-back stem', 'seal stem', 'tieback stem'], { roles: CAS, fields: F_SEAL });

    // casing accessories (the shoe track is float equipment)
    _e('shoe', 'casingacc', 'Float shoe', 'FS', 'shoe', 2, ['shoe', 'fs', 'float shoe', 'casing shoe'], { roles: CAS, fields: F_PLAIN, end: 'bot', floatEq: true });
    _e('guideshoe', 'casingacc', 'Guide shoe', 'GS', 'shoe', 2, ['guide shoe', 'cementing guide shoe', 'plain shoe'], { roles: CAS, fields: F_PLAIN, end: 'bot', floatEq: true });
    _e('reamshoe', 'casingacc', 'Reamer shoe', 'RMS', 'shoe', 3, ['reamer shoe', 'reaming shoe', 'drillable reamer shoe'], { roles: CAS, fields: F_PLAIN, end: 'bot', floatEq: true });
    _e('collar', 'casingacc', 'Float collar', 'FCL', 'collar', 2, ['float collar', 'float valve collar'], { roles: CAS, fields: F_PLAIN, floatEq: true });
    _e('landcollar', 'casingacc', 'Landing collar', 'LC', 'collar', 2, ['landing collar', 'baffle collar', 'latch-down collar', 'plug landing collar'], { roles: CAS, fields: F_PLAIN, floatEq: true });
    _e('stagecollar', 'casingacc', 'Stage cementing collar', 'SCC', 'dvtool', 4, ['stage cementing collar', 'stage collar', 'stage tool', 'stage cementing tool', 'multi-stage collar'],
        { roles: CAS, fields: ['opMethod', 'material'], states: CO });
    _e('centralizer', 'casingacc', 'Centralizer', 'CEN', 'centralizer', 4, ['centralizer', 'centraliser', 'casing centralizer', 'bow-spring centralizer', 'rigid centralizer', 'tubing centralizer'],
        { roles: BOTH, fields: F_PLAIN, states: SET });
    _e('ecp', 'casingacc', 'External casing packer', 'ECP', 'packer_inf', 20, ['external casing packer', 'ecp', 'casing packer', 'annulus casing packer'], { roles: CAS, fields: F_PKR, states: SET, also: ['openhole'] });

    // cement and plugs (plugs set in a well are M.plugs; these are rows run on a string)
    _e('retainer', 'cement', 'Cement retainer', 'CR', 'retainer', 3, ['cement retainer', 'squeeze retainer', 'drillable retainer'], { fields: F_PKR, end: 'bot', states: SET });
    _e('rbp', 'cement', 'Retrievable bridge plug', 'RBP', 'bridgeplug', 6, ['retrievable bridge plug', 'rbp', 'retrievable plug'], { fields: F_PKR, end: 'bot', states: SET });
    _e('pbp', 'cement', 'Permanent bridge plug', 'PBP', 'bridgeplug', 3, ['permanent bridge plug', 'cast-iron bridge plug', 'cibp', 'drillable bridge plug', 'pbp'], { fields: F_PKR, end: 'bot', states: SET });
    _e('sqzpacker', 'cement', 'Squeeze packer', 'SQP', 'packer_ret', 6, ['squeeze packer', 'squeeze tool', 'cementing packer', 'retrievable squeeze packer'], { fields: F_PKR, states: SET });

    // open hole
    _e('ohanchor', 'openhole', 'Open-hole anchor', 'OHA', 'anchor', 4, ['open-hole anchor', 'barefoot anchor', 'open-hole hanger'], { fields: F_TOOL, states: SET });
    _e('ibp', 'openhole', 'Inflatable bridge plug', 'IBP', 'packer_inf', 10, ['inflatable bridge plug', 'ibp', 'through-tubing bridge plug'], { fields: F_PKR, states: SET });

    // well testing
    _e('tester', 'testing', 'Tester valve', 'TV', 'tester', 15, ['tester', 'tester valve', 'test valve', 'downhole tester valve', 'dst tester valve', 'ball tester valve'], { fields: F_TEST, states: CO });
    _e('circval', 'testing', 'Circulating valve', 'CIRC', 'circsub', 5, ['circulating valve', 'multi-cycle circulating valve', 'circulation valve', 'test circulating valve'], { fields: F_TEST, states: CO });
    _e('revval', 'testing', 'Reversing valve', 'REV', 'circsub', 3, ['reversing valve', 'reverse circulating valve', 'reversing sub', 'reverse circulation valve', 'pump-out reversing sub'],
        { fields: F_TEST, states: CO });
    _e('bypass', 'testing', 'Bypass valve', 'BYP', 'circsub', 5, ['bypass valve', 'packer bypass', 'equalizing valve', 'by-pass valve'], { fields: F_TEST, states: CO });
    _e('testpkr', 'testing', 'Test packer (cased hole)', 'TPK', 'packer_ret', 8, ['test packer', 'cased-hole test packer', 'retrievable test packer', 'dst packer'], { fields: F_PKR.concat(['opMethod']), states: SET });
    _e('ohtestpkr', 'testing', 'Test packer (open hole)', 'OTP', 'packer_inf', 10, ['open-hole test packer', 'inflatable test packer', 'straddle test packer'],
        { fields: F_PKR.concat(['opMethod']), states: SET, also: ['openhole'] });
    _e('safetyjt', 'testing', 'Safety joint', 'SJ', 'safetyjoint', 3, ['safety joint', 'safety jt', 'back-off safety joint'], { fields: F_TEST });
    _e('jar', 'testing', 'Hydraulic jar', 'JAR', 'jar', 15, ['jar', 'hydraulic jar', 'test jar', 'drilling jar'], { fields: F_TEST, also: ['drilling', 'fishing'] });
    _e('slipjt', 'testing', 'Slip joint', 'SLJ', 'expjoint', 20, ['slip joint', 'telescopic slip joint'], { fields: F_TEST });
    _e('carrier', 'testing', 'Gauge carrier', 'GC', 'carrier', 15, ['gauge carrier', 'bundle carrier', 'gauge bundle carrier', 'memory gauge carrier', 'dst gauge carrier'], { fields: F_TEST });
    _e('sampler', 'testing', 'Sampler carrier', 'SMC', 'carrier', 20, ['sampler', 'sampler carrier', 'sample carrier', 'downhole sampler', 'sampling carrier'], { fields: F_TEST });
    _e('rasub', 'testing', 'Radioactive marker sub', 'RA', 'marker', 2, ['radioactive marker sub', 'ra sub', 'ra marker sub', 'marker sub', 'radioactive marker'], { fields: F_PLAIN });
    _e('debris', 'testing', 'Debris sub', 'DS', 'debris', 5, ['debris sub', 'junk sub', 'debris catcher', 'debris trap'], { fields: F_PLAIN });
    _e('portedsub', 'testing', 'Ported sub', 'PS', 'perfpup', 5, ['ported sub', 'perforated sub', 'flow sub', 'production sub', 'port sub'], { fields: F_PLAIN });
    _e('anchorpipe', 'testing', 'Perforated anchor pipe', 'PAP', 'perfpup', 30, ['perforated anchor pipe', 'perforated anchor', 'anchor pipe', 'perforated tail pipe'], { fields: F_PLAIN, also: ['openhole'] });
    _e('retval', 'testing', 'Retainer valve', 'RV', 'tester', 10, ['retainer valve', 'subsea retainer valve', 'riser retainer valve'], { fields: F_TEST, states: CO });
    _e('lubval', 'testing', 'Lubricator valve', 'LV', 'lubricator', 15, ['lubricator', 'lubricator valve', 'subsea lubricator valve', 'landing string lubricator valve'], { fields: F_TEST, states: OC });
    _e('sstt', 'testing', 'Subsea test tree', 'SSTT', 'sstt', 20, ['subsea test tree', 'sstt', 'landing string test tree'], { fields: F_TEST, states: OC });
    _e('fluted', 'testing', 'Fluted hanger', 'FH', 'hanger_tbg', 5, ['fluted hanger', 'fluted landing hanger', 'subsea fluted hanger', 'landing string hanger'], { fields: F_HANG, states: SET });
    _e('rosub', 'testing', 'Surface read-out sub', 'SRO', 'latch', 5, ['surface read-out sub', 'read-out sub', 'readout sub', 'sro sub', 'read-out receptacle', 'wet-connect sub'], { fields: F_TEST });
    _e('flowhead', 'testing', 'Surface test tree (flowhead)', 'FLH', 'flowhead', null, ['flowhead', 'flow head', 'surface test tree', 'surface flowhead', 'test flowhead'], { roles: NONE, end: 'top', surface: 'flowhead' });

    // perforating (the gun string of a test string is listed under well testing too)
    _e('tcp', 'perf', 'Tubing-conveyed guns', 'TCP', 'tcpgun', 20, ['gun', 'tcp', 'tcp gun', 'tubing-conveyed guns', 'perforating guns', 'gun string'], { fields: F_GUN, also: ['testing'] });
    _e('wlguns', 'perf', 'Wireline guns', 'WLG', 'tcpgun', 15, ['wireline gun', 'casing guns', 'through-tubing guns', 'wireline perforating guns'], { fields: F_GUN });
    _e('firinghead', 'perf', 'Firing head', 'FHD', 'firinghead', 3, ['firing head', 'mechanical firing head', 'hydraulic firing head', 'pressure firing head', 'time-delay firing head', 'electronic firing head'],
        { fields: ['opMethod', 'equip'], also: ['testing'] });
    _e('gunrel', 'perf', 'Gun release', 'GR', 'latch', 3, ['gun release', 'gun release sub', 'automatic gun release', 'gun drop sub', 'gun disconnect'], { fields: ['opMethod', 'equip'], also: ['testing'] });
    _e('shock', 'perf', 'Shock absorber', 'SHK', 'shock', 6, ['shock absorber', 'perforating shock absorber', 'gun shock absorber', 'shock sub'], { fields: F_PLAIN, also: ['testing'] });
    _e('gunspacer', 'perf', 'Gun spacer', 'GSP', 'pup', 10, ['gun spacer', 'blank gun', 'gun spacer tube', 'blank carrier'], { fields: F_PLAIN });
    _e('gunhanger', 'perf', 'Gun hanger', 'GH', 'anchor', 6, ['gun hanger', 'auto-release gun hanger', 'gun anchor'], { fields: ['opMethod', 'equip'], states: SET });

    // drilling
    _e('dp', 'drilling', 'Drill pipe', 'DP', 'dp', null, ['drill pipe', 'drillpipe', 'dp', 'drill pipe joint'], { pipe: true, role: 'tubing', table: 'drillpipe', fields: F_PIPE, also: ['testing'] });
    _e('hwdp', 'drilling', 'Heavyweight drill pipe', 'HWDP', 'hwdp', null, ['heavyweight drill pipe', 'heavy-weight drill pipe', 'hwdp', 'heavyweight'], { pipe: true, role: 'tubing', fields: F_PIPE });
    _e('dc', 'drilling', 'Drill collars', 'DC', 'collars', null, ['collars', 'drill collar', 'dc', 'spiral drill collars'], { pipe: true, role: 'tubing', fields: F_PIPE, also: ['testing'] });
    _e('bit', 'drilling', 'Drill bit', 'BIT', 'bit', 1, ['bit', 'drill bit', 'rock bit', 'pdc bit', 'tricone bit', 'roller-cone bit'], { fields: F_PLAIN, end: 'bot' });
    _e('motor', 'drilling', 'Mud motor', 'MM', 'motor', 25, ['mud motor', 'downhole motor', 'positive displacement motor', 'pdm', 'drilling motor', 'steerable motor'], { fields: F_PLAIN });
    _e('mwd', 'drilling', 'Measurement-while-drilling tool', 'MWD', 'mwd', 30, ['mwd', 'mwd tool', 'measurement while drilling', 'lwd', 'lwd tool', 'logging while drilling'], { fields: F_PLAIN });
    _e('stab', 'drilling', 'Stabilizer', 'STB', 'stab', 6, ['stabilizer', 'stabiliser', 'stab', 'string stabilizer', 'near-bit stabilizer'], { fields: F_PLAIN });
    _e('reamer', 'drilling', 'Underreamer', 'UR', 'reamer', 10, ['underreamer', 'under-reamer', 'reamer', 'hole opener', 'expandable reamer'], { fields: F_PLAIN, states: OC });
    _e('floatsub', 'drilling', 'Float sub', 'FLS', 'checkv', 3, ['float sub', 'drill pipe float', 'drill string float', 'float valve sub'], { fields: F_PLAIN });
    _e('whipstock', 'drilling', 'Whipstock', 'WS', 'whipstock', 15, ['whipstock', 'whip stock', 'sidetrack whipstock', 'casing whipstock'], { fields: F_PLAIN, end: 'bot', states: SET });
    _e('bop', 'drilling', 'Blowout preventer stack', 'BOP', 'bop', null, ['bop', 'bop stack', 'blowout preventer', 'blowout preventer stack', 'blow-out preventer'], { roles: NONE, surface: 'bop' });

    // intervention
    _e('ct', 'intervention', 'Coiled tubing', 'CT', 'ct', null, ['coiled tubing', 'coil tubing', 'ct', 'coil', 'coiled tubing string'], { pipe: true, role: 'tubing', fields: ['wt_ppf', 'grade', 'conn'] });
    _e('nozzle', 'intervention', 'Jetting nozzle', 'NZ', 'nozzle', 1, ['nozzle', 'jetting nozzle', 'jet nozzle', 'wash nozzle', 'wash tool'], { fields: F_PLAIN, end: 'bot' });
    _e('ropesocket', 'intervention', 'Rope socket', 'RS', 'ropesocket', 1, ['rope socket', 'wireline rope socket', 'cable head'], { fields: F_PLAIN, end: 'top' });
    _e('stem', 'intervention', 'Tool string stem', 'STEM', 'stem', 5, ['stem', 'weight bar', 'sinker bar', 'wireline stem'], { fields: F_PLAIN });
    _e('wljars', 'intervention', 'Wireline jars', 'WLJ', 'jar', 5, ['wireline jar', 'mechanical jars', 'link jars', 'tubular jars'], { fields: F_PLAIN });
    _e('ccl', 'intervention', 'Casing collar locator', 'CCL', 'marker', 2, ['casing collar locator', 'ccl', 'collar locator', 'depth locator'], { fields: F_PLAIN });
    _e('patch', 'intervention', 'Casing patch', 'PCH', 'patch', 20, ['patch', 'casing patch', 'tubing patch', 'expandable patch', 'straddle patch'], { roles: BOTH, fields: F_SEAL });
    _e('impblock', 'intervention', 'Impression block', 'LIB', 'mill', 1, ['impression block', 'lead impression block', 'lib', 'lead block'], { fields: F_PLAIN, end: 'bot' });
    _e('gaugecut', 'intervention', 'Gauge cutter', 'GCT', 'stab', 1, ['gauge cutter', 'gauge ring', 'paraffin cutter'], { fields: F_PLAIN });

    // fishing
    _e('overshot', 'fishing', 'Overshot', 'OS', 'overshot', 4, ['overshot', 'releasing overshot', 'fishing overshot', 'circulating overshot'], { fields: F_PLAIN, end: 'bot' });
    _e('spear', 'fishing', 'Spear', 'SPR', 'spear', 5, ['spear', 'releasing spear', 'fishing spear', 'internal spear'], { fields: F_PLAIN, end: 'bot' });
    _e('junkbasket', 'fishing', 'Junk basket', 'JB', 'junkbasket', 4, ['junk basket', 'reverse circulating junk basket', 'junk catcher', 'boot basket'], { fields: F_PLAIN, end: 'bot' });
    _e('magnet', 'fishing', 'Fishing magnet', 'MAG', 'magnet', 3, ['magnet', 'fishing magnet', 'junk magnet'], { fields: F_PLAIN, end: 'bot' });
    _e('mill', 'fishing', 'Junk mill', 'MIL', 'mill', 2, ['mill', 'junk mill', 'flat-bottom mill', 'taper mill', 'milling tool', 'section mill'], { fields: F_PLAIN, end: 'bot' });
    _e('fish', 'fishing', 'Lost tool (fish)', 'FSH', 'fish', 10, ['lost tool', 'lost equipment', 'junk in hole', 'fish in hole'], { roles: BOTH, fields: ['equip'], end: 'bot' });
    _e('washpipe', 'fishing', 'Washover pipe', 'WP', 'washpipe', 30, ['washover pipe', 'washpipe', 'washover shoe', 'rotary shoe'], { fields: F_PLAIN, end: 'bot' });
    _e('bumper', 'fishing', 'Bumper sub', 'BS', 'expjoint', 6, ['bumper sub', 'bumper jar', 'fishing bumper sub'], { fields: F_PLAIN });

    // running tools
    _e('settool', 'running', 'Setting tool', 'ST', 'latch', 6, ['setting tool', 'packer setting tool', 'hydraulic setting tool', 'wireline setting tool'], { fields: ['opMethod', 'equip'], also: ['intervention'] });
    _e('linerrt', 'running', 'Liner running tool', 'LRT', 'latch', 10, ['liner running tool', 'liner setting tool'], { fields: ['opMethod', 'equip'] });
    _e('pulltool', 'running', 'Pulling tool', 'PT', 'overshot', 2, ['pulling tool', 'wireline pulling tool', 'fishing neck pulling tool'], { fields: ['equip'], end: 'bot' });
    _e('runtool', 'running', 'Running tool', 'RT', 'latch', 2, ['running tool', 'wireline running tool', 'lock running tool'], { fields: ['equip'] });
    _e('kickover', 'running', 'Kickover tool', 'KOT', 'latch', 6, ['kickover tool', 'kick-over tool', 'positioning kickover tool'], { fields: ['equip'] });
    _e('shifttool', 'running', 'Shifting tool', 'SFT', 'latch', 2, ['shifting tool', 'sleeve shifting tool', 'positioning tool'], { fields: ['equip'] });
    _e('landjt', 'running', 'Landing joint', 'LJ', 'pup', 30, ['landing joint', 'landing jt', 'landing string joint'], { fields: ['wt_ppf', 'grade', 'conn'] });

    // ── names: find / search ───────────────────────────────────────────────────────────────────────────────
    function _norm(s) {
        return String(s == null ? '' : s).toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[-_\/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function _keys() { return ORDER.filter(function (k) { return _own(ENTRIES, k); }).concat(Object.keys(ENTRIES).filter(function (k) { return ORDER.indexOf(k) === -1; })); }
    var _idx = null, _idxN = -1;
    function _index() {
        var n = Object.keys(ENTRIES).length;
        if (_idx && _idxN === n) return _idx;
        _idx = []; _idxN = n;
        _keys().forEach(function (k) {
            var e = ENTRIES[k], seen = {};
            [e.name].concat(e.syn || []).forEach(function (t) {
                var m = _norm(t);
                if (!m || seen[m]) return;
                seen[m] = 1;
                _idx.push({ key: k, n: m, s: m.replace(/ /g, ''), words: m.split(' ') });
            });
        });
        return _idx;
    }
    // edit distance ≤ 1 (one substitution, insertion or deletion)
    function _near1(a, b) {
        var la = a.length, lb = b.length;
        if (a === b) return true;
        if (Math.abs(la - lb) > 1) return false;
        var i = 0, j = 0, edits = 0;
        while (i < la && j < lb) {
            if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
            if (++edits > 1) return false;
            if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
        }
        return edits + (la - i) + (lb - j) <= 1;
    }
    // Size words: a marked size (a fraction, an inch mark, or in / inch / mm after the number) is taken out of a name and returned as
    // inches. o.bare: a bare number equal to a listed pipe OD counts too (the library search; never in find, where "packer 9.625" is a
    // size without its mark and the command box says so).
    var SIZE_TOKEN = /(^|[\s(])((?:\d+\s*[-\s]\s*)?\d+\s*\/\s*\d+\s*(?:"|\u2033|\u201d|in\b|inch(?:es)?\b)?|\d+(?:[.,]\d+)?\s*(?:"|\u2033|\u201d|in\b|inch(?:es)?\b|mm\b))(?=$|[\s),;])/i;
    function _parseSize(t) {
        var F = G.WTS_schem_fmt;
        if (F && typeof F.parseSize === 'function') { try { var p = F.parseSize(t); if (p && _fin(p.in)) return p.in; } catch (e) { /* the fallback below */ } }
        var s = String(t).replace(/["\u2033\u201d]|inch(?:es)?|in\b/gi, '').trim(), m;
        if ((m = /^(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/.exec(s))) return +m[3] > 0 ? +m[1] + (+m[2]) / (+m[3]) : null;
        if ((m = /^(\d+)\s*\/\s*(\d+)$/.exec(s))) return +m[2] > 0 ? (+m[1]) / (+m[2]) : null;
        if ((m = /^(\d+(?:\.\d+)?)\s*mm$/i.exec(s))) return +m[1] / 25.4;
        if ((m = /^(\d+(?:\.\d+)?)$/.exec(s))) return +m[1];
        return null;
    }
    var _listedOds = null;
    function _listed(v) {
        if (!_listedOds) {
            var T = G.WTS_tubulars;
            if (!T || typeof T.all !== 'function') return false;
            _listedOds = []; T.all().forEach(function (r) { if (_listedOds.indexOf(r.od) === -1) _listedOds.push(r.od); });
        }
        for (var i = 0; i < _listedOds.length; i++) if (Math.abs(_listedOds[i] - v) <= 0.002) return true;
        return false;
    }
    function _takeSize(text, bare) {
        var t = String(text == null ? '' : text), size = null, m, guard = 0;
        while ((m = SIZE_TOKEN.exec(t)) && guard++ < 6) {
            var v = _parseSize(m[2]);
            if (v === null || !(v > 0)) break;
            if (size === null) size = v;
            t = t.slice(0, m.index) + m[1] + ' ' + t.slice(m.index + m[0].length);
        }
        if (bare) {
            t = t.replace(/(^|\s)(\d+(?:\.\d+)?)(?=\s|$)/g, function (all, pre, num) {
                var v = +num;
                if (_fin(v) && _listed(v)) { if (size === null) size = v; return pre + ' '; }
                return all;
            });
        }
        return { text: t.replace(/\s+/g, ' ').trim(), size_in: size };
    }
    // a plural word as its singular (null when the word is not a plural this rule knows): the catalogue lists no plurals, the
    // matcher folds them. Words under four letters and words ending ss / us / is are left alone (gas, plus, chassis).
    function _sing(w) {
        if (typeof w !== 'string' || w.length < 4 || !/s$/.test(w) || /(?:ss|us|is)$/.test(w)) return null;
        if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
        if (/(?:ches|shes|xes|zes|sses)$/.test(w)) return w.slice(0, -2);
        return w.slice(0, -1);
    }
    // the text with its last word as a singular (the head noun of a name is its last word), or null
    function _fold(q) { var ws = q.split(' '), last = _sing(ws[ws.length - 1]); return last ? ws.slice(0, -1).concat([last]).join(' ') : null; }
    function find(text) {
        var cut = _takeSize(text, false), q = _norm(cut.text), qs = q.replace(/ /g, ''), idx = _index(), best = {}, how = null;
        if (!q) return [];
        function put(k, score) { if (!(k in best) || score > best[k]) best[k] = score; }
        idx.forEach(function (e) { if (e.n === q || e.s === qs) put(e.key, 1); });
        // a plural of a name or synonym is that name: "drill collars", "jars", "packers"
        var q1 = Object.keys(best).length ? null : _fold(q);
        if (q1) { var qs1 = q1.replace(/ /g, ''); idx.forEach(function (e) { if (e.n === q1 || e.s === qs1) put(e.key, 1); }); }
        if (Object.keys(best).length) how = 'exact';
        if (!how && q.length >= 2) {
            var oneWord = q.indexOf(' ') === -1;
            idx.forEach(function (e) {
                if (e.n.indexOf(q) === 0) put(e.key, q.length / e.n.length);
                else if (e.s.indexOf(qs) === 0) put(e.key, qs.length / e.s.length);
                else if (oneWord) e.words.forEach(function (w) { if (w.indexOf(q) === 0) put(e.key, 0.9 * q.length / e.n.length); });
            });
            if (Object.keys(best).length) how = 'prefix';
        }
        // a bare number (a count or an unmarked size) is not a typo: such text has no fuzzy match (the number is the command's to read)
        if (!how && qs.length >= 5 && !/(?:^| )[\d.,]+(?: |$)/.test(q)) {
            idx.forEach(function (e) { if (_near1(q, e.n) || _near1(qs, e.s)) put(e.key, 0.5); });
            if (Object.keys(best).length) how = 'fuzzy';
        }
        if (!how) return [];
        var order = _keys();
        return Object.keys(best).map(function (k) { var r = { key: k, score: best[k], how: how }; if (cut.size_in !== null) r.size_in = cut.size_in; return r; })
            .sort(function (a, b) { return (b.score - a.score) || (order.indexOf(a.key) - order.indexOf(b.key)); });
    }
    function entry(key) { return (typeof key === 'string' && _own(ENTRIES, key)) ? ENTRIES[key] : null; }
    function byCat(cat) {
        var all = _keys().map(function (k) { return ENTRIES[k]; });
        return all.filter(function (e) { return e.cat === cat; }).concat(all.filter(function (e) { return e.cat !== cat && Array.isArray(e.also) && e.also.indexOf(cat) !== -1; }));
    }
    function _catName(key) { for (var i = 0; i < CATS.length; i++) if (CATS[i].key === key) return CATS[i].name; return ''; }
    // the library search: every word typed starts a word of the name, a synonym, the category or the abbreviation. Rank: the text is the
    // name, a synonym or the abbreviation; the name starts with the text; every word in the name; in a synonym or the abbreviation; the
    // category only; then catalogue order.
    function _words(t) { return _norm(t).split(' ').filter(Boolean); }
    function _starts(words, w, fuzzy) {
        var w1 = _sing(w);
        for (var i = 0; i < words.length; i++) {
            if (words[i].indexOf(w) === 0 || (w1 && words[i].indexOf(w1) === 0)) return true;
            if (fuzzy && w.length >= 5 && _near1(w, words[i])) return true;
        }
        return false;
    }
    function search(text, o) {
        o = o || {};
        var cut = _takeSize(text, true), q = _norm(cut.text), q1 = q ? _fold(q) : null, qw = q ? q.split(' ') : [], all = _keys().map(function (k) { return ENTRIES[k]; }), how = 'words';
        function done(list) { return o.detail ? { list: list, size_in: cut.size_in, how: list.length ? how : 'none' } : list; }
        if (!qw.length) { how = 'all'; return done(all); }
        function rank(e, fuzzy) {
            var nameW = _words(e.name), synW = [], catW = _words(_catName(e.cat)).concat((e.also || []).reduce(function (a, c) { return a.concat(_words(_catName(c))); }, []));
            (e.syn || []).forEach(function (s) { synW = synW.concat(_words(s)); });
            synW = synW.concat(_words(e.abbr || ''));
            if (!qw.every(function (w) { return _starts(nameW, w, fuzzy) || _starts(synW, w, fuzzy) || _starts(catW, w, fuzzy); })) return -1;
            if (!fuzzy && [e.name, e.abbr || ''].concat(e.syn || []).some(function (t) { var n = _norm(t); return n === q || n === q1; })) return 0;
            if (!fuzzy && _norm(e.name).indexOf(q) === 0) return 1;
            if (qw.every(function (w) { return _starts(nameW, w, fuzzy); })) return 2;
            if (qw.every(function (w) { return _starts(nameW, w, fuzzy) || _starts(synW, w, fuzzy); })) return 3;
            return 4;
        }
        function run(fuzzy) {
            var hit = [];
            all.forEach(function (e, i) { var r = rank(e, fuzzy); if (r >= 0) hit.push([r, i, e]); });
            return hit.sort(function (a, b) { return (a[0] - b[0]) || (a[1] - b[1]); }).map(function (h) { return h[2]; });
        }
        var list = run(false);
        if (!list.length && qw.some(function (w) { return w.length >= 5; })) { list = run(true); how = 'fuzzy'; }
        return done(list);
    }

    // ── pipe sizes: WTS_tubulars only ──────────────────────────────────────────────────────────────────────
    var TYPES = { tubing: 1, casing: 1, liner: 1, drillpipe: 1 };
    function _rows(type) {
        var T = G.WTS_tubulars, t = type == null ? 'tubing' : String(type);
        if (!T || typeof T.list !== 'function' || !_own(TYPES, t)) return null;
        return T.list(t);
    }
    // 6.6: 4-1/2" tubing of 12.6 lb/ft (premium connections) has the wall and the bore of the listed 12.75 lb/ft: taken as that pipe, with `like` = the listed weight, so that the reader says it
    var LIKE = [['tubing', 4.5, 12.6, 12.75]];
    function _likeSpec(same, wt, type) {
        var k = LIKE.filter(function (x) { return x[0] === (type == null ? 'tubing' : String(type)) && Math.abs(x[1] - same[0].od) <= 0.002 && Math.abs(x[2] - wt) <= 0.02; })[0], r = k && same.filter(function (q) { return Math.abs(q.wt - k[3]) < 1e-9; })[0];
        return r ? { od_in: r.od, id_in: r.id, wt_ppf: wt, drift_in: _fin(r.drift) ? r.drift : null, key: r.key, like: r.wt } : null;
    }
    function likeText(ps, F) {
        if (!ps || !_fin(ps.like)) return ''; var u = F.lab('linearMass', 'lb/ft'), n = function (v) { return F.fmt(F.dv(v, 'linearMass'), 0, 2) + ' ' + u; };
        return n(ps.wt_ppf) + ' ' + F.sizeName(ps.od_in) + ' tubing is taken with the bore of the listed ' + n(ps.like) + ' pipe, ID ' + F.dia(ps.id_in) + ' (assumed): if yours has another wall, enter its inside diameter.';
    }
    function pipeSpec(od_in, wt_ppf, type) {
        var rows = _rows(type);
        if (!rows || !_fin(od_in)) return null;
        var same = rows.filter(function (r) { return Math.abs(r.od - od_in) <= 0.002; });
        if (!same.length) return null;
        var row = null;
        if (_fin(wt_ppf)) {
            same.forEach(function (r) { if (!row || Math.abs(r.wt - wt_ppf) < Math.abs(row.wt - wt_ppf)) row = r; });
            if (Math.abs(row.wt - wt_ppf) > 0.06) return _likeSpec(same, wt_ppf, type);
        } else if (same.length === 1) row = same[0];
        if (!row) return { od_in: same[0].od, id_in: null, wt_ppf: null, drift_in: null, key: null };
        return { od_in: row.od, id_in: row.id, wt_ppf: row.wt, drift_in: _fin(row.drift) ? row.drift : null, key: row.key };
    }
    function _sizeName(od) {
        var F = G.WTS_schem_fmt;
        return (F && typeof F.sizeName === 'function') ? F.sizeName(od) : String(od) + '"';
    }
    function sizes(type) {
        var rows = _rows(type), out = [];
        if (!rows) return out;
        rows.forEach(function (r) {
            var last = out.length ? out[out.length - 1] : null;
            if (last && Math.abs(last.od_in - r.od) <= 0.002) last.weights.push(r.wt);
            else out.push({ od_in: r.od, name: _sizeName(r.od), weights: [r.wt] });
        });
        return out;
    }

    // ── display text (the shared helpers when loaded) ──────────────────────────────────────────────────────
    function _F() { var f = G.WTS_schem_fmt; return (f && typeof f.depth === 'function') ? f : null; }
    function _r(v, d) { var k = Math.pow(10, d); return String(Math.round(v * k) / k); }
    function _dep(v) { var f = _F(); return f ? f.depth(v) : _r(v, 2) + ' ft'; }
    function _len(v) { var f = _F(); return (f && typeof f.len === 'function') ? f.len(v) : _r(v, 2) + ' ft'; }
    function _dia(v) { var f = _F(); return (f && typeof f.dia === 'function') ? f.dia(v) : _r(v, 3) + ' in'; }
    function _metric(o) { if (o && typeof o.metric === 'boolean') return o.metric; var f = _F(); try { return !!(f && typeof f.metric === 'function' && f.metric()); } catch (e) { return false; } }
    function _u(o) { var m = _metric(o); return function (ft, mm) { return m ? mm / FT : ft; }; }

    // ── casing layouts: functions of a few depths ──────────────────────────────────────────────────────────
    // a casing string spec; grades are keys of WTS_wp_integrity.GRADES; od / wt / type are looked up in WTS_tubulars by the engine
    function _cs(kind, name, type, od, wt, grade, hole, top, shoe, toc, more) {
        var o = { kind: kind, name: name, type: type, pipe: type, od_in: od, wt_ppf: wt, id_in: null, drift_in: null, grade: grade, jt_ft: null,
                  top_ft: top, shoe_ft: shoe, hole_in: hole, toc_ft: toc, float: false };
        if (more) Object.keys(more).forEach(function (f) { o[f] = more[f]; });
        return o;
    }
    function _in(k, label, ft, m) { return { k: k, label: label, ft: ft, m: m }; }
    var LAYOUT_DEFS = [
        ['land3', 'Land well, three strings', 'Conductor, surface casing and production casing to total depth',
            [_in('cond', 'Conductor shoe', 80, 25), _in('surf', 'Surface casing shoe', 1500, 450), _in('prod', 'Production casing shoe', 7500, 2300)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 13.375, 48, 'H40', 17.5, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 9.625, 36, 'J55', 12.25, 0, d.surf, 0),
                _cs('production', 'Production casing', 'casing', 7, 26, 'L80', 8.5, 0, d.prod, d.surf - u(500, 150), { float: true })], openHole: null }; },
            [['cond', 'surf'], ['surf', 'prod']]],
        ['land4', 'Land well with a liner', 'Conductor, surface and production casing, and a liner below the production shoe',
            [_in('cond', 'Conductor shoe', 320, 100), _in('surf', 'Surface casing shoe', 2000, 600), _in('prod', 'Production casing shoe', 8000, 2450),
             _in('ltop', 'Liner top', 7700, 2350), _in('lshoe', 'Liner shoe', 10200, 3100)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 20, 94, 'K55', 26, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 13.375, 68, 'K55', 17.5, 0, d.surf, 0),
                _cs('production', 'Production casing', 'casing', 9.625, 47, 'L80', 12.25, 0, d.prod, d.prod - u(2500, 750)),
                _cs('liner', 'Liner', 'liner', 7, 29, 'L80', 8.5, d.ltop, d.lshoe, d.ltop, { float: true })], openHole: null }; },
            [['cond', 'surf'], ['surf', 'prod'], ['ltop', 'prod'], ['prod', 'lshoe']]],
        ['slim', 'Slim land well', 'Small conductor, surface casing and a 5-1/2" production string to total depth',
            [_in('cond', 'Conductor shoe', 60, 20), _in('surf', 'Surface casing shoe', 1000, 300), _in('prod', 'Production casing shoe', 9000, 2750)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 13.375, 48, 'H40', 17.5, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 8.625, 24, 'J55', 12.25, 0, d.surf, 0),
                _cs('production', 'Production casing', 'casing', 5.5, 17, 'L80', 7.875, 0, d.prod, d.surf - u(500, 150), { float: true })], openHole: null }; },
            [['cond', 'surf'], ['surf', 'prod']]],
        ['off5', 'Offshore platform well', 'A 30" conductor (size only), four casing strings and a production liner',
            [_in('cond', 'Conductor shoe', 600, 180), _in('surf', 'Surface casing shoe', 1800, 550), _in('int', 'Intermediate casing shoe', 6000, 1800),
             _in('prod', 'Production casing shoe', 11000, 3350), _in('ltop', 'Liner top', 10700, 3250), _in('lshoe', 'Liner shoe', 13000, 3950)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 30, null, '', 36, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 20, 133, 'K55', 26, 0, d.surf, 0),
                _cs('intermediate', 'Intermediate casing', 'casing', 13.375, 68, 'N80', 17.5, 0, d.int, d.surf - u(500, 150)),
                _cs('production', 'Production casing', 'casing', 9.625, 47, 'P110', 12.25, 0, d.prod, d.int - u(500, 150)),
                _cs('liner', 'Liner', 'liner', 7, 32, 'P110', 8.5, d.ltop, d.lshoe, d.ltop, { float: true })], openHole: null }; },
            [['cond', 'surf'], ['surf', 'int'], ['int', 'prod'], ['ltop', 'prod'], ['prod', 'lshoe']]],
        ['deep', 'Deep well with two liners', 'Casing to the intermediate shoe, a drilling liner and a production liner',
            [_in('cond', 'Conductor shoe', 300, 90), _in('surf', 'Surface casing shoe', 3000, 900), _in('int', 'Intermediate casing shoe', 10500, 3200),
             _in('l1top', 'Drilling liner top', 10200, 3100), _in('l1shoe', 'Drilling liner shoe', 13500, 4100), _in('l2top', 'Production liner top', 13200, 4000),
             _in('l2shoe', 'Production liner shoe', 15000, 4600)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 20, 94, 'K55', 26, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 13.375, 68, 'L80', 17.5, 0, d.surf, 0),
                _cs('intermediate', 'Intermediate casing', 'casing', 9.625, 47, 'P110', 12.25, 0, d.int, d.surf - u(500, 150)),
                _cs('liner', 'Drilling liner', 'liner', 7, 29, 'P110', 8.5, d.l1top, d.l1shoe, d.l1top),
                _cs('liner', 'Production liner', 'liner', 4.5, 15.1, 'P110', 6, d.l2top, d.l2shoe, d.l2top, { float: true })], openHole: null }; },
            [['cond', 'surf'], ['surf', 'int'], ['l1top', 'int'], ['int', 'l1shoe'], ['l2top', 'l1shoe'], ['l1shoe', 'l2shoe']]],
        ['tieback', 'Liner with a tie-back', 'A production liner tied back to surface with a string of the same size',
            [_in('cond', 'Conductor shoe', 150, 50), _in('surf', 'Surface casing shoe', 2500, 750), _in('int', 'Intermediate casing shoe', 9000, 2750),
             _in('ltop', 'Liner top', 8700, 2650), _in('lshoe', 'Liner shoe', 11500, 3500)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 20, 94, 'K55', 26, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 13.375, 54.5, 'J55', 17.5, 0, d.surf, 0),
                _cs('intermediate', 'Intermediate casing', 'casing', 9.625, 47, 'L80', 12.25, 0, d.int, d.surf - u(500, 150)),
                _cs('liner', 'Liner', 'liner', 7, 29, 'L80', 8.5, d.ltop, d.lshoe, d.ltop, { float: true }),
                _cs('tieback', 'Tie-back', 'casing', 7, 29, 'L80', null, 0, d.ltop, null)], openHole: null }; },
            [['cond', 'surf'], ['surf', 'int'], ['ltop', 'int'], ['int', 'lshoe']]],
        ['barefoot', 'Open-hole completion', 'Production casing set above the reservoir and an open hole to total depth',
            [_in('cond', 'Conductor shoe', 100, 30), _in('surf', 'Surface casing shoe', 1500, 450), _in('prod', 'Production casing shoe', 7800, 2400), _in('td', 'Total depth', 8500, 2600)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 20, 94, 'K55', 26, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 13.375, 54.5, 'J55', 17.5, 0, d.surf, 0),
                _cs('production', 'Production casing', 'casing', 9.625, 40, 'L80', 12.25, 0, d.prod, d.surf - u(500, 150))], openHole: { dia_in: 8.5, td_ft: d.td } }; },
            [['cond', 'surf'], ['surf', 'prod'], ['prod', 'td']]],
        ['slotted', 'Slotted liner in open hole', 'Production casing above the reservoir and a slotted liner hung below it in open hole',
            [_in('cond', 'Conductor shoe', 100, 30), _in('surf', 'Surface casing shoe', 1200, 350), _in('prod', 'Production casing shoe', 5000, 1500),
             _in('stop', 'Slotted liner top', 4900, 1480), _in('td', 'Total depth', 6000, 1800)],
            function (d, u) { return { strings: [
                _cs('conductor', 'Conductor', 'casing', 13.375, 48, 'H40', 17.5, 0, d.cond, 0),
                _cs('surface', 'Surface casing', 'casing', 9.625, 36, 'J55', 12.25, 0, d.surf, 0),
                _cs('production', 'Production casing', 'casing', 7, 26, 'L80', 8.5, 0, d.prod, d.surf - u(500, 150)),
                _cs('slotted', 'Slotted liner', 'liner', 4.5, 11.6, 'L80', 6, d.stop, d.td, null, { pipe: 'slotliner' })], openHole: { dia_in: 6, td_ft: d.td } }; },
            [['cond', 'surf'], ['surf', 'prod'], ['stop', 'prod'], ['prod', 'td']]]
    ];
    function _layout(def) {
        var key = def[0], inputs = def[3], make = def[4], order = def[5];
        function build(o) {
            o = o || {};
            var u = _u(o), d = {}, bad = null;
            inputs.forEach(function (p) {
                var v = o[p.k + '_ft'];
                if (v == null) v = _metric(o) ? p.m / FT : p.ft;
                if (!(_fin(v) && v > 0) && !bad) bad = _err('BAD_DEPTH', p.label + ' must be a depth below the datum.');
                d[p.k] = v;
            });
            if (bad) return { ok: false, error: bad };
            for (var i = 0; i < order.length; i++) {
                var a = order[i][0], b = order[i][1];
                if (!(d[a] < d[b] - EPS)) return { ok: false, error: _err('BAD_ORDER', _labelOf(inputs, a) + ' (' + _dep(d[a]) + ') must be above ' + _labelOf(inputs, b).toLowerCase() + ' (' + _dep(d[b]) + ').') };
            }
            var r = make(d, u), jt = _metric(o) ? 12 / FT : 40;
            r.strings.forEach(function (s) {
                s.jt_ft = jt;
                if (s.toc_ft !== null && s.toc_ft < 0) s.toc_ft = 0;
                var p = pipeSpec(s.od_in, s.wt_ppf, s.type);
                if (p && p.id_in !== null) { s.id_in = p.id_in; s.drift_in = p.drift_in; }
            });
            var notes = ['Depths, cement tops and hole sizes are example input: change them to the well.'];
            if (r.strings.some(function (s) { return s.od_in > 20; })) notes.push('A conductor larger than 20" is not in the pipe table: it carries its size, with a blank bore and weight.');
            return { ok: true, strings: r.strings, openHole: r.openHole, notes: notes };
        }
        // strings / openHole: the imperial default, built when read (the pipe table is read at call time, never at load)
        var lay = _kn(key, def[1], { desc: def[2], inputs: inputs.map(function (p) { return { k: p.k + '_ft', label: p.label, ft: p.ft, m: p.m }; }), build: build });
        Object.defineProperty(lay, 'strings', { enumerable: true, get: function () { return build({ metric: false }).strings; } });
        Object.defineProperty(lay, 'openHole', { enumerable: true, get: function () { return build({ metric: false }).openHole; } });
        return lay;
    }
    function _labelOf(inputs, k) { for (var i = 0; i < inputs.length; i++) if (inputs[i].k === k) return inputs[i].label; return k; }
    var LAYOUTS = {};
    LAYOUT_DEFS.forEach(function (def) { LAYOUTS[def[0]] = _layout(def); });

    // ── string templates: the rows of a whole string, fitted to its bottom ────────────────────────────────
    // parts, top to bottom: _T(key, more) a tool (its placeholder length); _P(spec) a run of pipe: {to:[ft, m]} down to that depth below
    // the string top (the next row starts there), {jts:n} n joints, {len:[ft, m]} a fixed length, {rest:w} a share w of what is left.
    // Only the parts before the first rest part may use `to`. A pipe part may name its own kind (drill collars under drill pipe).
    function _T(k, x) { return { t: 'T', key: k, x: x || {} }; }
    function _P(spec) { return { t: 'P', spec: spec }; }
    var JT_FT = 31, JT_M = 9.5;
    function _string(M, sid) { var a = (M && Array.isArray(M.strings)) ? M.strings : []; for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === sid) return a[i]; return null; }
    function _bottom(s) { var d = s.top_ft; (s.rows || []).forEach(function (r) { d += r.len_ft; }); return d; }
    function _pipeOf(s, kind) {
        var e = s && s.pipe ? entry(s.pipe.kind) : null;
        if (e && e.pipe) return s.pipe;
        return { kind: kind, od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
    }
    function _pipeRow(p, len, jtFallback) {
        var e = entry(p.kind), r = { kind: p.kind, name: e ? e.name : p.kind, len_ft: len };
        ['od_in', 'id_in', 'wt_ppf'].forEach(function (k) { if (_fin(p[k])) r[k] = p[k]; });
        ['grade', 'conn'].forEach(function (k) { if (p[k]) r[k] = p[k]; });
        var jt = _fin(p.jt_ft) ? p.jt_ft : jtFallback;
        if (_fin(jt) && jt > 0) { r.jt_ft = jt; r.count = Math.max(1, Math.round(len / jt)); }
        return r;
    }
    function _toolRow(k, x) {
        var e = entry(k), r = { kind: k, name: (x && x.name) || (e ? e.name : k), len_ft: (x && _fin(x.len_ft)) ? x.len_ft : (e && _fin(e.len_ft) ? e.len_ft : 1) };
        if (!(x && _fin(x.len_ft))) r.lenNom = true;
        ['state', 'note', 'pen', 'label'].forEach(function (f) { if (x && x[f] != null && x[f] !== '') r[f] = x[f]; });
        var opts = {};
        if (e && _isObj(e.opts)) Object.keys(e.opts).forEach(function (f) { opts[f] = e.opts[f]; });
        if (x && _isObj(x.opts)) Object.keys(x.opts).forEach(function (f) { opts[f] = x.opts[f]; });
        if (Object.keys(opts).length) r.opts = opts;
        return r;
    }
    // the layout of the parts between top and bot; c = {metric, jt (ft), pipe}
    function _fit(parts, top, bot, c) {
        var u = c.metric ? function (a) { return a[1] / FT; } : function (a) { return a[0]; };
        var first = -1, last = -1, i;
        for (i = 0; i < parts.length; i++) if (parts[i].t === 'P' && parts[i].spec.rest) { if (first < 0) first = i; last = i; }
        if (first < 0) return { ok: false, error: _err('BAD_KIND', 'The template has no run of pipe to fit.') };
        // a fixed run of n joints: the string's joint length (else the example joint), or the example joint for a run of its own kind
        function plen(sp) { if (sp.len) return u(sp.len); if (sp.jts) return sp.jts * (sp.kind ? c.jtFb : c.jt); return 0; }
        var lens = [], cur = top, fixed = 0, restW = 0, needAt = null;
        for (i = 0; i < parts.length; i++) {
            var p = parts[i], L = 0;
            if (p.t === 'T') L = _toolRow(p.key, p.x).len_ft;
            else if (p.spec.rest) { restW += p.spec.rest; L = null; }
            else if (p.spec.to) {
                if (i > first) return { ok: false, error: _err('BAD_KIND', 'A depth anchor stands below a stretched run.') };
                var at = top + (typeof p.spec.to === 'function' ? p.spec.to(c) : u(p.spec.to));
                L = at - cur;
                if (!(L > 1 - EPS) && needAt === null) needAt = at;
                if (!(L > 1 - EPS)) L = 1;
            } else L = plen(p.spec);
            lens.push(L);
            if (L !== null) { fixed += L; if (i < first) cur += L; }
        }
        var room = (bot - top) - fixed, minRest = parts.filter(function (p) { return p.t === 'P' && p.spec.rest; }).length;
        if (needAt !== null) return { ok: false, needed_ft: fixed + minRest, error: _err('TOO_SHORT', 'The tools above ' + _dep(needAt) + ' do not fit between the string top and that depth.') };
        if (room < minRest - EPS) {
            return { ok: false, needed_ft: fixed + minRest, error: _err('TOO_SHORT', 'The template needs a string of at least ' + _len(fixed + minRest) + ' from its top; this one is ' + _len(bot - top) + ' long.') };
        }
        for (i = 0; i < parts.length; i++) if (lens[i] === null) lens[i] = room * parts[i].spec.rest / restW;
        return { ok: true, lens: lens };
    }
    function _planTemplate(tpl, M, sid, o) {
        o = o || {};
        var s = sid ? _string(M, sid) : null, metric = _metric(o), u = metric ? function (a) { return a[1] / FT; } : function (a) { return a[0]; };
        if (sid && !s) return { ok: false, error: _err('NO_STRING', 'There is no string "' + String(sid).slice(0, 20) + '".') };
        var pipe = _pipeOf(s, tpl.pipe), top = s ? s.top_ft : (_fin(o.top_ft) ? o.top_ft : 0);
        var c = { metric: metric, u: u, M: M, s: s, o: o, jtFb: metric ? JT_M / FT : JT_FT };
        c.jt = _fin(pipe.jt_ft) ? pipe.jt_ft : c.jtFb;
        var parts = tpl.parts(c), notes = [], bot = null;
        if (_fin(o.bottom_ft)) bot = o.bottom_ft;
        else if (typeof tpl.bottom === 'function') bot = tpl.bottom(c);
        if (bot === null && s && s.rows && s.rows.length) bot = _bottom(s);
        if (!(_fin(bot) && bot > top + EPS)) return { ok: false, error: _err('BAD_DEPTH', 'Give the depth of the string bottom, below its top' + (s ? ' (' + _dep(top) + ').' : '.')) };
        var f = _fit(parts, top, bot, c);
        if (!f.ok) return f;
        var rows = [], tags = {};
        parts.forEach(function (p, i) {
            if (p.t === 'T') { rows.push(_toolRow(p.key, p.x)); if (p.x.tag) tags[p.x.tag] = rows.length - 1; return; }
            var kind = p.spec.kind || pipe.kind, spec = p.spec.kind ? { kind: kind, od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null } : pipe;
            rows.push(_pipeRow(spec, f.lens[i], p.spec.kind ? c.jtFb : null));
        });
        var lines = (tpl.lines || []).filter(function (l) { return _own(tags, l.at); }).map(function (l) {
            return { kind: l.kind, name: l.name, row: tags[l.at], side: l.side || 'L', ch: l.ch || 1 };
        });
        if (tpl.note) notes.push(tpl.note);
        if (pipe.kind && !(s && s.pipe && entry(s.pipe.kind) && entry(s.pipe.kind).pipe)) notes.push('The string has no pipe size yet: the runs of pipe are blank until a size is set.');
        return { ok: true, rows: rows, lines: lines, notes: notes, top_ft: top, bottom_ft: bot };
    }
    // the gas-lift mandrels: n of them between the valve and the packer, the gaps closing up with depth (illustrative spacing)
    function _glParts(c) {
        var n = Math.max(1, Math.min(12, Math.round(_fin(c.o.mandrels) ? c.o.mandrels : 6))), p = [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('sssv', { tag: 'sv' })];
        for (var i = 0; i < n; i++) { p.push(_P({ rest: i === 0 ? 2 : 1 / (1 + 0.25 * i) })); p.push(_T('spm', i === 0 ? { note: 'Mandrel spacing is illustrative: set the valve depths from a gas-lift design.' } : {})); }
        return p.concat([_P({ jts: 1 }), _T('packer'), _P({ jts: 1 }), _T('nipple'), _T('guide')]);
    }
    // what holds a string inside the tubing (plan section 19): o.hang 'wellhead' | 'sealed' | 'open' | 'none'; not said: the wellhead when the string
    // starts at the top of the string it hangs in, else the hang-off packer
    var HANG_ITEM = { wellhead: 'thanger', sealed: 'hangpack', open: 'hangslip' };
    function _hangPart(c) {
        var h = c.o.hang, host = (c.s && c.s.in) ? _string(c.M, c.s.in) : null, top = c.s ? c.s.top_ft : (_fin(c.o.top_ft) ? c.o.top_ft : 0);
        if (h === 'none') return [];
        if (!_own(HANG_ITEM, h)) h = top <= (host ? host.top_ft : 0) + EPS ? 'wellhead' : 'sealed';
        return [_T(HANG_ITEM[h])];
    }
    // the depth of the mudline below the datum: the entered value, else the datum elevation above the sea plus the water depth
    function _mudline(c) {
        if (_fin(c.o.mudline_ft) && c.o.mudline_ft > 0) return c.o.mudline_ft;
        var r = c.M && c.M.ref;
        if (r && _fin(r.water_ft) && r.water_ft > 0) return r.water_ft + (_fin(r.elev_ft) ? r.elev_ft : 0);
        return c.u([1000, 300]);
    }
    // the planned (else the deepest) perforation interval, for the length and depth of a gun string
    function _gunInterval(c) {
        var o = c.o;
        if (_fin(o.gunTop_ft) && _fin(o.gunBot_ft) && o.gunBot_ft > o.gunTop_ft) return { top: o.gunTop_ft, bot: o.gunBot_ft };
        var P = (c.M && Array.isArray(c.M.perfs)) ? c.M.perfs.filter(function (p) { return p && _fin(p.top_ft) && _fin(p.bot_ft) && p.bot_ft > p.top_ft; }) : [];
        var pl = P.filter(function (p) { return p.status === 'planned'; }), pick = (pl.length ? pl : P).slice(-1)[0];
        return pick ? { top: pick.top_ft, bot: pick.bot_ft } : null;
    }
    function _gunsParts(c) {
        var iv = _gunInterval(c), x = iv ? { len_ft: iv.bot - iv.top, note: 'Gun length from the perforation interval.' } : {};
        return [_T('gunrel'), _T('shock'), _T('firinghead'), _T('tcp', x), _T('bullplug')];
    }
    function _tpl(k, name, desc, fam, kind, pipe, partsFn, more) {
        var t = _kn(k, name, { desc: desc, fam: fam, role: 'tubing', kind: kind, pipe: pipe, note: '', lines: [], needs: {} });
        if (more) Object.keys(more).forEach(function (f) { t[f] = more[f]; });
        t.parts = partsFn;
        t.plan = function (M, sid, o) { return _planTemplate(t, M, sid, o); };
        t.rows = function (M, sid, o) { var r = _planTemplate(t, M, sid, o); return r.ok ? r.rows : null; };
        return t;
    }
    var HYD_SV = [{ kind: 'hyd', at: 'sv', name: 'Control line', side: 'L', ch: 1 }];
    var TEMPLATES = {};
    [
        _tpl('natflow', 'Natural flow, production packer', 'Safety valve, sliding sleeve, packer and a nipple tail', 'completion', 'tubing', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('sssv', { tag: 'sv' }), _P({ rest: 1 }), _T('sleeve'), _P({ jts: 1 }), _T('packer'), _P({ jts: 1 }),
                                  _T('nipple'), _P({ jts: 1 }), _T('nogo'), _T('guide')]; }, { lines: HYD_SV }),
        _tpl('gasperm', 'Gas well, permanent packer', 'Flow couplings round the safety valve, a seal assembly in a permanent packer and a tail below it', 'completion', 'tubing', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('flowcpl'), _T('sssv', { tag: 'sv' }), _T('flowcpl'), _P({ rest: 1 }), _T('nipple'), _P({ jts: 1 }),
                                  _T('locator'), _T('permpkr'), _T('sbe'), _P({ jts: 1 }), _T('nogo'), _T('guide')]; }, { lines: HYD_SV }),
        _tpl('gaslift', 'Gas lift, side-pocket mandrels', 'Side-pocket mandrels between the safety valve and the packer', 'lift', 'tubing', 'tubing', _glParts,
            { lines: HYD_SV, note: 'Mandrel spacing is illustrative: set the valve depths from a gas-lift design.' }),
        _tpl('esp', 'Electric submersible pump', 'Check valve above the pump, then pump, gas separator, seal section, motor and sensor', 'lift', 'tubing', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ rest: 1 }), _T('checkv'), _P({ jts: 1 }), _T('espump'), _T('espgas'), _T('espseal'), _T('espmotor', { tag: 'mot' }), _T('espsensor')]; },
            { lines: [{ kind: 'elec', at: 'mot', name: 'Power cable', side: 'R', ch: 1 }], needs: { pump: true } }),
        _tpl('rodpump', 'Rod pump', 'Tubing anchor, rod pump on its seating nipple, perforated sub and gas anchor', 'lift', 'tubing', 'tubing',
            function () { return [_T('thanger'), _P({ rest: 1 }), _T('anchor'), _P({ jts: 2 }), _T('rodpump'), _T('seatnip'), _T('perfpup'), _T('gasanchor')]; },
            { note: 'The sucker rods run inside this string and are not drawn as rows.', needs: { pump: true } }),
        _tpl('screens', 'Stand-alone screens', 'Packer above three screen joints and a bull plug', 'completion', 'tubing', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('sssv', { tag: 'sv' }), _P({ rest: 1 }), _T('nipple'), _P({ jts: 1 }), _T('packer'), _P({ jts: 1 }),
                                  _T('screen'), _T('screen'), _T('screen'), _T('bullplug')]; }, { lines: HYD_SV }),
        _tpl('twozone', 'Two zones, interval control valves', 'A gauge, a packer and a valve for each zone, the lower zone isolated by a second packer and the tail closed, so each zone flows through its valve', 'completion', 'tubing', 'tubing',
            function (c) { var z = _fin(c.o.zone_ft) && c.o.zone_ft > 0 ? c.o.zone_ft : c.u([300, 90]);
                return [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('sssv', { tag: 'sv' }), _P({ rest: 1 }), _T('gauge', { tag: 'pdg' }), _P({ jts: 1 }), _T('packer', { pen: '2' }), _P({ jts: 1 }),
                        _T('icv', { tag: 'icvU' }), _P({ len: [z, z * FT] }), _T('retpkr', { pen: '1' }), _P({ jts: 1 }), _T('icv', { tag: 'icvL' }), _P({ jts: 1 }), _T('nogo'), _T('bullplug')]; },
            { lines: [{ kind: 'hyd', at: 'sv', name: 'Control line', side: 'L', ch: 1 }, { kind: 'elec', at: 'pdg', name: 'Gauge cable', side: 'L', ch: 2 },
                      { kind: 'hyd', at: 'icvU', name: 'Upper valve line', side: 'R', ch: 1 }, { kind: 'hyd', at: 'icvL', name: 'Lower valve line', side: 'R', ch: 2 }] }),
        _tpl('dual', 'Dual completion, long string', 'Dual packer, blast joints across the upper zone and a packer between the zones', 'completion', 'long', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [500, 150] }), _T('sssv', { tag: 'sv' }), _P({ rest: 1 }), _T('dualpkr'), _P({ jts: 1 }), _T('nipple'), _P({ len: [200, 60] }),
                                  _T('blast'), _T('blast'), _T('blast'), _P({ len: [100, 30] }), _T('packer'), _P({ jts: 1 }), _T('nogo'), _T('guide')]; },
            { lines: HYD_SV, pair: 'dualshort', needs: { dual: true }, note: 'Put the blast joints across the upper perforations.' }),
        _tpl('dualshort', 'Dual completion, short string', 'A short string that lands in the dual packer of the long string', 'completion', 'short', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [540, 165] }), _T('sssv', { tag: 'sv' }), _P({ rest: 1 }), _T('nipple'), _P({ jts: 1 }), _T('latch')]; },
            { lines: HYD_SV, pair: 'dual', needs: { dual: true }, note: 'Lands in the dual packer: the latch at its bottom goes into the top of that packer.' }),
        _tpl('injector', 'Water injector', 'Injection valve, expansion joint above the packer and a nipple tail', 'completion', 'tubing', 'tubing',
            function () { return [_T('thanger'), _T('pup'), _P({ to: [300, 90] }), _T('injv'), _P({ rest: 1 }), _T('expjoint'), _P({ jts: 1 }), _T('packer'), _P({ jts: 1 }), _T('nogo'), _T('guide')]; }),
        _tpl('velocity', 'Velocity string', 'A small string hung inside the production tubing to lift liquid from a gas well', 'lift', 'tubing', 'ct',
            function (c) { return _hangPart(c).concat([_P({ rest: 1 }), _T('nipple'), _P({ jts: 1 }), _T('muleshoe')]); }, { needs: { inTubing: true }, feature: 'velocityTemplate', makes: 'inner' }),
        _tpl('tcp', 'Cased-hole test string, tubing-conveyed guns', 'Test tools above a retrievable test packer and the guns below it', 'test', 'work', 'dp',
            function (c) { return [_P({ rest: 1 }), _T('revval'), _P({ jts: 2 }), _T('circval'), _P({ kind: 'dc', jts: 6 }), _T('rasub'), _T('tester'), _T('carrier'), _T('jar'), _T('safetyjt'),
                                   _T('testpkr'), _T('portedsub'), _P({ jts: 2 })].concat(_gunsParts(c)); },
            { needs: { cased: true }, bottom: function (c) { var iv = _gunInterval(c); return iv ? iv.bot + entry('bullplug').len_ft : null; } }),
        _tpl('ohtest', 'Open-hole test string', 'Test tools above an open-hole test packer and a perforated anchor', 'test', 'work', 'dp',
            function () { return [_P({ rest: 1 }), _T('revval'), _P({ jts: 2 }), _T('circval'), _P({ kind: 'dc', jts: 6 }), _T('tester'), _T('carrier'), _T('sampler'), _T('jar'), _T('safetyjt'),
                                  _T('ohtestpkr'), _T('anchorpipe'), _T('bullplug')]; }, { needs: { open: true } }),
        _tpl('sro', 'Test string with surface read-out', 'A read-out sub above the tester valve, gauges below it and a test packer', 'test', 'work', 'dp',
            function () { return [_P({ rest: 1 }), _T('revval'), _P({ jts: 2 }), _T('circval'), _P({ kind: 'dc', jts: 6 }), _T('rosub'), _T('tester'), _T('carrier'), _T('jar'), _T('safetyjt'),
                                  _T('testpkr'), _T('portedsub'), _P({ jts: 1 }), _T('guide')]; }),
        _tpl('subsea', 'Subsea test string', 'Landing string with lubricator and retainer valves, the subsea test tree on a fluted hanger at the mudline, test tools below', 'test', 'work', 'dp',
            function (c) {
                var dm = _mudline(c), lr = entry('retval').len_ft, ls = entry('sstt').len_ft;
                return [_P({ to: [200, 60] }), _T('lubval'), _P({ to: function () { return dm - lr - ls; } }), _T('retval'), _T('sstt'), _T('fluted'), _P({ rest: 1 }), _T('revval'), _P({ jts: 2 }),
                        _T('circval'), _P({ kind: 'dc', jts: 3 }), _T('tester'), _T('carrier'), _T('jar'), _T('safetyjt'), _T('testpkr'), _T('portedsub'), _P({ jts: 1 }), _T('guide')];
            }, { needs: { offshore: true } }),
        _tpl('ctclean', 'Coiled tubing clean-out', 'Check valve, disconnect and a jetting nozzle on coiled tubing', 'work', 'work', 'ct',
            function () { return [_P({ rest: 1 }), _T('checkv'), _T('onoff'), _T('nozzle')]; }),
        _tpl('fishing', 'Fishing string', 'Drill collars, jar and bumper sub above an overshot', 'work', 'work', 'dp',
            function () { return [_P({ rest: 1 }), _P({ kind: 'dc', jts: 6 }), _T('jar'), _T('bumper'), _T('overshot')]; })
    ].forEach(function (t) { TEMPLATES[t.key] = t; });
    // the wave-0 placement list: tools only, from the top (before the first stretched run) or from the bottom, at a 10,000 ft reference
    Object.keys(TEMPLATES).forEach(function (k) {
        var t = TEMPLATES[k], REF = 10000, p = t.plan(null, null, { bottom_ft: REF, metric: false }), items = [];
        if (!p.ok) { t.items = []; return; }
        var parts = t.parts({ metric: false, u: function (a) { return a[0]; }, M: null, s: null, o: { bottom_ft: REF }, jt: JT_FT, jtFb: JT_FT });
        var firstRest = -1; parts.forEach(function (q, i) { if (firstRest < 0 && q.t === 'P' && q.spec.rest) firstRest = i; });
        var d = 0;
        p.rows.forEach(function (r, i) {
            var e = entry(r.kind);
            if (!(e && e.pipe)) items.push(i < firstRest ? { key: r.kind, from: 'top', at_ft: d } : { key: r.kind, from: 'bottom', at_ft: REF - d - r.len_ft });
            d += r.len_ft;
        });
        t.items = items;
    });

    // ── fits(template, M, o): why a template does not suit a well ──────────────────────────────────────────
    function _casingStrings(M) { return ((M && Array.isArray(M.strings)) ? M.strings : []).filter(function (s) { return s && s.role === 'casing' && Array.isArray(s.rows) && s.rows.length; }); }
    function _deepestShoe(M) { var d = null; _casingStrings(M).forEach(function (s) { var b = _bottom(s); if (d === null || b > d) d = b; }); return d; }
    // the innermost casing at a depth: the smallest bore among the casing strings that reach it; its drift from the pipe table
    function _casingAt(M, md) {
        var best = null;
        _casingStrings(M).forEach(function (s) {
            var b = _bottom(s);
            if (md < s.top_ft - EPS || md > b + EPS) return;
            var p = s.pipe || {}, id = _fin(p.id_in) ? p.id_in : null, od = _fin(p.od_in) ? p.od_in : null, size = id !== null ? id : (od !== null ? od : Infinity);
            if (best && !(size <= best.size)) return;
            var spec = (od !== null && _fin(p.wt_ppf)) ? pipeSpec(od, p.wt_ppf, p.kind === 'liner' || p.kind === 'slotliner' ? 'liner' : 'casing') : null;
            best = { size: size, s: s, od: od, id: id, drift: spec && _fin(spec.drift_in) ? spec.drift_in : null };
        });
        return best;
    }
    // the pipe body of a string inside another one, judged by the schematic engine (all rows of the host, and the casing below its end); without the
    // engine by the drift of the host's pipe → {verdict, lim, unknown: how many rows of the host have no bore}
    function _innerFit(M, s, host, od, top, bot) {
        var S = G.WTS_schem, base = M, r, f;
        if (S && S.op && typeof S.op.addInner === 'function' && typeof S.fitAt === 'function') {
            if (s) { r = S.op.removeString(M, s.id); if (r.ok) base = r.M; }
            r = S.op.addInner(base, { in: host.id, pipe: { kind: 'ct', od_in: od }, top_ft: top, bot_ft: bot !== null && bot > top + EPS ? bot : Math.max(_bottom(host), top + 1), hang: 'none', equip: false });
            if (!r.ok) return { error: r.error };
            f = S.fitAt(r.M, _string(r.M, r.sel[0]).rows[0].id);
            if (f) return { verdict: f.verdict, lim: f.pass ? (_fin(f.pass.drift_in) ? f.pass.drift_in : f.pass.id_in) : null, unknown: (f.unknown || []).length };
        }
        var p = host.pipe || {}, t = _fin(p.od_in) ? pipeSpec(p.od_in, p.wt_ppf, 'tubing') : null, lim = t && _fin(t.drift_in) ? t.drift_in : (_fin(p.id_in) ? p.id_in : null);
        return { verdict: lim === null ? 'partial' : (od >= lim - EPS ? 'tooWide' : 'passes'), lim: lim, unknown: lim === null ? 1 : 0 };
    }
    // where the casing hangs: the reference itself, or the wellhead below it (ground level); a casing that starts deeper than 200 ft hangs in none
    function _headTop(M) { var a = _casingStrings(M).filter(function (x) { return x.kind !== 'liner' && x.kind !== 'slotted'; }).map(function (x) { return x.top_ft; }), t = a.length ? Math.min.apply(null, a) : 0; return t <= 200 ? t : 0; }
    function fits(t, M, o) {
        o = o || {};
        var tpl = typeof t === 'string' ? (_own(TEMPLATES, t) ? TEMPLATES[t] : null) : (_isObj(t) && typeof t.plan === 'function' ? t : null), notes = [];
        function no(code, text) { return { ok: false, code: code, text: _clip(text), notes: notes }; }
        if (!tpl) return no('BAD_KIND', 'There is no such string template.');
        var strings = (M && Array.isArray(M.strings)) ? M.strings : [], s = o.sid ? _string(M, o.sid) : null, N = tpl.needs || {};
        // a template of a string inside the tubing on a string that hangs in nothing: that string is the host of the new one (plan section 19)
        var hostId = o.host || null;
        if (N.inTubing && s && !s.in) { hostId = hostId || s.id; s = null; }
        // without a string named, the first inner string of the template's kind (a velocity string is a new string: none is guessed)
        if (!s && !N.inTubing) strings.forEach(function (x) { if (!s && x && x.role === 'tubing' && x.kind === tpl.kind) s = x; });
        if (!s && !N.inTubing) strings.forEach(function (x) { if (!s && x && x.role === 'tubing') s = x; });
        var od = _fin(o.od_in) ? o.od_in : (s && s.pipe && _fin(s.pipe.od_in) ? s.pipe.od_in : null), shoe = _deepestShoe(M);
        var bot = _fin(o.bottom_ft) ? o.bottom_ft : (s && Array.isArray(s.rows) && s.rows.length ? _bottom(s) : null);
        if (N.open) {
            var oh = M && M.openHole;
            if (!(oh && _fin(oh.td_ft) && (shoe === null || oh.td_ft > shoe + EPS))) return no('NO_OPEN_HOLE', 'An open-hole test string needs an open hole below the deepest casing shoe; this well has none.');
            if (bot !== null && shoe !== null && bot <= shoe + EPS) return no('NOT_OPEN', 'The string bottom (' + _dep(bot) + ') is inside the casing: the open hole starts at ' + _dep(shoe) + '.');
        }
        if (N.inTubing) {
            // the string it goes inside: the one it is set in, else the one named (o.host), else the only one that can hold it (plan section 19)
            var can = strings.filter(function (x) { return x && x.role === 'tubing' && x !== s && !x.in; }), hid = (s && s.in) || hostId, host = hid ? can.filter(function (x) { return x.id === hid; })[0] : (can.length === 1 ? can[0] : null);
            if (!can.length) return no('NO_TUBING', 'A velocity string hangs inside a production tubing: add the production tubing (with its size) first.');
            if (!host) return no('NO_TUBING', 'There is more than one string it could hang in: say which one.');
            if (od === null) notes.push('No size for the velocity string yet: its fit inside ' + host.name + ' is not checked.');
            else {
                var q = _innerFit(M, s, host, od, _fin(o.top_ft) ? o.top_ft : (s ? s.top_ft : host.top_ft), bot);
                if (q.error) return no(q.error.code, q.error.text);
                if (q.verdict === 'tooWide') return no('TOO_WIDE', 'A ' + _sizeName(od) + ' string does not go inside ' + host.name + (q.lim !== null ? ' (tightest bore ' + _dia(q.lim) + ')' : '') + ' by its pipe body (screening; couplings are not checked).');
                if (q.verdict) notes.push('Inside ' + host.name + ': ' + (q.lim !== null ? _dia(q.lim - od) + ' between the pipe body and the tightest ' + (q.unknown ? 'known ' : '') + 'bore' : 'no bore is known') +
                    (q.unknown ? '; not checked through ' + q.unknown + (q.unknown === 1 ? ' tool' : ' tools') + ' without a bore' : '') + ' (screening; couplings are not checked).');
            }
            if (bot !== null && bot > _bottom(host) + EPS) notes.push('It ends ' + _len(bot - _bottom(host)) + ' below ' + host.name + '.');
        }
        if (N.offshore) {
            var r = M && M.ref;
            if (!(r && r.offshore === true) && !_fin(o.mudline_ft)) return no('NOT_OFFSHORE', 'A subsea test string is for an offshore well: set the well as offshore (with its water depth) or give the mudline depth.');
            if (!(_fin(o.mudline_ft) || (r && _fin(r.water_ft) && r.water_ft > 0))) notes.push('No water depth is set: the subsea test tree goes at an example mudline depth.');
        }
        // the depth: a string bottom below the deepest shoe and the open hole is below the well
        var tdLim = shoe, oh2 = M && M.openHole;
        if (oh2 && _fin(oh2.td_ft) && (tdLim === null || oh2.td_ft > tdLim)) tdLim = oh2.td_ft;
        if (bot !== null && tdLim !== null && bot > tdLim + EPS) return no('TOO_DEEP', 'The string bottom (' + _dep(bot) + ') is below the well, which ends at ' + _dep(tdLim) + '.');
        // the casing to check against: the innermost one at the string bottom, else (no bottom yet) the innermost string from the surface
        var cs = null;
        if (bot !== null) cs = _casingAt(M, Math.max(0, bot - EPS));
        else _casingStrings(M).forEach(function (x) { if (x.top_ft <= _headTop(M) + EPS) { var c1 = _casingAt(M, Math.min(_bottom(x), x.top_ft + 1)); if (c1 && c1.s === x && (!cs || c1.size <= cs.size)) cs = c1; } });
        if (N.cased && !_casingStrings(M).length) return no('NO_CASING', 'Draw the casing first: this test string is for a cased hole.');
        if (N.cased && bot !== null && !cs) return no('NOT_CASED', 'The guns would hang below the casing (' + _dep(bot) + '): this test string is for a cased hole.');
        if (!cs && N.inTubing !== true) notes.push(_casingStrings(M).length ? 'The string bottom is below the casing: its size is not checked against a casing.' : 'No casing yet: the size is not checked.');
        else if (cs && N.inTubing !== true) {
            var lim = cs.drift !== null ? cs.drift : cs.id, what = cs.drift !== null ? 'drift' : 'bore';
            if (od === null) notes.push('No tubing size yet: its fit in ' + cs.s.name + ' is not checked.');
            else if (lim === null) notes.push(cs.s.name + ' has no bore in the pipe table: the fit is not checked.');
            else {
                var need = N.dual ? od + (_fin(o.od2_in) ? o.od2_in : od) : od, txt = N.dual ? 'Two strings side by side (' + _dia(need) + ' of pipe body)' : 'A ' + _sizeName(od) + ' string';
                if (need >= lim - EPS) return no('TOO_WIDE', txt + ' does not pass the ' + what + ' of ' + cs.s.name + ' (' + _dia(lim) + ') (screening by pipe body; couplings are not checked).');
                notes.push(txt + ' leaves ' + _dia(lim - need) + ' to the ' + what + ' of ' + cs.s.name + ' (screening by pipe body; couplings are not checked).');
            }
        }
        if (N.pump) notes.push('The pump OD is not entered: its fit in the casing is not checked.');
        if (bot !== null) {
            var p = tpl.plan(M, s ? s.id : null, { bottom_ft: bot, top_ft: o.top_ft, hang: o.hang, metric: o.metric, mandrels: o.mandrels, zone_ft: o.zone_ft, mudline_ft: o.mudline_ft });
            if (!p.ok) return no(p.error.code, p.error.text);
        }
        return { ok: true, code: '', text: '', notes: notes };
    }

    // ── samples: whole wells built as plain models ─────────────────────────────────────────────────────────
    // The two wave-0 wells are built through the engine's own operations, exactly as at wave 0 (pages and tests read them).
    function _build(spec) {
        var S = G.WTS_schem, T = G.WTS_tubulars;
        if (!S || !S.op || typeof S.blank !== 'function' || !T) return null;
        var u = spec.units === 'm' ? function (x) { return x == null ? null : x / FT; } : function (x) { return x == null ? null : x; };
        var M = S.blank({ doc: { title: spec.name }, ref: { datum: 'RKB', elev_ft: u(spec.elev) } }), ok = true, sel = [];
        function run(r) { if (!ok) return; if (!r || !r.ok) { ok = false; return; } M = r.M; sel = r.sel || []; }
        function pipe(c) {
            var p = pipeSpec(c.od, c.wt, c.type);
            if (!p || p.id_in == null) { ok = false; return null; }
            return { kind: c.type, od_in: p.od_in, id_in: p.id_in, wt_ppf: p.wt_ppf, grade: c.grade || '', conn: '', jt_ft: u(c.jt) };
        }
        spec.casing.forEach(function (c) {
            var p = pipe(c); if (!ok) return;
            run(S.op.addString(M, { role: 'casing', kind: c.kind, name: c.name, top_ft: u(c.top || 0), pipe: p, hole_in: c.hole, toc_ft: u(c.toc) }));
            var sid = sel[0];
            run(S.op.setBottom(M, sid, u(c.shoe)));
            if (c.float && ok) run(S.op.placeAt(M, sid, { kind: 'shoe' }, u(c.shoe) - ENTRIES.shoe.len_ft, { mode: 'fit' }));
        });
        if (spec.openHole && ok) run(S.op.setOpenHole(M, { dia_in: spec.openHole.dia, td_ft: u(spec.openHole.td) }));
        var t = spec.tubing, tp = ok ? pipe(t) : null, tsid = null, valve = null;
        if (ok) { run(S.op.addString(M, { role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: tp })); tsid = sel[0]; }
        if (ok) run(S.op.setBottom(M, tsid, u(t.bottom)));
        t.items.forEach(function (it) {
            if (!ok) return;
            var md = it[1] === 'end' ? u(t.bottom) - ENTRIES[it[0]].len_ft : u(it[1]);      // [entry key, depth | 'end']
            run(S.op.placeAt(M, tsid, { kind: it[0] }, md, { mode: 'fit' }));
            if (it[0] === 'sssv') valve = sel[0];
        });
        (spec.perfs || []).forEach(function (p) { if (ok) run(S.op.addPerf(M, { top_ft: u(p[0]), bot_ft: u(p[1]), status: 'open', name: p[2] })); });
        (spec.plugs || []).forEach(function (p) { if (ok) run(S.op.addPlug(M, { kind: p[0], top_ft: u(p[1]), name: p[2] })); });
        (spec.forms || []).forEach(function (f) { if (ok) run(S.op.addForm(M, { name: f[0], top_ft: u(f[1]), rock: f[2] })); });
        (spec.marks || []).forEach(function (m) { if (ok) run(S.op.addMark(M, { name: m[0], md_ft: u(m[1]) })); });
        if (ok && valve) run(S.op.addLine(M, { kind: 'hyd', name: 'Control line', sid: tsid, toRow: valve, side: 'L', clamp: 'cross', ch: 1 }));
        return ok ? M : null;
    }
    var SPEC_A = { name: 'Example well A-1', units: 'ft', elev: 85,
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 40, shoe: 320, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 40, shoe: 2000, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 40, shoe: 8000, hole: 12.25, toc: 5500, float: true },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 40, top: 7700, shoe: 10180, hole: 8.5, toc: 7700, float: true }
        ],
        openHole: { dia: 6, td: 10400 },
        tubing: { type: 'tubing', od: 3.5, wt: 9.3, grade: 'L80', jt: 31, bottom: 7600,
            items: [['sssv', 310], ['sleeve', 7440], ['packer', 7510], ['nipple', 7570], ['guide', 'end']] },
        perfs: [[9850, 9910, 'Zone 1']], plugs: [['pbtd', 10150, 'PBTD']],
        forms: [['Cap shale', 9400, 'shale'], ['Example sand', 9820, 'sand']], marks: [['Liner top', 7700]] };
    var SPEC_B = { name: 'Example well B-2', units: 'm', elev: 9,
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 12, shoe: 60, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 12, shoe: 600, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 12, shoe: 2700, hole: 12.25, toc: 1800 },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 12, top: 2600, shoe: 3300, hole: 8.5, toc: 2600, float: true }
        ],
        tubing: { type: 'tubing', od: 2.875, wt: 6.5, grade: 'L80', jt: 9.5, bottom: 2560,
            items: [['sssv', 60], ['sleeve', 2480], ['packer', 2500], ['nipple', 2530], ['guide', 'end']] },
        perfs: [[3150, 3180, 'Zone 1']], plugs: [['pbtd', 3270, 'PBTD']],
        forms: [['Cap shale', 3050, 'shale'], ['Example sand', 3140, 'sand']], marks: [['Liner top', 2600]] };

    // The other wells are written as plain models: every row has its length, every tool its depth (round metres in the metric wells),
    // pipe fills the gaps. Strings: casing [{kind, name, type, od, wt, grade, jt, top, shoe, hole, toc, float, pipe}] (a conductor larger
    // than 20" has its OD only); inner [{kind, name, type, od, wt, grade, jt, bottom | 'last', items}] where an item is [entry key | a pipe
    // run {pipe:<entry key>, len}, top depth | '+' (right below the item before) | '^' (right above the item after) | 'end', {more}].
    // more: len (an entered length), state, note, pen, id (an entered bore, an example value with its note), opts, line {kind, name, side, ch}. inner[].in =
    // the index of the inner entry it hangs inside (an earlier one), with top = the depth it hangs at (plan section 19.12).
    function _make(spec) {
        var S = G.WTS_schem, T = G.WTS_tubulars;
        if (!S || typeof S.normalize !== 'function' || typeof S.blank !== 'function' || !T) return null;
        var u = spec.units === 'm' ? function (x) { return x == null ? null : x / FT; } : function (x) { return x == null ? null : x; };
        // the wellhead stands on the ground: casing, hanger and cement written at 0 start at ground level (plan 17.8, user-16). Offshore the casing goes back to the
        // rig (a jack-up) and cement written at 0 ends at the seabed
        var gnd = spec.offshore ? 0 : (_fin(spec.gl) ? spec.elev - spec.gl : 0), cem = spec.offshore && _fin(spec.water) ? spec.elev + spec.water : gnd;
        function at(x) { return x ? x : gnd; }
        function toc(x) { return x === 0 ? cem : x; }
        var n = 1, ok = true, M = S.blank({ doc: { title: spec.name, notes: spec.notes || [] }, ref: { datum: 'RKB', elev_ft: u(spec.elev), gl_ft: u(spec.gl), water_ft: u(spec.water), offshore: !!spec.offshore } });
        M = _copy(M);
        if (spec.surface) M.surface = { kind: spec.surface, size: '', rating_psi: null, note: '' };
        function id(p) { return p + (n++); }
        function pipeOf(c, kind) {
            var p = pipeSpec(c.od, c.wt, c.type);
            if (c.od > 20 && !p && c.wt == null) return { kind: kind, od_in: c.od, id_in: null, wt_ppf: null, grade: c.grade || '', conn: '', jt_ft: u(c.jt) };
            if (!p || p.id_in == null) { ok = false; return null; }
            return { kind: kind, od_in: p.od_in, id_in: p.id_in, wt_ppf: p.wt_ppf, grade: c.grade || '', conn: '', jt_ft: u(c.jt) };
        }
        function run(p, len) {
            var e = entry(p.kind), r = { id: id('r'), kind: p.kind, name: e ? e.name : p.kind, len_ft: len };
            ['od_in', 'id_in', 'wt_ppf'].forEach(function (k) { if (_fin(p[k])) r[k] = p[k]; });
            if (p.grade) r.grade = p.grade;
            if (_fin(p.jt_ft) && p.jt_ft > 0) { r.jt_ft = p.jt_ft; r.count = Math.max(1, Math.round(len / p.jt_ft)); }
            return r;
        }
        var lines = [];
        spec.casing.forEach(function (c) {
            if (!ok) return;
            var kind = c.pipe || c.type, p = pipeOf(c, kind); if (!p) return;
            var s = { id: id('s'), role: 'casing', kind: c.kind, name: c.name, top_ft: u(at(c.top)), pipe: p, hole_in: c.hole == null ? null : c.hole, toc_ft: u(toc(c.toc)), rows: [] };
            var len = u(c.shoe) - s.top_ft, fs = c.float ? ENTRIES.shoe.len_ft : 0;
            s.rows.push(run(p, len - fs));
            if (fs) s.rows.push({ id: id('r'), kind: 'shoe', name: ENTRIES.shoe.name, len_ft: fs, lenNom: true });
            M.strings.push(s);
        });
        var inner = [];
        (spec.inner || []).forEach(function (t) {
            if (!ok) return;
            var p = pipeOf(t, t.pipe || t.type); if (!p) return;
            var s = { id: id('s'), role: 'tubing', kind: t.kind || 'tubing', name: t.name || 'Tubing', top_ft: u(at(t.top)), pipe: p, hole_in: null, toc_ft: null, rows: [] };
            if (typeof t.in === 'number') { if (!inner[t.in]) { ok = false; return; } s.in = inner[t.in].id; }
            inner.push(s);
            var its = t.items.map(function (it) {
                var x = it[2] || {}, isPipe = _isObj(it[0]), e = isPipe ? null : entry(it[0]), L = isPipe ? u(it[0].len) : (x.len != null ? u(x.len) : (e ? e.len_ft : 1));
                return { it: it, x: x, isPipe: isPipe, e: e, len: L, top: typeof it[1] === 'number' ? u(at(it[1])) : null, at: it[1] };
            });
            var bot = t.bottom === 'last' ? null : u(t.bottom), guard = 0, moved = true;
            its.forEach(function (q) { if (q.at === 'end') q.top = bot - q.len; });
            while (moved && guard++ < 200) {
                moved = false;
                its.forEach(function (q, i) {
                    if (q.top !== null) return;
                    if (q.at === '+' && i > 0 && its[i - 1].top !== null) { q.top = its[i - 1].top + its[i - 1].len; moved = true; }
                    else if (q.at === '^' && i < its.length - 1 && its[i + 1].top !== null) { q.top = its[i + 1].top - q.len; moved = true; }
                });
            }
            if (its.some(function (q) { return q.top === null; })) { ok = false; return; }
            if (bot === null) bot = its[its.length - 1].top + its[its.length - 1].len;
            var cur = s.top_ft;
            its.forEach(function (q) {
                if (q.top < cur - EPS) { ok = false; return; }
                if (q.top > cur + EPS) s.rows.push(run(p, q.top - cur));
                var r;
                if (q.isPipe) { var pk = q.it[0].pipe, pp = pk === p.kind ? p : { kind: pk, od_in: null, id_in: null, wt_ppf: null, grade: '', jt_ft: u(q.it[0].jt) }; r = run(pp, q.len); }
                else {
                    r = { id: id('r'), kind: q.it[0], name: q.e.name, len_ft: q.len };
                    if (q.x.len == null) r.lenNom = true;
                    ['state', 'note', 'pen'].forEach(function (f) { if (q.x[f] != null) r[f] = q.x[f]; });
                    if (_fin(q.x.id)) r.id_in = q.x.id; else if (q.x.id === 'pipe') r.id_in = p.id_in;
                    var opts = {};
                    if (_isObj(q.e.opts)) Object.keys(q.e.opts).forEach(function (f) { opts[f] = q.e.opts[f]; });
                    if (_isObj(q.x.opts)) Object.keys(q.x.opts).forEach(function (f) { opts[f] = q.x.opts[f]; });
                    if (Object.keys(opts).length) r.opts = opts;
                    if (q.x.line) lines.push({ l: q.x.line, sid: s.id, row: r.id });
                }
                s.rows.push(r);
                cur = q.top + q.len;
            });
            if (bot > cur + EPS) s.rows.push(run(p, bot - cur)); else if (bot < cur - EPS) ok = false;
            M.strings.push(s);
        });
        if (!ok) return null;
        if (spec.openHole) M.openHole = { dia_in: spec.openHole.dia, td_ft: u(spec.openHole.td) };
        (spec.perfs || []).forEach(function (p) { M.perfs.push({ id: id('p'), top_ft: u(p[0]), bot_ft: u(p[1]), spf: null, phase: null, status: p[3] || 'open', name: p[2] }); });
        (spec.plugs || []).forEach(function (p) { M.plugs.push({ id: id('k'), kind: p[0], top_ft: u(p[1]), bot_ft: null, name: p[2], note: '' }); });
        (spec.forms || []).forEach(function (f) { M.forms.push({ id: id('f'), name: f[0], top_ft: u(f[1]), bot_ft: null, rock: f[2] }); });
        (spec.marks || []).forEach(function (m) { M.marks.push({ id: id('m'), name: m[0], md_ft: u(m[1]) }); });
        lines.forEach(function (q) { M.lines.push({ id: id('l'), kind: q.l.kind, name: q.l.name, sid: q.sid, toRow: q.row, side: q.l.side || 'L', clamp: 'cross', ch: q.l.ch || 1 }); });
        M.next = n;
        var N = S.normalize(M);
        return N.fixes.length ? null : N.M;
    }
    var CTL = function (side, ch, name) { return { line: { kind: 'hyd', name: name || 'Control line', side: side || 'L', ch: ch || 1 } }; };
    var NOTE_EX = 'Example well: depths, sizes and tool lengths are illustrative, not from a real well.';
    var SPEC_C = { name: 'Example well C-3', units: 'm', elev: 112, gl: 104, surface: 'tree', notes: [NOTE_EX],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 12, shoe: 50, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'L80', jt: 12, shoe: 800, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 12, shoe: 2900, hole: 12.25, toc: 650 },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 12, top: 2800, shoe: 3600, hole: 8.5, toc: 2800, float: true }
        ],
        inner: [{ kind: 'tubing', name: 'Tubing', type: 'tubing', od: 4.5, wt: 12.75, grade: 'L80', jt: 9.5, bottom: 3480,
            items: [['thanger', 0], ['pup', '+'], ['flowcpl', '^'], ['sssv', 250, CTL()], ['flowcpl', '+'], ['sleeve', 3380], ['nipple', 3400], ['locator', '^'], ['permpkr', 3450],
                    ['sbe', '+'], ['nogo', 3470], ['guide', 'end']] }],
        perfs: [[3500, 3540, 'Zone 1']], plugs: [['pbtd', 3570, 'PBTD']],
        forms: [['Upper claystone', 2700, 'clay'], ['Reservoir sand', 3490, 'sand'], ['Basal shale', 3550, 'shale']], marks: [['Liner top', 2800]] };
    // D-4 is deviated: the survey (md m, inclination, azimuth) is carried with the sample; ctx() reads TVD through WTS_wellbore.surveyMC
    var SURVEY_D = [[0, 0, 0], [500, 0, 0], [800, 12, 40], [1200, 28, 45], [1600, 42, 48], [2000, 48, 50], [2600, 48, 50], [3000, 52, 52], [3400, 55, 52], [3600, 55, 52]];
    var SPEC_D = { name: 'Example well D-4', units: 'm', elev: 46, gl: 38, surface: 'tree', notes: [NOTE_EX, 'Deviated well: true vertical depths come from the survey carried with this example.'],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 12, shoe: 60, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 54.5, grade: 'J55', jt: 12, shoe: 900, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 12, shoe: 3000, hole: 12.25, toc: 2000 },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'L80', jt: 12, top: 2900, shoe: 3600, hole: 8.5, toc: 2900, float: true }
        ],
        inner: [{ kind: 'tubing', name: 'Tubing', type: 'tubing', od: 4.5, wt: 12.75, grade: 'L80', jt: 9.5, bottom: 3390,
            items: [['thanger', 0], ['pup', '+'], ['sssv', 300, CTL('L', 1)], ['gauge', 3050, { line: { kind: 'elec', name: 'Gauge cable', side: 'L', ch: 2 } }], ['packer', 3100, { pen: '2' }],
                    ['icv', 3150, CTL('R', 1, 'Upper valve line')], ['retpkr', 3300, { pen: '1' }], ['icv', 3350, CTL('R', 2, 'Lower valve line')], ['nogo', 3380], ['bullplug', 'end']] }],
        perfs: [[3200, 3240, 'Upper zone'], [3420, 3470, 'Lower zone']], plugs: [['pbtd', 3560, 'PBTD']],
        forms: [['Upper sand', 3180, 'sand'], ['Middle shale', 3260, 'shale'], ['Lower sand', 3400, 'sand']], marks: [['Kick-off point', 500], ['Liner top', 2900]] };
    var SPEC_E = { name: 'Example well E-5', units: 'ft', elev: 310, gl: 290, surface: 'tree', notes: [NOTE_EX],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 40, shoe: 120, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 40, shoe: 2500, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'N80', jt: 40, shoe: 9800, hole: 12.25, toc: 6500, float: true }
        ],
        inner: [
            { kind: 'long', name: 'Long string', type: 'tubing', od: 2.875, wt: 6.5, grade: 'L80', jt: 31, bottom: 9372,
                items: [['thanger', 0], ['pup', '+'], ['sssv', 400, CTL('L', 1, 'Long string control line')], ['dualpkr', 8900], ['nipple', 8960], ['blast', 9085], ['blast', '+'], ['blast', '+'], ['blast', '+'],
                        ['packer', 9300], ['nogo', 9360], ['guide', 'end']] },
            { kind: 'short', name: 'Short string', type: 'tubing', od: 2.875, wt: 6.5, grade: 'L80', jt: 31, bottom: 8902,
                items: [['thanger', 0], ['pup', '+'], ['sssv', 440, CTL('R', 1, 'Short string control line')], ['nipple', 8850], ['latch', 'end']] }
        ],
        perfs: [[9100, 9160, 'Upper zone'], [9400, 9450, 'Lower zone']], plugs: [['pbtd', 9700, 'PBTD']],
        forms: [['Upper sand', 9080, 'sand'], ['Middle shale', 9200, 'shale'], ['Lower sand', 9380, 'sand']] };
    var SPEC_F = { name: 'Example well F-6', units: 'm', elev: 268, gl: 262, surface: 'tree', notes: [NOTE_EX],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 12, shoe: 30, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 9.625, wt: 36, grade: 'J55', jt: 12, shoe: 400, hole: 12.25, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 7, wt: 26, grade: 'L80', jt: 12, shoe: 1900, hole: 8.5, toc: 300, float: true }
        ],
        inner: [{ kind: 'tubing', name: 'Tubing', type: 'tubing', od: 3.5, wt: 9.3, grade: 'L80', jt: 9.5, bottom: 'last',
            items: [['thanger', 0], ['pup', '+'], ['checkv', 1480], ['espump', 1500], ['espgas', '+'], ['espseal', '+'], ['espmotor', '+', { line: { kind: 'elec', name: 'Power cable', side: 'R', ch: 1 } }],
                    ['espsensor', '+']] }],
        perfs: [[1650, 1680, 'Zone 1']], plugs: [['pbtd', 1850, 'PBTD']],
        forms: [['Producing sand', 1640, 'sand'], ['Basal shale', 1700, 'shale']] };
    var SPEC_G = { name: 'Example well G-7', units: 'ft', elev: 420, gl: 402, surface: 'tree', notes: [NOTE_EX, 'Mandrel depths are illustrative, not a gas-lift design.'],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 40, shoe: 150, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 54.5, grade: 'J55', jt: 40, shoe: 1800, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'L80', jt: 40, shoe: 9500, hole: 12.25, toc: 6000, float: true }
        ],
        inner: [{ kind: 'tubing', name: 'Tubing', type: 'tubing', od: 3.5, wt: 9.3, grade: 'L80', jt: 31, bottom: 8880,
            items: [['thanger', 0], ['pup', '+'], ['sssv', 500, CTL()], ['spm', 2200, { state: 'live' }], ['spm', 3700, { state: 'live' }], ['spm', 5000, { state: 'live' }], ['spm', 6100, { state: 'live' }],
                    ['spm', 7000, { state: 'live' }], ['spm', 7800, { state: 'live', note: 'Operating valve' }], ['spm', 8500, { state: 'dummy', note: 'Spare mandrel below the operating valve' }], ['packer', 8800], ['nipple', 8840], ['guide', 'end']] }],
        perfs: [[9200, 9260, 'Zone 1']], plugs: [['pbtd', 9450, 'PBTD']],
        forms: [['Cap shale', 9100, 'shale'], ['Producing sand', 9180, 'sand']] };
    var SPEC_H = { name: 'Example well H-8', units: 'ft', elev: 120, water: 250, offshore: true, surface: 'flowhead',
        notes: [NOTE_EX, 'Drill-stem test on a jack-up rig: cement to surface ends at the seabed; the gun length is the planned interval; other tool lengths marked \u2248 are placeholders.'],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 30, wt: null, grade: '', jt: 40, shoe: 600, hole: 36, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 20, wt: 133, grade: 'K55', jt: 40, shoe: 2000, hole: 26, toc: 0 },
            { kind: 'intermediate', name: 'Intermediate casing', type: 'casing', od: 13.375, wt: 68, grade: 'N80', jt: 40, shoe: 6500, hole: 17.5, toc: 1500 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 9.625, wt: 47, grade: 'P110', jt: 40, shoe: 10500, hole: 12.25, toc: 6000 },
            { kind: 'liner', name: 'Liner', type: 'liner', od: 7, wt: 29, grade: 'P110', jt: 40, top: 10200, shoe: 11800, hole: 8.5, toc: 10200, float: true }
        ],
        inner: [{ kind: 'work', name: 'Test string', type: 'drillpipe', pipe: 'dp', od: 3.5, wt: 13.3, grade: '', jt: 31, bottom: 'last',
            items: [['revval', '^'], [{ pipe: 'dp', len: 62 }, '^'], ['circval', '^'], [{ pipe: 'dc', len: 186, jt: 31 }, '^'], ['rasub', '^'], ['tester', '^'], ['carrier', '^'], ['jar', '^'], ['safetyjt', '^'],
                    ['testpkr', 11200], ['portedsub', '+'], ['gunrel', '^'], ['shock', '^'], ['firinghead', '^'], ['tcp', 11300, { len: 60, note: 'Gun length from the planned interval.' }], ['bullplug', '+']] }],
        perfs: [[11300, 11360, 'Test interval', 'planned']], plugs: [['pbtd', 11750, 'PBTD']],
        forms: [['Seal shale', 11150, 'shale'], ['Test sand', 11280, 'sand'], ['Base shale', 11420, 'shale']], marks: [['Liner top', 10200]] };
    // I-9: a string inside the tubing. The bores of the tools are example values, said in the note of each row; the pup joint has the bore of the tubing
    var BORE_EX = function (more) { return Object.assign({ id: 2.75, note: 'Example value' }, more || {}); };
    var SPEC_I = { name: 'Example well I-9', units: 'ft', elev: 420, gl: 402, surface: 'tree', notes: [NOTE_EX, 'Velocity string inside the tubing; the tool bores of the tubing are example values.'],
        casing: [
            { kind: 'conductor', name: 'Conductor', type: 'casing', od: 20, wt: 94, grade: 'K55', jt: 40, shoe: 150, hole: 26, toc: 0 },
            { kind: 'surface', name: 'Surface casing', type: 'casing', od: 13.375, wt: 68, grade: 'K55', jt: 40, shoe: 1800, hole: 17.5, toc: 0 },
            { kind: 'production', name: 'Production casing', type: 'casing', od: 7, wt: 29, grade: 'L80', jt: 40, shoe: 9600, hole: 8.5, toc: 6000, float: true }
        ],
        inner: [
            { kind: 'tubing', name: 'Tubing', type: 'tubing', od: 3.5, wt: 9.3, grade: 'L80', jt: 31, bottom: 9120,
                items: [['thanger', 0, BORE_EX()], ['pup', '+', { id: 'pipe' }], ['sssv', 300, BORE_EX(CTL())], ['packer', 9000, BORE_EX()], ['nipple', 9060, BORE_EX()], ['guide', 'end']] },
            { kind: 'tubing', name: 'Velocity string', type: 'tubing', in: 0, top: 400, od: 1.9, wt: 2.9, grade: 'L80', jt: 31, bottom: 9080,
                items: [['hangpack', 400], ['nipple', '^'], [{ pipe: 'tubing', len: 31 }, '^'], ['muleshoe', 'end']] }
        ],
        perfs: [[9200, 9260, 'Zone 1']], plugs: [['pbtd', 9500, 'PBTD']],
        forms: [['Cap shale', 9100, 'shale'], ['Gas sand', 9180, 'sand']] };
    function _surveyCtx(rows) {
        var W = G.WTS_wellbore;
        if (!W || typeof W.surveyMC !== 'function') return null;
        var s; try { s = W.surveyMC(rows); } catch (e) { s = null; }
        if (!s || !s.ok || typeof s.at !== 'function') return null;
        function at(md) { var a; try { a = s.at(md); } catch (e) { a = null; } return a || {}; }
        return { tvdAt: function (md) { var v = at(md).tvd; return _fin(v) ? v : null; }, incAt: function (md) { var v = at(md).inc; return _fin(v) ? v : null; } };
    }
    var SURVEY_D_FT = SURVEY_D.map(function (r) { return [r[0] / FT, r[1], r[2]]; });
    // two or three words beside the name where the examples are listed
    var WHAT = { a1: 'oil, natural flow', b2: 'oil, natural flow', c3: 'gas, seal assembly', d4: 'deviated, two zones', e5: 'dual strings', f6: 'electric pump', g7: 'gas lift', h8: 'offshore test string', i9: 'velocity string' };
    function _sample(k, spec, units, desc, fn, more) {
        var sv = more && more.survey;                                          // the sample's survey is the well path of the model it builds (plan section 18)
        return _kn(k, spec.name, Object.assign({ desc: desc, what: WHAT[k] || '', units: units, build: function () {
            var M = fn(spec);
            if (M && sv) M.survey = { rows: sv.map(function (r) { return { md_ft: r[0], inc_deg: r[1], azi_deg: r[2] }; }), source: 'typed' };
            return M;
        } }, more || {}));
    }
    var SAMPLES = {
        a1: _sample('a1', SPEC_A, 'ft', 'Oil producer, natural flow, with a liner below the production casing', _build),
        b2: _sample('b2', SPEC_B, 'm', 'Oil producer, natural flow, with a liner; laid out on round metres', _build),
        c3: _sample('c3', SPEC_C, 'm', 'Gas producer: flow couplings round the safety valve, a seal assembly in a permanent packer, a liner', _make),
        d4: _sample('d4', SPEC_D, 'm', 'Deviated producer with two zones, interval control valves and a gauge; TVD from its survey', _make,
            { survey: SURVEY_D_FT, ctx: function () { return _surveyCtx(SURVEY_D_FT); } }),
        e5: _sample('e5', SPEC_E, 'ft', 'Dual completion: a long and a short string producing two zones', _make),
        f6: _sample('f6', SPEC_F, 'm', 'Producer on an electric submersible pump', _make),
        g7: _sample('g7', SPEC_G, 'ft', 'Gas lift with side-pocket mandrels', _make),
        h8: _sample('h8', SPEC_H, 'ft', 'Offshore drill-stem test with tubing-conveyed guns on drill pipe', _make),
        i9: _sample('i9', SPEC_I, 'ft', 'Gas producer with a velocity string inside the tubing, hung below the safety valve', _make)
    };

    // ── rock types ─────────────────────────────────────────────────────────────────────────────────────────
    var ROCK_GROUPS = [_kn('clastic', 'Clastic rocks'), _kn('carbonate', 'Carbonates'), _kn('evaporite', 'Evaporites'), _kn('organic', 'Coal and organic rocks'),
                       _kn('igneous', 'Igneous and metamorphic rocks'), _kn('other', 'Other rocks')];
    var PATTERNS = [
        _kn('dots', '', { desc: 'small dots on a staggered grid' }), _kn('dots_sparse', '', { desc: 'a few small dots, widely and unevenly spaced' }),
        _kn('dots_coarse', '', { desc: 'larger dots on a staggered grid' }), _kn('dashes', '', { desc: 'short horizontal dashes in staggered rows' }),
        _kn('dash_long', '', { desc: 'long horizontal dashes in close rows' }), _kn('dash_bold', '', { desc: 'short thick horizontal dashes in staggered rows' }),
        _kn('dash_grid', '', { desc: 'short horizontal dashes on a square grid, not staggered' }), _kn('dotdash', '', { desc: 'rows of dots alternating with rows of short dashes' }),
        _kn('circles', '', { desc: 'small open circles in staggered rows' }), _kn('pebbles', '', { desc: 'small open circles and dots mixed, unevenly spaced' }),
        _kn('triangles', '', { desc: 'small open triangles in staggered rows' }), _kn('tri_solid', '', { desc: 'small solid triangles in staggered rows' }),
        _kn('bricks', '', { desc: 'brick bond: horizontal lines with staggered vertical joints' }), _kn('bricks_dot', '', { desc: 'brick bond with a dot in each brick' }),
        _kn('bricks_dash', '', { desc: 'brick bond with a short dash in each brick' }), _kn('bricks_circle', '', { desc: 'brick bond with a small circle in each brick' }),
        _kn('bricks_slant', '', { desc: 'brick bond with every other joint slanted' }), _kn('blocks', '', { desc: 'large open blocks in staggered rows' }),
        _kn('rhombs', '', { desc: 'brick bond with slanted joints (rhombs)' }), _kn('crosses', '', { desc: 'small plus signs in staggered rows' }),
        _kn('diag', '', { desc: 'thin diagonal lines' }), _kn('diag_cross', '', { desc: 'thin diagonal cross-hatching' }), _kn('solid', '', { desc: 'solid fill' }),
        _kn('solid_stripe', '', { desc: 'solid fill with thin light horizontal stripes' }), _kn('plus_x', '', { desc: 'plus signs and small x marks alternating' }),
        _kn('vees', '', { desc: 'small v marks in staggered rows' }), _kn('vee_dots', '', { desc: 'small v marks and dots alternating' }),
        _kn('waves', '', { desc: 'thin wavy horizontal lines' })
    ];
    PATTERNS.forEach(function (p) { delete p.name; });
    function _rock(k, name, group, pat) { var P = null; PATTERNS.forEach(function (p) { if (p.key === pat) P = p; }); return _kn(k, name, { group: group, pat: pat, desc: P ? P.desc : '' }); }
    var ROCKS = [
        _rock('sand', 'Sandstone', 'clastic', 'dots'), _rock('shale', 'Shale', 'clastic', 'dashes'),
        _rock('sandloose', 'Unconsolidated sand', 'clastic', 'dots_sparse'), _rock('grit', 'Coarse sandstone', 'clastic', 'dots_coarse'),
        _rock('silt', 'Siltstone', 'clastic', 'dotdash'), _rock('clay', 'Claystone', 'clastic', 'dash_long'), _rock('mudstone', 'Mudstone', 'clastic', 'dash_grid'),
        _rock('orgshale', 'Organic-rich shale', 'clastic', 'dash_bold'), _rock('conglom', 'Conglomerate', 'clastic', 'circles'), _rock('breccia', 'Breccia', 'clastic', 'triangles'),
        _rock('lime', 'Limestone', 'carbonate', 'bricks'), _rock('dolo', 'Dolomite', 'carbonate', 'rhombs'), _rock('sandlime', 'Sandy limestone', 'carbonate', 'bricks_dot'),
        _rock('marl', 'Marl', 'carbonate', 'bricks_dash'), _rock('oolite', 'Oolitic limestone', 'carbonate', 'bricks_circle'), _rock('dololime', 'Dolomitic limestone', 'carbonate', 'bricks_slant'),
        _rock('chalk', 'Chalk', 'carbonate', 'blocks'),
        _rock('salt', 'Salt', 'evaporite', 'crosses'), _rock('anhy', 'Anhydrite', 'evaporite', 'diag'), _rock('gyp', 'Gypsum', 'evaporite', 'diag_cross'),
        _rock('coal', 'Coal', 'organic', 'solid'), _rock('lignite', 'Lignite', 'organic', 'solid_stripe'),
        _rock('granite', 'Granite or basement', 'igneous', 'plus_x'), _rock('basalt', 'Basalt or volcanic rock', 'igneous', 'vees'), _rock('tuff', 'Tuff', 'igneous', 'vee_dots'),
        _rock('meta', 'Metamorphic rock', 'igneous', 'waves'),
        _rock('chert', 'Chert', 'other', 'tri_solid'), _rock('drift', 'Glacial drift or overburden', 'other', 'pebbles')
    ];

    // ── the device library (wtspref_schem_lib) ─────────────────────────────────────────────────────────────
    // {v:1, next, items:[{id, type:'asm'|'tpl', name, rows, note, size_in, kind, t}], alias:[[name, kind], …] (oldest first)}. Every change
    // reads the record, changes it and writes it once through WTS_lsSet; reading never writes. Rows are kept without ids, group tags or
    // serial numbers (a kept assembly is a pattern, not the parts of one run).
    var LIB_KEY = 'wtspref_schem_lib', LIB_V = 1, LIB_MAX = 60, ITEM_MAX = 20000, ALIAS_MAX = 200, FORMAT = 'wts-schem-lib';
    var KIND_RE = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/, OPT_RE = /^[A-Za-z][A-Za-z0-9_]{0,23}$/;
    var ROW_NUM = ['len_ft', 'od_in', 'id_in', 'jt_ft', 'wt_ppf', 'rating_psi', 'sealBore_in'];
    var ROW_TEXT = ['name', 'grade', 'conn', 'topEnd', 'botEnd', 'material', 'equip', 'maker', 'partNo', 'pen', 'state', 'label'];
    function _text(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 80) : ''; }
    function _cleanLibRow(r) {
        if (!_isObj(r) || typeof r.kind !== 'string' || !KIND_RE.test(r.kind)) return null;
        var o = { kind: r.kind };
        ROW_TEXT.forEach(function (k) { var t = _text(r[k], 80); if (t) o[k] = t; });
        if (!o.name) { var e = entry(r.kind); o.name = e ? e.name : r.kind; }
        if (!(_fin(r.len_ft) && r.len_ft >= 0)) return null;
        ROW_NUM.forEach(function (k) { if (k === 'len_ft') o.len_ft = r.len_ft; else if (_fin(r[k]) && r[k] > 0) o[k] = r[k]; });
        if (Array.isArray(r.lens_ft) && r.lens_ft.length && r.lens_ft.length <= 2000 && r.lens_ft.every(function (x) { return _fin(x) && x > 0; })) {
            o.lens_ft = r.lens_ft.slice(); o.count = r.lens_ft.length; o.len_ft = r.lens_ft.reduce(function (a, b) { return a + b; }, 0);
        } else if (_fin(r.count) && r.count >= 1 && Math.floor(r.count) === r.count) o.count = r.count;
        var note = _text(r.note, 500); if (note) o.note = note;
        if (r.barrier === 'P' || r.barrier === 'S') o.barrier = r.barrier;
        if (r.lenNom === true) o.lenNom = true;
        if (_isObj(r.opts)) {
            var op = {}, any = false;
            Object.keys(r.opts).forEach(function (k) { var v = r.opts[k]; if (!OPT_RE.test(k)) return; if (typeof v === 'string') { v = _text(v, 200); if (!v) return; } else if (!(_fin(v) || v === true)) return; op[k] = v; any = true; });
            if (any) o.opts = op;
        }
        return o;
    }
    function _cleanItem(x) {
        if (!_isObj(x) || (x.type !== 'asm' && x.type !== 'tpl')) return { error: _err('BAD_KIND', 'A library item is a kept assembly or an own template.') };
        var name = _text(x.name, 80).replace(/\s+/g, ' ');
        if (!name) return { error: _err('BAD_KIND', 'A library item needs a name.') };
        if (!Array.isArray(x.rows) || !x.rows.length) return { error: _err('BAD_KIND', '"' + name + '" has no rows.') };
        var rows = [];
        for (var i = 0; i < x.rows.length; i++) { var r = _cleanLibRow(x.rows[i]); if (!r) return { error: _err('BAD_KIND', 'Row ' + (i + 1) + ' of "' + name + '" is not a row.') }; rows.push(r); }
        var it = { id: (typeof x.id === 'string' && /^u[0-9]{1,6}$/.test(x.id)) ? x.id : null, type: x.type, name: name, rows: rows, note: _text(x.note, 300),
                   size_in: (_fin(x.size_in) && x.size_in > 0) ? x.size_in : null, kind: _text(x.kind, 24), t: _fin(x.t) ? x.t : null };
        if (JSON.stringify(it).length > ITEM_MAX) return { error: _err('TOO_BIG', '"' + name + '" is larger than ' + (ITEM_MAX / 1000) + ' kB: keep fewer rows in one item.') };
        return { item: it };
    }
    function _ls() {
        try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; } catch (e) { /* no storage */ }
        try { return G.localStorage || null; } catch (e2) { return null; }
    }
    function _libRead() {
        var st = _ls(), txt = null, x = null;
        try { txt = (st && typeof st.getItem === 'function') ? st.getItem(LIB_KEY) : null; } catch (e) { txt = null; }
        try { x = typeof txt === 'string' && txt ? JSON.parse(txt) : null; } catch (e2) { x = null; }
        var rec = { v: LIB_V, next: 1, items: [], alias: [] };
        if (!_isObj(x) || x.v !== LIB_V) return rec;
        var seen = {}, maxN = 0;
        (Array.isArray(x.items) ? x.items : []).slice(0, LIB_MAX).forEach(function (raw) {
            var c = _cleanItem(raw); if (!c.item || !c.item.id || seen[c.item.id]) return;
            seen[c.item.id] = 1; maxN = Math.max(maxN, +c.item.id.slice(1)); rec.items.push(c.item);
        });
        rec.next = Math.max(_fin(x.next) && x.next >= 1 ? Math.floor(x.next) : 1, maxN + 1);
        var al = {};
        (Array.isArray(x.alias) ? x.alias : []).forEach(function (p) {
            if (!Array.isArray(p) || p.length !== 2) return;
            var n = _norm(p[0]), k = typeof p[1] === 'string' ? p[1] : '';
            if (!n || n.length > 80 || !entry(k)) return;
            if (al[n]) rec.alias = rec.alias.filter(function (q) { return q[0] !== n; });
            al[n] = 1; rec.alias.push([n, k]);
        });
        if (rec.alias.length > ALIAS_MAX) rec.alias = rec.alias.slice(rec.alias.length - ALIAS_MAX);
        return rec;
    }
    function _libWrite(rec) {
        var ok = false;
        try {
            if (!rec.items.length && !rec.alias.length) ok = typeof G.WTS_lsRemove === 'function' && G.WTS_lsRemove(LIB_KEY) !== false;
            else ok = typeof G.WTS_lsSet === 'function' && G.WTS_lsSet(LIB_KEY, JSON.stringify({ v: LIB_V, next: rec.next, items: rec.items, alias: rec.alias })) !== false;
        } catch (e) { ok = false; }
        return ok ? null : { ok: false, error: _err('STORAGE', 'The library could not be saved on this device (storage is full or not available).') };
    }
    function _sameName(a, b) { return _norm(a) === _norm(b); }
    function _now(o) { return (o && _fin(o.now)) ? o.now : Date.now(); }
    var userLib = {
        KEY: LIB_KEY, VERSION: LIB_V, MAX_ITEMS: LIB_MAX, MAX_ITEM_BYTES: ITEM_MAX, MAX_ALIAS: ALIAS_MAX, FORMAT: FORMAT,
        read: function () { return _copy(_libRead()); },
        list: function (type) { return _copy(_libRead().items.filter(function (it) { return !type || it.type === type; })); },
        get: function (id) { var it = _libRead().items.filter(function (x) { return x.id === id; })[0]; return it ? _copy(it) : null; },
        // save(item, {replace, now}): a new item, or the item with the same id; the same type and name as another item is a conflict unless
        // replace:true (that item is replaced and keeps its id)
        save: function (item, o) {
            o = o || {};
            var c = _cleanItem(item); if (c.error) return { ok: false, error: c.error };
            var rec = _libRead(), it = c.item, i, at = -1, twin = null;
            for (i = 0; i < rec.items.length; i++) {
                if (it.id && rec.items[i].id === it.id) at = i;
                else if (rec.items[i].type === it.type && _sameName(rec.items[i].name, it.name)) twin = rec.items[i];
            }
            if (twin && !o.replace) return { ok: false, error: _err('CONFLICT', 'The library already holds "' + twin.name + '": replace it, or choose another name.'), conflict: { id: twin.id, name: twin.name } };
            if (twin) { if (at >= 0) rec.items.splice(at, 1); at = rec.items.indexOf(twin); it.id = twin.id; }
            if (at < 0 && it.id && !twin) it.id = null;
            if (at < 0 && rec.items.length >= LIB_MAX) return { ok: false, error: _err('TOO_BIG', 'The library holds up to ' + LIB_MAX + ' items: remove one first.') };
            if (!it.id) it.id = 'u' + (rec.next++);
            it.t = _now(o);
            if (at >= 0) rec.items[at] = it; else rec.items.push(it);
            var w = _libWrite(rec); return w || { ok: true, item: _copy(it) };
        },
        remove: function (id) {
            var rec = _libRead(), n = rec.items.length;
            rec.items = rec.items.filter(function (x) { return x.id !== id; });
            if (rec.items.length === n) return { ok: false, error: _err('NO_ROW', 'There is no library item "' + _text(id, 20) + '".') };
            return _libWrite(rec) || { ok: true };
        },
        rename: function (id, name) {
            var it = userLib.get(id); if (!it) return { ok: false, error: _err('NO_ROW', 'There is no library item "' + _text(id, 20) + '".') };
            it.name = name; return userLib.save(it);
        },
        exportText: function (ids) {
            var items = _libRead().items.filter(function (x) { return !Array.isArray(ids) || ids.indexOf(x.id) !== -1; }).map(function (x) {
                var o = { type: x.type, name: x.name, rows: x.rows }; if (x.note) o.note = x.note; if (x.size_in !== null) o.size_in = x.size_in; if (x.kind) o.kind = x.kind; return o;
            });
            return JSON.stringify({ format: FORMAT, v: LIB_V, items: items }, null, 1);
        },
        // importText(text, {answer:'replace'|'keep'|'both', now}): a file of exportText. A name already in the library is a conflict: without an
        // answer nothing is written and the names are returned; replace = the file's item replaces it, keep = the library's stays, both =
        // the file's item is added as "Name (2)"
        importText: function (text, o) {
            o = o || {};
            var x = null; try { x = JSON.parse(String(text == null ? '' : text)); } catch (e) { x = null; }
            if (!_isObj(x) || x.format !== FORMAT || !Array.isArray(x.items)) return { ok: false, error: _err('BAD_FORMAT', 'This is not a library file of the schematic builder.') };
            if (!(_fin(x.v) && x.v >= 1 && x.v <= LIB_V)) return { ok: false, error: _err('BAD_FORMAT', 'This library file was written by a newer version of the app.') };
            var rec = _libRead(), add = [], skipped = [], conflicts = [];
            x.items.forEach(function (raw, i) {
                var c = _cleanItem(_isObj(raw) ? Object.assign({}, raw, { id: null }) : raw);
                if (c.error) { skipped.push('item ' + (i + 1) + ': ' + c.error.text); return; }
                var twin = rec.items.filter(function (q) { return q.type === c.item.type && _sameName(q.name, c.item.name); })[0];
                if (twin) conflicts.push(twin.name);
                add.push({ it: c.item, twin: twin || null });
            });
            if (conflicts.length && ['replace', 'keep', 'both'].indexOf(o.answer) === -1) {
                return { ok: false, error: _err('CONFLICT', 'The library already holds ' + conflicts.length + (conflicts.length === 1 ? ' item' : ' items') + ' of the same name: replace, keep or add both.'),
                         conflicts: conflicts, added: 0, replaced: 0, kept: 0, skipped: skipped };
            }
            var added = 0, replaced = 0, kept = 0, t = _now(o);
            add.forEach(function (a) {
                var it = a.it; it.t = t;
                if (a.twin && o.answer === 'keep') { kept++; return; }
                if (a.twin && o.answer === 'replace') {
                    // the twin by its id at apply time: an earlier item of this file may have replaced it already; then this one is added as "Name (k)"
                    var at = -1; for (var j = 0; j < rec.items.length; j++) if (rec.items[j] === a.twin) at = j;
                    if (at >= 0) { it.id = a.twin.id; rec.items[at] = it; replaced++; return; }
                }
                // a name already taken (the library's item kept with 'both', or an item met earlier in this file): the next free "Name (k)"
                if (rec.items.some(function (q) { return q.type === it.type && _sameName(q.name, it.name); })) {
                    var k = 2, base = it.name.slice(0, 74);
                    while (rec.items.some(function (q) { return q.type === it.type && _sameName(q.name, base + ' (' + k + ')'); })) k++;
                    it.name = base + ' (' + k + ')';
                }
                it.id = 'u' + (rec.next++); rec.items.push(it); added++;
            });
            if (rec.items.length > LIB_MAX) return { ok: false, error: _err('TOO_BIG', 'The library would hold ' + rec.items.length + ' items; it holds up to ' + LIB_MAX + '. Nothing was imported.') };
            if (added || replaced) { var w = _libWrite(rec); if (w) return w; }
            return { ok: true, added: added, replaced: replaced, kept: kept, skipped: skipped, conflicts: conflicts };
        },
        // an own template fitted to a bottom depth: the free runs of pipe (no measured joints) take up the difference in the share of
        // their kept lengths; tools and measured runs keep their lengths
        templateRows: function (id, M, sid, o) {
            o = o || {};
            var it = userLib.get(id); if (!it || it.type !== 'tpl') return null;
            var s = sid ? _string(M, sid) : null, top = s ? s.top_ft : 0, bot = _fin(o.bottom_ft) ? o.bottom_ft : (s && s.rows.length ? _bottom(s) : null);
            if (!(_fin(bot) && bot > top + EPS)) return null;
            var free = 0, fixed = 0;
            it.rows.forEach(function (r) { var e = entry(r.kind); if (e && e.pipe && !r.lens_ft) free += r.len_ft; else fixed += r.len_ft; });
            var room = bot - top - fixed;
            if (free <= EPS ? Math.abs(room) > EPS : room <= EPS) return null;
            return it.rows.map(function (r) {
                var e = entry(r.kind), x = _copy(r);
                if (e && e.pipe && !r.lens_ft) { x.len_ft = r.len_ft * room / free; if (_fin(x.jt_ft) && x.jt_ft > 0) x.count = Math.max(1, Math.round(x.len_ft / x.jt_ft)); }
                return x;
            });
        },
        // the alias memory of pasted tally names: name → catalogue kind; ≤ 200, the oldest goes first; a name set again moves to the end
        alias: {
            get: function (name) { var n = _norm(name), a = _libRead().alias; for (var i = 0; i < a.length; i++) if (a[i][0] === n) return a[i][1]; return null; },
            set: function (name, kind) {
                var n = _norm(name);
                if (!n || n.length > 80) return { ok: false, error: _err('BAD_KIND', 'A name of 1 to 80 characters is needed.') };
                if (!entry(kind)) return { ok: false, error: _err('BAD_KIND', 'There is no catalogue item "' + _text(kind, 32) + '".') };
                var rec = _libRead();
                rec.alias = rec.alias.filter(function (q) { return q[0] !== n; }); rec.alias.push([n, kind]);
                if (rec.alias.length > ALIAS_MAX) rec.alias = rec.alias.slice(rec.alias.length - ALIAS_MAX);
                return _libWrite(rec) || { ok: true };
            },
            remove: function (name) {
                var n = _norm(name), rec = _libRead(), k = rec.alias.length;
                rec.alias = rec.alias.filter(function (q) { return q[0] !== n; });
                if (rec.alias.length === k) return { ok: false, error: _err('NO_ROW', 'No alias "' + _text(name, 40) + '".') };
                return _libWrite(rec) || { ok: true };
            },
            list: function () { return _libRead().alias.map(function (q) { return { name: q[0], kind: q[1] }; }); }
        }
    };

    var NS = G.WTS_schem_lib = G.WTS_schem_lib || {};
    // the templates a page offers: a template with a feature flag only while WTS_schem.FEATURES[flag] is true (plan D12; the velocity
    // string waits for a drawing of a string inside a string), read at call time
    NS.templateKeys = function () {
        var F = (G.WTS_schem && G.WTS_schem.FEATURES) || {};
        return Object.keys(TEMPLATES).filter(function (k) { var f = TEMPLATES[k].feature; return !f || F[f] === true; });
    };
    NS.CATS = CATS; NS.ENTRIES = ENTRIES; NS.FIELDS = FIELDS; NS.LAYOUTS = LAYOUTS; NS.TEMPLATES = TEMPLATES; NS.SAMPLES = SAMPLES;
    NS.ROCKS = ROCKS; NS.ROCK_GROUPS = ROCK_GROUPS; NS.PATTERNS = PATTERNS;
    NS.find = find; NS.entry = entry; NS.byCat = byCat; NS.search = search; NS.pipeSpec = pipeSpec; NS.likeText = likeText; NS.sizes = sizes; NS.fits = fits;
    NS.userLib = userLib;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var L = G.WTS_schem_lib, fails = [];
    function eq(a, b, what) { if (a !== b) fails.push(what + ': ' + a + ' vs ' + b); }
    eq(Object.keys(L.ENTRIES).length >= 140, true, 'entries');
    eq((L.find('pkr')[0] || {}).key, 'packer', 'find pkr');
    eq((L.find('packet')[0] || {}).how, 'fuzzy', 'find packet');
    eq(L.find('tub').length >= 2, true, 'tub is ambiguous');
    eq(L.entry('nope'), null, 'unknown entry');
    var seen = {};
    Object.keys(L.ENTRIES).forEach(function (k) {
        var e = L.ENTRIES[k];
        ['od_in', 'id_in', 'rating_psi', 'wt_ppf'].forEach(function (f) { if (f in e) fails.push(k + ' carries ' + f + ' (plan D7)'); });
        [e.name].concat(e.syn || []).forEach(function (s) {
            var n = String(s).toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[-_\/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
            if (seen[n] && seen[n] !== k) fails.push('"' + s + '" belongs to ' + seen[n] + ' and ' + k);
            seen[n] = k;
        });
        (e.syn || []).forEach(function (s) { if (s !== s.toLowerCase()) fails.push(k + ' synonym not lower case: ' + s); });
    });
    Object.keys(L.TEMPLATES).forEach(function (k) { var p = L.TEMPLATES[k].plan(null, null, { bottom_ft: 9000, metric: false }); if (!p.ok) fails.push('template ' + k + ': ' + p.error.text); });
    Object.keys(L.LAYOUTS).forEach(function (k) { if (!L.LAYOUTS[k].build({ metric: true }).ok) fails.push('layout ' + k); });
    if (fails.length && typeof console !== 'undefined') console.error('[schem-lib self-test] FAILED:\n  ' + fails.join('\n  '));
})();
