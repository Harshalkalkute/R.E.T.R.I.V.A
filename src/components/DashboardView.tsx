import React, { useState } from 'react';
import { 
  User as UserIcon, 
  MapPin, 
  Calendar, 
  Sparkles, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  Layers, 
  Plus, 
  ArrowRight, 
  ExternalLink,
  Phone,
  Mail,
  RefreshCw,
  Search,
  Filter
} from 'lucide-react';
import type { ItemReport, MatchRecord, User } from '../types/index.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface DashboardViewProps {
  userReports: ItemReport[];
  matches: MatchRecord[];
  onOpenReportModal: (type: 'lost' | 'found') => void;
  onOpenItemDetail: (id: string) => void;
  onUpdateItemStatus: (id: string, status: string) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onEditItem: (item: ItemReport) => void;
  onOpenAuthModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  userReports,
  matches,
  onOpenReportModal,
  onOpenItemDetail,
  onUpdateItemStatus,
  onDeleteItem,
  onEditItem,
  onOpenAuthModal,
}) => {
  const { user, profile, updateProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<'all' | 'lost' | 'found' | 'matches' | 'profile'>('all');
  const [profileName, setProfileName] = useState(profile?.name || '');
  const [profilePhone, setProfilePhone] = useState(profile?.phone || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!user && !profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="p-8 rounded-3xl bg-[#0f1523]/80 border border-white/[0.08] shadow-2xl space-y-4 max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center mx-auto">
            <UserIcon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white">Sign In Required</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Please sign in to access your personal dashboard, track previously filed lost and found reports, and review AI match correlations.
          </p>
          <button
            onClick={onOpenAuthModal}
            className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  const lostReports = userReports.filter(r => r.type === 'lost');
  const foundReports = userReports.filter(r => r.type === 'found');
  
  // Find matches relevant to the user's reports
  const userItemIds = new Set(userReports.map(r => r.id));
  const userMatches = matches.filter(
    m => userItemIds.has(m.lostItemId) || userItemIds.has(m.foundItemId)
  );

  const displayedReports = activeTab === 'lost' 
    ? lostReports 
    : activeTab === 'found' 
      ? foundReports 
      : userReports;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileMessage(null);

    const res = await updateProfile({
      name: profileName,
      phone: profilePhone,
    });

    setIsUpdatingProfile(false);
    if (res.error) {
      setProfileMessage({ type: 'error', text: res.error.message });
    } else {
      setProfileMessage({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => setProfileMessage(null), 3000);
    }
  };

  const confirmDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this report? This action cannot be undone.')) {
      setDeletingId(id);
      try {
        await onDeleteItem(id);
      } finally {
        setDeletingId(null);
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header Card */}
      <div className="p-6 rounded-2xl bg-[#0f1523]/80 border border-white/[0.08] backdrop-blur-md shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <img
            src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'}
            alt={profile?.name}
            className="w-16 h-16 rounded-2xl object-cover border border-white/[0.12] shadow-md"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white tracking-tight">{profile?.name || user?.email?.split('@')[0]}</h1>
              {profile?.verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-medium">
                  <ShieldCheck className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono flex items-center gap-2">
              <Mail className="w-3 h-3 text-slate-500" />
              {profile?.email || user?.email}
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              User ID: <span className="text-slate-400">{user?.id || profile?.id}</span>
            </p>
          </div>
        </div>

        {/* Quick Report CTAs */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onOpenReportModal('lost')}
            className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.1] text-xs font-medium transition-colors cursor-pointer"
          >
            + File Lost Report
          </button>
          <button
            onClick={() => onOpenReportModal('found')}
            className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            + File Found Report
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0f1523]/60 border border-white/[0.06]">
          <p className="text-xs text-slate-400 font-medium">Total Reports</p>
          <p className="text-2xl font-bold text-white mt-1">{userReports.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0f1523]/60 border border-white/[0.06]">
          <p className="text-xs text-slate-400 font-medium">Lost Items</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">{lostReports.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0f1523]/60 border border-white/[0.06]">
          <p className="text-xs text-slate-400 font-medium">Found Items</p>
          <p className="text-2xl font-bold text-cyan-400 mt-1">{foundReports.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0f1523]/60 border border-white/[0.06]">
          <p className="text-xs text-slate-400 font-medium">Potential Matches</p>
          <p className="text-2xl font-bold text-sky-400 mt-1">{userMatches.length}</p>
        </div>
      </div>

      {/* Dashboard Sub-tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08] w-fit">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'all' ? 'bg-white/[0.1] text-white shadow-xs' : 'text-slate-400 hover:text-white'
          }`}
        >
          All My Reports ({userReports.length})
        </button>
        <button
          onClick={() => setActiveTab('lost')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'lost' ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' : 'text-slate-400 hover:text-white'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
          Lost ({lostReports.length})
        </button>
        <button
          onClick={() => setActiveTab('found')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'found' ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          Found ({foundReports.length})
        </button>
        <button
          onClick={() => setActiveTab('matches')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'matches' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          AI Matches ({userMatches.length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            activeTab === 'profile' ? 'bg-white/[0.1] text-white shadow-xs' : 'text-slate-400 hover:text-white'
          }`}
        >
          Profile Settings
        </button>
      </div>

      {/* Tab Content: Reports */}
      {(activeTab === 'all' || activeTab === 'lost' || activeTab === 'found') && (
        <div className="space-y-4">
          {displayedReports.length === 0 ? (
            <div className="py-16 rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.08] text-center space-y-3">
              <Layers className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="font-semibold text-sm text-white">No reports found in this tab</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                You have not filed any {activeTab !== 'all' ? activeTab : ''} reports yet.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => onOpenReportModal(activeTab === 'found' ? 'found' : 'lost')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors"
                >
                  File a Report Now
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedReports.map(item => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#0f1523] border border-white/[0.08] overflow-hidden flex flex-col hover:border-white/[0.16] transition-all shadow-md group"
                >
                  {/* Image banner */}
                  <div className="relative aspect-video bg-[#090d16] overflow-hidden">
                    {item.images && item.images.length > 0 ? (
                      <img
                        src={item.images[0]}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs font-mono">
                        No photo provided
                      </div>
                    )}
                    {/* Status pill */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider ${
                        item.type === 'lost'
                          ? 'bg-rose-500/80 text-white'
                          : 'bg-cyan-500/80 text-slate-950 font-bold'
                      }`}>
                        {item.type}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium capitalize ${
                        item.status === 'returned'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : item.status === 'claimed'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-semibold text-sm text-white line-clamp-1 group-hover:text-sky-300 transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                        {item.description}
                      </p>

                      <div className="mt-3 space-y-1 text-[11px] text-slate-400">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          <span>{item.location.city} • {item.location.area}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>{item.date}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {/* Status Switcher */}
                        <select
                          value={item.status}
                          onChange={(e) => onUpdateItemStatus(item.id, e.target.value)}
                          className="px-2 py-1 rounded-lg bg-[#090d16] border border-white/[0.1] text-[11px] text-slate-300 focus:border-sky-500/50 focus:outline-none"
                        >
                          <option value="active">Active</option>
                          <option value="in_review">In Review</option>
                          <option value="claimed">Claimed</option>
                          <option value="returned">Returned</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => onOpenItemDetail(item.id)}
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onEditItem(item)}
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="Edit Report"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => confirmDelete(item.id)}
                          disabled={deletingId === item.id}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                          title="Delete Report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Matches */}
      {activeTab === 'matches' && (
        <div className="space-y-4">
          {userMatches.length === 0 ? (
            <div className="py-16 rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.08] text-center space-y-3">
              <Sparkles className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="font-semibold text-sm text-white">No AI matches detected yet</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                RETRIVA's AI continuously monitors incoming lost and found reports. When a high-confidence match is identified, you will receive an alert here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {userMatches.map(match => (
                <div
                  key={match.id}
                  className="p-4 rounded-2xl bg-[#0f1523] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        {match.confidenceScore}% Match
                      </span>
                      <span className="text-xs font-semibold text-white">
                        Match ID: {match.id.substring(0, 8)}...
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {match.reasoning}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
                      <span>Lost: {match.lostItemId}</span>
                      <span>•</span>
                      <span>Found: {match.foundItemId}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenItemDetail(match.lostItemId)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs text-white transition-colors cursor-pointer"
                    >
                      Inspect Match
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Profile Settings */}
      {activeTab === 'profile' && (
        <div className="max-w-xl p-6 rounded-2xl bg-[#0f1523] border border-white/[0.08] space-y-5">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white">Profile Settings</h3>
            <p className="text-xs text-slate-400">
              Manage your personal contact details and verified recovery information
            </p>
          </div>

          {profileMessage && (
            <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
              profileMessage.type === 'success'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
            }`}>
              {profileMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{profileMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Display Name</label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#090d16] border border-white/[0.1] text-xs text-white focus:border-sky-500/60 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Email Address</label>
              <input
                type="email"
                disabled
                value={profile?.email || user?.email || ''}
                className="w-full px-3.5 py-2 rounded-xl bg-[#090d16]/50 border border-white/[0.05] text-xs text-slate-500 font-mono cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500">Email managed by Supabase Authentication</span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Phone Number (Optional)</label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-3.5 py-2 rounded-xl bg-[#090d16] border border-white/[0.1] text-xs text-white focus:border-sky-500/60 focus:outline-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isUpdatingProfile}
                className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUpdatingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
