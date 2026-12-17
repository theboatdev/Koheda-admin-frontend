import { redirect } from 'next/navigation';

export default async function TenantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/dashboard/vendors/${id}`);
}
