import {
  Bell,
  CalendarClock,
  LayoutDashboard,
  LogIn,
  LogOut,
  PenSquare,
  Settings,
  X,
} from 'lucide-react';
import type { DashboardView } from '../types/automation';
import type { UILanguage } from '../types/phone';

interface DashboardSidebarProps {
  activeView: DashboardView;
  onSelectView: (view: DashboardView) => void;
  lang: UILanguage;
  userDisplayName: string;
  userEmail: string;
  userPhotoUrl?: string;
  isSignedIn: boolean;
  scheduledCount: number;
  noticesCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  onLoginClick: () => void;
}

export function DashboardSidebar({
  activeView,
  onSelectView,
  lang,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  isSignedIn,
  scheduledCount,
  noticesCount,
  mobileOpen,
  onCloseMobile,
  onLogout,
  onLoginClick,
}: DashboardSidebarProps) {
  const workspaceItems: Array<{
    id: DashboardView;
    labelEn: string;
    labelBn: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'studio', labelEn: 'Write with AI', labelBn: 'পোস্ট তৈরি (AI)', icon: PenSquare },
    {
      id: 'bulk',
      labelEn: 'Bulk schedule',
      labelBn: 'বাল্ক শিডিউল',
      icon: CalendarClock,
      count: scheduledCount > 0 ? scheduledCount : undefined,
    },
  ];

  const accountItems: Array<{
    id: DashboardView;
    labelEn: string;
    labelBn: string;
    icon: typeof Settings;
    count?: number;
  }> = [
    { id: 'settings', labelEn: 'Settings', labelBn: 'সেটিংস', icon: Settings },
    {
      id: 'notices',
      labelEn: 'Notices',
      labelBn: 'নোটিশ',
      icon: Bell,
      count: noticesCount > 0 ? noticesCount : undefined,
    },
  ];

  const handleNav = (id: DashboardView) => {
    onSelectView(id);
    onCloseMobile();
  };

  const initials = (userDisplayName || 'SP')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800/90 text-slate-800 dark:text-slate-200">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-white font-display font-bold text-sm">
            SP
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
              SpecPress Auto
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {lang === 'bn' ? 'মোবাইল · ব্লগার অটো' : 'AI · Blogger Studio'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'ওয়ার্কস্পেস' : 'Workspace'}
          </div>
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </span>
                {item.id === 'studio' ? (
                  <span className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shrink-0">
                    AI
                  </span>
                ) : (
                  item.count !== undefined && (
                    <span className="font-mono text-[11px] font-bold tabular-nums text-orange-700 dark:text-orange-400">
                      {item.count}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account'}
          </div>
          {accountItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-3 space-y-2">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          {userPhotoUrl ? (
            <img
              src={userPhotoUrl}
              alt={userDisplayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {userDisplayName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {userEmail}
            </div>
          </div>
        </div>

        {isSignedIn ? (
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full min-h-[36px] items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'লগ আউট' : 'Log out'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLoginClick}
            className="flex w-full min-h-[36px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'Google দিয়ে লগইন করুন' : 'Sign in with Google'}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[260px] max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
