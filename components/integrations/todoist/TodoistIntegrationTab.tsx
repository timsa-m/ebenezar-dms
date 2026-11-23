'use client';

import React, { useState, useEffect, useTransition } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ExternalLink,
  Shield,
  Layers,
  Activity,
  ListTodo,
  FileText,
  Sliders,
  Check,
  Zap,
  ArrowRight,
  Clock,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/lib/toast';
import {
  getTodoistConnectionState,
  initiateTodoistOAuth,
  disconnectTodoist,
  testTodoistConnection,
  fetchLiveTodoistProjects,
  getIntegrationProjectsAction,
  saveProjectMappingsAction,
  getAutomationRulesAction,
  updateAutomationRuleAction,
  getIntegrationLogsAction,
  getAutomationJobsAction,
  retryAutomationJobAction,
  triggerJobProcessingNow,
  provisionWorkspaceTemplateAction,
  getWorkspaceCapacityAction,
  connectWithApiTokenAction,
  TodoistConnectionState,
} from '@/lib/actions/todoist.actions';
import {
  IntegrationProjectRecord,
  AutomationRuleRecord,
  IntegrationLogRecord,
  AutomationJobRecord,
  AutomationModuleKey,
} from '@/types/todoist.types';
import { WorkspaceCapacitySummary } from '@/lib/todoist/capacity';
import {
  FIVE_PROJECT_TEMPLATES,
  THREE_TEAM_FILTERS,
  STANDARD_LABELS,
} from '@/lib/todoist/constants';

const MODULE_LABELS: Record<AutomationModuleKey, { title: string; desc: string; icon: string }> = {
  vehicle_operations: {
    title: 'Vehicle Operations & Inventory',
    desc: 'Acquisition checklists, accessory checks, handover documents & yard prep.',
    icon: '🚗',
  },
  insurance_compliance: {
    title: 'Insurance & Compliance',
    desc: 'NTSA TIMS logbook transfer, transfer fees, caveat searches & insurance validation.',
    icon: '🛡️',
  },
  sales_followup: {
    title: 'Sales & Follow-up',
    desc: 'Buyer delivery verification, feedback follow-up & paperwork sign-off.',
    icon: '🤝',
  },
  finance_collections: {
    title: 'Finance & Collections',
    desc: 'Payment clearance verification, invoice signoffs & settlement tasks.',
    icon: '💰',
  },
  internal_operations: {
    title: 'Internal Operations',
    desc: 'Yard maintenance, safe key storage, staff assignments & facility upkeep.',
    icon: '⚙️',
  },
};

export default function TodoistIntegrationTab() {
  const [connection, setConnection] = useState<TodoistConnectionState>({
    isConnected: false,
    workspaceName: 'Ebenezar Enterprises LTD',
    workspaceId: null,
    accountName: null,
    lastHealthCheckAt: null,
    lastError: null,
    connectionStatus: 'disconnected',
    hasCredentials: false,
  });

  const [projects, setProjects] = useState<IntegrationProjectRecord[]>([]);
  const [liveProjects, setLiveProjects] = useState<{ id: string; name: string }[]>([]);
  const [rules, setRules] = useState<AutomationRuleRecord[]>([]);
  const [logs, setLogs] = useState<IntegrationLogRecord[]>([]);
  const [jobs, setJobs] = useState<AutomationJobRecord[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [isFetchingProjects, setIsFetchingProjects] = useState(false);
  const [isSavingProjects, setIsSavingProjects] = useState(false);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [capacitySummary, setCapacitySummary] = useState<WorkspaceCapacitySummary | null>(null);
  const [testResult, setTestResult] = useState<{ healthy: boolean; latencyMs?: number; error?: string } | null>(null);
  const [showApiTokenInput, setShowApiTokenInput] = useState(false);
  const [apiTokenValue, setApiTokenValue] = useState('');
  const [isConnectingToken, setIsConnectingToken] = useState(false);

  const [isPending, startTransition] = useTransition();

  // Load all integration data on mount
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [connData, projectsData, rulesData, logsData, jobsData] = await Promise.all([
        getTodoistConnectionState(),
        getIntegrationProjectsAction(),
        getAutomationRulesAction(),
        getIntegrationLogsAction(30),
        getAutomationJobsAction(),
      ]);

      setConnection(connData);
      setProjects(projectsData);
      setRules(rulesData);
      setLogs(logsData);
      setJobs(jobsData);

      if (connData.isConnected) {
        // Also fetch live projects list and capacity summary from Todoist
        fetchLiveTodoistProjects()
          .then((res) => {
            if (res.success && res.projects) {
              setLiveProjects(res.projects);
            }
          })
          .catch(() => {});

        getWorkspaceCapacityAction()
          .then((res) => {
            if (res.success && res.summary) {
              setCapacitySummary(res.summary);
            }
          })
          .catch(() => {});
      }
    } catch (err: any) {
      toast({
        title: 'Failed to load integration data',
        description: err.message || 'Please refresh the page.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      const res = await initiateTodoistOAuth();
      if (res.success && res.authUrl) {
        window.location.href = res.authUrl;
      } else {
        toast({
          title: 'OAuth Initiation Failed',
          description: res.error || 'Could not create authorization URL. Ensure TODOIST_CLIENT_ID is set.',
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Connection Error',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Todoist? Automated task sync will be paused until reconnected.')) {
      return;
    }
    try {
      const res = await disconnectTodoist();
      if (res.success) {
        toast({
          title: 'Disconnected',
          description: 'Todoist team workspace integration has been disconnected.',
        });
        loadAllData();
      }
    } catch (err: any) {
      toast({
        title: 'Disconnect Failed',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const handleConnectWithApiToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiTokenValue.trim()) return;
    setIsConnectingToken(true);
    try {
      const res = await connectWithApiTokenAction(apiTokenValue.trim());
      if (res.success) {
        toast({
          title: 'Connected via API Token',
          description: 'Successfully authenticated with Ebenezar Enterprises LTD workspace.',
        });
        setApiTokenValue('');
        setShowApiTokenInput(false);
        loadAllData();
      } else {
        toast({
          title: 'Connection Failed',
          description: res.error || 'Failed to authenticate API token.',
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsConnectingToken(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testTodoistConnection();
      setTestResult(res);
      if (res.healthy) {
        toast({
          title: 'Connection Healthy',
          description: `Connected to Ebenezar Enterprises LTD workspace (${res.latencyMs}ms response time).`,
        });
      } else {
        toast({
          title: 'Connection Issue',
          description: res.error || 'Todoist API returned an error.',
          variant: 'destructive',
        });
      }
      loadAllData();
    } catch (err: any) {
      toast({
        title: 'Test Failed',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleFetchLiveProjects = async () => {
    setIsFetchingProjects(true);
    try {
      const res = await fetchLiveTodoistProjects();
      if (res.success) {
        setLiveProjects(res.projects);
        toast({
          title: 'Projects Discovered',
          description: `Found ${res.projects.length} projects in the Ebenezar Enterprises LTD workspace.`,
        });
      } else {
        toast({
          title: 'Discovery Failed',
          description: res.error || 'Could not fetch projects.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsFetchingProjects(false);
    }
  };

  const handleProvisionTemplate = async () => {
    setIsProvisioning(true);
    try {
      const res = await provisionWorkspaceTemplateAction();
      if (res.success) {
        toast({
          title: '5-Project Template Provisioned',
          description: `Created ${res.projectsCreated || 0} projects, reused ${res.projectsReused || 0}, created ${res.sectionsCreated || 0} sections across the 5 official projects.`,
        });
        loadAllData();
      } else {
        throw new Error(res.error);
      }
    } catch (err: any) {
      toast({
        title: 'Provisioning Failed',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsProvisioning(false);
    }
  };

  const handleModuleProjectChange = (moduleKey: AutomationModuleKey, projectId: string) => {
    const selectedLive = liveProjects.find((p) => p.id === projectId);
    const existingIdx = projects.findIndex((p) => p.associated_module === moduleKey);

    let updatedList = [...projects];
    if (existingIdx >= 0) {
      updatedList[existingIdx] = {
        ...updatedList[existingIdx],
        todoist_project_id: projectId,
        todoist_project_name: selectedLive ? selectedLive.name : projectId,
      };
    } else {
      updatedList.push({
        id: 'proj-' + Date.now(),
        connection_id: 'default',
        todoist_project_id: projectId,
        todoist_project_name: selectedLive ? selectedLive.name : projectId,
        associated_module: moduleKey,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
    setProjects(updatedList);
  };

  const handleSaveProjects = async () => {
    setIsSavingProjects(true);
    try {
      const res = await saveProjectMappingsAction(projects);
      if (res.success) {
        toast({
          title: 'Mappings Saved',
          description: 'Todoist workspace project mappings updated successfully.',
        });
      } else {
        throw new Error(res.error);
      }
    } catch (err: any) {
      toast({
        title: 'Save Failed',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsSavingProjects(false);
    }
  };

  const handleToggleRule = async (ruleId: string, currentEnabled: boolean) => {
    startTransition(async () => {
      // Optimistic update
      setRules((prev) =>
        prev.map((r) => (r.id === ruleId ? { ...r, enabled: !currentEnabled } : r))
      );

      const res = await updateAutomationRuleAction(ruleId, { enabled: !currentEnabled });
      if (res.success) {
        toast({
          title: 'Rule Updated',
          description: `Automation rule ${!currentEnabled ? 'enabled' : 'disabled'}.`,
        });
      } else {
        // Rollback
        setRules((prev) =>
          prev.map((r) => (r.id === ruleId ? { ...r, enabled: currentEnabled } : r))
        );
        toast({
          title: 'Update Failed',
          description: res.error,
          variant: 'destructive',
        });
      }
    });
  };

  const handleTriggerQueue = async () => {
    setIsProcessingQueue(true);
    try {
      const res = await triggerJobProcessingNow();
      if (res.success) {
        toast({
          title: 'Queue Processed',
          description: `Processed ${res.result?.processed ?? 0} jobs (${res.result?.succeeded ?? 0} succeeded, ${res.result?.failed ?? 0} failed).`,
        });
        loadAllData();
      } else {
        throw new Error(res.error);
      }
    } catch (err: any) {
      toast({
        title: 'Queue Trigger Failed',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsProcessingQueue(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      const res = await retryAutomationJobAction(jobId);
      if (res.success) {
        toast({
          title: 'Job Enqueued for Retry',
          description: 'Background worker will execute this automation task shortly.',
        });
        loadAllData();
      }
    } catch (err: any) {
      toast({
        title: 'Retry Failed',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center p-8 text-center">
        <RefreshCw className="size-8 animate-spin text-red-600 mb-4" />
        <p className="text-sm font-medium text-gray-600 dark:text-muted-foreground">
          Loading Todoist workspace integration settings...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-16">
      {/* HEADER BANNER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 dark:border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-red-600/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 font-bold">
              TD
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-foreground">
              Todoist Team Workspace Integration
            </h2>
          </div>
          <p className="mt-1 text-sm text-gray-500 dark:text-muted-foreground">
            Centralised operational automation, staff task delegation & bidirectional checklist sync for{' '}
            <strong className="text-gray-900 dark:text-foreground">Ebenezar Enterprises LTD</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadAllData}
            disabled={isLoading}
            className="btn-secondary inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 transition"
            title="Refresh integration status"
          >
            <RefreshCw className={cn('size-3.5', isLoading && 'animate-spin')} />
            Refresh
          </button>
        </div>
      </div>

      {/* SECTION 1: CONNECTION MANAGEMENT */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
                Workspace Connection Status
              </h3>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold',
                  connection.isConnected
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    connection.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  )}
                />
                {connection.isConnected ? 'Connected & Active' : 'Disconnected'}
              </span>
            </div>

            <p className="text-sm text-gray-500 dark:text-muted-foreground">
              Official Designated Workspace:{' '}
              <span className="font-semibold text-gray-800 dark:text-gray-200">
                {connection.workspaceName}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-gray-500 dark:text-muted-foreground pt-1">
              <span className="flex items-center gap-1.5">
                <Lock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                AES-256-GCM Encrypted at rest
              </span>
              {connection.lastHealthCheckAt && (
                <span className="flex items-center gap-1.5">
                  <Clock className="size-3.5 text-gray-400" />
                  Last health check: {new Date(connection.lastHealthCheckAt).toLocaleString()}
                </span>
              )}
              {testResult?.latencyMs !== undefined && (
                <span className="flex items-center gap-1.5 font-mono text-emerald-600 dark:text-emerald-400">
                  <Zap className="size-3.5" />
                  Latency: {testResult.latencyMs}ms
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {connection.isConnected ? (
              <>
                <button
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
                >
                  <Activity className={cn('size-3.5 text-blue-500', isTesting && 'animate-spin')} />
                  {isTesting ? 'Testing Health...' : 'Test Connection'}
                </button>
                <button
                  onClick={handleConnect}
                  className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
                >
                  <RotateCcw className="size-3.5 text-gray-500" />
                  Re-authenticate
                </button>
                <button
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 transition"
                >
                  <XCircle className="size-3.5" />
                  Disconnect
                </button>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  onClick={handleConnect}
                  className="btn-submit inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-all hover:-translate-y-0.5"
                >
                  <Zap className="size-4" />
                  Connect with OAuth
                </button>
                <button
                  onClick={() => setShowApiTokenInput((v) => !v)}
                  className="btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
                >
                  <Lock className="size-3.5 text-gray-500" />
                  {showApiTokenInput ? 'Cancel' : 'Enter API Token'}
                </button>
              </div>
            )}
          </div>
        </div>

        {showApiTokenInput && !connection.isConnected && (
          <form
            onSubmit={handleConnectWithApiToken}
            className="mt-5 pt-4 border-t border-gray-100 dark:border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <div className="flex-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-muted-foreground mb-1">
                Todoist Personal API Token (From Todoist Settings &gt; Integrations &gt; Developer)
              </label>
              <input
                type="password"
                placeholder="Paste your 40-character Todoist API Token here..."
                value={apiTokenValue}
                onChange={(e) => setApiTokenValue(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/5 px-3.5 py-2 text-xs font-mono text-gray-900 dark:text-foreground placeholder:text-gray-400 focus:outline-hidden focus:ring-2 focus:ring-red-500/20"
                required
              />
            </div>
            <button
              type="submit"
              disabled={isConnectingToken || !apiTokenValue.trim()}
              className="mt-auto sm:mt-5 btn-submit inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 transition"
            >
              <Check className={cn('size-3.5', isConnectingToken && 'animate-spin')} />
              {isConnectingToken ? 'Authenticating...' : 'Save & Connect'}
            </button>
          </form>
        )}

        {connection.lastError && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-red-50 p-3.5 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-400 border border-red-200 dark:border-red-500/20">
            <AlertTriangle className="size-4 shrink-0" />
            <span>Connection Warning: {connection.lastError}</span>
          </div>
        )}
      </section>

      {/* SECTION 2: PROJECT MAPPING */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
              Module to Todoist Project Mapping
            </h3>
            <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
              Route dealership operations into dedicated projects inside the Ebenezar Enterprises LTD workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleProvisionTemplate}
              disabled={isProvisioning || !connection.isConnected}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400 bg-red-50/50 hover:bg-red-100/60 dark:bg-red-500/10 dark:hover:bg-red-500/20 transition disabled:opacity-50"
              title="Automatically provision the 5 official projects and 20 sections in the Ebenezar workspace"
            >
              <Sparkles className={cn('size-3.5', isProvisioning && 'animate-spin')} />
              {isProvisioning ? 'Provisioning...' : 'Provision 5-Project Template'}
            </button>
            <button
              onClick={handleFetchLiveProjects}
              disabled={isFetchingProjects || !connection.isConnected}
              className="btn-secondary inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition disabled:opacity-50"
            >
              <RefreshCw className={cn('size-3.5', isFetchingProjects && 'animate-spin')} />
              Refresh Projects
            </button>
            <button
              onClick={handleSaveProjects}
              disabled={isSavingProjects}
              className="btn-submit inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg text-white bg-gray-900 dark:bg-white dark:text-black hover:opacity-90 transition disabled:opacity-50"
            >
              <Check className="size-3.5" />
              {isSavingProjects ? 'Saving...' : 'Save Mappings'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(Object.keys(MODULE_LABELS) as AutomationModuleKey[]).map((moduleKey) => {
            const meta = MODULE_LABELS[moduleKey];
            const currentMapped = projects.find((p) => p.associated_module === moduleKey);

            return (
              <div
                key={moduleKey}
                className="flex flex-col justify-between rounded-xl border border-gray-200 dark:border-white/10 p-4 bg-gray-50/50 dark:bg-white/[0.01]"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-lg">{meta.icon}</span>
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-foreground">
                      {meta.title}
                    </h4>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-muted-foreground mb-4">
                    {meta.desc}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold tracking-wide uppercase text-gray-400">
                    Destination Todoist Project
                  </label>
                  <select
                    value={currentMapped?.todoist_project_id || ''}
                    onChange={(e) => handleModuleProjectChange(moduleKey, e.target.value)}
                    className="w-full rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-gray-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-red-500/20"
                  >
                    <option value="">-- Select Todoist Project --</option>
                    {liveProjects.length > 0 ? (
                      liveProjects.map((lp) => (
                        <option key={lp.id} value={lp.id}>
                          {lp.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="proj_vehicle_ops">Vehicle Operations & Inventory</option>
                        <option value="proj_compliance">Insurance & Compliance</option>
                        <option value="proj_sales">Sales & Follow-up</option>
                        <option value="proj_finance">Finance & Collections</option>
                        <option value="proj_internal">Internal Operations</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2B: FREE-PLAN CAPACITY MANAGEMENT */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
                Free-Plan Capacity & Active Task Quotas
              </h3>
              <span className="rounded-md bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/20">
                Max 300 Tasks / Project
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
              Live capacity monitoring for the Beginner free tier. Completed tasks do not consume active quota.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500 dark:text-muted-foreground">
              Total Active:{' '}
              <strong className="text-gray-900 dark:text-foreground font-mono">
                {capacitySummary?.totalActiveTasks ?? 0}
              </strong>
            </span>
          </div>
        </div>

        {/* Capacity Warning Banner if threshold exceeded */}
        {capacitySummary?.isAnyProjectBlocked && (
          <div className="mb-6 flex items-center gap-3 rounded-xl bg-red-50 p-4 text-xs text-red-800 dark:bg-red-500/10 dark:text-red-300 border border-red-200 dark:border-red-500/20">
            <AlertTriangle className="size-5 shrink-0 text-red-600" />
            <div>
              <strong className="font-bold block">Capacity Lock Active (95% Safety Threshold)</strong>
              <span>
                One or more projects have reached the 95% threshold (≥ 285 active tasks). New tasks are held in the DMS outbox queue to prevent Todoist API rejection. Complete or archive tasks in Todoist to restore immediate sync.
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(capacitySummary?.projects && capacitySummary.projects.length > 0
            ? capacitySummary.projects
            : FIVE_PROJECT_TEMPLATES.map((t) => ({
                projectId: t.key,
                projectName: t.name,
                activeTasksCount: 0,
                maxAllowed: 300,
                utilizationPercent: 0,
                level: 'normal' as const,
                isCreationBlocked: false,
              }))
          ).map((cap) => {
            const isWarning = cap.level === 'warning';
            const isCritical = cap.level === 'critical';
            const isLocked = cap.level === 'locked';

            return (
              <div
                key={cap.projectId}
                className={cn(
                  'rounded-xl border p-4 transition-all',
                  isLocked
                    ? 'border-red-300 bg-red-50/30 dark:border-red-500/30 dark:bg-red-500/[0.02]'
                    : isCritical
                    ? 'border-orange-300 bg-orange-50/30 dark:border-orange-500/30 dark:bg-orange-500/[0.02]'
                    : isWarning
                    ? 'border-amber-300 bg-amber-50/30 dark:border-amber-500/30 dark:bg-amber-500/[0.02]'
                    : 'border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.01]'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-foreground truncate max-w-[180px]">
                    {cap.projectName}
                  </h4>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                      isLocked
                        ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
                        : isCritical
                        ? 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300'
                        : isWarning
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    )}
                  >
                    {isLocked ? 'Locked (≥95%)' : isCritical ? 'Critical (≥85%)' : isWarning ? 'Warning (≥70%)' : 'Normal (<70%)'}
                  </span>
                </div>

                <div className="space-y-1.5 mt-3">
                  <div className="flex justify-between text-[11px] text-gray-500 dark:text-muted-foreground">
                    <span>Active Tasks</span>
                    <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                      {cap.activeTasksCount} / {cap.maxAllowed} ({cap.utilizationPercent}%)
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        isLocked
                          ? 'bg-red-500'
                          : isCritical
                          ? 'bg-orange-500'
                          : isWarning
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      )}
                      style={{ width: `${Math.min(100, cap.utilizationPercent)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Free Plan Quick Guide: 3 Team Filters & Standard Labels */}
        <div className="mt-6 pt-6 border-t border-gray-100 dark:border-white/5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-2">
            <h4 className="font-bold text-gray-900 dark:text-foreground flex items-center gap-2">
              <span className="text-blue-500 font-mono">01</span>
              Free-Tier Team Filters (3 Max)
            </h4>
            <div className="space-y-1.5 font-mono text-[11px]">
              {THREE_TEAM_FILTERS.map((f) => (
                <div key={f.name} className="flex justify-between items-center rounded-lg bg-gray-100 dark:bg-white/5 px-2.5 py-1">
                  <span className="font-semibold text-gray-800 dark:text-gray-200 font-sans">{f.name}</span>
                  <span className="text-gray-500 dark:text-muted-foreground">{f.query}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-gray-900 dark:text-foreground flex items-center gap-2">
              <span className="text-emerald-500 font-mono">02</span>
              Standard Compact Label Set
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {STANDARD_LABELS.map((label) => (
                <span
                  key={label}
                  className="rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 px-2 py-0.5 text-[10px] font-mono text-gray-700 dark:text-gray-300"
                >
                  @{label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: AUTOMATION RULES & WORKFLOWS */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
          <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
            Automation Rules & Checklist Triggers
          </h3>
          <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
            Configure automated task creation when DMS business events take place.
          </p>
        </div>

        <div className="space-y-4">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-gray-200 dark:border-white/10 p-4 transition-all hover:border-gray-300 dark:hover:border-white/20"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'size-2 rounded-full',
                      rule.enabled ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                    )}
                  />
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-foreground">
                    {rule.rule_name}
                  </h4>
                  <span className="rounded-md bg-gray-100 dark:bg-white/5 px-2 py-0.5 font-mono text-[10px] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-white/10">
                    {rule.trigger_event}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-muted-foreground pl-4.5">
                  Due in {rule.due_date_policy?.offset_days || 1} {rule.due_date_policy?.policy?.replace('_', ' ') || 'business days'} • Priority {rule.priority}
                  {rule.conditions?.require_financial_clearance && (
                    <span className="ml-2 inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                      • Strict Financial Clearance Required
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-4 self-end sm:self-center">
                <button
                  onClick={() => handleToggleRule(rule.id, rule.enabled)}
                  disabled={isPending}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                    rule.enabled ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-zinc-700'
                  )}
                >
                  <span
                    className={cn(
                      'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out',
                      rule.enabled ? 'translate-x-5' : 'translate-x-0'
                    )}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: SYSTEM HEALTH & QUEUE RUNNER */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
              Diagnostics & Job Processing Engine
            </h3>
            <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
              Outbox transaction queue health, webhook signature verification and background jobs.
            </p>
          </div>

          <button
            onClick={handleTriggerQueue}
            disabled={isProcessingQueue}
            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition"
          >
            <Play className={cn('size-3.5 text-emerald-600', isProcessingQueue && 'animate-spin')} />
            {isProcessingQueue ? 'Processing Jobs...' : 'Trigger Queue Run Now'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 bg-gray-50/50 dark:bg-white/[0.01]">
            <p className="text-xs text-gray-500 dark:text-muted-foreground">Webhook Endpoint</p>
            <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="size-4" />
              Active / Listening
            </p>
            <p className="text-[11px] text-gray-400 font-mono mt-1">/api/integrations/todoist/webhook</p>
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 bg-gray-50/50 dark:bg-white/[0.01]">
            <p className="text-xs text-gray-500 dark:text-muted-foreground">Signature Verification</p>
            <p className="text-sm font-semibold text-gray-900 dark:text-foreground mt-1 flex items-center gap-1.5">
              <Shield className="size-4 text-emerald-600 dark:text-emerald-400" />
              HMAC-SHA256 Enabled
            </p>
            <p className="text-[11px] text-gray-400 mt-1">X-Todoist-Hmac-SHA256</p>
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 bg-gray-50/50 dark:bg-white/[0.01]">
            <p className="text-xs text-gray-500 dark:text-muted-foreground">Discovered Projects</p>
            <p className="text-lg font-bold text-gray-900 dark:text-foreground mt-1">
              {liveProjects.length > 0 ? liveProjects.length : projects.length}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">In Ebenezar workspace</p>
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 bg-gray-50/50 dark:bg-white/[0.01]">
            <p className="text-xs text-gray-500 dark:text-muted-foreground">Pending Queue Jobs</p>
            <p className="text-lg font-bold text-gray-900 dark:text-foreground mt-1">
              {jobs.filter((j) => j.job_status === 'pending' || j.job_status === 'processing').length}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Durable Postgres outbox</p>
          </div>
        </div>
      </section>

      {/* SECTION 5: DEAD-LETTER & FAILED JOBS */}
      {jobs.filter((j) => j.job_status === 'failed' || j.job_status === 'dead_letter').length > 0 && (
        <section className="rounded-2xl border border-red-200 bg-red-50/40 p-6 shadow-xs dark:border-red-500/20 dark:bg-red-500/[0.02]">
          <div className="flex items-center justify-between border-b border-red-200 dark:border-red-500/20 pb-4 mb-4">
            <div>
              <h3 className="text-base font-bold text-red-900 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="size-4" />
                Failed & Dead-Letter Automation Jobs
              </h3>
              <p className="text-xs text-red-700/80 dark:text-red-400/80 mt-0.5">
                Jobs that encountered network, rate-limiting or validation errors.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {jobs
              .filter((j) => j.job_status === 'failed' || j.job_status === 'dead_letter')
              .map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-500/20 bg-white p-3.5 dark:bg-zinc-900"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-red-600 dark:text-red-400">
                        {job.id}
                      </span>
                      <span className="rounded bg-red-100 dark:bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-800 dark:text-red-300">
                        {job.job_status} ({job.attempt_count}/{job.max_attempts} attempts)
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      {job.last_error || 'Execution failed.'}
                    </p>
                  </div>

                  <button
                    onClick={() => handleRetryJob(job.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-100 hover:bg-red-200 dark:bg-red-500/20 dark:text-red-300 transition"
                  >
                    <RotateCcw className="size-3" />
                    Retry Job
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* SECTION 6: INTEGRATION AUDIT LOGS */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="border-b border-gray-200 dark:border-white/10 pb-4 mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-foreground">
            Integration Audit Trail & Telemetry
          </h3>
          <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
            Real-time synchronization logs between DMS business transactions and Todoist tasks.
          </p>
        </div>

        {logs.length === 0 ? (
          <p className="text-xs text-gray-400 py-6 text-center">No integration logs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 dark:border-white/10 text-gray-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Operation</th>
                  <th className="py-2.5 px-3">Entity Reference</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-mono">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50 dark:hover:bg-white/[0.01]">
                    <td className="py-2.5 px-3 whitespace-nowrap text-gray-500 dark:text-muted-foreground">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-gray-900 dark:text-foreground">
                      {log.operation}
                    </td>
                    <td className="py-2.5 px-3 text-gray-600 dark:text-gray-300">
                      {log.entity_reference || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold',
                          log.request_status === 'success'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                        )}
                      >
                        {log.request_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-400">
                      {log.execution_duration_ms ? `${log.execution_duration_ms}ms` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-gray-500 truncate max-w-xs">
                      {log.error_details || (log.payload_snapshot?.ruleName as string) || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
