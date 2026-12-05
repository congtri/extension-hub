import * as vscode from 'vscode';
import { ActionService } from './core/actions';
import { ExtensionService } from './core/extensionService';
import { SecurityService } from './core/securityService';
import { VersionCheckService } from './core/versionCheck';
import { DashboardPanel } from './ui/dashboardPanel';
import { LauncherViewProvider } from './ui/launcherView';

export function activate(context: vscode.ExtensionContext): void {
  const service = new ExtensionService(context);
  const actions = new ActionService();
  const versions = new VersionCheckService(context);
  const security = new SecurityService(context);

  const openDashboard = (): void => {
    DashboardPanel.show(context, service, actions, versions, security);
  };

  const launcher = new LauncherViewProvider(
    context,
    openDashboard,
    () => service.getExtensions()
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('extensionHub.launcher', launcher, {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    vscode.commands.registerCommand('extensionHub.open', openDashboard),
    vscode.commands.registerCommand('extensionHub.refresh', async () => {
      service.invalidate();
      await DashboardPanel.current?.refresh(true);
      await launcher.refresh();
    }),
    vscode.commands.registerCommand('extensionHub.checkUpdates', async () => {
      if (!DashboardPanel.current) {
        openDashboard();
        return;
      }
      await DashboardPanel.current.checkUpdates(true);
    }),
    vscode.extensions.onDidChange(async () => {
      service.invalidate();
      await DashboardPanel.current?.refresh(false);
      await launcher.refresh();
    })
  );
}

export function deactivate(): void {
  // Nothing else to clean up.
}
