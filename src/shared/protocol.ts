import type { ExportFormat, ExtensionAction, ExtensionInfo, Summary } from './types';

export type HostToWebview =
  | {
      type: 'state';
      extensions: ExtensionInfo[];
      summary: Summary;
      versionsChecked: boolean;
    }
  | {
      type: 'result';
      requestId: string;
      ok: boolean;
      message?: string;
      error?: string;
    }
  | {
      type: 'busy';
      busy: boolean;
      label?: string;
    };

export type WebviewToHost =
  | { type: 'ready' }
  | { type: 'refresh' }
  | { type: 'checkUpdates'; requestId: string }
  | { type: 'action'; requestId: string; action: ExtensionAction; ids: string[] }
  | { type: 'openExternal'; url: string }
  | { type: 'openSettings'; id: string }
  | { type: 'export'; requestId: string; format: ExportFormat };
