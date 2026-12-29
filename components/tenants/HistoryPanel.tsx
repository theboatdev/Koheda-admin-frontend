'use client';

import { useState } from 'react';
import { platform, useLoad } from '@/lib/platform';
import { ChangeList } from './PublishBar';
import { ConfirmDialog, Icon, Notice, Section, Skeleton, formatDateTime, secondaryButton, timeAgo } from './ui';

/** Published settings versions, newest first. Restoring publishes an old version as the next one. */
export function HistoryPanel({ tenantId, activeVersion, onRestored }: {
  tenantId: string;
  activeVersion: number | null;
  onRestored: (version: number) => void;
}) {
  const versions = useLoad(() => platform.listConfigVersions(tenantId), [tenantId, activeVersion]);
  const [open, setOpen] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const restore = async () => {
    if (restoring === null) return;
    setBusy(true);
    setError('');
    try {
      await platform.restoreConfig(tenantId, restoring, activeVersion);
      const version = restoring;
      setRestoring(null);
      onRestored(version);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore');
    } finally {
      setBusy(false);
    }
  };

  if (versions.loading && !versions.data) return <Skeleton className="h-72" />;

  const list = versions.data ?? [];

  return (
    <Section padded={false} title="Settings history" description="Every published version. Restoring makes a new version, so nothing is lost.">
      {versions.error && <div className="px-6 pt-4"><Notice>{versions.error}</Notice></div>}
      <ol className="px-6 py-4">
        {list.map((v, i) => {
          const isActive = v.version === activeVersion;
          const expanded = open === v.version;
          return (
            <li key={v.version} className="relative flex gap-4 pb-5 last:pb-0">
              {i < list.length - 1 && <span className="absolute left-[15px] top-9 bottom-0 w-px bg-white/[0.08]" aria-hidden />}
              <span
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  isActive ? 'bg-kohedha-yellow text-kohedha-dark' : 'bg-white/5 text-gray-400'
                }`}
              >
                v{v.version}
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white">
                      {v.note || 'No note'}
                      {isActive && (
                        <span className="ml-2 rounded-full bg-emerald-400/10 px-2 py-0.5 align-middle text-[11px] font-medium text-emerald-300">
                          Live
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-600" title={formatDateTime(v.createdAt)}>
                      {v.createdBy.name} · {timeAgo(v.createdAt)}
                    </p>
                  </div>
                  {!isActive && (
                    <button className={`${secondaryButton} h-8 px-3 text-xs`} disabled={busy} onClick={() => setRestoring(v.version)}>
                      {Icon.history}
                      Restore
                    </button>
                  )}
                </div>
                {v.changes.length === 0 ? (
                  <p className="mt-2 text-xs text-gray-600">First version</p>
                ) : (
                <button
                  className="mt-2 flex items-center gap-1 text-xs text-gray-500 transition hover:text-gray-300"
                  onClick={() => setOpen(expanded ? null : v.version)}
                  aria-expanded={expanded}
                >
                  <span className={`transition-transform ${expanded ? 'rotate-90' : ''}`}>{Icon.chevron}</span>
                  {v.changes.length === 1 ? '1 change' : `${v.changes.length} changes`}
                </button>
                )}
                {expanded && (
                  <div className="mt-2 rounded-xl bg-kohedha-dark/60 px-4 py-2 animate-fade-in">
                    <ChangeList changes={v.changes} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <ConfirmDialog
        key={restoring ?? 'none'}
        open={restoring !== null}
        title={`Restore version ${restoring}?`}
        body={`Its settings are published again as version ${(activeVersion ?? 0) + 1} and go live right away.`}
        confirmLabel="Restore"
        busy={busy}
        error={error}
        onClose={() => {
          setRestoring(null);
          setError('');
        }}
        onConfirm={restore}
      />
    </Section>
  );
}
