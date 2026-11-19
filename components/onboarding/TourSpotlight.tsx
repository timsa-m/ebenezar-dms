'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { TourStep } from '@/types/onboarding';
import TourPopover from './TourPopover';

interface TourSpotlightProps {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  tourTitle: string;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  onClose: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

export default function TourSpotlight({
  step,
  stepIndex,
  totalSteps,
  tourTitle,
  onNext,
  onPrev,
  onSkip,
  onClose,
}: TourSpotlightProps) {
  const [mounted, setMounted] = useState(false);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [isElementMissing, setIsElementMissing] = useState(false);
  const retryCountRef = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateTargetPosition = useCallback(() => {
    if (!step?.target) return;

    // Try finding by selector or data-tour
    let el = document.querySelector(step.target) as HTMLElement | null;

    // If target didn't find directly and doesn't have brackets, try [data-tour="target"]
    if (!el && !step.target.startsWith('[') && !step.target.startsWith('.')) {
      el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    }

    if (el) {
      retryCountRef.current = 0;
      setIsElementMissing(false);

      // Check if element is visible
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        // Element might be hidden
        setIsElementMissing(true);
        return;
      }

      // Smoothly scroll target into view if outside viewport
      const inViewport =
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth);

      if (!inViewport) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }

      // Add a slight padding around the highlighted element
      const padding = 6;
      setTargetRect({
        top: Math.max(0, rect.top - padding),
        left: Math.max(0, rect.left - padding),
        width: rect.width + padding * 2,
        height: rect.height + padding * 2,
        bottom: rect.bottom + padding,
        right: rect.right + padding,
      });
    } else {
      // Element not found immediately, retry twice in case of animation/rendering delay
      if (retryCountRef.current < 3) {
        retryCountRef.current += 1;
        setTimeout(updateTargetPosition, 100);
      } else {
        // Element genuinely unavailable (e.g. role-restricted or not present)
        setIsElementMissing(true);
        setTargetRect(null);
      }
    }
  }, [step]);

  // Update on step change, resize, and scroll
  useEffect(() => {
    updateTargetPosition();

    const handleResize = () => updateTargetPosition();
    const handleScroll = () => updateTargetPosition();

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [updateTargetPosition]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && !isElementMissing) {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        onPrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNext, onPrev, stepIndex, isElementMissing]);

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Product Tour: ${step.title}`}
      className="fixed inset-0 z-[9990] pointer-events-auto select-none"
    >
      {/* Full transparent interceptor to capture clicks outside spotlight */}
      <div
        className="fixed inset-0 z-[9991]"
        onClick={(e) => {
          e.stopPropagation();
        }}
      />

      {/* Spotlight cutout around the target element */}
      {targetRect && !isElementMissing ? (
        <div
          style={{
            position: 'fixed',
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            borderRadius: '14px',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.65)',
            transition: 'all 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
            zIndex: 9992,
            pointerEvents: 'none',
          }}
          className="border-2 border-primary/90 dark:border-[#B7FF3C] [data-theme='graphite']_:border-[#3A82FF] ring-4 ring-primary/20 dark:ring-[#B7FF3C]/20 [data-theme='graphite']_:ring-[#3A82FF]/20"
        />
      ) : (
        /* Fallback centered overlay when no target element or element is missing */
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            zIndex: 9992,
            transition: 'background-color 0.2s ease',
          }}
        />
      )}

      {/* Tour Popover Card */}
      <TourPopover
        step={step}
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        tourTitle={tourTitle}
        targetRect={targetRect}
        isElementMissing={isElementMissing}
        onNext={onNext}
        onPrev={onPrev}
        onSkip={onSkip}
        onClose={onClose}
      />
    </div>,
    document.body
  );
}
