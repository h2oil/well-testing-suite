// Help topics (docs/UI-PLAN.md 6.1): Getting started. Rows: topicOf() in 49-calc-help.js; the older chapters are in 48-calc-help-start.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-start', routes: [], build: function () {
return { start: [
{ id: 'quick', title: 'First steps', alias: ['first'], keywords: ['first calculation', 'begin'],
quick: ['Pick a page in the menu on the left, or press **Ctrl+K** and type its name.', 'Type your values. They are kept on this device as you type.', 'Another unit in your hand? Type it with the number: 150 bar, then Enter.',
'Press the calculate button when the page has one, and read the result. ✓ is fine, ⚠ needs a look, ✗ is not right.', '**PDF** in the header makes the report of this page, **Quick Report** one report of all pages with results.', '**Save** writes the whole project into one file. Do it before you clear the browser or change the device.'],
method: ['Every calculation runs on your device. Nothing you type is sent to a server: see [[privacy]].'],
example: { title: 'Try it: one separator reading', setup: ['Open [[oilgas]]. It opens with an example: 60 minutes, meter {{1000|volume}} to {{1004.5|volume|1}}, plate {{2|lengthSmall}}, {{500|pressureG}}, {{50|pressureSmall60}}.', 'Press Calculate.'],
result: ['Oil {{97.7|liquidRate|1}}, gas {{3792.554|gasRateSmall|3}}, GOR {{38809|gor|0}}.'] },
problems: ['The result went grey~An input changed after it was worked out. Calculate again: until then reports leave the old result out.', 'Which page do I need?~[[tasks|How do I…]] lists the usual jobs with their pages in order.'], related: ['tasks', 'start#screen', 'start#units'],
shots: [{ id: 'first', view: 'desktop', route: 'oilgas', target: '#og_res', alt: 'Combined Results box of Oil & Gas Rate with the example inputs', caption: 'Oil & Gas Rate: the results for the example inputs', setup: [{ click: 'button[onclick="calcOilGas()"]' }, { waitFor: '#og_res .rbox' }] }] },

{ id: 'screen', title: 'The screen', names: { marks: 'What is where' }, keywords: ['header', 'menu', 'sidebar', 'full width', 'hide the menu', 'toolbar', 'inputs changed'],
quick: ['One line at the top holds everything that is the same on every page: well, **Save**, units, **PDF**, **Quick Report**, search and settings.', 'The small icon beside the logo hides the menu, and the page takes the full width.',
'☰ at the left end of the header opens the menu over the page. Pick a page and it goes away again.', '**Keep open** at the top of that menu puts it back beside the page. The device remembers your choice.', 'On a phone and a narrow tablet the header keeps what fits; **⋯** opens the rest.'],
outputs: ['? beside the title~Opens this panel at the part you are in. F1 does the same, and closes it again.', 'Why?~Appears beside it with most results. Lists the checks, notes and provisional methods behind it, each with its source.', '⚠ Inputs changed~The result on the page, or one it depends on, is older than an input. Its tooltip names the reason.',
'Well~The active well. The three dots beside it: new, duplicate, rename, copy, compare ([[start#wells]]).', 'Save and the arrow beside it~One press saves. The arrow: new project, open, save as ([[start#saving]]). The mark in the button tells if your work equals the file.', 'Field units or Metric~Opens the units panel ([[start#units]]).',
'PDF and the arrow beside it~The report of this page. The arrow: workbook, charts, CSV, JSON, copy ([[start#reports]]).', 'Quick Report and the arrow beside it~One PDF of every page with results. The arrow: templates ([[start#reports]]).', 'Magnifier, gear~Search ([[start#search]]) and settings ([[start#settings]]).',
'Line under the header~Appears when something needs a decision, for example a backup. Its buttons answer it; × puts it away.', 'Tabs under the header~Some menu rows, such as Chokes or Separators, hold several pages. The tabs switch between them. In a low window they are a ▾ behind the title.'],
method: ['Without a choice of yours the menu starts hidden in a window under 1,000 pixels wide. While this help is open beside the page the menu makes room, and comes back when you close it.'],
problems: ['Where did File, the units buttons and the export row go?~All of them stand in the header line: File is the arrow beside Save, PNG, CSV, JSON and Copy are behind the arrow beside PDF.', 'A press beside the open menu does nothing on the page~It only closes the menu, so that nothing is pressed by mistake.', 'The title is cut~Rest the pointer on it, or press it on a touch screen: it shows in full.'], related: ['start#search', 'start#keyboard'],
shots: [{ id: 'screen', view: 'desktop', alt: 'The app with the menu on the left, the header line at the top and the Dashboard', caption: '① search in the menu ② well ③ Save ④ units ⑤ Quick Report',
callouts: [{ sel: '#sb_search', n: 1 }, { sel: '#wts_well_host', n: 2 }, { sel: '#wts_project_toolbar_host', n: 3 }, { sel: '#pgUnitsBtn', n: 4 }, { sel: '#wts_quick_report_host', n: 5 }] },
{ id: 'header', view: 'desktop', target: '.page-actions', alt: 'Header tools: well, Save, units, PDF, Quick Report, search and settings', caption: 'The tools in the header' }] },

{ id: 'dashboard', title: 'Dashboard', keywords: ['home', 'favourites', 'recent', 'job'],
quick: ['Look at the job in the first line: the well, its flow periods, the pages with results and the last report. Press a page there to open it.', 'Pick a page from the list: the boxes and their order are those of the menu on the left. The tooltip of a row says what the page does.', 'Or type in the search field: a name, a method or a standard. Pages that do not match go away.', 'Press ☆ at the end of a row to keep the page beside the search field, ★ to take it off again. The pages you opened last stand there too.'],
verdicts: ['✓~~The page has a result that fits its inputs.', '⚠~~The page has a warning, or its result is older than an input (these stand under Inputs changed). Open it and look, or calculate again.'],
problems: ['The job says no results yet~No page has a result yet for this well.', 'It shows another well~The job follows the active well: change it in the header.'], related: ['start#quick', 'wells', 'testlog'] },

{ id: 'units', title: 'Units and standard conditions', names: { fields: 'The units panel' }, keywords: ['metric', 'imperial', 'field units', 'psi', 'bar', 'decimal comma', 'Sm3', 'atmospheric pressure', 'typed unit', 'another unit'],
quick: ['Press **Field units** in the header (it reads **Metric** when metric is on) and choose the system.', 'To type a value in another unit, type both: **150 bar**, **2,500 kPa**, **12 mm**. Enter sets it, Esc leaves it as it was.', 'The page shows the converted value in the unit of the field. The number you typed is not rounded inside.', 'On a touch screen press the unit in the field: a small box takes the number and the unit.', 'Choose the standard conditions of the gas once for the job, before you compare gas rates.'],
inputs: ['Units~~~Field units~Field units or Metric, for inputs and results. The calculation is the same: only the numbers you see are converted.', 'Standard conditions of gas~~~calc default~The base of gas volumes. With calc default each page keeps its own basis and names it under the result. The others: 60 °F at 14.696, 14.65 or 14.73 psia, 15 °C or 0 °C at 101.325 kPa.',
'Sm³ basis~~~Sm³ = scf base~Shown in Metric only: what one Sm³ means, the base above or 15 °C and 101.325 kPa. It is saved with the project.', 'Numbers~~~1,234.5~With 1234,5 results have a decimal comma and no thousands separator, and 12,5 typed is read as 12.5.',
'Site atmospheric pressure~~~blank~Turns gauge into absolute pressure on the meter, choke, separator and relief pages and in [[testlog]]. Blank: each page takes its own default. It matters at altitude and at low line pressure.'],
limits: ['[[prism]] works in oilfield units only and says so on top of the page in Metric.', 'A few pages have fields in one fixed unit. The label names it.', 'Standard conditions change volumes, not the flowing pressures.'],
problems: ['A value changed when I chose Metric~It is the same value converted. Go back and the old number stands there again.', 'What does 1,500 mean?~In field style one thousand five hundred. Where it could mean 1.5 the box asks.', 'Two pages give gas rates 0.2 % apart~They stand on different standard conditions. Set them in the units panel.'], related: ['units', 'start#settings'] },

{ id: 'wells', title: 'Several wells', names: { marks: 'More in the list' }, keywords: ['multi-well', 'new well', 'copy inputs', 'compare'],
quick: ['Press the three dots beside the well name and choose **New well…**.', 'Switch between wells with the list in the header. Every page then shows the inputs and results of that well.', 'To start from another well choose **Duplicate this well…**, or copy only the page you are on with **Copy this page’s inputs from**.', '**Compare wells** puts the results of all wells side by side ([[wells]]).'],
outputs: ['Rename…, Delete this well…~A project has at least one well. A deleted well is gone, unless a project file still holds it.', 'Share read-only snapshot~An HTML file to look at: this page, the job report of the well, or the comparison of all wells.'],
method: ['Each well has its own inputs, results and test sheet. The project file holds all of them.'],
problems: ['My inputs are gone~You are probably in another well. Look at the name in the header.', 'I want an empty page~A new well starts with empty pages.'], related: ['wells', 'start#saving'] },

{ id: 'saving', title: 'Saving your work', names: { marks: 'The mark in Save' }, keywords: ['project file', 'autosave', 'backup', 'open', 'new project', 'another device'],
quick: ['You do not have to save while you work: every page keeps its values on this device.', 'Press **Save** to write all wells and all pages into one project file. Do it at the end of a shift.', 'To go on with it, press the arrow beside Save and choose **Open…**, on this or any other device with the app.', '**Save as…** in the same list writes a copy under a new name.', 'Look at the mark in the button before you close the browser.'],
outputs: ['Empty ring~Your work is only in this browser. No project file has been written yet.', 'Green~The project file holds what you see.', 'Yellow, half filled~Something changed since the file was written. Save again.', 'Not saved, in red~The storage of the device is full or the file could not be written. The line under the header gives the reason.', 'First line of the list beside Save~Says the same in words, with the name and the time of the file.'],
method: ['The file (.h2oilproj) holds every page of every well, the client data, the PRiSM data and the report snapshots. Settings of the device are not in it: units, number style, favourites, open tabs, menu.', '**New project** clears every page for a new job and keeps the settings and your own name for reports.'],
limits: ['Clearing the site data of the browser removes everything that is not in a file.'],
problems: ['How do I move to another device?~Save here, then Open… there.', 'I want to start again~Save, then New project in the list beside Save.', 'Can I share a project?~Yes, send the file. The other person opens it in the app.'], related: ['clientinfo', 'start#wells'] },

{ id: 'reports', title: 'Reports and exports', names: { marks: 'The forms' }, keywords: ['pdf', 'workbook', 'xlsx', 'csv', 'png', 'template', 'daily report', 'check report'],
quick: ['Fill in [[clientinfo]] first and press Save Information there: these details go on every report.', 'Press **PDF** for the page you are on. A print-ready page opens: save it as a PDF file.', 'The arrow beside PDF has the other forms: **Workbook**, **Charts**, **CSV table**, **JSON data** and **Copy results**.', 'Press **Quick Report** for one PDF of every page that has a result.', 'The arrow beside Quick Report picks a template: daily, final, or your own.'],
outputs: ['Workbook .xlsx~A sheet per table, charts you can edit, and a record of inputs and results that can be checked later.', 'Charts .png~The drawings and plots as a picture.', 'CSV table, JSON data~For another program.', 'Copy results~The numbers as text for a mail or a sheet.', 'Templates~All captured pages, daily or final well-test report, or your own choice of pages and blocks. A template can also build the report when a run ends.',
'Check report…~In the template list. Give it a report file: it says whether the values were changed since the export. It finds edits; it is not a signature.'],
limits: ['A result that is older than its inputs is left out, or marked, until you calculate again.', 'The client logo stands on the report only when it is ticked in [[clientinfo]].'],
problems: ['A page is missing in the Quick Report~It has no result yet for this well. Open it and calculate.', 'The client name is missing~Press Save Information on Client & Well Info: reports use the saved details.', 'I need one report for all wells~Compare wells on [[wells]], or a job report per well.'], related: ['task#daily', 'task#workbook'] },

{ id: 'search', title: 'Search', names: { marks: 'What it finds' }, keywords: ['ctrl+k', 'find', 'command'],
quick: ['Press **Ctrl+K**, or the magnifier in the header.', 'Type part of a page name, a command, a method or an input of this page: gas, save, nodal, roughness.', 'Choose with ↑ and ↓ and press Enter. Esc closes the box.', 'The search field in the menu on the left finds pages only.'],
outputs: ['Pages~Every module of the app.', 'Commands~Everything the header can do: save, open, PDF, workbook, wells, units, hide the menu, help.', 'Fields of this page~The inputs of the page that is open, with their tab or heading: Enter goes to the field, also on another tab.'],
problems: ['I look for an explanation, not for a page~Press Search in this panel: it looks through all help texts.'], related: ['start#keyboard', 'tasks'] },

{ id: 'settings', title: 'Settings', names: { marks: 'What stands there' }, keywords: ['storage', 'offline', 'install', 'methods register', 'analytics'],
quick: ['Press the gear in the header.', 'On a device you use every day press **Keep data on this device**, so that the browser does not clear it when space runs low.', 'What you change for a job, the units, stands in the units panel of the header.'],
outputs: ['Units and numbers~What is in force now. The button beside it opens the units panel of the header.', 'Storage~Where your work is kept and how much room it takes.', 'Methods register~Every method and assumption of the app. Verified: checked against a published example. Provisional: not yet; read such results as a screening.', 'Offline~Whether the app can be opened without a network. On a computer it can also be installed as an app of its own.'],
limits: ['Settings belong to the device and are not in a project file. Standard conditions and site pressure belong to the project.'], related: ['privacy', 'start#units'] }
] };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
