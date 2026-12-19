# WINTERAID AI

**AI-Powered Winter Relief & Resource Intelligence Platform**  
*"Intelligence That Delivers Warmth."*

WINTERAID AI is a production-style humanitarian resource management platform built to help NGOs, relief organizations, volunteers, and administrators coordinate winter relief operations with explainable AI demand analysis, rule-based forecasting, smart allocation, transactional inventory control, and interactive geospatial mapping.

---

## Key Capabilities

- **Operations Overview**: Live KPIs calculated directly from application state, 5 Recharts visualizations, urgent verified requests, low-stock alerts, and AI insights.
- **AI Relief Intelligence**:
  - **Demand Analysis**: Verified demand vs. stock, shortages, fulfillment rates, and transparent priority scoring (`0–100`).
  - **Demand Forecasting**: Explainable rule-based weighted moving average forecasting (explicitly documented as a statistical heuristic, not a trained ML model).
  - **Smart Allocation**: Ranks verified requests, guarantees total allocation never exceeds available stock, explains every recommendation, and executes atomic inventory + request updates upon Administrator approval.
  - **AI Relief Assistant**: Read-only advisory Q&A grounded strictly in live backend data (with optional Amazon Bedrock integration).
- **Operational Modules**: Relief Requests (with verification workflow), Inventory (non-negative stock & audit trail), Donations, Volunteers, Delivery Tracking (milestone timeline), Interactive Relief Map (React Leaflet), Impact Analytics (date filters & CSV export), Reports, and Settings (RBAC & demo reset).

---

## Quick Start (Local Full-Stack)

### 1. Start the Backend API
```bash
cd backend
npm install
npm test
npm start
```
The API runs on `http://localhost:4000` with a simulated demo dataset (`15` relief requests, `10` inventory items, `8` donations, `10` volunteers, `8` deliveries).

### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://localhost:4000`.

---

## Architecture Diagram

```mermaid
flowchart LR
  UI["React + Vite SPA (AWS Amplify)"] -->|HTTPS REST + X-User-Role / Cognito JWT| APIGW["Amazon API Gateway"]
  APIGW --> LAMBDA["AWS Lambda (Node.js 20 / router.js)"]
  LAMBDA -->|CRUD & TransactWrite| DDB["Amazon DynamoDB (7 Tables)"]
  LAMBDA -->|Advisory Q&A| BEDROCK["Amazon Bedrock (Optional)"]
  LAMBDA -->|CSV / Reports| S3["Amazon S3"]
```

## Documentation

- [Architecture & Database Design](docs/ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [AWS Deployment Guide](docs/AWS_DEPLOYMENT.md)
- [Demo Walkthrough](docs/DEMO_INSTRUCTIONS.md)
- [Three-Minute Demonstration Script](docs/THREE_MINUTE_DEMO_SCRIPT.md)
