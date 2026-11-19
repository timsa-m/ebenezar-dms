-- Migration: 20261119_interactive_onboarding_system.sql
-- Description: Creates onboarding preferences, tour progress tracking, and getting started checklist tables for Ebenezar Enterprises DMS.

-- 1. Onboarding Preferences Table
-- Stores user-specific guidance toggles. Default is true for all preferences.
CREATE TABLE IF NOT EXISTS public.onboarding_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    guided_tours_enabled BOOLEAN NOT NULL DEFAULT true,
    contextual_tooltips_enabled BOOLEAN NOT NULL DEFAULT true,
    getting_started_enabled BOOLEAN NOT NULL DEFAULT true,
    page_introductions_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_onboarding_preferences_user_id ON public.onboarding_preferences(user_id);

-- 2. Onboarding Progress Table
-- Tracks step-by-step progress and completion of interactive tours per user.
CREATE TABLE IF NOT EXISTS public.onboarding_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tour_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'skipped')),
    current_step INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    last_viewed_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_user_tour UNIQUE (user_id, tour_id)
);

CREATE INDEX IF NOT EXISTS idx_onboarding_progress_user_tour ON public.onboarding_progress(user_id, tour_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_status ON public.onboarding_progress(user_id, status);

-- 3. Getting Started Checklist Progress Table
-- Tracks completed learning milestones per user.
CREATE TABLE IF NOT EXISTS public.getting_started_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT false,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_user_task UNIQUE (user_id, task_id)
);

CREATE INDEX IF NOT EXISTS idx_getting_started_user_task ON public.getting_started_progress(user_id, task_id);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.onboarding_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.getting_started_progress ENABLE ROW LEVEL SECURITY;

-- 5. Row Level Security Policies
-- Users can only view and update their own onboarding records.
DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own onboarding preferences" ON public.onboarding_preferences;
    CREATE POLICY "Users can manage own onboarding preferences" ON public.onboarding_preferences
        FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own onboarding progress" ON public.onboarding_progress;
    CREATE POLICY "Users can manage own onboarding progress" ON public.onboarding_progress
        FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own getting started progress" ON public.getting_started_progress;
    CREATE POLICY "Users can manage own getting started progress" ON public.getting_started_progress
        FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
