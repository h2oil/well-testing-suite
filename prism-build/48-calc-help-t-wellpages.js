// Help topics (docs/UI-PLAN.md 6.1, 6.3): Well Comparison (one topic per tab) and Client & Well Info. Rows: topicOf() in 49-calc-help.js. The pages name their topics with data-help.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-wellpages', routes: ['wells', 'clientinfo'], build: function () {
var FLOW = function (n) { return { kind: 'flow', name: n }; };
return { guides: {
wells: { route: 'wells', reviewed: 'v6.6', reviewedSrc: 'b3a2b44c', units: 'none', keywords: ['multi-well', 'compare wells', 'campaign', 'snapshot', 'field', 'pad', 'batch', 'case file'],
purpose: 'Key results of every well of the project side by side, their fields and pads, and a run of many cases from a file.',
noRefs: 'No calculation of its own.', related: ['clientinfo', 'home'],
shots: [{ id: 'view', view: 'both', alt: 'Well Comparison table with one well', caption: 'Well Comparison', callouts: [{ sel: '#mw_table', n: 1 }] }],
topics: [
{ id: 'compare', title: 'Compare wells', keywords: ['key results', 'open a well', 'share snapshot', 'read-only', 'new well', 'rate source'],
quick: ['Press **+ Well** and give the well its name. It opens with empty pages.', 'Work something out for it, for example its [[glossary#gor|GOR]] on [[oilgas]] or the [[glossary#skin|skin]] in [[prism]]. Come back here.', 'Read down a column for one well, across for one result.', 'Press the name of a well at the top of its column: that well opens.', '**Share snapshot** saves the table as a page anybody can open and nobody can change.'],
inputs: [],
outputs: ['✓ beside a name~The well that is open now. Everything you type goes into it.', 'A dash~This result was never worked out for the well.', 'Results without a value~No well has them. Press the line to see their names; the report prints them all.', 'Field / pad~Stands there as soon as one field or pad exists.',
'Oil rate, Gas rate, GOR~From [[oilgas]] when it has a result, else [[sepqc]], else [[aga3]].', 'Rate source~Which of these pages the rates came from. Compare rates only with the same source.', 'Permeability and skin~Of the last fit in [[prism]]. The lines of [[buildup]] and the [[glossary#dfit|DFIT]] stand apart.'],
verdicts: [],
method: ['The page keeps the last result of each well. It works nothing out again.'],
limits: ['A result may be older than the inputs of its well. Open the well and the page to make sure.', '“(older release)” behind a value: the page was corrected since. Open that page once in its well.', 'The snapshot is a picture of now. It does not follow later changes.'],
example: { title: 'Two oil wells', noLoad: 1, setup: ['Alpha-7H: on [[oilipr]] one test of {{100|liquidRate}} at {{1800|pressureA}}, reservoir and bubble point {{2400|pressureA}}.', 'Beta-2: the same, but {{200|liquidRate}}.'], result: ['The row Oil qmax reads {{250|liquidRate}} and {{500|liquidRate}}.'], check: FLOW('compare') },
problems: ['My inputs are gone~You are in another well. Its name stands in the header.', 'I deleted a well~Open the project file you saved last. Without a file it is gone.', 'Where do I rename or copy a well?~The three dots beside the name in the header: [[start#wells]].'], related: ['oilgas', 'prism'] },
{ id: 'tree', title: 'Fields and pads', keywords: ['group wells', 'add field', 'add pad', 'move a well', 'unassigned'],
quick: ['Field names typed on [[clientinfo]]? Press **Group by Client & Well Info field**: each well goes to its field.', 'Or press **Add field** and type a name.', 'For a pad choose its field beside **Add pad**, then press the button.', 'Give each well its place with the list **move to** in its row.', 'The list of wells in the header is now sorted by field and pad.'],
inputs: ['Field of the new pad~~~(no field)~A pad may also stand alone.', 'move to~~~Unassigned~Where the well stands. Its results stay. A blank field name on [[clientinfo]] is filled with the new one.'],
outputs: ['Field / pad~A row of the table on **Compare**, in the report and in the snapshot.', 'Other wells~Those without a place.'],
verdicts: [],
method: ['Removing a pad gives its wells to its field. Removing a field leaves them without a place. No well is deleted, and every change stands in the project journal.'],
limits: ['At most 50 fields and 200 pads.', 'A project opened from the cloud comes without fields and pads.'],
example: { title: 'One field from the typed names', noLoad: 1, setup: ['Two wells with the field Alpha on [[clientinfo]]. Press **Group by Client & Well Info field**.'], result: ['The message says: 2 wells grouped into 1 new field. The table on **Compare** begins with the row Field / pad.'], check: FLOW('tree') },
problems: ['The button groups nothing~No well without a place has a field on [[clientinfo]]. Type it there first.', 'The field is spelled in two ways~Two fields are made. Move the wells into one and remove the other.'], related: ['clientinfo'] },
{ id: 'batch', title: 'Batch run', keywords: ['case file', 'json', 'expected values', 'validate', 'many cases', 'test cases', 'hash'],
quick: ['Press **Example case file** and open what it saves: one case for each calculation.', 'Change the inputs, or add cases with an id of their own.', 'Press **Choose a case file…**, or paste its text. It is read at once.', 'Press **Run**. The table has one line for each case.', 'Keep the numbers with **Results .csv** or the workbook.'],
inputs: ['Choose a case file…~~~~A .json file of at most 2 MB and 500 cases. After a change choose it again. Its name stands beside the button and over the results.', 'or paste the case file~bt_text~~~The same text. **Run** turns orange when it changed after the last run.'],
outputs: ['Ran~The calculation took the inputs. It says nothing on whether they make sense.', 'Expected~Against the values under “expect” in the file. Without them a dash.', 'Key results~The first three results, in field units. The files hold all of them.', 'Outputs hash~A short word made of all results. The same word on two days: nothing has changed.'],
verdicts: ['✓~read~The file is in order. Press Run.', '⚠~read as~The units line of the file is not known. Give a unit with the value itself.', '✓~Every case ran~Nothing to do.', '⚠~did not run~Look for ✗ in the column **Ran**: it names the input.', '⚠~missed an expected value~The column **Expected** names the result that differs. Is the calculation newer, or an input different?',
'✓~met~The value agrees within the tolerance of the case.', '✗~pBot~This result is not the expected one. Compare it with the file.', '✗~BAD_FIELD~An input that the calculation does not know, or a missing one. See **Format of a case file**.'],
method: ['Five calculations can be run: pressure gradient, well kill, flare emissions, H2S radius and programme cost. A run changes no page and no stored value.', 'Expected numbers agree within 1 part in 10⁹ unless the case has its own “tol”.'],
limits: ['Values are in field units, or with their unit beside them. Standard gas quantities only in field units.', 'Results are kept until you leave the app; the journal has one line for each run.'],
example: { title: 'The example file', noLoad: 1, setup: ['Press **Example case file**, choose the saved file and press **Run**.'], result: ['5 cases, 5 ran. The well kill asks for 10.76923 lb/gal and is rounded up to 10.8.'], check: FLOW('batch') },
problems: ['The file is no JSON~The message says where reading stopped. Mostly a comma is missing or one too many.', 'An id is refused~Letters, figures, dot, dash and underline, at most 40, and each id once.', 'I want nodal analysis for all wells~That is **All wells** in [[wellperf]].'], related: ['wellkill', 'flareghg', 'h2sroe', 'testlog#cost'] }] },
clientinfo: { route: 'clientinfo', reviewed: 'v6.6', reviewedSrc: 'e38c1b80', units: 'none', keywords: ['client', 'well name', 'report header', 'cover page', 'logo', 'engineer', 'session file'],
purpose: 'Client, well and your own name, as they stand at the head of every report.',
notDocumented: [{ id: 'ci_logo_file', why: 'the file field behind Choose a logo' }],
noRefs: 'No calculation.', related: ['wells', 'home'],
shots: [{ id: 'view', view: 'both', alt: 'Client & Well Information page with the client and well cards', caption: 'Client & Well Information', callouts: [{ sel: '#ci_client', n: 1 }] }],
topics: [
{ id: 'page', title: 'Client & Well Info', alias: ['clientinfo'],
quick: ['Look at the name of the well in the header: each well has its own details.', 'Type **Client / Company Name**, **Well Name** and **Field / Block**. **Enter** goes to the next field.', 'Type your own name under **Report Prepared By**.', 'There is nothing to save: the line on top says **Kept on this device**.', 'Press **PDF** on any page and look at the head of the report.'],
inputs: ['Client / Company Name~ci_client~~~As the client writes it. Stands first in every report.', 'Contact Person~ci_contact~~~Who receives the report. Printed with the e-mail as Client contact.', 'Client Email~ci_email~~~Printed beside the contact. Nothing is sent to it.', 'Client Reference / PO~ci_ref~~~Order or contract number, so that the report can be filed.',
'Well Name~ci_well~~~The official name, for example Well-7H ST1. The first well of a project takes it as its name in the header. Later rename it there; this field follows while both are the same.', 'Field / Block~ci_field~~~Also used on [[wells]] to group the wells by field: write it the same way everywhere.', 'Operator~ci_operator~~~When it is not the client.', 'Country / Region~ci_country~~~Printed in the head, for reports that leave the country.', 'Rig / Vessel~ci_rig~~~Where the test was run. Goes into the title block of [[schematic]] too.',
'Engineer Name~ci_engineer~~~Yours. Printed as Prepared by.', 'Position / Title~ci_position~~~Printed behind the name.', 'Company~ci_company~~H2Oil Engineering~Of the person who prepares the report.', 'Email~ci_eng_email~~~Where the client can ask.',
'Include client logo on PDF / PNG reports~ci_showlogo~~off~Without the tick the report carries the H2Oil mark alone, also when a logo is chosen.', 'Additional notes for reports~ci_notes~~~Printed under the head of every report: scope, reference levels, remarks. Do not keep private notes here.'],
outputs: ['Line on top~When the page was kept last.', 'Report head~Every field that is filled. Blank ones are left out, so nothing has to be typed.'],
verdicts: ['✓~Kept on this device~Your entries are stored. **Save** in the header puts them into the project file too.', '✗~Not saved~The storage of the device is full. Remove the logo, or save the project and clear old wells.'],
method: ['The details belong to the well that is open. They go into project files, reports, the workbook and the title block of the schematic.'],
limits: ['A logo of more than about 500 kB may not fit on the device. Take a small PNG or JPG. A file that is no picture is refused, and the logo of before stays.', 'A new project keeps the fields under Report Prepared By and empties the others.'],
example: { title: 'The head of a report', noLoad: 1, setup: ['Client Client Energy Ltd, well Well-7H, field Alpha, engineer A. Tester. Then **PDF** on a page with a result.'], result: ['The report begins with Client, Well, Field / Block, Prepared by and Company; the empty fields are not there.'], check: FLOW('page') },
problems: ['The names are missing in my report~The report takes the well that is open. Look at the name in the header.', 'I pressed Clear this page~Press **Undo** in the message: every field and the logo come back.', 'The same client for all wells~Fill in the first well before you add the others: a new well takes over everything but name and notes. For a well that is there already, press the three dots beside its name in the header. Copy the inputs of this page from the other well.', 'I got a session file (.txt) from an older version~**More ▾**, **Open a session file…**. To pass work on today use a project file: [[start#saving]].'] }] }
} };
} });
})();
