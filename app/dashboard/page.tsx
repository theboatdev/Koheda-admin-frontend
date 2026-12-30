'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { PageNav } from '@/components/tenants/ui';
import { getAdminToken } from '@/lib/adminAuth';

interface AdminData {
  _id: string;
  email: string;
  name?: string;
  role: string;
}

interface DashboardStats {
  totalVendors: number;
  activeSessions: number;
  totalEvents: number;
  totalMobileUsers: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useUser();
  // app/dashboard/layout.tsx only renders this page for a signed-in super admin.
  const adminData: AdminData | null = user
    ? {
        _id: user.id,
        email: user.primaryEmailAddress?.emailAddress ?? '',
        name: user.fullName ?? undefined,
        role: String(user.publicMetadata?.platformRole ?? 'super_admin'),
      }
    : null;
  const [stats, setStats] = useState<DashboardStats>({
    totalVendors: 0,
    activeSessions: 0,
    totalEvents: 0,
    totalMobileUsers: 0,
  });
  const loading = !user;
  const [statsLoading, setStatsLoading] = useState(true);

  const fetchDashboardStats = async (token: string) => {
    setStatsLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

      // Use the new consolidated stats endpoint
      const response = await fetch(`${apiUrl}/api/admin/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setStats({
            totalVendors: result.data.totalVendors,
            activeSessions: result.data.activeSessions,
            totalEvents: result.data.totalEvents,
            totalMobileUsers: result.data.totalMobileUsers,
          });
        }
      } else {
        // Fallback to individual API calls if stats endpoint doesn't exist
        const [vendorsRes, sessionsRes] = await Promise.all([
          fetch(`${apiUrl}/api/admin/vendors?limit=1`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiUrl}/api/admin/impersonation-sessions/active`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const vendorsData = await vendorsRes.json();
        const sessionsData = await sessionsRes.json();

        setStats({
          totalVendors: vendorsData.pagination?.total || 0,
          activeSessions: sessionsData.data?.length || 0,
          totalEvents: 0,
          totalMobileUsers: 0,
        });
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void getAdminToken().then(fetchDashboardStats);
  }, [userId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-kohedha-dark">
        <div className="text-kohedha-yellow text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-kohedha-dark">
      <PageNav trail={[{ label: 'Dashboard' }]} />

      {/* Main Content */}
      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white mb-2">
            Welcome back, {adminData?.name || 'Admin'}!
          </h2>
          <p className="text-gray-400">
            Here's what's happening with your platform today.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm font-medium">Total Vendors</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {statsLoading ? '...' : stats.totalVendors}
                </p>
              </div>
              <div className="w-12 h-12 bg-kohedha-yellow/10 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-kohedha-yellow"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>
            </div>
          </div>

          <button
            onClick={() => router.push('/dashboard/active-sessions')}
            className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-6 hover:border-kohedha-yellow/50 transition-colors text-left"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm font-medium">Active Sessions</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {statsLoading ? '...' : stats.activeSessions}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              </div>
            </div>
          </button>

          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm font-medium">Events</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {statsLoading ? '...' : stats.totalEvents}
                </p>
              </div>
              <div className="w-12 h-12 bg-kohedha-yellow/10 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-kohedha-yellow"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm font-medium">Mobile Users</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {statsLoading ? '...' : stats.totalMobileUsers}
                </p>
              </div>
              <div className="w-12 h-12 bg-kohedha-red/10 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-kohedha-red"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
