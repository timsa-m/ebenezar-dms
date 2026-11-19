export type TourStepPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface TourStep {
  target: string; // CSS selector or [data-tour="key"]
  title: string;
  content: string;
  placement?: TourStepPlacement;
  requiredRole?: 'ADMIN' | 'MANAGER' | 'STAFF';
  requiredPermission?: string;
  sensitiveActionNotice?: string;
  actionHint?: string;
}

export interface TourDefinition {
  id: string;
  route: string; // Application route, e.g. '/', '/vehicles', '/loans'
  title: string;
  description: string;
  category: 'core' | 'operations' | 'management' | 'reports';
  requiredRole?: 'ADMIN' | 'MANAGER' | 'STAFF';
  steps: TourStep[];
}

export interface OnboardingPreferences {
  guidedToursEnabled: boolean;
  contextualTooltipsEnabled: boolean;
  gettingStartedEnabled: boolean;
  pageIntroductionsEnabled: boolean;
  updatedAt?: string;
}

export type TourStatus = 'not_started' | 'in_progress' | 'completed' | 'skipped';

export interface TourProgressRecord {
  tourId: string;
  status: TourStatus;
  currentStep: number;
  completedAt?: string | null;
  lastViewedAt?: string | null;
}

export interface ChecklistTask {
  id: string;
  title: string;
  description: string;
  route: string;
  tourId?: string;
  category: string;
}

export interface ChecklistProgressRecord {
  taskId: string;
  completed: boolean;
  completedAt?: string | null;
}

export interface HelpTopic {
  id: string;
  title: string;
  category: 'General' | 'Vehicles & Yard' | 'Financing & Loans' | 'Clients & Credit' | 'Reports' | 'Security & Audit';
  summary: string;
  details: string;
  relatedRoute?: string;
  relatedTourId?: string;
  tags: string[];
}
