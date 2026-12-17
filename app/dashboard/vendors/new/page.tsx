'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ProvisioningTimeline } from '@/components/tenants/ProvisioningTimeline';
import {
  Avatar,
  Icon,
  Notice,
  PageNav,
  Section,
  Skeleton,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
} from '@/components/tenants/ui';
import type { ConfigIssue, ConfigTemplate, TenantLimits } from '@/lib/contract';
import { PlatformError, platform, useLoad, type ProvisioningJob } from '@/lib/platform';

const LIMIT_FIELDS: Array<{ key: keyof TenantLimits; label: string; min: number; step?: string }> = [
  { key: 'maxStaff', label: 'Staff', min: 1 },
  { key: 'maxMenuItems', label: 'Menu items', min: 1 },
  { key: 'maxTables', label: 'Tables', min: 1 },
  { key: 'maxActiveEvents', label: 'Live events', min: 0 },
  { key: 'maxActiveDeals', label: 'Live deals', min: 0 },
  { key: 'storageGb', label: 'Storage (GB)', min: 0.5, step: '0.5' },
];

/** Suggests a slug from the venue name; the backend decides whether it's valid. */
function slugify(name: string) {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
}

export default function NewTenantPage() {
  const meta = useLoad(() => platform.getMeta(), []);

  return (
    <div className="min-h-screen bg-kohedha-dark">
      <PageNav trail={[{ label: 'Vendors', href: '/dashboard/vendors' }, { label: 'Add vendor' }]} />
      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <header className="mb-8 animate-rise">
          <h1 className="text-3xl font-bold tracking-tight text-white">Add a vendor</h1>
          <p className="mt-1 text-gray-500">We set up its workspace and email the owner an invitation.</p>
        </header>
        {meta.error ? (
          <Notice>{meta.error}</Notice>
        ) : meta.data ? (
          <CreateForm templates={meta.data.templates} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <Skeleton className="h-96" />
            <Skeleton className="h-64" />
          </div>
        )}
      </main>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-xs text-red-300 animate-fade-in">{message}</p> : null;
}

function CreateForm({ templates }: { templates: ConfigTemplate[] }) {
  const router = useRouter();
  const defaultTemplate = templates.find((t) => t.key === 'sri-lanka-restaurant') ?? templates[0];
  const empty = { name: '', slug: '', template: defaultTemplate?.key ?? '', adminEmail: '', adminName: '' };
  const [form, setForm] = useState(empty);
  const [slugEdited, setSlugEdited] = useState(false);
  const [limits, setLimits] = useState<TenantLimits>(() => ({ ...defaultTemplate!.config.limits }));
  const [showLimits, setShowLimits] = useState(false);
  const [error, setError] = useState('');
  const [issues, setIssues] = useState<ConfigIssue[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ tenantId: string; job: ProvisioningJob } | null>(null);

  const template = templates.find((t) => t.key === form.template) ?? defaultTemplate!;
  const enabledModules = Object.values(template.config.modules).filter((m) => m.enabled).length;
  const issueAt = (path: string) => issues.find((i) => i.path === path)?.message;
  const limitIssue = LIMIT_FIELDS.some(({ key }) => issueAt(`limits.${key}`));

  const pickTemplate = (key: string) => {
    const next = templates.find((t) => t.key === key);
    setForm({ ...form, template: key });
    if (next) setLimits({ ...next.config.limits });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIssues([]);
    setSubmitting(true);
    try {
      const res = await platform.createTenant({ ...form, adminName: form.adminName.trim() || undefined, limits });
      setResult({ tenantId: res.tenant.id, job: res.job });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the vendor');
      if (err instanceof PlatformError) {
        setIssues(err.issues);
        if (err.issues.some((i) => i.path.startsWith('limits.'))) setShowLimits(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const failed = result.job.status === 'failed';
    return (
      <div className="mx-auto max-w-xl animate-pop">
        <Section>
          <div className="flex flex-col items-center pb-2 pt-4 text-center">
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                failed ? 'bg-kohedha-red/15 text-red-300' : 'bg-emerald-400/15 text-emerald-300'
              }`}
            >
              {failed ? Icon.info : <span className="scale-[2]">{Icon.check}</span>}
            </span>
            <h2 className="mt-4 text-xl font-semibold text-white">{failed ? 'Setup stopped' : `${form.name} is ready`}</h2>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {failed
                ? 'Open the venue and try again. Steps that already finished won’t run twice.'
                : `We emailed ${form.adminEmail} an invitation to sign in as the owner.`}
            </p>
          </div>
          <div className="mt-6 rounded-xl bg-kohedha-dark/50 p-4">
            <ProvisioningTimeline steps={result.job.steps} />
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button className={primaryButton} onClick={() => router.push(`/dashboard/vendors/${result.tenantId}`)}>
              Open venue
            </button>
            <button
              className={secondaryButton}
              onClick={() => {
                setResult(null);
                setForm(empty);
                setLimits({ ...defaultTemplate!.config.limits });
                setSlugEdited(false);
              }}
            >
              Add another
            </button>
          </div>
        </Section>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6 animate-rise [animation-delay:60ms]">
        {error && <Notice>{error}</Notice>}

        <Section title="Venue" description="The link name appears in public links, like the booking page.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="name" className={labelClass}>Venue name</label>
              <input
                id="name"
                autoFocus
                className={inputClass}
                placeholder="Ministry of Crab"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value, slug: slugEdited ? form.slug : slugify(e.target.value) })}
              />
              <FieldError message={issueAt('name')} />
            </div>
            <div>
              <label htmlFor="slug" className={labelClass}>Link name</label>
              <input
                id="slug"
                className={`${inputClass} font-mono`}
                placeholder="ministry-of-crab"
                value={form.slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setForm({ ...form, slug: e.target.value });
                }}
              />
              <p className="mt-1.5 text-xs text-gray-600">Filled in from the name. Lowercase letters, numbers and dashes.</p>
              <FieldError message={issueAt('slug')} />
            </div>
            <div>
              <label htmlFor="template" className={labelClass}>Starting setup</label>
              <select id="template" className={inputClass} value={form.template} onChange={(e) => pickTemplate(e.target.value)}>
                {templates.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-gray-600">{template.description}</p>
            </div>
          </div>
        </Section>

        <Section title="Owner" description="They get an email invitation and manage their own staff from the vendor app.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="adminEmail" className={labelClass}>Email</label>
              <input
                id="adminEmail"
                type="email"
                className={inputClass}
                placeholder="owner@venue.lk"
                value={form.adminEmail}
                onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
              />
              <FieldError message={issueAt('adminEmail')} />
            </div>
            <div>
              <label htmlFor="adminName" className={labelClass}>
                Name <span className="text-gray-600">(optional)</span>
              </label>
              <input
                id="adminName"
                className={inputClass}
                placeholder="Dilshan Perera"
                value={form.adminName}
                onChange={(e) => setForm({ ...form, adminName: e.target.value })}
              />
            </div>
          </div>
        </Section>

        <Section padded={false}>
          <button
            type="button"
            onClick={() => setShowLimits(!showLimits)}
            aria-expanded={showLimits}
            className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
          >
            <span>
              <span className="block text-base font-semibold text-white">Plan limits</span>
              <span className="mt-0.5 block text-sm text-gray-500">
                {limits.maxStaff} staff · {limits.maxMenuItems} menu items · {limits.maxTables} tables
                {limitIssue && <span className="text-red-300"> · needs a fix</span>}
              </span>
            </span>
            <span className={`text-gray-500 transition-transform duration-200 ${showLimits ? 'rotate-90' : ''}`}>{Icon.chevron}</span>
          </button>
          {showLimits && (
            <div className="grid gap-5 border-t border-white/[0.06] px-6 py-5 sm:grid-cols-3 animate-fade-in">
              {LIMIT_FIELDS.map(({ key, label, min, step }) => (
                <div key={key}>
                  <label htmlFor={key} className={labelClass}>{label}</label>
                  <input
                    id={key}
                    type="number"
                    min={min}
                    step={step ?? '1'}
                    className={inputClass}
                    value={Number.isFinite(limits[key]) ? limits[key] : ''}
                    onChange={(e) => setLimits({ ...limits, [key]: e.target.value === '' ? NaN : Number(e.target.value) })}
                  />
                  <FieldError message={issueAt(`limits.${key}`)} />
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 animate-rise [animation-delay:120ms]">
        <Section>
          <div className="flex items-center gap-3">
            <Avatar name={form.name || 'New venue'} color={template.config.branding.primaryColor} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{form.name || 'New venue'}</p>
              <p className="truncate font-mono text-xs text-gray-500">{form.slug || 'link-name'}</p>
            </div>
          </div>
          <ul className="mt-5 space-y-3 text-sm">
            {[
              ['Its own workspace and database', null],
              [`${enabledModules} features on`, template.label],
              [`${template.config.locale.currency} · ${template.config.locale.timezone}`, null],
              ['Owner, Manager and Staff roles', null],
              [form.adminEmail ? `Invite for ${form.adminEmail}` : 'An owner invitation', null],
            ].map(([text, sub]) => (
              <li key={text} className="flex gap-2.5">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-kohedha-yellow/15 text-kohedha-yellow">
                  {Icon.check}
                </span>
                <span className="min-w-0 break-words text-gray-300">
                  {text}
                  {sub && <span className="block text-xs text-gray-600">from {sub}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Section>
        <button type="submit" disabled={submitting} className={`${primaryButton} h-11 w-full`}>
          {submitting ? 'Setting up…' : 'Add vendor'}
        </button>
        <Link href="/dashboard/vendors" className={`${ghostButton} w-full`}>
          Cancel
        </Link>
      </aside>
    </form>
  );
}
