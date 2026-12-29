/*
 * selftest.js - algorithm + compatibility self test for office-rewarder
 *
 * Reads the shipped 上班奖励器.hta, extracts its <script>, runs it in a stubbed
 * DOM sandbox and asserts the money math, the milestone logic and the ES5
 * compatibility of the shipped payload.
 *
 * Zero dependencies. Run:  node tools/selftest.js
 * Exit code 0 = pass, 1 = fail.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const HTA = path.join(ROOT, '上班奖励器.hta');

let pass = 0;
let fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra !== undefined ? '  -> ' + extra : '')); }
}
function near(name, got, want, tol) {
  const t = tol === undefined ? 1e-9 : tol;
  ok(name + ' (' + got + ')', Math.abs(got - want) <= t, 'expected ' + want);
}
function eq(name, got, want) { ok(name, got === want, 'got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)); }

if (!fs.existsSync(HTA)) {
  console.error('FAIL: payload not found: ' + HTA);
  process.exit(1);
}

/* ------------------------------------------------ 1. syntax / ES5 check */
const html = fs.readFileSync(HTA, 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script> block found'); process.exit(1); }
const code = m[1];


/* strip strings + comments so that ES5 detection only looks at real code
   (the payload embeds a C# source string that contains the word "class") */
function stripStrings(src) {
  var out = '', i = 0, n = src.length, c, q, j;
  while (i < n) {
    c = src.charAt(i);
    if (c === '"' || c === "'") {
      q = c; j = i + 1;
      while (j < n) {
        if (src.charAt(j) === '\\') { j += 2; continue; }
        if (src.charAt(j) === q) break;
        j++;
      }
      out += '""'; i = j + 1; continue;
    }
    if (c === '/' && src.charAt(i + 1) === '/') {
      while (i < n && src.charAt(i) !== '\n') i++;
      continue;
    }
    if (c === '/' && src.charAt(i + 1) === '*') {
      i += 2;
      while (i < n && !(src.charAt(i) === '*' && src.charAt(i + 1) === '/')) i++;
      i += 2; continue;
    }
    out += c; i++;
  }
  return out;
}

const stripped = stripStrings(code);
const modern = [
  [/\blet\s+[A-Za-z_$]/, 'let declaration'],
  [/\bconst\s+[A-Za-z_$]/, 'const declaration'],
  [/=>/, 'arrow function'],
  [/`/, 'template literal'],
  [/\bclass\s+[A-Za-z_$]/, 'class declaration'],
  [/\bPromise\b/, 'Promise'],
  [/\bArray\.from\b/, 'Array.from'],
  [/\.includes\s*\(/, 'Array/String.includes'],
  [/\.repeat\s*\(/, 'String.repeat'],
  [/\bObject\.assign\b/, 'Object.assign']
];
const found = modern.filter((r) => r[0].test(stripped)).map((r) => r[1]);
ok('payload is ES5 compatible (IE11/MSHTML)', found.length === 0, found.join(', '));
ok('payload declares hta:application', /<hta:application/.test(html));
ok('payload declares charset=utf-8', /charset=utf-8/i.test(html));

/* ------------------------------------------------------ 2. run it */
const store = {};
const sandbox = {
  console, Math, Date, JSON, String, Number, RegExp, Error, parseInt, parseFloat, isNaN,
  setTimeout: () => 0, setInterval: () => 0, clearInterval: () => { },
  document: { readyState: 'loading', getElementById: () => null, attachEvent: () => { } },
  window: {
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    addEventListener: () => { }, setTimeout: () => 0, setInterval: () => 0,
    screen: { availWidth: 1920, availHeight: 1080 }
  },
  ActiveXObject: function () { throw new Error('ActiveX unavailable in test sandbox'); }
};
sandbox.window.document = sandbox.document;
vm.createContext(sandbox);
try {
  vm.runInContext(code, sandbox, { filename: 'rewarder.js' });
  ok('payload loads without runtime error', true);
} catch (e) {
  console.error('FAIL: payload threw on load: ' + e.message);
  process.exit(1);
}
const R = sandbox.window.Rewarder;
ok('payload exports Rewarder API', !!R && typeof R.compute === 'function');
if (!R) { process.exit(1); }

/* ---------------------------------------------------- 3. the money math */
const S = R.settings;
eq('default monthly salary', S.monthlySalary, 12000);
eq('default pay days', S.payDays, 21.75);
eq('default lunch unpaid', S.lunchUnpaid, true);
eq('default evening unpaid', S.eveningUnpaid, false);
eq('default reward name', S.rewardName, '一杯咖啡');
eq('default reward amount', S.rewardAmount, 25);

const at = (h, mi, s) => new Date(2026, 10, 4, h, mi, s || 0);
const RATE = 12000 / 21.75 / 32400;

let c = R.compute(at(12, 30, 0));
eq('paid seconds per day (10h work - 1h unpaid lunch)', c.dayPaid, 32400);
near('rate per second', c.rate, RATE, 1e-12);
near('earned at 12:30', c.earned, 10800 * RATE, 1e-9);
eq('countdown seconds at 12:30', c.remain, 23400);
near('progress at 12:30', c.progress, 10800 / 32400, 1e-12);
eq('milestones at 12:30', R.milestoneIndex(c.earned), 7);

c = R.compute(at(8, 0, 0));
eq('earned before work starts', c.earned, 0);
eq('progress before work starts', c.progress, 0);
eq('countdown seconds before work starts (08:00 -> 19:00)', c.remain, 11 * 3600);

c = R.compute(at(23, 59, 59));
near('full day equals monthly salary / pay days', c.earned, 12000 / 21.75, 1e-6);
eq('progress after work ends', c.progress, 1);
eq('countdown after work ends', c.remain, 0);

/* unpaid switches really change the math */
S.lunchUnpaid = false;
c = R.compute(at(12, 30, 0));
eq('paid seconds when lunch is paid', c.dayPaid, 36000);
near('earned when lunch is paid', c.earned, 12600 * (12000 / 21.75 / 36000), 1e-9);
S.lunchUnpaid = true;

S.eveningUnpaid = true;
c = R.compute(at(12, 30, 0));
eq('paid seconds when evening break is unpaid', c.dayPaid, 30600);
S.eveningUnpaid = false;

/* boundary regression: crossing unpaid lunch break (12:00 - 13:00) */
const cLunchStart = R.compute(at(12, 0, 0));
const cLunchMid = R.compute(at(12, 30, 0));
const cLunchEnd = R.compute(at(13, 0, 0));
const cAfterLunch = R.compute(at(13, 30, 0));
eq('elapsed at lunch start 12:00 is 3h (10800s)', cLunchStart.elapsed, 10800);
eq('elapsed frozen at lunch mid 12:30 (10800s)', cLunchMid.elapsed, 10800);
near('earned frozen across lunch 12:00 -> 12:30', cLunchMid.earned, cLunchStart.earned, 1e-9);
eq('elapsed frozen at lunch end 13:00 (10800s)', cLunchEnd.elapsed, 10800);
eq('elapsed resumes after lunch 13:30 (12600s)', cAfterLunch.elapsed, 12600);

/* boundary regression: at and after workEnd (19:00) */
const cAtEnd = R.compute(at(19, 0, 0));
const cLateNight = R.compute(at(21, 30, 0));
eq('after flag true at 19:00', cAtEnd.after, true);
eq('remain is 0 at 19:00', cAtEnd.remain, 0);
eq('progress capped at 1 at 19:00', cAtEnd.progress, 1);
near('earned equals full day at 19:00', cAtEnd.earned, 12000 / 21.75, 1e-9);
eq('after flag true at 21:30', cLateNight.after, true);
eq('remain is 0 at 21:30', cLateNight.remain, 0);
eq('elapsed capped at dayPaid at 21:30', cLateNight.elapsed, cLateNight.dayPaid);
near('earned capped at full day at 21:30', cLateNight.earned, 12000 / 21.75, 1e-9);

/* milestones */
eq('milestone at 24.99', R.milestoneIndex(24.99), 0);
eq('milestone at 25', R.milestoneIndex(25), 1);
eq('milestone at 49.99', R.milestoneIndex(49.99), 1);
eq('milestone at 50', R.milestoneIndex(50), 2);
eq('milestone at 0', R.milestoneIndex(0), 0);

/* time parsing */
eq('toSec 09:00', R.toSec('09:00'), 32400);
eq('toSec 9:00', R.toSec('9:00'), 32400);
eq('toSec 19:30', R.toSec('19:30'), 70200);
eq('toSec rejects garbage', R.toSec('abc'), -1);
eq('toSec rejects 25:00', R.toSec('25:00'), -1);
eq('normTime 9:5', R.normTime('9:5'), '09:05');
eq('normTime rejects garbage', R.normTime('xx'), null);

/* base64 (UTF-16LE) used to hand the PowerShell script to -EncodedCommand */
eq('utf16b64 of empty string', R.utf16b64(''), '');
eq('utf16b64 of "A"', R.utf16b64('A'), 'QQA=');
eq('utf16b64 of "AB"', R.utf16b64('AB'), 'QQBCAA==');
ok('utf16b64 output is base64 alphabet only', /^[A-Za-z0-9+/=]*$/.test(R.utf16b64('上班奖励器 · 测试')));

/* the always-on-top helper script must survive the Windows command line,
   therefore it may not contain a literal double quote outside the encoded
   payload - the whole script is base64 encoded so any content is fine, but the
   C# payload must still compile. Verify the shape instead. */
R.storage.dir = 'C:\\tmp';
const topScript = R.topmost.buildScript(-1);
ok('topmost script is generated', typeof topScript === 'string' && topScript.length > 100);
ok('topmost script finds windows by class name', topScript.indexOf('HTML Application Host Window Class') >= 0);
ok('topmost script uses SetWindowPos', topScript.indexOf('SetWindowPos') >= 0);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) { process.exit(1); }
