'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingProvider';
import { CHECKLIST_TASKS } from '@/lib/onboarding/tours';
import { CheckCircle2, Circle, ChevronDown, ChevronUp, X, Sparkles, ArrowRight, HelpCircle } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface GettingStartedChecklistProps {
  className?: string;
  isFloating?: boolean;
}

export default function GettingStartedChecklist({ className, isFloating = false }: GettingStartedChecklistProps) {
  const { preferences, checklistProgress, startTour, openHelpCenter } = useOnboarding();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // If user disabled checklist in settings or dismissed for this session
  if (!preferences.gettingStartedEnabled || isDismissed) {
    return null;
  }

  const completedCount = CHECKLIST_TASKS.filter((t) => checklistProgress[t.id]?.completed).length;
  const totalCount = CHECKLIST_TASKS.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);
  const isAllComplete = completedCount === totalCount;

  return (
    <div
      className={cn(
        "rounded-2xl border p-5 shadow-lg transition-all duration-200 overflow-hidden",
        "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
        "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
        "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
        isFloating && "fixed bottom-5 right-5 z-40 w-96 max-w-[calc(100vw-32px)] shadow-2xl",
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg flex items-center justify-center shrink-0 bg-primary/10 dark:bg-[#B7FF3C]/10 dark:text-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF]/10 [data-theme='graphite']_:text-[#3A82FF] text-primary">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-bold tracking-tight truncate text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
              Getting Started Checklist
            </h3>
            <p className="m-0 text-[11px] text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] truncate">
              {isAllComplete ? 'All milestones completed! 🎉' : `${completedCount} of ${totalCount} milestones completed`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? 'Expand checklist' : 'Collapse checklist'}
            className="size-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer border-none bg-transparent"
          >
            {isCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Dismiss checklist"
            title="Dismiss checklist (can be reopened from Help Centre)"
            className="size-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer border-none bg-transparent"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3.5 flex items-center gap-3">
        <div className="flex-1 h-2 rounded-full overflow-hidden bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938]">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full bg-primary dark:bg-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF] transition-all duration-500 rounded-full"
          />
        </div>
        <span className="text-xs font-bold tabular-nums text-gray-700 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]">
          {progressPercent}%
        </span>
      </div>

      {/* Expanded Task List */}
      {!isCollapsed && (
        <div className="mt-4 flex flex-col gap-2 max-h-[290px] overflow-y-auto pr-1">
          {CHECKLIST_TASKS.map((task) => {
            const isCompleted = Boolean(checklistProgress[task.id]?.completed);

            return (
              <div
                key={task.id}
                className={cn(
                  "p-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors",
                  isCompleted
                    ? "bg-gray-50/70 dark:bg-[#101612]/70 [data-theme='graphite']_:bg-[#111820]/70 border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]/60 opacity-80"
                    : "bg-white dark:bg-[#18221A] [data-theme='graphite']_:bg-[#1D2938] border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] hover:border-indigo-200 dark:hover:border-[#B7FF3C]/50 [data-theme='graphite']_:hover:border-[#3A82FF]/50"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isCompleted ? (
                    <CheckCircle2 size={16} className="text-green-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] shrink-0" />
                  ) : (
                    <Circle size={16} className="text-gray-300 dark:text-[#5d6f62] [data-theme='graphite']_:text-[#475569] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "m-0 text-xs font-semibold truncate",
                        isCompleted
                          ? "line-through text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]"
                          : "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]"
                      )}
                    >
                      {task.title}
                    </p>
                    <p className="m-0 text-[10px] text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] truncate">
                      {task.category}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {task.tourId ? (
                    <button
                      type="button"
                      onClick={() => startTour(task.tourId!)}
                      className="px-2 py-1 rounded-md text-[11px] font-semibold bg-primary/10 dark:bg-[#B7FF3C]/10 [data-theme='graphite']_:bg-[#3A82FF]/10 text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:opacity-85 transition-opacity cursor-pointer border-none flex items-center gap-1"
                    >
                      <span>Tour</span>
                      <ArrowRight size={11} />
                    </button>
                  ) : (
                    <Link
                      href={task.route}
                      className="px-2 py-1 rounded-md text-[11px] font-semibold bg-gray-100 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-gray-700 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] hover:bg-gray-200 dark:hover:bg-[#25362a] [data-theme='graphite']_:hover:bg-[#253447] transition-colors flex items-center gap-1"
                    >
                      <span>Visit</span>
                      <ArrowRight size={11} />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer helper */}
      {!isCollapsed && (
        <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] flex items-center justify-between text-[11px] text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
          <span>Reopen anytime from Help Centre</span>
          <button
            type="button"
            onClick={() => openHelpCenter('checklist')}
            className="text-primary dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF] hover:underline cursor-pointer border-none bg-transparent p-0 flex items-center gap-1 font-semibold"
          >
            <HelpCircle size={11} />
            <span>Help Centre</span>
          </button>
        </div>
      )}
    </div>
  );
}
