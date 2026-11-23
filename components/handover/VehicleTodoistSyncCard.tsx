'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ListTodo,
  Clock,
  ArrowRight,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/lib/toast';
import {
  getVehicleTodoistStatus,
  syncVehicleToTodoistNow,
} from '@/lib/actions/todoist.actions';
import { ExternalTaskMappingRecord } from '@/types/todoist.types';

interface VehicleTodoistSyncCardProps {
  vehicleId: string;
  registrationNo?: string;
}

export default function VehicleTodoistSyncCard({
  vehicleId,
  registrationNo,
}: VehicleTodoistSyncCardProps) {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [mappings, setMappings] = useState<ExternalTaskMappingRecord[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [completedTasks, setCompletedTasks] = useState(0);
  const [parentTaskUrl, setParentTaskUrl] = useState<string | null>(null);

  useEffect(() => {
    loadStatus();
  }, [vehicleId]);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await getVehicleTodoistStatus(vehicleId);
      setMappings(res.mappings);
      setTotalTasks(res.totalTasks);
      setCompletedTasks(res.completedTasks);
      setParentTaskUrl(res.parentTaskUrl);
    } catch (err) {
      console.error('[VehicleTodoistSyncCard] Error loading status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const res = await syncVehicleToTodoistNow(vehicleId);
      if (res.success) {
        if ((res as any).alreadyExists) {
          toast({
            title: 'Progress Refreshed',
            description: 'Live task completion status synchronized from Todoist workspace.',
          });
        } else {
          toast({
            title: 'Checklist Generated',
            description: 'Acquisition & Handover checklist tasks created in Todoist workspace.',
          });
        }
        await loadStatus();
      } else {
        const isAuthError = res.error?.includes('401') || res.error?.includes('Unauthorized');
        toast({
          title: isAuthError ? 'Todoist Authentication Required' : 'Sync Warning',
          description: isAuthError
            ? 'Todoist access token is expired or unauthorized (401). Please re-authenticate or enter your API token in Settings > Integrations.'
            : res.error || 'Failed to trigger Todoist synchronization.',
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Sync Error',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-white/10 p-4 bg-white dark:bg-white/[0.02] flex items-center justify-center gap-2 text-xs text-gray-500">
        <RefreshCw className="size-3.5 animate-spin text-red-600" />
        <span>Checking Todoist workspace sync...</span>
      </div>
    );
  }

  const subtasks = mappings.filter((m) => m.parent_task_id !== null);
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white p-5 shadow-xs dark:bg-white/[0.02]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-white/5 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-red-600/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 font-bold text-xs">
            TD
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-gray-900 dark:text-foreground">
                Todoist Team Workspace Tasks
              </h4>
              <span className="rounded-md bg-red-50 dark:bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/20">
                Ebenezar Enterprises LTD
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
              Bidirectional task checklists for vehicle custody, documentation and logbook transfer.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {parentTaskUrl && (
            <a
              href={parentTaskUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
            >
              <span>Open in Todoist</span>
              <ExternalLink className="size-3 opacity-70" />
            </a>
          )}
          <button
            onClick={handleManualSync}
            disabled={syncing}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
            title={mappings.length > 0 ? 'Refresh live task completion status from Todoist' : 'Generate Todoist tasks'}
          >
            <RefreshCw className={cn('size-3', syncing && 'animate-spin')} />
            <span>{syncing ? 'Refreshing...' : mappings.length > 0 ? 'Refresh Progress' : 'Sync Tasks'}</span>
          </button>
        </div>
      </div>

      {mappings.length === 0 ? (
        <div className="py-6 text-center">
          <ListTodo className="size-6 text-gray-400 mx-auto mb-2 opacity-60" />
          <p className="text-xs text-gray-500 dark:text-muted-foreground">
            No Todoist tasks generated for this vehicle yet.
          </p>
          <button
            onClick={handleManualSync}
            disabled={syncing}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gray-900 dark:bg-white dark:text-black px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition"
          >
            <RefreshCw className={cn('size-3', syncing && 'animate-spin')} />
            Generate Todoist Documentation Checklist
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Progress bar */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
              <span className="text-gray-600 dark:text-gray-300">
                Checklist Completion ({completedTasks} of {totalTasks} items completed)
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {progressPercent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Subtasks listing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            {subtasks.map((task) => {
              const isCompleted = task.task_status === 'completed';
              const label =
                task.workflow_action
                  .replace(/^(check_|transfer_stage_\d+_)/, '')
                  .replace(/_/g, ' ')
                  .toUpperCase();

              return (
                <div
                  key={task.id}
                  className={cn(
                    'flex items-center justify-between rounded-xl border p-2.5 text-xs transition',
                    isCompleted
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/20 dark:bg-emerald-500/[0.03]'
                      : 'border-gray-200 bg-gray-50/50 dark:border-white/10 dark:bg-white/[0.01]'
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className={cn(
                        'flex size-4.5 shrink-0 items-center justify-center rounded-full border text-[10px]',
                        isCompleted
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-gray-300 dark:border-white/20'
                      )}
                    >
                      {isCompleted && <Check className="size-3 stroke-[3]" />}
                    </span>
                    <span
                      className={cn(
                        'truncate font-medium',
                        isCompleted
                          ? 'text-emerald-900 dark:text-emerald-300 line-through opacity-80'
                          : 'text-gray-800 dark:text-gray-200'
                      )}
                    >
                      {label}
                    </span>
                  </div>

                  <span className="text-[10px] text-gray-400 shrink-0 ml-2">
                    {task.last_sync_direction === 'todoist_to_dms' ? 'via Todoist' : 'via DMS'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
