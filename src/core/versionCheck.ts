import * as vscode from 'vscode';
import semver from 'semver';

const CACHE_KEY = 'extensionHub.versionCache.v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const BATCH_SIZE = 20;
const MARKETPLACE_ENDPOINT =
  'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery';

interface CacheEntry {
  version: string;
  checkedAt: number;
}

export class VersionCheckService {
  constructor(private readonly context: vscode.ExtensionContext) {}

  getCached(): Map<string, string> {
    const cache = this.context.globalState.get<Record<string, CacheEntry>>(CACHE_KEY) ?? {};
    const result = new Map<string, string>();
    for (const [id, entry] of Object.entries(cache)) {
      if (entry?.version) {
        result.set(id, entry.version);
      }
    }
    return result;
  }

  async check(ids: string[]): Promise<Map<string, string>> {
    const cache = {
      ...(this.context.globalState.get<Record<string, CacheEntry>>(CACHE_KEY) ?? {})
    };
    const now = Date.now();
    const uniqueIds = [...new Set(ids.map((id) => id.toLowerCase()))];
    const staleIds = uniqueIds.filter((id) => {
      const entry = cache[id];
      return !entry || now - entry.checkedAt > CACHE_TTL_MS;
    });

    for (let index = 0; index < staleIds.length; index += BATCH_SIZE) {
      const chunk = staleIds.slice(index, index + BATCH_SIZE);
      const found = await this.query(chunk);
      for (const id of chunk) {
        const version = found.get(id);
        if (version) {
          cache[id] = { version, checkedAt: now };
        }
      }
    }

    await this.context.globalState.update(CACHE_KEY, cache);

    const result = new Map<string, string>();
    for (const id of uniqueIds) {
      const entry = cache[id];
      if (entry?.version) {
        result.set(id, entry.version);
      }
    }
    return result;
  }

  private async query(ids: string[]): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (ids.length === 0 || typeof fetch !== 'function') {
      return result;
    }

    try {
      const body = {
        filters: [
          {
            criteria: ids.map((value) => ({ filterType: 7, value })),
            pageNumber: 1,
            pageSize: ids.length
          }
        ],
        assetTypes: [],
        flags: 914
      };

      const response = await fetch(MARKETPLACE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json;api-version=7.2-preview.1'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000)
      });

      if (!response.ok) {
        return result;
      }

      const data: any = await response.json();
      const entries = data?.results?.[0]?.extensions;
      if (!Array.isArray(entries)) {
        return result;
      }

      for (const entry of entries) {
        const publisher = entry?.publisher?.publisherName;
        const name = entry?.extensionName;
        const version = entry?.versions?.[0]?.version;
        if (typeof publisher === 'string' && typeof name === 'string' && typeof version === 'string') {
          result.set(`${publisher}.${name}`.toLowerCase(), version);
        }
      }
    } catch (error) {
      console.warn('[extension-hub] Could not query the Marketplace:', error);
    }

    return result;
  }
}

export function isNewerVersion(latest: string, current: string): boolean {
  const latestValid = semver.valid(latest);
  const currentValid = semver.valid(current);
  if (latestValid && currentValid) {
    return semver.gt(latestValid, currentValid);
  }
  return latest !== current;
}
