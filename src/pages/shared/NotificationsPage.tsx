import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const NotificationsPage: React.FC = () => {
  const { currentUser, notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const mine = notifications.filter((n) => n.userId === currentUser?.id);

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <Bell className="h-6 w-6 text-saffron-600" />
            <span>Notifications</span>
          </h2>
          <p className="text-sm text-slate-600">Document expiry reminders, complaint updates, and trip alerts.</p>
        </div>
        {mine.some((n) => !n.isRead) && (
          <button type="button" onClick={markAllNotificationsRead} className="vs-btn-outline text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      {mine.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You are all caught up." />
      ) : (
        <div className="space-y-3">
          {mine.map((n) => (
            <div
              key={n.id}
              className={`vs-card p-4 border-l-4 ${
                n.category === 'alert'
                  ? 'border-l-red-600'
                  : n.category === 'warning'
                    ? 'border-l-saffron'
                    : n.category === 'success'
                      ? 'border-l-indiaGreen'
                      : 'border-l-navy'
              } ${n.isRead ? 'opacity-75' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-navy">{n.title}</h3>
                  <p className="text-sm text-slate-700 mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.linkPath && (
                    <Link to={n.linkPath} onClick={() => markNotificationRead(n.id)} className="text-xs font-semibold text-navy underline">
                      Open
                    </Link>
                  )}
                  {!n.isRead && (
                    <button type="button" onClick={() => markNotificationRead(n.id)} className="text-xs text-slate-500 hover:text-navy">
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
