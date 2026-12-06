import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ActionService } from '../core/actions';
import { ExtensionService, summarize } from '../core/extensionService';
import { SecurityService } from '../core/securityService';
import { chooseLatestVersion, type MarketplaceVersions } from '../core/marketplaceVersions';
import { isNewerVersion, VersionCheckService } from '../core/versionCheck';
import type { HostToWebview, WebviewToHost } from '../shared/protocol';
import type { ExtensionInfo } from '../shared/types';

export class DashboardPanel {
  static current: DashboardPanel | undefined;

  private latest = new Map<string, MarketplaceVersions>();
  private checking = false;
  private autoChecked = false;
  private disposed = false;

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    private readonly context: vscode.ExtensionContext,
    private readonly service: ExtensionService,
    private readonly actions: ActionService,
    private readonly versions: VersionCheckService,
    private readonly security: SecurityService
  ) {
    this.latest = versions.getCached();
    this.panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'media', 'icon.svg');
    this.panel.webview.html = this.html();
    this.panel.onDidDispose(() => {
      DashboardPanel.current = undefined;
      this.disposed = true;
    });
    this.panel.webview.onDidReceiveMessage((message) => {
      this.onMessage(message as WebviewToHost).catch((error) => {
        const requestId =
          typeof (message as { requestId?: unknown })?.requestId === 'string'
            ? ((message as { requestId: string }).requestId)
            : '';
        this.post({ type: 'result', requestId, ok: false, error: String(error) });
        this.post({ type: 'busy', busy: false });
      });
    });
    context.subscriptions.push(this.panel);
  }

  static show(
    context: vscode.ExtensionContext,
    service: ExtensionService,
    actions: ActionService,
    versions: VersionCheckService,
    security: SecurityService
  ): DashboardPanel {
    if (DashboardPanel.current) {
      DashboardPanel.current.panel.reveal();
      return DashboardPanel.current;
    }

    const panel = vscode.window.createWebviewPanel(
      'extensionHub.dashboard',
      'Extension Hub',
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: false,
        localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview')]
      }
    );

    const instance = new DashboardPanel(panel, context, service, actions, versions, security);
    DashboardPanel.current = instance;
    return instance;
  }

  async refresh(force = true): Promise<void> {
    await this.pushState(force);
  }

  async checkUpdates(explicit = true): Promise<void> {
    if (this.checking || this.disposed) {
      return;
    }

    this.checking = true;
    try {
      const extensions = await this.service.getExtensions();
      const ids = extensions.filter((extension) => !extension.isBuiltin).map((extension) => extension.id);
      this.latest = await this.versions.check(ids);
      await this.pushState(false);
      if (explicit) {
        this.post({
          type: 'result',
          requestId: '',
          ok: true,
          message: `Checked ${this.latest.size} extension(s) on the Marketplace.`
        });
      }
    } finally {
      this.checking = false;
    }
  }

  private async onMessage(message: WebviewToHost): Promise<void> {
    switch (message.type) {
      case 'ready':
        await this.pushState(false);
        if (
          !this.autoChecked &&
          vscode.workspace
            .getConfiguration('extensionHub')
            .get<boolean>('checkForUpdates', true)
        ) {
          this.autoChecked = true;
          void this.checkUpdates(false);
        }
        break;
      case 'refresh':
        await this.pushState(true);
        break;
      case 'checkUpdates':
        await this.checkUpdates(true);
        break;
      case 'action':
        await this.handleAction(message);
        break;
      case 'openExternal':
        await this.openExternal(message.url);
        break;
      case 'openSettings':
        await vscode.commands.executeCommand(
          'workbench.action.openSettings',
          `@ext:${message.id}`
        );
        break;
      case 'export':
        await this.exportList(message.format, message.requestId);
        break;
      default:
        break;
    }
  }

  private async handleAction(message: Extract<WebviewToHost, { type: 'action' }>): Promise<void> {
    const requestId = message.requestId;
    try {
      this.post({ type: 'busy', busy: true, label: 'Working…' });
      const all = await this.service.getExtensions();
      const targets = all.filter((extension) => message.ids.includes(extension.id));
      const result = await this.actions.perform(message.action, targets);
      this.post({
        type: 'result',
        requestId,
        ok: result.ok,
        message: result.message,
        error: result.error
      });
      await this.pushState(true);
    } catch (error) {
      this.post({ type: 'result', requestId, ok: false, error: String(error) });
    } finally {
      this.post({ type: 'busy', busy: false });
    }
  }

  private async pushState(force: boolean): Promise<void> {
    if (this.disposed) {
      return;
    }

    let extensions = await this.service.getExtensions(force);
    extensions = await this.security.annotate(extensions);
    extensions = extensions.map((extension) => this.withVersion(extension));

    this.post({
      type: 'state',
      extensions,
      summary: summarize(extensions),
      versionsChecked: this.latest.size > 0
    });
  }

  private withVersion(extension: ExtensionInfo): ExtensionInfo {
    if (extension.isBuiltin) {
      return extension.updateAvailable || extension.latestVersion || extension.preReleaseUpdate
        ? {
            ...extension,
            updateAvailable: false,
            latestVersion: undefined,
            preReleaseUpdate: undefined
          }
        : extension;
    }

    const versions = this.latest.get(extension.id.toLowerCase());
    const { version, preRelease } = chooseLatestVersion(versions, extension.isPreRelease);
    if (!version) {
      return extension.updateAvailable || extension.latestVersion || extension.preReleaseUpdate
        ? {
            ...extension,
            updateAvailable: false,
            latestVersion: undefined,
            preReleaseUpdate: undefined
          }
        : extension;
    }

    const updateAvailable = isNewerVersion(version, extension.version);
    return {
      ...extension,
      latestVersion: version,
      updateAvailable,
      preReleaseUpdate: updateAvailable && preRelease
    };
  }

  private async openExternal(url: string): Promise<void> {
    const extensions = await this.service.getExtensions();
    const allowed = new Set<string>();
    for (const extension of extensions) {
      allowed.add(extension.marketplaceUrl);
      if (extension.repositoryUrl) {
        allowed.add(extension.repositoryUrl);
      }
      if (extension.security?.learnMoreUrl) {
        allowed.add(extension.security.learnMoreUrl);
      }
    }
    if (!allowed.has(url)) {
      return;
    }
    await vscode.env.openExternal(vscode.Uri.parse(url));
  }

  private async exportList(format: 'json' | 'txt', requestId: string): Promise<void> {
    try {
      const extensions = await this.service.getExtensions();
      const content =
        format === 'json'
          ? JSON.stringify(
              {
                generatedAt: new Date().toISOString(),
                extensions: extensions.map((extension) => ({
                  id: extension.id,
                  version: extension.version,
                  enabled: extension.enabled,
                  builtin: extension.isBuiltin
                }))
              },
              null,
              2
            )
          : extensions.map((extension) => `${extension.id}@${extension.version}`).join('\n') + '\n';

      const uri = await vscode.window.showSaveDialog({
        saveLabel: 'Export list',
        filters:
          format === 'json'
            ? { JSON: ['json'] }
            : { 'Text': ['txt'] },
        defaultUri: vscode.Uri.file(path.join(os.homedir(), `extensions.${format}`))
      });

      if (!uri) {
        this.post({ type: 'result', requestId, ok: false, message: 'Export cancelled.' });
        return;
      }

      await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
      this.post({
        type: 'result',
        requestId,
        ok: true,
        message: `Exported ${extensions.length} extension(s) to ${uri.fsPath}`
      });
    } catch (error) {
      this.post({ type: 'result', requestId, ok: false, error: String(error) });
    }
  }

  private post(message: HostToWebview): void {
    if (!this.disposed) {
      void this.panel.webview.postMessage(message);
    }
  }

  private html(): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const scriptFile = vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview', 'index.js');
    const styleFile = vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview', 'index.css');

    if (!fs.existsSync(scriptFile.fsPath)) {
      return `<!DOCTYPE html><html lang="en"><body style="font-family: sans-serif; padding: 24px;">
        <h2>Extension Hub has not been built</h2>
        <p>Run <code>npm run build</code> and reopen this tab.</p>
      </body></html>`;
    }

    const scriptUri = this.panel.webview.asWebviewUri(scriptFile);
    const styleUri = this.panel.webview.asWebviewUri(styleFile);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${this.panel.webview.cspSource} data: https:; style-src ${this.panel.webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"
  />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri}" />
  <title>Extension Hub</title>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" type="module" src="${scriptUri}"></script>
</body>
</html>`;
  }
}
