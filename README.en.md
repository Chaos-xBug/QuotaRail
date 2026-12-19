<p align="center"><img src="https://raw.githubusercontent.com/Chaos-xBug/QuotaRail/main/assets/icon.png" width="112" height="112" alt="QuotaRail"></p>

# QuotaRail

[简体中文](https://github.com/Chaos-xBug/QuotaRail/blob/main/README.md) · **English**

See the remaining subscription quota for accounts managed by [EasyCLIProxyAPI (ECPA)](https://github.com/router-for-me/EasyCLIProxyAPI) in the VS Code status bar. QuotaRail connects to the local [CLIProxyAPI (CPA)](https://github.com/router-for-me/CLIProxyAPI) management API. This independent community extension is [licensed under Apache 2.0](https://github.com/Chaos-xBug/QuotaRail/blob/main/LICENSE). The extension UI is currently in Chinese.

**Maintenance** — We plan to maintain QuotaRail until ECPA or CPA offers an equally convenient way to check quota. We will announce any change in maintenance plans here.

## What you see

Example status bar　`Codex  ① 5h 82% · 7d 44%  ·  可用 2/2`

Hover for all included accounts. These sample reset times use the local time zone.

| Account | 5h left | Resets | 7d left | Resets | Updated |
|:---|---:|:---:|---:|:---:|:---:|
| ① Work | **82%** | 12/20 04:16 | **44%** | 12/24 15:01 | 23:46 |
| ② Backup | **100%** | 12/20 04:46 | **30%** | 12/23 14:15 | 23:46 |

- Both windows belong to one account. By default each provider shows its most recently used account, estimated from request intervals and changes in request counts. Ties fall back to account ID. Disabled accounts sort last.
- Click the status bar to set the count (设置显示账号数量) or pick specific accounts (选择状态栏账号). Manual selection takes priority for that provider. Clear the selection to restore automatic display. Circled numbers refer to the current table order.
- 可用 2/2 counts accounts with a successful refresh and positive remaining quota in every returned window, out of all included accounts. Missing windows are unknown. For multiple model groups, each window shows the minimum within that account. Hover for individual groups.
- Warning and danger icons appear below 20% and 10%. Percentages round down, with positive values below 1% shown as `<1%`. VS Code may hide items in narrow windows.

## Install and connect

1. Start local ECPA and VS Code 1.100 or newer. Tested on Windows 11 with VS Code 1.151.1. No separate Node.js installation is required.
2. Press `Ctrl+Shift+X` in VS Code, search for `@id:icvuln.quotarail`, check that the publisher is `icvuln`, and select **Install**. You can also install from the [QuotaRail Marketplace page](https://marketplace.visualstudio.com/items?itemName=icvuln.quotarail).
3. In ECPA, find and copy the **Core Management Key** (内核管理密钥). The access key on the home page is for model calls and will fail management authentication.
4. Run `QuotaRail: 设置或更新内核管理密钥` and paste the key into the password prompt. Keep it out of settings and issue reports.

**Other installation options**　Run `code --install-extension icvuln.quotarail` in a terminal. For offline installation, download the `.vsix` file from [GitHub Releases](https://github.com/Chaos-xBug/QuotaRail/releases/latest), then choose **Extensions → … → Install from VSIX**.

Click the status bar to refresh, inspect accounts, toggle ECPA notes, select accounts, change the count, manage the key or open settings. Search for `QuotaRail` in the Command Palette. Use 清除内核管理密钥 to remove the key.

**Migrating from the local preview** — The public extension ID is `icvuln.quotarail`. Disable `quotarail-local.quotarail` to avoid duplicate polling and enter the Core Management Key again in the new extension.

## Compatibility and troubleshooting

| Provider | Verification |
|---|---|
| Codex | Multiple accounts and primary 5h and 7d windows verified locally with ECPA |
| Claude | Experimental general windows, tested offline with public samples |
| Antigravity | Experimental model groups, requires a project ID in the account list, no local integration test |
| Gemini CLI and others | Shown as unsupported |

Standalone CPA and other versions may differ. Extra spend, reset credits and specialized limits are outside the current scope. See the [ECPA quota implementation](https://github.com/router-for-me/EasyCLIProxyAPI/blob/main/src/services/quotaService.ts) and [management API](https://help.router-for.me/management/api).

- For management HTTP 401, check the Core Management Key. For upstream 401, check the account authorization. Allow time for backoff after 429.
- `?` indicates a missing window, `!` an error and `stale` the last successful reading. Hover for details.
- Each VS Code window starts a refresh on activation and waits five minutes after each cycle by default. Network or upstream failures double the interval for the whole cycle, capped at one hour. Manual refresh can retry sooner. Requests run serially with a 12-second timeout each.

## Settings

Search for `quotaRail` in VS Code settings. Each name below has the prefix `quotaRail.`.

| Setting | Default | Purpose |
|---|---|---|
| baseUrl | `http://127.0.0.1:8317` | Local HTTP root, limited to 127.0.0.1 or localhost |
| refreshSeconds | 300 | 60 to 3600 seconds |
| warning / danger | 20 / 10 | Remaining percentage thresholds |
| accountCount | 1 | Automatic count per provider, 0 shows all |
| displayAccounts | [] | Manual selection, other included accounts are still queried |
| privacy | true | Hide email addresses and filenames |
| showNotes | false | Independent ECPA note visibility, check before screenshots |
| hiddenProviders | [] | Exclude lowercase provider IDs such as codex |
| hiddenAccounts | [] | Exclude account IDs |
| pinnedAccounts | [] | Query only these IDs when set, exclusions take precedence |

Find full IDs under 全部账号明细 and omit the # prefix. IDs can change when account indices change.

## Privacy and development

The management key grants broad privileges. Verify that a trusted service owns the local port. The key is stored only in VS Code SecretStorage. The extension calls local `GET /v0/management/auth-files` and `POST /v0/management/api-call` for fixed read-only quota queries through ECPA. It sends no model requests, resets, credential downloads, telemetry or raw response logs. ECPA may refresh OAuth credentials. Quota data stays in memory.

From the project root on Windows, compile, run offline tests and package using the runtime and TypeScript bundled with VS Code. The script requires `code.cmd` on PATH and may need adjustment if VS Code changes its internal layout.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File build.ps1
```

[Report issues](https://github.com/Chaos-xBug/QuotaRail/issues) with version details and sanitized error messages. Omit account lists, email addresses, keys and raw responses.