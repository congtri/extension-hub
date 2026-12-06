# Extension Hub

Extension Hub is a VS Code extension that lets you manage **every extension installed on your machine** from a single tab.

## Features

- A dedicated Activity Bar icon that opens the **Extension Hub** tab in the editor area.
- Lists all installed extensions, including currently disabled ones (read from `extensions.json`) and VS Code built-ins. Use the `Hide built-in` toggle to hide built-ins from the list.
- Search, filter by status (enabled / disabled / update available / flagged), hide built-ins, and sort.
- Detailed view: description, commands, languages, dependencies, extension pack, install date, publisher.
- **Update** one or all extensions; query the Marketplace for newer versions (cached for 6 hours). Stable installations are only compared with stable releases, and pre-release installations with the pre-release channel.
- **Pre-release toggle**: hide updates that point to pre-release builds while keeping the extensions visible in the list.
- **Uninstall** one or many extensions, with a confirmation dialog.
- **Security check**: flags extensions that Microsoft reports as malicious or deprecates (uses the same control manifest VS Code uses to block installs), with a warning banner on the dashboard when malicious extensions are installed.
- **Enable / Disable**: reveals the exact extension in the built-in Extensions view (see Limitations).
- Quick links to the Marketplace, repository and extension settings.
- Export the extension list as JSON.

## Important limitation: enabling and disabling extensions

VS Code has **no public API** to enable or disable an individual extension. The internal `extensions.disableGlobally` / `extensions.enableGlobally` commands are not registered globally, so they cannot be invoked directly.

Therefore the **Disable / Enable** button in Extension Hub opens the Extensions view filtered to the right extension; you confirm with one more click and VS Code performs the change. This is safe and works on every version.

Writing directly to `state.vscdb` is not supported: Microsoft does not support it, it easily corrupts state, and it requires a full restart of VS Code.

## Security check

Extension Hub compares installed extensions against Microsoft's extension control manifest at `https://main.vscode-cdn.net/extensions/marketplace.json`. This is the same list VS Code uses to block known-malicious extensions during installation.

- Extensions on the `malicious` list get a **Reported malicious** badge, the `flagged` filter and a warning in the detail drawer.
- If any malicious extension is installed, a red **Security warning** banner is pinned to the top of the dashboard. It lists the affected extensions and has a **Review flagged** shortcut plus a dismiss button.
- Extensions on the `deprecated` list get a **Deprecated** badge plus the reason and replacement when available.
- The manifest is cached for 6 hours; only that single public URL is requested and no data about you or your extensions is sent.
- Entries can target a single extension id or a whole publisher, and both are handled.

This check is a strong signal, not a guarantee. It cannot detect a newly published malicious extension that Microsoft has not reported yet, and it does not inspect extension code. If you want that, the next step would be an optional deep scan of extension sources for suspicious patterns.

Disable it with `extensionHub.checkSecurity`.

## Requirements

- VS Code 1.95.0 or newer
- Node.js 20 or newer (for development only)

## Development

```bash
npm install
npm run build      # build host + webview
npm run watch      # watch both
npm run typecheck
```

Press `F5` in VS Code (Run Extension) to launch a development host.

### Project structure

```
src/
  extension.ts              # activate, register commands and views
  core/
    extensionService.ts     # index extensions, read extensions.json/package.json
    actions.ts              # uninstall / update / reveal
    versionCheck.ts         # Marketplace version check
  ui/
    launcherView.ts         # thin sidebar view that opens the tab
    dashboardPanel.ts       # singleton WebviewPanel
webview-ui/                 # React + Vite
media/                      # Activity Bar icon and Marketplace icon
build-macos.sh              # macOS build script
build-macos.command         # double-click launcher for the build script
```

## macOS build script

`build-macos.sh` handles the whole pipeline: checks Node, installs dependencies when needed, runs the typecheck, builds the host and webview, and optionally packages or installs the VSIX.

```bash
./build-macos.sh                  # build for F5
./build-macos.sh --package        # build + create .vsix
./build-macos.sh --install        # build + package + install into VS Code
./build-macos.sh --clean -p -o    # clean, build, package, reveal in Finder
./build-macos.sh --help           # show all options
```

You can also **double-click** `build-macos.command` in Finder to build and package without opening a terminal.

Equivalent npm shortcuts:

```bash
npm run build:macos      # build only
npm run package:macos    # build + .vsix
npm run install:macos    # build + .vsix + install
```

VS Code tasks are preconfigured in `.vscode/tasks.json`:

| How to run                        | What it does                                          |
| --------------------------------- | ----------------------------------------------------- |
| `Cmd+Shift+B`                     | Default build (`build:macos`)                         |
| `Cmd+Shift+P` → *Tasks: Run Task* | Build with VSIX, install into VS Code, or clean build |

## Packaging

```bash
npm run package    # create a .vsix file
```

Install a VSIX:

```bash
code --install-extension extension-hub-0.1.0.vsix
```

## Publishing to the Marketplace

```bash
npm run publish:marketplace
```

This requires a Marketplace publisher and a Personal Access Token. See the [publishing guide](https://github.com/congtri/extension-hub/blob/main/PUBLISHING.md) for the one-time setup, release checklist and CI instructions.

Pushing a `v*` tag triggers the GitHub Actions workflow that publishes the extension (requires the `VSCE_PAT` repository secret):

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Settings

| Setting                           | Default | Description                                                      |
| --------------------------------- | ------- | ---------------------------------------------------------------- |
| `extensionHub.autoOpenOnActivate` | `true`  | Open the tab automatically when the Activity Bar icon is clicked |
| `extensionHub.checkForUpdates`    | `true`  | Check the Marketplace for newer versions                         |
| `extensionHub.checkSecurity`      | `true`  | Check installed extensions against Microsoft's control manifest  |

## Notes

- This version supports **local desktop** only. Remote-SSH, WSL and Dev Containers are planned.
- Disabled extensions are detected by diffing `extensions.json` against the active extension list; extensions disabled only for the current workspace will also show as "Disabled".
- Built-in extensions that are disabled may not appear, because VS Code does not expose them to the extension host's extension list.
- Update checks call the Marketplace API and cache results for 6 hours; nothing but the list of extension ids is sent.
- Update checks keep the installed release channel: a stable extension is never offered a pre-release update, and a pre-release extension follows the pre-release channel. Use the `Pre-release` checkbox in the toolbar to hide pre-release updates completely.
- The `Hide built-in` checkbox removes VS Code built-ins from the list and shows how many are hidden next to the result count. The setting is remembered between sessions.
