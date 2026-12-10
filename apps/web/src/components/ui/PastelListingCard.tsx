import { Calendar, MapPin, ShieldCheck } from 'lucide-react';
import type { SafeListing } from '../../types/foundry';
import { IsometricItemArt } from '../illustrations/CloudMeadowArt';

const PASTEL_CLASSES = [
  'pastel-cyan',
  'pastel-mint',
  'pastel-peach',
  'pastel-rose',
  'pastel-lavender',
  'pastel-ice',
] as const;

const CUSTODY_LABELS: Record<SafeListing['custody_status'], string> = {
  awaiting_deposit: 'Awaiting Desk',
  in_custody: 'At Staff Desk',
  reserved: 'Reserved',
  missing: 'Custody Hold',
  released: 'Returned',
};

const AVATAR_TONES = [
  'bg-[#FFEDD5] text-[#9A3412]',
  'bg-[#DCFCE7] text-[#166534]',
  'bg-[#E0F2FE] text-[#075985]',
  'bg-[#FCE7F3] text-[#9D174D]',
  'bg-[#E0E7FF] text-[#3730A3]',
  'bg-[#F3E8FF] text-[#6B21A8]',
];

interface PastelListingCardProps {
  listing: SafeListing;
  index?: number;
  actionLabel?: string;
  onInspect: (listing: SafeListing) => void;
  highlighted?: boolean;
}

export function PastelListingCard({
  listing,
  index = 0,
  actionLabel = 'Inspect',
  onInspect,
  highlighted = false,
}: PastelListingCardProps) {
  const pastelClass = PASTEL_CLASSES[index % PASTEL_CLASSES.length];
  const avatarTone = AVATAR_TONES[index % AVATAR_TONES.length];
  const isLost = listing.kind === 'lost';

  return (
    <article className="cloud-card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_56px_rgba(148,184,218,0.24)]">
      {/* Seamless top pastel surface bleeding smoothly into card white */}
      <div className={`relative flex h-52 flex-col justify-between px-5 pt-4 pb-2 ${pastelClass}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold shadow-xs ${
              isLost ? 'text-[#B45309]' : 'text-[#111827]'
            }`}
          >
            {isLost ? 'Lost' : 'Found'}
          </span>
          <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium capitalize text-[#374151] shadow-xs">
            {listing.category}
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center py-1">
          {listing.preview_image_url ? (
            <img
              src={listing.preview_image_url}
              alt={listing.safe_title}
              className="h-32 w-32 rounded-2xl object-cover shadow-md transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <IsometricItemArt
              category={listing.category}
              title={listing.safe_title}
              className="h-36 w-36 drop-shadow-[0_12px_18px_rgba(15,23,42,0.12)] transition-transform duration-300 group-hover:scale-105"
            />
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col bg-white px-5 pb-5 pt-1">
        <h3 className="line-clamp-1 text-[17px] font-extrabold tracking-tight text-[#111827]">
          {listing.safe_title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[#6B7280]">
          {listing.safe_description}
        </p>

        {/* Metadata row matching reference star / clock / badge */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] font-semibold text-[#374151]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#F59E0B]" />
            {listing.approximate_location_name}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-[#6366F1]" />
            {listing.event_date}
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
            {CUSTODY_LABELS[listing.custody_status]}
          </span>
        </div>

        {/* Clean borderless footer */}
        <div className="mt-5 flex items-center justify-between gap-2 pt-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarTone}`}
            >
              {listing.reporter_display_label.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-bold text-[#111827]">
                {listing.reporter_display_label}
              </p>
              <p className="truncate text-[10px] font-medium text-[#6B7280]">
                Campus reporter
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onInspect(listing)}
            className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold transition ${
              highlighted
                ? 'cta-pill-dark'
                : 'border border-slate-200 bg-white text-[#111827] hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
