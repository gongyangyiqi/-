// 把仓库地址从 Yi-qi/office-rewarder 统一改为 gongyangyiqi/-
const fs = require('fs');
const path = require('path');
const root = 'D:\\Huorong\\DSH创造模式\\office-rewarder';

const targets = ['README.md', 'AGENTS.md', 'CHANGELOG.md', 'docs/使用说明.md', 'tools/build-web.js'];
let changed = [];
for (const rel of targets) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) { console.log('skip (missing): ' + rel); continue; }
  const before = fs.readFileSync(p, 'utf8');
  let after = before.split('Yi-qi/office-rewarder').join('gongyangyiqi/-');
  after = after.split('https://github.com/Yi-qi').join('https://github.com/gongyangyiqi');
  if (after !== before) { fs.writeFileSync(p, after, 'utf8'); changed.push(rel); }
  console.log((after !== before ? 'CHANGED ' : 'same    ') + rel);
}
console.log('changed: ' + changed.join(', '));
