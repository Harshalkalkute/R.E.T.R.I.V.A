import React, { useState } from 'react';
import { 
  Bell, 
  ChevronDown, 
  Check, 
  Menu, 
  X,
  Search,
  Compass,
  Layers,
  Sparkles,
  User as UserIcon,
  LogOut,
  LayoutDashboard,
  Database,
  ShieldCheck,
  Plus
} from 'lucide-react';
import type { User, NotificationItem } from '../types/index.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface NavbarProps {
  notifications: NotificationItem[];
  onOpenReportModal: (type: 'lost' | 'found') => void;
  activeTab: 'browse' | 'matches' | 'stats' | 'dashboard';
  setActiveTab: (tab: 'browse' | 'matches' | 'stats' | 'dashboard') => void;
  onOpenItemDetail: (itemId: string) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  matchCount: number;
  onOpenAuthModal: (mode?: 'signin' | 'signup') => void;
  onOpenSetupModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  notifications,
  onOpenReportModal,
  activeTab,
  setActiveTab,
  onOpenItemDetail,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  matchCount,
  onOpenAuthModal,
  onOpenSetupModal,
}) => {
  const { user, profile, signOut, isConfigured } = useAuth();

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleProtectedAction = (action: () => void) => {
    if (!user && !profile) {
      onOpenAuthModal('signin');
    } else {
      action();
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#0b0f17]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand & Primary Navigation */}
        <div className="flex items-center gap-8">
          {/* Logo & Name */}
          <button 
            onClick={() => setActiveTab('browse')}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 group-hover:border-sky-500/40 transition-colors">
              <span className="font-mono font-bold text-sm tracking-tighter">R</span>
            </div>
            <span className="font-semibold text-base tracking-tight text-white group-hover:text-slate-200 transition-colors">
              RETRIVA
            </span>
          </button>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1">
            <button
              onClick={() => setActiveTab('browse')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'browse'
                  ? 'text-white bg-white/[0.08]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              Browse Items
            </button>

            <button
              onClick={() => setActiveTab('matches')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === 'matches'
                  ? 'text-white bg-white/[0.08]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              <span>AI Matches</span>
              {matchCount > 0 && (
                <span className="px-1.5 py-0.2 text-xs font-medium rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/25">
                  {matchCount}
                </span>
              )}
            </button>

            {/* Dashboard Nav Link (shows for authenticated users) */}
            {(user || profile) && (
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'dashboard'
                    ? 'text-white bg-white/[0.08]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </button>
            )}
          </nav>
        </div>

        {/* Right: Actions, Notifications, User Auth */}
        <div className="flex items-center gap-3">
          {/* Supabase Status Pill */}
          <button
            onClick={onOpenSetupModal}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-slate-300 font-mono transition-colors cursor-pointer"
            title="Inspect Supabase PostgreSQL & Auth connection"
          >
            <Database className="w-3 h-3 text-sky-400" />
            <span>Supabase</span>
            <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
          </button>

          {/* Report Buttons */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => handleProtectedAction(() => onOpenReportModal('lost'))}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] transition-colors cursor-pointer"
            >
              Report Lost
            </button>

            <button
              onClick={() => handleProtectedAction(() => onOpenReportModal('found'))}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 transition-colors shadow-sm cursor-pointer"
            >
              Report Found
            </button>
          </div>

          {/* Notifications Icon (Authenticated) */}
          {(user || profile) && (
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowUserDropdown(false);
                }}
                className="relative p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
                title="Notifications"
                aria-label="View notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sky-400 ring-2 ring-[#0b0f17]" />
                )}
              </button>

              {/* Notifications Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-88 rounded-xl bg-[#111726] border border-white/[0.08] shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <span className="font-semibold text-xs text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={onMarkAllNotificationsRead}
                        className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-white/[0.04] max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-center py-6 text-xs text-slate-500">No new notifications</p>
                    ) : (
                      notifications.map(notif => (
                        <div
                          key={notif.id}
                          onClick={() => {
                            onMarkNotificationRead(notif.id);
                            if (notif.relatedItemId) {
                              onOpenItemDetail(notif.relatedItemId);
                              setShowNotifications(false);
                            }
                          }}
                          className={`p-3 text-left transition-colors cursor-pointer rounded-lg my-1 ${
                            notif.read ? 'opacity-60 hover:bg-white/[0.02]' : 'bg-white/[0.04] hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium text-xs text-slate-200">{notif.title}</span>
                            {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{notif.message}</p>
                          <span className="text-[10px] text-slate-500 mt-1.5 block">
                            {new Date(notif.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Auth: Sign In & Get Started OR Profile Dropdown */}
          {user || profile ? (
            /* Logged-in Profile Menu */
            <div className="relative">
              <button
                onClick={() => {
                  setShowUserDropdown(!showUserDropdown);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-2 p-1 pl-2 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <span className="text-xs font-medium text-slate-300 hidden sm:inline">
                  {profile?.name || user?.email?.split('@')[0]}
                </span>
                <img
                  src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'}
                  alt={profile?.name || 'User'}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-white/10"
                />
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {showUserDropdown && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#111726] border border-white/[0.08] shadow-2xl p-2 z-50">
                  <div className="px-3 py-2 border-b border-white/[0.06]">
                    <p className="text-xs font-semibold text-white truncate">
                      {profile?.name || user?.email?.split('@')[0]}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">{profile?.email || user?.email}</p>
                    {profile?.verified && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-medium mt-1">
                        <ShieldCheck className="w-3 h-3" />
                        Verified Member
                      </span>
                    )}
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setActiveTab('dashboard');
                        setShowUserDropdown(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
                      <span>My Dashboard</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowUserDropdown(false);
                        onOpenSetupModal();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Supabase Database Status</span>
                    </button>

                    <div className="my-1 border-t border-white/[0.06]" />

                    <button
                      onClick={async () => {
                        setShowUserDropdown(false);
                        await signOut();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Unauthenticated: Clearly visible Sign In and Get Started buttons */
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuthModal('signin')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => onOpenAuthModal('signup')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm cursor-pointer"
              >
                Get Started
              </button>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0b0f17] px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                handleProtectedAction(() => onOpenReportModal('lost'));
                setMobileMenuOpen(false);
              }}
              className="py-2 text-center text-xs font-medium rounded-lg bg-white/[0.05] text-slate-200"
            >
              Report Lost
            </button>
            <button
              onClick={() => {
                handleProtectedAction(() => onOpenReportModal('found'));
                setMobileMenuOpen(false);
              }}
              className="py-2 text-center text-xs font-semibold rounded-lg bg-sky-400 text-slate-950"
            >
              Report Found
            </button>
          </div>

          <div className="space-y-1 pt-2">
            <button
              onClick={() => {
                setActiveTab('browse');
                setMobileMenuOpen(false);
              }}
              className="w-full text-left py-2 px-3 rounded-lg text-sm text-slate-300 hover:bg-white/[0.04]"
            >
              Browse Items
            </button>
            <button
              onClick={() => {
                setActiveTab('matches');
                setMobileMenuOpen(false);
              }}
              className="w-full text-left py-2 px-3 rounded-lg text-sm text-slate-300 hover:bg-white/[0.04]"
            >
              AI Matches ({matchCount})
            </button>
            {(user || profile) && (
              <button
                onClick={() => {
                  setActiveTab('dashboard');
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left py-2 px-3 rounded-lg text-sm text-slate-300 hover:bg-white/[0.04]"
              >
                My Dashboard
              </button>
            )}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSetupModal();
              }}
              className="w-full text-left py-2 px-3 rounded-lg text-sm text-sky-400 hover:bg-white/[0.04]"
            >
              Supabase Status &amp; SQL Setup
            </button>
          </div>

          {/* Mobile Auth button */}
          {!user && !profile && (
            <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthModal('signin');
                }}
                className="flex-1 py-2 rounded-lg text-xs font-medium text-slate-300 border border-white/[0.1] text-center"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthModal('signup');
                }}
                className="flex-1 py-2 rounded-lg text-xs font-semibold bg-sky-400 text-slate-950 text-center"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
