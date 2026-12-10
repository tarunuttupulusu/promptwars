import { useCallback, useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { InboxNotification } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';

export function InboxPage() {
  const { me } = useAuth();
  const [items, setItems] = useState<InboxNotification[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!me) {
      setLoading(false);
      return;
    }
    setLoading(true);
    foundryApi
      .getNotifications()
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    await foundryApi.markNotificationRead(id);
    load();
  };

  const visible = unreadOnly ? items.filter((n) => !n.read_at) : items;

  return (
    <WorkspaceShell
      title="Inbox & Notifications"
      subtitle="Persistent recipient-only updates. One-time pickup codes are never written into inbox logs."
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[#4B5563]">
          {items.filter((n) => !n.read_at).length} unread notification(s)
        </p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#111827] shadow-xs">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="rounded border-slate-300"
          />
          Unread only
        </label>
      </div>

      {loading ? (
        <div className="cloud-card h-40 animate-pulse bg-slate-100" />
      ) : visible.length === 0 ? (
        <div className="cloud-card p-8 text-center">
          <Bell className="mx-auto h-8 w-8 text-[#9CA3AF]" />
          <p className="mt-3 text-sm font-bold text-[#111827]">No notifications to show</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((notif) => (
            <article
              key={notif.id}
              className={`cloud-card flex flex-wrap items-start justify-between gap-4 p-5 ${
                notif.read_at ? 'opacity-75' : 'border-sky-200 bg-[#F9FCFF]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!notif.read_at && (
                    <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-label="Unread" />
                  )}
                  <h2 className="text-sm font-bold text-[#111827]">{notif.safe_title}</h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">{notif.safe_body}</p>
                <p className="mt-2 text-[11px] text-[#9CA3AF]">
                  {new Date(notif.created_at).toLocaleString()}
                </p>
              </div>
              {!notif.read_at && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(notif.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </WorkspaceShell>
  );
}
