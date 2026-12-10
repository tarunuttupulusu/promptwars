import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, KeyRound, MessageSquarePlus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { ClaimRecord } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';

interface IssuedCode {
  claim_id: string;
  pickup_session_id: string;
  collection_code: string;
  expires_at: string;
}

const STATE_BADGE: Record<ClaimRecord['state'], string> = {
  submitted: 'bg-sky-100 text-sky-900',
  under_review: 'bg-indigo-100 text-indigo-900',
  needs_information: 'bg-amber-100 text-amber-900',
  approved: 'bg-emerald-100 text-emerald-900',
  ready_for_collection: 'bg-emerald-600 text-white',
  returned: 'bg-slate-900 text-white',
  rejected: 'bg-rose-100 text-rose-800',
  withdrawn: 'bg-slate-100 text-slate-700',
  superseded: 'bg-slate-100 text-slate-600',
};

export function MyClaimsPage() {
  const { me, activeMembership } = useAuth();
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [issuedCode, setIssuedCode] = useState<IssuedCode | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadClaims = useCallback(() => {
    if (!me || !activeMembership) {
      setLoading(false);
      return;
    }
    setLoading(true);
    foundryApi
      .getMyClaims()
      .then(setClaims)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load claims.'))
      .finally(() => setLoading(false));
  }, [me, activeMembership]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  useEffect(() => {
    if (!issuedCode) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [issuedCode]);

  const handleSubmitEvidence = async (claimId: string) => {
    const body = (answerDrafts[claimId] ?? '').trim();
    if (!body) return;
    setError(null);
    try {
      await foundryApi.appendClaimEvidence(claimId, body);
      setAnswerDrafts((prev) => ({ ...prev, [claimId]: '' }));
      loadClaims();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit response.');
    }
  };

  const handleIssueCode = async (claim: ClaimRecord) => {
    setError(null);
    try {
      const res = await foundryApi.issuePickupSession(claim.id, claim.pickup_session?.id);
      setIssuedCode({ claim_id: claim.id, ...res });
      loadClaims();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue collection code.');
    }
  };

  const handleWithdraw = async (claim: ClaimRecord) => {
    setError(null);
    try {
      await foundryApi.withdrawClaim(claim.id, claim.row_version);
      if (issuedCode?.claim_id === claim.id) setIssuedCode(null);
      loadClaims();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to withdraw claim.');
    }
  };

  const formatRemaining = (expiresAt: string) => {
    const diff = Math.max(0, Math.floor((Date.parse(expiresAt) - nowMs) / 1000));
    const mins = Math.floor(diff / 60);
    const secs = diff % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <WorkspaceShell
      title="My Claims & Pickup Codes"
      subtitle="Track staff verification, answer information requests, and generate your one-time 6-digit pickup code."
    >
      {error && (
        <div role="alert" className="cloud-card mb-4 border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="cloud-card h-48 animate-pulse bg-slate-100" />
      ) : claims.length === 0 ? (
        <div className="cloud-card p-8 text-center">
          <p className="text-base font-bold text-[#111827]">No claims submitted yet</p>
          <p className="mt-1 text-sm text-[#4B5563]">
            Open your lost report matches or browse the Discovery Board to claim a found item.
          </p>
          <Link
            to="/board"
            className="mt-4 inline-block rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Open Discovery Board
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const isTerminal = ['returned', 'rejected', 'withdrawn', 'superseded'].includes(
              claim.state,
            );
            const activeCodeForThis =
              issuedCode && issuedCode.claim_id === claim.id ? issuedCode : null;

            return (
              <article key={claim.id} className="cloud-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                          STATE_BADGE[claim.state]
                        }`}
                      >
                        {claim.state.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#4B5563]">
                        Custody: {(claim.custody_status ?? 'awaiting_deposit').replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-extrabold text-[#111827]">
                      {claim.found_title}
                    </h2>
                    <p className="text-xs text-[#6B7280]">
                      Matched against your lost report: {claim.lost_title} · Claim v{claim.row_version}
                    </p>
                  </div>

                  {!isTerminal && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(claim)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Withdraw Claim
                    </button>
                  )}
                </div>

                {claim.public_reason && (
                  <div className="mt-4 rounded-2xl bg-[#F5FAFF] p-3.5 text-xs text-[#1E3A8A]">
                    <strong>Staff note:</strong> {claim.public_reason}
                  </div>
                )}

                {/* Submitted private proof summaries */}
                {claim.private_evidence_summaries && claim.private_evidence_summaries.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Your Private Evidence
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-[#374151]">
                      {claim.private_evidence_summaries.map((ev) => (
                        <li key={ev.id}>• {ev.body_preview}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Needs information response */}
                {(claim.state === 'needs_information' || claim.state === 'submitted' || claim.state === 'under_review') && (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <MessageSquarePlus className="h-4 w-4" />
                      {claim.state === 'needs_information'
                        ? 'Staff requested additional private evidence'
                        : 'Add additional private proof (optional)'}
                    </p>
                    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        aria-label={`Additional private evidence for ${claim.found_title}`}
                        value={answerDrafts[claim.id] ?? ''}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({ ...prev, [claim.id]: e.target.value }))
                        }
                        placeholder="Enter additional identifying detail..."
                        className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-[#111827]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSubmitEvidence(claim.id)}
                        className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white"
                      >
                        Send Proof
                      </button>
                    </div>
                  </div>
                )}

                {/* Collection Code Generation */}
                {(claim.state === 'approved' || claim.state === 'ready_for_collection') && (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-950">
                          <KeyRound className="h-4 w-4" />
                          One-Time 6-Digit Collection Code
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-900">
                          {claim.custody_status === 'in_custody' || claim.custody_status === 'reserved'
                            ? 'Show this code at the Collection Desk. Never stored in plaintext notifications.'
                            : 'Staff must confirm physical desk custody before issuing a pickup code.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={claim.state !== 'ready_for_collection'}
                        onClick={() => handleIssueCode(claim)}
                        className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
                      >
                        {claim.pickup_session?.active || activeCodeForThis
                          ? 'Reissue Pickup Code'
                          : 'Issue 6-Digit Code'}
                      </button>
                    </div>

                    {activeCodeForThis && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Your One-Time Pickup Code
                          </p>
                          <p
                            data-testid="issued-collection-code"
                            className="mt-1 font-mono text-3xl font-extrabold tracking-[0.22em] text-[#111827]"
                          >
                            {activeCodeForThis.collection_code}
                          </p>
                          <p className="mt-1 text-[11px] text-[#6B7280]">
                            Session ID: <code>{activeCodeForThis.pickup_session_id}</code>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-full bg-[#E8F4FF] px-3.5 py-1.5 text-xs font-bold text-[#1E3A8A]">
                          <Clock className="h-3.5 w-3.5" />
                          Expires in {formatRemaining(activeCodeForThis.expires_at)}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Handover Receipt */}
                {claim.handover_receipt && (
                  <div className="mt-4 flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-xs text-emerald-950">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <div>
                      <p className="font-bold">
                        Returned &amp; Handover Confirmed ({claim.handover_receipt.receipt_id})
                      </p>
                      <p className="mt-0.5">
                        Confirmed by {claim.handover_receipt.staff_display_name} at{' '}
                        {new Date(claim.handover_receipt.completed_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </WorkspaceShell>
  );
}
