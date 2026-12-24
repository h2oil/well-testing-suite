// prism-build/tests/_schem-shapes.js — release 6.0 "Well Schematic Builder" — FROZEN contract fixture (docs/WELL-SCHEMATIC-PLAN.md).
// Plain data only. Written at the 6.0 Wave 0, then frozen: a lane that needs a contract change asks the lead (plan record, VERSION bump,
// new hash in schem-shapes.test.js). Field units inside: ft (depths, lengths), in (diameters), lb/ft, psi. A depth authored in metres is
// written as <metres> / 0.3048 (plan D2). Every number below is our own arithmetic on the plan's rules or plain example input;
// pipe sizes are rows of WTS_tubulars (plan D7). No expected value in this file was copied from engine output.
//
// What is pinned and what is not:
//   - codes, op names, keys, depths, row lists and note codes are pinned; the rows each TOOK / SLID / PUSHED note names are pinned;
//   - message and preview WORDING is never pinned (only the kind of a preview line and its code);
//   - the catalogue grows in wave 1, so passing PHRASES use the full names of the twelve wave-0 entries (or "packer", the plan's own
//     example) and candidate lists are "include", never "equal"; short forms (pkr, ssd, weg …) are not frozen here;
//   - note codes are compared as SETS (their order is not part of the contract).
//
// Decisions taken at Wave 0 where the plan is silent (each is also in the Wave-0 report as an open question for the lead):
//   D-a  (schem-3, plan v2; review fix 2026-12-21) PUSHED and SLID name the rows that moved without being asked, found by comparing every
//        row, as it is before rule 8 merges runs, with where it was before the operation (a row that changed length — it gave length or
//        took up length — did not move): PUSHED = the trailing block of rows that moved by the same amount as the string bottom (in mode
//        push: every row that moved, also a row between two deleted blocks, PL-96), SLID = every other row that moved (the rows between the
//        change and the run that gave or took up the length; the rows a moveBy passes). A run that moved and then took in the run below it
//        (rule 8) is named with its own move (PL-97, PL-99); a run that moved and then merged into a run that did not move, or into a row
//        the operation put in, is not named: the MERGED note says it (PL-28, PL-45, PL-98). When the string bottom moved without being
//        asked and no row is named, one PUSHED note with ids [] says so (an insert at the exact string bottom, a deleted last run, a run
//        that merged after it was pushed). Rule 2 says EXTENDED only; setBottom moves the bottom as asked and PUSHED names the rows below
//        the run it changed. Rows that only merged are not counted.
//   D-b  Rule 2: the LAST ROW must be a pipe run without measured joints and of S.pipe's spec (plan v2: kind, OD, ID, weight, grade,
//        connection, joint length; blank = blank) to be lengthened; a string that ends with a tool, a measured run or a run of another
//        size (a tapered string, PL-64), or has no rows, gets a new run of S.pipe from its bottom down to md.
//   D-c  "usable S.pipe" = S.pipe.kind is a catalogue entry with pipe:true. Its OD / ID / weight may be blank (plan D7: a size is
//        never invented; "tubing to 3000 m" with no size gives a run of blank size).
//   D-d  SNAPPED (rule 4) is emitted only when the landed depth differs from the asked depth by more than EPS (not pinned below).
//   D-e  Rule 8 merges two adjacent unmeasured pipe runs only when they are equal in every field except id, len_ft and count
//        (the plan's spec fields and also name, grp, note …), so a merge never loses information.
//   D-f  (plan v2 section 17) Freed length (a delete, a shorter row; mode fit): the free pipe run directly BELOW the gap, else directly
//        ABOVE it (nothing else moves), else the nearest free run below (the rows between slide up, SLID), else the rows below move up
//        (PUSHED). Never a run further above (PL-47, PL-48, PL-49). For an edited row the gap is under it: the run above it is never
//        "directly above the gap" (PL-88). deleteRows takes each block of neighbouring rows as one gap, the lowest block first (PL-71).
//   D-g  (plan v2 section 17) setBottom lengthens or shortens the LAST free pipe run; the rows below it move with the bottom (PUSHED).
//        A run that would become shorter than EPS gives WOULD_CUT, whose rows = the rows down to that run that lie wholly below E (= md
//        less the length of the rows below the run) or that straddle E and are not a free run (PL-36, PL-37, PL-40). Without a free run:
//        lengthening adds a run of S.pipe after the last pipe run (at the end when there is none; PL-43, an empty string), shortening is
//        WOULD_CUT with the same rule (PL-42; measured joints never give length).
//   D-h  ids: one counter M.next for every kind of item; prefixes in SHAPE.idPrefix (the plan lists 'k1' without saying whether it
//        is a plug or a mark: plug = k, mark = m).
//   D-i  A device write that fails answers STORAGE (now also in CODES.opErrors, plan v2). LOCKED is also answered when the stored record
//        was written by a newer model version (it is never overwritten).
//   D-j  stats (first six, wave 0): td = the deeper of openHole.td_ft and deepestShoe (null when neither exists);
//        deepestShoe = deepest bottom of a role 'casing' string (null when none); stringBot = deepest bottom of a role 'tubing'
//        string (null when none); tools = rows of every string whose catalogue entry is not pipe:true; lines = M.lines.length;
//        checksOpen = null until WTS_schem.checks exists (wave 1) — EXPECT pins null for wave 0, not a stand-in number.
//   D-k  A size typed with a TOOL ("packer 9-5/8 at 2500 m") is a nominal size, not an OD: it is kept in row.opts.size_in and the
//        row's od_in / id_in stay blank. A size typed with a pipe item or a string command selects the pipe (WTS_tubulars row when
//        the weight is unambiguous, else the OD only).
// Added at the wave-0 review (2026-12-21; schem-2):
//   D-l  A line is never lost without a word: a line that ended on a pipe run which merged into the run above ends on that run; a
//        line whose end row (or string) is gone is removed and named in a LINE_REMOVED note (a code added after the plan's nine).
//   D-m  Limits (2,000 rows a string, 40 strings, 500 items a list, 2,000 measured joints, 60 notes): an operation that would pass
//        one is refused with TOO_BIG; normalize reports a cut as a TOO_BIG fix and store.read() answers null for a record it would
//        have to cut (plan D3: refused, never truncated).
//   D-n  The page's extension api also hands a module the depth under a pointer and the drop entry: EXT_API mdAt(clientX, clientY)
//        → {sid, md} | null and dropAt(item | {id}, md, {sid, mode}) → WTS_schem_page.dropAt (drag from the library rail, plan D6).
//   D-o  layout().labels[] = {id, sid, type, x, y, anchorX, anchorY, text, text2, n}: type 'row' | 'perf' | 'plug' | 'mark' | 'form'
//        (formation tops are named) | 'shoe' (narrow layout only) | 'more' (the count line); n = how many rows a grouped label stands
//        for. With o.height in 'fit' no label is drawn outside the picture: the second lines go first, then a run of one name close
//        together becomes "Name ×n", then the least important labels give way to one count line. Below o.width 480 px the narrow
//        layout (thin ruler and rock strip, no shoe column: the shoes are named in the label column); from 280 px the SVG is never
//        wider than o.width (DR11).
// Added at the plan-v2 amendment (2026-12-21; schem-3, plan section 17):
//   D-p  A note is {code, text, ids, by_ft} with the keys of SHAPE.noteKeys for its code; ids are row ids of the RESULT (a row that
//        merged is named by the run it merged into; a row that is gone is not named); by_ft: TOOK = the change of that run's length
//        (negative: it gave), SLID / PUSHED = the move of the rows named (positive = down), EXTENDED = the length added, SNAPPED /
//        OCCUPIED = achieved depth − asked depth (both depths are also in the text; ids = the placed row). One TOOK note per run, one
//        SLID / PUSHED note per distance (split into several notes when the names do not fit in 300 characters: every row is named).
//   D-q  TOOK (mode fit) names a free pipe run shortened to make room for rows added or lengthened above it — also the lower part of a
//        split run when it is longer than the item (it gives and stays: PL-09). Not named: a lower part used up or removed (the SPLIT
//        note says so: PL-11, PL-12), a run that merged with a row the operation put in (the placed pipe and the giver became one run:
//        PL-29, PL-81), and the run that takes up a removed length (removal branches 1–2 move nothing and say nothing: PL-44, PL-47).
//   D-r  The mode of an operation: opts.mode 'fit' | 'push', else M.view.keep (true = fit, the default). deleteRows also reads
//        {keepDepths: true | false} as fit | push (PL-68, PL-69). moveTo is deleteRows (fit) then placeAt (fit) whatever the mode
//        (PL-66); moveBy and setBottom do not depend on it.
//   D-s  updateRow changes the length with len_ft, count (count × joint length) and lens_ft (their sum): the difference follows the
//        rule (PL-83 … PL-91, PL-93). A new jt_ft re-derives the count and keeps the length (PL-92).
//   D-t  Model additions (plan v2): surface (null), view.keep (true), view.numbers (true), view.tvd (false), asmNext (1). A record
//        without them reads with these defaults and no repair is reported; a value of the wrong type is reported and replaced.
//   D-u  codes(M) (plan v2 section 4.2; built at the amendment, listed in the wave-1 API): the catalogue entry's abbr, else the initials
//        of the entry name (else of the kind), + an ordinal that counts per code within the string (two entries with the same
//        abbreviation share the count); a hyphen before the ordinal when the abbreviation ends in a digit. Unique within a string;
//        another string counts from 1 again.
// Added at wave 1 by lane L1 (plan section 17.2):
//   D-v  (17.2 (9)) Rule 2 keeps the string's end assembly last: the end items at the end of the string (the drawing module's symbol info
//        end:'bot' for the entry's symbol; without that info a fixed list: guide, shoe and bull plug symbols, a mule shoe, a float shoe on
//        casing) stay below; D-b applies to the last row above them, the item goes in after it, and the end items move down with the new
//        bottom (PUSHED names them). A depth on or inside the end items is rule 5 / 6 as before (PL-107, PL-108). PL-05 changed; PL-101 …
//        PL-108 and bases P15 … P18 added. Corrected at the wave-1 review (L1-V1; plan 17.2 (9) "float equipment on casing"): on a casing
//        string the end assembly is the whole shoe track — from the uppermost float equipment row (catalogue floatEq; without the flag the
//        collar symbol or the float / landing collar words) when only float equipment, end items and pipe runs lie below it; the float
//        collar itself stays no END_NOT_LAST end item (kindInfo.endItem false). setBottom lengthens or shortens the last free run ABOVE
//        the end assembly (a new run goes in directly above it). Cases L1.SHOETRACK.
//   D-w  (schem-4) The wave-1 contract of 49-calc-schem-checks.js and the model's wave-1 additions is key L1: two note codes (PERF_LEFT:
//        removeString names the perforation intervals its casing held, ids = perforation ids; IMPORTED: wp.importFrom says what it read,
//        ids = the strings it made — kept out of CODES.opNotes, whose list the wave-0 test pins), the further functions and ops, the check /
//        fix / fit / diff / revision / hand-off shapes, the severity of every check, the op of every fix, and the full statistics and checks
//        of the two fixed wells by hand. Capacities are written as terms of WTS_tubulars.capacity(id) × length and
//        annularCapacity(casing ID, OD) × length (the test evaluates them; never a copy of the constant); lengths in the well's unit.
//        EXPECT.stats keeps the wave-0 six with checksOpen null: the model file alone, without the checks file.
//   D-x  (schem-4, wave-1 review L1-V4) A third L1 note code KIND_SET: applyTemplate makes a tubing string the template's kind when the
//        template is for a work string and the string is production tubing (or the other way round; long / short stay), ids = [the string].
// Added at the wave-1 merge (integration, 2026-12-22; schem-5, plan section 18):
//   D-y  M.survey: null, or {rows:[{md_ft, inc_deg, azi_deg | null}], source}. A blank azimuth is stored blank and is no repair; one rule
//        (WTS_schem.surveyRows) says what is used for it: the azimuth of the inclined station before it, else of the first one below it, else north.
//        normalize repairs a stored survey and says so (rows without a depth or an inclination dropped, sorted by depth, a second row at one
//        depth dropped); op.setSurvey takes a survey whole or refuses it with error.row, and changes nothing. A survey is one item of rev.diff,
//        type and id 'survey'. view.mode 'simple' | 'true' (default simple) and view.planInset (default true). A record without these keys reads
//        with the defaults and no repair is reported (D-t).
//   D-z  ctxFromSurvey answers the ctx.path of the True view: the keys of L1.ctx, for kind 'mc' also L1.ctxMc; at(md) → L1.ctxAt; at is null for kinds 'tvd'
//        and 'vertical' (no direction). ctxOf(M) → L1.ctxOf, the ctx every engine takes. A catalogue entry's own end ('top' | 'bot' | absent) wins
//        over the symbol info for end items (kindInfo.end / endItem). FEATURES.velocityTemplate false: applyTemplate refuses a template whose
//        feature flag is not true (BAD_KIND) and WTS_schem_lib.templateKeys() leaves it out.
// Added at the wave-2 merge (integration, 2026-12-22; schem-6, plan section 17.5):
//   D-ab view.exag: the diameter factor of the True view, null (automatic) or a number above 0 and up to 1,000. sheet.views: '' (the drawing sheet and
//        the report follow view.mode) or 'simple' | 'true' | 'both'; sheet.survey (default true) prints the survey table. A record without these
//        keys reads with the defaults and no repair is reported (D-t). Row field maker (text, 80 characters). applyFix(M, check, {fmt}) hands the
//        number format to the operation of the fix. API_W2: the namespaces of the wave-2 engines; EXT_W2: the modules of WTS_schem_ext.
// Added at the string inside the tubing (2026-12-22; schem-7, plan section 19):
//   D-ac S.in on a string of role tubing: the id of the string it hangs in or is run through; written only when set, never on casing, one level (a host has no
//        `in`). normalize drops one that names no string, itself, a casing or a string that is inside another one (BAD_KIND) and puts strings with `in`
//        last; depths and sizes are not judged there. Only `in` counts for checks, fit, volumes and the hand-off; S.nest also answers a string that fits by its
//        pipe sizes (how 'size'), for the drawing and the note INNER_ASK. stats().inner, fitAt().host and fitAt().unknown are present only for wells /
//        strings with `in`, so every other well keeps its exact output (gate INN9, tests/_schem-inner-base.js). The codes count on through the inner
//        strings (plan 17.7), so host LN1, string inside it LN2. fitAt().host is null for a row that stands below the host, in the casing. The contract is
//        key INNER; HOST_GONE joins the note codes of L1; the base models with their numbers by hand are in tests/_schem-inner.js.
// Added at the merge of the lanes of section 19 (2026-12-22; schem-8):
//   D-ad op.setEnd(M, sid, md, {fmt}): the end of a string inside the tubing for the page and the typed line (the deepest free run longer than 2.5 joints
//        changes); a string on its own: setBottom. Phrase IX-13 is "tubing to 7700": 7,500 ft would cut the packer of A-1 (WOULD_CUT, rule 4.3). A string
//        inside another one adds: layout().labels[] type 'inner'; legend().inside true; probe().strings[].inside = the id of the string around it, only
//        where it stands in it; the api keys drag.on(sid, md) and, on a dialog module, titleOf(api, arg); addstring arguments {inner, bot} and {edit};
//        WTS_schem_io.innerRows / innerFit / odName. All of them are absent for every other well.
// Release 6.1, Wave 0 (2026-12-24; schem-9, docs/V61-PLAN.md sections 3.1 to 3.4):
//   D-ae Optional keys: string.inject {set_psi: number above 0 | null} marks an injection string; it stands only on a string of kind work with `in`, else BAD_KIND in
//        an operation and a dropped key with a text in normalize. line.od_in, line.id_in, line.set_psi: numbers above 0, id_in < od_in, written only when given.
//        WTS_schem.INJECT = 1 says that the engine keeps them. New readers WTS_schem.injection(M, ctx) and WTS_schem.flowRuns(M, o); a well without the keys is as
//        in 6.0. Phrase IX-22 stays a refusal, now because it has no size (BAD_NUMBER, with the line that works).
'use strict';
module.exports = Object.freeze({
  VERSION: 'schem-9',

  // ── codes (plan sections 4.2, 8, 14 and 17) ──
  CODES: {
    opErrors: ['OUT_ABOVE', 'NO_PIPE', 'NO_STRING', 'NO_ROW', 'WOULD_CUT', 'BAD_DEPTH', 'BAD_LEN', 'BAD_KIND', 'BAD_ORDER', 'OVERLAP', 'TOO_BIG', 'LOCKED', 'STORAGE'],
    opNotes: ['EXTENDED', 'PUSHED', 'SNAPPED', 'OCCUPIED', 'SPLIT', 'MERGED', 'NOMINAL_LEN', 'TOOK', 'SLID', 'LINE_REMOVED'],   // LINE_REMOVED: D-l (wave-0 review)
    cmdErrors: ['EMPTY', 'UNKNOWN_VERB', 'UNKNOWN_ITEM', 'AMBIGUOUS', 'NO_DEPTH', 'BAD_NUMBER', 'BAD_UNIT', 'NO_TARGET', 'TVD_NO_SURVEY', 'OUT_OF_RANGE'],
    // the checks of 49-calc-schem-checks.js (wave 1, lane L1) in the order of plan section 14, then ROLE_MISMATCH (section 17, a note)
    checks: ['XOVER_MISSING', 'CONN_MISMATCH', 'TOO_WIDE', 'NOT_IN_CASING', 'OPENHOLE_IN_CASING', 'BELOW_TD', 'BELOW_PBTD', 'STRING_BELOW_SHOE', 'IN_PERFS',
      'ROW_NO_SIZE', 'ROW_NO_LEN', 'LEN_NOMINAL', 'LINE_NO_FEED', 'FEED_NOT_SET', 'VALVE_NO_LINE', 'NIPPLE_ORDER', 'HANGER_NOT_TOP', 'END_NOT_LAST', 'FLOAT_POS',
      'CASING_ORDER', 'HOLE_TOO_SMALL', 'CASING_TOO_BIG', 'TOC_BAD', 'LINER_LAP', 'PERF_NOT_CASED', 'PERF_ORPHAN', 'DUAL_STAGGER', 'DUAL_FIT', 'DUAL_LAND',
      'SERIAL_DUP', 'REF_MISSING', 'INFO_MISSING', 'ROLE_MISMATCH',
      'INNER_FIT', 'INNER_VALVE', 'INNER_BLOCKED', 'INNER_HANG', 'INNER_END', 'INNER_BEHIND', 'INNER_ASK']                 // plan section 19.5 (D-ac)
  },
  // store (plan D3 / D4; D-i above): one well-scoped key, one writer, one event on document
  STORE: { KEY: 'wts_schematic', CAP_BYTES: 400000, EVENT: 'wts:schematic-changed', errors: ['TOO_BIG', 'LOCKED', 'STORAGE'] },
  CONST: { VERSION: '1.0.0', CAP_BYTES: 400000, EPS: 1e-6 },
  FEATURES: ['sheet', 'shop', 'pictures', 'qr', 'wpSend', 'fullscreen', 'velocityTemplate'],   // WTS_schem.FEATURES keys, all booleans; the module files switch on what is built (wave 2: all but velocityTemplate)

  // ── the frozen symbol list (order matters) ──
  SYMBOL_KEYS: ['pipe', 'pup', 'coupling', 'xover', 'blast', 'flowcpl', 'perfpup', 'slotted', 'guide', 'bullplug', 'shoe', 'collar', 'generic', 'packer',
    'packer_ret', 'packer_dual', 'packer_swell', 'packer_inf', 'anchor', 'hanger_liner', 'hanger_tbg', 'bridgeplug', 'retainer', 'whipstock', 'seal', 'pbr',
    'expjoint', 'onoff', 'latch', 'nipple', 'nipple_nogo', 'plug', 'standing', 'checkv', 'shearout', 'sssv', 'sssv_wr', 'asv', 'injv', 'sleeve', 'icv', 'icd',
    'choke_dh', 'circsub', 'spm', 'glm', 'cim', 'esp_pump', 'esp_intake', 'esp_seal', 'esp_motor', 'esp_sensor', 'ytool', 'rodpump', 'rods', 'pcp', 'jetpump',
    'plunger', 'gasanchor', 'gauge', 'carrier', 'flowmeter', 'screen', 'screen_mesh', 'fracsleeve', 'toevalve', 'centralizer', 'dvtool', 'patch', 'tree',
    'wellhead', 'flowhead', 'bop', 'sstt', 'lubricator', 'tester', 'safetyjoint', 'jar', 'tcpgun', 'firinghead', 'shock', 'debris', 'marker', 'collars', 'bit',
    'motor', 'mwd', 'stab', 'dp', 'hwdp', 'reamer', 'ct', 'nozzle', 'ropesocket', 'stem', 'overshot', 'spear', 'junkbasket', 'magnet', 'mill', 'fish',
    'washpipe'],
  SYMBOLS_W0: ['pipe', 'pup', 'xover', 'packer', 'sssv', 'nipple', 'sleeve', 'guide', 'generic'],   // drawn natively at wave 0; every other key falls back to 'generic'

  // ── public API by namespace. fn.w0 = built at wave 0 (schem-shapes.test checks them); fn.w1 = wave 1 or later (checked by the
  //    integration test XS5, which the lead runs at the wave-1 merge). val = non-function members. Every name is listed once: a name
  //    built at wave 0 stays in w0 (symbols, HELP). codes is built at the plan-v2 amendment and listed in w1 (the brief's list). ──
  // A namespace is checked only when its source file is on disk (the page file belongs to the page lane).
  API: {
    WTS_schem: { file: '49-calc-schem-model.js',
      fn: { w0: ['blank', 'normalize', 'validate', 'clone', 'find', 'depths', 'at', 'casingAt', 'tally', 'stats'],
        w1: ['codes', 'checks', 'applyFix', 'ctxFromSurvey', 'ctxOf', 'surveyRows', 'linePath', 'protectors', 'nest', 'innerOf'] },
      val: { w0: { VERSION: 'string', CAP_BYTES: 'number', EPS: 'number', FEATURES: 'object', op: 'object', store: 'object' }, w1: { rev: 'object', wp: 'object' } } },
    'WTS_schem.op': { file: '49-calc-schem-model.js',
      fn: { w0: ['placeAt', 'insertRow', 'appendRow', 'moveTo', 'moveBy', 'deleteRows', 'duplicate', 'updateRow', 'setBottom', 'addJoints', 'group', 'ungroup',
        'addString', 'updateString', 'removeString', 'setOpenHole', 'addPerf', 'updatePerf', 'removePerf', 'addPlug', 'updatePlug', 'removePlug',
        'addForm', 'updateForm', 'removeForm', 'addMark', 'updateMark', 'removeMark', 'addLine', 'updateLine', 'removeLine',
        'setRef', 'setDoc', 'setView', 'setSheet', 'applyLayout', 'applyTemplate', 'insertAssembly'], w1: ['spaceOut', 'setSurface', 'setSurvey', 'addInner', 'setEnd'] },
      val: { w0: {}, w1: {} } },
    'WTS_schem.store': { file: '49-calc-schem-model.js', fn: { w0: ['read', 'write'], w1: [] }, val: { w0: { KEY: 'string' }, w1: {} } },
    'WTS_schem.rev': { file: '49-calc-schem-checks.js', fn: { w0: [], w1: ['issue', 'diff', 'next', 'restore'] }, val: { w0: {}, w1: {} } },
    'WTS_schem.wp': { file: '49-calc-schem-checks.js', fn: { w0: [], w1: ['importFrom', 'exportTo'] }, val: { w0: {}, w1: {} } },
    WTS_schem_fmt: { file: '40-calc-schem-fmt.js',
      fn: { w0: ['metric', 'dc', 'esc', 'lab', 'dv', 'fromDisp', 'fmt', 'num', 'cellText', 'depth', 'len', 'dia', 'sizeName', 'parseSize', 'unitWord', 'qty'], w1: [] },
      val: { w0: { CATS: 'array' }, w1: {} } },
    WTS_schem_lib: { file: '40-calc-schem-lib.js',
      fn: { w0: ['find', 'entry', 'byCat', 'search', 'pipeSpec', 'sizes'], w1: ['fits', 'templateKeys'] },
      val: { w0: { CATS: 'array', ENTRIES: 'object', LAYOUTS: 'object', TEMPLATES: 'object', SAMPLES: 'object', ROCKS: 'array' }, w1: { userLib: 'object' } } },
    WTS_schem_draw: { file: '49-calc-schem-draw.js',
      fn: { w0: ['map', 'radial', 'layout', 'svg', 'symbol'], w1: ['probe', 'legend', 'gallery', 'trueView'] },
      val: { w0: { SYMBOL_KEYS: 'array', symbols: 'object' }, w1: { symbolInfo: 'object', prim: 'object' } } },
    WTS_schem_cmd: { file: '49-calc-schem-cmd.js',
      fn: { w0: ['parse', 'plan'], w1: ['describe', 'complete', 'readTable', 'readTops', 'readJoints'] },
      val: { w0: { EXAMPLES: 'array', HELP: 'array' }, w1: {} } },
    // plan section 9 — the page lane's namespace (names as the plan lists them). dropAt serves drag and drop and the library click
    // (wave 2 lanes); the wave-0 shell may already have it.
    WTS_schem_page: { file: '49-calc-schem.js',
      fn: { w0: ['api', 'state', 'model', 'load', 'run', 'commit', 'select', 'view', 'undo', 'redo'], w1: ['dropAt'] },
      val: { w0: { test: 'object' }, w1: {} } }
  },
  // the engines of wave 2 (functions of each namespace the page modules and other files may call), and the modules with their slots
  API_W2: {
    WTS_schem_sheet: { file: '49-calc-schem-sheet.js', fn: ['build', 'print', 'raster', 'changes'] },
    WTS_schem_io: { file: '49-calc-schem-io.js', fn: ['pdf', 'toFile', 'fromFile', 'book', 'workbook', 'csv', 'fileName', 'save', 'copyPicture', 'innerRows', 'innerFit', 'odName'] },
    WTS_schem_shop: { file: '49-calc-schem-shop.js', fn: ['list', 'get', 'create', 'copy', 'remove', 'update', 'steps', 'release', 'revise', 'verify', 'insert', 'differs', 'resync', 'fromRows', 'sheet', 'book'] },
    WTS_qr: { file: '40-calc-schem-qr.js', fn: ['encode', 'capacity', 'svg', 'path'] }
  },
  EXT_W2: { lib: 'rail', row: 'side', rowmenu: 'menu:row', asmsave: 'dialog', tally: 'view:tally', tallypaste: 'dialog', well: 'dialog', wellmenu: 'menu:well', start: 'dialog', startmenu: 'menu:file',
    sheet: 'view:sheet', sheetfile: 'menu:file', shop: 'view:assemblies', checks: 'side', steps: 'side', addstring: 'dialog' },
  // the keys of the object WTS_schem_page.api() hands to every WTS_schem_ext module (plan section 9). The ext host is part of the wave-0
  // shell, so every key is wave 0; the page lane owns and tests the object (schem-shapes.test.js does not build a page).
  EXT_API: { w0: ['M', 'ctx', 'fmt', 'lib', 'sid', 'setSid', 'sel', 'select', 'view', 'setView', 'commit', 'preview', 'clearPreview', 'run', 'flash', 'open', 'close',
    'busy', 'ui', 'mdAt', 'dropAt'], w1: [] },   // mdAt / dropAt: D-n (wave-0 review)
  EXT_UI: ['esc', 'btn', 'field', 'table'],
  EXT_HOOKS: ['key', 'order', 'slot', 'title', 'html', 'bind', 'render', 'act', 'onModel'],
  EXT_SLOTS: ['rail', 'side', 'view:<name>', 'dialog', 'menu:<name>'],
  FMT_CATS: ['length', 'lengthSmall', 'pressure', 'torque', 'capacity', 'volume', 'mass', 'densityLiquid', 'temperature', 'linearMass'],
  // catalogue of the wave-0 slice: entry keys (= row kinds), which are pipe runs, and the symbol each one draws with
  LIB_W0: { keys: ['tubing', 'pup', 'xover', 'packer', 'sssv', 'nipple', 'sleeve', 'spm', 'guide', 'casing', 'liner', 'shoe'],
    pipe: ['tubing', 'casing', 'liner'],
    sym: { tubing: 'pipe', pup: 'pup', xover: 'xover', packer: 'packer', sssv: 'sssv', nipple: 'nipple', sleeve: 'sleeve', spm: 'spm', guide: 'guide',
      casing: 'pipe', liner: 'pipe', shoe: 'shoe' },
    layouts: 1, templates: 1, samples: ['Example well A-1', 'Example well B-2'], rocks: 6 },

  // ── shapes (plan section 4.1) ──
  SHAPE: {
    model: ['v', 'next', 'ref', 'strings', 'openHole', 'surface', 'survey', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'doc', 'sheet', 'view', 'revs', 'asm', 'asmNext', 'ignore'],
    ref: ['datum', 'name', 'elev_ft', 'gl_ft', 'water_ft', 'offshore'],
    string: ['id', 'role', 'kind', 'name', 'top_ft', 'pipe', 'hole_in', 'toc_ft', 'rows'],          // every key always present; hole_in / toc_ft null on role 'tubing'
    stringOptional: ['in', 'inject'], inject: ['set_psi'],                                           // only on a string inside another one (D-ac); inject: D-ae
    pipe: ['kind', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'],                            // every key always present; numbers null and texts '' when blank
    rowAlways: ['id', 'kind', 'name', 'len_ft'],
    rowOptional: ['od_in', 'id_in', 'jt_ft', 'count', 'lens_ft', 'wt_ppf', 'grade', 'conn', 'topEnd', 'botEnd', 'rating_psi', 'sealBore_in', 'material', 'equip',
      'partNo', 'serial', 'maker', 'pen', 'opts', 'state', 'label', 'note', 'grp', 'barrier', 'lenNom'],      // each omitted when empty
    openHole: ['dia_in', 'td_ft'],
    surface: ['kind', 'size', 'rating_psi', 'note'],                                                 // M.surface is null or this object (plan v2, D-t)
    survey: ['rows', 'source'], surveyRow: ['md_ft', 'inc_deg', 'azi_deg'],                                     // M.survey is null or this object (D-y); azi_deg null when blank
    perf: ['id', 'top_ft', 'bot_ft', 'spf', 'phase', 'status', 'name'],
    plug: ['id', 'kind', 'top_ft', 'bot_ft', 'name', 'note'],
    form: ['id', 'name', 'top_ft', 'bot_ft', 'rock'],
    mark: ['id', 'name', 'md_ft'],
    line: ['id', 'kind', 'name', 'sid', 'toRow', 'side', 'clamp', 'ch'], lineOptional: ['od_in', 'id_in', 'set_psi'],   // D-ae
    doc: ['title', 'no', 'by', 'chk', 'app', 'status', 'notes'],
    sheet: ['paper', 'land', 'parts', 'views', 'survey'],
    sheetParts: ['rows', 'casing', 'lines', 'rock', 'notes', 'checks'],
    view: ['labels', 'line2', 'shoes', 'marks', 'rock', 'scale', 'barriers', 'theme', 'keep', 'numbers', 'tvd', 'mode', 'planInset', 'exag'],
    idPrefix: { string: 's', row: 'r', perf: 'p', plug: 'k', form: 'f', mark: 'm', line: 'l', group: 'g', asm: 'a' },
    enums: {
      datum: ['RKB', 'KB', 'DF', 'GL', 'MSL'], role: ['casing', 'tubing'],
      casingKinds: ['conductor', 'surface', 'intermediate', 'production', 'liner', 'tieback', 'slotted'], tubingKinds: ['tubing', 'long', 'short', 'work'],
      perfStatus: ['open', 'squeezed', 'planned'], plugKinds: ['bridge', 'cement', 'retainer', 'sand', 'pbtd', 'fish'],
      lineKinds: ['hyd', 'elec', 'fibre', 'chem'], lineSide: ['L', 'R'], lineClamp: ['cross', 'mid', 'both', 'none'],
      paper: ['A4', 'A3', 'Letter', 'Tabloid'], labels: ['tools', 'all', 'off'], line2: ['md', 'size', 'tvd', 'len', 'rating', 'none'],
      scale: ['fit', 'true'], theme: ['auto', 'dark', 'paper'], barrier: ['', 'P', 'S'], placeMode: ['fit', 'push'], surfaceKind: ['tree', 'flowhead', 'bop', 'subsea'],
      viewMode: ['simple', 'true'], surveySource: ['typed', 'pasted', 'wellperf']
    },
    defaults: {
      ref: { datum: 'RKB', name: '', elev_ft: null, gl_ft: null, water_ft: null, offshore: false },
      doc: { title: '', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true }, views: '', survey: true },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto', keep: true, numbers: true, tvd: false, mode: 'simple', planInset: true, exag: null },
      surface: null, survey: null, asmNext: 1
    },
    // catalogue entry (plan section 5): every entry carries entry, an entry may carry entryOptional (wave 1: lane L2 adds abbr to all)
    entry: ['key', 'cat', 'name', 'abbr', 'syn', 'sym', 'roles', 'fields'], entryOptional: ['pipe', 'role', 'len_ft', 'opts', 'endOfLine', 'end', 'floatEq'],
    // results
    opOk: ['ok', 'M', 'sel', 'notes'], opFail: ['ok', 'error'], error: ['code', 'text'],
    note: ['code', 'text', 'ids', 'by_ft'],                                                          // plan v2 section 4.2: code and text always, ids / by_ft where they apply
    noteKeys: { EXTENDED: ['ids', 'by_ft'], PUSHED: ['ids', 'by_ft'], SNAPPED: ['ids', 'by_ft'], OCCUPIED: ['ids', 'by_ft'], SPLIT: ['ids'], MERGED: ['ids'],
      NOMINAL_LEN: ['ids'], TOOK: ['ids', 'by_ft'], SLID: ['ids', 'by_ft'], LINE_REMOVED: [] },     // the keys after code and text, in this order (D-p)
    errorWouldCut: ['code', 'text', 'rows'],                                                         // WOULD_CUT also lists the ids of the rows in the way
    find: ['type', 'sid', 'i', 'obj'], findTypes: ['string', 'row', 'perf', 'plug', 'form', 'mark', 'line', 'asm'],
    depths: ['byString', 'td', 'deepestShoe', 'stringBot', 'order'], depthsString: ['top', 'bot', 'rows'],
    depthsRow: ['id', 'i', 'top', 'bot', 'len', 'tvdTop', 'tvdBot'],                                 // tvd = md when ctx.tvdAt is absent (vertical)
    at: ['i', 'id', 'top', 'bot', 'pipe', 'edge'],                                                   // a depth on a boundary answers the row BELOW it with edge 'top'; the string bottom answers the last row with edge 'bot'
    tally: ['n', 'id', 'kind', 'name', 'top', 'bot', 'len', 'od', 'id_in', 'cum', 'jointsText', 'grp', 'lenNom'],
    stats0: ['td', 'stringBot', 'deepestShoe', 'tools', 'lines', 'checksOpen'],
    // wave 1 (lane L1): the full statistics of plan section 4.2 (checked by the integration test XS5)
    stats: ['td', 'stringBot', 'deepestShoe', 'tools', 'lines', 'checksOpen', 'joints', 'pups', 'len_ft', 'wtAir_lb', 'wtBuoy_lb', 'minId', 'capTbg_bbl', 'capAnn_bbl',
      'ratingMin', 'fit'], statsOptional: ['inner'], statsMinId: ['in', 'rowId'], statsRatingMin: ['psi', 'rowId'], statsFit: ['rowId', 'setId_in', 'aboveShoe_ft'],
    storeOk: ['ok', 'bytes'],
    map: ['yOf', 'mdOf', 'height', 'breaks'], mapBreak: ['md0', 'md1', 'y0', 'y1', 'short'], radial: ['rOf', 'width'],
    layout: ['map', 'radial', 'cols', 'width', 'height', 'items', 'labels'], layoutCols: ['ruler', 'rock', 'shoes', 'well', 'labels'],
    svg: ['svg', 'width', 'height', 'map'], trueView: ['svg', 'width', 'height', 'map', 'mdAt', 'exag', 'scale', 'vsAzi', 'source', 'notes'],
    parse: ['ok', 'cmds', 'errors'], cmd: ['op', 'args', 'src'], cmdError: ['code', 'text', 'at', 'candidates'],
    plan: ['ok', 'M2', 'lines', 'sel', 'label', 'errors'], planLine: ['kind', 'text'], planLineKinds: ['do', 'note', 'ask', 'error'],
    planMore: ['cmds', 'ask', 'page'],                                                               // additive: the commands that were read, "needs a confirmation", 'undo' | 'redo' for the page
    cmdOps0: ['place', 'stringTo', 'deleteRows', 'moveRow', 'undo', 'redo'],                           // wave-0 cmd.op values
    cmdArgs: { place: ['key', 'mds', 'size_in', 'assumed', 'how', 'typed'], stringTo: ['md', 'size_in', 'assumed'], deleteRows: ['rows'],
      moveRow: ['row', 'md', 'assumed'], undo: [], redo: [] },                                       // the keys each wave-0 command carries (a later wave may add keys); depths in ft; assumed = 'm' | 'ft' | null; how = 'exact' | 'prefix' | 'fuzzy'
    drawParts: ['row', 'casing', 'perf', 'plug', 'form', 'mark', 'line']                               // data-wsb values
  },

  // ── two whole wells as plain models (never built by the library, so they stay fixed) ──
  // Pipe rows are WTS_tubulars rows: casing-20-94 (ID 19.124), casing-13.375-68 (12.415), casing-9.625-47 (8.681), liner-7-29 (6.184),
  // tubing-3.5-9.3 (2.992), tubing-2.875-6.5 (2.441). Tool lengths, ratings and bores are plain example input.
  FIX: {
    wellA: {   // authored in feet
      v: 1, next: 28,
      ref: { datum: 'RKB', name: '', elev_ft: 85, gl_ft: 60, water_ft: null, offshore: false },
      strings: [
        { id: 's1', role: 'casing', kind: 'conductor', name: 'Conductor', top_ft: 0,
          pipe: { kind: 'casing', od_in: 20, id_in: 19.124, wt_ppf: 94, grade: 'K55', conn: '', jt_ft: 40 }, hole_in: 26, toc_ft: 0,
          rows: [{ id: 'r6', kind: 'casing', name: 'Casing', len_ft: 320, od_in: 20, id_in: 19.124, wt_ppf: 94, grade: 'K55', jt_ft: 40, count: 8 }] },
        { id: 's2', role: 'casing', kind: 'surface', name: 'Surface casing', top_ft: 0,
          pipe: { kind: 'casing', od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'K55', conn: '', jt_ft: 40 }, hole_in: 17.5, toc_ft: 0,
          rows: [{ id: 'r7', kind: 'casing', name: 'Casing', len_ft: 2000, od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'K55', jt_ft: 40, count: 50 }] },
        { id: 's3', role: 'casing', kind: 'production', name: 'Production casing', top_ft: 0,
          pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', conn: '', jt_ft: 40 }, hole_in: 12.25, toc_ft: 5500,
          rows: [{ id: 'r8', kind: 'casing', name: 'Casing', len_ft: 7998, od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', jt_ft: 40, count: 200 },
            { id: 'r9', kind: 'shoe', name: 'Float shoe', len_ft: 2, lenNom: true }] },
        { id: 's4', role: 'casing', kind: 'liner', name: 'Liner', top_ft: 7700,
          pipe: { kind: 'liner', od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', conn: '', jt_ft: 40 }, hole_in: 8.5, toc_ft: 7700,
          rows: [{ id: 'r10', kind: 'liner', name: 'Liner', len_ft: 2478, od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', jt_ft: 40, count: 62 },
            { id: 'r11', kind: 'shoe', name: 'Float shoe', len_ft: 2, lenNom: true }] },
        { id: 's5', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0,
          pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 }, hole_in: null, toc_ft: null,
          rows: [{ id: 'r12', kind: 'tubing', name: 'Tubing', len_ft: 310, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31, count: 10 },
            { id: 'r13', kind: 'sssv', name: 'Subsurface valve', len_ft: 6, lenNom: true },
            { id: 'r14', kind: 'tubing', name: 'Tubing', len_ft: 7130, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31, count: 230 },
            { id: 'r15', kind: 'sleeve', name: 'Sliding sleeve', len_ft: 4, lenNom: true },
            { id: 'r16', kind: 'tubing', name: 'Tubing', len_ft: 62, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31, count: 2 },
            { id: 'r17', kind: 'packer', name: 'Production packer', len_ft: 6, rating_psi: 5000 },
            { id: 'r18', kind: 'tubing', name: 'Tubing', len_ft: 62, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31, count: 2 },
            { id: 'r19', kind: 'nipple', name: 'Landing nipple', len_ft: 2, sealBore_in: 2.75, lenNom: true },
            { id: 'r20', kind: 'pup', name: 'Pup joint', len_ft: 10 },
            { id: 'r21', kind: 'guide', name: 'Wireline entry guide', len_ft: 2, lenNom: true }] }
      ],
      openHole: { dia_in: 6, td_ft: 10400 },
      surface: null, survey: null,
      perfs: [{ id: 'p22', top_ft: 9850, bot_ft: 9910, spf: 6, phase: 60, status: 'open', name: 'Zone 1' }],
      plugs: [{ id: 'k23', kind: 'pbtd', top_ft: 10150, bot_ft: null, name: 'PBTD', note: '' }],
      forms: [{ id: 'f24', name: 'Cap shale', top_ft: 9400, bot_ft: null, rock: 'shale' }, { id: 'f25', name: 'Example sand', top_ft: 9820, bot_ft: null, rock: 'sand' }],
      marks: [{ id: 'm26', name: 'Liner top', md_ft: 7700 }],
      lines: [{ id: 'l27', kind: 'hyd', name: 'Control line', sid: 's5', toRow: 'r13', side: 'L', clamp: 'cross', ch: 1 }],
      doc: { title: 'Example well A-1', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true }, views: '', survey: true },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto', keep: true, numbers: true, tvd: false, mode: 'simple', planInset: true, exag: null },
      revs: [], asm: [], asmNext: 1, ignore: []
    },
    wellB: {   // authored on round metres: every depth and length is <metres> / 0.3048
      v: 1, next: 27,
      ref: { datum: 'RKB', name: '', elev_ft: 9 / 0.3048, gl_ft: null, water_ft: null, offshore: false },
      strings: [
        { id: 's1', role: 'casing', kind: 'conductor', name: 'Conductor', top_ft: 0,
          pipe: { kind: 'casing', od_in: 20, id_in: 19.124, wt_ppf: 94, grade: 'K55', conn: '', jt_ft: 12 / 0.3048 }, hole_in: 26, toc_ft: 0,
          rows: [{ id: 'r6', kind: 'casing', name: 'Casing', len_ft: 60 / 0.3048, od_in: 20, id_in: 19.124, wt_ppf: 94, grade: 'K55', jt_ft: 12 / 0.3048, count: 5 }] },
        { id: 's2', role: 'casing', kind: 'surface', name: 'Surface casing', top_ft: 0,
          pipe: { kind: 'casing', od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'K55', conn: '', jt_ft: 12 / 0.3048 }, hole_in: 17.5, toc_ft: 0,
          rows: [{ id: 'r7', kind: 'casing', name: 'Casing', len_ft: 600 / 0.3048, od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'K55', jt_ft: 12 / 0.3048, count: 50 }] },
        { id: 's3', role: 'casing', kind: 'production', name: 'Production casing', top_ft: 0,
          pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', conn: '', jt_ft: 12 / 0.3048 }, hole_in: 12.25, toc_ft: 1800 / 0.3048,
          rows: [{ id: 'r8', kind: 'casing', name: 'Casing', len_ft: 2600 / 0.3048, od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', jt_ft: 12 / 0.3048, count: 217 }] },
        { id: 's4', role: 'casing', kind: 'liner', name: 'Liner', top_ft: 2500 / 0.3048,
          pipe: { kind: 'liner', od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', conn: '', jt_ft: 12 / 0.3048 }, hole_in: 8.5, toc_ft: 2500 / 0.3048,
          rows: [{ id: 'r9', kind: 'liner', name: 'Liner', len_ft: 698 / 0.3048, od_in: 7, id_in: 6.184, wt_ppf: 29, grade: 'L80', jt_ft: 12 / 0.3048, count: 58 },
            { id: 'r10', kind: 'shoe', name: 'Float shoe', len_ft: 2 / 0.3048, lenNom: true }] },
        { id: 's5', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0,
          pipe: { kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', conn: '', jt_ft: 9.5 / 0.3048 }, hole_in: null, toc_ft: null,
          rows: [{ id: 'r11', kind: 'tubing', name: 'Tubing', len_ft: 50 / 0.3048, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', jt_ft: 9.5 / 0.3048, count: 5 },
            { id: 'r12', kind: 'sssv', name: 'Subsurface valve', len_ft: 2 / 0.3048, lenNom: true },
            { id: 'r13', kind: 'tubing', name: 'Tubing', len_ft: 2348 / 0.3048, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', jt_ft: 9.5 / 0.3048, count: 247 },
            { id: 'r14', kind: 'sleeve', name: 'Sliding sleeve', len_ft: 1.5 / 0.3048, lenNom: true },
            { id: 'r15', kind: 'tubing', name: 'Tubing', len_ft: 38.5 / 0.3048, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', jt_ft: 9.5 / 0.3048, count: 4 },
            { id: 'r16', kind: 'packer', name: 'Production packer', len_ft: 2 / 0.3048 },
            { id: 'r17', kind: 'tubing', name: 'Tubing', len_ft: 28 / 0.3048, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', jt_ft: 9.5 / 0.3048, count: 3 },
            { id: 'r18', kind: 'nipple', name: 'Landing nipple', len_ft: 0.5 / 0.3048, lenNom: true },
            { id: 'r19', kind: 'tubing', name: 'Tubing', len_ft: 9.5 / 0.3048, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80', jt_ft: 9.5 / 0.3048, count: 1 },
            { id: 'r20', kind: 'guide', name: 'Wireline entry guide', len_ft: 0.5 / 0.3048, lenNom: true }] }
      ],
      openHole: null,
      surface: null, survey: null,
      perfs: [{ id: 'p21', top_ft: 3050 / 0.3048, bot_ft: 3080 / 0.3048, spf: null, phase: null, status: 'open', name: 'Zone 1' }],
      plugs: [{ id: 'k22', kind: 'pbtd', top_ft: 3170 / 0.3048, bot_ft: null, name: 'PBTD', note: '' }],
      forms: [{ id: 'f23', name: 'Cap shale', top_ft: 2950 / 0.3048, bot_ft: null, rock: 'shale' }, { id: 'f24', name: 'Example sand', top_ft: 3040 / 0.3048, bot_ft: null, rock: 'sand' }],
      marks: [{ id: 'm25', name: 'Liner top', md_ft: 2500 / 0.3048 }],
      lines: [{ id: 'l26', kind: 'hyd', name: 'Control line', sid: 's5', toRow: 'r12', side: 'L', clamp: 'cross', ch: 1 }],
      doc: { title: 'Example well B-2', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true }, views: '', survey: true },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto', keep: true, numbers: true, tvd: false, mode: 'simple', planInset: true, exag: null },
      revs: [], asm: [], asmNext: 1, ignore: []
    }
  },

  // ── expected depths and the first six statistics (D-j). rows: [string id, row id, top, bottom]; tolerance 1e-9 ft. ──
  // wellA in ft: the sums of the row lengths above, by hand. wellB in metres (the test divides by 0.3048).
  EXPECT: {
    tol_ft: 1e-9,
    wellA: { unit: 'ft',
      rows: [['s1', 'r6', 0, 320], ['s2', 'r7', 0, 2000], ['s3', 'r8', 0, 7998], ['s3', 'r9', 7998, 8000], ['s4', 'r10', 7700, 10178], ['s4', 'r11', 10178, 10180],
        ['s5', 'r12', 0, 310], ['s5', 'r13', 310, 316], ['s5', 'r14', 316, 7446], ['s5', 'r15', 7446, 7450], ['s5', 'r16', 7450, 7512], ['s5', 'r17', 7512, 7518],
        ['s5', 'r18', 7518, 7580], ['s5', 'r19', 7580, 7582], ['s5', 'r20', 7582, 7592], ['s5', 'r21', 7592, 7594]],
      strings: [['s1', 0, 320], ['s2', 0, 2000], ['s3', 0, 8000], ['s4', 7700, 10180], ['s5', 0, 7594]],
      order: ['s1', 's2', 's3', 's4', 's5'],
      stats: { td: 10400, stringBot: 7594, deepestShoe: 10180, tools: 8, lines: 1, checksOpen: null } },   // tools: r9, r11, r13, r15, r17, r19, r20, r21
    wellB: { unit: 'm',
      rows: [['s1', 'r6', 0, 60], ['s2', 'r7', 0, 600], ['s3', 'r8', 0, 2600], ['s4', 'r9', 2500, 3198], ['s4', 'r10', 3198, 3200],
        ['s5', 'r11', 0, 50], ['s5', 'r12', 50, 52], ['s5', 'r13', 52, 2400], ['s5', 'r14', 2400, 2401.5], ['s5', 'r15', 2401.5, 2440], ['s5', 'r16', 2440, 2442],
        ['s5', 'r17', 2442, 2470], ['s5', 'r18', 2470, 2470.5], ['s5', 'r19', 2470.5, 2480], ['s5', 'r20', 2480, 2480.5]],
      strings: [['s1', 0, 60], ['s2', 0, 600], ['s3', 0, 2600], ['s4', 2500, 3200], ['s5', 0, 2480.5]],
      order: ['s1', 's2', 's3', 's4', 's5'],
      stats: { td: 3200, stringBot: 2480.5, deepestShoe: 3200, tools: 6, lines: 1, checksOpen: null } },      // tools: r10, r12, r14, r16, r18, r20
    // casingAt(md): the innermost casing at a depth, the open hole below the deepest shoe, null deeper than everything (wellA, ft)
    casingAt: [[100, 's3'], [7650, 's3'], [7700, 's4'], [9000, 's4'], [10300, 'open'], [10500, null]]
  },

  // ── placement and length edits (plan v2 section 4.3, section 17) — written by hand from the rules, before the engine ran them ──
  // A case runs on a one-string model built from BASE (role 'tubing', id 's1', rows 'r2', 'r3', … in order, pipe = PIPE unless the base
  // says pipe:null). Base rows: [kind, len_ft] or [kind, len_ft, [measured joint lengths] | null, {field overrides}]. Expected rows are
  // the WHOLE string after the call, top to bottom; a null length = "the catalogue's placeholder length, any value" (the string bottom
  // `bot` still pins the total). The item length is explicit, so NOMINAL_LEN appears only where a case omits it.
  // row / rowsDel / rowsDup / ref = 0-based indexes into the BASE rows; at = the insert position; mode 'fit' (Keep depths) | 'push'.
  // took / slid / pushed = 0-based indexes into the EXPECTED rows: the union of the ids of every note with that code (D-p); given exactly
  // when the code is in notes (pushed [] = only the string bottom moved). cut = the base rows a WOULD_CUT names, in order.
  PLACE: {
    PIPE: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 30 },
    BASE: {
      P1: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 490]] },                          // bottom 1500
      P2: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2]] },            // bottom 1502, ends with a tool
      P3: { top_ft: 0, rows: [] },                                                                            // empty string, usable pipe
      P4: { top_ft: 0, pipe: null, rows: [['packer', 10]] },                                                  // no usable S.pipe
      P5: { top_ft: 0, rows: [['tubing', 120.5, [30, 31, 29, 30.5]], ['packer', 10], ['tubing', 300]] },      // measured run, joint boundaries 0 / 30 / 61 / 90 / 120.5; bottom 430.5
      P6: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 3], ['guide', 2]] },               // a 3 ft pipe stub under the packer; bottom 1015
      P7: { top_ft: 0, rows: [['tubing', 100], ['packer', 10], ['nipple', 4], ['tubing', 86]] },              // two tools stacked; bottom 200
      P8: { top_ft: 5000, rows: [['tubing', 1000]] },                                                         // a string that starts at 5000; bottom 6000
      P9: { top_ft: 0, rows: [['tubing', 61, [30, 31]]] },                                                    // a string that ends with a measured run; bottom 61
      P10: { top_ft: 0, rows: [['tubing', 100], ['xover', 2], ['packer', 10], ['nipple', 4], ['tubing', 86]] },   // three tools between two runs; bottom 202
      P11: { top_ft: 0, rows: [['tubing', 100], ['xover', 2], ['packer', 10], ['nipple', 4]] },                   // no free run below the tools; bottom 116
      P12: { top_ft: 0, rows: [['tubing', 1000], ['xover', 2], ['tubing', 500, null, { od_in: 2.875, id_in: 2.441, wt_ppf: 6.5 }]] },   // tapered: 3-1/2" over 2-7/8" (WTS_tubulars rows); bottom 1502
      P13: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 61, [30, 31]]] },                    // a free run above a measured tail; bottom 1071
      P14: { top_ft: 0, rows: [['packer', 10], ['tubing', 1000], ['nipple', 2], ['tubing', 488]] },              // a tool above the first run; one pipe either side of a nipple; bottom 1500
      // (wave 1, lane L1 — plan section 17.2 (9): rule 2 keeps the end assembly last; the end items of the wave-0 catalogue are the guide
      // and the shoe, so a stack of two end items is written with those two)
      P15: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 488], ['shoe', 2], ['guide', 2]] },  // two end items under the last run; bottom 1502
      P16: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 50], ['nipple', 2], ['guide', 2]] },  // a tool between the last run and the end item; bottom 1064
      P17: { top_ft: 0, rows: [['tubing', 1000], ['packer', 10], ['tubing', 61, [30, 31]], ['guide', 2]] },      // a measured run above the end item; bottom 1073
      P18: { top_ft: 0, rows: [['guide', 2]] }                                                                     // a string of one end item; bottom 2
    },
    CASES: [
      // rule 1 — above the string top
      { id: 'PL-01', rule: 1, base: 'P8', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 4000, mode: 'fit', error: 'OUT_ABOVE' },
      { id: 'PL-02', rule: 1, base: 'P8', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 4000, mode: 'push', error: 'OUT_ABOVE' },
      // rule 2 — below the string bottom: lengthen the last row when it is a free run of S.pipe's spec, else add a run of S.pipe (D-b);
      // then append; the mode does not matter
      { id: 'PL-03', rule: 2, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },                       // 490 + (1600 − 1500)
      { id: 'PL-04', rule: 2, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },
      // (wave 1, lane L1 — plan section 17.2 (9): the end assembly stays last. PL-05 was the D-b reading "the last row is a tool: new run
      // 1600 − 1502 below the guide"; now the last run above the guide is lengthened from 1500 to 1600 and the guide moves down with the
      // new bottom: 1500 → 1604, as far as the bottom 1502 → 1606, so PUSHED names it)
      { id: 'PL-05', rule: 2, base: 'P2', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4], ['guide', 2]], bot: 1606, notes: ['EXTENDED', 'PUSHED'], pushed: [4] },   // 490 + (1600 − 1500)
      { id: 'PL-06', rule: 2, base: 'P3', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 500, mode: 'fit',
        rows: [['tubing', 500], ['nipple', 4]], bot: 504, notes: ['EXTENDED'] },                                                           // empty string
      { id: 'PL-07', rule: 2, base: 'P4', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 100, mode: 'fit', error: 'NO_PIPE' },
      { id: 'PL-08', rule: 2, base: 'P9', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 100, mode: 'fit',
        rows: [['tubing', 61, [30, 31]], ['tubing', 39], ['nipple', 4]], bot: 104, notes: ['EXTENDED'] },                                   // a measured run is never lengthened; the new run does not merge with it
      { id: 'PL-64', rule: 2, base: 'P12', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['xover', 2], ['tubing', 500], ['tubing', 98], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },            // the last run is 2-7/8", not S.pipe's spec: a run of S.pipe is added (D-b)
      // (wave 1, lane L1 — plan section 17.2 (9): when the string ends with end items, the pipe and the item go in ABOVE them and they move
      // down with the new bottom (PUSHED); the rest of D-b applies to the last row above the end items; a string that ends with any other
      // row keeps D-b. Rule 2 only: a depth on or inside the end items is rule 5 / 6 as before)
      { id: 'PL-101', rule: 2, base: 'P2', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4], ['guide', 2]], bot: 1606, notes: ['EXTENDED', 'PUSHED'], pushed: [4] },   // the mode does not matter
      { id: 'PL-102', rule: 2, base: 'P15', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4], ['shoe', 2], ['guide', 2]], bot: 1608, notes: ['EXTENDED', 'PUSHED'], pushed: [4, 5] },   // 488 + (1600 − 1498); both end items 1498 / 1500 → 1604 / 1606, as far as the bottom 1502 → 1608
      { id: 'PL-103', rule: 2, base: 'P16', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 1100, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 50], ['nipple', 2], ['tubing', 38], ['sleeve', 5], ['guide', 2]], bot: 1107, notes: ['EXTENDED', 'PUSHED'], pushed: [6] },   // the row above the guide is a tool: a new run 1062 → 1100 after it; the guide 1062 → 1105
      { id: 'PL-104', rule: 2, base: 'P17', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1100, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 61, [30, 31]], ['tubing', 29], ['nipple', 4], ['guide', 2]], bot: 1106, notes: ['EXTENDED', 'PUSHED'], pushed: [5] },   // a measured run is never lengthened: a new run 1071 → 1100; the guide 1071 → 1104
      { id: 'PL-105', rule: 2, base: 'P18', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 100, mode: 'fit',
        rows: [['tubing', 100], ['nipple', 4], ['guide', 2]], bot: 106, notes: ['EXTENDED', 'PUSHED'], pushed: [2] },                         // end items only: the run starts at the string top; the guide 0 → 104
      { id: 'PL-106', rule: 2, base: 'P11', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 200, mode: 'fit',
        rows: [['tubing', 100], ['xover', 2], ['packer', 10], ['nipple', 4], ['tubing', 84], ['sleeve', 5]], bot: 205, notes: ['EXTENDED'] },   // the string ends with a tool that is no end item: D-b, a run 116 → 200 below it
      { id: 'PL-107', rule: 5, base: 'P2', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1502, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2], ['nipple', 4]], bot: 1506, notes: ['PUSHED'], pushed: [] },      // exactly the string bottom is rule 5, not rule 2: inserted below the guide (check END_NOT_LAST says so)
      { id: 'PL-108', rule: 6, base: 'P2', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1501, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2], ['nipple', 4]], bot: 1506, notes: ['OCCUPIED', 'PUSHED'], pushed: [] },   // inside the guide: at its bottom (rule 6), which is the string bottom (rule 5)
      // rule 3 — inside a free pipe run: split; the lower part is the first run to give (TOOK while it stays, D-q)
      { id: 'PL-09', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 400, mode: 'fit',
        rows: [['tubing', 400], ['nipple', 4], ['tubing', 596], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT', 'TOOK'], took: [2] },   // lower part 600 gives 4
      { id: 'PL-10', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 400, mode: 'push',
        rows: [['tubing', 400], ['nipple', 4], ['tubing', 600], ['packer', 10], ['tubing', 490]], bot: 1504, notes: ['SPLIT', 'PUSHED'], pushed: [2, 3, 4] },
      { id: 'PL-11', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 996, mode: 'fit',
        rows: [['tubing', 996], ['nipple', 4], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT'] },                            // lower part 4 = the item: used up (no TOOK)
      { id: 'PL-12', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 998, mode: 'fit',
        rows: [['tubing', 998], ['nipple', 4], ['packer', 10], ['tubing', 488]], bot: 1500, notes: ['SPLIT', 'TOOK', 'SLID'], took: [3], slid: [2] },   // lower part 2 < 4: removed; the other 2 come from the run below the packer, which slides down 2
      // rule 4 — inside a run with measured joints: the nearest joint end (a tie goes up); the general rule from there, a measured run never gives
      { id: 'PL-13', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 62, mode: 'fit',
        rows: [['tubing', 61, [30, 31]], ['nipple', 4], ['tubing', 59.5, [29, 30.5]], ['packer', 10], ['tubing', 296]], bot: 430.5, notes: ['SNAPPED', 'TOOK', 'SLID'], took: [4], slid: [2, 3] },   // 62 is 1 from 61 and 28 from 90
      { id: 'PL-14', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 45.5, mode: 'fit',
        rows: [['tubing', 30, [30]], ['nipple', 4], ['tubing', 90.5, [31, 29, 30.5]], ['packer', 10], ['tubing', 296]], bot: 430.5, notes: ['SNAPPED', 'TOOK', 'SLID'], took: [4], slid: [2, 3] },   // 45.5 is 15.5 from 30 and from 61: the upper one
      { id: 'PL-15', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 110, mode: 'push',
        rows: [['tubing', 120.5, [30, 31, 29, 30.5]], ['nipple', 4], ['packer', 10], ['tubing', 300]], bot: 434.5, notes: ['SNAPPED', 'PUSHED'], pushed: [2, 3] },   // 110 is 10.5 from 120.5 (the run bottom) and 20 from 90: no split
      { id: 'PL-60', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 110, mode: 'fit',
        rows: [['tubing', 120.5, [30, 31, 29, 30.5]], ['nipple', 4], ['packer', 10], ['tubing', 296]], bot: 430.5, notes: ['SNAPPED', 'TOOK', 'SLID'], took: [3], slid: [2] },
      // rule 5 — on a row boundary (within EPS)
      { id: 'PL-16', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: ['TOOK'], took: [3] },                // the run below (490) is longer: it gives 4
      { id: 'PL-17', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 490]], bot: 1504, notes: ['PUSHED'], pushed: [3] },
      { id: 'PL-18', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1000, mode: 'fit',
        rows: [['tubing', 1000], ['nipple', 4], ['packer', 10], ['tubing', 486]], bot: 1500, notes: ['TOOK', 'SLID'], took: [3], slid: [2] },   // the packer slides down to the run that gives
      { id: 'PL-19', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1500, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['nipple', 4]], bot: 1504, notes: ['PUSHED'], pushed: [] },              // the string bottom: no row below (D-a)
      { id: 'PL-20', rule: 5, base: 'P6', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 3], ['guide', 2]], bot: 1019, notes: ['PUSHED'], pushed: [3, 4] },   // the run below (3) is not longer than the item: the rows below move
      { id: 'PL-61', rule: 5, base: 'P6', op: 'placeAt', item: { kind: 'nipple', len_ft: 3 }, md: 1010, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 3], ['tubing', 3], ['guide', 2]], bot: 1018, notes: ['PUSHED'], pushed: [3, 4] },   // a run as long as the item is not longer than it: it does not give
      { id: 'PL-21', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 0, mode: 'fit',
        rows: [['nipple', 4], ['tubing', 996], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['TOOK'], took: [1] },                 // the string top
      { id: 'PL-22', rule: 5, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 0, mode: 'fit',
        rows: [['nipple', 4], ['tubing', 120.5, [30, 31, 29, 30.5]], ['packer', 10], ['tubing', 296]], bot: 430.5, notes: ['TOOK', 'SLID'], took: [3], slid: [1, 2] },   // a measured run never gives: it slides with the packer
      { id: 'PL-23', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010.0000005, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: ['TOOK'], took: [3] },                // within EPS of the boundary = on it
      { id: 'PL-62', rule: 5, base: 'P9', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 0, mode: 'fit',
        rows: [['nipple', 4], ['tubing', 61, [30, 31]]], bot: 65, notes: ['PUSHED'], pushed: [1] },                                        // the only run is measured: nothing gives
      { id: 'PL-63', rule: 5, base: 'P12', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1000, mode: 'fit',
        rows: [['tubing', 1000], ['nipple', 4], ['xover', 2], ['tubing', 496]], bot: 1502, notes: ['TOOK', 'SLID'], took: [3], slid: [2] },   // tapered: the 2-7/8" run below the crossover gives
      // rule 6 — inside a row that is not pipe: placed at that row's bottom, then rule 5
      { id: 'PL-24', rule: 6, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1004, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: ['OCCUPIED', 'TOOK'], took: [3] },
      { id: 'PL-25', rule: 6, base: 'P7', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 105, mode: 'fit',
        rows: [['tubing', 100], ['packer', 10], ['sleeve', 5], ['nipple', 4], ['tubing', 81]], bot: 200, notes: ['OCCUPIED', 'TOOK', 'SLID'], took: [4], slid: [3] },   // below the packer sits another tool: it slides
      { id: 'PL-26', rule: 6, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1004, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 490]], bot: 1504, notes: ['OCCUPIED', 'PUSHED'], pushed: [3] },
      // rule 7 — blank fields are never filled with invented numbers; a pipe item takes S.pipe
      { id: 'PL-27', rule: 7, base: 'P1', op: 'placeAt', item: { kind: 'packer' }, md: 400, mode: 'fit',
        rows: [['tubing', 400], ['packer', null], ['tubing', null], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT', 'NOMINAL_LEN', 'TOOK'], took: [2],
        placed: { i: 1, lenNom: true, blank: ['od_in', 'id_in', 'wt_ppf', 'rating_psi'] } },                                              // the placeholder length comes out of the run below
      { id: 'PL-28', rule: 7, base: 'P1', op: 'placeAt', item: { kind: 'tubing', len_ft: 60 }, md: 1010, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 550]], bot: 1560, notes: ['PUSHED', 'MERGED'], pushed: [],
        placed: { i: 2, has: { od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30 } } },                                       // the pipe item took S.pipe and merged with the pushed run below (rule 8)
      // rule 8 — equal adjacent runs merge, zero-length runs are removed
      { id: 'PL-29', rule: 8, base: 'P1', op: 'placeAt', item: { kind: 'tubing', len_ft: 60 }, md: 400, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT', 'MERGED'] },                                // 400 + 60 + 540 are one spec again; the giver merged with the placed pipe (D-q)
      // moveTo = deleteRows (fit) then placeAt (fit), whatever the mode (D-r)
      { id: 'PL-31', rule: 'move', base: 'P1', op: 'moveTo', row: 1, md: 400,
        rows: [['tubing', 400], ['packer', 10], ['tubing', 1090]], bot: 1500, notes: ['MERGED', 'SPLIT', 'TOOK'], took: [2] },             // freed 10 → run below (500), which merges with the run above; split at 400, the lower part 1100 gives 10
      { id: 'PL-66', rule: 'move', base: 'P1', op: 'moveTo', row: 1, md: 400, mode: 'push',
        rows: [['tubing', 400], ['packer', 10], ['tubing', 1090]], bot: 1500, notes: ['MERGED', 'SPLIT', 'TOOK'], took: [2] },             // the mode does not change a move
      { id: 'PL-32', rule: 'move', base: 'P7', op: 'moveTo', row: 1, md: 150,
        rows: [['tubing', 110], ['nipple', 4], ['tubing', 36], ['packer', 10], ['tubing', 40]], bot: 200, notes: ['SPLIT', 'TOOK'], took: [4] },   // no free run below the packer: the run above takes the 10; the nipple stays at 110
      { id: 'PL-65', rule: 'move', base: 'P10', op: 'moveTo', row: 2, md: 50,
        rows: [['tubing', 50], ['packer', 10], ['tubing', 40], ['xover', 2], ['nipple', 4], ['tubing', 96]], bot: 202, notes: ['SPLIT', 'TOOK', 'SLID'], took: [2], slid: [4] },   // the freed 10 go to the run below the nipple, which slides up 10; the crossover stays at 100
      { id: 'PL-33', rule: 'move', base: 'P1', op: 'moveTo', rowId: 'r99', md: 400, error: 'NO_ROW' },
      // setBottom — the LAST free pipe run changes; the rows below it move with the bottom (D-g)
      { id: 'PL-34', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1600, rows: [['tubing', 1000], ['packer', 10], ['tubing', 590]], bot: 1600, notes: [] },
      { id: 'PL-35', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1300, rows: [['tubing', 1000], ['packer', 10], ['tubing', 290]], bot: 1300, notes: [] },
      { id: 'PL-36', rule: 'bottom', base: 'P1', op: 'setBottom', md: 900, error: 'WOULD_CUT', cut: [1, 2] },                              // the packer and the last run lie below 900; the run above straddles 900 and is free
      { id: 'PL-37', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1010, error: 'WOULD_CUT', cut: [2] },                                // the last run would become 0 ft long
      { id: 'PL-38', rule: 'bottom', base: 'P2', op: 'setBottom', md: 1402, rows: [['tubing', 1000], ['packer', 10], ['tubing', 390], ['guide', 2]], bot: 1402, notes: ['PUSHED'], pushed: [3] },   // the guide moves up 100 with the bottom
      { id: 'PL-39', rule: 'bottom', base: 'P2', op: 'setBottom', md: 1602, rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['guide', 2]], bot: 1602, notes: ['PUSHED'], pushed: [3] },   // and down 100
      { id: 'PL-40', rule: 'bottom', base: 'P2', op: 'setBottom', md: 1000, error: 'WOULD_CUT', cut: [1, 2] },                             // E = 998 (the guide moves with the bottom): the packer and the run are in the way
      { id: 'PL-41', rule: 'bottom', base: 'P13', op: 'setBottom', md: 1050, rows: [['tubing', 979], ['packer', 10], ['tubing', 61, [30, 31]]], bot: 1050, notes: ['PUSHED'], pushed: [1, 2] },   // the measured tail never gives: it moves with the bottom
      { id: 'PL-42', rule: 'bottom', base: 'P9', op: 'setBottom', md: 40, error: 'WOULD_CUT', cut: [0] },                                  // no free run: a measured run is never cut
      { id: 'PL-43', rule: 'bottom', base: 'P9', op: 'setBottom', md: 100, rows: [['tubing', 61, [30, 31]], ['tubing', 39]], bot: 100, notes: [] },   // no free run: a run of S.pipe after the measured one
      { id: 'PL-67', rule: 'bottom', base: 'P12', op: 'setBottom', md: 1400, rows: [['tubing', 1000], ['xover', 2], ['tubing', 398]], bot: 1400, notes: [] },   // the last free run is the 2-7/8" one
      // deleteRows — the freed length: the free run directly below, else directly above, else the nearest free run below, else the rows below move up (D-f)
      { id: 'PL-44', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [1], mode: 'fit', rows: [['tubing', 1500]], bot: 1500, notes: ['MERGED'] },   // directly below: 490 + 10, then one run with the run above
      { id: 'PL-45', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [1], mode: 'push', rows: [['tubing', 1490]], bot: 1490, notes: ['MERGED', 'PUSHED'], pushed: [] },
      { id: 'PL-46', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [2], mode: 'fit', rows: [['tubing', 1000], ['packer', 10]], bot: 1010, notes: ['PUSHED'], pushed: [] },   // the last run: nothing below takes it, the bottom moves up
      { id: 'PL-47', rule: 'delete', base: 'P7', op: 'deleteRows', rowsDel: [1], mode: 'fit', rows: [['tubing', 110], ['nipple', 4], ['tubing', 86]], bot: 200, notes: [] },   // directly above: the nipple stays at 110
      { id: 'PL-48', rule: 'delete', base: 'P10', op: 'deleteRows', rowsDel: [2], mode: 'fit', rows: [['tubing', 100], ['xover', 2], ['nipple', 4], ['tubing', 96]], bot: 202, notes: ['SLID'], slid: [2] },   // the nearest free run below: the nipple slides up
      { id: 'PL-49', rule: 'delete', base: 'P11', op: 'deleteRows', rowsDel: [2], mode: 'fit', rows: [['tubing', 100], ['xover', 2], ['nipple', 4]], bot: 106, notes: ['PUSHED'], pushed: [2] },   // no free run below: the rows below move up; never a run further above
      { id: 'PL-68', rule: 'delete', base: 'P7', op: 'deleteRows', rowsDel: [1], keepDepths: true, rows: [['tubing', 110], ['nipple', 4], ['tubing', 86]], bot: 200, notes: [] },   // keepDepths:true = fit
      { id: 'PL-69', rule: 'delete', base: 'P7', op: 'deleteRows', rowsDel: [1], keepDepths: false, rows: [['tubing', 100], ['nipple', 4], ['tubing', 86]], bot: 190, notes: ['PUSHED'], pushed: [1, 2] },   // keepDepths:false = push
      { id: 'PL-70', rule: 'delete', base: 'P12', op: 'deleteRows', rowsDel: [1], mode: 'fit', rows: [['tubing', 1000], ['tubing', 502]], bot: 1502, notes: [] },   // the crossover: the 2-7/8" run below takes it; two sizes do not merge
      { id: 'PL-71', rule: 'delete', base: 'P10', op: 'deleteRows', rowsDel: [1, 3], mode: 'fit', rows: [['tubing', 102], ['packer', 10], ['tubing', 90]], bot: 202, notes: [] },   // two gaps: the nipple's 4 to the run below it, the crossover's 2 to the run above it
      // (review fix 2026-12-21: findings F1 / F3 — the same two gaps in a tally, and a run that moved before it merged)
      { id: 'PL-96', rule: 'delete', base: 'P10', op: 'deleteRows', rowsDel: [1, 3], mode: 'push', rows: [['tubing', 100], ['packer', 10], ['tubing', 86]], bot: 196, notes: ['PUSHED'], pushed: [1, 2] },   // the packer moves up 2, the run below it up 6: in mode push every row that moved is PUSHED (D-a)
      { id: 'PL-99', rule: 'delete', base: 'P14', op: 'deleteRows', rowsDel: [0, 2], mode: 'push', rows: [['tubing', 1488]], bot: 1488, notes: ['MERGED', 'PUSHED'], pushed: [0] },   // the 1000 run moves up 10, then takes in the 488 run (up 12): it is named with its own move
      { id: 'PL-100', rule: 'delete', base: 'P14', op: 'deleteRows', rowsDel: [0, 2], mode: 'fit', rows: [['tubing', 1500]], bot: 1500, notes: ['MERGED'] },   // each gap goes to the run directly below it; the two runs merge; nothing moved
      // insertRow / appendRow (no depth given): the general rule from the row below the new one
      { id: 'PL-72', rule: 'insert', base: 'P1', op: 'insertRow', at: 1, item: { kind: 'sleeve', len_ft: 5 }, mode: 'fit',
        rows: [['tubing', 1000], ['sleeve', 5], ['packer', 10], ['tubing', 485]], bot: 1500, notes: ['TOOK', 'SLID'], took: [3], slid: [2] },
      { id: 'PL-73', rule: 'insert', base: 'P1', op: 'insertRow', at: 1, item: { kind: 'sleeve', len_ft: 5 }, mode: 'push',
        rows: [['tubing', 1000], ['sleeve', 5], ['packer', 10], ['tubing', 490]], bot: 1505, notes: ['PUSHED'], pushed: [2, 3] },
      { id: 'PL-74', rule: 'insert', base: 'P1', op: 'appendRow', item: { kind: 'guide', len_ft: 2 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2]], bot: 1502, notes: ['PUSHED'], pushed: [] },               // nothing below the end: the string gets longer
      { id: 'PL-95', rule: 'insert', base: 'P2', op: 'appendRow', item: { kind: 'nipple', len_ft: 3 }, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2], ['nipple', 3]], bot: 1505, notes: ['PUSHED'], pushed: [] },   // the same in a tally: only the bottom moves
      { id: 'PL-75', rule: 'insert', base: 'P1', op: 'insertAssembly', at: 1, items: [{ kind: 'nipple', len_ft: 4 }, { kind: 'pup', len_ft: 6 }, { kind: 'guide', len_ft: 2 }], tag: 'tail', mode: 'fit',
        rows: [['tubing', 1000], ['nipple', 4], ['pup', 6], ['guide', 2], ['packer', 10], ['tubing', 478]], bot: 1500, notes: ['TOOK', 'SLID'], took: [5], slid: [4] },   // 12 ft as one block
      { id: 'PL-76', rule: 'insert', base: 'P1', op: 'insertAssembly', at: 2, items: [{ kind: 'nipple', len_ft: 4 }, { kind: 'pup', len_ft: 6 }, { kind: 'guide', len_ft: 2 }], tag: 'tail', mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['pup', 6], ['guide', 2], ['tubing', 490]], bot: 1512, notes: ['PUSHED'], pushed: [5] },
      // duplicate — the copies go in below the last picked row
      { id: 'PL-77', rule: 'insert', base: 'P1', op: 'duplicate', rowsDup: [1], mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['packer', 10], ['tubing', 480]], bot: 1500, notes: ['TOOK'], took: [3] },
      { id: 'PL-78', rule: 'insert', base: 'P1', op: 'duplicate', rowsDup: [1], mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['packer', 10], ['tubing', 490]], bot: 1510, notes: ['PUSHED'], pushed: [3] },
      { id: 'PL-79', rule: 'insert', base: 'P1', op: 'duplicate', rowsDup: [2], mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 980]], bot: 1990, notes: ['PUSHED', 'MERGED'], pushed: [] },                     // a copy of the last run: nothing below gives, the copy merges with its twin
      // addJoints — n joints of S.pipe (or the spec given) below / above a row
      { id: 'PL-80', rule: 'insert', base: 'P1', op: 'addJoints', ref: 1, where: 'below', n: 2, spec: { grade: 'P110' }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 60], ['tubing', 430]], bot: 1500, notes: ['TOOK'], took: [3] },
      { id: 'PL-81', rule: 'insert', base: 'P1', op: 'addJoints', ref: 1, where: 'below', n: 3, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['MERGED'] },                                           // the same pipe in Keep depths: the run below gives 90 and the two merge, nothing changes
      { id: 'PL-82', rule: 'insert', base: 'P1', op: 'addJoints', ref: 1, where: 'below', n: 3, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 580]], bot: 1590, notes: ['MERGED', 'PUSHED'], pushed: [] },
      // updateRow — a new length, joint count or measured joints: the difference follows the rule (D-s)
      { id: 'PL-83', rule: 'update', base: 'P1', op: 'updateRow', row: 1, patch: { len_ft: 14 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 14], ['tubing', 486]], bot: 1500, notes: ['TOOK'], took: [2] },
      { id: 'PL-84', rule: 'update', base: 'P1', op: 'updateRow', row: 1, patch: { len_ft: 14 }, mode: 'push',
        rows: [['tubing', 1000], ['packer', 14], ['tubing', 490]], bot: 1504, notes: ['PUSHED'], pushed: [2] },
      { id: 'PL-85', rule: 'update', base: 'P1', op: 'updateRow', row: 1, patch: { len_ft: 6 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 6], ['tubing', 494]], bot: 1500, notes: [] },                                                    // the run directly below takes up the 4 ft
      { id: 'PL-86', rule: 'update', base: 'P1', op: 'updateRow', row: 1, patch: { len_ft: 6 }, mode: 'push',
        rows: [['tubing', 1000], ['packer', 6], ['tubing', 490]], bot: 1496, notes: ['PUSHED'], pushed: [2] },
      { id: 'PL-87', rule: 'update', base: 'P7', op: 'updateRow', row: 1, patch: { len_ft: 12 }, mode: 'fit',
        rows: [['tubing', 100], ['packer', 12], ['nipple', 4], ['tubing', 84]], bot: 200, notes: ['TOOK', 'SLID'], took: [3], slid: [2] },
      { id: 'PL-88', rule: 'update', base: 'P7', op: 'updateRow', row: 1, patch: { len_ft: 7 }, mode: 'fit',
        rows: [['tubing', 100], ['packer', 7], ['nipple', 4], ['tubing', 89]], bot: 200, notes: ['SLID'], slid: [2] },                      // not the run above the edited row: the nearest free run below takes the 3 ft
      { id: 'PL-89', rule: 'update', base: 'P1', op: 'updateRow', row: 0, patch: { count: 30 }, mode: 'fit',
        rows: [['tubing', 900], ['packer', 10], ['tubing', 590]], bot: 1500, notes: ['SLID'], slid: [1] },                                   // 30 joints of 30 ft
      { id: 'PL-90', rule: 'update', base: 'P1', op: 'updateRow', row: 2, patch: { count: 20 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 600]], bot: 1610, notes: ['PUSHED'], pushed: [] },                               // the last run grows: nothing below gives
      { id: 'PL-91', rule: 'update', base: 'P5', op: 'updateRow', row: 0, patch: { lens_ft: [30, 31, 29, 30.5, 30] }, mode: 'fit',
        rows: [['tubing', 150.5, [30, 31, 29, 30.5, 30]], ['packer', 10], ['tubing', 270]], bot: 430.5, notes: ['TOOK', 'SLID'], took: [2], slid: [1] },
      { id: 'PL-92', rule: 'update', base: 'P1', op: 'updateRow', row: 0, patch: { jt_ft: 31 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490]], bot: 1500, notes: [] },                                                   // a joint length re-derives the count and keeps the length
      { id: 'PL-93', rule: 'update', base: 'P13', op: 'updateRow', row: 1, patch: { len_ft: 12 }, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 12], ['tubing', 61, [30, 31]]], bot: 1073, notes: ['PUSHED'], pushed: [2] },                     // the only run below is measured: it never gives
      // moveBy — re-orders; the string length does not change; the rows passed slide (D-a)
      { id: 'PL-94', rule: 'order', base: 'P7', op: 'moveBy', rowsMove: [1], n: 1,
        rows: [['tubing', 100], ['nipple', 4], ['packer', 10], ['tubing', 86]], bot: 200, notes: ['SLID'], slid: [1] },
      { id: 'PL-97', rule: 'order', base: 'P1', op: 'moveBy', rowsMove: [1], n: -1,
        rows: [['packer', 10], ['tubing', 1490]], bot: 1500, notes: ['MERGED', 'SLID'], slid: [1] },                                      // the 1000 run slides down 10, then takes in the 490 run: named with its own move (D-a, review F1)
      { id: 'PL-98', rule: 'order', base: 'P1', op: 'moveBy', rowsMove: [1], n: 1,
        rows: [['tubing', 1490], ['packer', 10]], bot: 1500, notes: ['MERGED'] },                                                        // the 490 run slides up 10 into the 1000 run, which did not move: only the merge is said
      // refusals that are not depth rules
      { id: 'PL-50', rule: 'error', base: 'P1', op: 'placeAt', sid: 's99', item: { kind: 'nipple', len_ft: 4 }, md: 400, mode: 'fit', error: 'NO_STRING' },
      { id: 'PL-51', rule: 'error', base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: null, mode: 'fit', error: 'BAD_DEPTH' },
      { id: 'PL-52', rule: 'error', base: 'P1', op: 'placeAt', item: { len_ft: 4 }, md: 400, mode: 'fit', error: 'BAD_KIND' },
      { id: 'PL-53', rule: 'error', base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: -1 }, md: 400, mode: 'fit', error: 'BAD_LEN' }
    ]
  },

  // ── sizes and quantities (plan section 7; only behaviour the plan states) ──
  // parseSize: [text, decimal comma on?, inches, how]; inches null = not a size.
  SIZES: [
    ['9-5/8', false, 9.625, 'frac'], ['9 5/8', false, 9.625, 'frac'], ['9-5/8"', false, 9.625, 'frac'], ['9.625', false, 9.625, 'dec'],
    ['244.5 mm', false, 9.625, 'mm'], ['9,625', true, 9.625, 'dec'], ['13-3/8', false, 13.375, 'frac'], ['2 7/8"', false, 2.875, 'frac'],
    ['3-1/2 in', false, 3.5, 'frac'], ['7"', false, 7, 'dec'], ['7 in', false, 7, 'dec'], ['177.8mm', false, 7, 'mm'], ['339.7 mm', false, 13.375, 'mm'],
    ['1.9', false, 1.9, 'dec'], ['', false, null, null], ['nine', false, null, null], ['9-5/0', false, null, null], ['244,5 mm', true, 9.625, 'mm']
  ],
  // sizeName: [inches, text] — a 64th-exact value prints as a fraction with the inch mark
  SIZE_NAMES: [[9.625, '9-5/8"'], [13.375, '13-3/8"'], [7, '7"'], [2.875, '2-7/8"'], [3.5, '3-1/2"'], [0.375, '3/8"'], [20, '20"'], [4.5, '4-1/2"']],
  // qty: [text, default category, metric display?, decimal comma?, canonical value, category, unit, assumed]
  // canonical value written as an expression in field units; pressure goes through the app's kPa factor 6.89476 (plan section 7)
  QTY: [
    ['2500m', 'length', true, false, 2500 / 0.3048, 'length', 'm', false],
    ['2 500 m', 'length', true, false, 2500 / 0.3048, 'length', 'm', false],
    ['8,200 ft', 'length', true, false, 8200, 'length', 'ft', false],
    ['350 bar', 'pressure', true, false, 35000 / 6.89476, 'pressure', 'bar', false],
    ['3000', 'length', true, false, 3000 / 0.3048, 'length', 'm', true],
    ['3000', 'length', false, false, 3000, 'length', 'ft', true],
    ['2500,5 m', 'length', true, true, 2500.5 / 0.3048, 'length', 'm', false],
    ['47#', 'linearMass', false, false, 47, 'linearMass', 'lb/ft', false],
    ['35 MPa', 'pressure', false, false, 35000 / 6.89476, 'pressure', 'MPa', false]
  ],

  // ── typed commands, wave-0 grammar (plan section 8) — written by hand ──
  // A case: t = the text typed, m = Metric display?, dc = decimal comma?, then EITHER
  //   cmds: [[op, args]]  parse() answers ok with exactly these commands in this order; args lists only the pinned keys
  //                       (depths in ft written as expressions, compared to 1e-9 ft; a missing key is not checked), OR
  //   err: [code, …]      parse() answers not ok with exactly these codes in this order; at = the 0-based command of each;
  //                       cand = keys that must be AMONG the candidates of the first error.
  // tvd: k  = the entry is read with a survey double in env.ctx: tvdAt(md) = k × md (then depths are compared to 1e-6 ft).
  // plan (optional) = the dry run of the text on `on`: 'blank' (no strings) | 'A' | 'B' (the FIX wells; the target is the first tubing
  //   string, s5) | a PLACE.BASE name (the one-string model of the placement cases, pipe = PLACE.PIPE):
  //     { on, ok: true, kinds: [line kinds that must be present], ask, page, says: <the assumed unit: the preview has exactly one
  //       line more than the same entry with that unit typed after it, a note that names the unit>,
  //       tops: [the top depth of each row in result.sel, ft], bot: <string bottom, ft>, rows: [[kind, len_ft | null = any]] (the whole
  //       target string), last: {fields of the last row}, row: {fields of the first row in result.sel; blank: keys that must be absent} }
  //     { on, ok: false, err: [codes] }      then M2 is null, sel is empty and every preview line is an 'error' line.
  // A case without `plan` is still run on 'B' (m) or 'A' (ft) for the general rules: the input model is never changed, every line has a
  // known kind and plain text under 300 characters, and a Metric preview shows no foot unit.
  // Failing cases are nonsense or malformed on purpose (never a phrase of the later grammar), so they stay failures when wave 1
  // extends the grammar. Names in passing cases are the full names of the twelve wave-0 entries, or "packer", the plan's own example;
  // an ambiguous case is the START of several names, and only one certain candidate is pinned.
  PHRASES: [
    // Metric display, decimal point
    { id: 'PH-01', t: 'production packer at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], size_in: null, assumed: null, how: 'exact' }]],
      plan: { on: 'B', ok: true, kinds: ['do', 'note'], ask: false, tops: [2000 / 0.3048], bot: 2480.5 / 0.3048 } },                  // inside r13 (52 to 2400 m): split, the tool's length comes out of the run below
    { id: 'PH-02', t: 'packer at 2000m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], assumed: null }]] },                  // a glued unit
    { id: 'PH-03', t: 'Packer @ 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-04', t: 'add production packer at 2 000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], assumed: null }]] }, // a space groups thousands
    { id: 'PH-05', t: 'insert landing nipple at 1950 m', m: true, dc: false, cmds: [['place', { key: 'nipple', mds: [1950 / 0.3048] }]] },
    { id: 'PH-06', t: 'place sliding sleeve @1900m', m: true, dc: false, cmds: [['place', { key: 'sleeve', mds: [1900 / 0.3048] }]] },
    { id: 'PH-07', t: 'put a wireline entry guide at 2300 m', m: true, dc: false, cmds: [['place', { key: 'guide', mds: [2300 / 0.3048] }]] },
    { id: 'PH-08', t: 'set production packer at 2440 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2440 / 0.3048] }]] },
    { id: 'PH-09', t: 'sliding sleeve at 1900 m and 1920 m', m: true, dc: false, cmds: [['place', { key: 'sleeve', mds: [1900 / 0.3048, 1920 / 0.3048], assumed: null }]],
      plan: { on: 'B', ok: true, kinds: ['do', 'note'], tops: [1900 / 0.3048, 1920 / 0.3048], bot: 2480.5 / 0.3048 } },
    { id: 'PH-10', t: 'sliding sleeve at 1900 and 1920 m', m: true, dc: false, cmds: [['place', { key: 'sleeve', mds: [1900 / 0.3048, 1920 / 0.3048], assumed: null }]] },   // the unit of the next depth
    { id: 'PH-11', t: 'sliding sleeve at 1900 m and 1920', m: true, dc: false, cmds: [['place', { key: 'sleeve', mds: [1900 / 0.3048, 1920 / 0.3048], assumed: null }]] },   // the unit of the depth before
    { id: 'PH-12', t: 'sliding sleeve at 1900 & 1920 m', m: true, dc: false, cmds: [['place', { key: 'sleeve', mds: [1900 / 0.3048, 1920 / 0.3048] }]] },
    { id: 'PH-13', t: 'landing nipple at 1950', m: true, dc: false, cmds: [['place', { key: 'nipple', mds: [1950 / 0.3048], assumed: 'm' }]],
      plan: { on: 'B', ok: true, kinds: ['do', 'note'], says: 'm', tops: [1950 / 0.3048], bot: 2480.5 / 0.3048 } },                   // no unit: the display unit, and the preview says so
    { id: 'PH-14', t: 'production packer at 6,500 ft', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [6500], assumed: null }]],
      plan: { on: 'B', ok: true, kinds: ['do'], tops: [6500], bot: 2480.5 / 0.3048 } },                                               // feet typed in Metric display; a comma groups thousands
    { id: 'PH-15', t: "production packer at 6500'", m: true, dc: false, cmds: [['place', { key: 'packer', mds: [6500], assumed: null }]] },               // the prime mark
    { id: 'PH-16', t: 'production packer at 2000 metres', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-17', t: 'production packer at 2000 meters', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-18', t: 'production packer at 2000 mtr', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-19', t: 'production packer at 2000.5 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000.5 / 0.3048] }]] },
    { id: 'PH-20', t: 'production packer at 2000 m md', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-21', t: 'PRODUCTION PACKER AT 2000 M', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    // sizes (D-k: a size typed with a tool is its nominal size, kept in opts.size_in)
    { id: 'PH-22', t: 'production packer 9-5/8" at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], size_in: 9.625 }]],
      plan: { on: 'B', ok: true, kinds: ['do', 'note'], tops: [2000 / 0.3048], row: { kind: 'packer', opts: { size_in: 9.625 }, blank: ['od_in', 'id_in'] } } },
    { id: 'PH-23', t: 'production packer 9 5/8 at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], size_in: 9.625 }]] },
    { id: 'PH-24', t: 'production packer 244.5 mm at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], size_in: 9.625 }]] },
    // strings
    { id: 'PH-25', t: 'tubing 3-1/2" to 3000 m', m: true, dc: false, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 3.5, assumed: null }]],
      plan: { on: 'blank', ok: true, kinds: ['do', 'note'], rows: [['tubing', 3000 / 0.3048]], bot: 3000 / 0.3048,
        last: { kind: 'tubing', od_in: 3.5, blank: ['id_in', 'wt_ppf'] } } },                                                        // 3-1/2" has several weights in the pipe table: the bore stays blank (plan D7)
    { id: 'PH-26', t: 'tubing 3-1/2 to 3000 m', m: true, dc: false, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 3.5 }]] },
    { id: 'PH-27', t: 'tubing 88.9 mm to 3000 m', m: true, dc: false, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 3.5 }]] },
    { id: 'PH-28', t: 'string to 3000 m', m: true, dc: false, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: null, assumed: null }]],
      plan: { on: 'B', ok: true, kinds: ['do'], bot: 3000 / 0.3048,
        rows: [['tubing', 50 / 0.3048], ['sssv', 2 / 0.3048], ['tubing', 2348 / 0.3048], ['sleeve', 1.5 / 0.3048], ['tubing', 38.5 / 0.3048], ['packer', 2 / 0.3048],
          ['tubing', 28 / 0.3048], ['nipple', 0.5 / 0.3048], ['tubing', 529 / 0.3048], ['guide', 0.5 / 0.3048]] } },                  // D-g: the last pipe run grows by 519.5 m, the guide below it moves down
    { id: 'PH-29', t: 'tubing 2-7/8 to 3000', m: true, dc: false, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 2.875, assumed: 'm' }]] },
    { id: 'PH-30', t: 'tubing 3.5 in to 9800 ft', m: true, dc: false, cmds: [['stringTo', { md: 9800, size_in: 3.5, assumed: null }]] },
    // rows
    { id: 'PH-31', t: 'delete row 4', m: true, dc: false, cmds: [['deleteRows', { rows: [4] }]],
      plan: { on: 'B', ok: true, kinds: ['do'], bot: 2480.5 / 0.3048,
        rows: [['tubing', 50 / 0.3048], ['sssv', 2 / 0.3048], ['tubing', 2388 / 0.3048], ['packer', 2 / 0.3048], ['tubing', 28 / 0.3048], ['nipple', 0.5 / 0.3048],
          ['tubing', 9.5 / 0.3048], ['guide', 0.5 / 0.3048]] } },                                                                    // Keep depths (schem-3): the sleeve's 1.5 m go to the run below it (38.5 → 40), which merges with 2348 (rule 8); nothing moves
    { id: 'PH-32', t: 'remove rows 2-4', m: true, dc: false, cmds: [['deleteRows', { rows: [2, 3, 4] }]] },
    { id: 'PH-33', t: 'delete rows 2 to 4', m: true, dc: false, cmds: [['deleteRows', { rows: [2, 3, 4] }]] },
    { id: 'PH-34', t: 'delete rows 2, 5 and 7', m: true, dc: false, cmds: [['deleteRows', { rows: [2, 5, 7] }]] },
    { id: 'PH-35', t: 'move row 6 to 2000 m', m: true, dc: false, cmds: [['moveRow', { row: 6, md: 2000 / 0.3048, assumed: null }]],
      plan: { on: 'B', ok: true, kinds: ['do'], tops: [2000 / 0.3048], bot: 2480.5 / 0.3048,
        rows: [['tubing', 50 / 0.3048], ['sssv', 2 / 0.3048], ['tubing', 1948 / 0.3048], ['packer', 2 / 0.3048], ['tubing', 398 / 0.3048], ['sleeve', 1.5 / 0.3048],
          ['tubing', 68.5 / 0.3048], ['nipple', 0.5 / 0.3048], ['tubing', 9.5 / 0.3048], ['guide', 0.5 / 0.3048]] } },                // D-f: the packer's 2 m go to the run below (28 → 30), which merges with 38.5; split at 2000, the lower part gives up 2
    { id: 'PH-36', t: 'move row 6 to 2000', m: true, dc: false, cmds: [['moveRow', { row: 6, md: 2000 / 0.3048, assumed: 'm' }]] },
    // the two page commands
    { id: 'PH-37', t: 'undo', m: true, dc: false, cmds: [['undo', {}]], plan: { on: 'B', ok: true, kinds: ['do'], page: 'undo' } },
    { id: 'PH-38', t: 'Redo', m: true, dc: false, cmds: [['redo', {}]], plan: { on: 'B', ok: true, kinds: ['do'], page: 'redo' } },
    // several commands in one entry
    { id: 'PH-39', t: 'tubing 3-1/2" to 3000 m\nproduction packer at 2500 m', m: true, dc: false,
      cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 3.5 }], ['place', { key: 'packer', mds: [2500 / 0.3048] }]],
      plan: { on: 'blank', ok: true, kinds: ['do', 'note'], tops: [2500 / 0.3048], bot: 3000 / 0.3048, rows: [['tubing', 2500 / 0.3048], ['packer', null], ['tubing', null]] } },
    { id: 'PH-40', t: 'production packer at 2000 m; landing nipple at 2050 m', m: true, dc: false,
      cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }], ['place', { key: 'nipple', mds: [2050 / 0.3048] }]],
      plan: { on: 'B', ok: true, kinds: ['do'], tops: [2000 / 0.3048, 2050 / 0.3048], bot: 2480.5 / 0.3048 } },
    { id: 'PH-41', t: 'production packer at 2000 m then landing nipple at 2050 m', m: true, dc: false,
      cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }], ['place', { key: 'nipple', mds: [2050 / 0.3048] }]] },
    { id: 'PH-42', t: 'production packer at 2000 m\n\n ; landing nipple at 2050 m ;', m: true, dc: false,
      cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }], ['place', { key: 'nipple', mds: [2050 / 0.3048] }]] },                 // empty parts are skipped
    // names: full catalogue names (short forms belong to the catalogue lane and are checked in the wave-0 tests, not frozen here)
    { id: 'PH-43', t: 'side-pocket mandrel at 1500 m', m: true, dc: false, cmds: [['place', { key: 'spm', mds: [1500 / 0.3048] }]] },
    { id: 'PH-44', t: 'pup joint at 100 m', m: true, dc: false, cmds: [['place', { key: 'pup', mds: [100 / 0.3048] }]] },
    { id: 'PH-45', t: 'crossover at 100 m', m: true, dc: false, cmds: [['place', { key: 'xover', mds: [100 / 0.3048] }]] },
    { id: 'PH-46', t: 'tubing-retrievable subsurface valve at 30 m', m: true, dc: false, cmds: [['place', { key: 'sssv', mds: [30 / 0.3048] }]] },
    { id: 'PH-47', t: 'float shoe at 100 m', m: true, dc: false, cmds: [['place', { key: 'shoe', mds: [100 / 0.3048] }]] },
    // one letter off (five letters or more): read, but only as a question that the next Enter confirms
    { id: 'PH-48', t: 'packet at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], how: 'fuzzy' }]],
      plan: { on: 'B', ok: true, kinds: ['ask', 'do'], ask: true, tops: [2000 / 0.3048], bot: 2480.5 / 0.3048 } },
    { id: 'PH-49', t: 'landing niple at 1950 m', m: true, dc: false, cmds: [['place', { key: 'nipple', mds: [1950 / 0.3048], how: 'fuzzy' }]],
      plan: { on: 'B', ok: true, kinds: ['ask', 'do'], ask: true, tops: [1950 / 0.3048] } },
    // more than one candidate: listed, never applied
    { id: 'PH-50', t: 'tub at 2000 m', m: true, dc: false, err: ['AMBIGUOUS'], at: [0], cand: ['tubing'], plan: { on: 'B', ok: false, err: ['AMBIGUOUS'] } },   // the start of several names
    { id: 'PH-51', t: 'pro at 2000 m', m: true, dc: false, err: ['AMBIGUOUS'], at: [0], cand: ['packer'] },

    // Imperial display, decimal point
    { id: 'PH-52', t: 'production packer at 7000 ft', m: false, dc: false, cmds: [['place', { key: 'packer', mds: [7000], assumed: null }]],
      plan: { on: 'A', ok: true, kinds: ['do', 'note'], ask: false, tops: [7000], bot: 7594 } },                                      // inside r14 (316 to 7446 ft)
    { id: 'PH-53', t: 'production packer at 7,000 ft', m: false, dc: false, cmds: [['place', { key: 'packer', mds: [7000] }]] },
    { id: 'PH-54', t: 'production packer at 7000', m: false, dc: false, cmds: [['place', { key: 'packer', mds: [7000], assumed: 'ft' }]],
      plan: { on: 'A', ok: true, kinds: ['do', 'note'], says: 'ft', tops: [7000], bot: 7594 } },
    { id: 'PH-55', t: 'landing nipple at 6950.5 ft', m: false, dc: false, cmds: [['place', { key: 'nipple', mds: [6950.5] }]] },
    { id: 'PH-56', t: 'production packer at 2000 m', m: false, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], assumed: null }]],
      plan: { on: 'A', ok: true, kinds: ['do'], tops: [2000 / 0.3048], bot: 7594 } },                                                 // metres typed in Imperial display
    { id: 'PH-57', t: 'sliding sleeve at 6900 and 6950 feet', m: false, dc: false, cmds: [['place', { key: 'sleeve', mds: [6900, 6950], assumed: null }]] },
    { id: 'PH-58', t: 'tubing 2 7/8" to 8000 ft', m: false, dc: false, cmds: [['stringTo', { md: 8000, size_in: 2.875, assumed: null }]],
      plan: { on: 'P1', ok: true, kinds: ['do'], bot: 8000, rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['tubing', 6500]],
        last: { kind: 'tubing', od_in: 2.875, blank: ['id_in', 'wt_ppf'] } } },                                                      // another size: a new run from the string bottom (a tapered string)
    { id: 'PH-59', t: 'landing nipple at 400 ft', m: false, dc: false, cmds: [['place', { key: 'nipple', mds: [400] }]],
      plan: { on: 'P1', ok: true, kinds: ['do', 'note'], tops: [400], bot: 1500, rows: [['tubing', 400], ['nipple', null], ['tubing', null], ['packer', 10], ['tubing', 490]] } },
    { id: 'PH-60', t: 'landing nipple at 1600 ft', m: false, dc: false, cmds: [['place', { key: 'nipple', mds: [1600] }]],
      plan: { on: 'P1', ok: true, kinds: ['do', 'note'], tops: [1600], rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', null]] } },     // rule 2: the last run is lengthened
    { id: 'PH-61', t: 'delete row 2', m: false, dc: false, cmds: [['deleteRows', { rows: [2] }]], plan: { on: 'P1', ok: true, kinds: ['do'], bot: 1500, rows: [['tubing', 1500]] } },   // Keep depths (schem-3): the run below takes up the packer's 10 ft and merges with the run above
    { id: 'PH-62', t: 'move row 2 to 400 ft', m: false, dc: false, cmds: [['moveRow', { row: 2, md: 400, assumed: null }]],
      plan: { on: 'P1', ok: true, kinds: ['do'], tops: [400], bot: 1500, rows: [['tubing', 400], ['packer', 10], ['tubing', 1090]] } },
    { id: 'PH-63', t: 'tubing to 1600 ft', m: false, dc: false, cmds: [['stringTo', { md: 1600, size_in: null }]],
      plan: { on: 'P1', ok: true, kinds: ['do'], bot: 1600, rows: [['tubing', 1000], ['packer', 10], ['tubing', 590]] } },
    { id: 'PH-64', t: 'string to 1300 ft', m: false, dc: false, cmds: [['stringTo', { md: 1300, size_in: null }]],
      plan: { on: 'P1', ok: true, kinds: ['do'], bot: 1300, rows: [['tubing', 1000], ['packer', 10], ['tubing', 290]] } },
    { id: 'PH-65', t: 'tubing to 3000 ft', m: false, dc: false, cmds: [['stringTo', { md: 3000, size_in: null }]],
      plan: { on: 'P3', ok: true, kinds: ['do'], bot: 3000, rows: [['tubing', 3000]] } },                                             // an empty string gets its first run

    // decimal comma on (Metric display)
    { id: 'PH-66', t: 'production packer at 2000,5 m', m: true, dc: true, cmds: [['place', { key: 'packer', mds: [2000.5 / 0.3048] }]],
      plan: { on: 'B', ok: true, kinds: ['do'], tops: [2000.5 / 0.3048], bot: 2480.5 / 0.3048 } },
    { id: 'PH-67', t: 'production packer at 2.000,5 m', m: true, dc: true, cmds: [['place', { key: 'packer', mds: [2000.5 / 0.3048] }]] },                 // a point groups thousands in front of a decimal comma
    { id: 'PH-68', t: 'production packer at 2 000,5 m', m: true, dc: true, cmds: [['place', { key: 'packer', mds: [2000.5 / 0.3048] }]] },
    { id: 'PH-69', t: 'sliding sleeve at 1900,5 and 1920,5 m', m: true, dc: true, cmds: [['place', { key: 'sleeve', mds: [1900.5 / 0.3048, 1920.5 / 0.3048] }]] },
    { id: 'PH-70', t: 'tubing 88,9 mm to 3000 m', m: true, dc: true, cmds: [['stringTo', { md: 3000 / 0.3048, size_in: 3.5 }]] },
    { id: 'PH-71', t: 'production packer 9,625" at 2000 m', m: true, dc: true, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048], size_in: 9.625 }]] },
    { id: 'PH-72', t: 'production packer at 8,2 m', m: true, dc: true, cmds: [['place', { key: 'packer', mds: [8.2 / 0.3048] }]] },

    // a true vertical depth goes through the survey
    { id: 'PH-73', t: 'production packer at 1000 m tvd', m: true, dc: false, tvd: 0.5, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]] },
    { id: 'PH-74', t: 'production packer at 1000 m tvd', m: true, dc: false, err: ['TVD_NO_SURVEY'], at: [0], plan: { on: 'B', ok: false, err: ['TVD_NO_SURVEY'] } },

    // failures of the entry itself
    { id: 'PH-75', t: '', m: true, dc: false, err: ['EMPTY'], at: [0], plan: { on: 'B', ok: false, err: ['EMPTY'] } },
    { id: 'PH-76', t: '  \n ; ', m: true, dc: false, err: ['EMPTY'], at: [0] },
    { id: 'PH-77', t: 'frobnicate the well', m: true, dc: false, err: ['UNKNOWN_VERB'], at: [0], plan: { on: 'B', ok: false, err: ['UNKNOWN_VERB'] } },
    { id: 'PH-78', t: 'xyzzy 12', m: false, dc: false, err: ['UNKNOWN_VERB'], at: [0] },
    { id: 'PH-79', t: 'thingamajig at 2000 m', m: true, dc: false, err: ['UNKNOWN_ITEM'], at: [0], plan: { on: 'B', ok: false, err: ['UNKNOWN_ITEM'] } },
    { id: 'PH-80', t: 'add production packer', m: true, dc: false, err: ['NO_DEPTH'], at: [0], plan: { on: 'B', ok: false, err: ['NO_DEPTH'] } },
    { id: 'PH-81', t: 'production packer at', m: true, dc: false, err: ['NO_DEPTH'], at: [0] },
    { id: 'PH-82', t: 'production packer at 12..5 m', m: true, dc: false, err: ['BAD_NUMBER'], at: [0], plan: { on: 'B', ok: false, err: ['BAD_NUMBER'] } },
    { id: 'PH-83', t: 'production packer at 2000,5 m', m: true, dc: false, err: ['BAD_NUMBER'], at: [0] },                                                 // a comma is no decimal mark while the option is off
    { id: 'PH-84', t: 'production packer at 350 bar', m: true, dc: false, err: ['BAD_UNIT'], at: [0], plan: { on: 'B', ok: false, err: ['BAD_UNIT'] } },
    { id: 'PH-85', t: 'production packer at 2000 furlongs', m: true, dc: false, err: ['BAD_UNIT'], at: [0] },
    { id: 'PH-86', t: 'production packer at 5000 psi', m: false, dc: false, err: ['BAD_UNIT'], at: [0] },
    { id: 'PH-87', t: 'production packer at 99999 m', m: true, dc: false, err: ['OUT_OF_RANGE'], at: [0], plan: { on: 'B', ok: false, err: ['OUT_OF_RANGE'] } },
    { id: 'PH-88', t: 'production packer at -5 m', m: true, dc: false, err: ['OUT_OF_RANGE'], at: [0] },
    { id: 'PH-89', t: 'delete row 0', m: true, dc: false, err: ['OUT_OF_RANGE'], at: [0] },
    { id: 'PH-90', t: 'production packer at 2000 m; frobnicate the well', m: true, dc: false, err: ['UNKNOWN_VERB'], at: [1],
      plan: { on: 'B', ok: false, err: ['UNKNOWN_VERB'] } },                                                                          // one bad line: nothing is applied
    // failures of the dry run (the entry reads; the model refuses)
    { id: 'PH-91', t: 'production packer at 2000 m', m: true, dc: false, cmds: [['place', { key: 'packer', mds: [2000 / 0.3048] }]], plan: { on: 'blank', ok: false, err: ['NO_TARGET'] } },
    { id: 'PH-92', t: 'delete row 99', m: false, dc: false, cmds: [['deleteRows', { rows: [99] }]], plan: { on: 'P1', ok: false, err: ['OUT_OF_RANGE'] } },
    { id: 'PH-93', t: 'landing nipple at 4000 ft', m: false, dc: false, cmds: [['place', { key: 'nipple', mds: [4000] }]], plan: { on: 'P8', ok: false, err: ['OUT_ABOVE'] } },
    { id: 'PH-94', t: 'tubing to 900 ft', m: false, dc: false, cmds: [['stringTo', { md: 900, size_in: null }]], plan: { on: 'P1', ok: false, err: ['WOULD_CUT'] } },
    { id: 'PH-95', t: 'landing nipple at 100 ft', m: false, dc: false, cmds: [['place', { key: 'nipple', mds: [100] }]], plan: { on: 'P4', ok: false, err: ['NO_PIPE'] } }
  ],
  // A description typed as one entry on a blank model (casing-less: tubing commands only). Depths in metres; tools keep their
  // placeholder lengths, which come out of the pipe run below each one, so the string still ends at 3000 m.
  DESCRIBE: {
    m: true, dc: false,
    t: 'tubing 3-1/2" to 3000 m\ntubing-retrievable subsurface valve at 50 m\nsliding sleeve at 2400 m\nproduction packer at 2440 m\nlanding nipple at 2470 m\nwireline entry guide at 2998 m',
    ops: ['stringTo', 'place', 'place', 'place', 'place', 'place'],
    kinds: ['tubing', 'sssv', 'tubing', 'sleeve', 'tubing', 'packer', 'tubing', 'nipple', 'tubing', 'guide', 'tubing'],
    tops_m: { sssv: 50, sleeve: 2400, packer: 2440, nipple: 2470, guide: 2998 }, bot_m: 3000, od_in: 3.5, tools: 5
  },

  // ── wave 1, lane L1 (plan sections 4.2, 14 and 17.2; header D-w) ──
  L1: {
    opNotes: ['PERF_LEFT', 'IMPORTED', 'KIND_SET', 'HOST_GONE'],
    noteKeys: { PERF_LEFT: ['ids'], IMPORTED: ['ids'], KIND_SET: ['ids'], HOST_GONE: ['ids'] },
    // rule 2 and setBottom on a casing shoe track (header D-v as corrected; the expected rows worked by hand from the rule). A case runs on a one-string
    // casing model (role casing, id 's1', rows 'r2', 'r3', … in order, pipe PIPE); rows [kind, len_ft]; 'collar' = a float collar. Expected
    // rows are the whole string; pushed = 0-based indexes into the expected rows: the union of the PUSHED notes' ids.
    SHOETRACK: {
      PIPE: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', conn: '', jt_ft: 40 },
      BASE: {
        T1: [['casing', 5000], ['collar', 2], ['casing', 80], ['shoe', 2]],                                   // shoe track of 84 ft; bottom 5084
        T2: [['casing', 5000], ['sleeve', 5], ['casing', 80], ['shoe', 2]],                                   // no float equipment; bottom 5087
        T3: [['casing', 5000], ['collar', 2], ['casing', 80]],                                                // a float collar, no shoe; bottom 5082
        T4: [['casing', 5000], ['collar', 2], ['casing', 40], ['collar', 2], ['casing', 40], ['shoe', 2]]      // two collars; bottom 5086
      },
      CASES: [
        { id: 'ST-1', base: 'T1', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 6000, mode: 'fit',          // 5000 + (6000 − 5000); the track 5005 → 6089
          rows: [['casing', 6000], ['sleeve', 5], ['collar', 2], ['casing', 80], ['shoe', 2]], bot: 6089, notes: ['EXTENDED', 'PUSHED'], pushed: [2, 3, 4] },
        { id: 'ST-2', base: 'T1', op: 'setBottom', md: 6000,                                                             // 5000 + (6000 − 5084)
          rows: [['casing', 5916], ['collar', 2], ['casing', 80], ['shoe', 2]], bot: 6000, notes: ['PUSHED'], pushed: [1, 2, 3] },
        { id: 'ST-3', base: 'T1', op: 'setBottom', md: 5050,                                                             // 5000 − 34: the track joint keeps 80
          rows: [['casing', 4966], ['collar', 2], ['casing', 80], ['shoe', 2]], bot: 5050, notes: ['PUSHED'], pushed: [1, 2, 3] },
        { id: 'ST-4', base: 'T2', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 6000, mode: 'fit',          // D-b as before: 80 + (6000 − 5085)
          rows: [['casing', 5000], ['sleeve', 5], ['casing', 995], ['sleeve', 5], ['shoe', 2]], bot: 6007, notes: ['EXTENDED', 'PUSHED'], pushed: [4] },
        { id: 'ST-5', base: 'T3', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 6000, mode: 'fit',
          rows: [['casing', 6000], ['sleeve', 5], ['collar', 2], ['casing', 80]], bot: 6087, notes: ['EXTENDED', 'PUSHED'], pushed: [2, 3] },
        { id: 'ST-6', base: 'T4', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 5500, mode: 'push',         // from the upper collar
          rows: [['casing', 5500], ['sleeve', 5], ['collar', 2], ['casing', 40], ['collar', 2], ['casing', 40], ['shoe', 2]], bot: 5591, notes: ['EXTENDED', 'PUSHED'], pushed: [2, 3, 4, 5, 6] }
      ]
    },
    fn: ['kindInfo', 'perfNames', 'totals', 'fitAt', 'ignoreCheck'],          // WTS_schem functions beyond the API table
    ops: ['spaceOut', 'setSurface'],                                            // WTS_schem.op, added by the checks file (spaceOut is also API w1)
    revFn: ['next', 'issue', 'diff', 'restore', 'journal'], wpFn: ['importFrom', 'exportTo'],
    consts: { FIT_TIGHT_IN: 0.125, STEEL_PPG: 65.5, SNAP_KEEP: 3, MAX_PUPS: 24 },
    kindInfo: ['kind', 'name', 'sym', 'cat', 'pipe', 'end', 'endItem', 'topItem', 'packer', 'dualPacker', 'seals', 'nipple', 'xover', 'pup', 'collar', 'shoe',
      'endOfLine', 'roles', 'len_ft', 'known'],
    // checks: severity of every code (LINER_LAP: error for a gap, a note giving the lap otherwise); a note is not counted in checksOpen
    sevs: ['error', 'warn', 'note'],
    sev: { XOVER_MISSING: 'warn', CONN_MISMATCH: 'warn', TOO_WIDE: 'error', NOT_IN_CASING: 'warn', OPENHOLE_IN_CASING: 'warn', BELOW_TD: 'error',
      BELOW_PBTD: 'warn', STRING_BELOW_SHOE: 'warn', IN_PERFS: 'note', ROW_NO_SIZE: 'note', ROW_NO_LEN: 'warn', LEN_NOMINAL: 'note', LINE_NO_FEED: 'error',
      FEED_NOT_SET: 'warn', VALVE_NO_LINE: 'warn', NIPPLE_ORDER: 'warn', HANGER_NOT_TOP: 'warn', END_NOT_LAST: 'warn', FLOAT_POS: 'warn', CASING_ORDER: 'warn',
      HOLE_TOO_SMALL: 'error', CASING_TOO_BIG: 'error', TOC_BAD: 'warn', LINER_LAP: 'error', PERF_NOT_CASED: 'warn', PERF_ORPHAN: 'warn', DUAL_STAGGER: 'warn',
      DUAL_FIT: 'error', DUAL_LAND: 'warn', SERIAL_DUP: 'warn', REF_MISSING: 'warn', INFO_MISSING: 'note', ROLE_MISMATCH: 'note',
      INNER_FIT: 'error', INNER_VALVE: 'warn', INNER_BLOCKED: 'error', INNER_HANG: 'warn', INNER_END: 'note', INNER_BEHIND: 'note', INNER_ASK: 'note' },
    check: ['key', 'code', 'sev', 'text', 'at', 'fix', 'rows'], checkMore: ['fixes', 'ignored'], checkAt: ['sid', 'rowId', 'id'],
    fix: ['label', 'op', 'args'], fixAsk: ['what', 'cat', 'default_ft', 'ref_ft'],
    fixOps: { XOVER_MISSING: 'insertRow', STRING_BELOW_SHOE: 'setBottom', IN_PERFS: 'setBottom', LINE_NO_FEED: 'updateRow', VALVE_NO_LINE: 'addLine',
      HANGER_NOT_TOP: 'moveBy', END_NOT_LAST: 'moveBy', DUAL_STAGGER: 'moveTo', DUAL_LAND: 'setBottom', INNER_ASK: 'updateString' },
    landDefault: { ft: 100, m: 30 },                                            // the asked distance of a landing fix, labelled as a default
    // fit (plan section 14, D8): the five verdicts; stats().fit = the deepest packer with these keys, list = every packer the same way
    verdicts: ['passes', 'close', 'tooWide', 'outsideRange', 'noSize', 'partial'],
    statsFit: ['rowId', 'setId_in', 'aboveShoe_ft', 'sid', 'casingSid', 'drift_in', 'od_in', 'clearDrift_in', 'verdict', 'aboveTopPerf_ft', 'list'],
    fitAt: ['rowId', 'sid', 'od_in', 'casing', 'pass', 'setId_in', 'clearDrift_in', 'clearId_in', 'verdict', 'words', 'text', 'aboveShoe_ft', 'aboveTopPerf_ft', 'range'], fitAtOptional: ['host', 'unknown'],
    totals: ['sid', 'rows', 'joints', 'pups', 'tools', 'len_ft', 'wtAir_lb', 'wtBuoy_lb', 'noWeight', 'measured', 'fluid_ppg', 'steel_ppg'],
    linePath: ['id', 'sid', 'kind', 'side', 'clamp', 'ch', 'toRow', 'top_ft', 'end_ft', 'len_ft', 'rows', 'feed', 'couplings', 'joints', 'cross', 'mid'],
    protectors: ['lines', 'bySide', 'byCh', 'cross', 'mid', 'total'], protSide: ['cross', 'mid', 'byCh'],
    ctx: ['ok', 'kind', 'tvdAt', 'incAt', 'tdMd', 'warnings', 'at'], ctxMc: ['stations', 'dropped', 'tieIn', 'noAzi', 'anyAzi'], ctxAt: ['tvd', 'n', 'e', 'inc', 'azi', 'dep'],
    ctxOf: ['tvdAt', 'incAt', 'path', 'fluid_ppg'], ctxKinds: ['mc', 'tvd', 'vertical'],
    rev: ['rev', 'status', 'desc', 'by', 'date', 'snap'], revStatus: ['Draft', 'For review', 'Approved', 'As built'],
    // rev.next: [labels issued, oldest first] → the next label
    revNext: [[[], 'A'], [['A'], 'B'], [['A', 'B'], 'C'], [['Z'], 'AA'], [['AZ'], 'BA'], [['C02'], 'C03'], [['7'], '8'], [['P9'], 'P10']],
    diff: ['since', 'added', 'changed', 'removed', 'n', 'items'], diffItem: ['change', 'type', 'id'], diffTypes: ['string', 'row', 'perf', 'plug', 'line', 'form', 'survey'],
    journal: ['kind', 'route', 'text'],
    wpRow: ['kind', 'tubKey', 'id', 'od', 'wall', 'rough', 'topMd', 'botMd'], wpExport: ['ok', 'patch', 'said'], wpMax: 10,
    methods: ['schem.buoyed_weight', 'schem.fit_verdict', 'schem.protector_rule', 'schem.inner_volumes'],
    // the full statistics of the two fixed wells by hand (the rows of FIX). Depths and lengths in the well's unit; terms: weight [lb/ft,
    // length], capTbg [ID, length] → capacity(ID) × length, capAnn [casing ID, OD, length] → annularCapacity × length; buoyed at fluid_ppg.
    stats: {
      fluid_ppg: 8.6,
      wellA: { unit: 'ft', td: 10400, stringBot: 7594, deepestShoe: 10180, tools: 8, lines: 1, checksOpen: 0, joints: 244, pups: 1, len: 7594,
        wt: [[9.3, 7564]], minId: [2.75, 'r19'], capTbg: [[2.992, 7564]], capAnn: [[8.681, 3.5, 7512]], ratingMin: [5000, 'r17'],
        fit: { rowId: 'r17', setId_in: 8.681, aboveShoe: 482, sid: 's5', casingSid: 's3', drift_in: 8.525, od_in: null, clearDrift_in: null, verdict: 'noSize',
          aboveTopPerf: 2332, n: 1 } },
      wellB: { unit: 'm', td: 3200, stringBot: 2480.5, deepestShoe: 3200, tools: 6, lines: 1, checksOpen: 0, joints: 260, pups: 0, len: 2480.5,
        wt: [[6.5, 2474]], minId: [2.441, 'r11'], capTbg: [[2.441, 2474]], capAnn: [[8.681, 2.875, 2440]], ratingMin: [null, null],
        fit: { rowId: 'r16', setId_in: 8.681, aboveShoe: 158, sid: 's5', casingSid: 's3', drift_in: 8.525, od_in: null, clearDrift_in: null, verdict: 'noSize',
          aboveTopPerf: 608, n: 1 } }
    },
    // the checks of the two fixed wells: no error or warning; at least these notes (tool sizes not entered, placeholder lengths, the liner
    // lap, the drawing information)
    checks: {
      wellA: { open: [], notes: ['ROW_NO_SIZE:r9', 'ROW_NO_SIZE:r11', 'ROW_NO_SIZE:r13', 'ROW_NO_SIZE:r15', 'ROW_NO_SIZE:r17', 'ROW_NO_SIZE:r19',
        'ROW_NO_SIZE:r20', 'ROW_NO_SIZE:r21', 'LEN_NOMINAL:r9', 'LEN_NOMINAL:r11', 'LEN_NOMINAL:r13', 'LEN_NOMINAL:r15', 'LEN_NOMINAL:r19', 'LEN_NOMINAL:r21',
        'LINER_LAP:s4', 'INFO_MISSING'] },
      wellB: { open: [], notes: ['ROW_NO_SIZE:r10', 'ROW_NO_SIZE:r12', 'ROW_NO_SIZE:r14', 'ROW_NO_SIZE:r16', 'ROW_NO_SIZE:r18', 'ROW_NO_SIZE:r20',
        'LEN_NOMINAL:r10', 'LEN_NOMINAL:r12', 'LEN_NOMINAL:r14', 'LEN_NOMINAL:r18', 'LEN_NOMINAL:r20', 'LINER_LAP:s4', 'INFO_MISSING'] }
    }
  },

  // ── a string inside the tubing (plan section 19; header D-ac) ──
  INNER: {
    nest: ['host', 'how'], nestHow: ['in', 'size'], nestGap_in: 0.02, seatTol_in: 0.02,
    innerOf: ['sid', 'host', 'hang', 'over', 'belowHost_ft', 'toTopPerf_ft', 'fit', 'valves', 'blocks', 'behind', 'packers', 'vol', 'area', 'wtAir_lb', 'on'],
    hang: ['how', 'rowId', 'md_ft'], hangHow: ['wellhead', 'sealed', 'open', 'none'], over: ['top_ft', 'bot_ft'],
    fit: ['verdict', 'od_in', 'lim_in', 'clear_in', 'hostRowId', 'rowId', 'unknown', 'noOd'],
    vol: ['in_bbl', 'ann_bbl', 'above_bbl', 'below_bbl', 'liquid_bbl', 'metal_bbl', 'host_bbl', 'tail_bbl', 'closed_bbl'], area: ['in_in2', 'ann_in2', 'host_in2'],
    // op.addInner(M, spec, o); a permanent string is kind tubing, a job string kind work (pipe kind ct when none is given)
    spec: ['in', 'name', 'kind', 'pipe', 'top_ft', 'bot_ft', 'hang', 'equip'], kinds: ['tubing', 'work'], names: { tubing: 'Velocity string', work: 'Coiled tubing' },
    removeInner: ['keep', 'remove'],
    refusals: ['NO_STRING', 'BAD_KIND', 'BAD_DEPTH', 'OVERLAP'],
    // the item that says how the string is held: hang → catalogue entry (none: no item)
    hangItem: { wellhead: 'thanger', sealed: 'hangpack', open: 'hangslip' },
    entries: { hangpack: { name: 'Hang-off packer (seals in the tubing)', abbr: 'HOP', sym: 'packer_ret', cat: 'packers', end: 'top', states: ['set', 'unset'] },
      hangslip: { name: 'Hang-off tool (no seal)', abbr: 'HOT', sym: 'anchor', cat: 'packers', end: 'top', states: ['set', 'unset'] } },
    // a check whose severity can differ from L1.sev: INNER_VALVE is a note for a job string, INNER_BEHIND a warning (an open sleeve, a live gas-lift valve, a
    // packer that closes the space)
    sevOther: { INNER_VALVE: 'note', INNER_BEHIND: 'warn' },
    closeSyms: ['sssv', 'sssv_wr', 'injv', 'tester', 'lubricator', 'sstt'], plugSyms: ['plug', 'standing', 'checkv'], behindSyms: ['sleeve', 'icv', 'spm', 'glm', 'cim'],
    // wp.exportTo(M, {flow}): the way the well flows
    wp: { errors: ['ASK_FLOW', 'ANNULUS_PATH'], choice: ['flow', 'text'], flowHost: 'host', importName: 'Inner string' },
    // the typed command (plan section 19.11)
    cmd: { op: 'innerTo', args: ['what', 'host', 'size_in', 'wt_ppf', 'grade', 'top_ft', 'md', 'opts', 'assumed'], whats: ['velocity string', 'siphon string', 'coiled tubing', 'inner string'] },
    // phrases on example A-1 (its Tubing active, imperial, feet). after = the ids typed before it; on = the active string when it is not Tubing; str = the string
    // named afterwards: top / bot in ft, od / id in inches (a size in mm / 25.4), rows0 = the kind of its first row (null: a pipe run); err = the code of the refusal;
    // say = texts the preview, the notes or the refusal contain. Sizes typed in mm are free examples
    PHRASES: [
      { id: 'IX-1', t: 'velocity string 1.9 from 330 to 7000', str: { name: 'Velocity string', in: 'Tubing', kind: 'tubing', pipe: 'tubing', od: 1.9, id: 1.61, wt: 2.9, top: 330, bot: 7000, rows0: 'hangpack' }, say: ['inside Tubing'] },
      { id: 'IX-2', t: 'velocity string 1.9 to 7000', err: 'NO_DEPTH', say: ['316', 'wellhead'] },
      { id: 'IX-3', t: 'velocity string 1.9 from the wellhead to 7000', str: { name: 'Velocity string', in: 'Tubing', kind: 'tubing', pipe: 'tubing', od: 1.9, id: 1.61, wt: 2.9, top: 0, bot: 7000, rows0: 'thanger' }, say: ['inside Tubing', 'cannot close'] },
      { id: 'IX-4', t: 'velocity string from 330 to 7000', str: { name: 'Velocity string', in: 'Tubing', kind: 'tubing', pipe: 'tubing', od: null, id: null, wt: null, top: 330, bot: 7000, rows0: 'hangpack' }, say: ['Its size is not known yet.'] },
      { id: 'IX-5', t: 'velocity string 3-1/2" from 330 to 7000', err: 'BAD_LEN', say: ['does not go inside Tubing'] },
      { id: 'IX-6', t: 'run 1.9 inside the tubing from 330 ft to 7000 ft', same: 'IX-1' },
      { id: 'IX-7', t: 'siphon string 1.9 from 330 to 7000, hang open', str: { name: 'Velocity string', in: 'Tubing', kind: 'tubing', pipe: 'tubing', od: 1.9, id: 1.61, wt: 2.9, top: 330, bot: 7000, rows0: 'hangslip' }, say: ['inside Tubing'] },
      { id: 'IX-8', t: 'coiled tubing 50 mm from the wellhead to 2100 m, id 40 mm', str: { name: 'Coiled tubing', in: 'Tubing', kind: 'work', pipe: 'ct', od: 50 / 25.4, id: 40 / 25.4, wt: null, top: 0, bot: 2100 / 0.3048, rows0: null }, say: ['inside Tubing'] },
      { id: 'IX-9', t: 'coiled tubing 50 mm from the wellhead to 2100 m', str: { name: 'Coiled tubing', in: 'Tubing', kind: 'work', pipe: 'ct', od: 50 / 25.4, id: null, wt: null, top: 0, bot: 2100 / 0.3048, rows0: null },
        say: ['No inside diameter: volumes and the flow path cannot be worked out.'] },
      { id: 'IX-10', t: 'hang coiled tubing 50 mm from 330 ft to 7000 ft, id 40 mm', str: { name: 'Coiled tubing', in: 'Tubing', kind: 'tubing', pipe: 'ct', od: 50 / 25.4, id: 40 / 25.4, wt: null, top: 330, bot: 7000, rows0: 'hangpack' }, say: ['inside Tubing'] },
      { id: 'IX-11', t: 'velocity string 1.9 from 312 to 7000', err: 'BAD_DEPTH', say: ['312', '316'] },
      { id: 'IX-12', after: ['IX-1'], t: 'velocity string to 7200', str: { name: 'Velocity string', top: 330, bot: 7200 } },
      { id: 'IX-13', after: ['IX-1'], on: 'Velocity string', t: 'tubing to 7700', str: { name: 'Tubing', top: 0, bot: 7700 }, other: { name: 'Velocity string', top: 330, bot: 7000 }, say: ['Tubing'] },
      { id: 'IX-14', after: ['IX-1'], t: 'set velocity string top to 400', str: { name: 'Velocity string', top: 400, bot: 7000 } },
      { id: 'IX-15', after: ['IX-1'], t: 'rename velocity string to Siphon', str: { name: 'Siphon', top: 330, bot: 7000 } },
      { id: 'IX-16', after: ['IX-1'], t: 'pull the velocity string', gone: 'Velocity string' },
      { id: 'IX-17', after: ['IX-1'], t: 'move LN2 to 6900', row: { str: 'Velocity string', kind: 'nipple', top: 6900 }, bothTabs: true },
      { id: 'IX-18', after: ['IX-1'], t: 'new velocity string 1.9 from 330 to 7000', err: 'OVERLAP', say: ['Velocity string is already inside Tubing from 330'] },
      { id: 'IX-19', t: 'template velocity to 7000', err: 'NO_DEPTH', say: ['316', 'wellhead'], keeps: 'Tubing' },
      { id: 'IX-20', blank: true, t: 'velocity string 1.9 to 7000', err: 'NO_TARGET', say: ['There is no tubing to hang it in'] },
      { id: 'IX-21', t: 'hang coiled tubing 50 mm at 330 ft to 7000 ft, id 40 mm', same: 'IX-10' },
      { id: 'IX-22', t: 'capillary string inside the tubing to 7000', err: 'BAD_NUMBER', say: ['size', 'capillary string 1/4 x 0.049 in inside the tubing to 7000'] }
    ]
  }
});
