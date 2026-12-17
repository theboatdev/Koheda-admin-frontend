'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HandleSSOCallback } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';

/** Google sign-in comes back here, then continues to the dashboard. */
export default function SSOCallbackPage() {
  const router = useRouter();
  // Clerk's callback stops without navigating when it can't finish (e.g. a refused sign-up).
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setStuck(true), 10000);
    return () => clearTimeout(timer);
  }, []);

  const go = (url: string) => {
    if (url.startsWith('http')) window.location.href = url;
    else router.push(url);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-kohedha-dark">
      {stuck ? (
        <>
          <div className="text-white text-lg">Google sign-in didn&apos;t finish.</div>
          <Link href="/login" className="text-kohedha-yellow underline">
            Back to login
          </Link>
        </>
      ) : (
        <div className="text-kohedha-yellow text-xl">Loading...</div>
      )}
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => go(decorateUrl('/dashboard'))}
        navigateToSignIn={() => router.push('/login')}
        navigateToSignUp={() => router.push('/login?error=no_account')}
      />
    </div>
  );
}
