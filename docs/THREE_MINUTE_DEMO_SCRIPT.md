# WINTERAID AI — 3-Minute Technical Demonstration Script

**Total Duration:** 3:00  
**Target Audience:** Technical Reviewers, Humanitarian Ops Leads, AWS Architects

---

## 0:00 – 0:35 | Problem & Command Overview
- Open **Overview** (`/`).
- Introduce **WINTERAID AI** (*"Intelligence That Delivers Warmth"*): an AI-powered humanitarian winter relief and resource intelligence platform.
- Point out that every metric on the 8 KPI cards and 5 Recharts visualizations is computed live from application state, and all demo records are explicitly labeled **Simulated**.
- Highlight the **Low-Stock Alerts** and **AI-Generated Operational Insights** panel.

## 0:35 – 1:35 | AI Relief Intelligence & Human-in-the-Loop Allocation
- Navigate to **AI Intelligence** (`/ai-intelligence`).
- Show **Verified Demand Analysis**: explain how unverified requests are excluded from allocation demand, and how shortages (e.g., Blankets, Winter Kits) are calculated.
- Click **Run Smart Allocation**:
  - Show how requests are ranked by the transparent `0–100` Priority Score (Urgency + Unmet Ratio + Beneficiaries + Wait Time).
  - Show the natural-language explanation on each recommendation and note that total allocated quantities never exceed available stock.
- With role set to **Administrator**, click **Approve** on the top recommendation:
  - Explain that approval executes an atomic transaction (updating inventory, logging `StockHistory`, and updating request fulfillment).
- Briefly show the **7-Day Rule-Based Demand Forecast** (explicitly noting it is a deterministic weighted moving average heuristic, not a trained ML model) and ask the **AI Relief Assistant** *"Which verified location has the highest shortage?"*.

## 1:35 – 2:20 | Geospatial Map, Logistics & Security Audit
- Open **Relief Map** (`/map`) to show verified relief locations, distribution centers, volunteer hubs, and active deliveries with resource/urgency filters.
- Open **Inventory** (`/inventory`), filter by **Low Stock** tab, and demonstrate that negative stock adjustments are blocked server-side.
- Switch the top-bar role to **Volunteer** to demonstrate **RBAC**: administrative controls (verification, stock removal, allocation approval, demo reset) are disabled in the UI and rejected with `403` on the backend.

## 2:20 – 3:00 | AWS Serverless Architecture & Wrap-Up
- Open **Reports** (`/reports`) and **Settings** (`/settings`).
- Summarize the AWS serverless architecture (`template.yaml` + `amplify.yml`): React/Vite on AWS Amplify, API Gateway + Node.js Lambda (`STORAGE_MODE=aws`), 7 DynamoDB tables with `TransactWriteCommand`, Amazon Cognito RBAC, S3 reports bucket, and optional Amazon Bedrock.
