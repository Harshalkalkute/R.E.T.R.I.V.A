import type { 
  ItemReport, 
  MatchRecord, 
  ClaimRecord, 
  Message, 
  NotificationItem, 
  User, 
  AIAnalysisResult,
  FilterState,
  Category 
} from '../types/index.ts';
import { supabase, isSupabaseReady, mapRowToItemReport, mapItemReportToRow } from '../lib/supabase.ts';

const API_BASE = '/api';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabase) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    } catch {
      // ignore
    }
  }
  return headers;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function fetchUsers(): Promise<User[]> {
  const res = await fetch(`${API_BASE}/users`);
  return res.json();
}

export async function fetchCurrentUser(userId?: string): Promise<User> {
  const url = userId ? `${API_BASE}/users/current?userId=${encodeURIComponent(userId)}` : `${API_BASE}/users/current`;
  const res = await fetch(url);
  return res.json();
}

export async function updateUserProfile(id: string, updates: Partial<User>): Promise<User> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(updates),
  });
  return res.json();
}

export async function fetchItems(filters?: Partial<FilterState>): Promise<ItemReport[]> {
  if (supabase && isSupabaseReady) {
    try {
      let query = supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (filters?.type && filters.type !== 'all' && filters.type !== 'my_reports') {
        query = query.eq('type', filters.type);
      }
      if (filters?.category && filters.category !== 'All') {
        query = query.ilike('category', filters.category);
      }
      if (filters?.city && filters.city !== 'All') {
        query = query.ilike('location_city', filters.city);
      }
      if (filters?.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }

      const { data, error } = await query;
      if (error) {
        console.warn('Supabase fetch reports warning:', error.message);
        if (error.message.includes('schema cache') || error.code === 'PGRST204') {
          throw new Error("Supabase error: Table 'public.reports' was not found in schema cache. Please execute supabase-schema.sql in your Supabase SQL Editor.");
        }
        throw error;
      }

      if (data) {
        let mapped = data.map(mapRowToItemReport);
        if (filters?.searchQuery?.trim()) {
          const q = filters.searchQuery.toLowerCase();
          mapped = mapped.filter(item => 
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.color.toLowerCase().includes(q) ||
            item.location.area.toLowerCase().includes(q) ||
            item.location.city.toLowerCase().includes(q)
          );
        }
        return mapped;
      }
    } catch (err: any) {
      console.error('Failed to fetch from Supabase reports:', err);
      throw err;
    }
  }

  // Fallback to Express backend if Supabase is unconfigured
  const params = new URLSearchParams();
  if (filters?.type && filters.type !== 'all' && filters.type !== 'my_reports') {
    params.set('type', filters.type);
  }
  if (filters?.category && filters.category !== 'All') {
    params.set('category', filters.category);
  }
  if (filters?.city && filters.city !== 'All') {
    params.set('city', filters.city);
  }
  if (filters?.searchQuery) {
    params.set('search', filters.searchQuery);
  }
  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }

  const res = await fetch(`${API_BASE}/items?${params.toString()}`);
  return res.json();
}

export async function fetchItemById(id: string): Promise<{ item: ItemReport; matches: MatchRecord[] }> {
  if (supabase && isSupabaseReady) {
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .eq('id', id)
      .single();

    if (!error && data) {
      const item = mapRowToItemReport(data);
      let matches: MatchRecord[] = [];
      try {
        const matchesRes = await fetch(`${API_BASE}/items/${id}/matches`);
        if (matchesRes.ok) matches = await matchesRes.json();
      } catch {
        // ignore
      }
      return { item, matches };
    }
  }

  const res = await fetch(`${API_BASE}/items/${id}`);
  if (!res.ok) throw new Error('Item not found');
  return res.json();
}

export async function createItemReport(data: Partial<ItemReport>): Promise<ItemReport> {
  if (supabase && isSupabaseReady) {
    const { data: authData } = await supabase.auth.getUser();
    const authUserId = authData?.user?.id || data.userId;
    if (!authUserId || authUserId === 'guest') {
      throw new Error('Authentication required: You must be logged in to submit a report.');
    }

    // Ensure public.profiles record exists before inserting report (prevents any FK violation)
    if (authData?.user) {
      try {
        await supabase.from('profiles').upsert({
          id: authData.user.id,
          name: authData.user.user_metadata?.full_name || authData.user.email?.split('@')[0] || 'User',
          email: authData.user.email || '',
          avatar: authData.user.user_metadata?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
          phone: data.userContact?.phone || '',
          trust_score: 95,
          verified: true,
          updated_at: new Date().toISOString(),
        });
      } catch (profileErr) {
        console.warn('Profile sync pre-check note:', profileErr);
      }
    }

    const row = mapItemReportToRow(data, authUserId);
    const { data: insertedRow, error } = await supabase
      .from('reports')
      .insert([row])
      .select('*')
      .single();

    if (error) {
      console.error('Supabase report insertion failed:', error);
      if (error.message.includes('schema cache') || error.code === 'PGRST204') {
        throw new Error("Database error: Table 'public.reports' does not exist in your Supabase project. Please execute the SQL schema in Supabase SQL Editor.");
      }
      throw new Error(`Database error saving report: ${error.message} (${error.code || ''})`);
    }

    const createdItem = mapRowToItemReport(insertedRow);

    // Background sync to server for AI matching correlation (non-blocking)
    fetch(`${API_BASE}/items/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createdItem),
    }).catch(e => console.warn('Background AI sync notice:', e));

    return createdItem;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/items`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to create item');
  }
  return res.json();
}

export async function updateItem(id: string, updates: Partial<ItemReport>): Promise<ItemReport> {
  if (supabase && isSupabaseReady) {
    const rowUpdates: any = {};
    if (updates.title !== undefined) rowUpdates.title = updates.title;
    if (updates.category !== undefined) rowUpdates.category = updates.category;
    if (updates.description !== undefined) rowUpdates.description = updates.description;
    if (updates.brand !== undefined) rowUpdates.brand = updates.brand;
    if (updates.color !== undefined) rowUpdates.color = updates.color;
    if (updates.status !== undefined) rowUpdates.status = updates.status;
    if (updates.holdingStatus !== undefined) rowUpdates.holding_status = updates.holdingStatus;
    if (updates.reward !== undefined) rowUpdates.reward = updates.reward;
    if (updates.distinctiveFeatures !== undefined) rowUpdates.distinctive_features = updates.distinctiveFeatures;
    if (updates.images !== undefined) rowUpdates.images = updates.images;
    if (updates.location) {
      if (updates.location.address) rowUpdates.location_address = updates.location.address;
      if (updates.location.city) rowUpdates.location_city = updates.location.city;
      if (updates.location.area) rowUpdates.location_area = updates.location.area;
      if (updates.location.landmark) rowUpdates.location_landmark = updates.location.landmark;
    }
    rowUpdates.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('reports')
      .update(rowUpdates)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Database error updating report: ${error.message}`);
    }
    const updatedItem = mapRowToItemReport(data);
    fetch(`${API_BASE}/items/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedItem),
    }).catch(() => {});
    return updatedItem;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/items/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to update item');
  }
  return res.json();
}

export async function deleteItem(id: string): Promise<{ success: boolean }> {
  if (supabase && isSupabaseReady) {
    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Database error deleting report: ${error.message}`);
    }
    fetch(`${API_BASE}/items/${id}`, { method: 'DELETE' }).catch(() => {});
    return { success: true };
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/items/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to delete item');
  }
  return res.json();
}

export async function fetchItemMatches(id: string): Promise<MatchRecord[]> {
  const res = await fetch(`${API_BASE}/items/${id}/matches`);
  return res.json();
}

export async function compareItemPair(lostItemId: string, foundItemId: string): Promise<MatchRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/ai/compare-pair`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ lostItemId, foundItemId }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to compare items');
  }
  return res.json();
}

export async function extractImageFeatures(image: string, description?: string): Promise<AIAnalysisResult> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/ai/extract-features`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ image, description }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Image analysis failed');
  }
  return res.json();
}

export interface ChatMatchingItem {
  id: string;
  title: string;
  type: 'lost' | 'found';
  category?: string;
  color?: string;
  location?: string;
  date?: string;
  image?: string;
  matchReason?: string;
  confidence?: number;
}

export interface ChatDraftReport {
  type: 'lost' | 'found';
  title?: string;
  category?: Category;
  color?: string;
  brand?: string;
  locationCity?: string;
  locationArea?: string;
  locationAddress?: string;
  date?: string;
  distinctiveFeatures?: string[];
  secretIdentifiers?: string;
  reward?: string;
  isComplete?: boolean;
}

export interface ChatResponse {
  reply: string;
  intent?: 'chat' | 'search' | 'report_in_progress' | 'report_ready' | 'user_reports' | 'general_faq';
  matchingItems?: ChatMatchingItem[];
  draftReport?: ChatDraftReport;
  suggestedActions?: string[];
}

export async function sendChatMessage(
  message: string, 
  conversationHistory: { role: string; content: string }[] = [],
  userId?: string,
  draftReport?: ChatDraftReport
): Promise<ChatResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, conversationHistory, userId, draftReport }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Chat service failed');
  }
  return res.json();
}

export async function submitClaim(data: {
  itemId: string;
  claimantId: string;
  claimantName: string;
  claimantEmail: string;
  proofDescription: string;
  securityAnswers?: string;
}): Promise<ClaimRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/claims`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to submit claim');
  }
  return res.json();
}

export async function fetchClaims(itemId?: string, claimantId?: string): Promise<ClaimRecord[]> {
  const params = new URLSearchParams();
  if (itemId) params.set('itemId', itemId);
  if (claimantId) params.set('claimantId', claimantId);
  const res = await fetch(`${API_BASE}/claims?${params.toString()}`);
  return res.json();
}

export async function updateClaimStatus(claimId: string, status: string, statusNote?: string): Promise<ClaimRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/claims/${claimId}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ status, statusNote }),
  });
  return res.json();
}

export async function fetchMessages(itemId: string): Promise<Message[]> {
  const res = await fetch(`${API_BASE}/messages/${itemId}`);
  return res.json();
}

export async function sendMessage(data: {
  itemId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId?: string;
  content: string;
}): Promise<Message> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function fetchNotifications(userId: string): Promise<NotificationItem[]> {
  const res = await fetch(`${API_BASE}/notifications?userId=${encodeURIComponent(userId)}`);
  return res.json();
}

export async function markNotificationRead(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch(`${API_BASE}/notifications/${id}/read`, { method: 'PUT', headers });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch(`${API_BASE}/notifications/read-all`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ userId }),
  });
}

export async function fetchPlatformStats(): Promise<{
  totalLost: number;
  totalFound: number;
  totalReturned: number;
  highConfidenceMatches: number;
  activeRecoveryRate: string;
  avgMatchTimeHours: string;
}> {
  const res = await fetch(`${API_BASE}/stats`);
  return res.json();
}
