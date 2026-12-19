# 发布 QuotaRail

当前发布者为 `icvuln`，完整扩展 ID 为 `icvuln.quotarail`。

## 首次发布

1. 用自己的微软账号登录 [Visual Studio Marketplace 发布者管理页](https://marketplace.visualstudio.com/manage)，选择 **Create publisher**。ID 是公开、唯一且创建后无法修改的发布者标识。Name 是商店显示名称。一个发布者可以管理多个扩展。
2. 核对 `package.json` 的 `publisher` 与注册 ID 完全一致。扩展完整 ID 为 `publisher.name`。更换发布者将形成不同扩展，旧版用户需重新配置内核管理密钥。请停用旧扩展，避免重复轮询。
3. 在 Windows 仓库根目录运行以下命令构建并测试。确认版本号、许可证、README、仓库地址和 VSIX 内的文件。不要上传测试账号、日志或开发目录。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File build.ps1
```

4. 商店推荐用官方 [vsce](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) 生成上传包。如果已有 Node.js 和 npm，可在上一步编译成功后运行以下命令。首次使用 npx 会下载官方工具。运行扩展本身不需要单独安装 Node.js。

```powershell
npx.cmd @vscode/vsce ls --no-dependencies
npx.cmd @vscode/vsce package --no-dependencies --out QuotaRail-marketplace.vsix
```

5. 在发布者管理页选择对应发布者，点击 **New extension → Visual Studio Code**，上传该 VSIX。确认名称、版本、发布者和介绍后提交。网页上传无需将 PAT 写入项目或提供给他人。等待验证完成，打开商店详情页核对中英文链接，从干净的 VS Code 配置安装并测试。
6. 在 [GitHub Releases](https://github.com/Chaos-xBug/QuotaRail/releases) 发布与源码版本一致的标签和 VSIX。版本变化后请同步发布说明。

## 后续更新

保持 `publisher` 和 `name` 不变，递增 `version`，重新编译和测试。在同一发布者下找到 QuotaRail，通过扩展菜单的 **Update** 上传新包。遇到验证错误时先看管理页给出的具体原因。

[微软官方发布说明](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)
