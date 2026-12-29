'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TenantStatus } from '@/lib/contract';
import type { ReviewStatus } from '@/lib/platform';

/* Building blocks of the tenant pages: Kohedha's dark theme, yellow accent, soft motion. */

export const inputClass =
  'block w-full rounded-xl border border-white/10 bg-kohedha-dark/60 px-3.5 py-2.5 text-sm text-white placeholder-gray-600 transition focus:border-kohedha-yellow/60 focus:outline-none focus:ring-4 focus:ring-kohedha-yellow/10 disabled:opacity-50';
export const labelClass = 'mb-1.5 block text-xs font-medium text-gray-400';

const buttonBase =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40';
export const primaryButton = `${buttonBase} bg-kohedha-yellow text-kohedha-dark hover:brightness-95`;
export const secondaryButton = `${buttonBase} border border-white/10 text-gray-200 hover:border-white/20 hover:bg-white/5`;
export const ghostButton = `${buttonBase} text-gray-400 hover:bg-white/5 hover:text-white`;
export const dangerButton = `${buttonBase} text-kohedha-red hover:bg-kohedha-red/10`;
export const solidDangerButton = `${buttonBase} bg-kohedha-red text-white hover:brightness-110`;

/** The bar at the top of every admin page: where you are, with links back up. */
export function PageNav({ trail, action }: { trail: Array<{ label: string; href?: string }>; action?: React.ReactNode }) {
  const router = useRouter();
  return (
    <nav className="bg-kohedha-gray border-b border-kohedha-light-gray" aria-label="Breadcrumb">
      <div className="w-full px-4 sm:px-6 lg:px-10">
        <div className="flex justify-between items-center h-16 gap-4">
          <ol className="flex items-center gap-2 min-w-0 text-sm">
            {trail.map((item, i) => {
              const last = i === trail.length - 1;
              return (
                <li key={item.label} className={`flex items-center gap-2 ${last ? 'min-w-0' : 'shrink-0'}`}>
                  {i > 0 && <span className="text-gray-600">/</span>}
                  {item.href && !last ? (
                    <button onClick={() => router.push(item.href!)} className="text-gray-400 hover:text-white transition-colors">
                      {item.label}
                    </button>
                  ) : (
                    <span className={`truncate ${last ? 'text-white font-medium' : 'text-gray-400'}`}>{item.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
          {action}
        </div>
      </div>
    </nav>
  );
}

/** A soft panel with an optional heading row. */
export function Section({ title, description, actions, children, className = '', padded = true }: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={`rounded-2xl border border-white/[0.06] bg-kohedha-gray ${className}`}>
      {(title || actions) && (
        <header className={`flex flex-wrap items-start justify-between gap-3 ${padded ? 'px-6 pt-5' : 'px-6 py-5 border-b border-white/[0.06]'}`}>
          <div className="min-w-0">
            {title && <h3 className="text-base font-semibold text-white">{title}</h3>}
            {description && <p className="mt-0.5 text-sm text-gray-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={padded ? 'p-6 pt-4' : ''}>{children}</div>
    </section>
  );
}

const STATUS: Record<TenantStatus, { label: string; dot: string; text: string }> = {
  active: { label: 'Active', dot: 'bg-emerald-400', text: 'text-emerald-300' },
  provisioning: { label: 'Setting up', dot: 'bg-kohedha-yellow animate-pulse', text: 'text-kohedha-yellow' },
  suspended: { label: 'Suspended', dot: 'bg-kohedha-red', text: 'text-red-300' },
  archived: { label: 'Archived', dot: 'bg-gray-500', text: 'text-gray-400' },
};

export function StatusPill({ status }: { status: TenantStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export const statusLabel = (status: TenantStatus) => STATUS[status].label;

const REVIEW: Record<ReviewStatus, { label: string; dot: string; text: string }> = {
  pending: { label: 'Signing up', dot: 'bg-gray-500', text: 'text-gray-400' },
  onboarding: { label: 'Onboarding', dot: 'bg-sky-400', text: 'text-sky-300' },
  in_review: { label: 'In review', dot: 'bg-kohedha-yellow animate-pulse', text: 'text-kohedha-yellow' },
  approved: { label: 'Approved', dot: 'bg-emerald-400', text: 'text-emerald-300' },
  rejected: { label: 'Rejected', dot: 'bg-kohedha-red', text: 'text-red-300' },
};

/** Where the venue is in review, the step before it shows on the mobile map. */
export function ReviewPill({ status }: { status: ReviewStatus }) {
  const s = REVIEW[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export const reviewLabel = (status: ReviewStatus) => REVIEW[status].label;

/** Initials on a tinted square, the venue's stand-in logo. */
export function Avatar({ name, size = 'md', color }: { name: string; size?: 'sm' | 'md' | 'lg'; color?: string | null }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  const textOn = color && /^#[0-9a-f]{6}$/i.test(color) ? readableOn(color) : null;
  const dims = { sm: 'h-8 w-8 text-xs rounded-lg', md: 'h-11 w-11 text-sm rounded-xl', lg: 'h-16 w-16 text-xl rounded-2xl' }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-bold ${dims} ${textOn ? '' : 'bg-kohedha-yellow/10 text-kohedha-yellow'}`}
      style={textOn ? { background: color!, color: textOn } : undefined}
      aria-hidden
    >
      {initials || '•'}
    </span>
  );
}

/** Dark or white text, whichever reads better on a #RRGGBB background. */
export function readableOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return luminance > 0.55 ? '#0D0D0D' : '#FFFFFF';
}

export function Switch({ checked, onChange, disabled, label }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-kohedha-yellow/20 disabled:opacity-40 ${
        checked ? 'bg-kohedha-yellow' : 'bg-white/10'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full shadow transition-transform duration-200 ease-out ${
          checked ? 'translate-x-[22px] bg-kohedha-dark' : 'translate-x-0.5 bg-gray-300'
        }`}
      />
    </button>
  );
}

/** Underlined text tabs. */
export function Tabs<T extends string>({ tabs, value, onChange }: {
  tabs: Array<{ key: T; label: string; badge?: boolean }>;
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-white/[0.06]" role="tablist">
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={`relative shrink-0 px-4 py-3 text-sm font-medium transition-colors ${active ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
          >
            {t.label}
            {t.badge && <span className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-kohedha-yellow" />}
            <span
              className={`absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-kohedha-yellow transition-all duration-300 ${active ? 'opacity-100' : 'scale-x-0 opacity-0'}`}
            />
          </button>
        );
      })}
    </div>
  );
}

export function Meter({ label, used, limit, unit = '', icon }: {
  label: string;
  used: number;
  limit: number;
  unit?: string;
  icon?: React.ReactNode;
}) {
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const tone = percent >= 90 ? 'bg-kohedha-red' : percent >= 70 ? 'bg-orange-400' : 'bg-kohedha-yellow';
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 text-gray-400">
          {icon}
          {label}
        </span>
        <span className="tabular-nums text-gray-300">
          <span className="font-semibold text-white">{used}{unit}</span>
          <span className="text-gray-600"> / {limit}{unit}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
        <div className={`h-full rounded-full ${tone} transition-[width] duration-700 ease-out`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function Notice({ tone = 'error', children }: { tone?: 'error' | 'warning' | 'info'; children: React.ReactNode }) {
  if (!children) return null;
  const styles = {
    error: 'border-kohedha-red/30 bg-kohedha-red/10 text-red-200',
    warning: 'border-kohedha-yellow/25 bg-kohedha-yellow/5 text-kohedha-yellow',
    info: 'border-white/10 bg-white/[0.03] text-gray-300',
  }[tone];
  return <div className={`animate-fade-in rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

/** Shimmering placeholder blocks while data loads. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-white/[0.04] ${className}`} />;
}

export function EmptyState({ icon, title, text, action }: {
  icon?: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center animate-fade-in">
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-gray-400">{icon}</div>}
      <p className="font-medium text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-gray-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A centred dialog over a dimmed page. Escape and the backdrop close it. */
export function Modal({ open, onClose, children, width = 'max-w-lg' }: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${width} animate-pop rounded-2xl border border-white/10 bg-kohedha-gray p-6 shadow-2xl`}>{children}</div>
    </div>
  );
}

/**
 * Asks before a consequential action. With `typeToConfirm`, the button stays
 * off until that exact text is typed.
 */
export function ConfirmDialog({ open, title, body, confirmLabel, danger, typeToConfirm, busy, error, onConfirm, onClose }: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  typeToConfirm?: string;
  busy?: boolean;
  error?: string;
  onConfirm: (typed: string) => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const close = useCallback(() => {
    setTyped('');
    onClose();
  }, [onClose]);
  const ready = !typeToConfirm || typed.trim() === typeToConfirm;
  return (
    <Modal open={open} onClose={close}>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-gray-400">{body}</div>
      {typeToConfirm && (
        <div className="mt-5">
          <label htmlFor="confirm-text" className={labelClass}>
            Type <span className="font-mono text-gray-200">{typeToConfirm}</span> to confirm
          </label>
          <input id="confirm-text" autoFocus className={`${inputClass} font-mono`} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
      )}
      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <div className="mt-6 flex justify-end gap-2">
        <button className={ghostButton} onClick={close} disabled={busy}>Cancel</button>
        <button
          className={danger ? solidDangerButton : primaryButton}
          disabled={!ready || busy}
          onClick={() => onConfirm(typed.trim())}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** A short message that slides in at the bottom and leaves on its own. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3200);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const node = message ? (
    <div className="pointer-events-none fixed inset-x-0 lg:left-64 bottom-6 z-50 flex justify-center px-4">
      <div className="animate-rise flex items-center gap-2 rounded-full border border-white/10 bg-kohedha-light-gray px-4 py-2.5 text-sm text-white shadow-2xl">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">{Icon.check}</span>
        {message}
      </div>
    </div>
  ) : null;
  return { toast: node, showToast: show };
}

const svg = (d: React.ReactNode, size = 16) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

/** The few line icons these pages use. */
export const Icon = {
  plus: svg(<path d="M12 5v14M5 12h14" />),
  search: svg(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  chevron: svg(<path d="m9 6 6 6-6 6" />),
  check: svg(<path d="m5 12 5 5L20 7" />, 12),
  users: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></>),
  menu: svg(<><path d="M4 6h16M4 12h16M4 18h10" /></>),
  table: svg(<><rect x="3" y="6" width="18" height="5" rx="1.5" /><path d="M6 11v8M18 11v8" /></>),
  storage: svg(<><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>),
  store: svg(<><path d="M4 10v10h16V10" /><path d="M2.5 10 5 4h14l2.5 6z" /><path d="M10 20v-5h4v5" /></>),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  clock: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  sparkle: svg(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />),
  settings: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>),
  history: svg(<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>),
  trash: svg(<><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
  info: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>),
};

/** "just now", "5 min ago", "3 h ago", "2 days ago", then a date. */
export function timeAgo(iso: string | null | undefined) {
  if (!iso) return '—';
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000;
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 86400 * 7) {
    const days = Math.floor(seconds / 86400);
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }
  return formatDate(iso);
}

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
