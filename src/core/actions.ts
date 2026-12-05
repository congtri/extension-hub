import * as vscode from 'vscode';
import type { ExtensionAction, ExtensionInfo } from '../shared/types';

export interface ActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export class ActionService {
  async perform(action: ExtensionAction, targets: ExtensionInfo[]): Promise<ActionResult> {
    if (targets.length === 0) {
      return { ok: false, error: 'No extension selected.' };
    }

    switch (action) {
      case 'updateAll':
        return this.updateAll();
      case 'uninstall':
        return this.uninstall(targets);
      case 'update':
        return this.update(targets);
      case 'reveal':
        return this.reveal(targets, '');
      case 'enable':
        return this.reveal(
          targets,
          'VS Code has no API to enable extensions; click Enable in the Extensions view.'
        );
      case 'disable':
        return this.reveal(
          targets,
          'VS Code has no API to disable extensions; click Disable in the Extensions view.'
        );
      default:
        return { ok: false, error: `Unsupported action: ${action}` };
    }
  }

  async updateAll(): Promise<ActionResult> {
    await vscode.commands.executeCommand('workbench.extensions.action.updateAllExtensions');
    return {
      ok: true,
      message: 'VS Code is updating all extensions. Watch the notifications in the bottom right.'
    };
  }

  private async reveal(targets: ExtensionInfo[], suffix: string): Promise<ActionResult> {
    const first = targets[0];
    try {
      await vscode.commands.executeCommand(
        'workbench.extensions.action.showExtensionsWithIds',
        [first.id]
      );
    } catch (error) {
      return { ok: false, error: `Could not open the Extensions view: ${String(error)}` };
    }

    const extra =
      targets.length > 1 ? ` (opened "${first.displayName}"; ${targets.length - 1} more selected)` : '';
    const note = suffix ? ` ${suffix}` : '';
    return {
      ok: true,
      message: `Opened "${first.displayName}" in the Extensions view.${extra}${note}`
    };
  }

  private async uninstall(targets: ExtensionInfo[]): Promise<ActionResult> {
    const uninstallable = targets.filter((target) => !target.isBuiltin);
    if (uninstallable.length === 0) {
      return { ok: false, error: 'Built-in VS Code extensions cannot be uninstalled.' };
    }

    const failures: string[] = [];

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Uninstalling ${uninstallable.length} extension(s)…`,
        cancellable: false
      },
      async () => {
        for (const target of uninstallable) {
          try {
            await vscode.commands.executeCommand(
              'workbench.extensions.uninstallExtension',
              target.id
            );
          } catch (error) {
            failures.push(`${target.id}: ${String(error)}`);
          }
        }
      }
    );

    if (failures.length > 0) {
      return {
        ok: false,
        error: `Failed to uninstall ${failures.length}/${uninstallable.length} extension(s).\n${failures.join('\n')}`
      };
    }

    const skipped = targets.length - uninstallable.length;
    return {
      ok: true,
      message: `Uninstalled ${uninstallable.length} extension(s).${skipped > 0 ? ` Skipped ${skipped} built-in.` : ''}`
    };
  }

  private async update(targets: ExtensionInfo[]): Promise<ActionResult> {
    const updatable = targets.filter((target) => !target.isBuiltin);
    if (updatable.length === 0) {
      return { ok: false, error: 'Built-in VS Code extensions are updated together with VS Code.' };
    }

    const failures: string[] = [];

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Updating ${updatable.length} extension(s)…`,
        cancellable: false
      },
      async () => {
        for (const target of updatable) {
          try {
            await vscode.commands.executeCommand(
              'workbench.extensions.installExtension',
              target.id,
              { installPreReleaseVersion: target.isPreRelease }
            );
          } catch (error) {
            failures.push(`${target.id}: ${String(error)}`);
          }
        }
      }
    );

    if (failures.length > 0) {
      return {
        ok: false,
        error: `Failed to update ${failures.length}/${updatable.length} extension(s).\n${failures.join('\n')}`
      };
    }

    const skipped = targets.length - updatable.length;
    return {
      ok: true,
      message: `Requested an update for ${updatable.length} extension(s).${skipped > 0 ? ` Skipped ${skipped} built-in.` : ''} If newer versions are found, VS Code will ask to restart the Extension Host.`
    };
  }
}
