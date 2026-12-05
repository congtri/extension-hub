# Publishing Extension Hub to the VS Code Marketplace

This guide covers the one-time setup and the commands needed to publish a new version.

## Prerequisites

| Requirement | Notes |
| ----------- | ----- |
| Microsoft account | Used to sign in to the Marketplace management portal. |
| Azure DevOps organization | Created automatically the first time you open the management portal. The free tier is enough. |
| Marketplace publisher | A global publisher ID. It must match the `publisher` field in `package.json`. |
| Personal Access Token (PAT) | Created in Azure DevOps with the **Marketplace → Manage** scope. |
| Node.js 20+ | Only needed to run `vsce` locally. |

> The `publisher` field is currently `tritruong`. A publisher with that ID does not exist yet (checked December 2026), so create it first or change the field to the ID you create.

## One-time setup

1. Open <https://marketplace.visualstudio.com/manage> and sign in with a Microsoft account.
2. Create a publisher. The **ID** is permanent and is what `package.json` must contain. The display name can be anything.
3. Open <https://dev.azure.com> → **User settings** → **Personal access tokens** → **New Token**.
   - Organization: **All accessible organizations** (or the organization tied to the publisher).
   - Scopes: **Custom defined** → **Marketplace** → **Manage**.
   - Copy the token; it is shown only once.
4. Sign the CLI in once:

   ```bash
   npx vsce login <publisher-id>
   ```

   Paste the PAT when asked. It is stored in the OS keychain, not in the repository.

## Release checklist

```bash
# 1. Bump the version (also update CHANGELOG.md)
npm version patch --no-git-tag-version

# 2. Typecheck and build a local VSIX to catch packaging problems
npm run typecheck
npm run package

# 3. Confirm what will be uploaded (no sources, no node_modules)
npx vsce ls --no-dependencies

# 4. Publish
npm run publish:marketplace
```

`npm run publish:marketplace` runs `vsce publish --no-dependencies`, which triggers `vscode:prepublish` (`npm run build`) and uploads the built extension.

You can also publish and bump in one step:

```bash
npx vsce publish patch --no-dependencies   # 0.1.0 -> 0.1.1
npx vsce publish minor --no-dependencies   # 0.1.0 -> 0.2.0
```

## Non-interactive / CI publishing

Set the token as an environment variable instead of using `vsce login`:

```bash
VSCE_PAT=<token> npm run publish:marketplace
```

Never commit the token.

### GitHub Actions

The repository includes [`.github/workflows/publish.yml`](.github/workflows/publish.yml). It runs on every tag that starts with `v` and can also be started manually from the **Actions** tab.

One-time setup:

1. Open the repository on GitHub → **Settings** → **Secrets and variables** → **Actions**.
2. Add a repository secret named `VSCE_PAT` containing your Marketplace token.

Release with a tag:

```bash
# package.json and CHANGELOG.md must already say 0.1.0
git tag v0.1.0
git push origin v0.1.0
```

The workflow:

- installs dependencies with `npm ci`;
- runs the typecheck;
- fails if the tag (`v0.1.0`) does not match the version in `package.json`;
- runs `npx vsce publish --no-dependencies --skip-duplicate`, which builds the extension through `vscode:prepublish` before uploading.

Manual runs (Actions → *Publish to VS Code Marketplace* → *Run workflow*) use the version currently in `package.json` and skip the tag check.

## First publication

- Microsoft runs automated malware/security scans. The first upload can take a few minutes to appear.
- If the publisher is new, the listing may stay in **Verifying** for a short time.
- You can see the status and install count at <https://marketplace.visualstudio.com/manage>.

## What is uploaded

Only files not excluded by `.vscodeignore` are packaged:

```
extension/
  package.json
  readme.md
  changelog.md
  LICENSE.txt
  media/icon.png
  media/icon.svg
  dist/extension.js
  dist/webview/index.{html,css,js}
```

`src/`, `webview-ui/`, `node_modules/`, build scripts and `*.map` files stay local.

## Updating or removing a release

```bash
# Publish a new version
npx vsce publish patch --no-dependencies

# Unpublish a single version
npx vsce unpublish <publisher-id>.extension-hub@0.1.0

# Unpublish the whole extension
npx vsce unpublish <publisher-id>.extension-hub
```

## Things to keep in mind

- Extension Hub calls the internal `workbench.extensions.*` commands for uninstall, update and reveal. They work today but are not a public API, so a future VS Code release could change them. Keep the extension tested against new VS Code versions.
- The extension does not collect telemetry.
- The Marketplace listing uses `README.md` as the description and `media/icon.png` (128×128) as the icon.
