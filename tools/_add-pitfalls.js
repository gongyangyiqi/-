// 补充 AGENTS.md：本次实测到的 git / 网络相关坑
const fs = require('fs');
const p = 'D:\\Huorong\\DSH创造模式\\office-rewarder\\AGENTS.md';
let s = fs.readFileSync(p, 'utf8');

const anchor = '| **`%TEMP%` 在受限环境可能不可写** | 探针目录创建失败 → 误判"mshta 不能跑" | 工具脚本优先用仓库内目录（如 `.doctor-tmp`），失败再回退 `%TEMP%` |';
if (s.indexOf(anchor) < 0) { console.error('锚点未找到'); process.exit(1); }

const extra = anchor + `
| **受限令牌下 git 写不了 `.git/config.lock`** | \`could not lock config file ... Permission denied\` / \`unable to unlink config.lock: Invalid argument\` | 沙箱/受限环境里 git 的锁文件机制不可用。改用 \`git -c <key>=<value>\` 临时配置，或用脚本直接改 \`.git/config\` 文本；仓库数据目录放在可写位置（C 盘会话目录通常可写） |
| **PortableGit 自带的 ssh 是 msys 脚本** | \`NtCreateDirectoryObject ... 0xC0000022\` 直接崩 | 受限环境下 git 走 SSH 不可用。改用 **HTTPS + PAT**：\`git -c http.sslBackend=openssl push\` |
| **schannel 拿不到 TLS 凭据** | \`SEC_E_NO_CREDENTIALS (0x8009030e)\` | git 加 \`-c http.sslBackend=openssl\`（git 自带 OpenSSL） |
| **\`~/.ssh/known_hosts\` 不可读** | \`hostkeys_foreach failed ... Permission denied\` | 加 \`-o UserKnownHostsFile=<可写路径> -o StrictHostKeyChecking=accept-new\` |
| **仓库目录含中文且 git 在 D 盘** | git 的 lock 文件在部分卷上行为异常 | 把 \`gitdir\` 放到 C 盘稳定目录，工作区用 \`.git\` 指针文件（\`gitdir: C:/...\`）指过去；中文 worktree 路径在 config 里必须以 **UTF-8 无 BOM** 写入 |`;

s = s.replace(anchor, extra);

// 追加一节：如何把仓库推上 GitHub（给 agent 的可执行步骤）
if (s.indexOf('## 9. 把仓库推上 GitHub') < 0) {
  s = s.replace(/\s*$/, `

---

## 9. 把仓库推上 GitHub（可执行步骤）

仓库里已经配好了 \`origin\`。两种认证方式：

**方式 A：HTTPS + Personal Access Token（推荐，沙箱/CI 里都能用）**

1. 用户在 GitHub 生成 PAT：Settings → Developer settings → Personal access tokens → 勾选 \`repo\` → 生成
2. 推：
   \`\`\`powershell
   cd <repo>
   git -c http.sslBackend=openssl remote set-url origin https://github.com/Yi-qi/office-rewarder.git
   git -c http.sslBackend=openssl push -u origin main
   git -c http.sslBackend=openssl tag v1.2.0
   git -c http.sslBackend=openssl push origin v1.2.0
   \`\`\`
   （PAT 不要写进仓库任何文件；用 \`git credential\` 或临时环境变量）

**方式 B：SSH（用户自己的终端里最省事）**

1. 把本机公钥（\`~/.ssh/id_ed25519.pub\`）加到 GitHub：Settings → SSH and GPG keys → New SSH key
2. \`\`\`powershell
   cd <repo>
   git push -u origin main
   git tag v1.2.0
   git push origin v1.2.0
   \`\`\`

**推完之后**（CI 会自动建 Release）
- 打 tag \`v1.2.0\` → \`.github/workflows/ci.yml\` 的 release job 会把 \`上班奖励器.hta\` 和 \`SHA256SUMS.txt\` 挂到 Release
- 想开在线预览：仓库 Settings → Pages → Source 选 \`main\` 分支 \`/web\` 目录
- 给仓库加 topics 方便被搜到：\`hta\` \`windows\` \`productivity\` \`tool\` \`chinese\`
`);
}

fs.writeFileSync(p, s, 'utf8');
console.log('AGENTS.md updated');
console.log('git pitfalls : ' + (s.indexOf('could not lock config file') >= 0));
console.log('section 9    : ' + (s.indexOf('## 9. 把仓库推上 GitHub') >= 0));
