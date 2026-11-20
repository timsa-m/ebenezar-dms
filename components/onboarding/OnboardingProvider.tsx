'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { usePathname } from 'next/navigation';
import {
  OnboardingPreferences,
  TourDefinition,
  TourProgressRecord,
  ChecklistProgressRecord,
} from '@/types/onboarding';
import {
  getOnboardingPreferences,
  updateOnboardingPreferences,
  getAllTourProgress,
  saveTourStepProgress,
  skipTourProgress,
  replayAllTours,
  resetLearningProgress,
  getGettingStartedProgress,
  completeGettingStartedTask,
} from '@/lib/actions/onboarding.actions';
import { TOURS, CHECKLIST_TASKS } from '@/lib/onboarding/tours';
import TourSpotlight from './TourSpotlight';
import HelpCenterModal from './HelpCenterModal';
import { toast } from '@/lib/toast';

interface OnboardingContextType {
  preferences: OnboardingPreferences;
  tourProgress: Record<string, TourProgressRecord>;
  checklistProgress: Record<string, ChecklistProgressRecord>;
  activeTour: TourDefinition | null;
  currentStepIndex: number;
  isHelpCenterOpen: boolean;
  helpCenterTab: 'tours' | 'checklist' | 'glossary' | 'settings';
  startTour: (tourId: string, stepIndex?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  finishTour: () => void;
  closeTour: () => void;
  openHelpCenter: (tab?: 'tours' | 'checklist' | 'glossary' | 'settings') => void;
  closeHelpCenter: () => void;
  updatePreferences: (prefs: Partial<OnboardingPreferences>) => Promise<void>;
  replayTours: () => Promise<void>;
  resetProgress: () => Promise<void>;
  markChecklistTaskComplete: (taskId: string) => Promise<void>;
}

const DEFAULT_PREFERENCES: OnboardingPreferences = {
  guidedToursEnabled: true,
  contextualTooltipsEnabled: true,
  gettingStartedEnabled: true,
  pageIntroductionsEnabled: true,
};

const OnboardingContext = createContext<OnboardingContextType | null>(null);

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    // Return a safe fallback context if rendered outside provider
    return {
      preferences: DEFAULT_PREFERENCES,
      tourProgress: {},
      checklistProgress: {},
      activeTour: null,
      currentStepIndex: 0,
      isHelpCenterOpen: false,
      helpCenterTab: 'tours' as const,
      startTour: () => {},
      nextStep: () => {},
      prevStep: () => {},
      skipTour: () => {},
      finishTour: () => {},
      closeTour: () => {},
      openHelpCenter: () => {},
      closeHelpCenter: () => {},
      updatePreferences: async () => {},
      replayTours: async () => {},
      resetProgress: async () => {},
      markChecklistTaskComplete: async () => {},
    };
  }
  return context;
}

interface OnboardingProviderProps {
  children: ReactNode;
  initialPreferences?: OnboardingPreferences;
  initialTourProgress?: Record<string, TourProgressRecord>;
  initialChecklistProgress?: Record<string, ChecklistProgressRecord>;
}

export function OnboardingProvider({
  children,
  initialPreferences,
  initialTourProgress,
  initialChecklistProgress,
}: OnboardingProviderProps) {
  const pathname = usePathname();

  // Guidance preferences — Default is ALWAYS enabled
  const [preferences, setPreferences] = useState<OnboardingPreferences>(
    initialPreferences || DEFAULT_PREFERENCES
  );

  const [tourProgress, setTourProgress] = useState<Record<string, TourProgressRecord>>(
    initialTourProgress || {}
  );
  const [checklistProgress, setChecklistProgress] = useState<Record<string, ChecklistProgressRecord>>(
    initialChecklistProgress || {}
  );

  // Active tour state
  const [activeTour, setActiveTour] = useState<TourDefinition | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Help Centre modal state
  const [isHelpCenterOpen, setIsHelpCenterOpen] = useState(false);
  const [helpCenterTab, setHelpCenterTab] = useState<'tours' | 'checklist' | 'glossary' | 'settings'>('tours');

  const visitedRoutesRef = useRef<Set<string>>(new Set());

  // Load preferences and progress from server on mount
  useEffect(() => {
    let isSubscribed = true;

    // Fast-hydrate from localStorage on client mount if available
    try {
      const cached = localStorage.getItem('ebenezar_onboarding_preferences');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          setPreferences((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {}

    async function loadData() {
      try {
        const [prefs, tProgress, cProgress] = await Promise.all([
          getOnboardingPreferences(),
          getAllTourProgress(),
          getGettingStartedProgress(),
        ]);

        if (isSubscribed) {
          if (prefs) {
            setPreferences((prev) => {
              // Preserve client local cache if present
              const localCached = typeof window !== 'undefined' ? localStorage.getItem('ebenezar_onboarding_preferences') : null;
              if (localCached) {
                try {
                  const parsed = JSON.parse(localCached);
                  return { ...prefs, ...parsed };
                } catch {}
              }
              return prefs;
            });
          }
          if (tProgress) setTourProgress(tProgress);
          if (cProgress) setChecklistProgress(cProgress);
        }
      } catch (err) {
        console.warn('Onboarding data initialisation using default preferences:', err);
      }
    }

    loadData();
    return () => {
      isSubscribed = false;
    };
  }, []);

  // Handle route changes: Safe transition & automatic checklist progression
  useEffect(() => {
    if (!pathname) return;

    // If an active tour does not match current pathname, close it safely
    if (activeTour && activeTour.route !== pathname) {
      setActiveTour(null);
      setCurrentStepIndex(0);
    }

    // Automatically check off checklist milestones based on genuine page visits
    const matchingTask = CHECKLIST_TASKS.find((task) => {
      if (task.route === '/') return pathname === '/';
      return pathname.startsWith(task.route);
    });

    if (matchingTask && !checklistProgress[matchingTask.id]?.completed) {
      setChecklistProgress((prev) => ({
        ...prev,
        [matchingTask.id]: {
          taskId: matchingTask.id,
          completed: true,
          completedAt: new Date().toISOString(),
        },
      }));
      completeGettingStartedTask(matchingTask.id).catch(() => {});
    }

    // Automatic First-Visit Page Introduction
    if (
      preferences.guidedToursEnabled &&
      preferences.pageIntroductionsEnabled &&
      !visitedRoutesRef.current.has(pathname)
    ) {
      visitedRoutesRef.current.add(pathname);

      // Find if there is a tour defined for this route
      const routeTour = TOURS.find((t) => t.route === pathname);
      if (routeTour) {
        const progress = tourProgress[routeTour.id];
        // Only launch automatically if not already completed or skipped
        if (!progress || progress.status === 'not_started') {
          const timer = setTimeout(() => {
            setActiveTour(routeTour);
            setCurrentStepIndex(0);
          }, 800);
          return () => clearTimeout(timer);
        }
      }
    }
  }, [pathname, activeTour, preferences, checklistProgress, tourProgress]);

  // Start Tour
  const startTour = useCallback((tourId: string, stepIndex = 0) => {
    const tour = TOURS.find((t) => t.id === tourId);
    if (!tour) return;

    setActiveTour(tour);
    setCurrentStepIndex(stepIndex);
  }, []);

  // Advance Next Step
  const nextStep = useCallback(() => {
    if (!activeTour) return;

    const nextIdx = currentStepIndex + 1;
    if (nextIdx >= activeTour.steps.length) {
      // Tour completed!
      finishTour();
    } else {
      setCurrentStepIndex(nextIdx);
      saveTourStepProgress(activeTour.id, nextIdx, false).catch(() => {});
    }
  }, [activeTour, currentStepIndex]);

  // Go Back Step
  const prevStep = useCallback(() => {
    if (!activeTour || currentStepIndex <= 0) return;
    const prevIdx = currentStepIndex - 1;
    setCurrentStepIndex(prevIdx);
  }, [activeTour, currentStepIndex]);

  // Skip Tour
  const skipTour = useCallback(() => {
    if (!activeTour) return;
    const tourId = activeTour.id;

    setTourProgress((prev) => ({
      ...prev,
      [tourId]: {
        tourId,
        status: 'skipped',
        currentStep: currentStepIndex,
        lastViewedAt: new Date().toISOString(),
      },
    }));

    skipTourProgress(tourId).catch(() => {});
    setActiveTour(null);
    setCurrentStepIndex(0);
  }, [activeTour, currentStepIndex]);

  // Finish Tour
  const finishTour = useCallback(() => {
    if (!activeTour) return;
    const tourId = activeTour.id;
    const now = new Date().toISOString();

    setTourProgress((prev) => ({
      ...prev,
      [tourId]: {
        tourId,
        status: 'completed',
        currentStep: activeTour.steps.length - 1,
        completedAt: now,
        lastViewedAt: now,
      },
    }));

    saveTourStepProgress(tourId, activeTour.steps.length - 1, true).catch(() => {});
    setActiveTour(null);
    setCurrentStepIndex(0);
    toast.success(`You completed the ${activeTour.title}! 🎉`, { position: 'top-center' });
  }, [activeTour]);

  // Close Tour prematurely
  const closeTour = useCallback(() => {
    if (activeTour) {
      saveTourStepProgress(activeTour.id, currentStepIndex, false).catch(() => {});
    }
    setActiveTour(null);
    setCurrentStepIndex(0);
  }, [activeTour, currentStepIndex]);

  // Open Help Centre
  const openHelpCenter = useCallback((tab: 'tours' | 'checklist' | 'glossary' | 'settings' = 'tours') => {
    setHelpCenterTab(tab);
    setIsHelpCenterOpen(true);
  }, []);

  // Close Help Centre
  const closeHelpCenter = useCallback(() => {
    setIsHelpCenterOpen(false);
  }, []);

  // Update Preferences
  const handleUpdatePreferences = useCallback(async (newPrefs: Partial<OnboardingPreferences>) => {
    let mergedPrefs: OnboardingPreferences = DEFAULT_PREFERENCES;
    setPreferences((prev) => {
      mergedPrefs = { ...prev, ...newPrefs };
      try {
        localStorage.setItem('ebenezar_onboarding_preferences', JSON.stringify(mergedPrefs));
      } catch {}
      return mergedPrefs;
    });

    const res = await updateOnboardingPreferences(newPrefs, mergedPrefs);
    if (res.success && res.preferences) {
      setPreferences(res.preferences);
      try {
        localStorage.setItem('ebenezar_onboarding_preferences', JSON.stringify(res.preferences));
      } catch {}
      toast.success('Guidance preferences updated.');
    } else {
      toast.error('Failed to update preferences.');
    }
  }, []);

  // Replay All Tours
  const handleReplayTours = useCallback(async () => {
    setTourProgress((prev) => {
      const updated: Record<string, TourProgressRecord> = {};
      for (const [key, val] of Object.entries(prev)) {
        updated[key] = { ...val, status: 'not_started', currentStep: 0, completedAt: null };
      }
      return updated;
    });
    await replayAllTours();
  }, []);

  // Reset Learning Progress
  const handleResetProgress = useCallback(async () => {
    setTourProgress({});
    setChecklistProgress({});
    await resetLearningProgress();
  }, []);

  // Mark task complete manually
  const markChecklistTaskComplete = useCallback(async (taskId: string) => {
    setChecklistProgress((prev) => ({
      ...prev,
      [taskId]: {
        taskId,
        completed: true,
        completedAt: new Date().toISOString(),
      },
    }));
    await completeGettingStartedTask(taskId);
  }, []);

  return (
    <OnboardingContext.Provider
      value={{
        preferences,
        tourProgress,
        checklistProgress,
        activeTour,
        currentStepIndex,
        isHelpCenterOpen,
        helpCenterTab,
        startTour,
        nextStep,
        prevStep,
        skipTour,
        finishTour,
        closeTour,
        openHelpCenter,
        closeHelpCenter,
        updatePreferences: handleUpdatePreferences,
        replayTours: handleReplayTours,
        resetProgress: handleResetProgress,
        markChecklistTaskComplete,
      }}
    >
      {children}

      {/* Active Interactive Tour Spotlight */}
      {activeTour && activeTour.steps[currentStepIndex] && (
        <TourSpotlight
          step={activeTour.steps[currentStepIndex]}
          stepIndex={currentStepIndex}
          totalSteps={activeTour.steps.length}
          tourTitle={activeTour.title}
          onNext={nextStep}
          onPrev={prevStep}
          onSkip={skipTour}
          onClose={closeTour}
        />
      )}

      {/* On-Demand Help & Guidance Centre Modal */}
      <HelpCenterModal />
    </OnboardingContext.Provider>
  );
}
