'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useClerk, useUser } from '@clerk/nextjs';
import { Sidebar } from '@/components/Sidebar';
import { isSuperAdmin } from '@/lib/adminAuth';

/** Only signed-in super admins see the dashboard; everyone else goes to /login. Every page gets the sidebar. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { signOut } = useClerk();
  const { isLoaded, isSignedIn, user } = useUser();
  const allowed = isLoaded && isSignedIn && isSuperAdmin(user);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) router.replace('/login');
    else if (!isSuperAdmin(user)) void signOut({ redirectUrl: '/login?error=not_admin' });
  }, [isLoaded, isSignedIn, user, router, signOut]);

  if (!allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-kohedha-dark">
        <div className="text-kohedha-yellow text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-kohedha-dark lg:pl-64">
      <Sidebar />
      {children}
    </div>
  );
}
