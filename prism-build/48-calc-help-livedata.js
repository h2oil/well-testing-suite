// Help: Live Data. Data only.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'livedata', routes: ['wellos', 'modbus', 'historian'], build: function () {
function V(m, k, t) { var v = { mark: m, text: t }; if (k) v.match = k; return v; }
function I(l, d, t) { var v = { label: l, text: t }; if (d) v.def = d; return v; }
var LIVE = 'Live values; read from the page for v3.3.2.';
return { guides: {

wellos: {
route: 'wellos', reviewed: 'v6.3', reviewedSrc: '6f7603b4', units: 'dual', notDocumented: [],
keywords: ['SCADA', 'control room', 'live view', 'alarm', 'acknowledge', 'CSV log', 'quality', 'stale', 'cumulative', 'totaliser', 'flat-line', 'viewer', 'full screen', 'annulus', 'surge tank', 'orifice'],
boldExempt: ['Use the Modbus simulator demo', 'Pause polling', 'Ack', 'Alarms CSV', 'Spread', 'Save meter entry', 'Save gauge tank', 'Reset gas total', 'Viewer', 'Save orifice entry', 'Tank gas', 'Edit layout', 'Add tile', 'Generic', 'Meter', 'PRiSM · Wellhead pressure (WHP)', 'Alarms and events (.csv)'],
purpose: 'A live control-room view of the spread: tiles, process view, trends, alarms, a CSV log and a pressure trend for PRiSM.',
what: ['**Form data** runs the simulator model from the [[wts]] inputs or the sample well. **Modbus data** shows the tags linked on [[modbus]], each with a quality mark. The [[historian]] records the tags; form values while **Log form data** is ticked.'],
when: ['Watch a live test from the gauges and the PLC, alarms in one list.', 'Train a crew on the simulator model before hardware is connected.', 'Send a gauge pressure trend to PRiSM.'],
steps: [
{ t: 'Select **Mini WellOS** in **Live Data**.', shot: 'view' },
'Open the source menu ① in the bar: **Form data** or **Modbus data**, the speed of the model (**1×**, **10×**, **60×**) or **Pause polling**.',
{ t: 'In **Modbus data** with no tags linked, select **Use the Modbus simulator demo** in the banner (virtual slave).', shot: 'modbus' },
'On **Live**, pick the picture ②: **3D** or **2D** (2D without 3D).',
{ t: 'With the [[modbus#template|gauge tank and gas skid template]] in Modbus data, **Spread** shows its mimic. On **Meter**, enter the orifice plate and gas SG, **Save meter entry** (applies from now); **Save gauge tank** for the factors; **Reset gas total**. The plain Surge tank template: 2D spread (or **Generic**).', shot: 'spread' },
'With STD linked, **Meter** takes the bore, pipe ID and SG (0.65 if empty); **Save orifice entry**. Its AGA-3 rate (a screening estimate) also fills **Tank gas**, the CSV log and the Viewer.',
'Read the tiles; **All values** lists the **Live variables** (quality, source). In Modbus data, **Viewer** shows every tag and calculated value full screen with alarm colour and trend; Esc closes it. **Edit layout**: drag or ◀ ▶, size, hide, ⚙ settings; **Add tile** (gauge, trend, pair, label…).',
'Under **Trends**, tick up to six variables in **Lines** and pick the window.',
'Under **Alarms**: **Ack** or **Acknowledge all**; **Events** keeps the history; **Alarms and events (.csv)** under **More** saves both.',
'Under **Cumulative volumes**, read the oil, gas and water totals; **Reset totals** sets them back to zero.',
'Under **Logging**: **Start logging**, then **Download CSV** (rows kept across pages).',
'**Send to** in the bar gives a pressure over the window of the trends to PRiSM, e.g. **PRiSM · Wellhead pressure (WHP)**, and opens it.'],
inputs: [
I('Data source', 'Form data', 'The simulator model, or the linked Modbus tags.'),
I('Speed', '1×', 'Form data only.'),
I('Trends', 0, 'Up to six variables; window 5 min, 30 min, 2 h or 12 h.'),
I('Pressure gauge', 'Wellhead pressure (WHP)', 'The pressure sent to PRiSM.')],
outputs: [
I('Tiles', 0, 'Wellhead, bottom-hole gauge and separator pressure, the three rates, [[glossary#gor|GOR]] (sep), water cut, flare gas rate; tank gas (FT-201), total GOR: Form data, or the surge tank orifice in Modbus data.'),
I('Surge tank and annulus tiles', 0, 'Modbus data, while linked: STP (beside STT or STD), STT, STD, ANNP of the [[modbus#template|Surge tank template]].'),
I('Quality', 0, 'good = fresh; stale = no update for 3 poll intervals; bad = comms error, exception or unit mismatch; — = not linked.'),
I('Alarms', 0, 'HI, HIHI, LO, LOLO from the tag limits, FLAT (a stuck value, see [[modbus#tags|Tags]]), or simulator alarms; UNACKNOWLEDGED, acknowledged or normal. The tile turns amber (HI, LO, FLAT) or red.'),
I('Spread view', 0, 'KPIs: WHP, choke, surge tank P and level, gauge tank A / B / total volume, fill rate (5 min slope), skid gas rate (AGA-3; unit chosen on the card), cumulative gas, ESD valve. The CALC_* values go to the CSV log and the [[historian]]. Without the template, or in Form data: 2D.'),
I('Cumulative volumes', 0, 'The rates added up over time. Modbus data: from the linked tags on every poll, also with this page closed. Form data: over simulated time. A stale or bad reading is not counted. Kept on this device, not in project files.')],
verdicts: [
V('✓', 'points (', 'The trend window is a PRiSM dataset now.'),
V('✗', 'Need at least 3 samples', 'Wait, or widen the window.'),
V('✗', 'PRiSM is not available', 'Open PRiSM once, or reload the app.'),
V('✗', 'PRiSM rejected', 'Pick a window with a pressure change.')],
example: { title: 'Form data, default simulator inputs', setup: ['**Form data**, speed 1×.'],
result: ['Wellhead {{3000|pressureG}}, separator about {{150|pressureG}}; gas {{10|gasRate|1}}, oil about {{1000|liquidRate}}, water cut 16.7 %.'],
check: { kind: 'manual', reason: LIVE } },
tips: ['In Modbus data the 3D and 2D views show linked readings only; the rest reads — in grey.', '3D is a CAD model of the spread, 2D its P&ID. **View** has zoom, legend and, under Picture, the views of before: Classic 3D and Classic 2D. The choice holds for [[wts]] too.'],
pitfalls: ['A value shown as — is not linked: use **Link to app variable** on [[modbus]]. An older Surge tank set-up offers to link them in the banner.'],
refs: [{ std: 'ANSI/ISA-18.2', note: 'alarm states and acknowledgement' }],
related: ['modbus', 'historian', 'prism', 'wts'],
shots: [
{ id: 'view', view: 'both', alt: 'Mini WellOS in Form data: tiles and process view', caption: 'The page as it opens', setup: [{ action: 'wellosPicture' }],
callouts: [{ sel: '#wos_srcb', n: 1 }, { sel: '#wos_vt [data-view="2d"]', n: 2 }] },
{ id: 'modbus', view: 'desktop', target: '#wos_kpis', alt: 'Tiles fed by the Modbus simulator demo', caption: 'Modbus data from the virtual slave', setup: [{ action: 'wellosDemo' }] },
{ id: 'spread', view: 'desktop', target: '#wos_stage', alt: 'Spread view of the Surge tank template on its demo device', caption: 'The Spread view', setup: [{ action: 'wellosSpread' }] }]
},

modbus: {
route: 'modbus', reviewed: 'v6.1.1', reviewedSrc: 'b3189c83', units: 'field', notDocumented: [],
notice: 'Each tag reads in its own units; a linked tag is converted to field units (psig, °F, MMSCFD, bbl/d). The state menu of the bar shows the live column as recorded or in the app units (Field units or Metric); limits and stored data stay in tag units.',
keywords: ['PLC', 'RTU', 'register', 'tag', 'bridge', 'RS-485', 'gateway', 'polling', 'scaling', 'word order', 'gas base', 'flat-line', 'totals'],
boldExempt: ['Test read', 'Live values', 'Reset totals', 'Connection', 'Add to configuration', 'Undo template', 'Trip ESD (demo)', 'Reset ESD (demo)'],
purpose: 'Connects PLCs, RTUs and gauges over Modbus TCP or RTU, scales registers into tags and links them to app variables.',
what: ['Add devices, then one tag per register. A linked tag feeds [[wellos]]; the [[historian]] records it. The page is read-only unless writes are enabled.'],
when: ['Before a test: map the gauge or PLC registers.', 'Training with no hardware: load the simulator.', 'A value reads wrong: check table, address, type and word order.'],
steps: [
{ t: 'Select **Modbus Config** in **Live Data**.', shot: 'view' },
'No hardware? Select **Demo device** ①: 37 tags on the virtual slave.',
'Otherwise select **+ Add device**, one row per device ([[modbus#devices|Devices]]).',
'Select **+ Add tag** for each register and link it ([[modbus#tags|Tags]]).',
{ t: 'Select **Test** at the end of the device row ②; **Status** shows the result. **Test read** on **Tags** checks one tag.', shot: 'devs' },
'Select **Live values** to poll. The state menu beside it has **Pause polling** (for every page), **Poll now**, the units of the live column and **Reset totals**.',
{ t: 'On **Test & write**, read the **Configuration summary** ③: the issues are listed under it; a highlighted row has the reason as a tooltip.', shot: 'sum' },
'Open [[wellos]] and set its data source to **Modbus data**.'],
outputs: [
I('Configuration summary', 0, 'Devices, tags, linked variables, addressing, writes, polling.'),
I('Live value, Status', 0, 'Scaled value in the tag units (or the app units), marked stale or bad; a rate tag adds its cumulative volume after Σ. Device idle, online or the last error.')],
verdicts: [
V('✓', 'Configuration is valid', 'Every device and tag passed the checks.'),
V('⚠', 'configuration issue', 'Fix the highlighted rows.'),
V('✓', 'Simulator demo loaded', 'The demo replaced the configuration.')],
example: { title: 'The simulator demo', setup: ['Select **Demo device**.'],
result: ['1 device, 37 tags, 34 of 34 app variables linked.', 'The bottom-hole gauge tag is in barg; Mini WellOS shows about {{5400|pressureG}} in field units.'],
check: { kind: 'manual', reason: LIVE } },
tips: ['The **Built-in Modbus simulator (virtual slave)** card: its live values and a register map to copy.'],
pitfalls: ['A switched-off device or one without tags is not polled.'],
refs: [{ std: 'Modbus Application Protocol Specification V1.1b3', note: 'tables, function codes, exceptions' }],
related: ['wellos', 'historian'],
parts: [
{ id: 'devices', title: 'Devices', inputs: [
I('Transport', 'Built-in simulator (virtual slave)', 'WebSocket bridge (web), Web Serial (RTU) or iOS native TCP.'),
I('Host / IP, Port', '502', 'The device (PLC) address.'),
I('Bridge URL / serial', 0, 'Use the bridge PC\'s IP, not its name; serial: baud, parity, stop bits.'),
I('Unit id', '1', 'The slave address; a gateway needs the RS-485 address.'),
I('Poll, Timeout', '1000 ms', 'Poll 100 ms to 60 s; stale after 3 missed polls.'),
I('Byte / word order', 'ABCD', 'CDAB word swap, BADC byte swap, DCBA little-endian.')] },
{ id: 'tags', title: 'Tags', inputs: [
I('Register addressing', '0-based', '1-based uses PLC numbers: 40001 is holding register 0.'),
I('Register table, Data type', 'Holding, FLOAT32', 'Coil, discrete input, input or holding register; 16, 32 or 64 bit.'),
I('Scaling', 'None', 'Raw → Eng: a line through two points. Gain / offset: value × gain + offset.'),
I('LOLO, LO, HI, HIHI', 0, 'Alarm limits for [[wellos]], with a deadband; not for on/off tags.'),
I('Gas base', 'Not named', 'Standard conditions of a gas rate or volume tag, referred to the standard conditions of the app; not named: volume factor only.'),
I('Flat-line (s) · band', '0', 'FLAT alarm when readings stay within the band for the whole window (stuck sensor); 0 s = off. A bad or stale reading restarts it.'),
I('Link to app variable', '— not linked —', 'The app value the tag feeds; Log sends it to the [[historian]].')] },
{ id: 'writes', title: 'Writes', steps: [
'Tick **Enable writes (FC05 / 06 / 15 / 16)** and confirm.',
'Choose the **Tag to write** and a value.',
'Select **Write…** and confirm.'],
inputs: [{ label: 'Tag to write', id: 'mbc_wtag_sel', text: 'Coils and holding registers only.' }],
verdicts: [V('✗', 'Writes are disabled', 'Tick **Enable writes** first.'), V('✓', 'Wrote', 'The device took the value.'),
V('✗', 'Choose a writable tag', 'Pick a coil or holding tag; type a number.'),
V('✗', 'Modbus exception', 'Refused; exception 01: the bridge is read-only (Troubleshooting).')] },
{ id: 'template', title: 'Templates',
what: ['**+ Add** → **From a template…** → **Surge tank with gauge tank and low gas skid**: one device, 13 tags (7 linked to app variables). Well → ESD valve → choke → surge tank; gas off the top to the low gas skid (orifice, [[aga3|AGA-3]]) → flare; liquid to gauge tank compartments A | B. Float32 CDAB holding registers 40001–40024 (1-based), surge tank level Int16 × 0.1 %, ESD valve on coil 00001. Points: ESD valve, choke size, [[glossary#fwhp|WHP]], WHT, choke downstream pressure, surge tank pressure, temperature and level, gauge tank A and B level, gas meter DP, static pressure and temperature.', '**Surge tank**: the WellOS data sources map, six channels on modbus-1 (192.168.1.210:502, unit 1): Float32 low word first (CDAB) holding registers 40003–40015 (1-based) — WHP and STP (surge tank pressure) psig, WHT and STT °C, STD inH2O, ANNP (annulus) psig. All six are linked to the app; tags only (no calculated values, no Spread view). A preview lists the tags first.'],
steps: [
'Select **From a template…** under **+ Add**, or **Template** on an empty page.',
'Choose the template, then the **Connection**: bridge or iOS native with the Host / IP, or the demo device (read-only).',
'With other tags: add alongside (a prefix, e.g. ST_, clears names in use), replace same names, or replace all (asks first). An empty or demo-only configuration is replaced.',
'Select **Add to configuration**; **Undo template** (later under **More**) restores the configuration while the page stays open.',
'Demo device: **Trip ESD (demo)** / **Reset ESD (demo)** on the simulator card.',
'Open [[wellos]] in Modbus data for the Spread view.'],
inputs: [
I('Gauge tank A / B factor (bbl/in)', '1.67', 'Capacity ÷ height (100 bbl over 60 in); HI / HIHI at 90 % / 95 % of the height (assumed).'),
I('Orifice bore, pipe ID, gas SG', 0, 'Optional; also in [[wellos]].')],
verdicts: [V('✗', 'already in use', 'Give a tag name prefix or replace the same names.'), V('⚠', 'Not linked', 'Another tag already feeds that variable.')],
tips: ['Gauge tank levels show in in / cm in app units, never as a choke size. A gas meter static pressure in psia or bar(a) is referred to the skid atmosphere.'] },
{ id: 'io', title: 'Import / export', steps: [
'Under **More**: **Export configuration (.json)** saves all, **Export tags (.csv)** the tag list.',
'**Import** reads both: a configuration replaces the present one, a tag list adds tags.',
'**Clear all devices and tags…** asks first; **Undo** brings them back.'],
verdicts: [V('✓', 'Imported', 'Issues are in the summary.'),
V('✗', 'Not valid JSON', 'Not a configuration file.'),
V('✗', 'CSV', 'The CSV needs name and address columns; export one to see the layout.')] },
{ id: 'setup', title: 'Real equipment',
what: ['Follow the **Connecting to real equipment — setup guide** card: install, check, troubleshooting.'],
steps: [
'Web: install the bridge on a PC on the device network, then select **Check bridge**.',
'iOS app: transport **Modbus TCP (iOS app, native)**; no bridge.',
'RS-485: **Modbus RTU via Web Serial** in a desktop browser; **Test** asks for the port.'],
verdicts: [
V('✓', 'Any device IP / port', 'It listens on this PC only.'),
V('✓', 'is running at', 'The bridge answered.'),
V('⚠', 'is running at', 'Read the warnings below it.'),
V('✗', 'NOT in the allow-list', 'Re-run the installer with that device or any device.'),
V('✗', 'No bridge answered', 'Install or start the bridge; check the URL.'),
V('✗', 'No answer from', 'As above.'),
V('✗', 'Something answered', 'Another program or an old bridge: re-install, or change the port.'),
V('✗', 'refused', 'Open the app from {{site}} or localhost; use the bridge PC\'s IP.'),
V('✗', '403 Forbidden', 'An old bridge: install the current one.')] }],
shots: [
{ id: 'view', view: 'both', alt: 'Modbus Configuration with no devices', caption: 'The page as it opens', callouts: [{ sel: '#mbc_root [data-act="demo"]', n: 1 }] },
{ id: 'devs', view: 'desktop', target: '#mbc_devs', alt: 'Virtual slave device row and status', caption: 'Devices after the demo',
setup: [{ action: 'modbusSimDemo' }], callouts: [{ sel: '#mbc_devs tr[data-row="dev"]', n: 2 }] },
{ id: 'sum', view: 'desktop', target: '#mbc_res .rbox', alt: 'Demo configuration summary', caption: 'Configuration summary',
setup: [{ action: 'modbusSimDemo' }, { click: '#wts_t_modbus_write' }], callouts: [{ sel: '#mbc_res .rbox-title', n: 3 }] }]
},

historian: {
route: 'historian', reviewed: 'v6.1.1', reviewedSrc: 'b79711d4', units: 'field',
notice: 'Values are stored in the unit they were recorded in. “Values in: app units” shows the trend, table and export in the app units (Field units or Metric).',
keywords: ['history', 'database', 'backup', 'restore', 'retention', 'rollup', 'xlsx'],
notDocumented: [{ pattern: '^wts_t_', why: 'the tabs' }, { pattern: '^hist_\\w+_btn2?$|^hist_custom_apply$', why: 'button, in the steps' }],
purpose: 'Records, trends, tabulates and exports tag data from Modbus, Mini WellOS and the Well Test form, on this device.',
what: ['It records the [[modbus]] tags; the [[wellos]] and Well Test form values only while **Log form data** is ticked. Times are UTC, shown in local time.'],
when: ['Review a test, tag by tag, over hours or days.', 'Export data for a report or PRiSM.', 'Back up before clearing a device or changing the engine.'],
steps: [
{ t: 'Select **Historian** in **Live Data**.', shot: 'view' },
'No data yet? Select **demo data** ①; **Start demo data**, **Add 24 h of demo history** and **Refresh** stand on **Storage** too.',
'Set up live tags (**Modbus set-up →**), or tick **Log form data**.',
'Pick the range ② and the **Tags**. **Custom** needs From, To, **Apply range**.',
'**Live** follows the newest sample. Drag to pan, wheel or pinch to zoom; **Reset zoom**.',
'Set **Values** and **Layout**. **PDF ▾** also saves the samples or the chart.',
'On **Table**, page with **‹ Prev** / **Next ›**, sort by the **Time** heading, or **Copy table**.',
{ t: 'On **Export & restore**, choose format, range, tags and values, then **Export** ③.', shot: 'export' },
'To restore, choose the file and **Restore mode**, then **Restore**.',
'On **Storage**, set the limits and select **Apply retention**. A new **Storage engine** applies only after **Switch engine**, which moves the data.',
'Select **Request persistent storage**, or a browser may clear the data when low on space.'],
inputs: [
I('Values', 'Auto', 'Raw, or time-weighted or sample mean, min, max or last.'),
I('Values in', 'tag units (as recorded)', 'Or app units: converted for the trend, table and export; stored data does not change. Also the Modbus live column.'),
I('Export format', 'CSV, one row per sample', 'Or a column per tag, .xlsx, or a .sqlite / .json backup. The .xlsx tick writes it without the library download, up to 2,000,000 cells.'),
I('Restore mode', 'Merge into the current data', 'Replace deletes all current data first.'),
I('Keep data for', '30 days', '0 = for ever.'),
I('Downsample raw data older than', '7 days', 'Into 1-minute rollups.'),
I('Storage engine', 'Automatic (best available)', 'Memory only is not saved.')],
outputs: [
I('Historian status', 0, 'Engine, samples, tags, samples waiting.'),
I('Tag logging status', 0, 'Per tag: unit, samples, last value, quality, logging.'),
I('Table marks', 0, '◌ stale, ✗ bad or none, † 1-minute mean.')],
verdicts: [
V('✓', 'Exported', 'The file is saved.'),
V('✗', 'No samples to export', 'Widen the range.'),
V('✗', 'No tags selected', 'Choose All tags or tick tags.'),
V('✓', 'Restored', 'Counts: new, overwritten, kept.'),
V('⚠', 'older than the retention', 'Raise Keep data for first.'),
V('✗', 'Choose a file', 'Choose the file.'),
V('✗', 'Not a ', 'Use a historian backup or export.'),
V('✗', 'column', 'A CSV needs a time column (time_utc) and value columns.'),
V('✓', 'Retention saved', 'Applies now and at every run.'),
V('✓', 'Now using', 'The data moved.'),
V('✗', 'Could not switch', 'The data stays; keep Automatic.'),
V('✓', 'storage granted', 'The data is kept.'),
V('✗', 'persistent storage', 'Export backups often.'),
V('✓', 'Deleted', 'Done.'),
V('✗', 'custom range', 'Set To after From.'),
V('✗', 0, 'Other ✗ lines (as under the trend): a store error. Reload; export a backup.')],
example: { title: 'Demo history', setup: ['On an empty historian, select **Add 24 h of demo history**.'],
result: ['Four DEMO tags, a sample every 10 s for 24 h; about 1 in 97 stale, 1 in 331 bad.'],
check: { kind: 'manual', reason: 'Asynchronous storage; the set follows from the page generator.' } },
tips: ['Buckets use the good samples; time-weighted holds each until the next.'],
pitfalls: ['**Purge** and **Delete all historian data** cannot be undone: export a backup first.'],
refs: [{ std: 'Steinarsson (2013)', note: 'trend downsampling' }],
related: ['modbus', 'wellos', 'prism'],
shots: [
{ id: 'view', view: 'both', alt: 'Historian status, demo buttons, trend', caption: 'The page as it opens',
callouts: [{ sel: '#hist_start [data-do="demo"]', n: 1 }, { sel: '#hist_root [data-seg="Time range"]', n: 2 }] },
{ id: 'export', view: 'desktop', target: '#hist_root [data-wts-pane="restore"]', setup: [{ click: '#wts_t_historian_restore' }], alt: 'Export and restore card', caption: 'Export and restore', callouts: [{ sel: '#hist_export_btn', n: 3 }] }]
}

} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
