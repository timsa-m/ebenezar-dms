export interface OfficialProjectTemplate {
  key: string;
  name: string;
  description: string;
  module: string;
  sections: string[];
}

export const FIVE_PROJECT_TEMPLATES: OfficialProjectTemplate[] = [
  {
    key: 'project_01_docs_transfers',
    name: 'Vehicle Documentation & Transfers',
    description: 'Incoming vehicle handovers, logbook verification, company & client ownership transfers.',
    module: 'vehicle_operations',
    sections: [
      'Incoming Vehicle Handover',
      'Company Ownership Transfer',
      'Client Logbook Transfer',
      'Documentation Follow-ups',
    ],
  },
  {
    key: 'project_02_inventory_operations',
    name: 'Inventory & Vehicle Operations',
    description: 'New stock condition assessments, scheduled servicing, maintenance and recovery.',
    module: 'internal_operations',
    sections: [
      'New Stock Inspection',
      'Pre-sale / Pre-hire Inspection',
      'Servicing & Maintenance',
      'Repairs & Vehicle Recovery',
    ],
  },
  {
    key: 'project_03_sales_hire_delivery',
    name: 'Sales, Hire & Customer Delivery',
    description: 'Sales vehicle preparation, client handover ceremonies, and hire operations.',
    module: 'sales_followup',
    sections: [
      'Sales Preparation',
      'Customer Deliveries',
      'Vehicle Hire Operations',
      'Returns & After-sales',
    ],
  },
  {
    key: 'project_04_contracts_collections',
    name: 'Contracts & Collections',
    description: 'Agreement preparation, payment reminders, overdue follow-ups, and guarantor escalations.',
    module: 'finance_collections',
    sections: [
      'Agreement Preparation',
      'Payment Follow-ups',
      'Overdue Contracts',
      'Guarantor Escalations',
    ],
  },
  {
    key: 'project_05_compliance_internal',
    name: 'Compliance & Internal Operations',
    description: 'Insurance policies, inspection deadlines, compliance filings, and administrative duties.',
    module: 'insurance_compliance',
    sections: [
      'Insurance Renewals',
      'Licensing & Compliance',
      'Administrative Duties',
      'Staff Responsibilities',
    ],
  },
];

export const FREE_PLAN_LIMITS = {
  MAX_PROJECTS: 5,
  MAX_ACTIVE_TASKS_PER_PROJECT: 300,
  MAX_SECTIONS_PER_PROJECT: 20,
  MAX_TEAM_FILTERS: 3,
  CAPACITY_WARNING_THRESHOLD: 0.70, // 70% (210 tasks)
  CAPACITY_CRITICAL_THRESHOLD: 0.85, // 85% (255 tasks)
  CAPACITY_LOCK_THRESHOLD: 0.95, // 95% (285 tasks)
};

export const STANDARD_LABELS = [
  'vehicle',
  'documentation',
  'handover',
  'approval',
  'payment-check',
  'waiting',
  'external',
  'inspection',
  'maintenance',
  'insurance',
  'collection',
  'sync-review',
];

export const THREE_TEAM_FILTERS = [
  {
    name: 'Today & Overdue',
    query: '(today | overdue)',
  },
  {
    name: 'High Priority',
    query: '(p1 | p2)',
  },
  {
    name: 'Waiting on Others',
    query: '@waiting',
  },
];
