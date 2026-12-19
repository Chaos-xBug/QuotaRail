<p align="center"><img src="https://raw.githubusercontent.com/Chaos-xBug/QuotaRail/main/assets/icon.png" width="112" height="112" alt="QuotaRail"></p>

# QuotaRail

**简体中文** · [English](https://github.com/Chaos-xBug/QuotaRail/blob/main/README.en.md)

在 VS Code 状态栏查看 [EasyCLIProxyAPI（ECPA）](https://github.com/router-for-me/EasyCLIProxyAPI) 管理的订阅账号还剩多少额度。无需打开 ECPA 主窗口。适用于本机运行的 ECPA，基于 [CLIProxyAPI（CPA）](https://github.com/router-for-me/CLIProxyAPI) 管理接口。独立社区项目，采用 [Apache License 2.0](https://github.com/Chaos-xBug/QuotaRail/blob/main/LICENSE)。

**维护计划**　我们会持续维护 QuotaRail，直到 ECPA 或 CPA 提供同样便捷的额度查看方式。届时会在仓库说明后续维护安排。

## 使用效果

状态栏示例　`Codex  ① 5h 82% · 7d 44%  ·  可用 2/2`

悬停查看所有未过滤账号。以下为示例数据，时间按本机时区显示。

| 账号 | 5h 剩余 | 重置时间 | 7d 剩余 | 重置时间 | 更新 |
|:---|---:|:---:|---:|:---:|:---:|
| ① 工作 | **82%** | 12/20 04:16 | **44%** | 12/24 15:01 | 23:46 |
| ② 备用 | **100%** | 12/20 04:46 | **30%** | 12/23 14:15 | 23:46 |

- 每个服务默认显示最近调用的一个账号。两项读数来自同一账号。按近期请求时段和刷新间调用次数变化估算，无法区分时按编号排序，禁用账号排后。
- 点击状态栏选择「设置显示账号数量」或「选择状态栏账号」。手选优先，清空勾选恢复自动。序号对应悬停表格，账号列表变化时可能改变。
- 「可用 2/2」表示本轮无错误且所有已返回窗口均有剩余的账号数 / 未过滤账号总数。未返回的窗口无法判断。多个模型组按窗口取最低剩余，悬停可分组查看。
- 剩余低于 20% 显示警告图标，低于 10% 显示危险图标。百分比向下取整，不足 1% 的正值显示为 `<1%`。窗口太窄时 VS Code 可能隐藏状态栏项。

## 安装与配置

1. 准备 VS Code 1.100 或更高版本和本机 ECPA。已在 Windows 11、VS Code 1.151.1 上使用。无需单独安装 Node.js。
2. 在 VS Code 按 `Ctrl+Shift+X`，搜索 `@id:icvuln.quotarail`，确认发布者为 `icvuln`，点击「安装」。也可以直接打开 [QuotaRail 商店页面](https://marketplace.visualstudio.com/items?itemName=icvuln.quotarail) 点击 **Install**。
3. 在 ECPA 搜索 **内核管理密钥** 并复制。首页「连接到 CPA」里的「访问密钥」用于模型调用，无法通过管理接口认证。
4. 点击右下角「内核管理密钥未配置」，或执行 `QuotaRail: 设置或更新内核管理密钥`，在密码框粘贴。请勿把密钥写进设置或发到 Issue。

**其他安装方式**　命令行可运行 `code --install-extension icvuln.quotarail`。如需离线安装，请从 [GitHub Releases](https://github.com/Chaos-xBug/QuotaRail/releases/latest) 下载 `.vsix` 文件，在扩展视图的「…」菜单中选择「从 VSIX 安装」。

点击状态栏可立即刷新、查看全部账号明细、显示或隐藏 ECPA 备注、选择账号、设置数量、管理密钥和打开设置。也可在命令面板搜索 `QuotaRail`。清除密钥请使用「清除内核管理密钥」。

**从本地试用版迁移**　公开版扩展 ID 为 `icvuln.quotarail`。使用过 `quotarail-local.quotarail` 的用户请先禁用旧版以免重复查询，并在新版重新输入内核管理密钥。

## 兼容性与排查

| 服务 | 验证情况 |
|---|---|
| Codex | 已在本机 ECPA 验证多账号 5 小时、7 天主额度 |
| Claude | 实验性通用双窗口解析，仅用公开样本离线测试 |
| Antigravity | 实验性分组解析，需账号列表提供项目 ID，未本机联调 |
| Gemini CLI 等 | 显示不支持 |

未验证所有 CPA 版本或独立部署。不统计额外付费额度、重置信用或所有专项限额。参考 [ECPA 额度实现](https://github.com/router-for-me/EasyCLIProxyAPI/blob/main/src/services/quotaService.ts) 和 [管理接口](https://help.router-for.me/cn/management/api)。

- 管理接口 401 请核对内核管理密钥。上游 401 请检查对应账号的授权。429 请等待退避。
- `?` 表示缺少窗口，`!` 表示异常，`stale` 表示显示上次成功数据。悬停查看原因和最近成功时间。
- 启动时刷新，默认每轮结束后等 5 分钟。网络或上游失败会让整轮间隔翻倍，最长一小时。手动刷新可提前重试。每个 VS Code 窗口独立串行查询，单次超时 12 秒。

## 设置

在 VS Code 设置搜索 `quotaRail`。以下各项均使用 `quotaRail.` 前缀。

| 设置 | 默认值 | 用途 |
|---|---|---|
| baseUrl | `http://127.0.0.1:8317` | 本机 HTTP 根地址，仅允许 127.0.0.1 或 localhost |
| refreshSeconds | 300 | 刷新间隔，60 至 3600 秒 |
| warning / danger | 20 / 10 | 警告与危险阈值，单位为百分比 |
| accountCount | 1 | 每个服务自动显示的账号数，0 显示全部 |
| displayAccounts | [] | 手选显示，仍查询其他未过滤账号 |
| privacy | true | 隐藏邮箱和文件名 |
| showNotes | false | 独立控制 ECPA 备注，截图前请检查备注内容 |
| hiddenProviders | [] | 排除服务的小写 ID，如 codex |
| hiddenAccounts | [] | 排除账号编号 |
| pinnedAccounts | [] | 非空时仅查询指定编号，排除优先 |

账号编号请从「全部账号明细」读取，填写时省略 #。编号由账号索引等信息计算，索引变化后可能改变。

## 隐私与开发

管理密钥权限较高，请先确认本机端口由可信服务监听。密钥仅存于 VS Code SecretStorage。扩展只访问本机 `GET /v0/management/auth-files` 和 `POST /v0/management/api-call`，由 ECPA 代理固定的只读额度查询。没有模型请求、额度重置、凭据下载、遥测或原始响应日志。ECPA 可能自行刷新 OAuth。额度仅缓存在内存中。

在 Windows 项目根目录运行以下命令，使用 VS Code 内置运行时与 TypeScript 编译、离线测试并打包。需要 PATH 中的 `code.cmd`。VS Code 内部目录变化可能需要调整脚本。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File build.ps1
```

欢迎[反馈问题](https://github.com/Chaos-xBug/QuotaRail/issues)。请附版本和脱敏后的错误提示，避免上传账号列表、邮箱、密钥或原始响应。