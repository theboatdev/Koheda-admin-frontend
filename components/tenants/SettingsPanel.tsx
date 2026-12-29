'use client';

import { useEffect, useState } from 'react';
import type { ConfigIssue, TenantLimits } from '@/lib/contract';
import { PlatformError, platform, useLoad, type TenantProfile, type TenantProfileUpdate, type TenantUsage } from '@/lib/platform';
import type { DraftProps } from './FeaturesPanel';
import { Notice, Section, Skeleton, ghostButton, inputClass, labelClass, primaryButton } from './ui';

function Help({ error, hint }: { error?: string; hint?: string }) {
  if (error) return <p className="mt-1.5 text-xs text-red-300">{error}</p>;
  return hint ? <p className="mt-1.5 text-xs text-gray-600">{hint}</p> : null;
}

function TextInput({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  mono,
  type = 'text',
  className = '',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  mono?: boolean;
  type?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} ${mono ? 'font-mono' : ''}`}
      />
      <Help error={error} hint={hint} />
    </div>
  );
}

const BUSINESS_CATEGORIES = [
  { value: 'cafe', label: 'Cafe' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'pub', label: 'Pub' },
  { value: 'bar', label: 'Bar' },
] as const;

const LIMITS: Array<{ key: keyof TenantLimits; label: string; min: number; used: keyof TenantUsage }> = [
  { key: 'maxStaff', label: 'Staff', min: 1, used: 'members' },
  { key: 'maxMenuItems', label: 'Menu items', min: 1, used: 'menuItems' },
  { key: 'maxTables', label: 'Tables', min: 1, used: 'tables' },
  { key: 'maxActiveEvents', label: 'Live events', min: 0, used: 'activeEvents' },
  { key: 'maxActiveDeals', label: 'Live deals', min: 0, used: 'activeDeals' },
];

type ProfileForm = TenantProfileUpdate;

const toForm = (p: TenantProfile): ProfileForm => ({
  name: p.name,
  slug: p.slug,
  vendorMobile: p.vendorMobile,
  businessCategory: p.businessCategory,
  businessRegistrationNo: p.businessRegistrationNo,
  website: p.website,
  description: p.description,
  location: { ...p.location },
});

export function SettingsPanel({
  tenantId,
  draft,
  update,
  issue,
  usage,
  onProfileSaved,
}: DraftProps & {
  tenantId: string;
  usage: TenantUsage;
  onProfileSaved: () => void;
}) {
  const loaded = useLoad(() => platform.getProfile(tenantId), [tenantId]);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [profileIssues, setProfileIssues] = useState<ConfigIssue[]>([]);

  useEffect(() => {
    if (loaded.data) {
      setForm(toForm(loaded.data));
      setProfileIssues([]);
      setSaveError('');
    }
  }, [loaded.data]);

  const savedForm = loaded.data ? toForm(loaded.data) : null;
  const profileDirty = form !== null && savedForm !== null && JSON.stringify(form) !== JSON.stringify(savedForm);
  const profileIssue = (path: string) => profileIssues.find((i) => i.path === path)?.message;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSaveError('');
    setProfileIssues([]);
    try {
      const updated = await platform.updateProfile(tenantId, form);
      setForm(toForm(updated));
      loaded.reload();
      onProfileSaved();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save venue settings');
      if (err instanceof PlatformError) setProfileIssues(err.issues);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={saveProfile} noValidate className="space-y-6">
        <Section
          title="Venue profile"
          description="Synced directly with the venue’s workspace, vendor dashboard, Clerk organization and mobile listing."
          actions={
            profileDirty && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (savedForm) setForm(savedForm);
                    setProfileIssues([]);
                    setSaveError('');
                  }}
                  className={ghostButton}
                >
                  Reset
                </button>
                <button type="submit" disabled={saving} className={primaryButton}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            )
          }
        >
          {loaded.error ? (
            <Notice>{loaded.error}</Notice>
          ) : !form ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : (
            <div className="space-y-6">
              {saveError && <Notice>{saveError}</Notice>}

              <div className="grid gap-5 sm:grid-cols-2">
                <TextInput
                  id="venueName"
                  label="Venue name"
                  value={form.name}
                  error={profileIssue('name')}
                  hint="Updates the venue name everywhere (admin, vendor app, Clerk org & mobile app)."
                  onChange={(v) => setForm({ ...form, name: v })}
                />
                <TextInput
                  id="venueSlug"
                  label="URL slug"
                  mono
                  value={form.slug}
                  error={profileIssue('slug')}
                  hint="Lowercase letters, numbers and hyphens."
                  onChange={(v) => setForm({ ...form, slug: v })}
                />
                <div>
                  <label htmlFor="businessCategory" className={labelClass}>Business category</label>
                  <select
                    id="businessCategory"
                    value={form.businessCategory}
                    onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select a category</option>
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                    {form.businessCategory && !BUSINESS_CATEGORIES.some((c) => c.value === form.businessCategory) && (
                      <option value={form.businessCategory}>{form.businessCategory}</option>
                    )}
                  </select>
                  <Help error={profileIssue('businessCategory')} />
                </div>
                <TextInput
                  id="businessRegistrationNo"
                  label="Business registration no."
                  placeholder="Optional"
                  value={form.businessRegistrationNo}
                  error={profileIssue('businessRegistrationNo')}
                  onChange={(v) => setForm({ ...form, businessRegistrationNo: v })}
                />
                <TextInput
                  id="vendorMobile"
                  label="Contact phone"
                  placeholder="+94 77 123 4567"
                  value={form.vendorMobile}
                  error={profileIssue('vendorMobile')}
                  onChange={(v) => setForm({ ...form, vendorMobile: v })}
                />
                <TextInput
                  id="website"
                  label="Website"
                  type="url"
                  placeholder="https://..."
                  value={form.website}
                  error={profileIssue('website')}
                  onChange={(v) => setForm({ ...form, website: v })}
                />
                <div className="sm:col-span-2">
                  <label htmlFor="description" className={labelClass}>Description</label>
                  <textarea
                    id="description"
                    rows={3}
                    value={form.description}
                    placeholder="Short description shown on the venue’s listing"
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className={`${inputClass} resize-y`}
                  />
                  <Help error={profileIssue('description')} />
                </div>
              </div>

              <div className="border-t border-white/[0.06] pt-6">
                <h3 className="mb-4 text-sm font-semibold text-white">Location</h3>
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextInput
                    id="streetAddress"
                    label="Street address"
                    className="sm:col-span-2"
                    value={form.location.streetAddress}
                    error={profileIssue('location.streetAddress')}
                    onChange={(v) => setForm({ ...form, location: { ...form.location, streetAddress: v } })}
                  />
                  <TextInput
                    id="city"
                    label="City"
                    value={form.location.city}
                    error={profileIssue('location.city')}
                    onChange={(v) => setForm({ ...form, location: { ...form.location, city: v } })}
                  />
                  <TextInput
                    id="district"
                    label="District"
                    value={form.location.district}
                    error={profileIssue('location.district')}
                    onChange={(v) => setForm({ ...form, location: { ...form.location, district: v } })}
                  />
                  <TextInput
                    id="postalCode"
                    label="Postal code"
                    value={form.location.postalCode}
                    error={profileIssue('location.postalCode')}
                    onChange={(v) => setForm({ ...form, location: { ...form.location, postalCode: v } })}
                  />
                  <TextInput
                    id="country"
                    label="Country"
                    value={form.location.country}
                    error={profileIssue('location.country')}
                    onChange={(v) => setForm({ ...form, location: { ...form.location, country: v } })}
                  />
                </div>
              </div>
            </div>
          )}
        </Section>
      </form>

      <Section title="Plan limits" description="Enforced for this venue. Publish your changes below to apply.">
        <div className="grid gap-5 sm:grid-cols-3">
          {LIMITS.map(({ key, label, min, used }) => {
            const value = draft.limits[key];
            const usedValue = usage[used] ?? 0;
            const below = Number.isFinite(value) && value < usedValue;
            const error = issue(`limits.${key}`);
            return (
              <div key={key}>
                <label htmlFor={`limit-${key}`} className={labelClass}>{label}</label>
                <input
                  id={`limit-${key}`}
                  type="number"
                  min={min}
                  step="1"
                  className={inputClass}
                  value={Number.isFinite(value) ? value : ''}
                  onChange={(e) => update((d) => { d.limits[key] = e.target.value === '' ? NaN : Number(e.target.value); })}
                />
                {error ? (
                  <p className="mt-1.5 text-xs text-red-300">{error}</p>
                ) : (
                  <p className={`mt-1.5 text-xs ${below ? 'text-kohedha-yellow' : 'text-gray-600'}`}>
                    {below ? `Below current usage (${usedValue}). New additions will be blocked.` : `Using ${usedValue}`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
