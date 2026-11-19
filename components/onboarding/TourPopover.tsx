'use client';

import React, { useMemo } from 'react';
import { TourStep } from '@/types/onboarding';
import { X, ChevronLeft, ChevronRight, Check, AlertTriangle, ShieldCheck, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

interface TourPopoverProps {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  tourTitle: string;
  targetRect: TargetRect | null;
  isElementMissing: boolean;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  onClose: () => void;
}

export default function TourPopover({
  step,
  stepIndex,
  totalSteps,
  tourTitle,
  targetRect,
  isElementMissing,
  onNext,
  onPrev,
  onSkip,
  onClose,
}: TourPopoverProps) {
  const isLastStep = stepIndex === totalSteps - 1;

  // Calculate popover positioning relative to targetRect and viewport
  const positionStyle = useMemo<React.CSSProperties>(() => {
    if (typeof window === 'undefined') return {};

    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const popoverWidth = Math.min(420, viewportW - 32);

    // On mobile (< 640px) or if element is missing, dock neatly at bottom center
    if (viewportW < 640 || isElementMissing || !targetRect) {
      return {
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: `${popoverWidth}px`,
        maxWidth: 'calc(100vw - 32px)',
        zIndex: 9995,
      };
    }

    const margin = 14;
    const placement = step.placement || 'bottom';

    let top = 0;
    let left = 0;

    if (placement === 'bottom') {
      top = targetRect.bottom + margin;
      left = targetRect.left + targetRect.width / 2 - popoverWidth / 2;

      // Flip to top if overflowing bottom
      if (top + 260 > viewportH && targetRect.top - 260 > 10) {
        top = targetRect.top - margin - 260;
      }
    } else if (placement === 'top') {
      top = targetRect.top - margin - 260;
      left = targetRect.left + targetRect.width / 2 - popoverWidth / 2;

      // Flip to bottom if overflowing top
      if (top < 10) {
        top = targetRect.bottom + margin;
      }
    } else if (placement === 'left') {
      top = targetRect.top + targetRect.height / 2 - 130;
      left = targetRect.left - popoverWidth - margin;

      // Flip to right if overflowing left
      if (left < 10) {
        left = targetRect.right + margin;
      }
    } else if (placement === 'right') {
      top = targetRect.top + targetRect.height / 2 - 130;
      left = targetRect.right + margin;

      // Flip to left if overflowing right
      if (left + popoverWidth > viewportW - 10) {
        left = targetRect.left - popoverWidth - margin;
      }
    }

    // Keep horizontal bounds within screen
    if (left < 16) left = 16;
    if (left + popoverWidth > viewportW - 16) left = viewportW - popoverWidth - 16;

    // Keep vertical bounds within screen
    if (top < 16) top = 16;
    if (top + 280 > viewportH) top = Math.max(16, viewportH - 290);

    return {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${popoverWidth}px`,
      maxWidth: 'calc(100vw - 32px)',
      zIndex: 9995,
      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    };
  }, [step, targetRect, isElementMissing]);

  return (
    <div
      style={positionStyle}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "modal-box rounded-2xl shadow-2xl overflow-hidden border p-5 flex flex-col gap-4",
        "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
        "border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
        "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
        "animate-in fade-in zoom-in-95 duration-150"
      )}
    >
      {/* Top Header: Progress & Close */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-[#B7FF3C]/10 dark:text-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF]/10 [data-theme='graphite']_:text-[#3A82FF]">
            <Sparkles size={12} />
            <span>Step {stepIndex + 1} of {totalSteps}</span>
          </span>
          <span className="text-xs text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] truncate max-w-[170px]">
            {tourTitle}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close tour"
          className="size-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer border-none bg-transparent"
        >
          <X size={15} />
        </button>
      </div>

      {/* Progress Dots Bar */}
      <div className="w-full flex items-center gap-1.5">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "h-1.5 rounded-full transition-all duration-300",
              i === stepIndex
                ? "flex-1 bg-primary dark:bg-[#B7FF3C] [data-theme='graphite']_:bg-[#3A82FF]"
                : i < stepIndex
                ? "w-2 bg-primary/40 dark:bg-[#B7FF3C]/40 [data-theme='graphite']_:bg-[#3A82FF]/40"
                : "w-2 bg-gray-200 dark:bg-[#29352D] [data-theme='graphite']_:bg-[#293647]"
            )}
          />
        ))}
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col gap-2">
        <h4 className="m-0 text-base font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight">
          {step.title}
        </h4>

        {isElementMissing ? (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 [data-theme='graphite']_:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold m-0">Target element not currently visible</p>
              <p className="mt-0.5 mb-0 text-[11px] opacity-90">
                This element may be collapsed or requires specific account privileges. You can safely proceed to the next step.
              </p>
            </div>
          </div>
        ) : (
          <p className="m-0 text-13 text-gray-600 dark:text-[#C1CBC3] [data-theme='graphite']_:text-[#A1ADBC] leading-relaxed">
            {step.content}
          </p>
        )}

        {/* Sensitive Action Notice (if any) */}
        {step.sensitiveActionNotice && (
          <div className="mt-1 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 [data-theme='graphite']_:bg-red-950/30 border border-red-200/80 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs flex items-start gap-2">
            <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
            <span className="text-[11px] leading-snug">{step.sensitiveActionNotice}</span>
          </div>
        )}

        {/* Permission Requirement Notice (if any) */}
        {step.requiredRole && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
            <ShieldCheck className="size-3.5 text-indigo-500 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]" />
            <span className="text-[11px]">Requires {step.requiredRole} privileges</span>
          </div>
        )}
      </div>

      {/* Footer Navigation Controls */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-medium text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] [data-theme='graphite']_:text-[#A1ADBC] [data-theme='graphite']_:hover:text-[#F8FAFC] transition-colors border-none bg-transparent cursor-pointer p-0"
        >
          Skip Tour
        </button>

        <div className="flex items-center gap-2">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={onPrev}
              className="btn-secondary px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft size={14} />
              <span>Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNext}
            className="btn-primary px-4 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            {isLastStep ? (
              <>
                <Check size={14} strokeWidth={2.5} />
                <span>Finish</span>
              </>
            ) : (
              <>
                <span>Next</span>
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
