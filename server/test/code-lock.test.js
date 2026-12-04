'use strict';
// server/test/code-lock.test.js — 4.7 review fix accounts-1 (functions/auth.js "range lock under pressure"): sign-in codes match
// across client ranges only while an address is quiet; above PRESSURE.sends sends or PRESSURE.fails failed codes in 24 h (all
// ranges together) a new code is bound to the range that asked for it and a verify tries only the caller's range, so N
// ranges can no longer each guess against every range's codes (the audit's reproduction: 60 live codes, a code sent to
// another range accepted). The owner on their own range is never stopped, and the owner is told once a day.
const test = require('node:test');
const assert = require('node:assert');
const { harness, available } = require('./_api');

test.describe('4.7 accounts-1: the range lock of sign-in codes', { skip: !available() }, () => {
  let T;
  test.before(async () => { T = await harness('codelock'); });
  test.after(async () => { if (T) await T.close(); });
  const codes = (email) => T.mail.sent.filter((m) => m.to === email && m.template === 'code_signin').map((m) => m.params.code);
  const verify = (br, email, code) => br.call('POST', '/auth/code/verify', { email, code, publicDevice: false });
  const start = (br, email) => br.call('POST', '/auth/code/start', { email, purpose: 'signin' });

  test('quiet address: a code sent to one range still works from another (phones, dual-stack: the UX is kept)', async () => {
    const owner = 'quiet@company.example';
    await T.signIn(T.browser({ ip: '192.0.2.10' }), owner);
    const a = T.browser({ ip: '192.0.2.11' });
    await start(a, owner);
    const c = codes(owner).pop();
    const r = await verify(T.browser({ ip: '198.51.100.11' }), owner, c);
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  });

  test('many ranges asking for codes: past 20 sends a code works only from its own range; the owner on their range still signs in; one notice', async () => {
    const owner = 'victim@company.example';
    await T.signIn(T.browser({ ip: '192.0.2.20' }), owner);          // 1 send (quiet: unbound)
    const sent0 = codes(owner).length;
    // 30 attacker ranges, 2 code requests each (the audit's reproduction)
    for (let r = 0; r < 30; r++) {
      const b = T.browser({ ip: '198.18.' + r + '.9' });
      await start(b, owner); await start(b, owner);
    }
    const all = codes(owner).slice(sent0);
    assert.strictEqual(all.length, 60);
    const x = T.browser({ ip: '203.0.113.77' });                   // a range that never asked for a code
    // a code sent before the lock (unbound, range 0) and one sent after it (range 29) are refused from range x
    let r = await verify(x, owner, all[0]);
    assert.strictEqual(r.status, 400, 'an unbound code is not tried under the lock: ' + JSON.stringify(r.json));
    r = await verify(x, owner, all[all.length - 1]);
    assert.strictEqual(r.status, 400, 'a code bound to another range: ' + JSON.stringify(r.json));
    // the code sent to range 29 still works from range 29 (it was not burnt by x's tries)
    r = await verify(T.browser({ ip: '198.18.29.200' }), owner, all[all.length - 1]);
    assert.strictEqual(r.status, 200, 'the range that asked for the code: ' + JSON.stringify(r.json));
    // the owner at home: ask, then sign in from the same range
    const home = T.browser({ ip: '192.0.2.21' });
    await start(home, owner);
    r = await verify(home, owner, codes(owner).pop());
    assert.strictEqual(r.status, 200, 'the owner on their own range: ' + JSON.stringify(r.json));
    // the documented trade-off under the lock: a code asked from one range does not work from another
    await start(home, owner);
    r = await verify(T.browser({ ip: '192.0.3.21' }), owner, codes(owner).pop());
    assert.strictEqual(r.status, 400);
    const notices = T.mail.sent.filter((m) => m.to === owner && m.template === 'notice_codes_guarded');
    assert.strictEqual(notices.length, 1, 'one notice a day to the account address');
    // no notice to an address without an account
    const nobody = 'nobody@company.example';
    for (let k = 0; k < 22; k++) await start(T.browser({ ip: '198.19.' + k + '.1' }), nobody);
    assert.ok(!T.mail.sent.some((m) => m.to === nobody && m.template === 'notice_codes_guarded'));
  });

  test('30 failed codes from many ranges start the lock too; before it, at most 30 guesses met at most 20 codes', async () => {
    const owner = 'fails@company.example';
    await T.signIn(T.browser({ ip: '192.0.2.30' }), owner);
    const home = T.browser({ ip: '192.0.2.31' });
    await start(home, owner);                                      // a live code, so the misses count
    for (let g = 0; g < 30; g++) {
      const b = T.browser({ ip: '198.20.' + Math.floor(g / 3) + '.5' }); // 3 misses per range: no range is paused
      const rr = await verify(b, owner, String(70000000 + g));
      assert.strictEqual(rr.status, 400);
    }
    const lockedCode = codes(owner).pop();                         // sent before the lock: unbound
    let r = await verify(T.browser({ ip: '198.21.0.5' }), owner, lockedCode);
    assert.strictEqual(r.status, 400, 'the lock holds after 30 failed codes: ' + JSON.stringify(r.json));
    await start(home, owner);
    r = await verify(home, owner, codes(owner).pop());
    assert.strictEqual(r.status, 200, 'the owner on their range: ' + JSON.stringify(r.json));
    assert.strictEqual(T.mail.sent.filter((m) => m.to === owner && m.template === 'notice_codes_guarded').length, 1);
  });

  test('a range-bound code sent under the lock still works from its range after the daily window rolls (4.7 review)', async () => {
    const owner = 'roll@company.example';
    await T.signIn(T.browser({ ip: '192.0.2.50' }), owner);
    for (let r = 0; r < 21; r++) await start(T.browser({ ip: '198.25.' + r + '.9' }), owner);   // past 20 sends: the lock
    const home = T.browser({ ip: '192.0.2.51' });
    await start(home, owner);
    const bound = codes(owner).pop();                              // issued under the lock: bound to the home range
    // the window rolls at 00:00 UTC inside the code's 15 minutes: age this address's counters by one day
    const hex = T.keys.emailBidx(owner).toString('hex').slice(0, 32);
    await T.db.sql`update wts.rate_counters set window_start = window_start - interval '1 day' where bucket like ${'%' + hex + '%'}`;
    // quiet again: another range still cannot use the bound code
    let r = await verify(T.browser({ ip: '198.26.0.5' }), owner, bound);
    assert.strictEqual(r.status, 400, 'a bound code from another range: ' + JSON.stringify(r.json));
    r = await verify(home, owner, bound);
    assert.strictEqual(r.status, 200, 'the range the code was sent to, after the roll: ' + JSON.stringify(r.json));
  });

  test('sign-in verifies of one address are serialised (the counters are read unlocked); 40 parallel misses all counted, then the lock', async () => {
    const owner = 'parallel@company.example';
    await T.signIn(T.browser({ ip: '192.0.2.40' }), owner);
    const home = T.browser({ ip: '192.0.2.41' });
    await start(home, owner);
    const early = codes(owner).pop();                              // unbound (quiet address)
    // a verify waits while another transaction holds the address's verify lock
    const key = 'wts.verify:' + T.keys.emailBidx(owner).toString('hex').slice(0, 32);
    let release = null; let held = null;
    const gate = new Promise((r) => { held = r; });
    const holder = T.db.sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`; held(); await new Promise((r) => { release = r; }); });
    await gate;
    let done = false;
    const pending = verify(T.browser({ ip: '198.22.0.5' }), owner, '12345678').then((r) => { done = true; return r; });
    await new Promise((r) => setTimeout(r, 400));
    assert.strictEqual(done, false, 'the verify waits for the address lock');
    release(); await holder;
    assert.strictEqual((await pending).status, 400);
    // 40 wrong codes at once from 40 ranges: no deadlock, every one counted, and the lock holds afterwards
    const rs = await Promise.all(Array.from({ length: 40 }, (_, g) => verify(T.browser({ ip: '198.23.' + g + '.5' }), owner, String(80000000 + g))));
    assert.ok(rs.every((r) => r.status === 400));
    const n = (await T.db.sql`select sum(n)::int as n from wts.rate_counters where bucket = ${'codeVerifyFailAddrDay:' + T.keys.emailBidx(owner).toString('hex').slice(0, 32)}`)[0].n;
    assert.strictEqual(n, 41, 'every miss counted');
    assert.strictEqual((await verify(T.browser({ ip: '198.24.0.5' }), owner, early)).status, 400, 'locked: a code from another range is refused');
  });
});
