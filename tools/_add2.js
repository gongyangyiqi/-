// 用数组 + 普通字符串拼接（避免 Markdown 反引号与 JS 模板字符串冲突）
const fs = require('fs');
const p = 'D:\\Huorong\\DSH创造模式\\office-rewarder\\AGENTS.md';
let s = fs.readFileSync(p, 'utf8');
const L = [];
L.push('');
L.push('| **受限令牌下 git 写不了 .git/config.lock** | could not lock config file ... Permission denied / unable to unlink config.lock: Invalid argument | 沙箱里 git 的锁文件机制不可用。改用 `git -c <key>=<value>` 临时配置，或用脚本直接改 .git/config 文本；仓库数据目录放在可写位置（会话临时目录通常可写） |');
L.push('| **PortableGit 自带的 ssh 是 msys 脚本** | NtCreateDirectoryObject ... 0xC0000022 直接崩 | 受限环境下 git 走 SSH 不可用。改用 **HTTPS + PAT**：`git -c http.sslBackend=openssl push` |');
L.push('| **schannel 拿不到 TLS 凭据** | SEC_E_NO_CREDENTIALS (0x8009030e) | git 加 `-c http.sslBackend=openssl`（git 自带 OpenSSL） |');
L.push('| **~/.ssh/known_hosts 不可读** | hostkeys_foreach failed ... Permission denied | 加 `-o UserKnownHostsFile=<可写路径> -o StrictHostKeyChecking=accept-new` |');
L.push('| **仓库目录含中文 + git 在 D 盘** | git 的 lock 文件在部分卷上行为异常 | 把 gitdir 放到 C 盘稳定目录，工作区用 .git 指针文件（内容 `gitdir: C:/...`）指过去；中文 worktree 路径在 config 里必须以 UTF-8 无 BOM 写入 |');
L.push('');

const anchor = '| **`%TEMP%` 在受限环境可能不可写** | 探针目录创建失败 → 误判"mshta 不能跑" | 工具脚本优先用仓库内目录（如 `.doctor-tmp`），失败再回退 `%TEMP%` |';
if (s.indexOf(anchor) < 0) { console.error('锚点未找到'); process.exit(1); }
if (s.indexOf('PortableGit 自带的 ssh') < 0) {
  s = s.replace(anchor, anchor + '\n' + L.join('\n'));
}

const sec9 = [
  '',
  '---',
  '',
  '## 9. 把仓库推上 GitHub（可执行步骤）',
  '',
  '仓库已配好 origin。两种认证方式，**HTTPS + PAT 在受限环境/CI 里都能用**，SSH 只在普通终端里方便。',
  '',
  '**方式 A：HTTPS + Personal Access Token（推荐）**',
  '',
  '1. 用户在 GitHub 生成 PAT：Settings → Developer settings → Personal access tokens → 勾选 `repo` → 生成',
  '2. 推送：',
  '',
  '```powershell',
  'cd <repo>',
  'git -c http.sslBackend=openssl remote set-url origin https://github.com/Yi-qi/office-rewarder.git',
  'git -c http.sslBackend=openssl push -u origin main',
  'git -c http.sslBackend=openssl tag v1.2.0',
  'git -c http.sslBackend=openssl push origin v1.2.0',
  '```',
  '',
  'PAT 不要写进仓库任何文件；用 `git credential` 或临时环境变量传入。',
  '',
  '**方式 B：SSH（用户自己的终端里最省事）**',
  '',
  '1. 把本机公钥（`~/.ssh/id_ed25519.pub`）加到 GitHub：Settings → SSH and GPG keys → New SSH key',
  '2. ',
  '',
  '```powershell',
  'cd <repo>',
  'git push -u origin main',
  'git tag v1.2.0',
  'git push origin v1.2.0',
  '```',
  '',
  '**推完之后**',
  '',
  '- 打 tag `v1.2.0` → `.github/workflows/ci.yml` 的 release job 会自动把 `上班奖励器.hta` 与 `SHA256SUMS.txt` 挂到 Release',
  '- 想开在线预览：仓库 Settings → Pages → Source 选 `main` 分支的 `/web` 目录',
  '- 加 topics 方便被搜到：`hta` `windows` `productivity` `tool` `chinese`',
  ''
].join('\n');

if (s.indexOf('## 9. 把仓库推上 GitHub') < 0) {
  s = s.replace(/\s*$/, '\n' + sec9);
}
fs.writeFileSync(p, s, 'utf8');
console.log('AGENTS.md updated');
console.log('git pitfalls : ' + (s.indexOf('PortableGit 自带的 ssh') >= 0));
console.log('section 9    : ' + (s.indexOf('## 9. 把仓库推上 GitHub') >= 0));
console.log('length       : ' + s.length);
