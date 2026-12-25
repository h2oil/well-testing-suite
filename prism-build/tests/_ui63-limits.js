'use strict';
module.exports = { firstField: 14, screens: {}, known: {},
  // ── the ways of the shared parts (3.2, 3.9, 3.14): clicks at most. The tasks of the modules come with them. ──
  tasks: [
    { name: 'Save the project', route: 'aga3', clicks: 1, do: [{ click: '[data-act=save]', wait: 400 }], check: '__out.some((x) => /\\.h2oilproj$/.test(x))' },
    { name: 'New project', route: 'aga3', clicks: 2, do: [{ click: '[data-role=filebtn]' }, { click: '[data-act=new]', wait: 300 }], check: '!localStorage.getItem("wts_aga3")' },
    { name: 'Metric', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { click: '#wts_units_metric' }], check: 'WTS_units.getSystem() === "metric"' },
    { name: 'Standard conditions at 15 °C', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { pick: ['#wts_base_select', '15C_101.325'] }], check: 'WTS_baseConditions.isSet()' },
    { name: 'Site atmospheric pressure', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { click: '#wtsSetPatm' }, { type: '12.2' }, { key: 'Enter' }], check: 'WTS_baseConditions.patm.get() === 12.2' },
    { name: 'Report as PDF', route: 'aga3', clicks: 1, do: [{ click: '[data-pdf]', wait: 500 }], check: '__out.length === 1' },
    { name: 'CSV table', route: 'aga3', clicks: 2, do: [{ click: '#pgExportBtn' }, { click: '#pgExportPanel [onclick^=exportPageCSV]', wait: 300 }], check: '__out.some((x) => /\\.csv$/.test(x))' },
    { name: 'Workbook', route: 'aga3', clicks: 2, do: [{ click: '#pgExportBtn' }, { click: '#pgExportPanel [onclick^=exportPageXLSX]', wait: 1200 }], check: '__out.some((x) => /\\.xlsx$/.test(x))' },
    { name: 'Quick Report', route: 'aga3', clicks: 1, do: [{ wait: 2500, key: 'Shift' }, { click: '#wts_quick_report_host button', wait: 600 }], check: '__out.length === 1' },
    { name: 'Hide the menu', route: 'aga3', clicks: 1, do: [{ click: '#navHideBtn' }], check: 'document.body.classList.contains("nav-off")' },
    { name: 'Another page while the menu is hidden', route: 'aga3', clicks: 2, seed: { wts_ui_nav_hidden: '1' }, do: [{ click: '#navOpenBtn' }, { click: '#sidebar .nav-btn[data-p=orifice]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Orifice Plate") === 0 && !document.body.classList.contains("nav-pop")' },
    { name: 'A pressure in bar', route: 'aga3', clicks: 1, do: [{ click: '#a_Ps + .wts-u' }, { type: '150 bar' }, { key: 'Enter' }], check: 'Math.abs(parseFloat(WTS_units.displayValue(document.getElementById("a_Ps"))) - 2175.6) < 0.1' },
    { name: 'A field by its name', route: 'aga3', clicks: 0, do: [{ key: 'Control+k' }, { type: 'flowing temp' }, { key: 'Enter' }], check: 'document.activeElement.id === "a_Tf"' },
    { name: 'A page from the dashboard', route: 'home', clicks: 1, do: [{ click: '.dash-card[data-id=choke]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Dual Choke") === 0' },
    { name: 'Save the project on the phone', route: 'aga3', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#pgMoreBtn' }, { click: '[data-act=save]', wait: 400 }], check: '__out.some((x) => /\\.h2oilproj$/.test(x))' },
    { name: 'Metric on the phone', route: 'aga3', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#pgMoreBtn' }, { click: '#wts_units_metric' }], check: 'WTS_units.getSystem() === "metric"' },
    { name: 'A page from the dashboard of the phone', route: 'home', size: '390x844', touch: 1, clicks: 2, do: [{ click: '.dash-sec[data-group^=Metering] .dash-group-b' }, { click: '.dash-card[data-id=choke]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Dual Choke") === 0' },
  ],
};
