-- ====================================================================
-- RETRIVA SUPABASE PRODUCTION DATABASE SCHEMA & SECURITY POLICIES
-- ====================================================================
-- Run this script in your Supabase Project > SQL Editor (left sidebar > SQL Editor > New query).
-- It creates all required tables, Row Level Security (RLS) policies,
-- automatic profile synchronization triggers, and the 'item-images' storage bucket.
-- This script is completely IDEMPOTENT (safe to execute multiple times).
-- ====================================================================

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

-- ====================================================================
-- AUTOMATIC USER PROFILE TRIGGER
-- Automatically creates/syncs a public.profiles record when a user signs up via Supabase Auth
-- ====================================================================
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

-- Backfill existing auth.users into public.profiles if any exist already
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

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" 
  ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Reports Policies:
-- 1. Anyone (public visitors + logged in users) can view reports
DROP POLICY IF EXISTS "Anyone can view reports" ON public.reports;
CREATE POLICY "Anyone can view reports" 
  ON public.reports FOR SELECT USING (true);

-- 2. Authenticated users can insert their own reports
DROP POLICY IF EXISTS "Authenticated users can create reports" ON public.reports;
CREATE POLICY "Authenticated users can create reports" 
  ON public.reports FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 3. Users can only update their own reports
DROP POLICY IF EXISTS "Users can update their own reports" ON public.reports;
CREATE POLICY "Users can update their own reports" 
  ON public.reports FOR UPDATE USING (auth.uid() = user_id);

-- 4. Users can only delete their own reports
DROP POLICY IF EXISTS "Users can delete their own reports" ON public.reports;
CREATE POLICY "Users can delete their own reports" 
  ON public.reports FOR DELETE USING (auth.uid() = user_id);

-- Matches Policies
DROP POLICY IF EXISTS "Anyone can view matches" ON public.matches;
CREATE POLICY "Anyone can view matches" 
  ON public.matches FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert matches" ON public.matches;
CREATE POLICY "Authenticated users can insert matches" 
  ON public.matches FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Claims Policies
DROP POLICY IF EXISTS "Users can view their own claims or claims on their reports" ON public.claims;
CREATE POLICY "Users can view their own claims or claims on their reports" 
  ON public.claims FOR SELECT USING (
    auth.uid() = claimant_id OR 
    EXISTS (SELECT 1 FROM public.reports WHERE reports.id = claims.item_id AND reports.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Authenticated users can submit claims" ON public.claims;
CREATE POLICY "Authenticated users can submit claims" 
  ON public.claims FOR INSERT WITH CHECK (auth.uid() = claimant_id);

DROP POLICY IF EXISTS "Item owner can update claim status" ON public.claims;
CREATE POLICY "Item owner can update claim status" 
  ON public.claims FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.reports WHERE reports.id = claims.item_id AND reports.user_id = auth.uid())
  );

-- Messages Policies
DROP POLICY IF EXISTS "Participants can view messages" ON public.messages;
CREATE POLICY "Participants can view messages" 
  ON public.messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Authenticated users can send messages" ON public.messages;
CREATE POLICY "Authenticated users can send messages" 
  ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- Notifications Policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications" 
  ON public.notifications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications" 
  ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "System and users can insert notifications" ON public.notifications;
CREATE POLICY "System and users can insert notifications" 
  ON public.notifications FOR INSERT WITH CHECK (true);

-- ====================================================================
-- STORAGE BUCKET: item-images (Public item photos)
-- ====================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('item-images', 'item-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public item image access" ON storage.objects;
CREATE POLICY "Public item image access"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'item-images');

DROP POLICY IF EXISTS "Authenticated users can upload item images" ON storage.objects;
CREATE POLICY "Authenticated users can upload item images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'item-images' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can update their own uploaded images" ON storage.objects;
CREATE POLICY "Users can update their own uploaded images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'item-images' AND auth.uid() = owner);
