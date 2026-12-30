'use client';

import { useState } from 'react';
import type { TenantProfile } from '@/lib/platform';
import { Modal, Section, Skeleton, ghostButton } from './ui';

interface PhotoItem {
  key: string;
  url: string;
  label?: string;
  caption?: string;
}

/** Shows a venue's cover photo and gallery photos with a click-to-preview lightbox. */
export function VenuePhotosSection({
  profile,
  loading,
  className = '',
}: {
  profile?: TenantProfile;
  loading?: boolean;
  className?: string;
}) {
  const [selected, setSelected] = useState<PhotoItem | null>(null);

  const photos: PhotoItem[] = [];
  if (profile?.mainImage) {
    photos.push({ key: `cover:${profile.mainImage}`, url: profile.mainImage, label: 'Cover photo' });
  }
  for (const img of profile?.images ?? []) {
    if (img.url === profile?.mainImage) continue;
    photos.push({ key: img.id || img.url, url: img.url, caption: img.caption });
  }
  if (profile?.profilePicture && !photos.some((p) => p.url === profile.profilePicture)) {
    photos.push({ key: `avatar:${profile.profilePicture}`, url: profile.profilePicture, label: 'Profile photo' });
  }

  return (
    <>
      <Section
        title="Venue photos"
        description={
          loading
            ? 'Loading photos…'
            : photos.length === 0
              ? 'No photos uploaded yet'
              : `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} uploaded by the vendor`
        }
        className={className}
      >
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            <Skeleton className="aspect-[4/3] rounded-xl" />
            <Skeleton className="aspect-[4/3] rounded-xl" />
            <Skeleton className="aspect-[4/3] rounded-xl" />
          </div>
        ) : photos.length === 0 ? (
          <p className="text-sm text-gray-500">This venue hasn&apos;t uploaded a cover or gallery photos yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((photo) => (
              <button
                key={photo.key}
                type="button"
                onClick={() => setSelected(photo)}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-white/[0.06] bg-kohedha-dark text-left focus:outline-none focus:ring-2 focus:ring-kohedha-yellow"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || photo.label || 'Venue photo'}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                {photo.label && (
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-medium text-kohedha-yellow backdrop-blur-sm">
                    {photo.label}
                  </span>
                )}
                {photo.caption && (
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2.5 pb-2 pt-5 text-xs text-gray-200">
                    {photo.caption}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </Section>

      <Modal open={selected !== null} onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="truncate text-base font-semibold text-white">
                {selected.label || selected.caption || 'Venue photo'}
              </h3>
              <a
                href={selected.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-medium text-kohedha-yellow hover:underline"
              >
                Open full size
              </a>
            </div>
            <div className="overflow-hidden rounded-xl bg-kohedha-dark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selected.url}
                alt={selected.caption || selected.label || 'Venue photo'}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
            {selected.caption && selected.label && (
              <p className="text-sm text-gray-400">{selected.caption}</p>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={() => setSelected(null)} className={ghostButton}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
