import { useEffect, useMemo, useState } from 'react';
import type { HostToWebview } from '../../src/shared/protocol';
import type { ExtensionAction, ExtensionInfo, Summary } from '../../src/shared/types';
import { loadUiState, onHostMessage, postToHost, saveUiState } from './bridge';
import { ConfirmDialog, DetailDrawer, ExtensionTable, Header, SecurityBanner, Toast, Toolbar } from './components';

export type StatusFilter = 'all' | 'enabled' | 'disabled' | 'updates' | 'flagged';
export type SortKey = 'name' | 'installed' | 'version' | 'publisher';

const STATUS_FILTERS: StatusFilter[] = ['all', 'enabled', 'disabled', 'updates', 'flagged'];

export interface UiState {
  query: string;
  status: StatusFilter;
  showPreReleaseUpdates: boolean;
  hideBuiltin: boolean;
  sort: SortKey;
}

export interface ToastState {
  kind: 'ok' | 'error' | 'info';
  text: string;
}

const DEFAULT_UI: UiState = {
  query: '',
  status: 'all',
  showPreReleaseUpdates: true,
  hideBuiltin: false,
  sort: 'name'
};

const EMPTY_SUMMARY: Summary = {
  total: 0,
  enabled: 0,
  disabled: 0,
  updates: 0,
  builtin: 0,
  flagged: 0
};

function makeId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function App() {
  const [extensions, setExtensions] = useState<ExtensionInfo[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [versionsChecked, setVersionsChecked] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [ui, setUi] = useState<UiState>(() => {
    const stored = loadUiState<Partial<UiState>>() ?? {};
    const status: StatusFilter =
      stored.status && STATUS_FILTERS.includes(stored.status) ? stored.status : DEFAULT_UI.status;
    return { ...DEFAULT_UI, ...stored, status };
  });

  useEffect(() => {
    saveUiState(ui);
  }, [ui]);

  useEffect(() => {
    const unsubscribe = onHostMessage((message: HostToWebview) => {
      switch (message.type) {
        case 'state': {
          setExtensions(message.extensions);
          setSummary(message.summary);
          setVersionsChecked(message.versionsChecked);
          setLoading(false);
          setBusy(null);
          const known = new Set(message.extensions.map((extension) => extension.id));
          setSelected((previous) => {
            const next = new Set([...previous].filter((id) => known.has(id)));
            return next.size === previous.size ? previous : next;
          });
          setDetailId((current) => (current && known.has(current) ? current : null));
          break;
        }
        case 'result': {
          setBusy(null);
          setToast({
            kind: message.ok ? 'ok' : 'error',
            text:
              message.error ??
              message.message ??
              (message.ok ? 'Done.' : 'Something went wrong.')
          });
          break;
        }
        case 'busy':
          setBusy(message.busy ? (message.label ?? 'Working…') : null);
          break;
        default:
          break;
      }
    });

    postToHost({ type: 'ready' });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const effective = useMemo(() => {
    if (ui.showPreReleaseUpdates) {
      return extensions;
    }
    return extensions.map((extension) =>
      extension.preReleaseUpdate
        ? {
            ...extension,
            updateAvailable: false,
            latestVersion: undefined,
            preReleaseUpdate: undefined
          }
        : extension
    );
  }, [extensions, ui.showPreReleaseUpdates]);

  const visible = useMemo(() => {
    const query = ui.query.trim().toLowerCase();
    const filtered = effective
      .filter((extension) => !ui.hideBuiltin || !extension.isBuiltin)
      .filter((extension) => {
        switch (ui.status) {
          case 'enabled':
            return extension.enabled;
          case 'disabled':
            return !extension.enabled;
          case 'updates':
            return extension.updateAvailable;
          case 'flagged':
            return Boolean(extension.security);
          default:
            return true;
        }
      })
      .filter((extension) => {
        if (!query) {
          return true;
        }
        const haystack = [
          extension.id,
          extension.displayName,
          extension.description,
          extension.publisher,
          ...extension.keywords,
          ...extension.categories
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });

    return filtered.sort((a, b) => {
      switch (ui.sort) {
        case 'installed':
          return (b.installedAt ?? 0) - (a.installedAt ?? 0);
        case 'version':
          return a.version.localeCompare(b.version, undefined, { numeric: true });
        case 'publisher':
          return (a.publisher ?? '').localeCompare(b.publisher ?? '', 'en');
        default:
          return a.displayName.localeCompare(b.displayName, 'en');
      }
    });
  }, [effective, ui]);

  const malicious = useMemo(
    () => extensions.filter((extension) => extension.security?.level === 'malicious'),
    [extensions]
  );
  const maliciousKey = malicious.map((extension) => extension.id).join(',');

  useEffect(() => {
    setBannerDismissed(false);
  }, [maliciousKey]);

  const counts = useMemo(() => {
    const base = effective.filter((extension) => !ui.hideBuiltin || !extension.isBuiltin);
    return {
      all: base.length,
      enabled: base.filter((extension) => extension.enabled).length,
      disabled: base.filter((extension) => !extension.enabled).length,
      updates: base.filter((extension) => extension.updateAvailable).length,
      builtin: effective.filter((extension) => extension.isBuiltin).length,
      flagged: base.filter((extension) => Boolean(extension.security)).length
    };
  }, [effective, ui.hideBuiltin]);

  const bulkIds = useMemo(
    () => extensions.filter((extension) => selected.has(extension.id)).map((extension) => extension.id),
    [extensions, selected]
  );

  const detail = effective.find((extension) => extension.id === detailId) ?? null;

  const run = (action: ExtensionAction, ids: string[]) => {
    if (ids.length === 0 || busy) {
      return;
    }
    setBusy('Working…');
    postToHost({ type: 'action', requestId: makeId(), action, ids });
  };

  const requestUninstall = (ids: string[]) => {
    if (ids.length > 0) {
      setConfirmIds(ids);
    }
  };

  const confirmUninstall = () => {
    if (confirmIds) {
      run('uninstall', confirmIds);
      setConfirmIds(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAll = () => {
    const allSelected = visible.length > 0 && visible.every((extension) => selected.has(extension.id));
    setSelected((previous) => {
      const next = new Set(previous);
      if (allSelected) {
        visible.forEach((extension) => next.delete(extension.id));
      } else {
        visible.forEach((extension) => next.add(extension.id));
      }
      return next;
    });
  };

  const checkUpdates = () => {
    if (busy) {
      return;
    }
    setBusy('Checking for updates…');
    postToHost({ type: 'checkUpdates', requestId: makeId() });
  };

  const refresh = () => {
    setBusy('Refreshing…');
    postToHost({ type: 'refresh' });
  };

  const exportJson = () => {
    setBusy('Exporting the list…');
    postToHost({ type: 'export', requestId: makeId(), format: 'json' });
  };

  const openExternal = (url: string) => postToHost({ type: 'openExternal', url });
  const openSettings = (id: string) => postToHost({ type: 'openSettings', id });

  const confirmExtensions = confirmIds
    ? effective.filter((extension) => confirmIds.includes(extension.id))
    : [];

  return (
    <div className="app">
      <Header
        summary={summary}
        busy={busy}
        versionsChecked={versionsChecked}
        onCheckUpdates={checkUpdates}
        onUpdateAll={() => run('updateAll', [])}
        onRefresh={refresh}
        onExport={exportJson}
      />
      {!bannerDismissed && (
        <SecurityBanner
          extensions={malicious}
          onReview={() => setUi((previous) => ({ ...previous, status: 'flagged' }))}
          onDismiss={() => setBannerDismissed(true)}
        />
      )}
      <Toolbar
        ui={ui}
        counts={counts}
        visibleCount={visible.length}
        onChange={(patch) => setUi((previous) => ({ ...previous, ...patch }))}
      />
      <div className="main">
        <div className="content">
          <ExtensionTable
            extensions={visible}
            loading={loading}
            selected={selected}
            busy={Boolean(busy)}
            onToggleSelect={toggleSelect}
            onToggleAll={toggleAll}
            onOpenDetail={(id) => setDetailId(id)}
            onAction={run}
            onUninstall={requestUninstall}
            onOpenExternal={openExternal}
          />
        </div>
        {detail && (
          <DetailDrawer
            extension={detail}
            busy={Boolean(busy)}
            onClose={() => setDetailId(null)}
            onAction={run}
            onUninstall={requestUninstall}
            onOpenExternal={openExternal}
            onOpenSettings={openSettings}
          />
        )}
      </div>
      {bulkIds.length > 0 && (
        <div className="bulkbar">
          <span className="bulk-count">Selected {bulkIds.length}</span>
          <button className="btn btn-secondary btn-small" onClick={() => run('update', bulkIds)}>
            Update
          </button>
          <button className="btn btn-secondary btn-small" onClick={() => run('disable', bulkIds)}>
            Disable (open Extensions view)
          </button>
          <button className="btn btn-danger btn-small" onClick={() => requestUninstall(bulkIds)}>
            Uninstall
          </button>
          <button className="btn btn-ghost btn-small" onClick={() => setSelected(new Set())}>
            Clear selection
          </button>
        </div>
      )}
      {confirmIds && (
        <ConfirmDialog
          extensions={confirmExtensions}
          onCancel={() => setConfirmIds(null)}
          onConfirm={confirmUninstall}
        />
      )}
      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
