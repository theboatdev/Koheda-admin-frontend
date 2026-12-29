'use client';

import { useState } from 'react';
import {
  Icon,
  Modal,
  Notice,
  ReviewPill,
  Section,
  Skeleton,
  formatDateTime,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  dangerButton,
  solidDangerButton,
} from '@/components/tenants/ui';
import { platform, useLoad } from '@/lib/platform';

const HINT: Record<string, string> = {
  pending: 'Still signing up. The venue appears here for review once the vendor submits it.',
  onboarding: 'The vendor is completing their profile and menu, then submits the venue for review.',
  in_review: 'Waiting for you. Approve to put the venue on the mobile map, or reject with a reason the vendor can act on.',
  approved: 'Approved.',
  rejected: 'Rejected. The vendor can make changes and submit again.',
};

/**
 * The venue's review: what the vendor has done, and Approve / Reject.
 * Approving puts the venue on the mobile map; rejecting takes it off and
 * emails the vendor the reason.
 */
export function ReviewPanel({ tenantId, onChanged, className = '' }: { tenantId: string; onChanged: (message: string) => void; className?: string }) {
  const review = useLoad(() => platform.getReview(tenantId), [tenantId]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const r = review.data;
  const status = r?.review.status;

  const act = async (kind: 'approve' | 'reject') => {
    setBusy(true);
    setError('');
    try {
      const result = kind === 'approve' ? await platform.approveReview(tenantId) : await platform.rejectReview(tenantId, reason.trim());
      setRejecting(false);
      setReason('');
      review.reload();
      onChanged(
        kind === 'approve'
          ? result.listing === 'live'
            ? `${result.name} is approved and live on the map`
            : `${result.name} is approved; it goes live once its profile is complete`
          : `${result.name} was rejected; the vendor has been told why`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      className={className}
      title={
        <span className="flex flex-wrap items-center gap-3">
          Review
          {status && <ReviewPill status={status} />}
          {r?.listing === 'live' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
              Live on the map
            </span>
          )}
        </span>
      }
      description={status ? HINT[status] : 'Loading…'}
      actions={
        r && (
          <>
            {status !== 'approved' && status !== 'pending' && (
              <button className={primaryButton} disabled={busy} onClick={() => act('approve')}>
                {Icon.check}
                Approve
              </button>
            )}
            {(status === 'in_review' || status === 'approved' || status === 'onboarding') && (
              <button className={dangerButton} disabled={busy} onClick={() => { setError(''); setRejecting(true); }}>
                {status === 'approved' ? 'Take off the map' : 'Reject'}
              </button>
            )}
          </>
        )
      }
    >
      {!r ? (
        review.error ? <Notice>{review.error}</Notice> : <Skeleton className="h-24" />
      ) : (
        <div className="space-y-4">
          <ul className="grid gap-3 sm:grid-cols-2">
            {r.checklist.map((item) => (
              <li
                key={item.key}
                className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                  !item.required ? 'border-white/[0.04] opacity-60' : item.done ? 'border-emerald-400/20 bg-emerald-400/[0.04]' : 'border-white/[0.06]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    item.done ? 'bg-emerald-400 text-kohedha-dark' : 'border border-white/15 text-transparent'
                  }`}
                >
                  {Icon.check}
                </span>
                <span className="min-w-0 text-sm">
                  <span className={item.done ? 'text-white' : 'text-gray-400'}>{item.label}</span>
                  <span className="block text-xs text-gray-500">
                    {!item.required
                      ? 'Not needed: feature is off'
                      : item.count !== undefined
                        ? `${item.count} menu item${item.count === 1 ? '' : 's'}`
                        : item.done
                          ? 'Complete'
                          : 'Not complete'}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {status === 'rejected' && r.review.reason && (
            <Notice tone="warning">
              <span className="font-medium">Reason sent to the vendor:</span> {r.review.reason}
            </Notice>
          )}
          {status === 'in_review' && !r.ready && (
            <Notice tone="warning">Some required items are no longer done. You can still approve, or reject and say what&apos;s missing.</Notice>
          )}
          {error && !rejecting && <Notice>{error}</Notice>}

          <p className="text-xs text-gray-500">
            {r.review.submittedAt && <>Submitted {formatDateTime(r.review.submittedAt)}</>}
            {r.review.submittedAt && r.review.reviewedAt && ' · '}
            {r.review.reviewedAt && (
              <>
                {status === 'rejected' ? 'Rejected' : 'Reviewed'} {formatDateTime(r.review.reviewedAt)}
                {r.review.reviewedBy && ` by ${r.review.reviewedBy.name}`}
              </>
            )}
          </p>
        </div>
      )}

      <Modal open={rejecting} onClose={() => !busy && setRejecting(false)}>
        <h3 className="text-lg font-semibold text-white">{status === 'approved' ? 'Take this venue off the map?' : 'Reject this venue?'}</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-400">
          The vendor gets an email with your reason and sees it in the vendor app. They can make changes and submit again.
        </p>
        <div className="mt-5">
          <label htmlFor="reject-reason" className={labelClass}>
            Reason
          </label>
          <textarea
            id="reject-reason"
            autoFocus
            rows={4}
            maxLength={1000}
            className={inputClass}
            placeholder="e.g. Add photos of the venue and at least a few menu items with prices."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {error && <div className="mt-4"><Notice>{error}</Notice></div>}
        <div className="mt-6 flex justify-end gap-2">
          <button className={ghostButton} disabled={busy} onClick={() => setRejecting(false)}>
            Cancel
          </button>
          <button className={solidDangerButton} disabled={busy || reason.trim().length < 5} onClick={() => act('reject')}>
            {busy ? 'Working…' : status === 'approved' ? 'Take off the map' : 'Reject'}
          </button>
        </div>
      </Modal>
    </Section>
  );
}
