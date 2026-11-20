'use server';

import { createSupabaseServerClient, createSupabaseAdminClient } from '../supabase';
import { parseStringify } from '../utils';
import { revalidatePath } from 'next/cache';
import { OnboardingPreferences, TourProgressRecord, ChecklistProgressRecord, TourStatus } from '@/types/onboarding';

// Default preferences when no record exists (ENABLED by default for all users)
const DEFAULT_PREFERENCES: OnboardingPreferences = {
  guidedToursEnabled: true,
  contextualTooltipsEnabled: true,
  gettingStartedEnabled: true,
  pageIntroductionsEnabled: true,
};

/**
 * Get the current user's onboarding preferences.
 * If no preference row exists, it returns the standard DEFAULT_PREFERENCES (all TRUE).
 */
export async function getOnboardingPreferences(): Promise<OnboardingPreferences> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return DEFAULT_PREFERENCES;
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('onboarding_preferences')
      .select('guided_tours_enabled, contextual_tooltips_enabled, getting_started_enabled, page_introductions_enabled, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !data) {
      // Default is enabled for all existing and new users without prior records
      return DEFAULT_PREFERENCES;
    }

    return {
      guidedToursEnabled: data.guided_tours_enabled ?? true,
      contextualTooltipsEnabled: data.contextual_tooltips_enabled ?? true,
      gettingStartedEnabled: data.getting_started_enabled ?? true,
      pageIntroductionsEnabled: data.page_introductions_enabled ?? true,
      updatedAt: data.updated_at,
    };
  } catch (err) {
    console.error('getOnboardingPreferences fallback to default:', err);
    return DEFAULT_PREFERENCES;
  }
}

/**
 * Update the user's guidance preferences (e.g. from Settings > Help & Guidance).
 */
export async function updateOnboardingPreferences(
  prefs: Partial<OnboardingPreferences>,
  currentClientPrefs?: OnboardingPreferences
): Promise<{ success: boolean; preferences?: OnboardingPreferences; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    // Use currentClientPrefs if provided, or query existing preferences from server
    let base = currentClientPrefs;
    if (!base) {
      base = await getOnboardingPreferences();
    }

    const updated: OnboardingPreferences = {
      ...DEFAULT_PREFERENCES,
      ...base,
      ...prefs,
      updatedAt: new Date().toISOString(),
    };

    if (user) {
      const admin = createSupabaseAdminClient();
      const { error } = await admin
        .from('onboarding_preferences')
        .upsert({
          user_id: user.id,
          guided_tours_enabled: updated.guidedToursEnabled,
          contextual_tooltips_enabled: updated.contextualTooltipsEnabled,
          getting_started_enabled: updated.gettingStartedEnabled,
          page_introductions_enabled: updated.pageIntroductionsEnabled,
          updated_at: updated.updatedAt,
        }, { onConflict: 'user_id' });

      if (error) {
        console.warn('updateOnboardingPreferences db error (saving to session):', error.message);
      }
    }

    try {
      revalidatePath('/settings');
      revalidatePath('/');
    } catch {}

    return { success: true, preferences: parseStringify(updated) };
  } catch (err: any) {
    console.error('updateOnboardingPreferences error:', err);
    return { success: false, error: err?.message || 'Failed to update preferences' };
  }
}

/**
 * Get progress records for all tours for the current user.
 */
export async function getAllTourProgress(): Promise<Record<string, TourProgressRecord>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return {};

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('onboarding_progress')
      .select('tour_id, status, current_step, completed_at, last_viewed_at')
      .eq('user_id', user.id);

    if (error || !data) return {};

    const progressMap: Record<string, TourProgressRecord> = {};
    for (const row of data) {
      progressMap[row.tour_id] = {
        tourId: row.tour_id,
        status: row.status as TourStatus,
        currentStep: row.current_step ?? 0,
        completedAt: row.completed_at,
        lastViewedAt: row.last_viewed_at,
      };
    }

    return parseStringify(progressMap);
  } catch (err) {
    console.error('getAllTourProgress error:', err);
    return {};
  }
}

/**
 * Save step progress for a tour.
 */
export async function saveTourStepProgress(
  tourId: string,
  currentStep: number,
  isFinished = false
): Promise<{ success: boolean }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false };

    const status: TourStatus = isFinished ? 'completed' : 'in_progress';
    const now = new Date().toISOString();

    const admin = createSupabaseAdminClient();
    await admin
      .from('onboarding_progress')
      .upsert({
        user_id: user.id,
        tour_id: tourId,
        status,
        current_step: currentStep,
        last_viewed_at: now,
        completed_at: isFinished ? now : null,
        updated_at: now,
      }, { onConflict: 'user_id, tour_id' });

    return { success: true };
  } catch (err) {
    console.error('saveTourStepProgress error:', err);
    return { success: false };
  }
}

/**
 * Mark a tour as skipped.
 */
export async function skipTourProgress(tourId: string): Promise<{ success: boolean }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false };

    const now = new Date().toISOString();
    const admin = createSupabaseAdminClient();
    await admin
      .from('onboarding_progress')
      .upsert({
        user_id: user.id,
        tour_id: tourId,
        status: 'skipped',
        last_viewed_at: now,
        updated_at: now,
      }, { onConflict: 'user_id, tour_id' });

    return { success: true };
  } catch (err) {
    console.error('skipTourProgress error:', err);
    return { success: false };
  }
}

/**
 * Replay all tours: resets completed status to not_started without deleting preferences.
 */
export async function replayAllTours(): Promise<{ success: boolean }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false };

    const admin = createSupabaseAdminClient();
    await admin
      .from('onboarding_progress')
      .update({
        status: 'not_started',
        current_step: 0,
        completed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id);

    try {
      revalidatePath('/settings');
      revalidatePath('/');
    } catch {}

    return { success: true };
  } catch (err) {
    console.error('replayAllTours error:', err);
    return { success: false };
  }
}

/**
 * Reset learning progress: Clears tour and checklist progress for current user.
 * Preserves preferences and account settings.
 */
export async function resetLearningProgress(): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, error: 'Unauthorized' };

    const admin = createSupabaseAdminClient();
    await Promise.all([
      admin.from('onboarding_progress').delete().eq('user_id', user.id),
      admin.from('getting_started_progress').delete().eq('user_id', user.id),
    ]);

    try {
      revalidatePath('/settings');
      revalidatePath('/');
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error('resetLearningProgress error:', err);
    return { success: false, error: err?.message || 'Failed to reset learning progress' };
  }
}

/**
 * Re-enable all guidance: Turns all 4 preferences back ON.
 */
export async function reEnableAllGuidance(): Promise<{ success: boolean; preferences?: OnboardingPreferences }> {
  return updateOnboardingPreferences({
    guidedToursEnabled: true,
    contextualTooltipsEnabled: true,
    gettingStartedEnabled: true,
    pageIntroductionsEnabled: true,
  });
}

/**
 * Fetch all getting started progress for the user.
 */
export async function getGettingStartedProgress(): Promise<Record<string, ChecklistProgressRecord>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return {};

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('getting_started_progress')
      .select('task_id, completed, completed_at')
      .eq('user_id', user.id);

    if (error || !data) return {};

    const map: Record<string, ChecklistProgressRecord> = {};
    for (const row of data) {
      map[row.task_id] = {
        taskId: row.task_id,
        completed: row.completed ?? false,
        completedAt: row.completed_at,
      };
    }

    return parseStringify(map);
  } catch (err) {
    console.error('getGettingStartedProgress error:', err);
    return {};
  }
}

/**
 * Mark a getting started task as completed.
 */
export async function completeGettingStartedTask(taskId: string): Promise<{ success: boolean }> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false };

    const now = new Date().toISOString();
    const admin = createSupabaseAdminClient();
    await admin
      .from('getting_started_progress')
      .upsert({
        user_id: user.id,
        task_id: taskId,
        completed: true,
        completed_at: now,
        updated_at: now,
      }, { onConflict: 'user_id, task_id' });

    return { success: true };
  } catch (err) {
    console.error('completeGettingStartedTask error:', err);
    return { success: false };
  }
}
