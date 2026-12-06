# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Security check against Microsoft's extension control manifest, flagging malicious and deprecated extensions.
- `Flagged` filter, security badges and a security section in the detail drawer.
- Dismissible security warning banner on the dashboard when malicious extensions are installed.
- Marketplace publishing guide, repository/homepage/bugs metadata and a 128×128 Marketplace icon.
- GitHub Actions workflow that publishes on `v*` tags when the `VSCE_PAT` secret is configured.
- `Hide built-in` toolbar toggle that removes VS Code built-ins from the list and reports how many are hidden.

### Fixed

- The `All` tab now counts every extension, so the list total matches the installed total instead of hiding built-ins. Built-ins are included by default and can be hidden with the `Hide built-in` toggle.
- Bulk update and uninstall skip built-in extensions instead of trying to install or remove them.
- Update checks respect the installed release channel: stable extensions no longer show updates to pre-release builds, and a `Pre-release` toolbar toggle hides pre-release updates.
- Version checks now read both the latest stable and latest pre-release versions from the Marketplace instead of only the newest version.

## [0.1.0] - 2026-12-05

### Added

- Activity Bar icon that opens the Extension Hub tab in the editor area.
- Extension list merging `vscode.extensions.all` with `extensions.json` to include disabled extensions.
- Search, status filters, sorting, and a `Built-in` filter.
- Detail drawer with description, commands, languages, dependencies, extension pack, install date and publisher.
- Update one extension, update all, and Marketplace version checks with a 6-hour cache.
- Uninstall one or many extensions with a confirmation dialog.
- Reveal an extension in the built-in Extensions view for enable/disable.
- Quick links to the Marketplace, repository and extension settings.
- JSON export of the extension list.
- macOS build scripts (`build-macos.sh`, `build-macos.command`) and VS Code tasks.
