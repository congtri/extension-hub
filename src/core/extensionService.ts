import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ExtensionInfo, Summary } from '../shared/types';

interface RawExtensionEntry {
  identifier?: { id?: string; uuid?: string };
  version?: string;
  relativeLocation?: string;
  metadata?: {
    isBuiltin?: boolean;
    installedTimestamp?: number;
    source?: string;
    pinned?: boolean;
    isPreReleaseVersion?: boolean;
    publisherDisplayName?: string;
  };
}

interface BuildInput {
  id: string;
  dir: string;
  root?: string;
  manifest: any;
  meta?: RawExtensionEntry;
  enabled: boolean;
  isActive: boolean;
}

const ICON_LIMIT_BYTES = 48 * 1024;

const ICON_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

export class ExtensionService {
  private cache?: ExtensionInfo[];
  private root?: string;
  private readonly iconCache = new Map<string, string | undefined>();

  constructor(private readonly context: vscode.ExtensionContext) {}

  invalidate(): void {
    this.cache = undefined;
    this.iconCache.clear();
  }

  getExtensionsRoot(): string | undefined {
    if (this.root) {
      return this.root;
    }

    const candidates = new Set<string>();
    for (const ext of vscode.extensions.all) {
      const parent = path.dirname(ext.extensionPath);
      if (path.basename(parent) !== 'extensions') {
        continue;
      }
      if (vscode.env.appRoot && isInside(parent, vscode.env.appRoot)) {
        continue;
      }
      candidates.add(parent);
    }

    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, 'extensions.json'))) {
        this.root = candidate;
        return candidate;
      }
    }

    const home = os.homedir();
    const appName = (vscode.env.appName ?? '').toLowerCase();
    const folderNames = appName.includes('insiders')
      ? ['.vscode-insiders', '.vscode']
      : ['.vscode', '.vscode-insiders'];

    for (const folder of folderNames) {
      const dir = path.join(home, folder, 'extensions');
      if (fs.existsSync(path.join(dir, 'extensions.json'))) {
        this.root = dir;
        return dir;
      }
    }

    return undefined;
  }

  async getExtensions(force = false): Promise<ExtensionInfo[]> {
    if (this.cache && !force) {
      return this.cache;
    }

    const root = this.getExtensionsRoot();
    const installed = root ? this.readInstalled(root) : new Map<string, RawExtensionEntry>();
    const result: ExtensionInfo[] = [];
    const seen = new Set<string>();

    for (const ext of vscode.extensions.all) {
      const id = ext.id.toLowerCase();
      seen.add(id);
      const manifest = this.readManifest(ext.extensionPath) ?? (ext.packageJSON as any) ?? {};
      result.push(
        this.build({
          id,
          dir: ext.extensionPath,
          root,
          manifest,
          meta: installed.get(id),
          enabled: true,
          isActive: ext.isActive
        })
      );
    }

    if (root) {
      for (const [id, meta] of installed) {
        if (seen.has(id)) {
          continue;
        }
        const dir = path.join(root, meta.relativeLocation ?? `${id}-${meta.version ?? '0.0.0'}`);
        const manifest = this.readManifest(dir) ?? {};
        result.push(
          this.build({
            id,
            dir,
            root,
            manifest,
            meta,
            enabled: false,
            isActive: false
          })
        );
      }
    }

    result.sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
    this.cache = result;
    return result;
  }

  private build(input: BuildInput): ExtensionInfo {
    const { id, dir, root, manifest, meta, enabled, isActive } = input;
    const contributes = manifest?.contributes ?? {};
    const builtinDir = vscode.env.appRoot ? path.join(vscode.env.appRoot, 'extensions') : undefined;
    const isBuiltin =
      manifest?.isBuiltin === true || (!!builtinDir && isInside(dir, builtinDir));
    const isDevelopment = !!root && !isInside(dir, root) && !isBuiltin;
    const publisher =
      typeof manifest?.publisher === 'string'
        ? manifest.publisher
        : typeof manifest?.publisher?.publisherName === 'string'
          ? manifest.publisher.publisherName
          : undefined;

    return {
      id,
      uuid: meta?.identifier?.uuid,
      displayName: manifest?.displayName ?? manifest?.name ?? id,
      description: typeof manifest?.description === 'string' ? manifest.description : undefined,
      version: manifest?.version ?? meta?.version ?? '0.0.0',
      publisher,
      publisherDisplayName: meta?.metadata?.publisherDisplayName,
      iconUri: this.readIcon(id, dir, manifest),
      isBuiltin,
      isDevelopment,
      isActive,
      enabled,
      installedAt: meta?.metadata?.installedTimestamp,
      source: meta?.metadata?.source,
      pinned: meta?.metadata?.pinned === true,
      isPreRelease: meta?.metadata?.isPreReleaseVersion === true,
      categories: asStringArray(contributes?.categories ?? manifest?.categories),
      keywords: asStringArray(manifest?.keywords),
      activationEvents: asStringArray(manifest?.activationEvents),
      commands: Array.isArray(contributes?.commands)
        ? contributes.commands
            .filter((command: any) => typeof command?.command === 'string')
            .map((command: any) => ({
              id: command.command as string,
              title: (command.title as string) ?? (command.command as string)
            }))
        : [],
      languages: Array.isArray(contributes?.languages)
        ? contributes.languages
            .map((language: any) => language?.id)
            .filter((languageId: any): languageId is string => typeof languageId === 'string')
        : [],
      dependencies: asStringArray(manifest?.extensionDependencies),
      extensionPack: asStringArray(manifest?.extensionPack),
      repositoryUrl: normalizeRepository(manifest?.repository),
      marketplaceUrl: `https://marketplace.visualstudio.com/items?itemName=${encodeURIComponent(id)}`,
      settingsQuery: `@ext:${id}`,
      updateAvailable: false
    };
  }

  private readInstalled(root: string): Map<string, RawExtensionEntry> {
    const map = new Map<string, RawExtensionEntry>();
    try {
      const file = path.join(root, 'extensions.json');
      if (!fs.existsSync(file)) {
        return map;
      }
      const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
      const entries = JSON.parse(raw) as RawExtensionEntry[];
      if (!Array.isArray(entries)) {
        return map;
      }
      for (const entry of entries) {
        const id = entry?.identifier?.id?.toLowerCase();
        if (id) {
          map.set(id, entry);
        }
      }
    } catch (error) {
      console.warn('[extension-hub] Could not read extensions.json:', error);
    }
    return map;
  }

  private readManifest(dir: string): any | undefined {
    try {
      const file = path.join(dir, 'package.json');
      if (!fs.existsSync(file)) {
        return undefined;
      }
      return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      return undefined;
    }
  }

  private readIcon(id: string, dir: string, manifest: any): string | undefined {
    const key = `${id}@${manifest?.version ?? ''}`;
    if (this.iconCache.has(key)) {
      return this.iconCache.get(key);
    }

    let value: string | undefined;
    const icon = typeof manifest?.icon === 'string' ? manifest.icon : undefined;
    if (icon && !/^(https?:|data:)/i.test(icon)) {
      try {
        const file = path.resolve(dir, icon);
        if (isInside(file, dir) && fs.existsSync(file)) {
          const stat = fs.statSync(file);
          const mime = ICON_MIME[path.extname(file).toLowerCase()];
          if (mime && stat.size <= ICON_LIMIT_BYTES) {
            value = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
          }
        }
      } catch {
        // Ignore broken icons.
      }
    }

    this.iconCache.set(key, value);
    return value;
  }
}

export function summarize(extensions: ExtensionInfo[]): Summary {
  let enabled = 0;
  let updates = 0;
  let builtin = 0;
  let flagged = 0;

  for (const extension of extensions) {
    if (extension.enabled) {
      enabled += 1;
    }
    if (extension.updateAvailable) {
      updates += 1;
    }
    if (extension.isBuiltin) {
      builtin += 1;
    }
    if (extension.security) {
      flagged += 1;
    }
  }

  return {
    total: extensions.length,
    enabled,
    disabled: extensions.length - enabled,
    updates,
    builtin,
    flagged
  };
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function normalizeRepository(repository: any): string | undefined {
  let url = typeof repository === 'string' ? repository : repository?.url;
  if (typeof url !== 'string') {
    return undefined;
  }
  url = url.replace(/^git\+/, '').replace(/\.git$/, '');
  return /^https?:\/\//i.test(url) ? url : undefined;
}

function isInside(child: string, parent: string): boolean {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}
