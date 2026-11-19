# Financing Agreements (`/loans`) — Feature Catalog & Architecture

> **Module Path:** `app/(root)/loans/page.tsx`  
> **Core Component:** `components/LoansTable.tsx`  
> **Data Action:** `getFinancingAgreements()` in `lib/actions/dms.actions.ts`  
> **System:** Ebenezar DMS (Dealership Management System)  
> **Portfolios Managed:** Vehicle Hire Purchase, Cash Sales, Asset Financing, and Repayment Ledgers

---

## Table of Contents
1. [Overview & Executive Summary](#1-overview--executive-summary)
2. [Page Header & Primary CTAs](#2-page-header--primary-ctas)
3. [Server-Side Data Pipeline & Credit Status Engine](#3-server-side-data-pipeline--credit-status-engine)
4. [Executive KPI Risk & Financial Metric Cards](#4-executive-kpi-risk--financial-metric-cards)
5. [Smart Toolbar (Search, Filter, Sort, & Export)](#5-smart-toolbar-search-filter-sort--export)
6. [Desktop Data Table (1280px, 1366px, 1440px+)](#6-desktop-data-table-1280px-1366px-1440px)
7. [Tablet Adaptive Table with Accordion Drawers (768px – 1279px)](#7-tablet-adaptive-table-with-accordion-drawers-768px--1279px)
8. [Mobile Touch Card View (<768px)](#8-mobile-touch-card-view-768px)
9. [Pagination, Page Size, & Subtotals](#9-pagination-page-size--subtotals)
10. [Export Engine (CSV / Excel Compatible)](#10-export-engine-csv--excel-compatible)
11. [Subsystem Navigation & Linked Workflows](#11-subsystem-navigation--linked-workflows)
12. [Theme & UI Design System Compatibility](#12-theme--ui-design-system-compatibility)

---

## 1. Overview & Executive Summary

The **Financing Agreements** page (`/loans`) serves as the central command center for all vehicle credit financing, hire-purchase agreements, and cash sale contracts at Ebenezar Car Bazaar. 

It provides dealership leadership, credit managers, and sales executives with real-time portfolio tracking, delinquency risk mitigation, cash flow forecasting, and single-click access to contract management files.

---

## 2. Page Header & Primary CTAs

| Feature | Implementation | Description |
|---|---|---|
| **Executive Title** | `<HeaderBox />` | Displays "Financing Agreements" with portfolio subtext. |
| **New Contract CTA** | `<Link href="/loans/create">` | Prominent primary button (`btn-primary`) with `ArrowUpRight` icon for originating new hire-purchase or cash sale agreements. |
| **Responsive Stacking** | `flex flex-col md:flex-row` | Stacks cleanly on mobile devices while spreading horizontally across larger screens. |

---

## 3. Server-Side Data Pipeline & Credit Status Engine

The page executes on the server (`export const dynamic = 'force-dynamic'`) calling `getFinancingAgreements()` with joined relational data from `clients` and `vehicles`.

### Credit Risk & Aging Status Mapping
Agreements are automatically classified into standardized regulatory risk buckets based on **Days Past Due (DPD)** and settlement state:

```mermaid
flowchart TD
    A["Raw Agreement Data"] --> B{"Duration == 0 OR Deposit == Sale Price?"}
    B -- Yes --> C["Cash Sale"]
    B -- No --> D{"Status Completed / Fully Paid?"}
    D -- Yes --> E["Fully Paid"]
    D -- No --> F{"Status Written Off?"}
    F -- Yes --> G["Written Off"]
    F -- No --> H{"DPD > 90 OR Status Loss?"}
    H -- Yes --> I["Loss (Non-Performing >90d)"]
    H -- No --> J{"60 <= DPD <= 90 OR Status Defaulting?"}
    J -- Yes --> K["Defaulting (Doubtful 60-90d)"]
    J -- No --> L{"30 < DPD < 60 OR Status Substandard?"}
    L -- Yes --> M["Substandard (Watch 31-60d)"]
    L -- No --> N{"7 <= DPD <= 30 OR Status Overdue?"}
    N -- Yes --> O["Overdue (Grace Ended 7-30d)"]
    N -- No --> P["Active (Performing Account)"]
```

### Mapped Data Contract (`Agreement` Interface)
- **Identifiers:** Internal ID (`$id`), Human-readable Contract Number (`contractNo`, e.g. `EBZ-A1B2C3`).
- **Client Profile:** Client Full Name, Phone Number, National ID/Passport Number, Client ID reference.
- **Vehicle Profile:** Registration Plate (`vehicleRegNo`), Make & Model (`vehicleMakeModel`).
- **Financial Balances:** Financed Principal Amount, Outstanding Balance, Vehicle Sale Price, Deposit Paid, Monthly Installment Due, Total Accrued Penalties.
- **Timestamps:** Start/Commencement Date, End/Maturity Date, Last Payment Date, Record Created Date.

---

## 4. Executive KPI Risk & Financial Metric Cards

Four interactive summary cards are positioned at the top of the page. Each card calculates aggregate figures across the portfolio and doubles as an instant **one-click filter toggle**:

### 1. Active Receivables
- **Metric:** Total outstanding capital currently servicing on active, performing contracts (`Ksh X,XXX,XXX`).
- **Indicator:** Total count of healthy performing accounts + `Servicing` badge.
- **Click Behavior:** Filters the table to show only `Active` accounts (or toggles back to `All`).

### 2. Total Financed Portfolio
- **Metric:** Gross lifetime credit capital financed across all contracts (`Ksh X,XXX,XXX`).
- **Indicator:** Total lifetime agreement count + `Gross Capital` badge.
- **Click Behavior:** Resets all status filters to display `All` contracts.

### 3. At-Risk Delinquency
- **Metric:** Aggregate outstanding balance currently in past-due or default status (`Ksh X,XXX,XXX`).
- **Indicator:** Total past-due count with breakdown (`X past due (Y ovd • Z def)`) + `Action Required` rose badge.
- **Click Behavior:** Toggles filter to display all delinquent agreements (`Overdue`, `Substandard`, `Defaulting`, `Loss`).

### 4. Fully Settled Accounts
- **Metric:** Total principal capital collected and settled (`Ksh X,XXX,XXX`).
- **Indicator:** Count of fully paid accounts + `Settled` sky-blue badge.
- **Click Behavior:** Toggles filter to show only `Fully Paid` contracts.

---

## 5. Smart Toolbar (Search, Filter, Sort, & Export)

The smart toolbar provides multi-layered querying with persistent state (remembering selections across page reloads via `usePersistedState`).

### A. Live Full-Text Search
- Searches in real-time across:
  - Client Full Name
  - Client Phone Number
  - National ID / Passport Number
  - Vehicle Registration Plate (e.g. `KDA 450Y`)
  - Vehicle Make & Model (e.g. `Toyota Premio`)
  - Contract Number (e.g. `EBZ-90A12B`)
  - Internal Record UUID
- Includes a 1-tap clear button (`X`) when text is entered.

### B. Status Filter Dropdown
Allows filtering by single status or grouped aging buckets:
- **All Statuses**
- **Active (Performing)**
- **All At-Risk / Delinquent**
- **Aging Buckets:**
  - Overdue (7–30 days)
  - Substandard (31–60 days)
  - Defaulting (61–90 days)
  - Loss (>90 days past due)
- **Settled & Other:**
  - Fully Paid
  - Cash Sale
  - Written Off

### C. Contract Type Filter Dropdown
- **All Contract Types**
- **Hire Purchase** (Vehicles on monthly payment schedules)
- **Cash Sale** (Vehicles purchased outright or 100% deposit)

### D. Multi-Field Sorting Selector
- **Date: Newest First** (Default commencement order)
- **Date: Oldest First**
- **Balance: Highest First** (Prioritize largest exposures)
- **Balance: Lowest First**
- **Financed: Highest First** (Largest capital disbursements)
- **Days Overdue (DPD)** (Delinquency escalation priority)

### E. Live Summary & Filter Reset Bar
- **Counter:** Displays `Showing X of Y agreements`.
- **Reset Link:** Displays a quick "Reset filters" link whenever queries or filters are active.
- **Portfolio Aggregation Bar:** Computes real-time totals for the current filter selection:
  - **Financed Total (KES)**
  - **Outstanding Balance Total (KES)**

### F. CSV / Excel Export Button
- Direct download button generating a structured `.csv` file.

---

## 6. Desktop Data Table (1280px, 1366px, 1440px+)

High-density, 8-column data grid with proportional column widths:

| Column | Data Points Rendered | Visual Treatment |
|---|---|---|
| **Contract ID** | Contract reference number + Commencement date | Rounded badge pill + Nairobi timezone date |
| **Client Details** | Full Client Name + Phone Number or National ID | Bold truncate title + phone icon snippet |
| **Vehicle Details** | Registration Plate + Make & Model | Bold registration + vehicle subtitle |
| **Plan / Type** | Contract Type (`Hire Purchase` / `Cash Sale`) + Duration | Plan title + duration in months |
| **Financed (Principal)** | Gross financed amount + Deposit paid | Tabular amount + `Dep: Ksh X` subtitle |
| **Balance Due** | Current balance due + Monthly installment due | Color-coded: Rose (delinquent), Green/Neutral (healthy), Muted (zero) + `/mo` installment |
| **Status & Aging** | Status badge + Days Past Due tag | Color-coded badge (Green, Amber, Rose, Blue, Gray) + `X Days Past Due` |
| **Action** | Arrow indicator | Quick link button leading to `/loans/[id]` |

### Sticky Header & Page Subtotal Footer
- **Sticky Table Header:** `sticky top-0 z-10 backdrop-blur-xs` for continuous column guidance during long vertical scrolling.
- **Table Footer Subtotals:** Automatically calculates and displays the current page's **Principal Subtotal** and **Balance Subtotal**.
- **Whole-Row Click Target:** Clicking anywhere on an agreement row navigates directly to the full contract file (`/loans/[id]`).

---

## 7. Tablet Adaptive Table with Accordion Drawers (768px – 1279px)

To prevent horizontal clipping and overcrowded columns on tablet screens (e.g., Apple iPad, Samsung Galaxy Tab), the layout transforms into a **5-column hybrid table**:

1. **Contract / Client** (Merged reference, client name, and phone)
2. **Vehicle** (Registration plate and make/model)
3. **Balance Due** (Current outstanding + financed total)
4. **Status** (Status badge + compact DPD tag)
5. **Details Toggle** (Chevron button to expand/collapse)

### Inline Accordion Drawer
Expanding a tablet row reveals a 3-column financial card:
- Original Financed Amount
- Monthly Installment Due
- Deposit Paid
- Commencement Date
- Client National ID Number
- Direct Action Button: **"Open Contract File"** (`/loans/[id]`)

---

## 8. Mobile Touch Card View (<768px)

On mobile phones, table rows are transformed into independent touch cards:
- **Card Header:** Contract pill, Client Name, Vehicle Plate & Model, Status badge, and DPD delinquency badge.
- **Financial Strip:** High-contrast 2-column box showing **Outstanding Balance** and **Monthly Installment**.
- **Collapsible Drawer:** Tap "View more details" to expand additional parameters:
  - Financed Principal Amount
  - Client Phone Number (clickable/copyable)
  - Commencement Date
- **Full-Width CTA:** High-contrast button **"View Full Agreement"** routing to `/loans/[id]`.
- **Empty State:** Centered card with illustration and quick "Reset Filters" button if search returns 0 results.

---

## 9. Pagination, Page Size, & Subtotals

- **Page Size Selector:** Configurable between **10**, **15**, **25**, or **50** records per page (persisted in browser storage).
- **Navigation Controls:**
  - `Previous` and `Next` buttons with boundary disable states.
  - Current indicator: `Page X of Y` alongside total record count.
- **Subtotal Synchronization:** Footer subtotals and pagination indicators recalculate immediately upon changing filters, searches, or page sizes.

---

## 10. Export Engine (CSV / Excel Compatible)

Clicking **Export CSV** generates a sanitised spreadsheet of the current filtered results.

### Included CSV Columns:
1. `Contract No`
2. `Client Name`
3. `Phone`
4. `National ID`
5. `Vehicle Reg`
6. `Make & Model`
7. `Contract Type`
8. `Financed Principal (KES)`
9. `Deposit Paid (KES)`
10. `Outstanding Balance (KES)`
11. `Monthly Due (KES)`
12. `Days Overdue (DPD)`
13. `Status`
14. `Start Date`
15. `End Date`

- **Filename Convention:** `Ebenezar_Agreements_YYYY-MM-DD.csv`
- **Security & Data Sanitization:** Double-quotes and escape sequences prevent CSV formula injection.

---

## 11. Subsystem Navigation & Linked Workflows

The Financing Agreements page connects to all downstream credit and contract operations:

```mermaid
graph LR
    Main["Financing Agreements Index (/loans)"]
    Create["New Contract Origination (/loans/create)"]
    Detail["Contract File & Repayments (/loans/[id])"]
    Statement["Statement of Account (/loans/[id]/statement)"]
    ContractDoc["Printable Hire Purchase Agreement (/loans/[id]/contract)"]
    Edit["Contract Amendment (/loans/[id]/edit)"]

    Main -->|"New Contract CTA"| Create
    Main -->|"Click Row / Card"| Detail
    Detail -->|"Ledger Tab"| Statement
    Detail -->|"Legal Document"| ContractDoc
    Detail -->|"Modify Parameters"| Edit
```

- [`/loans/create`](file:///c:/Users/-/Music/backedupfiles/elelyon/ebenezar/app/(root)/loans/create/page.tsx): Multi-step contract origination wizard with vehicle selection, customer onboarding, interest computation, deposit allocation, and amortization schedule generation.
- [`/loans/[id]`](file:///c:/Users/-/Music/backedupfiles/elelyon/ebenezar/app/(root)/loans/[id]/page.tsx): Comprehensive contract management hub containing repayment logs, penalty waivers, balance write-offs, handover checklists, and M-Pesa transaction matching.
- [`/loans/[id]/statement`](file:///c:/Users/-/Music/backedupfiles/elelyon/ebenezar/app/(root)/loans/[id]/statement/page.tsx): Printable, branded customer statement of account with transaction history and balance reconciliation.
- [`/loans/[id]/contract`](file:///c:/Users/-/Music/backedupfiles/elelyon/ebenezar/app/(root)/loans/[id]/contract/page.tsx): Official legal hire-purchase agreement ready for printing and physical signing.
- [`/loans/[id]/edit`](file:///c:/Users/-/Music/backedupfiles/elelyon/ebenezar/app/(root)/loans/[id]/edit/page.tsx): Parameter editing for duration, installment amount, and grace period adjustments.

---

## 12. Theme & UI Design System Compatibility

- **Three Theme Support:** 100% compliant with **Light Mode**, **Midnight Lime** (dark mode), and **Graphite Blue** palettes.
- **Tabular Numerics (`tabular-nums`):** All financial figures, KES amounts, and DPD days use fixed-width figures to prevent layout jitter during sorting and live filtering.
- **Safe Timezone Formatting:** Uses `en-KE` with `Africa/Nairobi` UTC alignment to eliminate date shifting.
- **Touch Targets:** Minimum 36px–44px interactive tap areas on mobile and tablet devices.

