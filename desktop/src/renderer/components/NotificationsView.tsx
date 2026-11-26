import React, { useState } from 'react';
import { Bell, Search, Send, Trash2, CheckCircle2, MessageSquare } from 'lucide-react';
import { NotificationItem } from '../types';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onReply: (key: string, message: string) => void;
  onDismiss: (key: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onReply,
  onDismiss
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<string>('all');
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  // Filter list of apps
  const apps = Array.from(new Set(notifications.map((n) => n.appName)));

  const filtered = notifications.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.appName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesApp = selectedApp === 'all' || item.appName === selectedApp;
    return matchesSearch && matchesApp;
  });

  const handleSendReply = (key: string) => {
    const text = replyTexts[key]?.trim();
    if (text) {
      onReply(key, text);
      setReplyTexts((prev) => ({ ...prev, [key]: '' }));
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto h-full flex flex-col space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-indigo-400" /> Notifications
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real-time mirrored notifications from your phone. Reply or dismiss instantly.
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 shrink-0">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* App Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedApp('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
              selectedApp === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            All ({notifications.length})
          </button>
          {apps.map((app) => (
            <button
              key={app}
              onClick={() => setSelectedApp(app)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                selectedApp === app
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {app}
            </button>
          ))}
        </div>
      </div>

      {/* Notification List */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-2">
        {filtered.map((item) => (
          <div
            key={item.key}
            className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3 transition-all hover:border-slate-700"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs uppercase">
                  {item.appName.slice(0, 2)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                      {item.appName}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(item.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-200 mt-0.5">{item.title}</h4>
                </div>
              </div>
              <button
                onClick={() => onDismiss(item.key)}
                className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg transition-colors"
                title="Dismiss notification on phone"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 whitespace-pre-wrap pl-10">{item.text}</p>

            {item.canReply && (
              <div className="pl-10 flex gap-2 pt-1">
                <input
                  type="text"
                  placeholder={`Reply via ${item.appName}...`}
                  value={replyTexts[item.key] || ''}
                  onChange={(e) =>
                    setReplyTexts({ ...replyTexts, [item.key]: e.target.value })
                  }
                  onKeyDown={(e) => e.key === 'Enter' && handleSendReply(item.key)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => handleSendReply(item.key)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-slate-600" />
            <p className="text-sm">You're all caught up! No notifications.</p>
          </div>
        )}
      </div>
    </div>
  );
};
