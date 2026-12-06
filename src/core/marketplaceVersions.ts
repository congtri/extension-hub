import semver from 'semver';

export interface MarketplaceVersions {
  stable?: string;
  preRelease?: string;
}

interface GalleryVersion {
  version?: unknown;
  properties?: unknown;
}

/**
 * Marketplace versions carry a `Microsoft.VisualStudio.Code.PreRelease` property
 * when they belong to the pre-release channel.
 */
export function isPreReleaseVersion(version: unknown): boolean {
  const properties = (version as GalleryVersion | undefined)?.properties;
  if (!Array.isArray(properties)) {
    return false;
  }
  return properties.some(
    (property) =>
      property?.key === 'Microsoft.VisualStudio.Code.PreRelease' &&
      String(property?.value).toLowerCase() === 'true'
  );
}

/**
 * Picks the highest stable and the highest pre-release version from a gallery response.
 * Returns an empty object when the response has no usable versions.
 */
export function pickMarketplaceVersions(versions: readonly unknown[]): MarketplaceVersions {
  const result: MarketplaceVersions = {};

  for (const entry of versions) {
    const version = (entry as GalleryVersion | undefined)?.version;
    if (typeof version !== 'string' || version.length === 0) {
      continue;
    }

    if (isPreReleaseVersion(entry)) {
      result.preRelease = highest(result.preRelease, version);
    } else {
      result.stable = highest(result.stable, version);
    }
  }

  return result;
}

/**
 * Chooses the version a given installation should be compared against.
 *
 * Stable installations only look at stable releases, so a newer pre-release is
 * never offered as an update. Pre-release installations prefer the pre-release
 * channel and fall back to stable.
 */
export function chooseLatestVersion(
  versions: MarketplaceVersions | undefined,
  installedIsPreRelease: boolean
): { version?: string; preRelease: boolean } {
  if (!versions) {
    return { version: undefined, preRelease: false };
  }

  if (installedIsPreRelease) {
    if (versions.preRelease) {
      return { version: versions.preRelease, preRelease: true };
    }
    return { version: versions.stable, preRelease: false };
  }

  return { version: versions.stable, preRelease: false };
}

function highest(current: string | undefined, candidate: string): string {
  if (!current) {
    return candidate;
  }

  const currentValid = semver.valid(current);
  const candidateValid = semver.valid(candidate);
  if (currentValid && candidateValid) {
    return semver.gt(candidateValid, currentValid) ? candidate : current;
  }

  return candidate.localeCompare(current, 'en', { numeric: true }) > 0 ? candidate : current;
}
