# 上班奖励器 · Office Rewarder

> 一个 **单文件、零依赖** 的 Windows 桌面小工具（HTA）。
> 按你设定的月薪和工时，实时算出"今天已经赚多少钱"，每赚到一份奖励就弹一次小提示。
> 上班也没那么难熬——至少数字在涨。

![screenshot](docs/screenshot.svg)

## 下载

- **[Releases 页面](https://github.com/gongyangyiqi/-/releases/latest)** → 下载 `office-rewarder.hta`（就是《上班奖励器》本体，单文件）
- 或直接 clone 整个仓库（下面的"让 AI Agent 来装"就是这条路）

> 校验完整性：
> ```powershell
> certutil -hashfile office-rewarder.hta SHA256   # 与 Release 里的 SHA256SUMS.txt 对比
> ```

---

## 特点

| | |
|---|---|
| **单文件** | 全部代码在一个 `上班奖励器.hta` 里，双击即用 |
| **零依赖** | 不需要 Node / Python / 编译 / 安装包，Windows 自带 `mshta` 就能跑 |
| **实时** | 每 60 毫秒刷新一次，精确到分 |
| **可定制** | 月薪、计薪天数、上下班时间、午休/晚休是否计薪、奖励名称与金额，全部可改 |
| **不丢数据** | 设置与今日进度自动持久化，关掉重开还在 |
| **置顶 / 迷你** | 可钉在最上层，也可缩成只剩一个数字的小挂件 |
| **不联网** | 全程本地运算，**不发送任何数据**；只有"置顶"功能会调用系统自带的 PowerShell（仅本地调用，可查证） |

---

## 快速开始

### 方式一：让 AI Agent 来装（推荐）

把仓库地址交给你的 Agent（Claude Code / Cursor / Codex / DSH 等），它读一遍 [`AGENTS.md`](AGENTS.md) 就能自己完成体检、安装和验证：

```powershell
git clone https://github.com/gongyangyiqi/-.git
cd office-rewarder
powershell -ExecutionPolicy Bypass -File tools\doctor.ps1   # 环境体检
powershell -ExecutionPolicy Bypass -File tools\setup.ps1    # 安装并启动
```

`doctor.ps1` 会**真的启动一个探针 HTA** 来确认这台机器能不能跑，然后给出 `RESULT: READY` / `NEEDS-FIX` / `BLOCKED` 三种明确结论，不会让你猜。

### 方式二：手动

1. 下载 `上班奖励器.hta`（或直接用仓库里那份）
2. 双击运行
3. 点右上角 **「设置」** 填参数 → **「保存并应用」**

如果 Windows 提示"文件来自另一台计算机"阻止运行：
```powershell
Unblock-File -LiteralPath .\上班奖励器.hta
```
或直接运行仓库里的 `install.cmd`（会自动做这一步）。

---

## 设置说明

| 项目 | 说明 |
|---|---|
| 月薪（元） | 你的月总工资 |
| 月计薪天数 | 21.75 / 20 / 22 等 |
| 上班时间 / 下班时间 | **只在工作时段内涨钱** |
| 午间休息 + 「午间休息不计薪」 | 勾上后，这段休息时间**不涨钱** |
| 晚间休息 + 「晚间休息不计薪」 | 默认不勾；只有当你的下班时间晚于这段休息的结束时间时才有意义 |
| 奖励名称 / 奖励金额 | 每赚到 N 元就弹一次 `✓ 奖励名 · 已解锁` |

**算法**

```
每秒收益 = 月薪 ÷ 月计薪天数 ÷ 每日计薪秒数
每日计薪秒数 = (下班 - 上班) - 不计薪的休息时长
```

例：月薪 12000、21.75 天、09:00–18:00、午休 1 小时不计薪
→ 每日计薪 8 小时 = 28800 秒 → `12000 ÷ 21.75 ÷ 28800 ≈ ¥0.0192/秒`（约每分钟 1.15 元）
→ 一天满额 `12000 ÷ 21.75 = ¥551.72`

完整说明见 [`docs/使用说明.md`](docs/使用说明.md)。

---

## 界面说明

```
>_ 奖励器                     [置顶] [收起] [设置]

              今日已赚
              ¥123.45                 ← 超大数字，每 60ms 刷新
           每秒 +¥0.0192
           ▓▓▓▓▓▓▓░░░░░░░            ← 当日工作进度

   正在积蓄快乐            距离下班 03:21:45
   今日收入相当于 4 份一杯咖啡，记得善待自己。
```

- **置顶**：窗口压在所有窗口之上。开启后标题栏会出现一段随机码（如 `[R7MLN]`），那是用来定位窗口的，属于正常现象。若系统策略禁止调用 PowerShell，程序会自动降级为"保持焦点在前"，并把按钮标成黄色「置顶(降级)」——**它不会假装成功**。
- **收起 / 展开**：迷你模式，只保留金额数字，238×92。
- **设置**：参数面板，`Esc` 关闭。底部实时显示按当前参数算出的"每日计薪时长 / 每秒收益 / 一天满额"。

---

## 数据存放

| 后端 | 路径 |
|---|---|
| 首选 | `localStorage`（部分环境下不可用） |
| 自动降级 | `%LOCALAPPDATA%\OfficeRewarder\rewarder.json` |

> **为什么要有文件降级？** HTA 用的是 IE11 的 MSHTML 引擎，它把 `.hta` 当作不透明源，`localStorage` 会直接抛错。只用 localStorage 的实现会在"关掉重开后设置全丢"。本程序会自动探测并选一个能用的后端，设置面板底部会显示当前用的是哪个。

---

## 常见问题

**Q：双击没反应 / 一闪而过？**
A：跑 `tools\doctor.ps1`。多半是杀软拦截或 mshta 被系统策略禁用。这种情况下可以用 [`web/index.html`](web/index.html) 浏览器版先体验。

**Q：杀毒软件报 `Trojan:Script/MSH`？**
A：未签名的 HTA 是常见误报。本程序不联网、不写注册表启动项、只往 `%LOCALAPPDATA%` 写一个自己的配置 json。Release 里附了 SHA256 可自行校验；也欢迎加白名单。

**Q：数字不涨？**
A：当前不在工作时段。上班前和下班后都不涨（下班后显示"今天辛苦啦，去休息吧"），这是设计如此。

**Q：中文乱码？**
A：`.hta` 必须是 **UTF-8 带 BOM** 保存。`tools\setup.ps1` 会自动检测并补写 BOM，`tools\verify-encoding.ps1` 可单独校验。

**Q：Windows 11 24H2+ 双击报错？**
A：部分系统版本默认收紧了 MSHTML/ActiveX。跑 `doctor.ps1` 看结论；若被禁用，浏览器版功能除置顶外完全一致。

---

## 开发

```powershell
node tools\selftest.js      # 算法断言（37 项）
node tools\build-web.js     # 由 .hta 派生浏览器版（勿手改 web/index.html）
powershell -File tools\verify-encoding.ps1
```

CI（[`.github/workflows/ci.yml`](.github/workflows/ci.yml)）会在每次 push 跑上述检查，并在 **Windows runner 上真实启动一次 mshta 探针**，确保发布物没坏。

### 兼容性红线

HTA 跑在 IE11 的 MSHTML 上，代码必须 **ES5**：`let`/`const`/箭头函数/模板字符串/`class`/`Promise`/`Array.from`/`includes`/`String.repeat` 全部不可用；CSS 不能用变量、`gap`、Grid。详见 [`AGENTS.md`](AGENTS.md) 第 0 节。

---

## 许可证

[MIT](LICENSE) © 2026 yi qi
