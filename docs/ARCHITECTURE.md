# WINTERAID AI — System Architecture & Database Design

> **Tagline:** *Intelligence That Delivers Warmth.*

## 1. High-Level Architecture

WINTERAID AI is designed as a modular, serverless-ready humanitarian resource intelligence platform. It supports two execution modes seamlessly:
1. **AWS Serverless Production Mode**: React SPA hosted on **AWS Amplify**, communicating via **Amazon API Gateway** with **AWS Lambda** functions (Node.js 20+ / AWS SDK v3), persisted in **Amazon DynamoDB**, authenticated via **Amazon Cognito**, with optional **Amazon Bedrock** for natural-language grounded Q&A and **Amazon S3** for report/export storage.
2. **Local Development & Demo Mode**: Vite React frontend + local Node.js HTTP/Express-compatible API server (`backend/server.js`) using a file-backed transactional JSON store (`backend/data/store.json`) that mirrors DynamoDB table semantics and atomic transactions.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React + Vite)                         │
│  Tailwind CSS • Recharts • React Leaflet • Lucide Icons • Axios         │
│  RBAC Context (Administrator / NGO Manager / Volunteer)                 │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ HTTPS / REST JSON (Bearer / Role Header)
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    API LAYER (API Gateway / Local Server)               │
│  CORS • Request Validation • RBAC Authorization Middleware              │
└──────────┬───────────────────────┬───────────────────────┬──────────────┘
           │                       │                       │
           ▼                       ▼                       ▼
┌───────────────────┐   ┌───────────────────┐   ┌─────────────────────────┐
│  Domain Handlers  │   │  AI Intelligence  │   │   AI Relief Assistant   │
│  Needs, Inventory │   │  Demand Analysis  │   │   Grounded Data Query   │
│  Donations, Vols  │   │  Rule Forecasting │   │   Optional Bedrock LLM  │
│  Deliveries       │   │  Smart Allocation │   │   (Read-Only Advisory)  │
└─────────┬─────────┘   └─────────┬─────────┘   └───────────┬─────────────┘
          │                       │                         │
          └───────────────────────┼─────────────────────────┘
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│              DATA & STORAGE LAYER (DynamoDB / Local Store)              │
│  Tables: Needs, Inventory, Allocations, Donations, Volunteers,          │
│          Deliveries, StockHistory, AuditLogs                            │
│  Atomic TransactWrite for Stock Decrements & Allocation Approvals       │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Folder Structure

```text
winteraid-ai/
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI cards, modals, badges, charts, AI assistant
│   │   ├── layouts/          # MainLayout (Collapsible Sidebar + Top Navbar)
│   │   ├── pages/            # 11 application pages
│   │   ├── services/         # Axios API client & domain service modules
│   │   ├── hooks/            # Custom React hooks (useAuth, useToast, useAsyncData)
│   │   └── utils/            # Formatters, CSV export, role permissions
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── handlers/             # Lambda & HTTP route handlers
│   ├── services/             # Business logic & orchestration
│   ├── repositories/         # DynamoDB & Local transactional store adapters
│   ├── algorithms/           # Demand analysis, forecasting, smart allocation
│   ├── validators/           # Strict input validation & RBAC checks
│   ├── tests/                # Node.js built-in test runner unit tests
│   ├── data/                 # Seed data & local persistent store
│   ├── server.js             # Local API server for full-stack execution
│   └── package.json
├── infrastructure/
│   ├── template.yaml         # AWS SAM template (API GW, Lambda, DynamoDB, Cognito, S3)
│   └── samconfig.toml        # SAM deployment configuration
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── AWS_DEPLOYMENT.md
│   └── DEMO_INSTRUCTIONS.md
├── amplify.yml
├── .env.example
└── README.md
```

## 3. DynamoDB Database Design

All tables use on-demand (`PAY_PER_REQUEST`) billing for serverless scalability and include `isSimulated` flags on demo records.

| Table Name | Partition Key | Attributes | Purpose |
| :--- | :--- | :--- | :--- |
| `WinterAidNeeds` | `id` (S) | `location`, `region`, `coordinates`, `resourceType`, `requiredQuantity`, `fulfilledQuantity`, `urgency`, `description`, `verificationStatus`, `status`, `submissionDate`, `beneficiaries`, `isSimulated` | Relief requests & verification lifecycle |
| `WinterAidInventory` | `id` (S) | `resourceType`, `itemName`, `quantity`, `unit`, `minThreshold`, `warehouseLocation`, `lastUpdated`, `isSimulated` | Current stock levels with non-negative invariant |
| `WinterAidStockHistory` | `id` (S) | `inventoryId`, `resourceType`, `delta`, `previousQty`, `newQty`, `reason`, `actor`, `timestamp` | Immutable audit trail of stock changes |
| `WinterAidAllocations` | `id` (S) | `needId`, `location`, `resourceType`, `requestedQuantity`, `recommendedQuantity`, `priorityScore`, `explanation`, `status` (`Pending`\|`Approved`\|`Rejected`), `createdAt`, `decidedBy`, `decidedAt` | Smart allocation recommendations & decisions |
| `WinterAidDonations` | `id` (S) | `donorName`, `donorType`, `contact`, `category`, `quantity`, `date`, `status` (`Pending`\|`Received`\|`Verified`), `inventoryItemId`, `notes`, `isSimulated` | Donation registry & stock contribution tracking |
| `WinterAidVolunteers` | `id` (S) | `name`, `email`, `phone`, `area`, `availability`, `skills`, `status` (`Available`\|`Assigned`\|`Busy`\|`Inactive`), `assignedTasks`, `isSimulated` | Volunteer roster & task readiness |
| `WinterAidDeliveries` | `id` (S) | `needId`, `resourceType`, `quantity`, `volunteerId`, `volunteerName`, `pickupLocation`, `destination`, `coordinates`, `status` (`Pending`\|`Assigned`\|`In Transit`\|`Delivered`\|`Cancelled`), `assignmentDate`, `completionDate`, `timeline`, `isSimulated` | End-to-end delivery coordination |

## 4. Transactional Integrity & Security

- **Atomic Allocation Approval**: When an Administrator approves an allocation recommendation, the repository executes an atomic transaction:
  1. Verifies the allocation is still `Pending`.
  2. Verifies sufficient inventory exists (`quantity >= recommendedQuantity`, preventing negative stock).
  3. Decrements the inventory item and appends a `StockHistory` record.
  4. Marks the allocation `Approved` and updates the corresponding `Need` `fulfilledQuantity` and `status`.
- **RBAC Enforcement**:
  - `Administrator`: Full access including request verification/rejection, inventory removal, allocation approval/rejection, demo reset, and settings.
  - `NGO Manager`: Create/edit requests, add/update inventory, register donations, manage volunteers, create/update deliveries, run AI analysis.
  - `Volunteer`: Read-only access to dashboards, maps, and assigned deliveries; can update delivery status (`In Transit` / `Delivered`) for assigned deliveries.
