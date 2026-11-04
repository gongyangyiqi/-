# 更新日志

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.2.1] - 2026-11-04

### 修复
- CI 发布 Release 时改用 ASCII 资产名 `office-rewarder.hta`（原中文名会被 release action 吞成 `default.hta`）
- README 补充明确的下载入口与 SHA256 校验方法

---

## [1.2.0] - 2026-11-04

首个公开版本。

### 新增
- 单文件 Windows HTA 程序 `上班奖励器.hta`，零依赖、双击即用
- 实时计薪：每 60ms 刷新「今日已赚」，精确到分；显示「每秒 +¥X.XXXX」
- 当日工作进度条 + 「距离下班 HH:MM:SS」倒计时
- 里程碑奖励：每赚到设定金额解锁一次，弹出「✓ 奖励名 · 已解锁」
- 完整可定制参数：月薪、月计薪天数、上下班时间、午间/晚间休息及其"不计薪"开关、奖励名称与奖励金额
- 窗口置顶（调用系统 PowerShell 的 `SetWindowPos`），失败时自动降级并如实提示
- 迷你模式（仅保留金额）、拖拽移动窗口
- 设置与今日进度持久化：`localStorage` 不可用时自动降级为 `%LOCALAPPDATA%\OfficeRewarder\rewarder.json`
- 浏览器在线预览版 `web/index.html`（由 `tools/build-web.js` 从 HTA 派生）

### 工具
- `tools/doctor.ps1` 环境体检：真实启动探针 HTA，输出 `READY` / `NEEDS-FIX` / `BLOCKED`
- `tools/setup.ps1` 安装：校验编码、复制到桌面、解除阻止、计算 SHA256、启动
- `tools/selftest.js` 算法与 ES5 兼容性自检
- `tools/build-web.js` 派生浏览器版
- `tools/verify-encoding.ps1` 编码校验
- `install.cmd` 双击安装入口
- CI：Linux 跑自检与生成物一致性检查，Windows runner 真实启动 mshta 探针

### 兼容性说明
- HTA 运行在 IE11 的 MSHTML 引擎上，全部代码为 ES5；不使用 CSS 变量 / flex `gap` / Grid
- `.hta` 以 **UTF-8 with BOM** 保存，避免 Windows 下中文乱码
