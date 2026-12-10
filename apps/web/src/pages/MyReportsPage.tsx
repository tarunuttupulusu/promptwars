import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, SearchCheck, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { ReportRecord } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';
import { AccessibleModal } from '../components/ui/AccessibleModal';

export function MyReportsPage() {
  const { me, activeMembership } = useAuth();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ReportRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColour, setEditColour] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const loadReports = useCallback(() => {
    if (!me || !activeMembership) {
      setLoading(false);
      return;
    }
    setLoading(true);
    foundryApi
      .getMyReports()
      .then(setReports)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load reports.'))
      .finally(() => setLoading(false));
  }, [me, activeMembership]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openEdit = (rep: ReportRecord) => {
    setEditing(rep);
    setEditTitle(rep.title);
    setEditDesc(rep.description);
    setEditColour(rep.colour ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError(null);
    try {
      await foundryApi.updateReport(editing.id, {
        expected_version: editing.row_version,
        title: editTitle,
        description: editDesc,
        colour: editColour,
      });
      setEditing(null);
      loadReports();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update report.');
    }
  };

  const handleCancelReport = async (rep: ReportRecord) => {
    try {
      await foundryApi.cancelReport(rep.id, rep.row_version);
      loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel report.');
    }
  };

  return (
    <WorkspaceShell
      title="My Reports & Match Queues"
      subtitle="Edit open reports safely with optimistic version checks, or inspect candidate matches."
    >
      {error && (
        <div role="alert" className="cloud-card mb-4 border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="cloud-card h-44 animate-pulse bg-slate-100" />
      ) : reports.length === 0 ? (
        <div className="cloud-card p-8 text-center">
          <p className="text-base font-bold text-[#111827]">No reports yet</p>
          <p className="mt-1 text-sm text-[#4B5563]">
            Submit a lost or found report to start matching against your campus inventory.
          </p>
          <Link
            to="/report/new"
            className="mt-4 inline-block rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Submit Report
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <article key={rep.id} className="cloud-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        rep.kind === 'lost'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {rep.kind}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#374151]">
                      State: {rep.state}
                    </span>
                    <span className="rounded-full bg-[#E8F4FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                      v{rep.row_version} · {rep.processing_state}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#111827]">{rep.title}</h2>
                  <p className="mt-1 text-sm text-[#4B5563]">{rep.description}</p>
                  <p className="mt-2 text-xs text-[#6B7280]">
                    Location: {rep.event_location_name ?? rep.event_location_id} · Submitted{' '}
                    {rep.submitted_at.slice(0, 10)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {rep.kind === 'lost' && rep.state !== 'cancelled' && (
                    <Link
                      to={`/matches/${rep.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <SearchCheck className="h-3.5 w-3.5" />
                      Inspect Matches
                    </Link>
                  )}
                  {rep.state === 'open' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(rep)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelReport(rep)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <AccessibleModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Open Report"
        description={
          editing
            ? `Uses optimistic concurrency (row_version ${editing.row_version}). Reserved/returned reports cannot be edited here.`
            : undefined
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label htmlFor="edit-rep-title" className="block text-xs font-semibold text-[#374151]">
              Title
            </label>
            <input
              id="edit-rep-title"
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm text-[#111827]"
            />
          </div>
          <div>
            <label htmlFor="edit-rep-colour" className="block text-xs font-semibold text-[#374151]">
              Colour
            </label>
            <input
              id="edit-rep-colour"
              type="text"
              value={editColour}
              onChange={(e) => setEditColour(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm text-[#111827]"
            />
          </div>
          <div>
            <label htmlFor="edit-rep-desc" className="block text-xs font-semibold text-[#374151]">
              Description
            </label>
            <textarea
              id="edit-rep-desc"
              rows={3}
              required
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3 text-sm text-[#111827]"
            />
          </div>
          {editError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {editError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white"
            >
              Save Changes
            </button>
          </div>
        </form>
      </AccessibleModal>
    </WorkspaceShell>
  );
}
