// Pages that have no help topics by tab yet (docs/UI-PLAN.md 6.5): the exceptions of tests 1 to 3 in tests/help-topics.test.js. This list only gets shorter: a lane takes its
// route out here when its block stands in _help63-keys.js. Pages with one topic and no tabs of the kit (lane H, 6.3) stay here until their page is rebuilt.
// 'prism' stays here for good: its 32 topics have a test of their own, tests/help-prism.test.js, which opens every view and every card.
'use strict';
module.exports = [
  'aga3', 'bottomsup', 'casing', 'chem', 'cheminj', 'choke', 'chokecnv', 'chokeflow', 'chokeperf',
  'clientinfo', 'complfluids', 'dispersion', 'esdhi', 'esdlo', 'flamearr', 'flare', 'flareghg', 'flowline',
  'h2sroe', 'heater', 'help', 'historian', 'home', 'hydrate', 'integrity', 'lineheat', 'liquidline', 'mcfshr', 'modbus', 'oilgas',
  'orifice', 'pipelife', 'pipesz', 'prism', 'privacy', 'proving', 'prv', 'releasenotes', 'sep', 'sephand', 'sepqc',
  'seprate', 'solgor', 'testlog', 'turbmeter', 'welldyn', 'wellkill', 'wellos', 'wellperf', 'wells'
];
