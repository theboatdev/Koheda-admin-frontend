'use client';

import { useState } from 'react';
import { platform, useLoad, type PlatformSettings } from '@/lib/platform';
import { Notice, Section, Skeleton, formatDate } from '@/components/tenants/ui';

export default function SettingsPage() {
  const loaded = useLoad(() => platform.getSettings(), []);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<PlatformSettings | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const settings = saved ?? loaded.data;
  const enabled = settings?.allowCrossVenueInvitations ?? false;

  const toggleCrossVenue = async () => {
    const next = !enabled;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await platform.updateSettings({ allowCrossVenueInvitations: next });
      setSaved(updated);
      setMessage(
        next
          ? 'Cross-venue invitations are now ON. Owners and admins can invite users who already belong to another venue.'
          : 'Cross-venue invitations are now OFF. Users who already belong to another venue can no longer be invited.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-white">Platform Settings</h1>
        <p className="mt-1 text-sm text-gray-400">Global controls that apply across all venues on Kohedha.</p>
      </div>

      <div className="space-y-6">
        {(error || loaded.error) && <Notice>{error || loaded.error}</Notice>}
        {message && <Notice tone="info">{message}</Notice>}

        {loaded.loading && !settings ? (
          <Skeleton className="h-44" />
        ) : (
          <Section
            title="Access & invitations"
            description="Control whether a user can be invited to access more than one venue."
          >
            <div className="flex flex-col gap-4 rounded-xl bg-kohedha-dark/50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-semibold text-white">Allow cross-venue invitations</p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      enabled
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-white/10 text-gray-400'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-400">
                  {enabled
                    ? 'Venue owners and admins can invite users who already own or belong to another venue. Those users can switch between venues with the same account.'
                    : 'Blocked: no one can invite a user who already owns or belongs to another venue, and new venues cannot be assigned to an existing venue member.'}
                </p>
                {settings?.updatedAt && (
                  <p className="mt-2 text-xs text-gray-500">
                    Last updated {formatDate(settings.updatedAt)}
                    {settings.updatedBy?.name ? ` by ${settings.updatedBy.name}` : ''}
                  </p>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Allow cross-venue invitations"
                disabled={saving}
                onClick={() => void toggleCrossVenue()}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none focus:ring-4 focus:ring-kohedha-yellow/15 disabled:cursor-not-allowed disabled:opacity-50 ${
                  enabled
                    ? 'border-kohedha-yellow bg-kohedha-yellow'
                    : 'border-white/15 bg-kohedha-light-gray'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    enabled ? 'translate-x-6 bg-kohedha-dark' : 'translate-x-1 bg-gray-300'
                  }`}
                />
              </button>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}
