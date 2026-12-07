import React, { useState, useEffect } from 'react';
import { 
  X, 
  Database, 
  Key, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  ExternalLink, 
  ShieldCheck, 
  RefreshCw,
  Terminal,
  Server,
  Layers,
  FileText
} from 'lucide-react';
import { 
  getStoredSupabaseConfig, 
  saveCustomSupabaseConfig, 
  clearCustomSupabaseConfig, 
  isSupabaseReady,
  inspectSupabaseDatabase,
  type SchemaHealthReport
} from '../lib/supabase.ts';

interface SupabaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSchemaUpdated?: () => void;
}

export const SupabaseSetupModal: React.FC<SupabaseSetupModalProps> = ({
  isOpen,
  onClose,
  onSchemaUpdated,
}) => {
  const currentConfig = getStoredSupabaseConfig();

  const [url, setUrl] = useState(currentConfig.url);
  const [anonKey, setAnonKey] = useState(currentConfig.anonKey);
  const [copied, setCopied] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'idle' | 'success' | 'error'; message?: string }>({ status: 'idle' });
  const [activeTab, setActiveTab] = useState<'config' | 'schema' | 'checklist'>('config');
  const [health, setHealth] = useState<SchemaHealthReport | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const runHealthCheck = async () => {
    setCheckingHealth(true);
    try {
      const res = await inspectSupabaseDatabase();
      setHealth(res);
      if (onSchemaUpdated && res.reportsTableExists && res.profilesTableExists) {
        onSchemaUpdated();
      }
    } catch {
      // ignore
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (isOpen && isSupabaseReady) {
      runHealthCheck();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      setTestResult({ status: 'error', message: 'Both Supabase URL and Anon Key are required.' });
      return;
    }
    saveCustomSupabaseConfig(url, anonKey);
  };

  const handleClear = () => {
    clearCustomSupabaseConfig();
  };

  const fullSchemaSql = `-- ====================================================================
-- RETRIVA SUPABASE PRODUCTION DATABASE SCHEMA & SECURITY POLICIES
-- ====================================================================
-- Run this in your Supabase Project > SQL Editor (left sidebar > SQL Editor > New query).
-- Completely safe and idempotent to run multiple times.

-- 1. PROFILES TABLE (Linked directly to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar TEXT DEFAULT 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
  phone TEXT DEFAULT '',
  trust_score INTEGER DEFAULT 95,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. REPORTS TABLE (Lost & Found Item Listings)
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  brand TEXT DEFAULT '',
  color TEXT NOT NULL,
  location_address TEXT NOT NULL,
  location_city TEXT NOT NULL,
  location_area TEXT NOT NULL,
  location_landmark TEXT DEFAULT '',
  location_lat NUMERIC,
  location_lng NUMERIC,
  date DATE NOT NULL,
  time TEXT DEFAULT '',
  images TEXT[] DEFAULT ARRAY[]::TEXT[],
  distinctive_features TEXT[] DEFAULT ARRAY[]::TEXT[],
  secret_identifiers TEXT DEFAULT '',
  reward TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'in_review', 'matched', 'claimed', 'returned')),
  holding_status TEXT DEFAULT 'with_finder',
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT DEFAULT '',
  contact_show_phone BOOLEAN DEFAULT false,
  match_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON public.reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_type_status ON public.reports(type, status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON public.reports(created_at DESC);

-- 3. MATCHES TABLE (AI Correlation & Matchmaking)
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  found_item_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  confidence_score INTEGER NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  status TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested', 'reviewing', 'confirmed', 'rejected')),
  reasoning TEXT NOT NULL,
  item_type_score INTEGER DEFAULT 0,
  color_visual_score INTEGER DEFAULT 0,
  brand_model_score INTEGER DEFAULT 0,
  distinctive_features_score INTEGER DEFAULT 0,
  location_proximity_score INTEGER DEFAULT 0,
  date_time_score INTEGER DEFAULT 0,
  key_matches TEXT[] DEFAULT ARRAY[]::TEXT[],
  differences_to_verify TEXT[] DEFAULT ARRAY[]::TEXT[],
  recommended_verification_question TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 4. CLAIMS TABLE (Ownership claim submissions)
CREATE TABLE IF NOT EXISTS public.claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  item_title TEXT NOT NULL,
  item_type TEXT NOT NULL,
  claimant_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  claimant_name TEXT NOT NULL,
  claimant_email TEXT NOT NULL,
  proof_description TEXT NOT NULL,
  proof_images TEXT[] DEFAULT ARRAY[]::TEXT[],
  security_answers TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'completed')),
  status_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 5. MESSAGES TABLE (Secure in-app communication)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id TEXT NOT NULL,
  item_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  item_title TEXT NOT NULL,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_avatar TEXT DEFAULT '',
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_system BOOLEAN DEFAULT false,
  timestamp TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 6. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('match', 'claim', 'message', 'system')),
  related_item_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  related_match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 7. AUTOMATIC USER PROFILE TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, avatar, trust_score, verified, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'),
    95,
    true,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = COALESCE(EXCLUDED.name, public.profiles.name),
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill existing auth users
INSERT INTO public.profiles (id, name, email, avatar, trust_score, verified)
SELECT 
  u.id,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  COALESCE(u.email, ''),
  COALESCE(u.raw_user_meta_data->>'avatar_url', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'),
  95,
  true
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- 8. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: Public read, User edit own profile
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Reports: Public read, Authenticated create/edit own reports
DROP POLICY IF EXISTS "Anyone can view reports" ON public.reports;
CREATE POLICY "Anyone can view reports" ON public.reports FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users can create reports" ON public.reports;
CREATE POLICY "Authenticated users can create reports" ON public.reports FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own reports" ON public.reports;
CREATE POLICY "Users can update their own reports" ON public.reports FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own reports" ON public.reports;
CREATE POLICY "Users can delete their own reports" ON public.reports FOR DELETE USING (auth.uid() = user_id);

-- Storage Bucket: item-images (Public item photos)
INSERT INTO storage.buckets (id, name, public) VALUES ('item-images', 'item-images', true) ON CONFLICT (id) DO UPDATE SET public = true;
DROP POLICY IF EXISTS "Public item image access" ON storage.objects;
CREATE POLICY "Public item image access" ON storage.objects FOR SELECT USING (bucket_id = 'item-images');
DROP POLICY IF EXISTS "Authenticated users can upload item images" ON storage.objects;
CREATE POLICY "Authenticated users can upload item images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'item-images' AND auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can update their own uploaded images" ON storage.objects;
CREATE POLICY "Users can update their own uploaded images" ON storage.objects FOR UPDATE USING (bucket_id = 'item-images' AND auth.uid() = owner);`;

  const copySchema = () => {
    navigator.clipboard.writeText(fullSchemaSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const projectSqlUrl = url && url.includes('supabase.co')
    ? `https://supabase.com/dashboard/project/${url.replace('https://', '').split('.')[0]}/sql/new`
    : 'https://supabase.com/dashboard/project/_/sql/new';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-2xl rounded-2xl bg-[#0e1422] border border-white/[0.12] shadow-2xl shadow-black/90 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Supabase PostgreSQL &amp; Auth Audit
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                  isSupabaseReady 
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' 
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}>
                  {isSupabaseReady ? '● Client Connected' : '○ Missing Credentials'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Database schema inspector, real-time table audit, and RLS policy setup
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-5 pt-3 border-b border-white/[0.06] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('config')}
              className={`pb-2.5 font-medium transition-colors border-b-2 cursor-pointer ${
                activeTab === 'config'
                  ? 'border-sky-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Credentials &amp; Live Audit
            </button>
            <button
              onClick={() => setActiveTab('schema')}
              className={`pb-2.5 font-medium transition-colors border-b-2 cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'schema'
                  ? 'border-sky-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Database Schema (SQL)</span>
              {health && (!health.profilesTableExists || !health.reportsTableExists) && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('checklist')}
              className={`pb-2.5 font-medium transition-colors border-b-2 cursor-pointer ${
                activeTab === 'checklist'
                  ? 'border-sky-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Checklist &amp; Verification
            </button>
          </div>

          {isSupabaseReady && (
            <button
              onClick={runHealthCheck}
              disabled={checkingHealth}
              className="pb-2 text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              <span>Re-check Schema</span>
            </button>
          )}
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {activeTab === 'config' && (
            <div className="space-y-4">
              {/* Live Database Schema Health Status */}
              {isSupabaseReady && health && (
                <div className="p-4 rounded-xl bg-[#090e18] border border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white text-xs flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      Live Supabase Tables Audit
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Checked: {new Date(health.checkedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* Profiles Table */}
                    <div className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                      health.profilesTableExists
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold">public.profiles</span>
                        {health.profilesTableExists ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <span className="text-[10px] mt-1 font-sans opacity-90">
                        {health.profilesTableExists ? '✓ Table verified' : '⚠️ Missing in schema cache'}
                      </span>
                    </div>

                    {/* Reports Table */}
                    <div className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                      health.reportsTableExists
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold">public.reports</span>
                        {health.reportsTableExists ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <span className="text-[10px] mt-1 font-sans opacity-90">
                        {health.reportsTableExists ? '✓ Table verified' : '⚠️ Missing in schema cache'}
                      </span>
                    </div>

                    {/* Storage Bucket */}
                    <div className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                      health.storageBucketExists
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : 'bg-slate-500/10 border-slate-500/25 text-slate-300'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold">item-images</span>
                        {health.storageBucketExists ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </div>
                      <span className="text-[10px] mt-1 font-sans opacity-90">
                        {health.storageBucketExists ? '✓ Storage bucket ready' : 'Bucket optional / fallback active'}
                      </span>
                    </div>
                  </div>

                  {(!health.profilesTableExists || !health.reportsTableExists) && (
                    <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>The database tables need to be created in your Supabase project.</span>
                      </div>
                      <button
                        onClick={() => setActiveTab('schema')}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px] transition-colors cursor-pointer shrink-0"
                      >
                        Copy SQL &amp; View Instructions
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Credentials form */}
              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-sky-400" />
                    Supabase Project URL
                  </label>
                  <input
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://your-project.supabase.co"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#090d16] border border-white/[0.1] text-xs text-white placeholder-slate-600 focus:border-sky-500/60 focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-amber-400" />
                    Supabase Anonymous Key (anon / public)
                  </label>
                  <input
                    type="password"
                    required
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#090d16] border border-white/[0.1] text-xs text-white placeholder-slate-600 focus:border-sky-500/60 focus:outline-none font-mono"
                  />
                </div>

                {testResult.status === 'error' && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{testResult.message}</span>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Save &amp; Connect Supabase
                  </button>

                  {currentConfig.source === 'storage' && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 text-xs transition-colors cursor-pointer"
                    >
                      Reset Credentials
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {activeTab === 'schema' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div>
                  <span className="font-semibold block text-white">How to run the SQL in Supabase:</span>
                  <span className="text-[11px] text-sky-300/80">
                    1. Copy this script. 2. Open your Supabase SQL Editor. 3. Paste and click <strong>Run</strong>.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={copySchema}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Complete SQL</span>
                      </>
                    )}
                  </button>
                  <a
                    href={projectSqlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-slate-200 text-xs transition-colors cursor-pointer"
                  >
                    <span>Open SQL Editor</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="relative rounded-xl bg-[#090d16] border border-white/[0.08] p-4 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-80">
                <pre>{fullSchemaSql}</pre>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>The complete SQL is also saved at <code className="text-sky-300">/supabase-schema.sql</code>.</span>
                <button
                  onClick={runHealthCheck}
                  disabled={checkingHealth}
                  className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
                  <span>Verify Tables After Running SQL</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'checklist' && (
            <div className="space-y-3 text-slate-300">
              <h4 className="font-semibold text-white">Supabase Production Checklist</h4>
              <div className="space-y-2">
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium text-white">1. Execute SQL Schema:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      Run <code className="text-sky-300 font-mono">supabase-schema.sql</code> inside your Supabase Project &gt; SQL Editor. This provisions <code className="text-sky-300 font-mono">public.profiles</code>, <code className="text-sky-300 font-mono">public.reports</code>, and user profile sync triggers.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium text-white">2. Enable Email Authentication:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      Go to Authentication &gt; Providers &gt; Email. Ensure it is enabled. For friction-free testing, you can uncheck &quot;Confirm email&quot; so newly registered users can sign in immediately.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium text-white">3. Item Photos Storage Bucket:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      The SQL script automatically creates bucket <code className="text-sky-300 font-mono">item-images</code> with public read and authenticated upload policies.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium text-white">4. Row Level Security (RLS) Verification:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      RLS is active. Public visitors can read open reports. Users can create reports and modify only their own reports (<code className="text-sky-300 font-mono">auth.uid() = user_id</code>).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#090d16] flex items-center justify-between text-xs">
          <span className="text-slate-500 font-mono text-[11px]">
            RETRIVA v2.5 • Supabase PostgreSQL Audit
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-slate-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
