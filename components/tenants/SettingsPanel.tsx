'use client';

import type { TenantLimits } from '@/lib/contract';
import type { TenantUsage } from '@/lib/platform';
import type { DraftProps } from './FeaturesPanel';
import { Avatar, Section, inputClass, labelClass, readableOn } from './ui';

const toNullable = (value: string) => (value.trim() === '' ? null : value);

function Help({ error, hint }: { error?: string; hint?: string }) {
  if (error) return <p className="mt-1.5 text-xs text-red-300">{error}</p>;
  return hint ? <p className="mt-1.5 text-xs text-gray-600">{hint}</p> : null;
}

function TextInput({ id, label, value, onChange, error, hint, placeholder, mono, type = 'text', className = '' }: {
  id: string;
  label: string;
  value: string | null;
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
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} ${mono ? 'font-mono' : ''}`}
      />
      <Help error={error} hint={hint} />
    </div>
  );
}

const LIMITS: Array<{ key: keyof TenantLimits; label: string; min: number; step?: string; unit?: string; used?: keyof TenantUsage }> = [
  { key: 'maxStaff', label: 'Staff', min: 1, used: 'members' },
  { key: 'maxMenuItems', label: 'Menu items', min: 1, used: 'menuItems' },
  { key: 'maxTables', label: 'Tables', min: 1, used: 'tables' },
  { key: 'maxActiveEvents', label: 'Live events', min: 0 },
  { key: 'maxActiveDeals', label: 'Live deals', min: 0 },
  { key: 'storageGb', label: 'Storage (GB)', min: 0.5, step: '0.5', unit: ' GB', used: 'storageGb' },
];

export function SettingsPanel({ draft, update, issue, usage }: DraftProps & { usage: TenantUsage }) {
  const b = draft.branding;
  const l = draft.locale;
  const validColor = /^#[0-9A-Fa-f]{6}$/.test(b.primaryColor);

  return (
    <div className="space-y-6">
      <Section title="Branding" description="How the venue appears in the vendor app, the Kohedha app and the booking page.">
        <div className="mb-6 flex items-center gap-4 rounded-xl bg-kohedha-dark/50 p-4">
          {b.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
          ) : (
            <Avatar name={b.displayName || 'Venue'} color={validColor ? b.primaryColor : null} />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">{b.displayName || 'Display name'}</p>
            <p className="truncate text-sm text-gray-500">{b.tagline || 'Tagline'}</p>
          </div>
          <span
            className="hidden rounded-lg px-3 py-1.5 text-xs font-semibold sm:inline-block"
            style={validColor ? { background: b.primaryColor, color: readableOn(b.primaryColor) } : { background: '#333', color: '#fff' }}
          >
            Book a table
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <TextInput id="displayName" label="Display name" value={b.displayName} error={issue('branding.displayName')}
            onChange={(v) => update((d) => { d.branding.displayName = v; })} />
          <TextInput id="shortName" label="Short name" value={b.shortName} error={issue('branding.shortName')}
            hint="Used where space is tight." onChange={(v) => update((d) => { d.branding.shortName = v; })} />
          <TextInput id="tagline" label="Tagline" className="sm:col-span-2" value={b.tagline} error={issue('branding.tagline')}
            onChange={(v) => update((d) => { d.branding.tagline = v; })} />
          <TextInput id="logoUrl" label="Logo URL" type="url" placeholder="https://..." value={b.logoUrl}
            error={issue('branding.logoUrl')} hint="An https link to a PNG, JPG or WebP."
            onChange={(v) => update((d) => { d.branding.logoUrl = toNullable(v); })} />
          <div>
            <label htmlFor="primaryColor" className={labelClass}>Brand colour</label>
            <div className="flex items-center gap-2">
              <label
                className="relative h-[42px] w-[42px] shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/10"
                style={{ background: validColor ? b.primaryColor : '#000' }}
              >
                <input
                  type="color"
                  aria-label="Pick brand colour"
                  value={validColor ? b.primaryColor : '#000000'}
                  onChange={(e) => update((d) => { d.branding.primaryColor = e.target.value.toUpperCase(); })}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
              <input
                id="primaryColor"
                className={`${inputClass} font-mono`}
                value={b.primaryColor}
                onChange={(e) => update((d) => { d.branding.primaryColor = e.target.value; })}
              />
            </div>
            <Help error={issue('branding.primaryColor')} />
          </div>
        </div>
      </Section>

      <Section title="Contact" description="Shown to customers on the venue’s page.">
        <div className="grid gap-5 sm:grid-cols-3">
          <TextInput id="supportEmail" label="Email" type="email" value={b.supportEmail} error={issue('branding.supportEmail')}
            onChange={(v) => update((d) => { d.branding.supportEmail = toNullable(v); })} />
          <TextInput id="supportPhone" label="Phone" placeholder="+94 77 123 4567" value={b.supportPhone}
            error={issue('branding.supportPhone')} onChange={(v) => update((d) => { d.branding.supportPhone = toNullable(v); })} />
          <TextInput id="whatsappNumber" label="WhatsApp" placeholder="+94771234567" mono value={b.whatsappNumber}
            error={issue('branding.whatsappNumber')} hint="Customers can message the venue from the app."
            onChange={(v) => update((d) => { d.branding.whatsappNumber = toNullable(v); })} />
        </div>
      </Section>

      <Section title="Region" description="Currency and time zone for prices, booking slots and deal times.">
        <div className="grid gap-5 sm:grid-cols-3">
          <TextInput id="currency" label="Currency" mono hint="ISO 4217, e.g. LKR" value={l.currency} error={issue('locale.currency')}
            onChange={(v) => update((d) => { d.locale.currency = v.toUpperCase(); })} />
          <TextInput id="timezone" label="Time zone" mono hint="e.g. Asia/Colombo" value={l.timezone} error={issue('locale.timezone')}
            onChange={(v) => update((d) => { d.locale.timezone = v; })} />
          <TextInput id="locale" label="Number and date format" mono hint="e.g. en-LK" value={l.locale} error={issue('locale.locale')}
            onChange={(v) => update((d) => { d.locale.locale = v; })} />
        </div>
      </Section>

      <Section title="Plan limits" description="The vendor can’t add more than these.">
        <div className="grid gap-5 sm:grid-cols-3">
          {LIMITS.map(({ key, label, min, step, unit = '', used }) => {
            const value = draft.limits[key];
            const usedValue = used ? usage[used] : undefined;
            const below = usedValue !== undefined && Number.isFinite(value) && value < usedValue;
            const error = issue(`limits.${key}`);
            return (
              <div key={key}>
                <label htmlFor={`limit-${key}`} className={labelClass}>{label}</label>
                <input
                  id={`limit-${key}`}
                  type="number"
                  min={min}
                  step={step ?? '1'}
                  className={inputClass}
                  value={Number.isFinite(value) ? value : ''}
                  onChange={(e) => update((d) => { d.limits[key] = e.target.value === '' ? NaN : Number(e.target.value); })}
                />
                {error ? (
                  <p className="mt-1.5 text-xs text-red-300">{error}</p>
                ) : usedValue !== undefined ? (
                  <p className={`mt-1.5 text-xs ${below ? 'text-kohedha-yellow' : 'text-gray-600'}`}>
                    {below ? `Below what they use now (${usedValue}${unit}). New ones will be blocked.` : `Using ${usedValue}${unit}`}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
