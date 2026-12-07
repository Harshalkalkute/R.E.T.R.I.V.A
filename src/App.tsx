/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  Search, 
  Filter, 
  MapPin, 
  Calendar, 
  Sparkles, 
  Cpu, 
  Bot, 
  ShieldCheck, 
  Layers, 
  Radio, 
  CheckCircle2, 
  AlertCircle,
  HelpCircle,
  Compass,
  ArrowUpDown,
  RefreshCw,
  Database
} from 'lucide-react';
import type { 
  ItemReport, 
  MatchRecord, 
  ClaimRecord, 
  NotificationItem, 
  User, 
  FilterState, 
  Category 
} from './types/index.ts';
import { 
  fetchItems, 
  fetchUsers, 
  fetchCurrentUser, 
  fetchNotifications, 
  markNotificationRead, 
  markAllNotificationsRead, 
  createItemReport, 
  updateItem,
  deleteItem,
  fetchPlatformStats,
  fetchItemById
} from './services/api.ts';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { ItemCard } from './components/ItemCard.tsx';
import { ItemDetailModal } from './components/ItemDetailModal.tsx';
import { ReportModal } from './components/ReportModal.tsx';
import { AIMatchingHub } from './components/AIMatchingHub.tsx';
import { ChatbotAssistant } from './components/ChatbotAssistant.tsx';
import { ClaimVerificationModal } from './components/ClaimVerificationModal.tsx';
import { MessagesModal } from './components/MessagesModal.tsx';
import { StatsBanner } from './components/StatsBanner.tsx';
import { LiveWallpaper } from './components/LiveWallpaper.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { SupabaseSetupModal } from './components/SupabaseSetupModal.tsx';
import { DashboardView } from './components/DashboardView.tsx';

const CATEGORIES: Category[] = [
  'Electronics',
  'Wallets & Bags',
  'Keys & Access Cards',
  'Jewelry & Watches',
  'Documents & IDs',
  'Pets',
  'Apparel & Footwear',
  'Eyewear',
  'Luggage',
  'Musical Instruments',
  'Other'
];

function MainApp() {
  const { user, profile, isConfigured, schemaStatus, refreshProfile } = useAuth();

  // Navigation & View state
  const [activeTab, setActiveTab] = useState<'browse' | 'matches' | 'stats' | 'dashboard'>('browse');

  // Resolved active user (Supabase authenticated user or guest fallback)
  const activeUser: User = profile || (user ? {
    id: user.id,
    name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Authenticated User',
    email: user.email || '',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    trustScore: 95,
    verified: true,
    createdAt: user.created_at,
  } : {
    id: 'guest',
    name: 'Guest Visitor',
    email: 'guest@example.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    trustScore: 80,
    verified: false,
    createdAt: new Date().toISOString(),
  });

  // Main data state
  const [items, setItems] = useState<ItemReport[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [stats, setStats] = useState({
    totalLost: 3,
    totalFound: 3,
    totalReturned: 52,
    highConfidenceMatches: 122,
    activeRecoveryRate: '87.4%',
    avgMatchTimeHours: '2.4 hrs',
  });
  const [loading, setLoading] = useState(true);

  // Filters state
  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    type: 'all',
    category: 'All',
    city: 'All',
    dateRange: 'all',
    status: 'all',
    sortBy: 'newest',
  });

  // Modal states
  const [selectedItem, setSelectedItem] = useState<ItemReport | null>(null);
  const [selectedItemMatches, setSelectedItemMatches] = useState<MatchRecord[]>([]);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportModalType, setReportModalType] = useState<'lost' | 'found'>('lost');
  const [editingItem, setEditingItem] = useState<ItemReport | null>(null);
  const [claimModalItem, setClaimModalItem] = useState<ItemReport | null>(null);
  const [messagesModalItem, setMessagesModalItem] = useState<ItemReport | null>(null);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  // Initial catalog & matches load directly from Supabase / server
  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [fetchedItems, platformStats] = await Promise.all([
        fetchItems(),
        fetchPlatformStats(),
      ]);

      setItems(fetchedItems);
      setStats(platformStats);

      // Extract existing match records
      const allMatchesRes = await fetch('/api/items/item_101');
      if (allMatchesRes.ok) {
        const item101Data = await allMatchesRes.json();
        let combined = [...(item101Data.matches || [])];
        try {
          const item103Res = await fetch('/api/items/item_103');
          if (item103Res.ok) {
            const item103Data = await item103Res.json();
            combined = [...combined, ...(item103Data.matches || [])];
          }
        } catch {
          // ignore
        }
        const unique = Array.from(new Map(combined.map(m => [m.id, m])).values());
        setMatches(unique);
      }
    } catch (err: any) {
      console.warn('Initial data load notice:', err.message);
      // Fallback to local server database if Supabase tables are pending creation
      try {
        const fallbackRes = await fetch('/api/items');
        if (fallbackRes.ok) {
          const fallbackItems = await fallbackRes.json();
          setItems(fallbackItems);
        }
      } catch {
        // ignore
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [user?.id]);

  // Sync notifications when authenticated user changes
  useEffect(() => {
    if (user?.id) {
      fetchNotifications(user.id)
        .then(notifs => setNotifications(notifs))
        .catch(err => console.warn('Could not fetch notifications:', err));
    } else {
      setNotifications([]);
    }
  }, [user?.id]);

  // Open item detail
  const handleOpenItemDetail = async (id: string) => {
    try {
      const data = await fetchItemById(id);
      setSelectedItem(data.item);
      setSelectedItemMatches(data.matches || []);
    } catch (err) {
      console.error('Error loading item:', err);
    }
  };

  // Mark notification read
  const handleMarkNotificationRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleMarkAllNotificationsRead = async () => {
    if (user) {
      await markAllNotificationsRead(user.id);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
  };

  // Protected: Prompt auth if user not logged in
  const handleOpenReportModal = (type: 'lost' | 'found') => {
    if (!user) {
      setAuthModalMode('signin');
      setAuthModalOpen(true);
      return;
    }
    setEditingItem(null);
    setReportModalType(type);
    setReportModalOpen(true);
  };

  const handleEditItem = (item: ItemReport) => {
    setEditingItem(item);
    setReportModalType(item.type);
    setReportModalOpen(true);
  };

  // Create or Update report
  const handleCreateOrUpdateReport = async (reportData: Partial<ItemReport>) => {
    if (editingItem) {
      const updated = await updateItem(editingItem.id, reportData);
      setItems(prev => prev.map(i => i.id === editingItem.id ? updated : i));
      setEditingItem(null);
    } else {
      const created = await createItemReport({
        ...reportData,
        userId: user ? user.id : activeUser.id,
        userContact: {
          name: activeUser.name,
          email: activeUser.email,
          phone: activeUser.phone,
          showPhone: reportData.userContact?.showPhone ?? false,
        },
      });
      setItems(prev => [created, ...prev]);
    }

    // Refresh stats and notifications
    fetchPlatformStats().then(setStats).catch(() => {});
    if (user) {
      fetchNotifications(user.id).then(setNotifications).catch(() => {});
    }
  };

  // Status update
  const handleUpdateStatus = async (itemId: string, status: string) => {
    const updated = await updateItem(itemId, { status: status as any });
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, status: status as any } : i));
    if (selectedItem?.id === itemId) {
      setSelectedItem(prev => prev ? { ...prev, status: status as any } : null);
    }
  };

  // Delete item
  const handleDeleteItem = async (itemId: string) => {
    await deleteItem(itemId);
    setItems(prev => prev.filter(i => i.id !== itemId));
    setMatches(prev => prev.filter(m => m.lostItemId !== itemId && m.foundItemId !== itemId));
    if (selectedItem?.id === itemId) setSelectedItem(null);
  };

  // Filter and sort items
  const filteredItems = items.filter(item => {
    // Type tab
    if (filters.type === 'lost' && item.type !== 'lost') return false;
    if (filters.type === 'found' && item.type !== 'found') return false;
    if (filters.type === 'my_reports' && (!user || item.userId !== user.id)) return false;

    // Category
    if (filters.category !== 'All' && item.category.toLowerCase() !== filters.category.toLowerCase()) {
      return false;
    }

    // City
    if (filters.city !== 'All' && item.location.city.toLowerCase() !== filters.city.toLowerCase()) {
      return false;
    }

    // Status
    if (filters.status !== 'all' && item.status !== filters.status) {
      return false;
    }

    // Search query
    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      const matchText = 
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q)) ||
        item.color.toLowerCase().includes(q) ||
        item.location.address.toLowerCase().includes(q) ||
        item.location.area.toLowerCase().includes(q) ||
        item.distinctiveFeatures.some(f => f.toLowerCase().includes(q));
      if (!matchText) return false;
    }

    return true;
  });

  // Unique cities in current catalog
  const availableCities = Array.from(new Set(items.map(i => i.location.city)));

  return (
    <div className="relative min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col font-sans selection:bg-cyan-500/20 selection:text-cyan-200">
      {/* Creative Background Live Wallpaper (Canvas + Multi-mode Atmospheric Controller) */}
      <LiveWallpaper />

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Navbar */}
        <Navbar
          notifications={notifications}
          onOpenReportModal={handleOpenReportModal}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenItemDetail={handleOpenItemDetail}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          matchCount={matches.length}
          onOpenAuthModal={(mode) => {
            setAuthModalMode(mode || 'signin');
            setAuthModalOpen(true);
          }}
          onOpenSetupModal={() => setSetupModalOpen(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1">
          {activeTab === 'browse' && (
            <div>
              {/* Hero Section */}
              <HeroSection
                filters={filters}
                onFilterChange={(updates) => setFilters(prev => ({ ...prev, ...updates }))}
                onOpenReportModal={handleOpenReportModal}
                categories={CATEGORIES}
              />

              {/* Catalog Filter Bar & Grid */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {/* Type Switcher Tabs (All, Lost, Found, My Reports) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08] w-fit">
                    <button
                      onClick={() => setFilters(prev => ({ ...prev, type: 'all' }))}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        filters.type === 'all'
                          ? 'bg-white/[0.1] text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      All Reports ({items.length})
                    </button>

                    <button
                      onClick={() => setFilters(prev => ({ ...prev, type: 'lost' }))}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                        filters.type === 'lost'
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                      Lost ({items.filter(i => i.type === 'lost').length})
                    </button>

                    <button
                      onClick={() => setFilters(prev => ({ ...prev, type: 'found' }))}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                        filters.type === 'found'
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                      Found ({items.filter(i => i.type === 'found').length})
                    </button>

                    {user && (
                      <button
                        onClick={() => setFilters(prev => ({ ...prev, type: 'my_reports' }))}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                          filters.type === 'my_reports'
                            ? 'bg-white/[0.1] text-white shadow-xs'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        My Reports ({items.filter(i => i.userId === user.id).length})
                      </button>
                    )}
                  </div>

                  {/* City & Status filter dropdowns */}
                  <div className="flex items-center gap-2">
                    <select
                      value={filters.city}
                      onChange={(e) => setFilters(prev => ({ ...prev, city: e.target.value }))}
                      className="px-3 py-1.5 rounded-xl bg-[#0e1422] border border-white/[0.08] text-xs text-slate-300 focus:border-cyan-500/40 focus:outline-none transition-colors"
                    >
                      <option value="All">All Cities</option>
                      {availableCities.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>

                    <select
                      value={filters.status}
                      onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                      className="px-3 py-1.5 rounded-xl bg-[#0e1422] border border-white/[0.08] text-xs text-slate-300 focus:border-cyan-500/40 focus:outline-none transition-colors"
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="claimed">Claimed</option>
                      <option value="returned">Returned</option>
                    </select>

                    <button
                      onClick={() => loadInitialData()}
                      className="p-1.5 rounded-xl bg-[#0e1422] border border-white/[0.08] text-slate-400 hover:text-white transition-colors"
                      title="Refresh Catalog"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Items Grid */}
                {loading ? (
                  <div className="py-20 text-center space-y-3">
                    <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-400">Loading catalog...</p>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-20 rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.08] text-center space-y-3">
                    <HelpCircle className="w-10 h-10 text-slate-500 mx-auto" />
                    <h3 className="font-semibold text-sm text-white">No reports match your current filters</h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Try adjusting search terms or resetting filters to see available reports.
                    </p>
                    <div className="pt-2">
                      <button
                        onClick={() => setFilters({
                          searchQuery: '',
                          type: 'all',
                          category: 'All',
                          city: 'All',
                          dateRange: 'all',
                          status: 'all',
                          sortBy: 'newest',
                        })}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 transition-colors"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredItems.map(item => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        onOpenDetail={handleOpenItemDetail}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* User Dashboard Tab */}
          {activeTab === 'dashboard' && (
            <DashboardView
              userReports={items.filter(i => user ? i.userId === user.id : false)}
              matches={matches}
              onOpenReportModal={handleOpenReportModal}
              onOpenItemDetail={handleOpenItemDetail}
              onUpdateItemStatus={handleUpdateStatus}
              onDeleteItem={handleDeleteItem}
              onEditItem={handleEditItem}
              onOpenAuthModal={() => {
                setAuthModalMode('signin');
                setAuthModalOpen(true);
              }}
            />
          )}

          {/* Matches Tab */}
          {activeTab === 'matches' && (
            <AIMatchingHub
              matches={matches}
              allItems={items}
              currentUser={activeUser}
              onOpenItemDetail={handleOpenItemDetail}
              onOpenClaimModal={(item) => setClaimModalItem(item)}
              onOpenMessagesModal={(item) => setMessagesModalItem(item)}
              onAddMatchRecord={(newMatch) => setMatches(prev => [newMatch, ...prev])}
            />
          )}

          {/* Stats Tab */}
          {activeTab === 'stats' && (
            <StatsBanner stats={stats} />
          )}
        </main>

        {/* Floating AI Assistant Trigger Button (Subtle, non-distracting) */}
        {!chatbotOpen && (
          <button
            onClick={() => setChatbotOpen(true)}
            className="fixed bottom-6 right-6 z-40 px-3.5 py-2.5 rounded-full bg-[#111726] border border-white/[0.12] hover:border-white/[0.22] hover:bg-[#161f33] text-slate-300 hover:text-white shadow-lg shadow-black/40 transition-all flex items-center gap-2 cursor-pointer text-xs font-medium"
            aria-label="Open AI Assistant"
          >
            <Bot className="w-4 h-4 text-cyan-400" />
            <span>Assistant</span>
          </button>
        )}

        {/* Chatbot Assistant Modal */}
        <ChatbotAssistant
          isOpen={chatbotOpen}
          onClose={() => setChatbotOpen(false)}
          onOpenReportModal={handleOpenReportModal}
          onOpenItemDetail={handleOpenItemDetail}
          allItems={items}
          currentUser={activeUser}
          onReportCreated={handleCreateOrUpdateReport}
          onNavigateToDashboard={() => setActiveTab('dashboard')}
          onOpenAuthModal={() => {
            setAuthModalMode('signin');
            setAuthModalOpen(true);
          }}
        />

        {/* Item Detail Modal */}
        {selectedItem && (
          <ItemDetailModal
            item={selectedItem}
            matches={selectedItemMatches}
            currentUser={activeUser}
            onClose={() => setSelectedItem(null)}
            onOpenClaimModal={(item) => {
              if (!user) {
                setAuthModalMode('signin');
                setAuthModalOpen(true);
                return;
              }
              setSelectedItem(null);
              setClaimModalItem(item);
            }}
            onOpenMessagesModal={(item) => {
              if (!user) {
                setAuthModalMode('signin');
                setAuthModalOpen(true);
                return;
              }
              setSelectedItem(null);
              setMessagesModalItem(item);
            }}
            onSelectMatch={(match) => {
              setSelectedItem(null);
              setActiveTab('matches');
            }}
            onUpdateStatus={async (itemId, status) => {
              await handleUpdateStatus(itemId, status);
            }}
          />
        )}

        {/* Report Modal (Create or Edit) */}
        {reportModalOpen && (
          <ReportModal
            initialType={reportModalType}
            currentUser={activeUser}
            editingItem={editingItem}
            onClose={() => {
              setReportModalOpen(false);
              setEditingItem(null);
            }}
            onSubmit={handleCreateOrUpdateReport}
            categories={CATEGORIES}
          />
        )}

        {/* Claim Verification Modal */}
        {claimModalItem && (
          <ClaimVerificationModal
            item={claimModalItem}
            currentUser={activeUser}
            onClose={() => setClaimModalItem(null)}
            onSuccess={() => {
              loadInitialData();
            }}
          />
        )}

        {/* Messages Modal */}
        {messagesModalItem && (
          <MessagesModal
            item={messagesModalItem}
            currentUser={activeUser}
            onClose={() => setMessagesModalItem(null)}
          />
        )}

        {/* Auth Modal (Sign In, Register, Forgot Password) */}
        <AuthModal
          isOpen={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onOpenSetup={() => setSetupModalOpen(true)}
        />

        {/* Supabase Setup & SQL Schema Modal */}
        <SupabaseSetupModal
          isOpen={setupModalOpen}
          onClose={() => setSetupModalOpen(false)}
        />

        {/* Footer */}
        <footer className="border-t border-white/[0.06] bg-[#080c14]/75 backdrop-blur-sm py-8 mt-16 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span className="font-semibold text-slate-300 tracking-tight">RETRIVA</span>
              <span className="text-slate-600">•</span>
              <span>Lost &amp; Found Platform</span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <button 
                onClick={() => setSetupModalOpen(true)} 
                className="hover:text-sky-400 transition-colors cursor-pointer flex items-center gap-1"
              >
                <Database className="w-3 h-3 text-emerald-400" />
                <span>Supabase PostgreSQL &amp; Auth Audit</span>
              </button>
              <span>•</span>
              <span>Secure Handoffs</span>
              <span>•</span>
              <span>AI-Assisted Matching</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
