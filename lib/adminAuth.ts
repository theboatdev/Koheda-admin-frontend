import { getToken } from '@clerk/nextjs';

/** A fresh Clerk session token for calls to the backend's /api/admin and /api/platform routes. */
export async function getAdminToken(): Promise<string> {
  return (await getToken()) ?? '';
}

/** Super admins carry publicMetadata.platformRole = "super_admin" in Clerk. */
export function isSuperAdmin(user: { publicMetadata?: Record<string, unknown> } | null | undefined): boolean {
  return user?.publicMetadata?.platformRole === 'super_admin';
}

export const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';
