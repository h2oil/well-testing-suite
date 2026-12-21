// prism-build/tests/_schem-shapes.js — release 6.0 "Well Schematic Builder" — FROZEN contract fixture (docs/WELL-SCHEMATIC-PLAN.md).
// Plain data only. Written at the 6.0 Wave 0, then frozen: a lane that needs a contract change asks the lead (plan record, VERSION bump,
// new hash in schem-shapes.test.js). Field units inside: ft (depths, lengths), in (diameters), lb/ft, psi. A depth authored in metres is
// written as <metres> / 0.3048 (plan D2). Every number below is our own arithmetic on the plan's rules or plain example input;
// pipe sizes are rows of WTS_tubulars (plan D7). No expected value in this file was copied from engine output.
//
// What is pinned and what is not:
//   - codes, op names, keys, depths, row lists and note codes are pinned;
//   - message and preview WORDING is never pinned (only the kind of a preview line and its code);
//   - the catalogue grows in wave 1, so passing PHRASES use the full names of the twelve wave-0 entries (or "packer", the plan's own
//     example) and candidate lists are "include", never "equal"; short forms (pkr, ssd, weg …) are not frozen here;
//   - note codes are compared as SETS (their order is not part of the contract).
//
// Decisions taken at Wave 0 where the plan is silent (each is also in the Wave-0 report as an open question for the lead):
//   D-a  PUSHED (section 4.3 rules 3 to 6) is emitted exactly when the string bottom ends deeper than before, also when no row
//        sits below the item (an insert at the exact string bottom says PUSHED: rule 5, "otherwise PUSHED"). Rule 2 says EXTENDED only.
//        Wave-0 review: every other operation that moves rows it was not asked to move (setBottom, deleteRows, updateRow, moveTo,
//        moveBy, duplicate, insertRow, addJoints, insertAssembly) says so in ONE PUSHED note that names the moved tools and their new
//        depths, up or down (PL-38, PL-39); moveTo also says PUSHED when the string bottom ends deeper. Rows that only merged are not
//        counted (PL-45).
//   D-b  Rule 2: the LAST ROW must be a pipe run without measured joints to be lengthened; a string that ends with a tool or a
//        measured run, or has no rows, gets a new run of S.pipe from its bottom down to md.
//   D-c  "usable S.pipe" = S.pipe.kind is a catalogue entry with pipe:true. Its OD / ID / weight may be blank (plan D7: a size is
//        never invented; "tubing to 3000 m" with no size gives a run of blank size).
//   D-d  SNAPPED (rule 4) is emitted only when the landed depth differs from the asked depth by more than EPS (not pinned below).
//   D-e  Rule 8 merges two adjacent unmeasured pipe runs only when they are equal in every field except id, len_ft and count
//        (the plan's spec fields and also name, grp, note …), so a merge never loses information.
//   D-f  moveTo / deleteRows {keepDepths:true}: the freed length goes to the adjacent pipe run without measured joints BELOW the
//        removed row, else to the one ABOVE (pinned: PL-31, PL-32, PL-44). With no adjacent one: the nearest such run below (the rows
//        in between move up, PUSHED); never a run further above (the lead's wave-0 decision); with none below the gap closes, so no
//        row above the gap ever moves (PL-46).
//   D-g  setBottom moves the string bottom to md by lengthening or trimming the last pipe run of the string; rows below that run
//        (a bottom assembly) keep their lengths and move with it, named in a PUSHED note (PL-38, PL-39). Lengthening a string whose
//        last pipe run is measured, or that has no pipe run, adds a new run of S.pipe after its last pipe run (at the end when there
//        is none).
//   D-h  ids: one counter M.next for every kind of item; prefixes in SHAPE.idPrefix (the plan lists 'k1' without saying whether it
//        is a plug or a mark: plug = k, mark = m).
//   D-i  A device write that fails has no code in the plan's error list: store.write answers STORAGE (STORE.errors). LOCKED is
//        also answered when the stored record was written by a newer model version (it is never overwritten).
//   D-j  stats (first six, wave 0): td = the deeper of openHole.td_ft and deepestShoe (null when neither exists);
//        deepestShoe = deepest bottom of a role 'casing' string (null when none); stringBot = deepest bottom of a role 'tubing'
//        string (null when none); tools = rows of every string whose catalogue entry is not pipe:true; lines = M.lines.length;
//        checksOpen = null until WTS_schem.checks exists (wave 1) — EXPECT pins null for wave 0, not a stand-in number.
//   D-k  A size typed with a TOOL ("packer 9-5/8 at 2500 m") is a nominal size, not an OD: it is kept in row.opts.size_in and the
//        row's od_in / id_in stay blank. A size typed with a pipe item or a string command selects the pipe (WTS_tubulars row when
//        the weight is unambiguous, else the OD only).
// Added at the wave-0 review (2026-12-21; schem-2):
//   D-l  A line is never lost without a word: a line that ended on a pipe run which merged into the run above ends on that run; a
//        line whose end row (or string) is gone is removed and named in a LINE_REMOVED note (a code added after the plan's seven).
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
'use strict';
module.exports = Object.freeze({
  VERSION: 'schem-2',

  // ── codes (plan sections 4.2, 8 and the checks of 49-calc-schem-checks.js) ──
  CODES: {
    opErrors: ['OUT_ABOVE', 'NO_PIPE', 'NO_STRING', 'NO_ROW', 'WOULD_CUT', 'BAD_DEPTH', 'BAD_LEN', 'BAD_KIND', 'BAD_ORDER', 'OVERLAP', 'TOO_BIG', 'LOCKED'],
    opNotes: ['EXTENDED', 'PUSHED', 'SNAPPED', 'OCCUPIED', 'SPLIT', 'MERGED', 'NOMINAL_LEN', 'LINE_REMOVED'],   // LINE_REMOVED: D-l (wave-0 review)
    cmdErrors: ['EMPTY', 'UNKNOWN_VERB', 'UNKNOWN_ITEM', 'AMBIGUOUS', 'NO_DEPTH', 'BAD_NUMBER', 'BAD_UNIT', 'NO_TARGET', 'TVD_NO_SURVEY', 'OUT_OF_RANGE'],
    checks: ['XOVER_MISSING', 'CONN_MISMATCH', 'TOO_WIDE', 'NOT_IN_CASING', 'BELOW_TD', 'STRING_BELOW_SHOE', 'ROW_NO_SIZE', 'ROW_NO_LEN', 'LEN_NOMINAL',
      'LINE_NO_FEED', 'FEED_NOT_SET', 'VALVE_NO_LINE', 'NIPPLE_ORDER', 'CASING_ORDER', 'HOLE_TOO_SMALL', 'CASING_TOO_BIG', 'TOC_BAD', 'LINER_LAP',
      'PERF_NOT_CASED', 'PERF_ORPHAN', 'DUAL_STAGGER', 'DUAL_FIT', 'REF_MISSING', 'INFO_MISSING']
  },
  // store (plan D3 / D4; D-i above): one well-scoped key, one writer, one event on document
  STORE: { KEY: 'wts_schematic', CAP_BYTES: 400000, EVENT: 'wts:schematic-changed', errors: ['TOO_BIG', 'LOCKED', 'STORAGE'] },
  CONST: { VERSION: '1.0.0', CAP_BYTES: 400000, EPS: 1e-6 },
  FEATURES: ['sheet', 'shop', 'pictures', 'qr', 'wpSend', 'fullscreen'],   // WTS_schem.FEATURES keys, all booleans, all false at wave 0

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

  // ── public API by namespace. fn.w0 = built at wave 0 (schem-shapes.test checks them); fn.w1 = wave 1 or later. val = non-function members. ──
  // A namespace is checked only when its source file is on disk (the page file belongs to the page lane).
  API: {
    WTS_schem: { file: '49-calc-schem-model.js',
      fn: { w0: ['blank', 'normalize', 'validate', 'clone', 'find', 'depths', 'at', 'casingAt', 'tally', 'stats'], w1: ['checks', 'applyFix'] },
      val: { w0: { VERSION: 'string', CAP_BYTES: 'number', EPS: 'number', FEATURES: 'object', op: 'object', store: 'object' }, w1: { rev: 'object', wp: 'object' } } },
    'WTS_schem.op': { file: '49-calc-schem-model.js',
      fn: { w0: ['placeAt', 'insertRow', 'appendRow', 'moveTo', 'moveBy', 'deleteRows', 'duplicate', 'updateRow', 'setBottom', 'addJoints', 'group', 'ungroup',
        'addString', 'updateString', 'removeString', 'setOpenHole', 'addPerf', 'updatePerf', 'removePerf', 'addPlug', 'updatePlug', 'removePlug',
        'addForm', 'updateForm', 'removeForm', 'addMark', 'updateMark', 'removeMark', 'addLine', 'updateLine', 'removeLine',
        'setRef', 'setDoc', 'setView', 'setSheet', 'applyLayout', 'applyTemplate', 'insertAssembly'], w1: ['spaceOut'] },
      val: { w0: {}, w1: {} } },
    'WTS_schem.store': { file: '49-calc-schem-model.js', fn: { w0: ['read', 'write'], w1: [] }, val: { w0: { KEY: 'string' }, w1: {} } },
    'WTS_schem.rev': { file: '49-calc-schem-checks.js', fn: { w0: [], w1: ['issue', 'diff', 'next'] }, val: { w0: {}, w1: {} } },
    'WTS_schem.wp': { file: '49-calc-schem-checks.js', fn: { w0: [], w1: ['importFrom', 'exportTo'] }, val: { w0: {}, w1: {} } },
    WTS_schem_fmt: { file: '40-calc-schem-fmt.js',
      fn: { w0: ['metric', 'dc', 'esc', 'lab', 'dv', 'fromDisp', 'fmt', 'num', 'cellText', 'depth', 'len', 'dia', 'sizeName', 'parseSize', 'unitWord', 'qty'], w1: [] },
      val: { w0: { CATS: 'array' }, w1: {} } },
    WTS_schem_lib: { file: '40-calc-schem-lib.js',
      fn: { w0: ['find', 'entry', 'byCat', 'search', 'pipeSpec', 'sizes'], w1: [] },
      val: { w0: { CATS: 'array', ENTRIES: 'object', LAYOUTS: 'object', TEMPLATES: 'object', SAMPLES: 'object', ROCKS: 'array' }, w1: {} } },
    WTS_schem_draw: { file: '49-calc-schem-draw.js',
      fn: { w0: ['map', 'radial', 'layout', 'svg', 'symbol'], w1: [] },
      val: { w0: { SYMBOL_KEYS: 'array', symbols: 'object' }, w1: {} } },
    WTS_schem_cmd: { file: '49-calc-schem-cmd.js',
      fn: { w0: ['parse', 'plan'], w1: [] },
      val: { w0: { EXAMPLES: 'array', HELP: 'array' }, w1: {} } },
    // plan section 9 — the page lane's namespace (names as the plan lists them). dropAt serves drag and drop and the library click
    // (wave 2 lanes); the wave-0 shell may already have it.
    WTS_schem_page: { file: '49-calc-schem.js',
      fn: { w0: ['api', 'state', 'model', 'load', 'run', 'commit', 'select', 'view', 'undo', 'redo'], w1: ['dropAt'] },
      val: { w0: { test: 'object' }, w1: {} } }
  },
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
    model: ['v', 'next', 'ref', 'strings', 'openHole', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'doc', 'sheet', 'view', 'revs', 'asm', 'ignore'],
    ref: ['datum', 'name', 'elev_ft', 'gl_ft', 'water_ft', 'offshore'],
    string: ['id', 'role', 'kind', 'name', 'top_ft', 'pipe', 'hole_in', 'toc_ft', 'rows'],          // every key always present; hole_in / toc_ft null on role 'tubing'
    pipe: ['kind', 'od_in', 'id_in', 'wt_ppf', 'grade', 'conn', 'jt_ft'],                            // every key always present; numbers null and texts '' when blank
    rowAlways: ['id', 'kind', 'name', 'len_ft'],
    rowOptional: ['od_in', 'id_in', 'jt_ft', 'count', 'lens_ft', 'wt_ppf', 'grade', 'conn', 'topEnd', 'botEnd', 'rating_psi', 'sealBore_in', 'material', 'equip',
      'partNo', 'serial', 'pen', 'opts', 'state', 'label', 'note', 'grp', 'barrier', 'lenNom'],      // each omitted when empty
    openHole: ['dia_in', 'td_ft'],
    perf: ['id', 'top_ft', 'bot_ft', 'spf', 'phase', 'status', 'name'],
    plug: ['id', 'kind', 'top_ft', 'bot_ft', 'name', 'note'],
    form: ['id', 'name', 'top_ft', 'bot_ft', 'rock'],
    mark: ['id', 'name', 'md_ft'],
    line: ['id', 'kind', 'name', 'sid', 'toRow', 'side', 'clamp', 'ch'],
    doc: ['title', 'no', 'by', 'chk', 'app', 'status', 'notes'],
    sheet: ['paper', 'land', 'parts'],
    sheetParts: ['rows', 'casing', 'lines', 'rock', 'notes', 'checks'],
    view: ['labels', 'line2', 'shoes', 'marks', 'rock', 'scale', 'barriers', 'theme'],
    idPrefix: { string: 's', row: 'r', perf: 'p', plug: 'k', form: 'f', mark: 'm', line: 'l', group: 'g', asm: 'a' },
    enums: {
      datum: ['RKB', 'KB', 'DF', 'GL', 'MSL'], role: ['casing', 'tubing'],
      casingKinds: ['conductor', 'surface', 'intermediate', 'production', 'liner', 'tieback', 'slotted'], tubingKinds: ['tubing', 'long', 'short', 'work'],
      perfStatus: ['open', 'squeezed', 'planned'], plugKinds: ['bridge', 'cement', 'retainer', 'sand', 'pbtd', 'fish'],
      lineKinds: ['hyd', 'elec', 'fibre', 'chem'], lineSide: ['L', 'R'], lineClamp: ['cross', 'mid', 'both', 'none'],
      paper: ['A4', 'A3', 'Letter', 'Tabloid'], labels: ['tools', 'all', 'off'], line2: ['md', 'size', 'tvd', 'len', 'rating', 'none'],
      scale: ['fit', 'true'], theme: ['auto', 'dark', 'paper'], barrier: ['', 'P', 'S'], placeMode: ['fit', 'push']
    },
    defaults: {
      ref: { datum: 'RKB', name: '', elev_ft: null, gl_ft: null, water_ft: null, offshore: false },
      doc: { title: '', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true } },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' }
    },
    // results
    opOk: ['ok', 'M', 'sel', 'notes'], opFail: ['ok', 'error'], error: ['code', 'text'], note: ['code', 'text'],
    errorWouldCut: ['code', 'text', 'rows'],                                                         // WOULD_CUT also lists the ids of the rows in the way
    find: ['type', 'sid', 'i', 'obj'], findTypes: ['string', 'row', 'perf', 'plug', 'form', 'mark', 'line', 'asm'],
    depths: ['byString', 'td', 'deepestShoe', 'stringBot', 'order'], depthsString: ['top', 'bot', 'rows'],
    depthsRow: ['id', 'i', 'top', 'bot', 'len', 'tvdTop', 'tvdBot'],                                 // tvd = md when ctx.tvdAt is absent (vertical)
    at: ['i', 'id', 'top', 'bot', 'pipe', 'edge'],                                                   // a depth on a boundary answers the row BELOW it with edge 'top'; the string bottom answers the last row with edge 'bot'
    tally: ['n', 'id', 'kind', 'name', 'top', 'bot', 'len', 'od', 'id_in', 'cum', 'jointsText', 'grp', 'lenNom'],
    stats0: ['td', 'stringBot', 'deepestShoe', 'tools', 'lines', 'checksOpen'],
    storeOk: ['ok', 'bytes'],
    map: ['yOf', 'mdOf', 'height', 'breaks'], mapBreak: ['md0', 'md1', 'y0', 'y1', 'short'], radial: ['rOf', 'width'],
    layout: ['map', 'radial', 'cols', 'width', 'height', 'items', 'labels'], layoutCols: ['ruler', 'rock', 'shoes', 'well', 'labels'],
    svg: ['svg', 'width', 'height', 'map'],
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
      perfs: [{ id: 'p22', top_ft: 9850, bot_ft: 9910, spf: 6, phase: 60, status: 'open', name: 'Zone 1' }],
      plugs: [{ id: 'k23', kind: 'pbtd', top_ft: 10150, bot_ft: null, name: 'PBTD', note: '' }],
      forms: [{ id: 'f24', name: 'Cap shale', top_ft: 9400, bot_ft: null, rock: 'shale' }, { id: 'f25', name: 'Example sand', top_ft: 9820, bot_ft: null, rock: 'sand' }],
      marks: [{ id: 'm26', name: 'Liner top', md_ft: 7700 }],
      lines: [{ id: 'l27', kind: 'hyd', name: 'Control line', sid: 's5', toRow: 'r13', side: 'L', clamp: 'cross', ch: 1 }],
      doc: { title: 'Example well A-1', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true } },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' },
      revs: [], asm: [], ignore: []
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
      perfs: [{ id: 'p21', top_ft: 3050 / 0.3048, bot_ft: 3080 / 0.3048, spf: null, phase: null, status: 'open', name: 'Zone 1' }],
      plugs: [{ id: 'k22', kind: 'pbtd', top_ft: 3170 / 0.3048, bot_ft: null, name: 'PBTD', note: '' }],
      forms: [{ id: 'f23', name: 'Cap shale', top_ft: 2950 / 0.3048, bot_ft: null, rock: 'shale' }, { id: 'f24', name: 'Example sand', top_ft: 3040 / 0.3048, bot_ft: null, rock: 'sand' }],
      marks: [{ id: 'm25', name: 'Liner top', md_ft: 2500 / 0.3048 }],
      lines: [{ id: 'l26', kind: 'hyd', name: 'Control line', sid: 's5', toRow: 'r12', side: 'L', clamp: 'cross', ch: 1 }],
      doc: { title: 'Example well B-2', no: '', by: '', chk: '', app: '', status: '', notes: [] },
      sheet: { paper: 'A4', land: false, parts: { rows: true, casing: true, lines: true, rock: true, notes: true, checks: true } },
      view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' },
      revs: [], asm: [], ignore: []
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

  // ── placement (plan section 4.3) — written by hand from the rules, before the engine existed ──
  // A case runs on a one-string model built from BASE (role 'tubing', id 's1', rows 'r2', 'r3', … in order, pipe = PIPE unless the base
  // says pipe:null). rows: [kind, len_ft] or [kind, len_ft, [measured joint lengths]]. Expected rows are the WHOLE string after the call,
  // top to bottom; a null length = "the catalogue's placeholder length, any value" (the string bottom `bot` still pins the total).
  // item default length is explicit, so NOMINAL_LEN appears only where a case omits it. row = 0-based index into the base rows.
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
      P9: { top_ft: 0, rows: [['tubing', 61, [30, 31]]] }                                                     // a string that ends with a measured run; bottom 61
    },
    CASES: [
      // rule 1 — above the string top
      { id: 'PL-01', rule: 1, base: 'P8', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 4000, mode: 'fit', error: 'OUT_ABOVE' },
      { id: 'PL-02', rule: 1, base: 'P8', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 4000, mode: 'push', error: 'OUT_ABOVE' },
      // rule 2 — below the string bottom: lengthen the last pipe run, or add a run of S.pipe, then append (D-b); the mode does not matter
      { id: 'PL-03', rule: 2, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },                       // 490 + (1600 − 1500)
      { id: 'PL-04', rule: 2, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },
      { id: 'PL-05', rule: 2, base: 'P2', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1600, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['guide', 2], ['tubing', 98], ['nipple', 4]], bot: 1604, notes: ['EXTENDED'] },   // the last row is a tool: new run 1600 − 1502
      { id: 'PL-06', rule: 2, base: 'P3', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 500, mode: 'fit',
        rows: [['tubing', 500], ['nipple', 4]], bot: 504, notes: ['EXTENDED'] },                                                           // empty string
      { id: 'PL-07', rule: 2, base: 'P4', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 100, mode: 'fit', error: 'NO_PIPE' },
      { id: 'PL-08', rule: 2, base: 'P9', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 100, mode: 'fit',
        rows: [['tubing', 61, [30, 31]], ['tubing', 39], ['nipple', 4]], bot: 104, notes: ['EXTENDED'] },                                   // a measured run is never lengthened; the new run does not merge with it
      // rule 3 — inside a pipe run without measured joints
      { id: 'PL-09', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 400, mode: 'fit',
        rows: [['tubing', 400], ['nipple', 4], ['tubing', 596], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT'] },           // lower part 600 gives up 4
      { id: 'PL-10', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 400, mode: 'push',
        rows: [['tubing', 400], ['nipple', 4], ['tubing', 600], ['packer', 10], ['tubing', 490]], bot: 1504, notes: ['SPLIT', 'PUSHED'] },
      { id: 'PL-11', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 996, mode: 'fit',
        rows: [['tubing', 996], ['nipple', 4], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT'] },                            // lower part 4 = the item: it becomes a zero-length run and is removed (rule 8)
      { id: 'PL-12', rule: 3, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 998, mode: 'fit',
        rows: [['tubing', 998], ['nipple', 4], ['packer', 10], ['tubing', 490]], bot: 1502, notes: ['SPLIT', 'PUSHED'] },                  // lower part 2 < 4: removed, shortfall 2 pushed
      // rule 4 — inside a pipe run with measured joints: nearest joint boundary (a tie goes up), mode forced to push
      { id: 'PL-13', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 62, mode: 'fit',
        rows: [['tubing', 61, [30, 31]], ['nipple', 4], ['tubing', 59.5, [29, 30.5]], ['packer', 10], ['tubing', 300]], bot: 434.5, notes: ['SNAPPED', 'PUSHED'] },   // 62 is 1 from 61 and 28 from 90
      { id: 'PL-14', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 45.5, mode: 'fit',
        rows: [['tubing', 30, [30]], ['nipple', 4], ['tubing', 90.5, [31, 29, 30.5]], ['packer', 10], ['tubing', 300]], bot: 434.5, notes: ['SNAPPED', 'PUSHED'] },   // 45.5 is 15.5 from 30 and from 61: the upper one
      { id: 'PL-15', rule: 4, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 110, mode: 'push',
        rows: [['tubing', 120.5, [30, 31, 29, 30.5]], ['nipple', 4], ['packer', 10], ['tubing', 300]], bot: 434.5, notes: ['SNAPPED', 'PUSHED'] },                     // 110 is 10.5 from 120.5 (the run bottom) and 20 from 90: no split
      // rule 5 — on a row boundary (within EPS)
      { id: 'PL-16', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: [] },                                  // the run below (490) is longer: shortened
      { id: 'PL-17', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 490]], bot: 1504, notes: ['PUSHED'] },
      { id: 'PL-18', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1000, mode: 'fit',
        rows: [['tubing', 1000], ['nipple', 4], ['packer', 10], ['tubing', 490]], bot: 1504, notes: ['PUSHED'] },                          // the row below is the packer (not pipe)
      { id: 'PL-19', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1500, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490], ['nipple', 4]], bot: 1504, notes: ['PUSHED'] },                          // the string bottom: no row below (D-a)
      { id: 'PL-20', rule: 5, base: 'P6', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 3], ['guide', 2]], bot: 1019, notes: ['PUSHED'] },              // the run below (3) is not longer than the item: left alone, the full 4 pushed
      { id: 'PL-21', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 0, mode: 'fit',
        rows: [['nipple', 4], ['tubing', 996], ['packer', 10], ['tubing', 490]], bot: 1500, notes: [] },                                   // the string top
      { id: 'PL-22', rule: 5, base: 'P5', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 0, mode: 'fit',
        rows: [['nipple', 4], ['tubing', 120.5, [30, 31, 29, 30.5]], ['packer', 10], ['tubing', 300]], bot: 434.5, notes: ['PUSHED'] },     // a measured run below is never shortened
      { id: 'PL-23', rule: 5, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1010.0000005, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: [] },                                  // within EPS of the boundary = on it
      // rule 6 — inside a row that is not pipe: placed at that row's bottom, then rule 5
      { id: 'PL-24', rule: 6, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1004, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 486]], bot: 1500, notes: ['OCCUPIED'] },
      { id: 'PL-25', rule: 6, base: 'P7', op: 'placeAt', item: { kind: 'sleeve', len_ft: 5 }, md: 105, mode: 'fit',
        rows: [['tubing', 100], ['packer', 10], ['sleeve', 5], ['nipple', 4], ['tubing', 86]], bot: 205, notes: ['OCCUPIED', 'PUSHED'] },  // below the packer sits another tool
      { id: 'PL-26', rule: 6, base: 'P1', op: 'placeAt', item: { kind: 'nipple', len_ft: 4 }, md: 1004, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['nipple', 4], ['tubing', 490]], bot: 1504, notes: ['OCCUPIED', 'PUSHED'] },
      // rule 7 — blank fields are never filled with invented numbers; a pipe item takes S.pipe
      { id: 'PL-27', rule: 7, base: 'P1', op: 'placeAt', item: { kind: 'packer' }, md: 400, mode: 'fit',
        rows: [['tubing', 400], ['packer', null], ['tubing', null], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT', 'NOMINAL_LEN'],
        placed: { i: 1, lenNom: true, blank: ['od_in', 'id_in', 'wt_ppf', 'rating_psi'] } },                                              // the placeholder length comes out of the run below
      { id: 'PL-28', rule: 7, base: 'P1', op: 'placeAt', item: { kind: 'tubing', len_ft: 60 }, md: 1010, mode: 'push',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 550]], bot: 1560, notes: ['PUSHED', 'MERGED'],
        placed: { i: 2, has: { od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30 } } },                                       // the pipe item took S.pipe and merged with the equal run below (rule 8)
      // rule 8 — equal adjacent runs merge, zero-length runs are removed
      { id: 'PL-29', rule: 8, base: 'P1', op: 'placeAt', item: { kind: 'tubing', len_ft: 60 }, md: 400, mode: 'fit',
        rows: [['tubing', 1000], ['packer', 10], ['tubing', 490]], bot: 1500, notes: ['SPLIT', 'MERGED'] },                                // 400 + 60 + 540 are one spec again
      // moveTo = remove (the freed length goes back into the neighbouring pipe run, D-f) then placeAt (fit)
      { id: 'PL-31', rule: 'move', base: 'P1', op: 'moveTo', row: 1, md: 400,
        rows: [['tubing', 400], ['packer', 10], ['tubing', 1090]], bot: 1500, notes: ['MERGED', 'SPLIT'] },                                // freed 10 → run below (500); 1000 + 500 merge; split at 400, lower part 1100 gives up 10
      { id: 'PL-32', rule: 'move', base: 'P7', op: 'moveTo', row: 1, md: 150,
        rows: [['tubing', 110], ['nipple', 4], ['tubing', 36], ['packer', 10], ['tubing', 40]], bot: 200, notes: ['SPLIT'] },              // no pipe below the packer: the run above takes the 10; the nipple stays at 110
      { id: 'PL-33', rule: 'move', base: 'P1', op: 'moveTo', rowId: 'r99', md: 400, error: 'NO_ROW' },
      // setBottom — lengthen or trim the last pipe run (D-g)
      { id: 'PL-34', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1600, rows: [['tubing', 1000], ['packer', 10], ['tubing', 590]], bot: 1600, notes: [] },
      { id: 'PL-35', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1300, rows: [['tubing', 1000], ['packer', 10], ['tubing', 290]], bot: 1300, notes: [] },
      { id: 'PL-36', rule: 'bottom', base: 'P1', op: 'setBottom', md: 900, error: 'WOULD_CUT', cut: [1] },                                 // the trim would pass through the packer (base row 1)
      { id: 'PL-37', rule: 'bottom', base: 'P1', op: 'setBottom', md: 1010, rows: [['tubing', 1000], ['packer', 10]], bot: 1010, notes: [] },   // the last run goes entirely; nothing else is cut
      { id: 'PL-38', rule: 'bottom', base: 'P2', op: 'setBottom', md: 1402, rows: [['tubing', 1000], ['packer', 10], ['tubing', 390], ['guide', 2]], bot: 1402, notes: ['PUSHED'] },   // the guide moves up 100 with the bottom (D-g)
      { id: 'PL-39', rule: 'bottom', base: 'P2', op: 'setBottom', md: 1602, rows: [['tubing', 1000], ['packer', 10], ['tubing', 590], ['guide', 2]], bot: 1602, notes: ['PUSHED'] },   // and down 100
      // deleteRows — the row menu closes the gap; {keepDepths:true} returns the length to the neighbouring pipe run
      { id: 'PL-44', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [1], keepDepths: true, rows: [['tubing', 1500]], bot: 1500, notes: ['MERGED'] },
      { id: 'PL-45', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [1], keepDepths: false, rows: [['tubing', 1490]], bot: 1490, notes: ['MERGED'] },
      { id: 'PL-46', rule: 'delete', base: 'P1', op: 'deleteRows', rowsDel: [2], keepDepths: true, rows: [['tubing', 1000], ['packer', 10]], bot: 1010, notes: [] },   // no run below the gap and the one above is not adjacent: the gap closes, the packer stays at 1000 (D-f)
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
      plan: { on: 'B', ok: true, kinds: ['do'], bot: 2479 / 0.3048,
        rows: [['tubing', 50 / 0.3048], ['sssv', 2 / 0.3048], ['tubing', 2386.5 / 0.3048], ['packer', 2 / 0.3048], ['tubing', 28 / 0.3048], ['nipple', 0.5 / 0.3048],
          ['tubing', 9.5 / 0.3048], ['guide', 0.5 / 0.3048]] } },                                                                    // the sleeve goes, the rows below move up 1.5 m, 2348 + 38.5 merge (rule 8)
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
    { id: 'PH-61', t: 'delete row 2', m: false, dc: false, cmds: [['deleteRows', { rows: [2] }]], plan: { on: 'P1', ok: true, kinds: ['do'], bot: 1490, rows: [['tubing', 1490]] } },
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
  }
});
