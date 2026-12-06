export interface ExtensionCommand {
  id: string;
  title: string;
}

export type SecurityLevel = 'malicious' | 'deprecated';

export interface SecurityInfo {
  level: SecurityLevel;
  message?: string;
  learnMoreUrl?: string;
}

export interface ExtensionInfo {
  id: string;
  uuid?: string;
  displayName: string;
  description?: string;
  version: string;
  publisher?: string;
  publisherDisplayName?: string;
  iconUri?: string;
  isBuiltin: boolean;
  isDevelopment: boolean;
  isActive: boolean;
  enabled: boolean;
  installedAt?: number;
  source?: string;
  pinned: boolean;
  isPreRelease: boolean;
  categories: string[];
  keywords: string[];
  activationEvents: string[];
  commands: ExtensionCommand[];
  languages: string[];
  dependencies: string[];
  extensionPack: string[];
  repositoryUrl?: string;
  marketplaceUrl: string;
  settingsQuery: string;
  latestVersion?: string;
  updateAvailable: boolean;
  preReleaseUpdate?: boolean;
  security?: SecurityInfo;
}

export interface Summary {
  total: number;
  enabled: number;
  disabled: number;
  updates: number;
  builtin: number;
  flagged: number;
}

export type ExtensionAction =
  | 'uninstall'
  | 'update'
  | 'reveal'
  | 'disable'
  | 'enable'
  | 'updateAll';

export type ExportFormat = 'json' | 'txt';
