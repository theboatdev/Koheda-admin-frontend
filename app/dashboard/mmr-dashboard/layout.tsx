'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

interface AdminData {
  _id: string;
  email: string;
  name?: string;
  role: string;
}

const NAV_ITEMS = [
  {
    label: 'Rally Performance',
    href: '/dashboard/mmr-dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    label: 'Registered Users',
    href: '/dashboard/mmr-dashboard/users',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: 'Raw Submissions',
    href: '/dashboard/mmr-dashboard/submissions',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
];

export default function MmrDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem('admin_data');
    if (raw) {
      try {
        setAdminData(JSON.parse(raw) as AdminData);
      } catch {
        /* ignore */
      }
    }
    // Restore sidebar preference
    const saved = localStorage.getItem('mmr_sidebar_collapsed');
    if (saved === 'true') setCollapsed(true);
  }, []);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('mmr_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_data');
    router.push('/login');
  };

  const isActive = (href: string) => {
    if (href === '/dashboard/mmr-dashboard') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-kohedha-dark flex flex-col">
      {/* ── Top Navigation Bar ──────────────────────────────────────────── */}
      <nav className="bg-kohedha-gray border-b border-kohedha-light-gray flex-shrink-0 z-30">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-extrabold uppercase tracking-wide">
                <span className="text-kohedha-yellow">kohedha</span>
                <span className="text-kohedha-red">.</span>
              </h1>
              <span className="text-gray-500 text-sm">×</span>
              <img
                src="/mmr26-mark.png"
                alt="MMR26"
                className="h-8 object-contain"
              />
            </div>

            {/* Right side */}
            <div className="flex items-center gap-4">
              {adminData?.role === 'super_admin' && (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  ← Admin Dashboard
                </button>
              )}
              <div className="text-right">
                <p className="text-sm font-medium text-gray-300">
                  {adminData?.name || adminData?.email}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  {adminData?.role === 'mmr_admin' ? 'MMR Admin' : 'Super Admin'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-kohedha-dark bg-kohedha-yellow rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* ── Body: Sidebar + Content ─────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`flex-shrink-0 bg-kohedha-gray border-r border-kohedha-light-gray flex flex-col transition-all duration-300 ease-in-out ${
            collapsed ? 'w-16' : 'w-56'
          }`}
        >
          {/* Toggle button */}
          <div
            className={`px-3 pt-3 flex ${
              collapsed ? 'justify-center' : 'justify-end'
            }`}
          >
            <button
              onClick={toggleSidebar}
              className="p-1.5 text-gray-500 hover:text-white hover:bg-kohedha-light-gray/50 rounded-lg transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <svg
                className={`w-4 h-4 transition-transform duration-300 ${
                  collapsed ? 'rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                />
              </svg>
            </button>
          </div>

          {/* Nav items */}
          <div className="flex-1 py-3 px-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <button
                  key={item.href}
                  onClick={() => router.push(item.href)}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center rounded-lg font-medium transition-colors ${
                    collapsed
                      ? 'justify-center px-0 py-2.5'
                      : 'gap-3 px-3 py-2.5 text-sm'
                  } ${
                    active
                      ? 'bg-kohedha-yellow/10 text-kohedha-yellow'
                      : 'text-gray-400 hover:text-white hover:bg-kohedha-light-gray/50'
                  }`}
                >
                  <span
                    className={`flex-shrink-0 ${
                      active ? 'text-kohedha-yellow' : 'text-gray-500'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`truncate transition-all duration-300 ${
                      collapsed
                        ? 'w-0 opacity-0 overflow-hidden'
                        : 'w-auto opacity-100'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sidebar footer */}
          <div
            className={`border-t border-kohedha-light-gray transition-all duration-300 overflow-hidden ${
              collapsed ? 'px-0 py-2' : 'px-3 py-4'
            }`}
          >
            <p
              className={`text-[10px] text-gray-600 uppercase tracking-wider text-center transition-opacity duration-300 ${
                collapsed ? 'opacity-0 h-0' : 'opacity-100'
              }`}
            >
              MMR Admin Panel
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
