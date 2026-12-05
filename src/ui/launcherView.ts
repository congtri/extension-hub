import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import type { ExtensionInfo } from '../shared/types';

export class LauncherViewProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private autoOpened = false;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly openDashboard: () => void,
    private readonly getExtensions: () => Promise<ExtensionInfo[]>
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true };
    void this.render();
    view.webview.onDidReceiveMessage((message) => {
      if (message?.type === 'open') {
        this.openDashboard();
      }
    });
    view.onDidChangeVisibility(() => {
      if (view.visible) {
        this.maybeAutoOpen();
      }
    });
    if (view.visible) {
      this.maybeAutoOpen();
    }
  }

  async refresh(): Promise<void> {
    if (this.view) {
      await this.render();
    }
  }

  private maybeAutoOpen(): void {
    if (this.autoOpened) {
      return;
    }
    const enabled = vscode.workspace
      .getConfiguration('extensionHub')
      .get<boolean>('autoOpenOnActivate', true);
    if (!enabled) {
      return;
    }
    this.autoOpened = true;
    this.openDashboard();
  }

  private async render(): Promise<void> {
    if (!this.view) {
      return;
    }

    let total = 0;
    let enabled = 0;
    try {
      const extensions = await this.getExtensions();
      total = extensions.length;
      enabled = extensions.filter((extension) => extension.enabled).length;
    } catch {
      // Show 0 when the data cannot be read.
    }

    const nonce = crypto.randomBytes(16).toString('base64');
    this.view.webview.html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <style>
    body {
      padding: 12px;
      color: var(--vscode-foreground);
      font-family: var(--vscode-font-family);
      font-size: 13px;
    }
    h1 { font-size: 13px; font-weight: 600; margin: 0 0 4px; }
    p { margin: 0 0 12px; opacity: .8; line-height: 1.4; }
    .stats { display: flex; gap: 8px; margin-bottom: 12px; }
    .stat {
      flex: 1;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 4px;
      padding: 8px;
      background: var(--vscode-sideBar-background);
    }
    .n { font-size: 18px; font-weight: 600; line-height: 1.2; }
    .l { opacity: .7; font-size: 11px; }
    button {
      width: 100%;
      padding: 6px 10px;
      border: none;
      border-radius: 2px;
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      cursor: pointer;
      font-family: inherit;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    .hint { margin-top: 10px; font-size: 11px; opacity: .6; }
  </style>
</head>
<body>
  <h1>Extension Hub</h1>
  <p>Manage every extension installed on this machine.</p>
  <div class="stats">
    <div class="stat"><div class="n">${total}</div><div class="l">Installed</div></div>
    <div class="stat"><div class="n">${enabled}</div><div class="l">Enabled</div></div>
  </div>
  <button id="open">Open dashboard</button>
  <div class="hint">The dashboard also opens automatically when you click this icon (can be disabled in Settings).</div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.getElementById('open').addEventListener('click', () => {
      vscode.postMessage({ type: 'open' });
    });
  </script>
</body>
</html>`;
  }
}
