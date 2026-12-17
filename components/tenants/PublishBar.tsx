'use client';

import { useState } from 'react';
import type { ConfigChange, ConfigValidation, TenantConfig } from '@/lib/contract';
import { platform } from '@/lib/platform';
import { Modal, Notice, ghostButton, inputClass, labelClass, primaryButton } from './ui';

const show = (value: unknown) => {
  if (value === undefined || value === null) return '—';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
  return String(value);
};

/** `modules.bookings.maxPartySize` → "Bookings › Max party size". */
function readablePath(path: string) {
  const words = path
    .split('.')
    .filter((p) => p !== 'modules' && p !== 'enabled')
    .map((p) =>
      p
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .replace(/\b(ai|csv|url|gb)\b/g, (w) => w.toUpperCase()),
    );
  if (words.length === 0) return path;
  return words.map((w, i) => (i === 0 || i === words.length - 1 ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' › ');
}

export function ChangeList({ changes }: { changes: ConfigChange[] }) {
  if (changes.length === 0) return <p className="text-sm text-gray-500">No changes.</p>;
  return (
    <ul className="divide-y divide-white/[0.06] text-sm">
      {changes.map((c) => (
        <li key={`${c.path}:${c.kind}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
          <span className="text-gray-300" title={c.path}>{readablePath(c.path)}</span>
          {c.kind === 'changed' ? (
            <span className="text-gray-500">
              <span className="line-through decoration-gray-600">{show(c.before)}</span>
              <span className="mx-1.5 text-gray-600">→</span>
              <span className="font-medium text-kohedha-yellow">{show(c.after)}</span>
            </span>
          ) : (
            <span className="text-xs text-gray-500">{c.kind}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Floats at the bottom while the draft differs from the published settings.
 * "Review" asks the backend to check the draft; publishing makes the next version.
 */
export function PublishBar({ tenantId, draft, baseVersion, onIssues, onDiscard, onPublished }: {
  tenantId: string;
  draft: TenantConfig;
  baseVersion: number | null;
  onIssues: (issues: ConfigValidation['issues']) => void;
  onDiscard: () => void;
  onPublished: (version: number) => void;
}) {
  const [review, setReview] = useState<ConfigValidation | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const nextVersion = (baseVersion ?? 0) + 1;

  const check = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await platform.validateConfig(tenantId, draft);
      onIssues(result.issues);
      setReview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check the changes');
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!review?.config) return;
    setBusy(true);
    setError('');
    try {
      await platform.publishConfig(tenantId, review.config, note.trim(), baseVersion);
      onPublished(nextVersion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish');
      setBusy(false);
    }
  };

  const invalid = review && !review.valid;

  return (
    <>
      <div className="fixed inset-x-0 lg:left-64 bottom-0 z-30 px-4 pb-5">
        <div className="mx-auto max-w-3xl animate-rise rounded-2xl border border-white/10 bg-kohedha-light-gray/95 p-3 pl-5 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-kohedha-yellow" />
              <p className="truncate text-sm">
                <span className="font-semibold text-white">Unpublished changes</span>
                <span className="hidden text-gray-400 sm:inline"> · the venue keeps its current settings until you publish</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button className={ghostButton} disabled={busy} onClick={() => { onIssues([]); onDiscard(); }}>
                Discard
              </button>
              <button className={primaryButton} disabled={busy} onClick={check}>
                {busy && !review ? 'Checking…' : 'Review & publish'}
              </button>
            </div>
          </div>
          {invalid && (
            <p className="mt-2 border-t border-white/[0.06] pt-2 text-sm text-red-300 animate-fade-in">
              {review.issues.length === 1 ? 'One thing needs' : `${review.issues.length} things need`} fixing first. They’re marked in
              red on the form.
            </p>
          )}
          {error && !review && <p className="mt-2 text-sm text-red-300">{error}</p>}
        </div>
      </div>

      <Modal open={!!review?.valid} onClose={() => !busy && setReview(null)}>
        <h3 className="text-lg font-semibold text-white">Publish version {nextVersion}</h3>
        <p className="mt-1 text-sm text-gray-500">
          {review?.changes.length === 1 ? 'One change goes' : `${review?.changes.length ?? 0} changes go`} live for this venue right away.
        </p>
        <div className="mt-4 max-h-64 overflow-y-auto rounded-xl bg-kohedha-dark/60 px-4 py-2">
          <ChangeList changes={review?.changes ?? []} />
        </div>
        <div className="mt-5">
          <label htmlFor="publish-note" className={labelClass}>What changed and why</label>
          <input
            id="publish-note"
            autoFocus
            className={inputClass}
            placeholder="e.g. Turn on online payments for the December launch"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && note.trim().length >= 3 && !busy && void publish()}
          />
        </div>
        {error && <div className="mt-4"><Notice>{error}</Notice></div>}
        <div className="mt-6 flex justify-end gap-2">
          <button className={ghostButton} onClick={() => setReview(null)} disabled={busy}>Keep editing</button>
          <button className={primaryButton} onClick={publish} disabled={busy || note.trim().length < 3}>
            {busy ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </Modal>
    </>
  );
}
