'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useOnboarding } from './OnboardingProvider';
import { TOURS, CHECKLIST_TASKS, HELP_TOPICS } from '@/lib/onboarding/tours';
import {
  HelpCircle, X, Search, Sparkles, CheckCircle2, Play, BookOpen,
  SlidersHorizontal, ArrowRight, RotateCcw, AlertTriangle, Shield, Check, Circle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { toast } from '@/lib/toast';

export default function HelpCenterModal() {
  const {
    isHelpCenterOpen,
    helpCenterTab,
    closeHelpCenter,
    preferences,
    updatePreferences,
    tourProgress,
    checklistProgress,
    startTour,
    replayTours,
    resetProgress,
  } = useOnboarding();

  const [activeTab, setActiveTab] = useState<'tours' | 'checklist' | 'glossary' | 'settings'>('tours');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [mounted, setMounted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync tab if opened with specific tab target
  useEffect(() => {
    if (helpCenterTab) {
      setActiveTab(helpCenterTab);
    }
  }, [helpCenterTab]);

  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (!isHelpCenterOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeHelpCenter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHelpCenterOpen, closeHelpCenter]);

  if (!mounted || !isHelpCenterOpen) return null;

  // Filtered glossary topics
  const filteredTopics = HELP_TOPICS.filter((topic) => {
    const q = glossaryQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      topic.title.toLowerCase().includes(q) ||
      topic.summary.toLowerCase().includes(q) ||
      topic.details.toLowerCase().includes(q) ||
      topic.tags.some((tag) => tag.toLowerCase().includes(q));

    const matchesCategory = selectedCategory === 'All' || topic.category === selectedCategory;

    return matchesQuery && matchesCategory;
  });

  const categories = ['All', 'Financing & Loans', 'Vehicles & Yard', 'Clients & Credit', 'Reports', 'Security & Audit'];

  const completedToursCount = TOURS.filter((t) => tourProgress[t.id]?.status === 'completed').length;
  const completedTasksCount = CHECKLIST_TASKS.filter((t) => checklistProgress[t.id]?.completed).length;

  const handleLaunchTour = (tourId: string) => {
    closeHelpCenter();
    startTour(tourId);
  };

  const handleReplayAll = async () => {
    await replayTours();
    toast.success('All guided tours are now available to replay!');
  };

  const handleResetLearning = async () => {
    await resetProgress();
    setConfirmReset(false);
    toast.success('Learning progress has been reset.');
  };

  return createPortal(
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeHelpCenter();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/55 dark:bg-black/75 [data-theme='graphite']_:bg-black/80 backdrop-blur-xs transition-opacity duration-200"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-center-title"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "modal-box relative w-full max-w-[720px] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]",
          "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
          "border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
          "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
          "animate-in fade-in zoom-in-95 duration-150"
        )}
      >
        {/* Header */}
        <div className="modal-header flex items-center justify-between px-6 py-4.5 border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl flex items-center justify-center bg-indigo-50 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
              <HelpCircle size={20} />
            </div>
            <div>
              <h3
                id="help-center-title"
                className="modal-title m-0 text-base font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight"
              >
                Help & Learning Centre
              </h3>
              <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                Interactive guidance, tours, checklists, and dealership documentation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeHelpCenter}
            aria-label="Close help centre"
            className="size-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] [data-theme='graphite']_:text-[#A1ADBC] [data-theme='graphite']_:hover:text-[#F8FAFC] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer border-none bg-transparent"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/50 dark:bg-[#111813] [data-theme='graphite']_:bg-[#111820] overflow-x-auto">
          {[
            { id: 'tours', label: 'Guided Tours', icon: Play, count: `${completedToursCount}/${TOURS.length}` },
            { id: 'checklist', label: 'Checklist', icon: Sparkles, count: `${completedTasksCount}/${CHECKLIST_TASKS.length}` },
            { id: 'glossary', label: 'Knowledge Base', icon: BookOpen, count: HELP_TOPICS.length },
            { id: 'settings', label: 'Guidance Settings', icon: SlidersHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2 cursor-pointer border-none bg-transparent whitespace-nowrap",
                  isActive
                    ? "text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] border-b-2 border-b-primary dark:border-b-[#B7FF3C] [data-theme='graphite']_:border-b-[#3A82FF] bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]"
                    : "text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] hover:text-gray-900 dark:hover:text-[#F4F7F4] border-b-transparent"
                )}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] tabular-nums">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Modal Body / Tab Content */}
        <div className="modal-body p-6 overflow-y-auto flex-1">
          {/* TAB 1: TOURS */}
          {activeTab === 'tours' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="m-0 text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                    Available Interactive Tours
                  </h4>
                  <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                    Walkthroughs highlighting key elements, calculations, and operational workflows.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReplayAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] text-gray-700 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] transition-colors cursor-pointer bg-transparent"
                >
                  <RotateCcw size={12} />
                  <span>Replay All</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TOURS.map((tour) => {
                  const isCompleted = tourProgress[tour.id]?.status === 'completed';

                  return (
                    <div
                      key={tour.id}
                      className={cn(
                        "p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-all",
                        "bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938]",
                        "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
                        "hover:border-indigo-300 dark:hover:border-[#B7FF3C]/50 [data-theme='graphite']_:hover:border-[#3A82FF]/50"
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-100 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111820] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                            {tour.category}
                          </span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
                              <CheckCircle2 size={13} />
                              <span>Completed</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-gray-400 dark:text-[#5d6f62] [data-theme='graphite']_:text-[#475569]">
                              {tour.steps.length} steps
                            </span>
                          )}
                        </div>

                        <h5 className="m-0 text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                          {tour.title}
                        </h5>
                        <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] line-clamp-2">
                          {tour.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] flex items-center justify-between">
                        <span className="text-[11px] font-mono text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                          {tour.route}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLaunchTour(tour.id)}
                          className="btn-primary px-3 py-1 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Play size={11} fill="currentColor" />
                          <span>{isCompleted ? 'Replay' : 'Start Tour'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: CHECKLIST */}
          {activeTab === 'checklist' && (
            <div className="flex flex-col gap-4">
              <div>
                <h4 className="m-0 text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                  Getting Started Milestones
                </h4>
                <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                  Track and complete key learning activities across core dealership modules.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                {CHECKLIST_TASKS.map((task) => {
                  const isCompleted = Boolean(checklistProgress[task.id]?.completed);

                  return (
                    <div
                      key={task.id}
                      className={cn(
                        "p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors",
                        isCompleted
                          ? "bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
                          : "bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938] border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isCompleted ? (
                          <CheckCircle2 size={18} className="text-green-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] shrink-0" />
                        ) : (
                          <Circle size={18} className="text-gray-300 dark:text-[#5d6f62] [data-theme='graphite']_:text-[#475569] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "m-0 text-sm font-semibold truncate",
                              isCompleted
                                ? "line-through text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]"
                                : "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]"
                            )}
                          >
                            {task.title}
                          </p>
                          <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                            {task.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {task.tourId ? (
                          <button
                            type="button"
                            onClick={() => handleLaunchTour(task.tourId!)}
                            className="btn-primary px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Play size={11} fill="currentColor" />
                            <span>Tour</span>
                          </button>
                        ) : (
                          <Link
                            href={task.route}
                            onClick={closeHelpCenter}
                            className="btn-secondary px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open</span>
                            <ArrowRight size={13} />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: GLOSSARY / KNOWLEDGE BASE */}
          {activeTab === 'glossary' && (
            <div className="flex flex-col gap-4">
              {/* Search & Categories */}
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                  <input
                    type="text"
                    value={glossaryQuery}
                    onChange={(e) => setGlossaryQuery(e.target.value)}
                    placeholder="Search terms, definitions, and operational guidance…"
                    className="input-class w-full pl-10 text-sm"
                  />
                  {glossaryQuery && (
                    <button
                      type="button"
                      onClick={() => setGlossaryQuery('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] border-none bg-transparent cursor-pointer p-0"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer border transition-colors whitespace-nowrap",
                        selectedCategory === cat
                          ? "bg-primary text-primary-foreground dark:bg-[#B7FF3C] dark:text-[#090C0A] [data-theme='graphite']_:bg-[#3A82FF] [data-theme='graphite']_:text-white border-transparent"
                          : "bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] border-transparent hover:border-gray-300 dark:hover:border-[#29352D]"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Topics List */}
              <div className="flex flex-col gap-3">
                {filteredTopics.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] text-sm">
                    No documentation topics match &ldquo;{glossaryQuery}&rdquo;
                  </div>
                ) : (
                  filteredTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="p-4 rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938] flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="m-0 text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                          {topic.title}
                        </h5>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-100 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111820] text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                          {topic.category}
                        </span>
                      </div>
                      <p className="m-0 text-xs font-medium text-gray-700 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#F8FAFC]/90">
                        {topic.summary}
                      </p>
                      <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] leading-relaxed whitespace-pre-line">
                        {topic.details}
                      </p>
                      {topic.relatedTourId && (
                        <div className="pt-2 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleLaunchTour(topic.relatedTourId!)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:underline cursor-pointer border-none bg-transparent p-0"
                          >
                            <Play size={11} fill="currentColor" />
                            <span>Take Interactive Tour</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SETTINGS & PREFERENCES */}
          {activeTab === 'settings' && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="m-0 text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                    Help & Guidance Preferences
                  </h4>
                  <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                    Customize which guidance features appear automatically during your sessions.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({
                        guidedToursEnabled: false,
                        contextualTooltipsEnabled: false,
                        gettingStartedEnabled: false,
                        pageIntroductionsEnabled: false,
                      })
                    }
                    className="px-2.5 py-1 text-11 font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer"
                  >
                    Disable All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({
                        guidedToursEnabled: true,
                        contextualTooltipsEnabled: true,
                        gettingStartedEnabled: true,
                        pageIntroductionsEnabled: true,
                      })
                    }
                    className="px-2.5 py-1 text-11 font-medium rounded-lg text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:bg-primary/10 dark:hover:bg-[#B7FF3C]/10 border border-primary/20 transition-colors cursor-pointer"
                  >
                    Enable All
                  </button>
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-col gap-3">
                {[
                  {
                    key: 'guidedToursEnabled' as const,
                    title: 'Enable Guided Tours',
                    desc: 'Display contextual popover walkthroughs on supported module pages.',
                  },
                  {
                    key: 'contextualTooltipsEnabled' as const,
                    title: 'Enable Contextual Tooltips',
                    desc: 'Show small explanatory help bubbles when hovering over unfamiliar buttons and terms.',
                  },
                  {
                    key: 'gettingStartedEnabled' as const,
                    title: 'Show Getting Started Checklist',
                    desc: 'Display the onboarding progress checklist tracking essential dealership tasks.',
                  },
                  {
                    key: 'pageIntroductionsEnabled' as const,
                    title: 'Show First-Visit Page Introductions',
                    desc: 'Automatically offer guided tours upon visiting unviewed module pages.',
                  },
                ].map((pref) => {
                  const isChecked = preferences[pref.key];

                  return (
                    <div
                      key={pref.key}
                      className="p-3.5 rounded-xl border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938] flex items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
                          {pref.title}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                          {pref.desc}
                        </span>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isChecked}
                        onClick={() => updatePreferences({ [pref.key]: !isChecked })}
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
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

              {/* Progress & Reset Actions */}
              <div className="p-4 rounded-xl border border-red-200/80 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-bold text-xs">
                  <AlertTriangle size={15} />
                  <span>Reset Learning History</span>
                </div>
                <p className="m-0 text-xs text-gray-600 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                  Clears completed tour badges and checklist milestones for your personal account, allowing you to re-experience all onboarding from scratch. Other account settings and permissions remain untouched.
                </p>

                {confirmReset ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleResetLearning}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer border-none shadow-xs"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="btn-secondary px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100/50 dark:hover:bg-red-900/30 cursor-pointer bg-transparent transition-colors"
                    >
                      Reset Learning Progress
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
