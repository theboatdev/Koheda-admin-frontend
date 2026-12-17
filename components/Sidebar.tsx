'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useClerk, useUser } from '@clerk/nextjs';

const icon = (d: string | string[]) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    {(Array.isArray(d) ? d : [d]).map((path) => (
      <path key={path} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
    ))}
  </svg>
);

const NAV: Array<{ href: string; label: string; icon: React.ReactNode; exact?: boolean; soon?: boolean }> = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    exact: true,
    icon: icon('M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'),
  },
  {
    href: '/dashboard/vendors',
    label: 'Vendors',
    icon: icon('M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4'),
  },
  {
    href: '/dashboard/active-sessions',
    label: 'Active Sessions',
    icon: icon(['M15 12a3 3 0 11-6 0 3 3 0 016 0z', 'M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z']),
  },
  {
    href: '/dashboard/audit-logs',
    label: 'Audit Logs',
    icon: icon('M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'),
  },
  {
    href: '/dashboard/settings',
    label: 'Settings',
    soon: true,
    icon: icon([
      'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
      'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    ]),
  },
];

function Logo() {
  return (
    <Link href="/dashboard" className="text-2xl font-extrabold">
      <span className="text-kohedha-yellow">kohedha</span>
      <span className="text-kohedha-red">.</span>
    </Link>
  );
}

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <ul className="space-y-1">
      {NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (item.soon) {
          return (
            <li key={item.href}>
              <span className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 cursor-not-allowed" title="Coming soon">
                {item.icon}
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-600">Soon</span>
              </span>
            </li>
          );
        }
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active ? 'bg-kohedha-light-gray text-white' : 'text-gray-400 hover:text-white hover:bg-kohedha-light-gray/50'
              }`}
            >
              {active && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-kohedha-yellow" />}
              <span className={active ? 'text-kohedha-yellow' : ''}>{item.icon}</span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UserCard() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const name = user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Admin';
  const role = String(user?.publicMetadata?.platformRole ?? 'super_admin').replace('_', ' ');
  return (
    <div className="border-t border-kohedha-light-gray p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-full bg-kohedha-yellow/10 text-kohedha-yellow flex items-center justify-center text-sm font-bold shrink-0">
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-200 truncate">{name}</p>
          <p className="text-xs text-gray-500 capitalize">{role}</p>
        </div>
      </div>
      <button
        onClick={() => void signOut({ redirectUrl: '/login' })}
        className="w-full px-4 py-2 text-sm font-medium text-kohedha-dark bg-kohedha-yellow rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
      >
        Logout
      </button>
    </div>
  );
}

/** The admin panel's left sidebar; a top bar with a slide-in menu on small screens. */
export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const panel = (
    <div className="flex h-full flex-col bg-kohedha-gray border-r border-kohedha-light-gray">
      <div className="flex items-center h-16 px-6 border-b border-kohedha-light-gray">
        <Logo />
      </div>
      <nav className="flex-1 overflow-y-auto p-3" aria-label="Main">
        <NavLinks pathname={pathname} />
      </nav>
      <UserCard />
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-40 w-64">{panel}</aside>

      {/* Mobile */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-4 bg-kohedha-gray border-b border-kohedha-light-gray">
        <Logo />
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="p-2 -mr-2 text-gray-300 hover:text-white transition-colors"
        >
          {icon('M4 6h16M4 12h16M4 18h16')}
        </button>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/70 animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 max-w-[85vw] animate-rise">{panel}</aside>
        </div>
      )}
    </>
  );
}
