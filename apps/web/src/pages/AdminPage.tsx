import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, MapPin, ShieldAlert, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type {
  AdminHealthResponse,
  CampusLocation,
  CampusMembership,
  CampusRole,
  MembershipState,
} from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';

export function AdminPage() {
  const { me, activeMembership, demoModeEnabled } = useAuth();
  const isAdmin = activeMembership?.role === 'admin';

  const [memberships, setMemberships] = useState<CampusMembership[]>([]);
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [health, setHealth] = useState<AdminHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [locName, setLocName] = useState('');
  const [locAliases, setLocAliases] = useState('');
  const [isCollectionPoint, setIsCollectionPoint] = useState(false);

  const load = useCallback(() => {
    if (!me || !activeMembership || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      foundryApi.getAdminMemberships(),
      foundryApi.getLocations(activeMembership.campus_id),
      foundryApi.getAdminHealth(),
    ])
      .then(([mems, locs, h]) => {
        setMemberships(mems);
        setLocations(locs);
        setHealth(h);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load admin console.'))
      .finally(() => setLoading(false));
  }, [me, activeMembership, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  if (!me || !isAdmin) {
    return (
      <WorkspaceShell
        title="Campus Administration"
        subtitle="Campus-scoped administrator authorization required."
      >
        <div className="cloud-card border-amber-200 bg-amber-50 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-700" />
            <div>
              <p className="text-sm font-bold text-amber-950">Admin Role Required</p>
              <p className="mt-1 text-xs text-amber-900">
                {demoModeEnabled
                  ? 'Switch to Admin Ada in Demo Mode to manage campus memberships, collection points, and safe worker health.'
                  : 'Campus administrator authorization is required to manage memberships, locations, and system health.'}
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

  const handleMembershipUpdate = async (
    membership: CampusMembership,
    role: CampusRole,
    state: MembershipState,
  ) => {
    setError(null);
    setStatusMsg(null);
    try {
      if (state === 'revoked') {
        await foundryApi.decideMembership(membership.id, { action: 'revoke' });
      } else if (membership.state === 'active' && role !== membership.role) {
        await foundryApi.decideMembership(membership.id, { action: 'change_role', role });
      } else {
        await foundryApi.decideMembership(membership.id, { action: 'approve', role });
      }
      setStatusMsg('Membership updated.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update membership.');
    }
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMembership) return;
    setError(null);
    setStatusMsg(null);
    try {
      await foundryApi.createLocation({
        campus_id: activeMembership.campus_id,
        name: locName,
        aliases: locAliases
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_collection_point: isCollectionPoint,
      });
      setLocName('');
      setLocAliases('');
      setIsCollectionPoint(false);
      setStatusMsg('Campus location created.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create location.');
    }
  };

  return (
    <WorkspaceShell
      title="Campus Administration"
      subtitle={`Scoped exclusively to ${activeMembership?.campus_name}. Last-admin guard prevents removing the final active campus admin.`}
    >
      {error && (
        <div role="alert" className="cloud-card mb-4 border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="cloud-card mb-4 border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <div className="cloud-card h-48 animate-pulse bg-slate-100" />
      ) : (
        <div className="space-y-6">
          {/* Worker Health */}
          {health && (
            <section className="cloud-card p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <Activity className="h-5 w-5 text-[#2563EB]" />
                Safe Processing &amp; Worker Health
              </h2>
              <p className="mt-1 text-xs text-[#6B7280]">
                Mode: {health.engine_mode} · Outbox pending: {health.outbox_pending}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {Object.entries(health.jobs).map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-[#F5FAFF] p-3 text-center">
                    <p className="text-lg font-extrabold text-[#111827]">{v}</p>
                    <p className="text-[11px] font-semibold capitalize text-[#4B5563]">
                      {k.replace('_', ' ')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Memberships */}
          <section className="cloud-card p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <UserCheck className="h-5 w-5 text-[#2563EB]" />
              Campus Memberships
            </h2>
            <div className="mt-4 space-y-3">
              {memberships.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#111827]">
                      {m.display_name ?? m.user_id}
                    </p>
                    <p className="text-xs capitalize text-[#6B7280]">
                      Current: {m.role} · {m.state}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${m.display_name ?? m.id}`}
                      value={m.role}
                      onChange={(e) =>
                        handleMembershipUpdate(m, e.target.value as CampusRole, m.state)
                      }
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="student">student</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </select>
                    <select
                      aria-label={`State for ${m.display_name ?? m.id}`}
                      value={m.state}
                      onChange={(e) =>
                        handleMembershipUpdate(m, m.role, e.target.value as MembershipState)
                      }
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="pending">pending</option>
                      <option value="active">active</option>
                      <option value="revoked">revoked</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Locations */}
          <section className="cloud-card grid grid-cols-1 gap-6 p-6 lg:grid-cols-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <MapPin className="h-5 w-5 text-[#2563EB]" />
                Campus Locations
              </h2>
              <ul className="mt-4 space-y-2">
                {locations.map((loc) => (
                  <li
                    key={loc.id}
                    className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-2.5 text-xs"
                  >
                    <span className="font-bold text-[#111827]">{loc.name}</span>
                    {loc.is_collection_point && (
                      <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 font-semibold text-[#1E40AF]">
                        Collection Desk
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleCreateLocation} className="space-y-4">
              <h3 className="text-sm font-bold text-[#111827]">Add Campus Location</h3>
              <div>
                <label htmlFor="loc-name" className="block text-xs font-semibold text-[#374151]">
                  Location name
                </label>
                <input
                  id="loc-name"
                  type="text"
                  required
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g. Innovation Hub"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="loc-aliases" className="block text-xs font-semibold text-[#374151]">
                  Aliases (comma-separated)
                </label>
                <input
                  id="loc-aliases"
                  type="text"
                  value={locAliases}
                  onChange={(e) => setLocAliases(e.target.value)}
                  placeholder="e.g. I-Hub, Makerspace"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#374151]">
                <input
                  type="checkbox"
                  checked={isCollectionPoint}
                  onChange={(e) => setIsCollectionPoint(e.target.checked)}
                />
                Designated staff collection point
              </label>
              <button
                type="submit"
                className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white"
              >
                Add Location
              </button>
            </form>
          </section>
        </div>
      )}
    </WorkspaceShell>
  );
}
