import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flag, Plus, Search, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { CampusLocation, SafeListing } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';
import { PastelListingCard } from '../components/ui/PastelListingCard';
import { AccessibleModal } from '../components/ui/AccessibleModal';

const CATEGORIES = [
  { value: '', label: 'All categories' },
  { value: 'electronics', label: 'Electronics' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'drinkware', label: 'Drinkware' },
  { value: 'stationery', label: 'Stationery' },
  { value: 'keys', label: 'Keys & Cards' },
  { value: 'documents', label: 'Documents' },
  { value: 'other', label: 'Other' },
];

export function BoardPage() {
  const { me, activeMembership, demoModeEnabled, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [listings, setListings] = useState<SafeListing[]>([]);
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [category, setCategory] = useState('');
  const [locationId, setLocationId] = useState('');

  const [flagTarget, setFlagTarget] = useState<SafeListing | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagStatus, setFlagStatus] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!me || !activeMembership) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      foundryApi.getLocations(activeMembership.campus_id),
      foundryApi.getListings({
        campus_id: activeMembership.campus_id,
        kind: kind || undefined,
        category: category || undefined,
        location_id: locationId || undefined,
        q: query || undefined,
      }),
    ])
      .then(([locs, items]) => {
        if (cancelled) return;
        setLocations(locs);
        setListings(items);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load safe campus listings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, me, activeMembership, kind, category, locationId, query]);

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagTarget) return;
    try {
      await foundryApi.flagListing(flagTarget.report_id, flagReason);
      setFlagStatus('Flag submitted for staff moderation review.');
      setFlagReason('');
      setTimeout(() => {
        setFlagTarget(null);
        setFlagStatus(null);
      }, 900);
    } catch (err) {
      setFlagStatus(err instanceof Error ? err.message : 'Failed to submit flag.');
    }
  };

  if (!authLoading && !me) {
    return (
      <WorkspaceShell
        title="Safe Discovery Board"
        subtitle="Same-campus approved inventory — sign in to browse."
      >
        <div className="cloud-card p-8 text-center">
          <p className="text-base font-bold text-[#111827]">Authentication required</p>
          <p className="mt-2 text-sm text-[#4B5563]">
            {demoModeEnabled
              ? 'Anonymous visitors see welcome pages only. Sign in or pick a Demo Mode persona to view your campus discovery board.'
              : 'Anonymous visitors see welcome pages only. Sign in with your verified campus account to view your campus discovery board.'}
          </p>
          <Link
            to="/auth"
            className="mt-5 inline-block rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white"
          >
            {demoModeEnabled ? 'Sign in / Demo Mode' : 'Sign in to Campus Board'}
          </Link>
        </div>
      </WorkspaceShell>
    );
  }

  if (!authLoading && me && !activeMembership) {
    return (
      <WorkspaceShell
        title="Safe Discovery Board"
        subtitle="Membership approval is required before reading campus inventory."
      >
        <div className="cloud-card border-amber-200 bg-amber-50/70 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-base font-bold text-amber-950">
                Campus Membership Pending or Revoked
              </h2>
              <p className="mt-1 text-sm text-amber-900">
                {demoModeEnabled
                  ? 'Verified login alone does not grant access to campus listings. Ask a campus admin to activate your membership, or switch to an active demo persona.'
                  : 'Verified login alone does not grant access to campus listings. Ask a campus administrator to approve your membership request.'}
              </p>
              <Link
                to="/auth"
                className="mt-4 inline-block rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white"
              >
                {demoModeEnabled ? 'Check Membership / Switch Persona' : 'Check Membership Status'}
              </Link>
            </div>
          </div>
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      title="Safe Discovery Board"
      subtitle={`Approved same-campus listings for ${activeMembership?.campus_name ?? 'your campus'}. Private clues and contact info are never displayed here.`}
    >
      {/* Filters & Report CTA */}
      <div className="cloud-card p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#6B7280]" />
            <input
              type="search"
              aria-label="Search campus listings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item title, colour, or area..."
              className="w-full rounded-full border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm text-[#111827]"
            />
          </div>

          <select
            aria-label="Filter by report kind"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-[#111827]"
          >
            <option value="">Lost &amp; Found</option>
            <option value="found">Found only</option>
            <option value="lost">Lost only</option>
          </select>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-[#111827]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by campus location"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-[#111827]"
          >
            <option value="">All locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className="text-xs font-medium text-[#6B7280]">
            Showing {listings.length} safe listing{listings.length === 1 ? '' : 's'}
          </p>
          <Link
            to="/report/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            New Lost / Found Report
          </Link>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="cloud-card h-80 animate-pulse bg-slate-100/80 p-4" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="cloud-card mt-6 border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error}
        </div>
      ) : listings.length === 0 ? (
        <div className="cloud-card mt-6 p-8 text-center">
          <p className="text-base font-bold text-[#111827]">No matching campus listings</p>
          <p className="mt-1 text-sm text-[#4B5563]">
            Try clearing filters or submit a lost/found report so Foundry can watch for future
            matches.
          </p>
          <Link
            to="/report/new"
            className="mt-4 inline-block rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Submit Report
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item, idx) => (
            <div key={item.report_id} className="flex flex-col">
              <PastelListingCard
                listing={item}
                index={idx}
                actionLabel="View Item"
                onInspect={(l) => navigate(`/listings/${l.report_id}`)}
              />
              <button
                type="button"
                onClick={() => setFlagTarget(item)}
                className="mt-1.5 inline-flex items-center justify-center gap-1 self-end px-2 py-1 text-[11px] font-medium text-[#6B7280] hover:text-rose-700"
              >
                <Flag className="h-3 w-3" />
                Flag listing
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Flag inappropriate listing modal */}
      <AccessibleModal
        open={Boolean(flagTarget)}
        onClose={() => {
          setFlagTarget(null);
          setFlagStatus(null);
        }}
        title="Flag Listing for Staff Review"
        description={
          flagTarget
            ? `Report inappropriate content or privacy exposure on "${flagTarget.safe_title}".`
            : undefined
        }
      >
        <form onSubmit={handleSubmitFlag} className="space-y-4">
          <div>
            <label htmlFor="flag-reason" className="block text-xs font-semibold text-[#374151]">
              Reason for moderation review
            </label>
            <textarea
              id="flag-reason"
              required
              rows={3}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="e.g. Contains visible phone number or inappropriate photo..."
              className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3 text-sm text-[#111827]"
            />
          </div>
          {flagStatus && (
            <p className="text-xs font-semibold text-emerald-700" role="status">
              {flagStatus}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFlagTarget(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white"
            >
              Submit Flag
            </button>
          </div>
        </form>
      </AccessibleModal>
    </WorkspaceShell>
  );
}
