# WINTERAID AI — Demo Walkthrough

All pre-loaded records are clearly marked **Simulated** (`isSimulated: true`).

## 1. Explore the Operations Overview
- Open **Overview** (`/`).
- Observe the 8 live KPI cards, 5 Recharts visualizations, low-stock alerts, urgent verified requests, and AI insights.

## 2. Test Smart Allocation (AI Intelligence)
1. Navigate to **AI Intelligence** (`/ai-intelligence`).
2. Review **Verified Demand Analysis** showing shortages (e.g., Blankets, Winter Kits).
3. Click **Run Smart Allocation** to generate ranked recommendations with transparent priority scores and explanations.
4. Ensure your role in the top navbar is **Administrator**, then click **Approve** on a recommendation.
5. Verify that inventory stock decrements atomically and the corresponding relief request's fulfilled quantity increases.

## 3. Test RBAC Security
1. Switch the top-bar role to **Volunteer**.
2. Notice that administrative actions (verifying requests, removing stock, approving allocations, resetting demo data) are disabled in the UI and enforced with HTTP `403` on the backend.

## 4. Query the AI Relief Assistant
- In **AI Intelligence**, click any quick prompt such as *"Which verified location has the highest shortage?"* or *"How many blankets are available?"* to receive answers grounded in live backend data.
