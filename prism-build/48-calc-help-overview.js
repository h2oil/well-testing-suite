// prism-build/48-calc-help-overview.js — Help content: Overview (docs/HELP-GUIDE-PLAN.md §4.2, WP-C1).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'overview', routes: ['home', 'help', 'privacy', 'releasenotes'], build: function () {
var R = 'v3.3.2', N = 'none', DASH = [{ sel: '#dash_search', n: 1 }, { sel: '#dash_quick', n: 2 }, { sel: '.dash-sec[data-group] .dash-card', n: 3 }];
function v(alt, cap, co) { return [{ id: 'view', view: 'both', alt: alt, caption: cap, callouts: co }]; }
return { guides: {
home: { route: 'home', reviewed: 'v6.3', reviewedSrc: '271dd33d', units: N, keywords: ['dashboard', 'start page', 'favourites', 'recent', 'job', 'search'],
notDocumented: [{ id: 'dash_search', why: 'the search box of step 2 (it has a placeholder, not a label)' }],
purpose: 'The start page: the job at a glance, and every module in one list.',
what: ['The first line is the job of the active well: its flow periods, the pages with results and the last report.', 'Below stands one box for each group of the menu, with one row for each module. The tooltip of a row says what the module does.'],
when: ['To find a calculator by name, method or standard.', 'To get back to the pages you use most.'],
steps: [{ t: 'Select **Dashboard** in **Overview**.', shot: 'view' },
{ t: 'Type in the search box ①: a name, a method or a standard. Rows that do not match are hidden.' },
{ t: 'Select ☆ at the end of a row to pin the module beside the search box ②. Select ★ to unpin it.' },
{ t: 'Select a row ③ to open its module. The last pages you opened stand beside the search box.' },
{ t: 'On a phone, press a group to open its rows.', shot: 'phone' }],
inputs: [{ label: 'Search calculators', text: 'Words in the name, the description or the group of a module, or a word of its help, such as LEL or TVD.' }],
outputs: [{ label: 'Favourites', text: 'Your pinned modules, with ★.' }, { label: 'Recent', text: 'The last pages you opened.' }, { label: 'Inputs changed', text: 'In the job line: pages whose result is older than an input. Select one to open it.' }],
verdicts: [{ mark: '✓', match: '✓', text: 'Job line: page calculated, inputs unchanged.' }, { mark: '⚠', match: '⚠', text: 'Job line: the page has a warning or its inputs changed.' }],
tips: ['Search for a standard, for example "API 521", to find every page that uses it.', 'The ⚠ in the ESD Hi-Pilot row is its symbol, not a warning.'],
pitfalls: ['Favourites and Recent belong to this device. They are not in project files.'],
noRefs: 'A start page; no calculation.', related: ['help', 'clientinfo'],
shots: [{ id: 'view', view: 'desktop', alt: 'Dashboard with the job line, the search box and the list of modules', caption: 'The Dashboard as it opens', callouts: DASH },
{ id: 'phone', view: 'phone', alt: 'Dashboard on a phone with one group open', caption: 'On a phone: one group open', setup: [{ click: '.dash-sec[data-group] .dash-group-b' }, { click: '.dash-sec[data-group] .dc-fav' }], callouts: DASH }] },
help: { route: 'help', reviewed: 'v6.3', reviewedSrc: '9fe816a5', units: N, keywords: ['help', 'guide', 'user guide', 'manual', 'training', 'how to'],
notDocumented: [{ id: 'help_q', why: 'search (step 4)' }, { id: 'help_back', why: 'Back (step 7)' }, { id: 'help_lb_x', why: 'closes a screenshot' },
{ id: 'help_offline', why: 'offline screenshots' }, { pattern: '^help_(print_|pm)', why: 'print (step 8)' }],
purpose: 'Help beside every page, and here a guide for every module, with search, "How do I…" tasks, two training courses and field scenarios.',
what: ['The help beside the page starts with a quick start; fields, results, method, limits and an example follow. Older guides still have their own order.', 'Help is never put in reports, autosave or project files.'],
when: ['You are new to a page, or a verdict is not clear.', 'A job needs several modules in order.'],
steps: [{ t: 'On any page press ? beside the title, or F1: the help opens beside the page, at the part you are in. It follows when you change the tab or the field.' },
{ t: 'Press the name of a field there and the page shows you the field. Open as a page leads to the full guide here.' },
{ t: 'Select **Help & Guide** in **Overview** for reading at length, the courses and printing.', shot: 'view' },
{ t: 'Type in the search box ①: a module, a label, a standard or an oilfield term. Select a result to open it at that section.' },
{ t: 'Or pick a module in **Contents** ②, or a job under **How do I…**.' },
{ t: 'Select **Getting started** ③ for a tour of the app.' },
{ t: 'In a guide, Open this page → goes to the module. Back returns to the page you came from.' },
{ t: 'To print, pick a scope in the Print menu; Images off prints text only.' }],
outputs: [{ label: 'Guide', text: 'One module on one page. Call-out numbers in the steps match the numbers on the screenshots.' }],
tips: ['Select a screenshot to enlarge it.', 'Each guide ends with the version it was checked against.'],
noRefs: 'Help pages only.', related: ['home'],
shots: v('Help page with the search box, the contents list and the landing view', 'Help as it opens',
[{ sel: '#help_q', n: 1 }, { sel: '#help_toc', n: 2 }, { sel: '#help_root .help-links [data-help-go="start"]', n: 3 }]) },
privacy: { route: 'privacy', reviewed: R, reviewedSrc: '81a6adac', units: N, keywords: ['privacy', 'data', 'offline', 'analytics', 'storage'],
purpose: 'How the app handles your data: every calculation runs on your device.',
what: ['No account needed: inputs stay on this device. Optional web accounts (web version only) keep encrypted projects in the US and EU.'],
when: ['Before you enter client data.', 'When a client asks where the data goes.'],
steps: [{ t: 'Select **Privacy** in **Overview**, or the privacy line at the foot of the menu.', shot: 'view' },
{ t: 'Read **Where your data is stored** ① and **Other network requests**.' },
{ t: 'On the web, the Cookie settings link changes your analytics choice.' }],
outputs: [{ label: 'This build', text: 'Says whether analytics are active. The web runs them only if you accept (a cookie identifier, page views, time on a page, button events); no inputs, names, files or results. The iOS app has none.' }],
pitfalls: ['Clearing the browser’s site data removes every saved input for good.'],
noRefs: 'Information page.', related: ['home', 'clientinfo'],
shots: v('Privacy page', 'Privacy', [{ sel: '#privacy_root', n: 1 }]) },
releasenotes: { route: 'releasenotes', title: 'Release Notes', reviewed: R, reviewedSrc: 'a148cd51', units: N, keywords: ['release notes', 'what’s new', 'version', 'changes'],
purpose: 'The engineering changes in each version, newest first.',
what: ['The version under the logo is the newest entry here.'],
when: ['After an update.', 'To check when a calculation changed.'],
steps: [{ t: 'Select What’s new under the version number in the menu.', shot: 'view' },
{ t: 'Select a category ① to show only those changes; **All** shows every change.' },
{ t: 'Read the newest release, marked **Latest**.' }],
outputs: [{ label: 'Release', text: 'Version, title, date and the changes by category.' }],
tips: ['Quote the version when you report a problem.'],
noRefs: 'Information page.', related: ['home', 'privacy'],
shots: v('Release Notes with the category filters', 'Release Notes', [{ sel: '.rn-filters', n: 1 }]) }
} };
} });
})();

// === SELF-TEST ===
(function () { /* tests/help-content.test.js */ })();
