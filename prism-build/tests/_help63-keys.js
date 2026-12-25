// Help topics of the rebuilt modules (docs/UI-PLAN.md 6.2, 6.5): what tests/help-topics.test.js opens on each page, and which fields belong to which topic.
// One marked block per route; a lane changes only the blocks of its own routes. A route that is not here stands in _help63-open.js.
//   topics   the topics in their order (6.2), checked against the guide
//   states   [topic, fn(app), 'read'] …: brings a pane, a dialog or a menu on the page. Together they show every tab and every field of the module. 'read': another tab
//            whose button the topic names, only its words count
//   fields   topic → pattern of the ids that belong to it; an id without a topic row has its reason in notDocumented of the guide
//   after    done after every state; said: selector of marks that need no line of their own; menus: words of menus and buttons that stand in no state
//   old      parts of the guide of before, whose links must still lead somewhere; more(app): text beside the page that an example may look at
//   flows    the worked examples: {name: fn(app, say)}; say(text or pattern) asserts that the page shows it. example.check = {kind: 'flow', name}
'use strict';

module.exports = {
  // ── wts (lane A) ──
  wts: require('./_help63-wts.js'),
};
