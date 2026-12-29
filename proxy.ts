import { clerkMiddleware } from '@clerk/nextjs/server';

// Lets Clerk keep the admin's session fresh. Pages check sign-in themselves
// (app/dashboard/layout.tsx) and the backend checks the super admin role.
export default clerkMiddleware();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
