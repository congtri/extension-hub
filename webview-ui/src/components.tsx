import type { ExtensionAction, ExtensionInfo, Summary } from '../../src/shared/types';
import type { SortKey, StatusFilter, ToastState, UiState } from './App';

export type IconName =
  | 'search'
  | 'refresh'
  | 'download'
  | 'trash'
  | 'power'
  | 'external'
  | 'close'
  | 'settings'
  | 'check'
  | 'box'
  | 'info'
  | 'warning';

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true
  };

  switch (name) {
    case 'search':
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5 14 14" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M13 8a5 5 0 1 1-1.46-3.54" />
          <path d="M13 3.5V6h-2.5" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M8 3v7" />
          <path d="m5 7 3 3 3-3" />
          <path d="M3 12.5h10" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M3 4.5h10" />
          <path d="M6 4.5V3h4v1.5" />
          <path d="M4.5 4.5 5 13h6l.5-8.5" />
        </svg>
      );
    case 'power':
      return (
        <svg {...common}>
          <path d="M8 3v5" />
          <path d="M5.2 5.2a4.6 4.6 0 1 0 5.6 0" />
        </svg>
      );
    case 'external':
      return (
        <svg {...common}>
          <path d="M9 3h4v4" />
          <path d="M13 3 7 9" />
          <path d="M12 9v3.5H3.5V4H7" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="m4 4 8 8M12 4l-8 8" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.5" />
          <path d="M8 2.5v2M8 11.5v2M2.5 8h2M11.5 8h2M4.1 4.1l1.4 1.4M10.5 10.5l1.4 1.4M11.9 4.1l-1.4 1.4M5.5 10.5l-1.4 1.4" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m3 8.5 3 3 7-7" />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 7.2v3.3" />
          <circle cx="8" cy="5.3" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...common}>
          <path d="M8 2.5 14.5 13.5h-13z" />
          <path d="M8 6.6v3.4" />
          <circle cx="8" cy="11.9" r="0.65" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'box':
    default:
      return (
        <svg {...common}>
          <path d="M8 2 14 5v6L8 14 2 11V5z" />
          <path d="M2 5l6 3 6-3M8 8v6" />
        </svg>
      );
  }
}

export function Header({
  summary,
  busy,
  versionsChecked,
  onCheckUpdates,
  onUpdateAll,
  onRefresh,
  onExport
}: {
  summary: Summary;
  busy: string | null;
  versionsChecked: boolean;
  onCheckUpdates: () => void;
  onUpdateAll: () => void;
  onRefresh: () => void;
  onExport: () => void;
}) {
  return (
    <header className="header">
      <div className="brand">
        <div className="brand-icon">
          <Icon name="box" size={18} />
        </div>
        <div>
          <h1>Extension Hub</h1>
          <div className="subtitle">
            {summary.total} extensions · {summary.disabled} disabled
            {summary.flagged > 0 ? ` · ${summary.flagged} flagged` : ''}
            {versionsChecked ? ' · Marketplace checked' : ''}
          </div>
        </div>
      </div>
      <div className="header-actions">
        {busy && (
          <span className="busy">
            <span className="spinner" />
            {busy}
          </span>
        )}
        <button className="btn btn-secondary btn-small" onClick={onCheckUpdates} disabled={Boolean(busy)}>
          Check for updates
        </button>
        <button className="btn btn-secondary btn-small" onClick={onUpdateAll} disabled={Boolean(busy)}>
          Update all
        </button>
        <button className="icon-btn" onClick={onRefresh} title="Refresh the list" aria-label="Refresh">
          <Icon name="refresh" />
        </button>
        <button className="icon-btn" onClick={onExport} title="Export the list as JSON" aria-label="Export list">
          <Icon name="download" />
        </button>
      </div>
    </header>
  );
}

export function SecurityBanner({
  extensions,
  onReview,
  onDismiss
}: {
  extensions: ExtensionInfo[];
  onReview: () => void;
  onDismiss: () => void;
}) {
  if (extensions.length === 0) {
    return null;
  }

  const preview = extensions
    .slice(0, 3)
    .map((extension) => extension.displayName)
    .join(', ');
  const remaining = extensions.length - Math.min(extensions.length, 3);

  return (
    <div className="security-banner" role="alert">
      <span className="security-banner-icon">
        <Icon name="warning" size={18} />
      </span>
      <div className="security-banner-text">
        <strong>
          Security warning: {extensions.length} extension{extensions.length === 1 ? '' : 's'} reported as
          malicious
        </strong>
        <div>
          Microsoft lists {extensions.length === 1 ? 'this extension' : 'these extensions'} as malicious and
          able to compromise your machine or data: {preview}
          {remaining > 0 ? ` and ${remaining} more` : ''}.
        </div>
      </div>
      <div className="security-banner-actions">
        <button className="btn btn-secondary btn-small" onClick={onReview}>
          Review flagged
        </button>
        <button
          className="icon-btn"
          onClick={onDismiss}
          title="Dismiss"
          aria-label="Dismiss security warning"
        >
          <Icon name="close" size={14} />
        </button>
      </div>
    </div>
  );
}

export function Toolbar({
  ui,
  counts,
  visibleCount,
  onChange
}: {
  ui: UiState;
  counts: { all: number; enabled: number; disabled: number; updates: number; builtin: number; flagged: number };
  visibleCount: number;
  onChange: (patch: Partial<UiState>) => void;
}) {
  const chips: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'enabled', label: 'Enabled', count: counts.enabled },
    { key: 'disabled', label: 'Disabled', count: counts.disabled },
    { key: 'updates', label: 'Updates', count: counts.updates },
    { key: 'flagged', label: 'Flagged', count: counts.flagged }
  ];

  return (
    <div className="toolbar">
      <div className="search">
        <span className="search-icon">
          <Icon name="search" size={14} />
        </span>
        <input
          value={ui.query}
          onChange={(event) => onChange({ query: event.target.value })}
          placeholder="Search by name, publisher, description…"
          aria-label="Search extensions"
        />
      </div>
      <div className="chips">
        {chips.map((chip) => (
          <button
            key={chip.key}
            className={ui.status === chip.key ? 'chip chip-active' : 'chip'}
            onClick={() => onChange({ status: chip.key })}
          >
            {chip.label}
            <span className="chip-count">{chip.count}</span>
          </button>
        ))}
      </div>
      <div className="toolbar-right">
        <label className="sort-label" htmlFor="sort">
          Sort
        </label>
        <select
          id="sort"
          className="select"
          value={ui.sort}
          onChange={(event) => onChange({ sort: event.target.value as SortKey })}
        >
          <option value="name">Name</option>
          <option value="installed">Install date</option>
          <option value="version">Version</option>
          <option value="publisher">Publisher</option>
        </select>
        <label className="toggle" title="Hide VS Code built-in extensions from the list">
          <input
            type="checkbox"
            checked={ui.hideBuiltin}
            onChange={(event) => onChange({ hideBuiltin: event.target.checked })}
          />
          Hide built-in
        </label>
        <label className="toggle" title="Show updates that point to pre-release versions">
          <input
            type="checkbox"
            checked={ui.showPreReleaseUpdates}
            onChange={(event) => onChange({ showPreReleaseUpdates: event.target.checked })}
          />
          Pre-release
        </label>
        <span className="muted">
          {visibleCount} results
          {ui.hideBuiltin && counts.builtin > 0 ? ` · ${counts.builtin} built-in hidden` : ''}
        </span>
      </div>
    </div>
  );
}

export function ExtensionTable({
  extensions,
  loading,
  selected,
  busy,
  onToggleSelect,
  onToggleAll,
  onOpenDetail,
  onAction,
  onUninstall,
  onOpenExternal
}: {
  extensions: ExtensionInfo[];
  loading: boolean;
  selected: Set<string>;
  busy: boolean;
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onOpenDetail: (id: string) => void;
  onAction: (action: ExtensionAction, ids: string[]) => void;
  onUninstall: (ids: string[]) => void;
  onOpenExternal: (url: string) => void;
}) {
  const allSelected = extensions.length > 0 && extensions.every((extension) => selected.has(extension.id));
  const someSelected = extensions.some((extension) => selected.has(extension.id));

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner large" />
        <p>Loading extensions…</p>
      </div>
    );
  }

  if (extensions.length === 0) {
    return (
      <div className="empty">
        <Icon name="search" size={28} />
        <p>No extensions match the current filters.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th className="col-check">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(element) => {
                  if (element) {
                    element.indeterminate = someSelected && !allSelected;
                  }
                }}
                onChange={onToggleAll}
                aria-label="Select all"
              />
            </th>
            <th>Extension</th>
            <th>Publisher</th>
            <th>Version</th>
            <th>Install date</th>
            <th>Status</th>
            <th className="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {extensions.map((extension) => (
            <tr
              key={extension.id}
              className={selected.has(extension.id) ? 'selected' : undefined}
              onClick={() => onOpenDetail(extension.id)}
            >
              <td className="col-check" onClick={(event) => event.stopPropagation()}>
                <input
                  type="checkbox"
                  checked={selected.has(extension.id)}
                  onChange={() => onToggleSelect(extension.id)}
                  aria-label={`Select ${extension.displayName}`}
                />
              </td>
              <td>
                <div className="ext">
                  <ExtensionIcon extension={extension} />
                  <div className="ext-text">
                    <div className="ext-name">{extension.displayName}</div>
                    <div className="ext-sub">{extension.id}</div>
                  </div>
                </div>
              </td>
              <td>
                <div>{extension.publisherDisplayName ?? extension.publisher ?? '—'}</div>
                {extension.publisherDisplayName && extension.publisher && (
                  <div className="ext-sub">{extension.publisher}</div>
                )}
              </td>
              <td>
                <div>v{extension.version}</div>
                {extension.updateAvailable && extension.latestVersion && (
                  <div className="ext-sub update-text">→ v{extension.latestVersion}</div>
                )}
              </td>
              <td className="muted">{formatDate(extension.installedAt)}</td>
              <td>
                <StatusBadges extension={extension} />
              </td>
              <td className="col-actions" onClick={(event) => event.stopPropagation()}>
                <div className="row-actions">
                  {extension.updateAvailable && (
                    <button
                      className="btn btn-primary btn-small"
                      onClick={() => onAction('update', [extension.id])}
                      disabled={busy}
                      title="Update to the latest version"
                    >
                      <Icon name="download" size={14} />
                      Update
                    </button>
                  )}
                  <button
                    className="icon-btn"
                    onClick={() => onAction(extension.enabled ? 'disable' : 'enable', [extension.id])}
                    title={extension.enabled ? 'Disable (open in the Extensions view)' : 'Enable (open in the Extensions view)'}
                    aria-label={extension.enabled ? 'Disable extension' : 'Enable extension'}
                  >
                    <Icon name="power" />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => onOpenExternal(extension.marketplaceUrl)}
                    title="Open in Marketplace"
                    aria-label="Open in Marketplace"
                  >
                    <Icon name="external" />
                  </button>
                  <button
                    className="icon-btn danger"
                    onClick={() => onUninstall([extension.id])}
                    title="Uninstall extension"
                    aria-label="Uninstall extension"
                    hidden={extension.isBuiltin}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DetailDrawer({
  extension,
  busy,
  onClose,
  onAction,
  onUninstall,
  onOpenExternal,
  onOpenSettings
}: {
  extension: ExtensionInfo;
  busy: boolean;
  onClose: () => void;
  onAction: (action: ExtensionAction, ids: string[]) => void;
  onUninstall: (ids: string[]) => void;
  onOpenExternal: (url: string) => void;
  onOpenSettings: (id: string) => void;
}) {
  const commands = extension.commands.slice(0, 40);
  const remainingCommands = extension.commands.length - commands.length;

  return (
    <aside className="drawer">
      <div className="drawer-head">
        <div className="ext">
          <ExtensionIcon extension={extension} size={38} />
          <div className="ext-text">
            <h2>{extension.displayName}</h2>
            <div className="ext-sub">{extension.id}</div>
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close">
          <Icon name="close" />
        </button>
      </div>

      <div className="drawer-actions">
        {extension.updateAvailable && (
          <button className="btn btn-primary btn-small" onClick={() => onAction('update', [extension.id])} disabled={busy}>
            <Icon name="download" size={14} /> Update
          </button>
        )}
        <button
          className="btn btn-secondary btn-small"
          onClick={() => onAction(extension.enabled ? 'disable' : 'enable', [extension.id])}
          disabled={busy}
        >
          <Icon name="power" size={14} /> {extension.enabled ? 'Disable' : 'Enable'}
        </button>
        <button className="btn btn-secondary btn-small" onClick={() => onOpenExternal(extension.marketplaceUrl)}>
          <Icon name="external" size={14} /> Marketplace
        </button>
        <button className="btn btn-secondary btn-small" onClick={() => onOpenSettings(extension.id)}>
          <Icon name="settings" size={14} /> Settings
        </button>
        {extension.repositoryUrl && (
          <button className="btn btn-secondary btn-small" onClick={() => onOpenExternal(extension.repositoryUrl!)}>
            Repository
          </button>
        )}
        <button className="btn btn-danger btn-small" onClick={() => onUninstall([extension.id])} disabled={busy} hidden={extension.isBuiltin}>
          <Icon name="trash" size={14} /> Uninstall
        </button>
      </div>

      <StatusBadges extension={extension} />

      {extension.description && <p className="description">{extension.description}</p>}

      {extension.security && (
        <section className="drawer-section">
          <h3>Security</h3>
          <p className={`security-note ${extension.security.level}`}>
            {extension.security.message ??
              (extension.security.level === 'malicious'
                ? 'Microsoft lists this extension as malicious.'
                : 'Microsoft marks this extension as deprecated.')}
          </p>
          {extension.security.learnMoreUrl && (
            <button
              className="btn btn-secondary btn-small"
              onClick={() => onOpenExternal(extension.security!.learnMoreUrl!)}
            >
              <Icon name="external" size={14} /> Learn more
            </button>
          )}
        </section>
      )}

      <section className="drawer-section">
        <h3>Details</h3>
        <InfoRow label="Version" value={`v${extension.version}`} />
        {extension.latestVersion && (
          <InfoRow label="Latest" value={`v${extension.latestVersion}`} />
        )}
        <InfoRow label="Publisher" value={extension.publisherDisplayName ?? extension.publisher ?? '—'} />
        <InfoRow label="Install date" value={formatDate(extension.installedAt)} />
        <InfoRow label="Source" value={extension.source ?? (extension.isBuiltin ? 'builtin' : '—')} />
        {extension.categories.length > 0 && (
          <InfoRow label="Categories" value={extension.categories.join(', ')} />
        )}
      </section>

      {commands.length > 0 && (
        <section className="drawer-section">
          <h3>Commands ({extension.commands.length})</h3>
          <ul className="list">
            {commands.map((command) => (
              <li key={command.id}>
                <span className="mono">{command.id}</span>
                <span className="muted"> — {command.title}</span>
              </li>
            ))}
          </ul>
          {remainingCommands > 0 && <div className="muted">… and {remainingCommands} more commands</div>}
        </section>
      )}

      {extension.languages.length > 0 && (
        <section className="drawer-section">
          <h3>Languages</h3>
          <div className="chip-list">
            {extension.languages.map((language) => (
              <span className="tag" key={language}>
                {language}
              </span>
            ))}
          </div>
        </section>
      )}

      {(extension.dependencies.length > 0 || extension.extensionPack.length > 0) && (
        <section className="drawer-section">
          <h3>Dependencies</h3>
          {extension.dependencies.length > 0 && (
            <InfoRow label="Dependencies" value={extension.dependencies.join(', ')} />
          )}
          {extension.extensionPack.length > 0 && (
            <InfoRow label="Extension pack" value={extension.extensionPack.join(', ')} />
          )}
        </section>
      )}

      {extension.keywords.length > 0 && (
        <section className="drawer-section">
          <h3>Keywords</h3>
          <div className="chip-list">
            {extension.keywords.slice(0, 20).map((keyword) => (
              <span className="tag" key={keyword}>
                {keyword}
              </span>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}

export function ConfirmDialog({
  extensions,
  onCancel,
  onConfirm
}: {
  extensions: ExtensionInfo[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const preview = extensions.slice(0, 5);

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="dialog" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <h2 className="dialog-title">Uninstall {extensions.length} extension(s)?</h2>
        <div className="dialog-body">
          <ul className="list">
            {preview.map((extension) => (
              <li key={extension.id}>
                <strong>{extension.displayName}</strong> <span className="muted">({extension.id})</span>
              </li>
            ))}
          </ul>
          {extensions.length > preview.length && (
            <p className="muted">… and {extensions.length - preview.length} more.</p>
          )}
          <p className="muted">
            This action cannot be undone. Extension packs will not automatically uninstall their dependencies.
          </p>
        </div>
        <div className="dialog-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm}>
            <Icon name="trash" size={14} /> Uninstall
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  return (
    <div className={`toast ${toast.kind}`}>
      <div className="toast-text">{toast.text}</div>
      <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close notification">
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

function StatusBadges({ extension }: { extension: ExtensionInfo }) {
  return (
    <div className="badges">
      {extension.security && (
        <span
          className={
            extension.security.level === 'malicious' ? 'badge badge-danger' : 'badge badge-warn'
          }
        >
          {extension.security.level === 'malicious' ? 'Reported malicious' : 'Deprecated'}
        </span>
      )}
      {!extension.enabled ? (
        <span className="badge badge-off">Disabled</span>
      ) : extension.isActive ? (
        <span className="badge badge-active">Running</span>
      ) : (
        <span className="badge badge-on">Enabled</span>
      )}
      {extension.updateAvailable && (
        <span className="badge badge-update">
          {extension.preReleaseUpdate ? 'Pre-release update' : 'Update available'}
        </span>
      )}
      {extension.isBuiltin && <span className="badge badge-muted">Built-in</span>}
      {extension.isDevelopment && <span className="badge badge-muted">Dev</span>}
      {extension.isPreRelease && <span className="badge badge-muted">Pre-release</span>}
    </div>
  );
}

function ExtensionIcon({ extension, size = 28 }: { extension: ExtensionInfo; size?: number }) {
  if (extension.iconUri) {
    return (
      <img
        className="ext-icon"
        style={{ width: size, height: size }}
        src={extension.iconUri}
        alt=""
      />
    );
  }
  return (
    <div className="ext-icon fallback" style={{ width: size, height: size }}>
      <Icon name="box" size={Math.round(size * 0.55)} />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <span className="info-label">{label}</span>
      <span className="info-value">{value}</span>
    </div>
  );
}

function formatDate(value?: number): string {
  if (!value) {
    return '—';
  }
  try {
    return new Intl.DateTimeFormat('en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(value));
  } catch {
    return '—';
  }
}
