'use client';

import React, { useState, useEffect, useRef, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { UserPlus, X, Loader2, AlertCircle, Check, Phone, Mail, MapPin, FileText, User } from 'lucide-react';
import { quickCreateClient } from '@/lib/actions/client.actions';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

export interface ClientData {
  $id: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone?: string;
  email?: string;
  address?: string;
}

interface QuickAddClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClientCreated: (client: ClientData) => void;
  initialQuery?: string;
}

export default function QuickAddClientModal({
  isOpen,
  onClose,
  onClientCreated,
  initialQuery = '',
}: QuickAddClientModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [duplicateClient, setDuplicateClient] = useState<ClientData | null>(null);

  const firstNameRef = useRef<HTMLInputElement>(null);
  const nationalIdRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync state whenever modal opens or initialQuery changes
  useEffect(() => {
    if (!isOpen) return;

    setError(null);
    setDuplicateClient(null);

    const query = (initialQuery || '').trim();
    if (!query) {
      setFirstName('');
      setLastName('');
      setNationalId('');
      setPhone('');
      setEmail('');
      setAddress('');
      setTimeout(() => firstNameRef.current?.focus(), 60);
      return;
    }

    // Smart prefill based on user search query
    const isDigitsOnly = /^\d+$/.test(query);
    const isPhonePattern = query.startsWith('+') || (isDigitsOnly && (query.startsWith('07') || query.startsWith('01') || query.length >= 9));

    if (isPhonePattern) {
      setFirstName('');
      setLastName('');
      setNationalId('');
      setPhone(query);
      setEmail('');
      setAddress('');
      setTimeout(() => firstNameRef.current?.focus(), 60);
    } else if (isDigitsOnly && query.length <= 8) {
      setFirstName('');
      setLastName('');
      setNationalId(query);
      setPhone('');
      setEmail('');
      setAddress('');
      setTimeout(() => firstNameRef.current?.focus(), 60);
    } else if (query.includes('@')) {
      setFirstName('');
      setLastName('');
      setNationalId('');
      setPhone('');
      setEmail(query);
      setAddress('');
      setTimeout(() => firstNameRef.current?.focus(), 60);
    } else {
      // Looks like a name
      const parts = query.split(/\s+/).filter(Boolean);
      if (parts.length === 1) {
        setFirstName(parts[0].toUpperCase());
        setLastName('');
      } else {
        setFirstName(parts[0].toUpperCase());
        setLastName(parts.slice(1).join(' ').toUpperCase());
      }
      setNationalId('');
      setPhone('');
      setEmail('');
      setAddress('');
      setTimeout(() => {
        if (!parts.length || parts.length === 1) {
          firstNameRef.current?.focus();
        } else {
          nationalIdRef.current?.focus();
        }
      }, 60);
    }
  }, [isOpen, initialQuery]);

  // Lock body scroll and listen for Escape key
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isPending, onClose]);

  if (!mounted || !isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    setDuplicateClient(null);

    const trimmedFirst = firstName.trim().toUpperCase();
    const trimmedLast = lastName.trim().toUpperCase();
    const trimmedNationalId = nationalId.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedFirst || !trimmedLast) {
      setError('Please provide both first and last name.');
      return;
    }

    if (!trimmedNationalId) {
      setError('National ID / Passport number is required.');
      return;
    }

    if (!trimmedPhone) {
      setError('Phone number is required.');
      return;
    }

    startTransition(async () => {
      try {
        const res = await quickCreateClient({
          firstName: trimmedFirst,
          lastName: trimmedLast,
          nationalId: trimmedNationalId,
          phone: trimmedPhone,
          email: email.trim() || undefined,
          address: address.trim().toUpperCase() || undefined,
        });

        if (res.success && res.client) {
          toast.success(`Client ${res.client.firstName} ${res.client.lastName} added successfully!`, {
            position: 'top-center',
          });
          onClientCreated(res.client);
          onClose();
        } else {
          setError(res.error || 'Failed to create client.');
          if (res.existingClient) {
            setDuplicateClient(res.existingClient);
          }
          toast.error(res.error || 'Failed to create client.');
        }
      } catch (err: any) {
        const msg = err?.message || 'An unexpected error occurred.';
        setError(msg);
        toast.error(msg);
      }
    });
  };

  const handleSelectExisting = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (duplicateClient) {
      toast.success(`Selected existing client ${duplicateClient.firstName} ${duplicateClient.lastName}`);
      onClientCreated(duplicateClient);
      onClose();
    }
  };

  return createPortal(
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/50 dark:bg-black/70 [data-theme='graphite']_:bg-black/75 backdrop-blur-xs transition-opacity duration-200"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-client-title"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "modal-box relative w-full max-w-[540px] rounded-2xl shadow-2xl overflow-hidden flex flex-col",
          "bg-white dark:bg-[#151D17] [data-theme='graphite']_:bg-[#161F2A]",
          "border border-gray-200 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]",
          "text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC]",
          "animate-in fade-in zoom-in-95 duration-150"
        )}
      >
        {/* Header */}
        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647]">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl flex items-center justify-center bg-indigo-50 dark:bg-[#1D2920] [data-theme='graphite']_:bg-[#1D2938] text-indigo-600 dark:text-[#B7FF3C] [data-theme='graphite']_:text-[#3A82FF]">
              <UserPlus size={18} />
            </div>
            <div>
              <h3
                id="quick-add-client-title"
                className="modal-title m-0 text-base font-bold text-gray-900 dark:text-[#F4F7F4] [data-theme='graphite']_:text-[#F8FAFC] tracking-tight"
              >
                Add New Client
              </h3>
              <p className="m-0 text-xs text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]">
                Client not in database? Register them here to proceed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close modal"
            className="size-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:text-[#A1ADA4] dark:hover:text-[#F4F7F4] [data-theme='graphite']_:text-[#A1ADBC] [data-theme='graphite']_:hover:text-[#F8FAFC] hover:bg-gray-100 dark:hover:bg-[#1D2920] [data-theme='graphite']_:hover:bg-[#1D2938] transition-colors cursor-pointer border-none bg-transparent"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col m-0">
          <div className="modal-body p-6 flex flex-col gap-4.5 max-h-[calc(85vh-130px)] overflow-y-auto">
            {/* Error Notification */}
            {error && (
              <div className="p-3.5 rounded-xl text-xs bg-red-50 dark:bg-red-950/40 [data-theme='graphite']_:bg-red-950/40 border border-red-200 dark:border-red-900/60 [data-theme='graphite']_:border-red-900/60 text-red-700 dark:text-red-400 [data-theme='graphite']_:text-red-400 flex items-start gap-2.5">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold m-0">{error}</p>
                  {duplicateClient && (
                    <div className="mt-2.5 pt-2 border-t border-red-200/60 dark:border-red-900/40 flex items-center justify-between gap-2">
                      <span className="text-[11px] opacity-90 truncate">
                        ID matches {duplicateClient.firstName} {duplicateClient.lastName}
                      </span>
                      <button
                        type="button"
                        onClick={handleSelectExisting}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-red-600 hover:bg-red-700 text-white cursor-pointer border-none transition-colors shrink-0"
                      >
                        <Check size={12} />
                        <span>Select Existing</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Name Fields (2 Columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                  <User size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                  <span>First Name</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  ref={firstNameRef}
                  type="text"
                  required
                  placeholder="e.g. JOHN"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                  disabled={isPending}
                  className="input-class w-full uppercase"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                  <User size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                  <span>Last Name</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. DOE"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value.toUpperCase())}
                  disabled={isPending}
                  className="input-class w-full uppercase"
                />
              </div>
            </div>

            {/* National ID & Phone (2 Columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                  <FileText size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                  <span>National ID / Passport</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  ref={nationalIdRef}
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="e.g. 12345678"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value.trim())}
                  disabled={isPending}
                  className="input-class w-full font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                  <Phone size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                  <span>Phone Number</span>
                  <span className="text-red-500">*</span>
                </label>
                <input
                  ref={phoneRef}
                  type="tel"
                  required
                  placeholder="e.g. +254 712 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isPending}
                  className="input-class w-full"
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                <Mail size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                <span>Email Address</span>
                <span className="text-[10px] text-gray-400 font-normal lowercase">(optional)</span>
              </label>
              <input
                type="email"
                placeholder="e.g. john@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isPending}
                className="input-class w-full"
              />
            </div>

            {/* Residential Address / Location */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC] flex items-center gap-1.5">
                <MapPin size={13} className="text-gray-400 dark:text-[#A1ADA4] [data-theme='graphite']_:text-[#A1ADBC]" />
                <span>Residential Address / Location</span>
                <span className="text-[10px] text-gray-400 font-normal lowercase">(optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. NYAMASARIA, KISUMU"
                value={address}
                onChange={(e) => setAddress(e.target.value.toUpperCase())}
                disabled={isPending}
                className="input-class w-full uppercase"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="modal-footer flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-[#29352D] [data-theme='graphite']_:border-[#293647] bg-gray-50/50 dark:bg-[#101612] [data-theme='graphite']_:bg-[#111820]">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="btn-secondary px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary px-5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Saving Client…</span>
                </>
              ) : (
                <>
                  <UserPlus className="size-3.5" />
                  <span>Save & Select Client</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
