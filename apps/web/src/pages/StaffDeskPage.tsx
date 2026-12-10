import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  PackageCheck,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type {
  CampusLocation,
  ClaimRecord,
  CustodyAction,
  CustodyEvent,
  HandoverReceipt,
  ListingFlag,
  ReportRecord,
  SafeListing,
} from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';

type StaffTab = 'claims' | 'custody' | 'moderation';

export function StaffDeskPage() {
  const { me, activeMembership, demoModeEnabled } = useAuth();
  const isStaff = activeMembership?.role === 'staff' || activeMembership?.role === 'admin';

  const [tab, setTab] = useState<StaffTab>('claims');
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [foundReports, setFoundReports] = useState<ReportRecord[]>([]);
  const [custodyEvents, setCustodyEvents] = useState<CustodyEvent[]>([]);
  const [listings, setListings] = useState<SafeListing[]>([]);
  const [flags, setFlags] = useState<ListingFlag[]>([]);
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Decision drafts & AI suggested verification questions
  const [safeMsgByClaim, setSafeMsgByClaim] = useState<Record<string, string>>({});
  const [internalReasonByClaim, setInternalReasonByClaim] = useState<Record<string, string>>({});
  const [suggestedByClaim, setSuggestedByClaim] = useState<Record<string, string[]>>({});
  const [loadingSuggestions, setLoadingSuggestions] = useState<Record<string, boolean>>({});

  // Custody form
  const [custodyReportId, setCustodyReportId] = useState('');
  const [custodyAction, setCustodyAction] = useState<CustodyAction>('received');
  const [custodyLocationId, setCustodyLocationId] = useState('');
  const [custodyNote, setCustodyNote] = useState('');

  // Handover form
  const [handoverCodeByClaim, setHandoverCodeByClaim] = useState<Record<string, string>>({});
  const [lastReceipt, setLastReceipt] = useState<HandoverReceipt | null>(null);

  const loadQueue = useCallback(() => {
    if (!me || !activeMembership || !isStaff) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      foundryApi.getStaffQueue(),
      foundryApi.getLocations(activeMembership.campus_id),
    ])
      .then(([queue, locs]) => {
        setClaims(queue.claims);
        setFoundReports(queue.found_reports);
        setCustodyEvents(queue.custody_events);
        setListings(queue.listings);
        setFlags(queue.flags);
        setLocations(locs);
        if (queue.found_reports.length > 0 && !custodyReportId) {
          setCustodyReportId(queue.found_reports[0].id);
        }
        const collectionLoc = locs.find((l) => l.is_collection_point) ?? locs[0];
        if (collectionLoc && !custodyLocationId) {
          setCustodyLocationId(collectionLoc.id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load staff desk.'))
      .finally(() => setLoading(false));
  }, [me, activeMembership, isStaff, custodyReportId, custodyLocationId]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  if (!me || !isStaff) {
    return (
      <WorkspaceShell
        title="Staff Desk"
        subtitle="Staff authorization required to review claims, log custody, and complete handovers."
      >
        <div className="cloud-card border-amber-200 bg-amber-50 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-700" />
            <div>
              <p className="text-sm font-bold text-amber-950">Staff Access Required</p>
              <p className="mt-1 text-xs text-amber-900">
                {demoModeEnabled
                  ? 'Students cannot call staff review or handover endpoints. Switch to Staff Sam or Admin Ada in Demo Mode to test Staff Desk workflows.'
                  : 'Campus staff or administrator authorization is required to review claims, log desk custody, and confirm handovers.'}
              </p>
              <Link
                to="/auth"
                className="mt-3 inline-block rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white"
              >
                {demoModeEnabled ? 'Switch Demo Persona' : 'Campus Sign In'}
              </Link>
            </div>
          </div>
        </div>
      </WorkspaceShell>
    );
  }

  const handleStartReview = async (claim: ClaimRecord) => {
    setError(null);
    setStatusMsg(null);
    try {
      await foundryApi.startClaimReview(claim.id, claim.row_version);
      setStatusMsg('Claim moved to under_review.');
      loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start review.');
    }
  };

  const handleSuggestQuestions = async (claimId: string) => {
    setLoadingSuggestions((prev) => ({ ...prev, [claimId]: true }));
    try {
      const res = await foundryApi.getSuggestedQuestions(claimId);
      setSuggestedByClaim((prev) => ({ ...prev, [claimId]: res.questions }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate question suggestions.');
    } finally {
      setLoadingSuggestions((prev) => ({ ...prev, [claimId]: false }));
    }
  };

  const handleDecision = async (
    claim: ClaimRecord,
    action: 'request_information' | 'approve' | 'reject' | 'revoke_approval',
  ) => {
    setError(null);
    setStatusMsg(null);
    const safeMessage =
      (safeMsgByClaim[claim.id] ?? '').trim() ||
      (action === 'approve'
        ? 'Ownership evidence verified. Present your pickup code at the Collection Desk.'
        : action === 'reject'
          ? 'Submitted details did not match the physical item at the desk.'
          : action === 'revoke_approval'
            ? 'Approval paused pending re-verification.'
            : 'Please share one additional non-public detail about the item.');
    const internalReason =
      (internalReasonByClaim[claim.id] ?? '').trim() ||
      (action === 'reject'
        ? 'Submitted claim details did not match the physical item.'
        : undefined);
    try {
      await foundryApi.staffClaimDecision(claim.id, {
        action,
        expected_version: claim.row_version,
        safe_message: safeMessage,
        internal_reason: internalReason,
      });
      setStatusMsg(`Claim updated (${action}).`);
      loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply decision.');
    }
  };

  const handleCustodySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custodyReportId || !custodyLocationId) return;
    setError(null);
    setStatusMsg(null);
    try {
      await foundryApi.recordCustodyEvent(custodyReportId, {
        action: custodyAction,
        location_id: custodyLocationId,
        note_private: custodyNote || undefined,
      });
      setCustodyNote('');
      setStatusMsg(`Custody event "${custodyAction}" recorded.`);
      loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record custody event.');
    }
  };

  const handleHandover = async (claim: ClaimRecord) => {
    setError(null);
    setStatusMsg(null);
    if (!claim.pickup_session?.id) {
      setError('Student has not issued an active pickup session yet.');
      return;
    }
    const code = (handoverCodeByClaim[claim.id] ?? '').trim();
    if (!code) {
      setError('Enter the 6-digit code presented by the student.');
      return;
    }
    try {
      const receipt = await foundryApi.completeHandover(claim.id, {
        pickup_session_id: claim.pickup_session.id,
        collection_code: code,
        expected_claim_version: claim.row_version,
      });
      setLastReceipt(receipt);
      setStatusMsg(`Handover complete! Receipt ${receipt.receipt_id}`);
      loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Handover verification failed.');
    }
  };

  const handleModerate = async (item: SafeListing, state: 'published' | 'hidden') => {
    setError(null);
    try {
      await foundryApi.moderateListing(item.report_id, state, item.source_version);
      setStatusMsg(`Listing updated to ${state}.`);
      loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  return (
    <WorkspaceShell
      title="Staff Desk"
      subtitle="Compare private claim evidence, log physical desk custody, and verify 6-digit handovers."
    >
      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ['claims', `Claim Queue (${claims.length})`],
            ['custody', `Custody & Handover (${foundReports.length})`],
            ['moderation', `Listings & Flags (${flags.filter((f) => f.state === 'open').length} open)`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
              tab === key
                ? 'bg-[#111827] text-white shadow-sm'
                : 'bg-white text-[#4B5563] hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="cloud-card mb-4 border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="cloud-card mb-4 border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-900">
          {statusMsg}
        </div>
      )}

      {lastReceipt && (
        <div className="cloud-card mb-5 border-emerald-300 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-700" />
            <div className="text-xs text-emerald-950">
              <p className="text-sm font-bold">Atomic Handover Receipt: {lastReceipt.receipt_id}</p>
              <p className="mt-1">
                Item: <strong>{lastReceipt.safe_item_title}</strong> · Verified by{' '}
                {lastReceipt.staff_display_name} · Both lost and found reports are now closed.
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="cloud-card h-48 animate-pulse bg-slate-100" />
      ) : (
        <>
          {/* TAB 1: CLAIM REVIEW QUEUE */}
          {tab === 'claims' && (
            <div className="space-y-4">
              {claims.length === 0 ? (
                <div className="cloud-card p-8 text-center text-sm text-[#4B5563]">
                  No claims in the campus queue yet.
                </div>
              ) : (
                claims.map((claim) => {
                  const isSelfConflict = claim.claimant_id === me.user_id;
                  const canReview = ['submitted', 'under_review', 'needs_information'].includes(
                    claim.state,
                  );

                  return (
                    <article key={claim.id} className="cloud-card p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#111827] px-3 py-1 text-xs font-bold capitalize text-white">
                              {claim.state.replace(/_/g, ' ')}
                            </span>
                            <span className="rounded-full bg-[#E8F4FF] px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
                              Claimant: {claim.claimant_name}
                            </span>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-[#4B5563]">
                              Custody: {(claim.custody_status ?? 'awaiting_deposit').replace(/_/g, ' ')}
                            </span>
                          </div>
                          <h2 className="mt-2.5 text-lg font-extrabold text-[#111827]">
                            Found: {claim.found_title}
                          </h2>
                          <p className="text-xs text-[#6B7280]">
                            Lost report: {claim.lost_title} · Version {claim.row_version}
                          </p>
                        </div>

                        {claim.state === 'submitted' && !isSelfConflict && (
                          <button
                            type="button"
                            onClick={() => handleStartReview(claim)}
                            className="rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Start Review
                          </button>
                        )}
                      </div>

                      {/* Private Evidence for Staff */}
                      <div className="mt-4 rounded-2xl bg-[#F5FAFF] p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                          Private Claimant Evidence (Staff-Only Scope)
                        </p>
                        {claim.private_evidence_summaries &&
                        claim.private_evidence_summaries.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-xs text-[#111827]">
                            {claim.private_evidence_summaries.map((ev) => (
                              <li key={ev.id}>• {ev.body_preview}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-xs text-[#6B7280]">No private text submitted yet.</p>
                        )}
                      </div>

                      {isSelfConflict ? (
                        <div className="mt-4 rounded-2xl bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
                          Conflict-of-interest lock: you cannot review or approve your own claim.
                          Route to another staff member.
                        </div>
                      ) : canReview ? (
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              aria-label={`Safe message to claimant for ${claim.found_title}`}
                              value={safeMsgByClaim[claim.id] ?? ''}
                              onChange={(e) =>
                                setSafeMsgByClaim((prev) => ({
                                  ...prev,
                                  [claim.id]: e.target.value,
                                }))
                              }
                              placeholder="Safe message to claimant (optional default provided)..."
                              className="rounded-full border border-slate-200 px-4 py-2 text-xs text-[#111827]"
                            />
                            <input
                              type="text"
                              aria-label={`Internal audit note for ${claim.found_title}`}
                              value={internalReasonByClaim[claim.id] ?? ''}
                              onChange={(e) =>
                                setInternalReasonByClaim((prev) => ({
                                  ...prev,
                                  [claim.id]: e.target.value,
                                }))
                              }
                              placeholder="Internal staff note (hidden from student)..."
                              className="rounded-full border border-slate-200 px-4 py-2 text-xs text-[#111827]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {claim.state === 'submitted' ? (
                              <p className="text-xs font-medium text-[#4B5563]">
                                Click <strong>Start Review</strong> above before requesting info,
                                approving, or rejecting.
                              </p>
                            ) : (
                              <>
                                {claim.state === 'under_review' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={loadingSuggestions[claim.id]}
                                      onClick={() => handleSuggestQuestions(claim.id)}
                                      className="rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-sky-100 disabled:opacity-50"
                                    >
                                      {loadingSuggestions[claim.id] ? 'Suggesting...' : 'AI Suggest Questions'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDecision(claim, 'request_information')}
                                      className="rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
                                    >
                                      Request Info
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDecision(claim, 'approve')}
                                      className="rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                                    >
                                      Approve &amp; Reserve
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDecision(claim, 'reject')}
                                  className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800"
                                >
                                  Reject Claim
                                </button>
                              </>
                            )}
                          </div>
                          {suggestedByClaim[claim.id] && suggestedByClaim[claim.id].length > 0 && (
                            <div className="rounded-2xl border border-sky-100 bg-[#F5FAFF] p-3">
                              <p className="text-[11px] font-bold text-[#1E3A8A]">
                                Non-leading verification questions (click to insert):
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {suggestedByClaim[claim.id].map((q) => (
                                  <button
                                    key={q}
                                    type="button"
                                    onClick={() =>
                                      setSafeMsgByClaim((prev) => ({ ...prev, [claim.id]: q }))
                                    }
                                    className="rounded-full border border-sky-200 bg-white px-3 py-1.5 text-left text-[11px] font-medium text-[#111827] hover:bg-sky-50"
                                  >
                                    + {q}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (claim.state === 'approved' || claim.state === 'ready_for_collection') ? (
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <KeyRound className="h-4 w-4 text-[#111827]" />
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              aria-label={`Enter 6-digit pickup code for ${claim.found_title}`}
                              value={handoverCodeByClaim[claim.id] ?? ''}
                              onChange={(e) =>
                                setHandoverCodeByClaim((prev) => ({
                                  ...prev,
                                  [claim.id]: e.target.value,
                                }))
                              }
                              placeholder="Enter student 6-digit code"
                              className="rounded-full border border-slate-200 px-4 py-2 font-mono text-xs text-[#111827]"
                            />
                            <button
                              type="button"
                              onClick={() => handleHandover(claim)}
                              className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                            >
                              Verify &amp; Complete Handover
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(claim, 'revoke_approval')}
                              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#374151]"
                            >
                              Revoke Approval
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: CUSTODY & DESK INTAKE */}
          {tab === 'custody' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form onSubmit={handleCustodySubmit} className="cloud-card space-y-4 p-6">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                  <PackageCheck className="h-5 w-5 text-[#2563EB]" />
                  Record Physical Custody Event
                </h2>
                <div>
                  <label htmlFor="custody-report" className="block text-xs font-semibold text-[#374151]">
                    Found report
                  </label>
                  <select
                    id="custody-report"
                    value={custodyReportId}
                    onChange={(e) => setCustodyReportId(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
                  >
                    {foundReports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.custody_status ?? 'awaiting_deposit'})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="custody-action" className="block text-xs font-semibold text-[#374151]">
                      Action
                    </label>
                    <select
                      id="custody-action"
                      value={custodyAction}
                      onChange={(e) => setCustodyAction(e.target.value as CustodyAction)}
                      className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
                    >
                      <option value="received">Received at Desk</option>
                      <option value="moved">Moved Storage</option>
                      <option value="missing">Missing / Hold</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="custody-loc" className="block text-xs font-semibold text-[#374151]">
                      Desk / Storage Location
                    </label>
                    <select
                      id="custody-loc"
                      value={custodyLocationId}
                      onChange={(e) => setCustodyLocationId(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="custody-note" className="block text-xs font-semibold text-[#374151]">
                    Private shelf / locker note
                  </label>
                  <input
                    id="custody-note"
                    type="text"
                    value={custodyNote}
                    onChange={(e) => setCustodyNote(e.target.value)}
                    placeholder="e.g. Locker B-12"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-[#111827] px-6 py-2.5 text-xs font-semibold text-white"
                >
                  Append Custody Event
                </button>
              </form>

              <div className="cloud-card p-6">
                <h2 className="text-base font-bold text-[#111827]">Recent Custody Audit Log</h2>
                <div className="mt-4 space-y-2.5">
                  {custodyEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold capitalize text-[#111827]">
                          {evt.action} · {evt.location_name ?? evt.location_id}
                        </span>
                        <span className="text-[#6B7280]">{evt.created_at.slice(0, 10)}</span>
                      </div>
                      {evt.note_private && (
                        <p className="mt-1 text-[#4B5563]">Note: {evt.note_private}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MODERATION */}
          {tab === 'moderation' && (
            <div className="space-y-4">
              {flags.length > 0 && (
                <div className="cloud-card p-6">
                  <h2 className="text-base font-bold text-[#111827]">Flagged Listings</h2>
                  <div className="mt-3 space-y-2">
                    {flags.map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#111827]">{f.safe_title ?? f.report_id}</p>
                          <p className="text-[#4B5563]">Reason: {f.reason}</p>
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-1 font-semibold capitalize">
                          {f.state}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="cloud-card p-6">
                <h2 className="text-base font-bold text-[#111827]">Campus Listing Visibility</h2>
                <div className="mt-4 space-y-2.5">
                  {listings.map((item) => (
                    <div
                      key={item.report_id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#111827]">{item.safe_title}</p>
                        <p className="text-xs text-[#6B7280]">
                          {item.kind} · {item.publication_state}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {item.publication_state !== 'published' ? (
                          <button
                            type="button"
                            onClick={() => handleModerate(item, 'published')}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Publish
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleModerate(item, 'hidden')}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#374151]"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                            Hide
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </WorkspaceShell>
  );
}
