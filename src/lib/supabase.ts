import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { ItemReport } from '../types/index.ts';

// 1. Resolve Supabase credentials from Vite environment or localStorage override
export function getStoredSupabaseConfig(): { url: string; anonKey: string; isConfigured: boolean; source: 'env' | 'storage' | 'none' } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (envUrl && envKey && !envUrl.includes('your-project')) {
    return { url: envUrl, anonKey: envKey, isConfigured: true, source: 'env' };
  }

  try {
    const localUrl = (localStorage.getItem('retriva_supabase_url') || '').trim();
    const localKey = (localStorage.getItem('retriva_supabase_anon_key') || '').trim();
    if (localUrl && localKey) {
      return { url: localUrl, anonKey: localKey, isConfigured: true, source: 'storage' };
    }
  } catch {
    // LocalStorage unavailable
  }

  return { url: '', anonKey: '', isConfigured: false, source: 'none' };
}

export function saveCustomSupabaseConfig(url: string, anonKey: string) {
  try {
    localStorage.setItem('retriva_supabase_url', url.trim());
    localStorage.setItem('retriva_supabase_anon_key', anonKey.trim());
    // Also notify backend server so backend sync matches
    syncSupabaseConfigToBackend(url.trim(), anonKey.trim()).catch(() => {});
    window.location.reload();
  } catch (err) {
    console.error('Failed to save Supabase config to storage:', err);
  }
}

export function clearCustomSupabaseConfig() {
  try {
    localStorage.removeItem('retriva_supabase_url');
    localStorage.removeItem('retriva_supabase_anon_key');
    window.location.reload();
  } catch (err) {
    console.error('Failed to clear Supabase config from storage:', err);
  }
}

export async function syncSupabaseConfigToBackend(url: string, anonKey: string): Promise<boolean> {
  try {
    const res = await fetch('/api/config/supabase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, anonKey }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const config = getStoredSupabaseConfig();

// 2. Initialize Supabase Client
export const supabase: SupabaseClient | null = config.isConfigured
  ? createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const isSupabaseReady = Boolean(supabase);

// Automatically notify backend server on startup if credentials exist
if (config.isConfigured) {
  syncSupabaseConfigToBackend(config.url, config.anonKey).catch(() => {});
}

// 3. Schema & Database Health Inspector
export interface SchemaHealthReport {
  connected: boolean;
  profilesTableExists: boolean;
  reportsTableExists: boolean;
  storageBucketExists: boolean;
  profilesError?: string;
  reportsError?: string;
  storageError?: string;
  checkedAt: string;
}

export async function inspectSupabaseDatabase(): Promise<SchemaHealthReport> {
  const result: SchemaHealthReport = {
    connected: false,
    profilesTableExists: false,
    reportsTableExists: false,
    storageBucketExists: false,
    checkedAt: new Date().toISOString(),
  };

  if (!supabase) return result;

  try {
    // Check Profiles Table
    const { error: profileErr } = await supabase
      .from('profiles')
      .select('id')
      .limit(1);

    if (!profileErr) {
      result.connected = true;
      result.profilesTableExists = true;
    } else {
      result.profilesError = profileErr.message;
      if (!profileErr.message.includes('schema cache') && profileErr.code !== 'PGRST204') {
        result.connected = true;
      }
    }

    // Check Reports Table
    const { error: reportErr } = await supabase
      .from('reports')
      .select('id')
      .limit(1);

    if (!reportErr) {
      result.connected = true;
      result.reportsTableExists = true;
    } else {
      result.reportsError = reportErr.message;
      if (!reportErr.message.includes('schema cache') && reportErr.code !== 'PGRST204') {
        result.connected = true;
      }
    }

    // Check Storage Bucket
    const { data: bucketData, error: bucketErr } = await supabase.storage.getBucket('item-images');
    if (!bucketErr && bucketData) {
      result.storageBucketExists = true;
    } else {
      result.storageError = bucketErr?.message;
    }

    return result;
  } catch (err: any) {
    result.profilesError = err.message || 'Connection failed';
    return result;
  }
}

// 4. Storage Helper: Upload Item Photos to 'item-images' Bucket
export async function uploadItemImageToStorage(file: File | Blob, fileNamePrefix = 'item'): Promise<string> {
  if (!supabase) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  }

  try {
    const fileExt = file instanceof File ? file.name.split('.').pop() || 'jpg' : 'jpg';
    const filePath = `${fileNamePrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('item-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      console.warn('Supabase storage upload error, falling back to data URL:', error.message);
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }

    const { data: publicUrlData } = supabase.storage
      .from('item-images')
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  } catch (err) {
    console.error('Failed to upload image to Supabase Storage:', err);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  }
}

// 5. Map DB Row <-> App ItemReport
export function mapRowToItemReport(row: any): ItemReport {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    category: row.category,
    description: row.description,
    brand: row.brand || '',
    color: row.color,
    location: {
      address: row.location_address || '',
      city: row.location_city || '',
      area: row.location_area || '',
      landmark: row.location_landmark || '',
      lat: row.location_lat ? Number(row.location_lat) : undefined,
      lng: row.location_lng ? Number(row.location_lng) : undefined,
    },
    date: row.date,
    time: row.time || '',
    images: Array.isArray(row.images) ? row.images : [],
    distinctiveFeatures: Array.isArray(row.distinctive_features) ? row.distinctive_features : [],
    secretIdentifiers: row.secret_identifiers || '',
    reward: row.reward || '',
    status: row.status,
    holdingStatus: row.holding_status,
    userId: row.user_id,
    userContact: {
      name: row.contact_name || 'Anonymous',
      email: row.contact_email || '',
      phone: row.contact_phone || '',
      showPhone: Boolean(row.contact_show_phone),
    },
    matchCount: row.match_count || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapItemReportToRow(item: Partial<ItemReport>, authUserId: string) {
  const row: any = {
    user_id: authUserId,
    type: item.type,
    title: item.title,
    category: item.category,
    description: item.description,
    brand: item.brand || '',
    color: item.color || 'Unspecified',
    location_address: item.location?.address || '',
    location_city: item.location?.city || 'New York',
    location_area: item.location?.area || 'Local Area',
    location_landmark: item.location?.landmark || '',
    location_lat: item.location?.lat,
    location_lng: item.location?.lng,
    date: item.date || new Date().toISOString().split('T')[0],
    time: item.time || '',
    images: Array.isArray(item.images) ? item.images : [],
    distinctive_features: Array.isArray(item.distinctiveFeatures) ? item.distinctiveFeatures : [],
    secret_identifiers: item.secretIdentifiers || '',
    reward: item.reward || '',
    status: item.status || 'active',
    holding_status: item.holdingStatus || 'with_finder',
    contact_name: item.userContact?.name || '',
    contact_email: item.userContact?.email || '',
    contact_phone: item.userContact?.phone || '',
    contact_show_phone: Boolean(item.userContact?.showPhone),
    match_count: item.matchCount || 0,
  };

  // If item already has a valid UUID format, preserve it
  if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) {
    row.id = item.id;
  }

  return row;
}
