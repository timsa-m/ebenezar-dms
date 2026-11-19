'use client';

import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { HelpCircle, Info } from 'lucide-react';
import { HELP_TOPICS } from '@/lib/onboarding/tours';
import { useOnboarding } from './OnboardingProvider';
import { cn } from '@/lib/utils';

interface ContextualTooltipProps {
  term?: string;
  title?: string;
  content?: string;
  children?: ReactNode;
  className?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

export function ContextualTooltip({
  term,
  title,
  content,
  children,
  className,
  side = 'top',
}: ContextualTooltipProps) {
  const { preferences } = useOnboarding();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Lookup content from registry if a term ID was supplied
  const resolvedTopic = term ? HELP_TOPICS.find((t) => t.id === term) : null;
  const displayTitle = title || resolvedTopic?.title || 'Contextual Guidance';
  const displayContent = content || resolvedTopic?.summary || resolvedTopic?.details || '';

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  // If contextual tooltips are disabled in user preferences, just render children directly
  if (!preferences.contextualTooltipsEnabled) {
    return <>{children}</>;
  }

  const sideClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }[side];

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      className={cn("relative inline-flex items-center", className)}
    >
      {/* Target Slot */}
      <div
        tabIndex={0}
        role="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          } else if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        className="inline-flex items-center cursor-help outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
      >
        {children}
      </div>

      {/* Floating Tooltip Bubble */}
      {isOpen && displayContent && (
        <div
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute z-[9998] w-64 max-w-[85vw] p-3 rounded-xl shadow-xl text-left border",
            "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
            "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
            "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
            "animate-in fade-in zoom-in-95 duration-150 select-none",
            sideClasses
          )}
        >
          <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
            <Info size={12} className="shrink-0" />
            <span className="truncate">{displayTitle}</span>
          </div>
          <p className="m-0 text-xs text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] leading-relaxed">
            {displayContent}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Small, dedicated (?) help icon indicator that can be dropped next to headers, buttons, or form fields.
 */
export function HelpIndicator({
  term,
  title,
  content,
  className,
}: {
  term?: string;
  title?: string;
  content?: string;
  className?: string;
}) {
  const { preferences } = useOnboarding();

  if (!preferences.contextualTooltipsEnabled) {
    return null;
  }

  return (
    <ContextualTooltip term={term} title={title} content={content} className={className}>
      <span
        title="Click or hover for contextual guidance"
        className="size-4.5 rounded-full inline-flex items-center justify-center text-gray-400 hover:text-indigo-600 dark:text-[#A1ADA4] dark:hover:text-[#B7FF3C] [data-theme='graphite']_:hover:text-[#3A82FF] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer"
      >
        <HelpCircle size={13} strokeWidth={2.2} />
      </span>
    </ContextualTooltip>
  );
}
