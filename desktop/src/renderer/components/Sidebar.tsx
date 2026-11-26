import React from 'react';
import {
  LayoutDashboard,
  Bell,
  MessageSquare,
  Phone,
  Image,
  Smartphone,
  FolderSync,
  ClipboardCheck,
  Users,
  Settings,
  Link,
  Unlink
} from 'lucide-react';
import { DeviceInfo } from '../types';

export type ViewType =
  | 'dashboard'
  | 'notifications'
  | 'messages'
  | 'calls'
  | 'photos'
  | 'mirror'
  | 'files'
  | 'clipboard'
  | 'contacts'
  | 'settings';

interface SidebarProps {
  currentView: ViewType;
  onSelectView: (view: ViewType) => void;
  device: DeviceInfo | null;
  isConnected: boolean;
  onOpenPairing: () => void;
  notificationCount: number;
  unreadSmsCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  device,
  isConnected,
  onOpenPairing,
  notificationCount,
  unreadSmsCount
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: notificationCount },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadSmsCount },
    { id: 'calls', label: 'Calls & Dialer', icon: Phone },
    { id: 'photos', label: 'Photos', icon: Image },
    { id: 'mirror', label: 'Screen Mirror', icon: Smartphone },
    { id: 'files', label: 'File Transfer', icon: FolderSync },
    { id: 'clipboard', label: 'Clipboard Sync', icon: ClipboardCheck },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 h-screen select-none">
      <div>
        {/* App Logo & Title */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Smartphone className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white flex items-center gap-1.5">
              LinkSync <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400">PRO</span>
            </h1>
            <p className="text-xs text-slate-400">Phone Link Alternative</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id as ViewType)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-white text-indigo-600' : 'bg-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Device Connection Footer */}
      <div className="p-4 border-t border-slate-800">
        <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isConnected ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50 animate-pulse' : 'bg-amber-500'
                }`}
              />
              <span className="text-xs font-semibold text-slate-200">
                {isConnected ? device?.name || 'Connected Phone' : 'No Phone Paired'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>{isConnected ? `${device?.ip || '127.0.0.1'}` : 'Not connected'}</span>
            <button
              onClick={onOpenPairing}
              className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors flex items-center gap-1"
            >
              {isConnected ? <Unlink className="w-3 h-3" /> : <Link className="w-3 h-3" />}
              {isConnected ? 'Switch' : 'Pair Phone'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
