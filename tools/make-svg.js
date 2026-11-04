/*
 * make-svg.js - generate docs/screenshot.svg (a vector mock of the real UI)
 *
 * Why SVG instead of a browser screenshot:
 *   - headless Chrome/Edge cannot start in restricted/sandboxed environments
 *     (crashpad OpenProcess is denied), and CI must not depend on a browser
 *   - SVG stays crisp at any size, is a few KB and renders natively on GitHub
 *
 * Usage: node tools/make-svg.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'docs', 'screenshot.svg');

const W = 620;
const H = 700;
const FONT = "Consolas, 'Cascadia Mono', 'Microsoft YaHei UI', 'Microsoft YaHei', monospace";

function t(x, y, text, size, fill, opts) {
  const o = opts || {};
  return '<text x="' + x + '" y="' + y + '" font-family="' + FONT + '" font-size="' + size +
    '" fill="' + fill + '"' +
    (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') +
    (o.weight ? ' font-weight="' + o.weight + '"' : '') +
    (o.letter ? ' letter-spacing="' + o.letter + '"' : '') +
    '>' + text + '</text>';
}

let s = [];
s.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">');
s.push('<rect width="' + W + '" height="' + H + '" fill="#010409"/>');

/* application frame */
s.push('<rect x="60" y="30" width="500" height="600" rx="12" fill="#0d1117" stroke="#21262d"/>');

/* title bar */
s.push('<path d="M60 42a12 12 0 0 1 12-12h476a12 12 0 0 1 12 12v26H60z" fill="#161b22"/>');
s.push('<rect x="60" y="67" width="500" height="1" fill="#21262d"/>');
s.push(t(76, 55, '&gt;_', 13, '#39d353', { weight: 'bold' }));
s.push(t(100, 55, '奖励器', 13, '#e6edf3', { weight: 'bold' }));
s.push('<rect x="107" y="42" width="7" height="13" fill="#39d353"/>');

/* header buttons */
const btn = (x, label, on) => {
  const w = label.length * 7 + 16;
  s.push('<rect x="' + x + '" y="41" width="' + w + '" height="18" rx="4" fill="' + (on ? '#16281c' : '#21262d') + '" stroke="' + (on ? '#2ea043' : '#30363d') + '"/>');
  s.push(t(x + w / 2, 54, label, 11, on ? '#39d353' : '#8b949e', { anchor: 'middle' }));
  return x + w + 6;
};
let bx = 400;
bx = btn(bx, '置顶', true);
bx = btn(bx, '收起', false);
bx = btn(bx, '设置', false);

/* main panel */
s.push(t(310, 150, '今日已赚', 11, '#6e7681', { anchor: 'middle', letter: '3' }));
s.push(t(310, 225, '¥123.45', 52, '#39d353', { anchor: 'middle', weight: 'bold' }));
s.push(t(310, 252, '每秒 +¥0.0192', 11, '#4dd0e1', { anchor: 'middle' }));

/* progress bar */
s.push('<rect x="140" y="278" width="340" height="7" rx="3.5" fill="#21262d" stroke="#2d333b"/>');
s.push('<rect x="140" y="278" width="168" height="7" rx="3.5" fill="#39d353"/>');
s.push('<rect x="140" y="278" width="340" height="7" rx="3.5" fill="none" stroke="#2d333b"/>');

/* footer row */
s.push(t(140, 312, '正在积蓄快乐', 11, '#8b949e'));
s.push(t(480, 312, '距离下班 03:21:45', 11, '#c9d1d9', { anchor: 'end' }));
s.push(t(310, 336, '今日收入相当于 4 份一杯咖啡，记得善待自己。', 11, '#6e7681', { anchor: 'middle' }));
s.push(t(310, 352, '再赚 ¥1.55 解锁下一份「一杯咖啡」', 10, '#484f58', { anchor: 'middle' }));

/* milestone toast */
s.push('<rect x="160" y="386" width="300" height="30" rx="15" fill="#161b22" stroke="#2ea043"/>');
s.push(t(310, 405, '✓ 一杯咖啡 · 已解锁', 12, '#39d353', { anchor: 'middle' }));

/* hint bar */
s.push('<rect x="90" y="520" width="440" height="52" rx="8" fill="#161b22" stroke="#30363d"/>');
s.push(t(106, 542, '在线预览版 · 与 Windows 版同一套算法', 11, '#8b949e'));
s.push(t(514, 542, '下载 Windows 版 →', 11, '#39d353', { anchor: 'end', weight: 'bold' }));
s.push(t(106, 560, 'Windows 版独有：窗口置顶 / 迷你窗口 / 拖动窗口', 10, '#6e7681'));

s.push('</svg>');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, s.join('\n'), 'utf8');
console.log('generated docs/screenshot.svg (' + Buffer.byteLength(s.join('\n'), 'utf8') + ' bytes)');
