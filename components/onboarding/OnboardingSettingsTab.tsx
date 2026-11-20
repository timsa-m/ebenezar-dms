'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingProvider';
import { TOURS, CHECKLIST_TASKS } from '@/lib/onboarding/tours';
import {
  HelpCircle, Sparkles, RotateCcw, AlertTriangle, CheckCircle2, Play,
  Check, Shield, BookOpen, SlidersHorizontal, Info, EyeOff, CheckCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/lib/toast';

export default function OnboardingSettingsTab() {
  const {
    preferences,
    updatePreferences,
    tourProgress,
    checklistProgress,
    startTour,
    replayTours,
    resetProgress,
  } = useOnboarding();

  const [confirmReset, setConfirmReset] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const completedToursCount = TOURS.filter((t) => tourProgress[t.id]?.status === 'completed').length;
  const completedTasksCount = CHECKLIST_TASKS.filter((t) => checklistProgress[t.id]?.completed).length;
  const totalToursCount = TOURS.length;
  const totalTasksCount = CHECKLIST_TASKS.length;

  const overallProgressPercent = Math.round(
    ((completedToursCount + completedTasksCount) / (totalToursCount + totalTasksCount)) * 100
  );

  const allEnabled =
    preferences.guidedToursEnabled &&
    preferences.contextualTooltipsEnabled &&
    preferences.gettingStartedEnabled &&
    preferences.pageIntroductionsEnabled;

  const allDisabled =
    !preferences.guidedToursEnabled &&
    !preferences.contextualTooltipsEnabled &&
    !preferences.gettingStartedEnabled &&
    !preferences.pageIntroductionsEnabled;

  const activeCount = [
    preferences.guidedToursEnabled,
    preferences.contextualTooltipsEnabled,
    preferences.gettingStartedEnabled,
    preferences.pageIntroductionsEnabled,
  ].filter(Boolean).length;

  const handleToggle = async (key: keyof typeof preferences) => {
    setIsUpdating(true);
    try {
      await updatePreferences({ [key]: !preferences[key] });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReplayAll = async () => {
    await replayTours();
    toast.success('All guided tours are now available to replay!');
  };

  const handleDisableAll = async () => {
    setIsUpdating(true);
    try {
      await updatePreferences({
        guidedToursEnabled: false,
        contextualTooltipsEnabled: false,
        gettingStartedEnabled: false,
        pageIntroductionsEnabled: false,
      });
      toast.success('All onboarding guidance features have been disabled.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEnableAll = async () => {
    setIsUpdating(true);
    try {
      await updatePreferences({
        guidedToursEnabled: true,
        contextualTooltipsEnabled: true,
        gettingStartedEnabled: true,
        pageIntroductionsEnabled: true,
      });
      toast.success('All onboarding guidance features have been enabled.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetLearning = async () => {
    await resetProgress();
    setConfirmReset(false);
    toast.success('Your learning progress has been reset.');
  };

  return (
    <div className="space-y-8 animate-fade-in" data-tour="settings-help-guidance">
      {/* Overview Banner */}
      <div className="card-premium p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-2xl flex items-center justify-center bg-primary/10 dark:bg-[#B7FF3C]/10 [data-theme='graphite']_:bg-[#3A82FF]/10 text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] shrink-0">
              <HelpCircle className="size-6" />
            </div>
            <div>
              <h3 className="text-16 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight">
                Interactive Help & Guidance
              </h3>
              <p className="text-13 text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] mt-0.5">
                Manage interactive tours, contextual tooltips, and your personal onboarding learning progress.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              disabled={isUpdating || allDisabled}
              onClick={handleDisableAll}
              className="btn-secondary px-3.5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/40"
              title="Turn off all 4 guidance features at once"
            >
              <EyeOff size={13} />
              <span>Disable All</span>
            </button>

            <button
              type="button"
              disabled={isUpdating || allEnabled}
              onClick={handleEnableAll}
              className="btn-secondary px-3.5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              title="Turn on all 4 guidance features at once"
            >
              <Sparkles size={13} className="text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]" />
              <span>Enable All</span>
            </button>
          </div>
        </div>

        {/* Progress Card */}
        <div className="mt-6 pt-6 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            <p className="text-11 font-bold uppercase tracking-widest text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
              Completed Tours
            </p>
            <p className="text-24 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] mt-1 tabular-nums">
              {completedToursCount} <span className="text-sm font-normal text-gray-400">/ {totalToursCount}</span>
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            <p className="text-11 font-bold uppercase tracking-widest text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
              Checklist Tasks
            </p>
            <p className="text-24 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] mt-1 tabular-nums">
              {completedTasksCount} <span className="text-sm font-normal text-gray-400">/ {totalTasksCount}</span>
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
            <p className="text-11 font-bold uppercase tracking-widest text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
              Overall Progress
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex-1 h-2.5 rounded-full overflow-hidden bg-gray-200 dark:bg-[#29352D] [data-theme='graphite']_:bg-[#293647]">
                <div
                  style={{ width: `${overallProgressPercent}%` }}
                  className="h-full bg-primary dark:bg-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF] transition-all duration-500 rounded-full"
                />
              </div>
              <span className="text-sm font-bold tabular-nums text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                {overallProgressPercent}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section A: Guidance Preferences */}
      <div className="card-premium p-6">
        <div className="mb-5">
          <h4 className="text-16 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight">
            Guidance Preferences
          </h4>
          <p className="text-13 text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] mt-0.5">
            Guidance is enabled by default for all staff. Turn individual features on or off according to your preference.
          </p>
        </div>

        {/* Master Control Bar */}
        <div className="mb-5 p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "size-2.5 rounded-full shrink-0",
                allEnabled
                  ? "bg-emerald-500 animate-pulse"
                  : allDisabled
                  ? "bg-gray-400"
                  : "bg-blue-500"
              )}
            />
            <span className="text-13 font-medium text-gray-700 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#C1CAD4]">
              {allEnabled
                ? "All 4 guidance features are active"
                : allDisabled
                ? "All guidance features are disabled"
                : `${activeCount} of 4 guidance features active`}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              disabled={isUpdating || allDisabled}
              onClick={handleDisableAll}
              className="px-2.5 py-1 text-12 font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Disable all
            </button>
            <span className="text-gray-300 dark:text-gray-700 select-none">|</span>
            <button
              type="button"
              disabled={isUpdating || allEnabled}
              onClick={handleEnableAll}
              className="px-2.5 py-1 text-12 font-medium rounded-lg text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:bg-primary/10 dark:hover:bg-[#B7FF3C]/10 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Enable all
            </button>
          </div>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-[#29352D] [data-theme='graphite']_:divide-[#293647]">
          {[
            {
              key: 'guidedToursEnabled' as const,
              title: 'Enable Guided Tours',
              badge: 'Default: ON',
              desc: 'Displays interactive spotlight walkthroughs explaining important page elements, buttons, and calculations.',
            },
            {
              key: 'contextualTooltipsEnabled' as const,
              title: 'Enable Contextual Tooltips',
              badge: 'Default: ON',
              desc: 'Shows explanatory tooltips and (?) indicators for unfamiliar fields, financial terms, and permissions.',
            },
            {
              key: 'gettingStartedEnabled' as const,
              title: 'Show Getting Started Checklist',
              badge: 'Default: ON',
              desc: 'Displays the learning checklist on the dashboard to help you explore core dealership modules at your own pace.',
            },
            {
              key: 'pageIntroductionsEnabled' as const,
              title: 'Show First-Visit Page Introductions',
              badge: 'Default: ON',
              desc: 'Automatically offers an interactive tour when you visit an unfamiliar dealership page for the first time.',
            },
          ].map((pref) => {
            const isChecked = preferences[pref.key];

            return (
              <div key={pref.key} className="py-4.5 flex items-center justify-between gap-4 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-14 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                      {pref.title}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                      {pref.badge}
                    </span>
                  </div>
                  <span className="text-13 text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] leading-relaxed">
                    {pref.desc}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  disabled={isUpdating}
                  aria-checked={isChecked}
                  onClick={() => handleToggle(pref.key)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50",
                    isChecked
                      ? "bg-primary dark:bg-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF]"
                      : "bg-gray-200 dark:bg-[#29352D] [data-theme='graphite']_:bg-[#293647]"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block size-5 transform rounded-full bg-white dark:bg-[#090C0A] [data-theme='graphite']_:bg-white shadow ring-0 transition duration-200 ease-in-out",
                      isChecked ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Tours Management & Actions */}
      <div className="card-premium p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
          <div>
            <h4 className="text-16 font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight">
              Module Tours
            </h4>
            <p className="text-13 text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] mt-0.5">
              Launch or replay any module tour on demand.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReplayAll}
            className="btn-secondary px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RotateCcw size={12} />
            <span>Replay All Introductions</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {TOURS.map((tour) => {
            const isCompleted = tourProgress[tour.id]?.status === 'completed';

            return (
              <div
                key={tour.id}
                className={cn(
                  "p-4 rounded-xl border flex items-center justify-between gap-3",
                  "bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938]",
                  "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
                )}
              >
                <div className="min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] truncate">
                      {tour.title}
                    </span>
                    {isCompleted && (
                      <CheckCircle2 size={14} className="text-green-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] shrink-0" />
                    )}
                  </div>
                  <span className="text-xs text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] font-mono">
                    {tour.route} · {tour.steps.length} steps
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => startTour(tour.id)}
                  className="btn-primary px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                >
                  <Play size={11} fill="currentColor" />
                  <span>{isCompleted ? 'Replay' : 'Start'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section C: Reset Learning Progress */}
      <div className="p-6 rounded-2xl border border-red-200/80 dark:border-red-900/40 bg-red-50/40 dark:bg-red-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="size-10 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h4 className="text-14 font-bold text-red-900 dark:text-red-300">
              Reset Personal Learning Progress
            </h4>
            <p className="text-12 text-red-700/80 dark:text-red-400/90 mt-0.5 max-w-lg leading-relaxed">
              Clears completed tour records and checklist milestones for your personal account, allowing you to re-experience guidance from the beginning. Does not alter your password, dealership permissions, or other settings.
            </p>
          </div>
        </div>

        {confirmReset ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetLearning}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-red-600 text-white hover:bg-red-700 cursor-pointer border-none shadow-xs transition-colors"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="btn-secondary px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100/50 dark:hover:bg-red-900/30 cursor-pointer bg-transparent transition-colors shrink-0"
          >
            Reset Progress
          </button>
        )}
      </div>
    </div>
  );
}
