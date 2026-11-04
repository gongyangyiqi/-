/*
 * build-web.js —— 由 Windows 版 HTA 派生「浏览器在线预览版」
 *
 * 为什么要派生而不是维护两份代码：
 *   两边必须永远保持同一套算法与 UI，派生可以保证只改一处。
 *
 * 用法：node tools/build-web.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const srcPath = path.join(root, '上班奖励器.hta');
const outPath = path.join(root, 'web', 'index.html');

let html = fs.readFileSync(srcPath, 'utf8');
const before = html;

/* 1) 去掉 HTA 专属声明 */
html = html.replace(/\s*<hta:application[^>]*\/>/i, '');

/* 2) 标题 */
html = html.replace('<title>上班奖励器</title>', '<title>上班奖励器 · 在线预览版</title>');

/* 3) 去掉「置顶」按钮（浏览器里没有窗口置顶的概念） */
html = html.replace(
  /\s*<button id="btnTop" class="btn" type="button">置顶<\/button>/,
  ''
);

/* 4) 去掉拖窗逻辑与置顶按钮绑定（元素已不存在，避免空指针） */
html = html.replace(
  /\s*\$R\(\)\.onclick = function \(\) \{ if \(TopMost\.on\) \{ TopMost\.disable\(\); \} else \{ TopMost\.enable\(\); \} \};/,
  ''
);
html = html.replace(
  /\s*initDrag\(\);/,
  '\n    /* 在线版不支持拖动窗口 */'
);

/* 5) 注入在线版专用样式 */
const WEB_CSS = `
/* ---------- 在线预览版专用样式 ---------- */
body{display:flex;align-items:center;justify-content:center;background:#010409;min-height:100vh;padding:20px;box-sizing:border-box;}
#app{width:420px;max-width:100%;height:auto;min-height:330px;border-radius:12px;border:1px solid #21262d;box-shadow:0 24px 70px rgba(0,0,0,.65);}
#main{height:auto;min-height:294px;padding:22px 16px 16px;}
#settings{position:relative;border-radius:12px;}
.webbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;padding:9px 13px;background:#161b22;border:1px solid #30363d;border-radius:8px;font-size:11px;color:#8b949e;line-height:1.6;}
.webbar a{color:#39d353;text-decoration:none;font-weight:700;}
.webbar a:hover{text-decoration:underline;}
`;
html = html.replace('</style>', WEB_CSS + '</style>');

/* 6) 主界面下方加在线版横幅 */
const WEB_BAR = `
<div class="webbar">
  <span>在线预览版 · 与 Windows 版同一套算法</span>
  <a href="https://github.com/Yi-qi/office-rewarder/releases/latest" target="_blank">下载 Windows 版 →</a>
</div>
`;
html = html.replace('</div>\n\n  <div id="settings">', WEB_BAR + '</div>\n\n  <div id="settings">');

/* 7) 设置面板底部提示差异 */
html = html.replace(
  '<b>上班奖励器 v1.2</b> · 单文件 HTA · 无需安装任何依赖',
  '<b>上班奖励器 v1.2</b> · 在线预览版（浏览器）<br>Windows 版独有：窗口置顶、迷你窗口、拖动窗口。设置保存在本浏览器 localStorage。'
);

if (html === before) {
  console.error('构建失败：没有任何替换生效，请检查源文件结构');
  process.exit(1);
}
if (html.indexOf('hta:application') >= 0) {
  console.error('构建失败：仍残留 hta:application');
  process.exit(1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html, 'utf8');
console.log('已生成 web/index.html (' + Buffer.byteLength(html, 'utf8') + ' bytes)');
console.log('已移除：hta:application / 置顶按钮 / 拖窗逻辑');
