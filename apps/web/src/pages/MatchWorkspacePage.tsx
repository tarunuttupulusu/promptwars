import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { MatchCandidate, MatchesResponse } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';
import { AccessibleModal } from '../components/ui/AccessibleModal';

export function MatchWorkspacePage() {
  const { reportId } = useParams<{ reportId: string }>();
  const { me, activeMembership } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<MatchesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [claimTarget, setClaimTarget] = useState<MatchCandidate | null>(null);
  const [privateProof, setPrivateProof] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportId || !me || !activeMembership) {
      setLoading(false);
      return;
    }
    setLoading(true);
    foundryApi
      .getMatches(reportId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load candidates.'))
      .finally(() => setLoading(false));
  }, [reportId, me, activeMembership]);

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportId || !claimTarget) return;
    setSubmitting(true);
    setClaimError(null);
    try {
      await foundryApi.createClaim({
        lost_report_id: reportId,
        found_report_id: claimTarget.listing_id,
        private_evidence: privateProof,
      });
      setClaimTarget(null);
      navigate('/claims');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell
      title="Match Workspace"
      subtitle="Candidate matches show supporting, conflicting, and missing evidence. Match points never auto-approve ownership."
    >
      <Link
        to="/reports"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Reports
      </Link>

      {loading ? (
        <div className="cloud-card h-52 animate-pulse bg-slate-100" />
      ) : error ? (
        <div role="alert" className="cloud-card border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error}
        </div>
      ) : !data ? null : (
        <div className="space-y-5">
          {/* Engine status banner */}
          <div className="cloud-card flex flex-wrap items-center justify-between gap-3 bg-[#F5FAFF] p-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#2563EB]" />
              <p className="text-xs font-semibold text-[#111827]">{data.status_message}</p>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#374151]">
              Engine: {data.engine} {data.is_simulated_engine ? '(Deterministic Demo)' : ''}
            </span>
          </div>

          {data.results.length === 0 ? (
            <div className="cloud-card p-8 text-center">
              <h2 className="text-lg font-bold text-[#111827]">
                No Strong Match Candidates Yet
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-[#4B5563]">
                Foundry abstains rather than forcing a weak guess. Your lost report stays open and
                you will receive an inbox notification if a compatible found item arrives later.
              </p>
              <Link
                to="/board"
                className="mt-5 inline-block rounded-full border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-[#111827] hover:bg-slate-50"
              >
                Browse All Campus Listings Manually
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {data.results.map((cand) => (
                <article key={cand.match_id} className="cloud-card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#111827] px-3 py-1 text-xs font-bold text-white">
                          {cand.score} {cand.score_label}
                        </span>
                        {cand.evidence_coverage && (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                              cand.evidence_coverage === 'strong'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {cand.evidence_coverage} evidence
                          </span>
                        )}
                        <span className="rounded-full bg-[#E8F4FF] px-3 py-1 text-xs font-semibold capitalize text-[#1E3A8A]">
                          {cand.category} · {cand.approximate_location_name}
                        </span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#4B5563]">
                          Custody: {cand.custody_status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h2 className="mt-3 text-xl font-extrabold text-[#111827]">
                        {cand.safe_title}
                      </h2>
                      <p className="mt-1 text-sm text-[#4B5563]">{cand.safe_description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setClaimTarget(cand);
                        setPrivateProof('');
                        setClaimError(null);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Submit Private Claim
                    </button>
                  </div>

                  {/* Evidence breakdown */}
                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                    <div className="rounded-2xl bg-emerald-50/70 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Supporting Clues
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-emerald-950">
                        {cand.supporting.length > 0 ? (
                          cand.supporting.map((s) => <li key={s}>• {s}</li>)
                        ) : (
                          <li>None recorded</li>
                        )}
                      </ul>
                    </div>

                    <div className="rounded-2xl bg-amber-50/70 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Conflicting Clues
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-amber-950">
                        {cand.conflicting.length > 0 ? (
                          cand.conflicting.map((c) => <li key={c}>• {c}</li>)
                        ) : (
                          <li>No conflicts detected</li>
                        )}
                      </ul>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#374151]">
                        <HelpCircle className="h-3.5 w-3.5" />
                        Missing Evidence
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-[#4B5563]">
                        {cand.missing.length > 0 ? (
                          cand.missing.map((m) => <li key={m}>• {m}</li>)
                        ) : (
                          <li>All baseline fields present</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <AccessibleModal
        open={Boolean(claimTarget)}
        onClose={() => setClaimTarget(null)}
        title="Submit Private Ownership Evidence"
        description={
          claimTarget
            ? `Claiming "${claimTarget.safe_title}". Only you and reviewing campus staff see your private clue.`
            : undefined
        }
      >
        <form onSubmit={handleSubmitClaim} className="space-y-4">
          <div>
            <label htmlFor="match-claim-proof" className="block text-xs font-semibold text-[#374151]">
              Non-public identifying proof
            </label>
            <textarea
              id="match-claim-proof"
              required
              rows={4}
              value={privateProof}
              onChange={(e) => setPrivateProof(e.target.value)}
              placeholder="e.g. Blue star sticker inside the left ear cup"
              className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3.5 text-sm text-[#111827]"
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
              onClick={() => setClaimTarget(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Claim'}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </WorkspaceShell>
  );
}
