import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { ReportRecord, SafeListing } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';
import { IsometricItemArt } from '../components/illustrations/CloudMeadowArt';
import { AccessibleModal } from '../components/ui/AccessibleModal';

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { me, activeMembership } = useAuth();
  const navigate = useNavigate();

  const [listing, setListing] = useState<SafeListing | null>(null);
  const [myLostReports, setMyLostReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [claimOpen, setClaimOpen] = useState(false);
  const [selectedLostId, setSelectedLostId] = useState('');
  const [privateProof, setPrivateProof] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !me || !activeMembership) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([foundryApi.getListing(id), foundryApi.getMyReports()])
      .then(([item, reports]) => {
        setListing(item);
        const openLost = reports.filter((r) => r.kind === 'lost' && r.state === 'open');
        setMyLostReports(openLost);
        if (openLost.length > 0) setSelectedLostId(openLost[0].id);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load listing details.');
      })
      .finally(() => setLoading(false));
  }, [id, me, activeMembership]);

  const handleBoardClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    setClaimBusy(true);
    setClaimError(null);
    try {
      await foundryApi.createClaim({
        lost_report_id: selectedLostId,
        found_report_id: listing.report_id,
        private_evidence: privateProof,
      });
      setClaimOpen(false);
      navigate('/claims');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setClaimBusy(false);
    }
  };

  return (
    <WorkspaceShell
      title="Item Details"
      subtitle="Safe campus projection — private verification evidence stays confidential."
    >
      <Link
        to="/board"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Discovery Board
      </Link>

      {loading ? (
        <div className="cloud-card h-64 animate-pulse bg-slate-100" />
      ) : error || !listing ? (
        <div role="alert" className="cloud-card p-6 text-sm text-rose-700">
          {error ?? 'Listing not found.'}
        </div>
      ) : (
        <div className="cloud-card grid grid-cols-1 gap-6 p-6 md:grid-cols-[260px_1fr]">
          <div className="pastel-cyan flex flex-col items-center justify-center rounded-3xl p-6">
            <IsometricItemArt category={listing.category} title={listing.safe_title} className="h-40 w-40" />
            <span className="mt-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold capitalize text-[#111827]">
              {listing.kind} · {listing.category}
            </span>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F4FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Custody: {listing.custody_status.replace(/_/g, ' ')}
                </span>
                {listing.custody_location_name && (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#374151]">
                    Desk: {listing.custody_location_name}
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-2xl font-extrabold text-[#111827]">{listing.safe_title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{listing.safe_description}</p>

              <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium text-[#374151]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#3B82F6]" />
                  {listing.approximate_location_name}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#6366F1]" />
                  Event date: {listing.event_date}
                </span>
              </div>

              {(listing.safe_attributes.brand || listing.safe_attributes.colour) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {listing.safe_attributes.brand && (
                    <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-[#374151]">
                      Brand: {listing.safe_attributes.brand}
                    </span>
                  )}
                  {listing.safe_attributes.colour && (
                    <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-[#374151]">
                      Colour: {listing.safe_attributes.colour}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
              {listing.kind === 'found' && !listing.reporter_is_me && (
                <button
                  type="button"
                  onClick={() => setClaimOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Lock className="h-4 w-4" />
                  Claim This Found Item
                </button>
              )}
              {listing.reporter_is_me && (
                <span className="text-xs font-medium text-[#6B7280]">
                  You reported this item. You cannot claim your own found report.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <AccessibleModal
        open={claimOpen}
        onClose={() => setClaimOpen(false)}
        title="Submit Private Ownership Claim"
        description="Board-originated claims link to one of your open lost reports so staff can compare evidence."
      >
        {myLostReports.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-[#4B5563]">
              You need an open Lost report on this campus before claiming a found item.
            </p>
            <Link
              to="/report/new"
              className="inline-block rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Create Lost Report First
            </Link>
          </div>
        ) : (
          <form onSubmit={handleBoardClaim} className="space-y-4">
            <div>
              <label htmlFor="claim-lost-select" className="block text-xs font-semibold text-[#374151]">
                Select your matching lost report
              </label>
              <select
                id="claim-lost-select"
                value={selectedLostId}
                onChange={(e) => setSelectedLostId(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
              >
                {myLostReports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.event_location_name ?? r.submitted_at.slice(0, 10)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="claim-proof-input" className="block text-xs font-semibold text-[#374151]">
                Private distinguishing proof (visible only to you and reviewing staff)
              </label>
              <textarea
                id="claim-proof-input"
                required
                rows={3}
                value={privateProof}
                onChange={(e) => setPrivateProof(e.target.value)}
                placeholder="e.g. Blue star sticker inside left ear cup"
                className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3 text-sm text-[#111827]"
              />
            </div>

            {claimError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {claimError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClaimOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#374151]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={claimBusy}
                className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {claimBusy ? 'Submitting...' : 'Submit Claim'}
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>
    </WorkspaceShell>
  );
}
