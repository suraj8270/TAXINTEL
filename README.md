# TaxIntel

**Indian Income Tax, GST Compliance & Chartered Accountant Intelligence Platform**

A full-stack MERN + Firebase application built for **FY 2026–27** Indian taxation. TaxIntel provides dedicated workspaces for **Individuals & Freelancers**, **Businesses**, and **Chartered Accountants (CAs)**, powered by integer-paise precision calculation engines, GST invoice validation with PDF parsing & Excel export, statutory ITC set-off (Rule 88A), and private CA review workflows.

- **Live App:** [https://taxintel.vercel.app](https://taxintel.vercel.app)
- **Backend API:** [https://taxintel.onrender.com/api/v1](https://taxintel.onrender.com/api/v1)
- **Health Check:** [https://taxintel.onrender.com/api/v1/health](https://taxintel.onrender.com/api/v1/health)
- **Repository:** [https://github.com/suraj8270/TAXINTEL](https://github.com/suraj8270/TAXINTEL)

---

## Features

### Role-Based Workspaces
- **Individual & Freelancer Workspace**
  - All 5 Income Tax heads: *Salary*, *House Property*, *Business/Profession*, *Capital Gains*, and *Other Sources*
  - Old vs. New Regime (`Sec 115BAC`) side-by-side comparison with interactive charts
  - Residential status support: `ROR`, `RNOR`, and `NRI`
  - Standard deductions (`80C`, `80D`, `80CCD(1B)`, `24(b)`) plus custom *Other Deductions*
  - City-aware HRA exemption calculator
  - Presumptive Taxation (`Sec 44ADA`) for freelancers & professionals
  - Advance Tax installment schedule (`Sec 234B` / `234C` interest checks)
- **Business & GST Workspace**
  - Sales & Purchase invoice registers with `pdfjs-dist` PDF parsing and 12-point GST invoice validation (including GSTIN Mod-36 checksum)
  - Structured Excel/CSV ledger export
  - Statutory ITC Set-Off Ledger enforcing **CGST Section 49(5)** and **Rule 88A** waterfall rules plus **Section 17(5)** blocked credit filtering
  - Business/Corporate income tax and audit threshold (`Sec 44AB`) calculations
  - Business profile management
- **Chartered Accountant (CA) Workspace**
  - Private, per-user Computations & Vouchers Review queue (`Pending`, `Approved`, `Rejected`, `All`) — regular calculations remain in History unless explicitly submitted for review
  - In-place approve/reject controls with zero scroll loss
  - Multi-engine CA tax workbench (5-head tax, HRA, ITC, GST, Advance Tax, Freelancer, and Business calculators)
  - Private **Client Review Requests & Messages Inbox**
- **Ask a CA Directory:** Individuals and Businesses can browse CA profiles and send private review requests with messages.
- **Guest Mode:** Public calculation endpoints allow instant exploration before signing in.
- **Modern UI:** Dark-obsidian & gold glassmorphic theme, Framer Motion animations, responsive collapsible sidebar, Recharts visualizations, and contextual info tooltips.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3, Framer Motion, React Router 7, React Hook Form, Zod, Recharts, Axios, Lucide React, `pdfjs-dist` |
| **Backend** | Node.js (ESM), Express 5, Mongoose 9 (MongoDB Atlas), Firebase Admin SDK, Zod, Helmet, CORS, Express Rate Limit, Morgan |
| **Authentication** | Firebase Auth (Email/Password & Google Sign-In) with backend ID token verification |
| **Testing & Linting** | Node.js built-in test runner (`node --test`), `oxlint` |
| **Deployment** | Vercel (Frontend, `client/vercel.json`), Render (Backend API, `render.yaml`) |

---

## Project Structure

```text
taxintel/
├── client/                         # React + Vite frontend
│   ├── src/
│   │   ├── components/             # Layout, auth, charts, common & tax calculator UI
│   │   ├── config/                 # Firebase client configuration
│   │   ├── context/                # AuthContext & NotificationContext
│   │   ├── pages/                  # auth, dashboard, individual, business, ca, history, reports
│   │   ├── services/               # Axios API client & Firebase helpers
│   │   └── utils/                  # Currency formatting, GST states, Excel export, invoice validator
│   ├── .env.example
│   └── vercel.json                 # SPA rewrites & Firebase Auth proxy rules
├── server/                         # Express 5 + MongoDB backend
│   ├── src/
│   │   ├── config/                 # MongoDB & Firebase Admin initialization
│   │   ├── controllers/            # Route handlers (auth, public, individual, business, ca)
│   │   ├── engines/                # Deterministic calculation engines (paise precision)
│   │   │   ├── advanceTaxEngine.js
│   │   │   ├── businessTaxEngine.js
│   │   │   ├── freelancerTaxEngine.js
│   │   │   ├── gstEngine.js
│   │   │   ├── incomeTaxEngine.js
│   │   │   ├── itcEngine.js
│   │   │   └── moneyUtils.js
│   │   ├── middleware/             # Firebase auth, RBAC & error handling
│   │   ├── models/                 # Mongoose schemas (10 models)
│   │   ├── routes/                 # Express routers mounted at /api/v1
│   │   ├── scripts/                # Utility scripts (seedUsers.js)
│   │   └── tests/                  # Unit tests for all tax & GST engines
│   └── .env.example
├── render.yaml                     # Render blueprint for backend deployment
└── .gitignore
```

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** 18+ (20+ recommended)
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Firebase** project with Authentication enabled (Google / Email-Password) and a Service Account key

### 1. Clone the Repository
```bash
git clone https://github.com/suraj8270/TAXINTEL.git
cd TAXINTEL
```

### 2. Configure & Start the Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
```

Update `server/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/taxintel?retryWrites=true&w=majority
CORS_ORIGIN=http://localhost:5173
# Optional comma-separated email allowlists
ALLOWED_USER_EMAILS=
CA_ALLOWED_EMAILS=
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-firebase-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
```

Run the backend:
```bash
npm run dev
```

### 3. Configure & Start the Frontend (`client/`)
Open a new terminal:
```bash
cd client
npm install
cp .env.example .env
```

Update `client/.env`:
```env
VITE_API_BASE_URL=/api/v1
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-firebase-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-firebase-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

Run the frontend:
```bash
npm run dev
```

---

## API Endpoints (`/api/v1`)

### Public & Health
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service & MongoDB connection status |
| `POST` | `/public/calculate/income-tax` | Guest Income Tax calculation |
| `POST` | `/public/calculate/freelancer` | Guest Freelancer (`44ADA`) calculation |
| `POST` | `/public/calculate/business-tax` | Guest Business Tax calculation |
| `POST` | `/public/calculate/gst` | Guest GST calculation |
| `POST` | `/public/calculate/itc-offset` | Guest Rule 88A ITC set-off calculation |
| `POST` | `/public/calculate/advance-tax` | Guest Advance Tax calculation |

### Auth (Firebase ID Token required)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/auth/sync` | Sync Firebase user into MongoDB |
| `GET` | `/auth/me` | Fetch authenticated user profile |
| `PUT` | `/auth/role` | Update user workspace role |

### Individual Workspace
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/individual/dashboard` | Individual dashboard summary |
| `POST` | `/individual/calculate` | Compute & save income tax |
| `POST` | `/individual/freelancer/calculate` | Compute & save freelancer (`44ADA`) tax |
| `POST` | `/individual/advance-tax/calculate` | Compute & save advance tax schedule |

### Business Workspace
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/business/dashboard` | Business dashboard summary |
| `GET` / `PUT` | `/business/profile` | View or update business profile |
| `GET` / `POST` / `DELETE` | `/business/sales-invoices` (`/:id`) | Manage sales invoices |
| `GET` / `POST` / `DELETE` | `/business/purchase-invoices` (`/:id`) | Manage purchase invoices |
| `POST` | `/business/itc-offset/calculate` | Compute & save Rule 88A ITC offset ledger |
| `POST` | `/business/income-tax/calculate` | Compute & save business income tax |

### CA, Directory, History & Reports
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/ca/queue` | `ca` | Fetch CA review queue |
| `POST` | `/ca/review` | `ca` | Approve or reject queued item |
| `GET` | `/cas` | Any | List available CA profiles |
| `POST` | `/ca-requests` | Any | Send a private review request to a CA |
| `GET` | `/ca-requests/mine` | Any | List requests sent by current user |
| `GET` | `/ca-requests/inbox` | `ca` | View incoming client requests |
| `POST` | `/ca-requests/:id/respond` | `ca` | Reply, approve, or reject client request |
| `GET` | `/history` | Any | View personal calculation history |
| `POST` | `/history/:id/submit-review` | Any | Explicitly submit a calculation for CA review |
| `GET` | `/reports/summary` | Any | Fetch audit & report summary |

---

## Testing & Verification

### Backend Unit Tests
```bash
cd server
npm test
```

### Frontend Lint & Production Build
```bash
cd client
npm run lint
npm run build
```

---

## Deployment

- **Backend (Render):** Use the included [`render.yaml`](render.yaml) blueprint (`rootDir: server`, `healthCheckPath: /api/v1/health`). Set `MONGODB_URI`, `CORS_ORIGIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and optional email allowlists in Render environment variables.
- **Frontend (Vercel):** Deploy the `client/` directory. [`client/vercel.json`](client/vercel.json) configures SPA fallback rewrites and Firebase Auth proxy rules (`/__/auth/*`). Set `VITE_API_BASE_URL` to your deployed backend URL ending in `/api/v1`, along with your `VITE_FIREBASE_*` variables.

---

## Team

Mini-Project (`BCS586`) — Department of Computer Science & Engineering, **Acharya Institute of Technology**, Bengaluru (`2026–27`).

| Sl. No | Name | USN |
| :---: | :--- | :--- |
| 1 | **SURAJ** | `1AY24CS210` |
| 2 | **UDAY J** | `1AY24CS216` |
| 3 | **VISHWAPRASAD** | `1AY24CS237` |

---

## Disclaimer

TaxIntel is an educational and decision-support software project. While calculations implement applicable Indian Income Tax Act and CGST/Rule 88A provisions for FY 2026–27, users should verify final statutory filings with a qualified Chartered Accountant.
