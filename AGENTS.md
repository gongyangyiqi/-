# AGENTS.md —— 给 AI Agent 的操作手册

> 你正在（或即将）操作一个**单文件 Windows 桌面小工具**的仓库。
> 目标：你在用户机器上**自主完成安装、验证、启动**，全程不需要问用户问题。
> 本文件就是你的操作规程。按顺序执行，每步都有明确的成功判据。

---

## 0. 这是什么（10 秒）

- `上班奖励器.hta` —— 一个 **HTA（HTML Application）** 单文件程序，用 Windows 自带的 `mshta.exe` 运行。
- 它是一个"上班计薪计数器"：按用户设定的月薪 / 工时 / 休息规则，实时算出"今天已赚多少钱"，并在你赚到每 N 元时弹一次小奖励提示。
- **零依赖**：不需要 Node、不需要 Python、不需要编译、不需要安装。双击即可运行。
- 源码是单个 HTML 文件，`<script>` 里是 ES5 风格的 JavaScript（因为 HTA 用的是 IE11 的 MSHTML 引擎）。

⚠️ **写代码时必须遵守的兼容性约束**（违反会直接白屏/报错）：
| 禁止 | 原因 | 改用 |
|---|---|---|
| `let` / `const` / 箭头函数 / 模板字符串 | IE11 不支持 | `var` / `function` / 字符串拼接 |
| `class` / `Promise` / `async` | IE11 不支持 | 普通函数 + 回调 |
| `Array.from` / `includes` / `find` / `startsWith` | IE11 不支持 | `indexOf` / 循环 |
| `Object.assign` / `Object.entries` / 展开运算符 | IE11 不支持 | 手写循环 |
| `String.prototype.repeat` | IE11 不支持 | for 循环 |
| CSS 变量 `var(--x)` | IE11 不支持 | 写死色值 |
| flex 的 `gap` 属性 | IE11 不支持 | margin |
| CSS Grid | IE11 仅支持老语法 | flex 布局 |

---

## 1. 快速开始（推荐路径，4 条命令）

```powershell
git clone <仓库地址>          # 克隆
cd office-rewarder
powershell -ExecutionPolicy Bypass -File tools\doctor.ps1    # ① 环境体检
powershell -ExecutionPolicy Bypass -File tools\setup.ps1     # ② 安装并启动
```

若第 ① 步输出 `RESULT: READY`，说明这台机器可以跑；否则按第 4 节的对照表处置。

---

## 2. 环境体检 `tools/doctor.ps1`

```powershell
powershell -ExecutionPolicy Bypass -File tools\doctor.ps1
```

它会做 6 项真实探测（不是猜测）：
1. 是否 Windows、PowerShell 版本
2. `mshta.exe` 是否存在
3. **真的启动一个探针 HTA**（跑 `document.title` / `localStorage` / `ActiveX` 探测），确认 mshta 能真正执行脚本
4. 仓库内 `上班奖励器.hta` 的编码（UTF-8 BOM / 首行 / 可解析）
5. 仓库内 `上班奖励器.hta` 的算法自测（纯 JS，可在任何 Node 上跑）
6. 可选：Node 是否可用（仅用于自测，**不是运行本程序的必需条件**）

输出：
- 人类可读报告写入 `doctor-report.txt`（UTF-8）
- 最后一行固定输出机器可读结论：
  - `RESULT: READY` → 可以直接装
  - `RESULT: NEEDS-FIX` → 看报告里 `FIX:` 开头的行
  - `RESULT: BLOCKED` → 环境不支持（例如 mshta 被策略禁用）

---

## 3. 安装 `tools/setup.ps1`

```powershell
powershell -ExecutionPolicy Bypass -File tools\setup.ps1            # 默认：复制到桌面并启动
powershell -ExecutionPolicy Bypass -File tools\setup.ps1 -NoLaunch  # 只装不启动
powershell -ExecutionPolicy Bypass -File tools\setup.ps1 -Target D:\Tools\Rewarder
```

它做的事：
1. 校验源文件编码与完整性（缺 BOM 会自动补写）
2. 复制到目标目录（默认 `%USERPROFILE%\Desktop`）
3. `Unblock-File` 解除"文件来自另一台计算机"标记
4. 打印 SHA256 校验值
5. 启动该 HTA，并确认窗口真的起来了
6. 报告写入 `setup-log.txt`（UTF-8）

**成功判据**：日志出现 `RESULT: LAUNCHED` 且进程列表里有一个 `mshta.exe`。

---

## 4. 故障对照表（Agent 直接照着处置，不要甩锅给用户）

| 现象 / 报错 | 真实原因 | 处置 |
|---|---|---|
| `error: could not write config file ... Permission denied` | git 在受限令牌（沙箱/低权限）下无法写 `.git/config` | 用正常权限的终端重跑；或 `git -c http.sslBackend=openssl`（仅 HTTPS 凭据问题才需要） |
| `schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS` | Windows 受限令牌拿不到 TLS 客户端凭据 | **加 `-c http.sslBackend=openssl`**（git 自带 OpenSSL），可正常 clone/push |
| `无法加载文件 ... 未对文件进行数字签名` | PowerShell 执行策略限制 | 调用时加 `-ExecutionPolicy Bypass` |
| 双击 .hta 无反应 / 一闪而过 | 被杀软或 WDAP 策略拦截，或 mshta 被禁用 | 跑 `tools/doctor.ps1` 看结论；不要反复重试，改用浏览器版 |
| 弹窗"当前页面的脚本发生错误" | .hta 文件编码被破坏（中文乱码 / 非 UTF-8） | `tools\setup.ps1` 会校验并修复；确保文件以 **UTF-8 with BOM** 保存 |
| 窗口中文全是乱码 | 文件被按 ANSI/GBK 解码 | 同上，编码必须是 UTF-8（带 BOM 最保险） |
| 数字一直不涨 | 当前不在工作时段（上班前/下班后都不涨） | 正常行为，在"设置"里核对上班/下班时间 |
| 数字不涨且设置丢失 | HTA 下 `localStorage` 不可用（IE11 对 .hta 是不透明源） | 程序已自动降级为写本地文件；确认 `%LOCALAPPDATA%\OfficeRewarder\rewarder.json` 存在 |
| "置顶"按钮无效 | 浏览器/受限环境下无法调 PowerShell 的 `Add-Type` | 程序会自动降级为"保持焦点在前"并把按钮标成黄色「置顶(降级)」，**这是预期行为，不是 bug** |
| 杀软报 `Trojan:Script/MSH` | 未签名的 HTA 常见误报 | 告知用户可加白名单；仓库 Release 附 SHA256 可校验 |
| 端口/代理/公司网络拦截 | 环境策略 | 与本仓库无关，别改代码 |

---

## 5. 修改代码时的自检清单

改完 `.hta` 或算法后，**必须**跑：

```powershell
node tools\selftest.js      # 算法断言，退出码非 0 即失败
node tools\build-web.js     # 重新生成浏览器版（改动了 HTA 就要跑）
```

CI（`.github/workflows/ci.yml`）跑的就是这两条，所以**本地跑通 = CI 会绿**。

改 `.hta` 时额外注意：
- 保持 `<meta http-equiv="Content-Type" content="text/html; charset=utf-8">` 不动
- 改完确认文件仍是 **UTF-8 with BOM**
- 别把 `#main` 的 `height: calc(100% - 36px)` 改成 Grid/flex-gap 之类 IE11 不支持的东西
- `tools/build-web.js` 靠**具体字符串**做替换，如果你改了 HTA 里的按钮文案/结构，记得同步更新 `build-web.js` 的匹配规则，否则派生版会悄悄失效（CI 的 diff 检查会报错）

---

## 6. 仓库结构

```
上班奖励器.hta        主程序（唯一交付物，UTF-8 BOM）
install.cmd           双击入口 → 调 setup.ps1
tools/
  doctor.ps1          环境体检（mshta 能否真跑、编码、算法）
  setup.ps1           安装 + 解除阻止 + 启动 + 日志
  selftest.js         算法单元测试（纯 Node，无需依赖）
  build-web.js        从 HTA 派生浏览器在线版
  verify-encoding.ps1 单独校验编码
  make-svg.js         生成界面示意图 docs/screenshot.svg（无浏览器依赖）
web/index.html        浏览器在线预览版（由 build-web.js 生成，勿手改）
docs/使用说明.md      完整参数说明与算法推导
docs/screenshot.svg   界面示意图（由 tools/make-svg.js 生成）
AGENTS.md             本文件
README.md             面向人的说明
CHANGELOG.md          更新日志
LICENSE               MIT
```


---

## 7. 绝对不要做的事

1. **不要**用 `npm install` / `pip install` —— 本项目零依赖，装依赖只会失败
2. **不要**把 HTA 改写成需要现代浏览器 JS 的形式（`let`、箭头函数、模板字符串）
3. **不要**把 `.hta` 保存成 ANSI/GBK 或不带 BOM
4. **不要**手改 `web/index.html`（它是生成物，下次 `build-web.js` 会覆盖）
5. **不要**在没有 `doctor.ps1` 结论的情况下断言"这台机器能跑"

---

## 8. 本项目开发过程中实测踩到的坑（都已修，勿重蹈）

这几条都是在这个仓库的真实开发里踩出来的，改代码前请先看一眼：

| 坑 | 现象 | 正确做法 |
|---|---|---|
| **Windows 路径注入 JS 字符串** | 探针脚本静默不执行、文件写不出来 | JS 字符串里 `\U` `\H` `\D` 会被当转义序列，路径直接损坏。注入前把 `\` 换成 `/`（Windows 全部 API 都接受正斜杠） |
| **HTA 里 `window.close()` 会当场销毁进程** | 写完文件立刻 close → 文件没落盘 | 写文件后用 `setTimeout(function(){window.close();},600)` 延迟关闭 |
| **解析阶段执行脚本不可靠** | `<body>` 里的同步脚本在文档未就绪时行为异常 | 探针类脚本统一放进 `setTimeout(...,400)` |
| **HTA 下 localStorage 不可用** | `localStorage.setItem` 抛错 | IE11 对 .hta 是不透明源。程序已降级到本地文件，**这是预期行为**，不要当成 bug 去"修" |
| **`Get-Process mshta \| MainWindowTitle` 为空** | 拿不到 HTA 窗口标题 | HTA 的可见窗口类名是 `HTML Application Host Window Class`，必须用 `EnumWindows` 按类名 + 标题 token 匹配 |
| **命令行内嵌双引号会被截断** | `powershell -Command "...'` 里的引号被 Windows 参数解析吃掉 | 脚本整体用 Base64(UTF-16) 编码后走 `-EncodedCommand`，全链路纯 ASCII |
| **受限令牌拿不到 TLS 凭据** | `schannel: SEC_E_NO_CREDENTIALS` | git 加 `-c http.sslBackend=openssl` |
| **`%TEMP%` 在受限环境可能不可写** | 探针目录创建失败 → 误判"mshta 不能跑" | 工具脚本优先用仓库内目录（如 `.doctor-tmp`），失败再回退 `%TEMP%` |

| **受限令牌下 git 写不了 .git/config.lock** | could not lock config file ... Permission denied / unable to unlink config.lock: Invalid argument | 沙箱里 git 的锁文件机制不可用。改用 `git -c <key>=<value>` 临时配置，或用脚本直接改 .git/config 文本；仓库数据目录放在可写位置（会话临时目录通常可写） |
| **PortableGit 自带的 ssh 是 msys 脚本** | NtCreateDirectoryObject ... 0xC0000022 直接崩 | 受限环境下 git 走 SSH 不可用。改用 **HTTPS + PAT**：`git -c http.sslBackend=openssl push` |
| **schannel 拿不到 TLS 凭据** | SEC_E_NO_CREDENTIALS (0x8009030e) | git 加 `-c http.sslBackend=openssl`（git 自带 OpenSSL） |
| **~/.ssh/known_hosts 不可读** | hostkeys_foreach failed ... Permission denied | 加 `-o UserKnownHostsFile=<可写路径> -o StrictHostKeyChecking=accept-new` |
| **仓库目录含中文 + git 在 D 盘** | git 的 lock 文件在部分卷上行为异常 | 把 gitdir 放到 C 盘稳定目录，工作区用 .git 指针文件（内容 `gitdir: C:/...`）指过去；中文 worktree 路径在 config 里必须以 UTF-8 无 BOM 写入 |
| **Windows 版 git 不读系统代理** | `Failed to connect to github.com port 443 after 21115 ms`（明明浏览器能上 GitHub） | git 只认 `http_proxy`/`https_proxy` 环境变量，**不读 Windows 的 Internet Settings**。查真实端口：`Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' | Select ProxyServer`，然后 `git -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push` |
| **schannel 后端被拦截** | `Recv failure: Connection was reset` | 换 OpenSSL 后端：`-c http.sslBackend=openssl`（git 自带 OpenSSL，不依赖 Windows TLS 栈，杀软/TLS 拦截不再掐断连接） |
| **PortableGit 的 msys 组件在受限环境崩溃** | `NtCreateDirectoryObject ... 0xC0000022` | git 走 HTTPS/SSH 时若拉起 msys 的 sh.exe 就会崩。规避：`-c credential.helper=`（不用 shell 型 helper），或在普通终端而非受限沙箱里执行 |

---

## 9. 把仓库推上 GitHub（可执行步骤）

仓库已配好 origin。两种认证方式，**HTTPS + PAT 在受限环境/CI 里都能用**，SSH 只在普通终端里方便。

**方式 A：HTTPS + Personal Access Token（推荐）**

1. 用户在 GitHub 生成 PAT：Settings → Developer settings → Personal access tokens → 勾选 `repo` → 生成
2. 推送：

```powershell
cd <repo>
git -c http.sslBackend=openssl remote set-url origin https://github.com/gongyangyiqi/-.git
git -c http.sslBackend=openssl push -u origin main
git -c http.sslBackend=openssl tag v1.2.0
git -c http.sslBackend=openssl push origin v1.2.0
```

PAT 不要写进仓库任何文件；用 `git credential` 或临时环境变量传入。

**方式 B：SSH（用户自己的终端里最省事）**

1. 把本机公钥（`~/.ssh/id_ed25519.pub`）加到 GitHub：Settings → SSH and GPG keys → New SSH key
2. 

```powershell
cd <repo>
git push -u origin main
git tag v1.2.0
git push origin v1.2.0
```

**推完之后**

- 打 tag `v1.2.0` → `.github/workflows/ci.yml` 的 release job 会自动把 `上班奖励器.hta` 与 `SHA256SUMS.txt` 挂到 Release
- 想开在线预览：仓库 Settings → Pages → Source 选 `main` 分支的 `/web` 目录
- 加 topics 方便被搜到：`hta` `windows` `productivity` `tool` `chinese`
