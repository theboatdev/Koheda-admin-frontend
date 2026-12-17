'use client';

import type { ModuleKey, PlatformMeta, TenantConfig } from '@/lib/contract';
import { PAYMENT_PROVIDERS } from '@/lib/contract';
import { Section, Switch, inputClass, labelClass } from './ui';

export interface DraftProps {
  draft: TenantConfig;
  update: (mutate: (draft: TenantConfig) => void) => void;
  /** First validation message at a path such as `modules.bookings.maxPartySize`. */
  issue: (path: string) => string | undefined;
}

/** Features that need `key` on, directly or through another feature. */
function dependentsOf(meta: PlatformMeta, key: ModuleKey): ModuleKey[] {
  const direct = meta.modules.filter((m) => m.requires.includes(key)).map((m) => m.key);
  return [...new Set(direct.flatMap((d) => [d, ...dependentsOf(meta, d)]))];
}

/** Features `key` needs on, directly or through another feature. */
function requirementsOf(meta: PlatformMeta, key: ModuleKey): ModuleKey[] {
  const direct = meta.modules.find((m) => m.key === key)?.requires ?? [];
  return [...new Set(direct.flatMap((r) => [r, ...requirementsOf(meta, r)]))];
}

export function FeaturesPanel({ meta, draft, update, issue }: DraftProps & { meta: PlatformMeta }) {
  const labelOf = (key: ModuleKey) => meta.modules.find((m) => m.key === key)?.label ?? key;

  // Keeps the config valid: on turns on what a feature needs; off turns off what needs it.
  const toggle = (key: ModuleKey, enabled: boolean) =>
    update((d) => {
      const affected = enabled ? requirementsOf(meta, key) : dependentsOf(meta, key);
      for (const k of [key, ...affected]) d.modules[k].enabled = enabled;
    });

  const enabledCount = meta.modules.filter((m) => draft.modules[m.key].enabled).length;

  return (
    <Section
      padded={false}
      title="Features"
      description={`${enabledCount} of ${meta.modules.length} on. A feature that’s off disappears from the vendor app.`}
    >
      <ul className="divide-y divide-white/[0.06]">
        {meta.modules.map((mod) => {
          const key = mod.key;
          const enabled = draft.modules[key].enabled;
          const error = issue(`modules.${key}.enabled`);
          const dependents = dependentsOf(meta, key).filter((k) => draft.modules[k].enabled);
          return (
            <li key={key} className={`px-6 py-4 transition-colors ${error ? 'bg-kohedha-red/[0.04]' : ''}`}>
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className={`font-medium transition-colors ${enabled ? 'text-white' : 'text-gray-400'}`}>{mod.label}</p>
                  <p className="mt-0.5 text-sm text-gray-500">{mod.description}</p>
                  {(mod.requires.length > 0 || (enabled && dependents.length > 0)) && (
                    <p className="mt-1.5 text-xs text-gray-600">
                      {mod.requires.length > 0 && <>Needs {mod.requires.map(labelOf).join(', ')}. </>}
                      {enabled && dependents.length > 0 && <>Turning it off also turns off {dependents.map(labelOf).join(', ')}.</>}
                    </p>
                  )}
                  {error && <p className="mt-1.5 text-xs text-red-300">{error}</p>}
                </div>
                <Switch label={mod.label} checked={enabled} onChange={(checked) => toggle(key, checked)} />
              </div>
              {enabled && <ModuleSettings moduleKey={key} draft={draft} update={update} issue={issue} />}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function NumberInput({ id, label, suffix, min, value, onChange, error, hint }: {
  id: string;
  label: string;
  suffix?: string;
  min: number;
  value: number;
  onChange: (value: number) => void;
  error?: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type="number"
          min={min}
          className={`${inputClass} ${suffix ? 'pr-24' : ''}`}
          value={Number.isFinite(value) ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-gray-600">{suffix}</span>
        )}
      </div>
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : hint && <p className="mt-1.5 text-xs text-gray-600">{hint}</p>}
    </div>
  );
}

function OptionRow({ label, description, checked, onChange }: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm text-gray-300">{label}</p>
        {description && <p className="text-xs text-gray-600">{description}</p>}
      </div>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

function ModuleSettings({ moduleKey, draft, update, issue }: DraftProps & { moduleKey: ModuleKey }) {
  const m = draft.modules;
  const wrap = (children: React.ReactNode) => (
    <div className="mt-4 space-y-4 rounded-xl bg-kohedha-dark/50 p-4 animate-fade-in">{children}</div>
  );

  switch (moduleKey) {
    case 'menu':
      return wrap(
        <OptionRow
          label="Customers can vote on dishes"
          description="Likes on menu items in the Kohedha app."
          checked={m.menu.allowItemVoting}
          onChange={(v) => update((d) => { d.modules.menu.allowItemVoting = v; })}
        />,
      );
    case 'bookings':
      return wrap(
        <>
          <OptionRow
            label="Public booking link"
            description="Customers can book through a shareable link, without the app."
            checked={m.bookings.publicBookingLink}
            onChange={(v) => update((d) => { d.modules.bookings.publicBookingLink = v; })}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberInput
              id="bookings-leadTimeHours"
              label="Book ahead"
              suffix="hours"
              min={0}
              value={m.bookings.leadTimeHours}
              onChange={(v) => update((d) => { d.modules.bookings.leadTimeHours = v; })}
              error={issue('modules.bookings.leadTimeHours')}
            />
            <NumberInput
              id="bookings-cancellationHours"
              label="Free cancellation"
              suffix="hours before"
              min={0}
              value={m.bookings.cancellationHours}
              onChange={(v) => update((d) => { d.modules.bookings.cancellationHours = v; })}
              error={issue('modules.bookings.cancellationHours')}
            />
            <NumberInput
              id="bookings-maxPartySize"
              label="Largest party"
              suffix="guests"
              min={1}
              value={m.bookings.maxPartySize}
              onChange={(v) => update((d) => { d.modules.bookings.maxPartySize = v; })}
              error={issue('modules.bookings.maxPartySize')}
            />
          </div>
        </>,
      );
    case 'onlinePayments':
      return wrap(
        <>
          <div>
            <p className={labelClass}>Payment providers</p>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_PROVIDERS.map(({ key, label }) => {
                const on = m.onlinePayments.providers.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      update((d) => {
                        const rest = d.modules.onlinePayments.providers.filter((p) => p !== key);
                        d.modules.onlinePayments.providers = on ? rest : [...rest, key];
                      })
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                      on ? 'border-kohedha-yellow/50 bg-kohedha-yellow/10 text-kohedha-yellow' : 'border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {issue('modules.onlinePayments.providers') && (
              <p className="mt-1.5 text-xs text-red-300">{issue('modules.onlinePayments.providers')}</p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberInput
              id="onlinePayments-depositPercent"
              label="Booking deposit"
              suffix="% of bill"
              min={0}
              value={m.onlinePayments.depositPercent}
              onChange={(v) => update((d) => { d.modules.onlinePayments.depositPercent = v; })}
              error={issue('modules.onlinePayments.depositPercent')}
              hint="0 means no deposit."
            />
          </div>
        </>,
      );
    case 'deals':
      return wrap(
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberInput
            id="deals-maxClaimsPerCustomer"
            label="Claims per customer"
            suffix="per deal"
            min={1}
            value={m.deals.maxClaimsPerCustomer}
            onChange={(v) => update((d) => { d.modules.deals.maxClaimsPerCustomer = v; })}
            error={issue('modules.deals.maxClaimsPerCustomer')}
          />
        </div>,
      );
    default:
      return null;
  }
}
