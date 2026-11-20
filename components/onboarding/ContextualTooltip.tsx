'use client';

import React, { useState, ReactNode } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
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
  align?: 'start' | 'center' | 'end';
}

export function ContextualTooltip({
  term,
  title,
  content,
  children,
  className,
  side = 'top',
  align = 'center',
}: ContextualTooltipProps) {
  const { preferences } = useOnboarding();
  const [open, setOpen] = useState(false);

  // Lookup content from registry if a term ID was supplied
  const resolvedTopic = term ? HELP_TOPICS.find((t) => t.id === term) : null;
  const displayTitle = title || resolvedTopic?.title || 'Contextual Guidance';
  const displayContent = content || resolvedTopic?.summary || resolvedTopic?.details || '';

  // If contextual tooltips are disabled in user preferences, just render children directly
  if (!preferences.contextualTooltipsEnabled) {
    return <>{children}</>;
  }

  if (!displayContent) {
    return <>{children}</>;
  }

  return (
    <TooltipPrimitive.Provider delayDuration={120} skipDelayDuration={250}>
      <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger
          asChild
          onClick={(e) => {
            // Prevent bubbling to parent click handlers (e.g. clickable KPI cards)
            e.stopPropagation();
          }}
        >
          <span
            tabIndex={0}
            role="button"
            aria-haspopup="dialog"
            aria-label={displayTitle}
            className={cn(
              "inline-flex items-center cursor-help outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded",
              className
            )}
          >
            {children}
          </span>
        </TooltipPrimitive.Trigger>

        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={8}
            collisionPadding={16}
            avoidCollisions={true}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "z-[99999] w-68 max-w-[calc(100vw-32px)] p-3 rounded-xl shadow-2xl text-left border select-none",
              "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
              "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
              "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
              "animate-in fade-in-0 zoom-in-95 duration-150",
              "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
              "data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2",
              "data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2"
            )}
          >
            <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
              <Info size={12} className="shrink-0" />
              <span className="truncate">{displayTitle}</span>
            </div>
            <p className="m-0 text-xs text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] leading-relaxed">
              {displayContent}
            </p>
            <TooltipPrimitive.Arrow className="fill-white dark:fill-[#151D17] [data-theme='graphite']_:fill-[#161F2A]" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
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
  side = 'top',
  align = 'center',
}: {
  term?: string;
  title?: string;
  content?: string;
  className?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}) {
  const { preferences } = useOnboarding();

  if (!preferences.contextualTooltipsEnabled) {
    return null;
  }

  return (
    <ContextualTooltip term={term} title={title} content={content} side={side} align={align} className={className}>
      <span
        title="Click or hover for contextual guidance"
        className="size-4.5 rounded-full inline-flex items-center justify-center text-gray-400 hover:text-indigo-600 dark:text-[#A1ADA4] dark:hover:text-[#B7FF3C] [data-theme='graphite']_:hover:text-[#3A82FF] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer shrink-0"
      >
        <HelpCircle size={13} strokeWidth={2.2} />
      </span>
    </ContextualTooltip>
  );
}
