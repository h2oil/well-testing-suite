// _simview-limits.js — the limits of the new pictures of the simulator (contract 6.1). simview-bench.js prints them beside what it measures and fails on them with --strict.
'use strict';
module.exports = {
  textPx: 11,                                     // smallest letters on the screen
  overlapPx: 1,                                   // two texts may touch by this much
  mountMs: { '2d': 1000 },                        // first picture after the button
  stepMs: 50,                                     // one step of building
  reportMs: 500,                                  // one report picture
  pausedPictures: 0,                              // drawn or written while the test is paused and nobody moves the view
  idlePerSecond: 15,                              // pictures while the test runs and nobody moves the view
  memoryGrowthMB: 5,                              // after 25 times mount and dispose, against after the first
  '3d': { calls: 60, triangles: 60000, lines: 30000, ms: { 1: [4, 8], 4: [16, 25] } },   // ms: middle value and 95 %, by processor brake
  // the views of the plan (docs/VIEWS-PLAN.md): a look of the CAD model with parts of its own, and the scene in up to four windows (triangles and lines of all windows together)
  view: { calls: 80, triangles: 260000, lines: 160000, ms: { 1: [8, 14], 4: [28, 45] } },
  '2d': { shapes: 1000, ms: { 1: [5, 5], 4: [20, 20] } }
};
