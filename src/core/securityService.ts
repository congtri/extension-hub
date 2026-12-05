import * as vscode from 'vscode';
import type { ExtensionInfo, SecurityInfo } from '../shared/types';

/**
 * Microsoft publishes the list VS Code itself uses to block extensions at install time.
 * It contains known-malicious ids, deprecated ids and learn-more links.
 */
const CONTROL_MANIFEST_URL = 'https://main.vscode-cdn.net/extensions/marketplace.json';
const CACHE_KEY = 'extensionHub.securityCache.v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 15_000;

interface DeprecatedEntry {
  disallowInstall?: boolean;
  additionalInfo?: string;
  extension?: { id?: string; displayName?: string };
}

interface ControlSnapshot {
  fetchedAt: number;
  malicious: string[];
  learnMoreLinks: Record<string, string>;
  deprecated: Record<string, DeprecatedEntry>;
}

interface ControlIndex {
  malicious: Set<string>;
  publishers: Set<string>;
  deprecated: Map<string, DeprecatedEntry>;
  links: Record<string, string>;
}

export class SecurityService {
  private snapshot?: ControlSnapshot;
  private index?: ControlIndex;

  constructor(private readonly context: vscode.ExtensionContext) {}

  /**
   * Adds a `security` field to extensions reported by Microsoft's control manifest.
   * Built-in extensions are trusted and never annotated.
   */
  async annotate(extensions: ExtensionInfo[]): Promise<ExtensionInfo[]> {
    const enabled = vscode.workspace
      .getConfiguration('extensionHub')
      .get<boolean>('checkSecurity', true);
    if (!enabled) {
      return extensions;
    }

    const snapshot = await this.load();
    if (!snapshot) {
      return extensions;
    }

    const index = this.buildIndex(snapshot);
    if (
      index.malicious.size === 0 &&
      index.publishers.size === 0 &&
      index.deprecated.size === 0
    ) {
      return extensions;
    }

    return extensions.map((extension) => {
      if (extension.isBuiltin) {
        return extension;
      }
      const security = this.lookup(extension, index);
      return security ? { ...extension, security } : extension;
    });
  }

  private lookup(extension: ExtensionInfo, index: ControlIndex): SecurityInfo | undefined {
    const id = extension.id.toLowerCase();
    const learnMoreUrl = index.links[id] ?? index.links[extension.id];

    if (index.malicious.has(id)) {
      return {
        level: 'malicious',
        message: 'Microsoft lists this extension as malicious. Disable or uninstall it.',
        learnMoreUrl
      };
    }

    const publisher = (extension.publisher ?? id.split('.')[0] ?? '').toLowerCase();
    if (publisher && index.publishers.has(publisher)) {
      return {
        level: 'malicious',
        message: `Microsoft blocks every extension from the publisher "${publisher}".`,
        learnMoreUrl
      };
    }

    const deprecated = index.deprecated.get(id);
    if (deprecated) {
      const replacement = deprecated.extension?.id;
      return {
        level: 'deprecated',
        message:
          deprecated.additionalInfo ??
          (replacement
            ? `Deprecated in favour of ${replacement}.`
            : 'Microsoft marks this extension as deprecated.'),
        learnMoreUrl
      };
    }

    return undefined;
  }

  private async load(): Promise<ControlSnapshot | undefined> {
    if (this.snapshot) {
      return this.snapshot;
    }

    const cached = this.context.globalState.get<ControlSnapshot>(CACHE_KEY);
    const isFresh = !!cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;
    if (cached && isFresh) {
      this.snapshot = cached;
      return cached;
    }

    try {
      const snapshot = await this.fetchControlManifest();
      this.snapshot = snapshot;
      await this.context.globalState.update(CACHE_KEY, snapshot);
      return snapshot;
    } catch (error) {
      console.warn('[extension-hub] Could not load the extension control manifest:', error);
      if (cached) {
        this.snapshot = cached;
        return cached;
      }
      return undefined;
    }
  }

  private async fetchControlManifest(): Promise<ControlSnapshot> {
    if (typeof fetch !== 'function') {
      throw new Error('fetch is not available in this environment');
    }

    const response = await fetch(CONTROL_MANIFEST_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data: any = await response.json();
    const malicious: string[] = Array.isArray(data?.malicious)
      ? data.malicious.map(readExtensionOrPublisher).filter((value: unknown): value is string => typeof value === 'string')
      : [];

    const learnMoreLinks: Record<string, string> = {};
    if (data?.learnMoreLinks && typeof data.learnMoreLinks === 'object') {
      for (const [id, url] of Object.entries(data.learnMoreLinks)) {
        if (typeof url === 'string') {
          learnMoreLinks[id.toLowerCase()] = url;
        }
      }
    }

    const deprecated: Record<string, DeprecatedEntry> = {};
    if (data?.deprecated && typeof data.deprecated === 'object') {
      for (const [id, entry] of Object.entries(data.deprecated)) {
        if (entry && typeof entry === 'object') {
          deprecated[id.toLowerCase()] = entry as DeprecatedEntry;
        }
      }
    }

    return { fetchedAt: Date.now(), malicious, learnMoreLinks, deprecated };
  }

  private buildIndex(snapshot: ControlSnapshot): ControlIndex {
    if (this.index) {
      return this.index;
    }

    const malicious = new Set<string>();
    const publishers = new Set<string>();
    for (const raw of snapshot.malicious) {
      const value = raw.toLowerCase();
      if (value.includes('.')) {
        malicious.add(value);
      } else {
        publishers.add(value);
      }
    }

    this.index = {
      malicious,
      publishers,
      deprecated: new Map(Object.entries(snapshot.deprecated)),
      links: snapshot.learnMoreLinks
    };
    return this.index;
  }
}

function readExtensionOrPublisher(entry: unknown): string | undefined {
  if (typeof entry === 'string') {
    return entry;
  }
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>;
    if (typeof record.extensionOrPublisher === 'string') {
      return record.extensionOrPublisher;
    }
    const nested = record.extensionOrPublisher as Record<string, unknown> | undefined;
    if (nested && typeof nested.id === 'string') {
      return nested.id;
    }
  }
  return undefined;
}
