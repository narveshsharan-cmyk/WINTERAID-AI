# WINTERAID AI — API Documentation

Base URL (Local): `http://localhost:4000/api`  
Base URL (AWS API Gateway): `https://<api-id>.execute-api.<region>.amazonaws.com/prod`

## Authentication & RBAC Header

All requests include `X-User-Role: Administrator | NGO Manager | Volunteer` (or Cognito `cognito:groups` JWT claims in production).

| Endpoint | Method | Roles Allowed | Description |
| :--- | :--- | :--- | :--- |
| `/health` | `GET` | All | Service health & storage mode |
| `/needs` | `GET` | All | List all relief requests |
| `/needs` | `POST` | Admin, NGO Manager | Create new relief request |
| `/needs/{id}` | `GET` | All | Get single relief request |
| `/needs/{id}` | `PUT` | Admin (verify/reject), NGO Manager (edit) | Update, verify, or reject request |
| `/inventory` | `GET` | All | List inventory items & stock history |
| `/inventory` | `POST` | Admin, NGO Manager | Add new inventory item |
| `/inventory/{id}` | `PUT` | Admin (remove stock), NGO Manager (add) | Atomic stock adjustment (blocks negative) |
| `/allocations` | `GET` | All | Get allocations, demand analysis & AI insights |
| `/allocations` | `POST` | Admin, NGO Manager | Run Smart Allocation engine |
| `/allocations/{id}/decision` | `POST` | Admin | Atomically `Approve` or `Reject` recommendation |
| `/donations` | `GET` | All | List all donations |
| `/donations` | `POST` | Admin, NGO Manager | Register donation & credit inventory |
| `/volunteers` | `GET` | All | List volunteers |
| `/volunteers` | `POST` | Admin, NGO Manager | Register volunteer |
| `/volunteers/{id}` | `PUT` | Admin, NGO Manager | Update volunteer status/details |
| `/deliveries` | `GET` | All | List deliveries |
| `/deliveries` | `POST` | Admin, NGO Manager | Create delivery dispatch |
| `/deliveries/{id}` | `PUT` | Admin, NGO Manager, Volunteer (`In Transit`/`Delivered`) | Update delivery status & timeline |
| `/analytics` | `GET` | All | Live KPIs & charts (`?startDate=&endDate=`) |
| `/forecast` | `GET` | All | Rule-based 7-day demand forecast |
| `/assistant` | `POST` | All | Grounded read-only AI Relief Assistant |
| `/demo/reset` | `POST` | Admin | Reset simulated demo dataset |
